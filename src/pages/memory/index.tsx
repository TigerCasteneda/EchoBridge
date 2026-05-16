import {useState, useCallback, useEffect, useRef} from 'react'
import Taro, {useDidShow, useShareAppMessage, useShareTimeline} from '@tarojs/taro'
import {sendChatStream} from 'miaoda-taro-utils/chatStream'
import {useAuth} from '@/contexts/AuthContext'
import {fetchVisitRecords, fetchVisitMemories, saveVisitMemory, deleteVisitMemory} from '@/db/api'
import type {VisitRecord, VisitMemory} from '@/db/types'

const SUPABASE_URL = process.env.TARO_APP_SUPABASE_URL as string

function formatDate(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
}

export default function MemoryPage() {
  useShareAppMessage(() => ({title: '我在回声桥生成了今日参观回忆'}))
  useShareTimeline(() => ({title: '回声桥 — AI参观回忆'}))

  const {user} = useAuth()
  const [records, setRecords] = useState<VisitRecord[]>([])
  const [memories, setMemories] = useState<VisitMemory[]>([])
  const [generating, setGenerating] = useState(false)
  const [streamText, setStreamText] = useState('')
  const [tab, setTab] = useState<'generate' | 'history'>('generate')
  const abortRef = useRef<(() => void) | null>(null)

  const loadData = useCallback(async () => {
    if (!user) return
    const [recs, mems] = await Promise.all([
      fetchVisitRecords(user.id),
      fetchVisitMemories(user.id),
    ])
    setRecords(recs)
    setMemories(mems)
  }, [user])

  useEffect(() => {loadData()}, [loadData])
  useDidShow(() => {loadData()})

  const handleGenerate = useCallback(async () => {
    if (!user) {
      Taro.navigateTo({url: '/pages/login/index'})
      return
    }
    if (records.length === 0) {
      Taro.showToast({title: '还没有参观记录，先去浏览展品吧', icon: 'none'})
      return
    }

    setGenerating(true)
    setStreamText('')
    setTab('generate')

    // 构建提示词
    const exhibitList = records
      .slice(0, 10)
      .map((r, i) => `${i + 1}. ${r.exhibit?.name || '未知展品'}（${r.exhibit?.subtitle || ''}）`)
      .join('\n')
    const todayStr = new Date().toLocaleDateString('zh-CN', {year: 'numeric', month: 'long', day: 'numeric'})

    const prompt = `你是一位充满诗意的博物馆导览助手。请根据用户今天在上海自然博物馆参观的展品，生成一段温暖、生动的参观回忆。

用户今天参观的展品列表：
${exhibitList}

请用第一人称"我"来写，约200字，语气亲切自然，融入自然科学的趣味知识，结尾表达对自然世界的感悟。今天是${todayStr}。`

    let accumulated = ''
    const {abort} = sendChatStream({
      endpoint: `${SUPABASE_URL}/functions/v1/wenxin-text-generation`,
      appId: '',
      messages: [{role: 'user', content: prompt}],
      onUpdate: (rawData: string) => {
        try {
          if (rawData === '[DONE]') return
          const parsed = JSON.parse(rawData)
          const chunk = parsed.choices?.[0]?.delta?.content ?? ''
          accumulated += chunk
          setStreamText(accumulated)
        } catch {}
      },
      onComplete: async () => {
        setGenerating(false)
        if (accumulated.trim()) {
          await saveVisitMemory(user.id, accumulated.trim(), records.slice(0, 10).map(r => r.exhibit_id))
          await loadData()
          Taro.showToast({title: '回忆已保存', icon: 'success'})
        }
      },
      onError: () => {
        setGenerating(false)
        Taro.showToast({title: '生成失败，请稍后重试', icon: 'none'})
      },
    })
    abortRef.current = abort
  }, [user, records, loadData])

  const handleStop = useCallback(() => {
    abortRef.current?.()
    setGenerating(false)
  }, [])

  const handleDelete = useCallback(async (id: string) => {
    await deleteVisitMemory(id)
    setMemories(prev => prev.filter(m => m.id !== id))
    Taro.showToast({title: '已删除', icon: 'success'})
  }, [])

  const handleShare = useCallback((content: string) => {
    Taro.setClipboardData({data: content})
    Taro.showToast({title: '已复制，可粘贴分享', icon: 'success'})
  }, [])

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 gap-4">
        <div className="i-mdi-account-heart-outline text-6xl text-muted-foreground" />
        <p className="text-2xl font-bold text-foreground">登录后生成专属参观回忆</p>
        <button
          type="button"
          className="px-6 py-3 bg-gradient-primary rounded-xl text-primary-foreground text-2xl font-bold flex items-center justify-center leading-none"
          onClick={() => Taro.navigateTo({url: '/pages/login/index'})}
        >
          立即登录
        </button>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <div className="bg-gradient-hero px-6 pt-6 pb-8">
        <button
          type="button"
          className="w-14 h-14 rounded-xl bg-gradient-primary flex items-center justify-center leading-none mb-3"
          onClick={() => {
            const pages = Taro.getCurrentPages()
            if (pages.length > 1) Taro.navigateBack()
            else Taro.switchTab({url: '/pages/home/index'})
          }}
        >
          <div className="i-mdi-arrow-left text-3xl text-white" />
        </button>
        <div className="flex items-center gap-3 mb-2">
          <div className="i-mdi-creation text-4xl text-white" />
          <h1 className="text-3xl font-bold text-white">AI参观回忆</h1>
        </div>
        <p className="text-xl text-white/70">
          用文心大模型将今天的参观化为一段独特叙事
        </p>
        <div className="mt-3 flex items-center gap-2 bg-white/15 rounded-full px-3 py-2 w-fit">
          <div className="i-mdi-book-open-outline text-xl text-white/80" />
          <span className="text-xl text-white/80">已浏览 {records.length} 件展品</span>
        </div>
      </div>

      {/* Tab */}
      <div className="px-6 mt-4">
        <div className="flex items-center gap-2 bg-muted rounded-xl p-1">
          <button
            type="button"
            className={`flex-1 py-3 rounded-lg text-2xl font-medium flex items-center justify-center leading-none gap-1 transition ${tab === 'generate' ? 'bg-primary text-primary-foreground shadow-card' : 'text-muted-foreground'}`}
            onClick={() => setTab('generate')}
          >
            <div className="i-mdi-creation text-2xl" />
            生成回忆
          </button>
          <button
            type="button"
            className={`flex-1 py-3 rounded-lg text-2xl font-medium flex items-center justify-center leading-none gap-1 transition ${tab === 'history' ? 'bg-primary text-primary-foreground shadow-card' : 'text-muted-foreground'}`}
            onClick={() => setTab('history')}
          >
            <div className="i-mdi-history text-2xl" />
            历史回忆
          </button>
        </div>
      </div>

      <div className="px-6 mt-4 pb-8">
        {tab === 'generate' ? (
          <>
            {/* 今日展品摘要 */}
            <div className="bg-card rounded-2xl shadow-card p-4 mb-4">
              <div className="flex items-center gap-2 mb-3">
                <div className="i-mdi-map-marker-path text-2xl text-primary" />
                <span className="text-2xl font-bold text-foreground">今日参观轨迹</span>
              </div>
              {records.length === 0 ? (
                <div className="flex flex-col items-center py-6 gap-2">
                  <div className="i-mdi-walk text-4xl text-muted-foreground" />
                  <p className="text-2xl text-muted-foreground">还没有参观记录</p>
                  <button
                    type="button"
                    className="mt-2 px-4 py-2 bg-gradient-primary rounded-xl text-primary-foreground text-xl flex items-center justify-center leading-none"
                    onClick={() => Taro.switchTab({url: '/pages/home/index'})}
                  >
                    去浏览展品
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {records.slice(0, 5).map((r, i) => (
                    <div key={r.id} className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-full bg-gradient-primary flex items-center justify-center flex-shrink-0">
                        <span className="text-xl font-bold text-primary-foreground">{i + 1}</span>
                      </div>
                      <span className="text-2xl text-foreground">{r.exhibit?.name || '未知展品'}</span>
                    </div>
                  ))}
                  {records.length > 5 && (
                    <p className="text-xl text-muted-foreground ml-10">…还有 {records.length - 5} 件展品</p>
                  )}
                </div>
              )}
            </div>

            {/* 生成结果 */}
            {(streamText || generating) && (
              <div className="bg-card rounded-2xl shadow-card p-4 mb-4">
                <div className="flex items-center gap-2 mb-3">
                  <div className="i-mdi-text-long text-2xl text-primary" />
                  <span className="text-2xl font-bold text-foreground">今日回忆</span>
                  {generating && (
                    <div className="ml-auto flex items-center gap-1">
                      <div className="i-mdi-loading text-xl text-primary animate-spin" />
                      <span className="text-xl text-primary">生成中</span>
                    </div>
                  )}
                </div>
                <p className="text-2xl text-foreground leading-relaxed">
                  {streamText}
                  {generating && <span className="text-primary animate-pulse">|</span>}
                </p>
                {!generating && streamText && (
                  <div className="flex gap-3 mt-4">
                    <button
                      type="button"
                      className="flex-1 py-3 rounded-xl bg-muted text-foreground text-xl flex items-center justify-center leading-none gap-1"
                      onClick={() => handleShare(streamText)}
                    >
                      <div className="i-mdi-content-copy text-xl" />
                      复制分享
                    </button>
                    <button
                      type="button"
                      className="flex-1 py-3 rounded-xl bg-gradient-primary text-primary-foreground text-xl flex items-center justify-center leading-none gap-1"
                      onClick={handleGenerate}
                    >
                      <div className="i-mdi-refresh text-xl" />
                      重新生成
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 生成按钮 */}
            <button
              type="button"
              className={`w-full py-4 rounded-2xl text-2xl font-bold flex items-center justify-center leading-none gap-2 transition ${generating ? 'bg-muted text-foreground' : 'bg-gradient-primary text-primary-foreground shadow-elegant'}`}
              onClick={generating ? handleStop : handleGenerate}
            >
              {generating ? (
                <>
                  <div className="i-mdi-stop-circle-outline text-3xl" />
                  停止生成
                </>
              ) : (
                <>
                  <div className="i-mdi-creation text-3xl" />
                  生成今日参观回忆
                </>
              )}
            </button>
            <p className="text-xl text-muted-foreground text-center mt-2">
              由文心大模型（ERNIE 4.5 Turbo）生成
            </p>
          </>
        ) : (
          <>
            {/* 历史回忆列表 */}
            {memories.length === 0 ? (
              <div className="flex flex-col items-center py-16 gap-4">
                <div className="i-mdi-notebook-outline text-6xl text-muted-foreground" />
                <p className="text-2xl font-bold text-foreground">还没有保存的回忆</p>
                <p className="text-xl text-muted-foreground">生成参观回忆后将自动保存在这里</p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {memories.map((mem) => (
                  <div key={mem.id} className="bg-card rounded-2xl shadow-card p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <div className="i-mdi-creation text-2xl text-primary" />
                        <span className="text-2xl font-bold text-foreground">{formatDate(mem.created_at)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className="w-9 h-9 flex items-center justify-center leading-none"
                          onClick={() => handleShare(mem.content)}
                        >
                          <div className="i-mdi-content-copy text-2xl text-muted-foreground" />
                        </button>
                        <button
                          type="button"
                          className="w-9 h-9 flex items-center justify-center leading-none"
                          onClick={() => handleDelete(mem.id)}
                        >
                          <div className="i-mdi-delete-outline text-2xl text-destructive" />
                        </button>
                      </div>
                    </div>
                    <p className="text-2xl text-foreground leading-relaxed">{mem.content}</p>
                    <p className="text-xl text-muted-foreground mt-2">
                      涵盖 {mem.exhibit_ids.length} 件展品
                    </p>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
