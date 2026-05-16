/**
 * AiChatWidget — 全局悬浮 AI 客服组件
 * 右下角悬浮球 + 底部抽屉对话面板
 * 支持文字输入 + 手语图片上传（多模态理解）
 */
import {useState, useRef, useCallback, useEffect} from 'react'
import Taro from '@tarojs/taro'
import {Image} from '@tarojs/components'
import {sendChatStream} from 'miaoda-taro-utils/chatStream'
import {imageToBase64} from '@/utils/image'

const SUPABASE_URL = process.env.TARO_APP_SUPABASE_URL!
const STORAGE_KEY = 'echo_bridge_ai_chat_hidden'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  imageUrl?: string // 用户上传的图片预览
  isStreaming?: boolean
}

function genId() {
  return Math.random().toString(36).slice(2)
}

export default function AiChatWidget() {
  // 面板显隐状态（悬浮球是否隐藏）
  const [hidden, setHidden] = useState<boolean>(() => {
    try {
      return Taro.getStorageSync(STORAGE_KEY) === '1'
    } catch {
      return false
    }
  })
  const [panelOpen, setPanelOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init',
      role: 'assistant',
      text: '你好！我是回声桥 AI 客服，可以为你解答上海自然博物馆的相关问题。也支持上传手语图片，我来理解你的意思。',
    },
  ])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [pendingImage, setPendingImage] = useState<{path: string; base64: string} | null>(null)
  const abortRef = useRef<(() => void) | null>(null)

  // 滚动到底部
  const scrollRef = useRef<string>('chat-bottom')

  const scrollToBottom = useCallback(() => {
    // 给 DOM 渲染留一点时间
    setTimeout(() => {
      Taro.pageScrollTo?.({selector: '#chat-bottom', duration: 100})
    }, 100)
  }, [])

  useEffect(() => {
    if (panelOpen) scrollToBottom()
  }, [panelOpen, messages.length, scrollToBottom])

  // 隐藏/召回悬浮球
  const toggleHidden = useCallback(() => {
    const next = !hidden
    setHidden(next)
    if (next) setPanelOpen(false)
    try {
      Taro.setStorageSync(STORAGE_KEY, next ? '1' : '0')
    } catch {}
  }, [hidden])

  // 选择手语图片
  const handleSelectImage = useCallback(async () => {
    try {
      const res = await Taro.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
      })
      const file = res.tempFiles?.[0]
      if (!file) return
      const base64 = await imageToBase64(file.tempFilePath)
      setPendingImage({path: file.tempFilePath, base64})
    } catch (e: any) {
      if (e?.errMsg?.includes('cancel')) return
      Taro.showToast({title: '选图失败，请重试', icon: 'none'})
    }
  }, [])

  // 发送消息（文字 or 图片+文字）
  const handleSend = useCallback(async () => {
    const text = input.trim()
    if (!text && !pendingImage) return
    if (sending) return

    const userMsg: ChatMessage = {
      id: genId(),
      role: 'user',
      text: text || '（请识别我上传的手语图片）',
      imageUrl: pendingImage?.path,
    }
    setMessages(prev => [...prev, userMsg])
    setInput('')
    const img = pendingImage
    setPendingImage(null)
    setSending(true)

    // 构建 AI 消息占位
    const aiId = genId()
    setMessages(prev => [
      ...prev,
      {id: aiId, role: 'assistant', text: '', isStreaming: true},
    ])
    scrollToBottom()

    // 构造 messages payload
    const systemPrompt = '你是上海自然博物馆的无障碍AI客服助手，服务对象为听障人士。请用简洁友好的文字回答用户问题。如果用户上传了手语图片，请尝试识别手语表达的意思并给出回应。回复不超过150字。'
    type ContentItem =
      | {type: 'text'; text: string}
      | {type: 'image_url'; image_url: {url: string}}
    const userContent: ContentItem[] = []
    if (img?.base64) {
      userContent.push({type: 'image_url', image_url: {url: img.base64}})
    }
    userContent.push({type: 'text', text: text || '请识别并回应这张手语图片所表达的意思'})

    const payload = {
      messages: [
        {role: 'system', content: [{type: 'text', text: systemPrompt}]},
        {role: 'user', content: userContent},
      ],
    }

    // 使用有图时走 multimodal-chat，纯文字走 wenxin
    const endpoint = img
      ? `${SUPABASE_URL}/functions/v1/multimodal-chat`
      : `${SUPABASE_URL}/functions/v1/wenxin-text-generation`

    let accumulated = ''
    const {abort} = sendChatStream({
      endpoint,
      appId: '',
      messages: img
        ? (payload.messages as any)
        : [{role: 'user', content: text}],
      onUpdate: (rawData: string) => {
        try {
          if (rawData === '[DONE]') return
          const parsed = JSON.parse(rawData)
          const chunk = parsed.choices?.[0]?.delta?.content ?? ''
          accumulated += chunk
          setMessages(prev =>
            prev.map(m => (m.id === aiId ? {...m, text: accumulated} : m))
          )
        } catch {}
      },
      onComplete: () => {
        setSending(false)
        setMessages(prev =>
          prev.map(m => (m.id === aiId ? {...m, isStreaming: false} : m))
        )
        scrollToBottom()
      },
      onError: () => {
        setSending(false)
        setMessages(prev =>
          prev.map(m =>
            m.id === aiId
              ? {...m, text: 'AI 服务暂时不可用，请稍后重试', isStreaming: false}
              : m
          )
        )
      },
    })
    abortRef.current = abort
  }, [input, pendingImage, sending, scrollToBottom])

  const handleClear = useCallback(() => {
    abortRef.current?.()
    setSending(false)
    setPendingImage(null)
    setMessages([
      {
        id: genId(),
        role: 'assistant',
        text: '对话已清空。有什么可以帮你的吗？',
      },
    ])
  }, [])

  return (
    <>
      {/* 悬浮球 — 右下角固定 */}
      {!hidden && (
        <div
          style={{
            position: 'fixed',
            right: '28px',
            bottom: '120px',
            zIndex: 999,
          }}
        >
          <button
            type="button"
            className="w-14 h-14 rounded-full bg-primary shadow-elegant flex items-center justify-center leading-none transition"
            onClick={() => setPanelOpen(v => !v)}
          >
            <div
              className={`text-3xl text-white ${panelOpen ? 'i-mdi-close' : 'i-mdi-robot-happy-outline'}`}
            />
          </button>
        </div>
      )}

      {/* 召回按钮 — 仅在悬浮球隐藏时显示 */}
      {hidden && (
        <div
          style={{
            position: 'fixed',
            right: '28px',
            bottom: '120px',
            zIndex: 999,
          }}
        >
          <button
            type="button"
            className="px-3 py-2 rounded-full bg-muted flex items-center justify-center gap-1 leading-none shadow-elegant"
            onClick={toggleHidden}
          >
            <div className="i-mdi-robot-happy-outline text-2xl text-muted-foreground" />
            <span className="text-xl text-muted-foreground">客服</span>
          </button>
        </div>
      )}

      {/* 对话面板遮罩 */}
      {panelOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 998,
            background: 'rgba(0,0,0,0.4)',
          }}
          onClick={() => setPanelOpen(false)}
        />
      )}

      {/* 对话面板 */}
      {panelOpen && (
        <div
          style={{
            position: 'fixed',
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 999,
            maxHeight: '75vh',
            borderRadius: '20px 20px 0 0',
          }}
          className="bg-card flex flex-col"
        >
          {/* 面板顶栏 */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <div className="flex items-center gap-2">
              <div className="i-mdi-robot-happy text-3xl text-primary" />
              <span className="text-2xl font-bold text-foreground">AI 客服</span>
              <span className="text-xl text-muted-foreground">无障碍助手</span>
            </div>
            <div className="flex items-center gap-3">
              {/* 清空 */}
              <button
                type="button"
                className="w-9 h-9 flex items-center justify-center leading-none"
                onClick={handleClear}
              >
                <div className="i-mdi-delete-outline text-2xl text-muted-foreground" />
              </button>
              {/* 隐藏悬浮球 */}
              <button
                type="button"
                className="w-9 h-9 flex items-center justify-center leading-none"
                onClick={toggleHidden}
              >
                <div className="i-mdi-eye-off-outline text-2xl text-muted-foreground" />
              </button>
              {/* 关闭面板 */}
              <button
                type="button"
                className="w-9 h-9 flex items-center justify-center leading-none"
                onClick={() => setPanelOpen(false)}
              >
                <div className="i-mdi-chevron-down text-3xl text-muted-foreground" />
              </button>
            </div>
          </div>

          {/* 对话列表 */}
          <div
            className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-4"
            style={{minHeight: 0}}
          >
            {messages.map(msg => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {/* AI 头像 */}
                {msg.role === 'assistant' && (
                  <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center mr-2 flex-shrink-0">
                    <div className="i-mdi-robot-happy text-2xl text-white" />
                  </div>
                )}
                <div
                  className={`max-w-4/5 rounded-2xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-accent text-accent-foreground'
                  }`}
                  style={{maxWidth: '75%'}}
                >
                  {/* 用户图片预览 */}
                  {msg.imageUrl && (
                    <div className="mb-2 rounded-xl overflow-hidden" style={{height: '120px'}}>
                      <Image
                        src={msg.imageUrl}
                        mode="aspectFill"
                        style={{width: '100%', height: '120px'}}
                      />
                    </div>
                  )}
                  <p className="text-xl leading-relaxed">
                    {msg.text}
                    {msg.isStreaming && (
                      <span className="inline-block w-1 h-5 bg-current ml-1 animate-pulse" />
                    )}
                  </p>
                </div>
                {/* 用户头像 */}
                {msg.role === 'user' && (
                  <div className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center ml-2 flex-shrink-0">
                    <div className="i-mdi-account text-2xl text-secondary-foreground" />
                  </div>
                )}
              </div>
            ))}
            {/* 滚动锚点 */}
            <div id="chat-bottom" style={{height: '1px'}} />
          </div>

          {/* 待发图片预览 */}
          {pendingImage && (
            <div className="px-4 pb-2 flex items-center gap-2">
              <div className="relative rounded-xl overflow-hidden" style={{width: '64px', height: '64px'}}>
                <Image
                  src={pendingImage.path}
                  mode="aspectFill"
                  style={{width: '64px', height: '64px'}}
                />
                <button
                  type="button"
                  className="absolute top-0 right-0 w-6 h-6 bg-black/50 flex items-center justify-center leading-none rounded-bl-lg"
                  onClick={() => setPendingImage(null)}
                >
                  <div className="i-mdi-close text-xl text-white" />
                </button>
              </div>
              <span className="text-xl text-muted-foreground">手语图片已准备好</span>
            </div>
          )}

          {/* 底部输入栏 */}
          <div className="px-4 py-3 border-t border-border flex items-end gap-2">
            {/* 手语图片按钮 */}
            <button
              type="button"
              className="w-11 h-11 flex-shrink-0 rounded-xl bg-accent flex items-center justify-center leading-none"
              onClick={handleSelectImage}
              disabled={sending}
            >
              <div
                className={`text-2xl ${pendingImage ? 'i-mdi-hand-wave text-primary' : 'i-mdi-hand-wave-outline text-muted-foreground'}`}
              />
            </button>

            {/* 文字输入框 */}
            <div className="flex-1 border-2 border-input rounded-xl px-3 py-2 bg-background overflow-hidden">
              <input
                className="w-full text-xl text-foreground bg-transparent outline-none"
                placeholder="输入问题，或上传手语图片..."
                value={input}
                onInput={(e) => {
                  const ev = e as any
                  setInput(ev.detail?.value ?? ev.target?.value ?? '')
                }}
                disabled={sending}
              />
            </div>

            {/* 发送按钮 */}
            <button
              type="button"
              className={`w-11 h-11 flex-shrink-0 rounded-xl flex items-center justify-center leading-none transition ${
                sending || (!input.trim() && !pendingImage)
                  ? 'bg-primary/40'
                  : 'bg-primary'
              }`}
              onClick={handleSend}
              disabled={sending || (!input.trim() && !pendingImage)}
            >
              {sending ? (
                <div className="i-mdi-loading text-2xl text-white animate-spin" />
              ) : (
                <div className="i-mdi-send text-2xl text-white" />
              )}
            </button>
          </div>

          {/* 底部安全区 */}
          <div style={{height: '16px'}} />
        </div>
      )}
    </>
  )
}
