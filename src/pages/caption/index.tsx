import {useState, useCallback, useEffect, useRef, useMemo} from 'react'
import Taro, {useShareAppMessage, useShareTimeline} from '@tarojs/taro'
import {useAuth} from '@/contexts/AuthContext'
import {useA11yStore, FONT_SIZE_CLASS} from '@/store/a11y'
import {saveSubtitleHistory} from '@/db/api'
import {supabase} from '@/client/supabase'
import {useT} from '@/i18n'

// 多语言配置
type LangCode = 'zh' | 'en' | 'jp'
const LANG_OPTIONS: {code: LangCode; label: string; short: string}[] = [
  {code: 'zh', label: '中文', short: 'ZH'},
  {code: 'en', label: 'English', short: 'EN'},
  {code: 'jp', label: '日本語', short: 'JP'},
]
const LANG_MAP: Record<LangCode, string> = {zh: 'zh', en: 'en', jp: 'jp'}

// 模拟展厅语音讲解句子库（演示用）
const DEMO_SENTENCES = [
  '欢迎来到上海自然博物馆，这里是古生物厅。',
  '您现在看到的是马门溪龙化石，它是亚洲最大的蜥脚类恐龙之一。',
  '马门溪龙的颈部长度约占体长的一半，可以轻松地够到树冠上的嫩叶。',
  '它生活在距今约一亿六千万年前的侏罗纪晚期。',
  '1952年，科学家在四川宜宾马鸣溪渡口首次发现了这种恐龙的化石。',
  '请大家仔细观察它的腿部结构，粗壮的四肢支撑着庞大的身躯。',
  '旁边展示的是鱼龙化石，尽管外形像鱼，但它们实际上是爬行动物。',
  '鱼龙的前肢演化为鳍状肢，具有出色的游泳能力。',
  '在中生代的海洋中，鱼龙是重要的顶级掠食者。',
  '接下来请大家随导览员移步至生命演化厅，参观始祖鸟化石标本。',
]

interface SubtitleLine {
  id: string
  text: string
  translatedText?: string
  time: string
  isCurrent: boolean
}

function formatTime(date: Date): string {
  const h = date.getHours().toString().padStart(2, '0')
  const m = date.getMinutes().toString().padStart(2, '0')
  const s = date.getSeconds().toString().padStart(2, '0')
  return `${h}:${m}:${s}`
}

// 关键词高亮（用于字幕显示）
const COMMON_KEYWORDS = [
  '马门溪龙', '鱼龙', '恐龙', '化石', '始祖鸟', '侏罗纪', '中生代', '蜥脚类',
  '上海自然博物馆', '古生物厅', '生命演化厅',
]

function HighlightLine({text, keywords, className}: {text: string; keywords: string[]; className: string}) {
  const allKeywords = [...new Set([...keywords, ...COMMON_KEYWORDS])]
  if (!allKeywords.length) return <span className={className}>{text}</span>

  const pattern = new RegExp(
    `(${allKeywords.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
    'gi'
  )
  const parts = text.split(pattern)

  return (
    <span className={className}>
      {parts.map((part, i) => {
        const isKw = allKeywords.some((k) => k.toLowerCase() === part.toLowerCase())
        return isKw ? (
          <span key={i} className="text-primary font-bold">
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        )
      })}
    </span>
  )
}

export default function CaptionPage() {
  useShareAppMessage(() => ({title: '回声桥 — 实时字幕'}))
  useShareTimeline(() => ({title: '回声桥 — 实时字幕'}))

  const params = useMemo(() => Taro.getCurrentInstance().router?.params || {}, [])
  const exhibitId = params.exhibitId as string | undefined
  const exhibitName = params.exhibitName ? decodeURIComponent(params.exhibitName as string) : ''

  const {user} = useAuth()
  const {fontSize, keywordHighlight} = useA11yStore()
  const {t} = useT()
  const fontClass = FONT_SIZE_CLASS[fontSize]

  const [isRunning, setIsRunning] = useState(false)
  const [lines, setLines] = useState<SubtitleLine[]>([])
  const [showHistory, setShowHistory] = useState(false)
  const [currentPartial, setCurrentPartial] = useState('')
  const [permissionDenied, setPermissionDenied] = useState(false)

  const intervalRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const sentenceIndexRef = useRef(0)
  const partialTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const stopCaption = useCallback(() => {
    setIsRunning(false)
    setCurrentPartial('')
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    if (partialTimerRef.current) {
      clearTimeout(partialTimerRef.current)
      partialTimerRef.current = null
    }
  }, [])

  // 模拟 ASR 逐字出现效果
  const simulateTyping = useCallback((sentence: string, onDone: () => void) => {
    let i = 0
    const step = () => {
      i++
      setCurrentPartial(sentence.slice(0, i))
      if (i < sentence.length) {
        partialTimerRef.current = setTimeout(step, 60)
      } else {
        onDone()
      }
    }
    step()
  }, [])

  const startCaption = useCallback(() => {
    // 检查麦克风权限（演示：直接开始模拟）
    if (Taro.getEnv() === Taro.ENV_TYPE.WEAPP) {
      Taro.authorize({
        scope: 'scope.record',
        success: () => {
          setPermissionDenied(false)
          setIsRunning(true)
        },
        fail: () => {
          setPermissionDenied(true)
        Taro.showToast({title: t.captionMicPermission, icon: 'none'})
        },
      })
    } else {
      setIsRunning(true)
    }
  }, [])

  // 演示：定时推出句子
  useEffect(() => {
    if (!isRunning) return

    const pushNextSentence = () => {
      const idx = sentenceIndexRef.current % DEMO_SENTENCES.length
      const sentence = DEMO_SENTENCES[idx]
      sentenceIndexRef.current++

      simulateTyping(sentence, () => {
        const newLine: SubtitleLine = {
          id: `${Date.now()}`,
          text: sentence,
          time: formatTime(new Date()),
          isCurrent: true,
        }
        setCurrentPartial('')
        setLines((prev) => {
          const updated = prev.map((l) => ({...l, isCurrent: false}))
          const next = [...updated, newLine]
          // 保留最近30条
          return next.slice(-30)
        })
        // 保存到历史
        if (user) {
          saveSubtitleHistory(user.id, sentence, exhibitId).catch(() => {})
        }
      })
    }

    // 首句立即开始
    pushNextSentence()
    intervalRef.current = setInterval(pushNextSentence, 5000)

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [isRunning, simulateTyping, user, exhibitId])

  useEffect(() => {
    return () => {
      stopCaption()
    }
  }, [stopCaption])

  const handleClear = useCallback(() => {
    setLines([])
    setCurrentPartial('')
    sentenceIndexRef.current = 0
  }, [])

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* 顶部控制栏 */}
      <div className="bg-gradient-hero px-4 py-3 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="w-14 h-14 rounded-xl bg-gradient-primary flex items-center justify-center leading-none"
              onClick={() => {
                const pages = Taro.getCurrentPages()
                if (pages.length > 1) Taro.navigateBack()
                else Taro.switchTab({url: '/pages/home/index'})
              }}
            >
              <div className="i-mdi-arrow-left text-3xl text-white" />
            </button>
            <div>
              <p className="text-2xl font-bold text-white">
                {exhibitName || t.captionTitle}
              </p>
              <div className="flex items-center gap-1">
                <div
                  className={`w-2 h-2 rounded-full ${isRunning ? 'bg-green-400' : 'bg-white/40'}`}
                  style={{animation: isRunning ? 'pulse 1s infinite' : 'none'}}
                />
                <span className="text-xl text-white/80">
                  {isRunning ? t.captionRunning : t.captionPaused}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="w-10 h-10 flex items-center justify-center leading-none"
              onClick={() => setShowHistory(!showHistory)}
            >
              <div className={`i-mdi-history text-3xl ${showHistory ? 'text-primary-glow' : 'text-white'}`} />
            </button>
            <button
              type="button"
              className="w-10 h-10 flex items-center justify-center leading-none"
              onClick={handleClear}
            >
              <div className="i-mdi-delete-sweep-outline text-3xl text-white/80" />
            </button>
          </div>
        </div>
      </div>

      {/* 权限提示 */}
      {permissionDenied && (
        <div className="bg-destructive/10 px-4 py-3 flex items-center gap-3 flex-shrink-0">
          <div className="i-mdi-microphone-off text-2xl text-destructive" />
          <span className="text-xl text-destructive flex-1">
            {t.captionMicPermission}
          </span>
          <button
            type="button"
            className="text-xl text-destructive underline"
            onClick={() => Taro.openSetting()}
          >
            {t.goSettings}
          </button>
        </div>
      )}

      {/* 主体：字幕显示区 */}
      <div className="flex-1 flex overflow-hidden">
        {/* 字幕列表 */}
        <div
          className={`overflow-y-auto px-4 py-4 flex flex-col justify-end ${showHistory ? 'flex-1' : 'w-full'}`}
        >
          {lines.length === 0 && !currentPartial ? (
            <div className="flex flex-col items-center justify-center py-16 gap-4">
              <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center">
                <div className="i-mdi-microphone text-5xl text-muted-foreground" />
              </div>
              <p className="text-2xl text-muted-foreground text-center">
                {isRunning ? t.captionListening : t.captionStart}
              </p>
              {isRunning && (
                <p className="text-xl text-muted-foreground text-center px-6">
                  （演示模式：模拟展厅语音讲解转写）
                </p>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {lines.map((line) => (
                <div key={line.id} className={`rounded-xl px-4 py-3 ${line.isCurrent ? 'bg-primary/10 border-l-4 border-primary' : 'bg-card'}`}>
                  <span className="text-xl text-muted-foreground block mb-1">{line.time}</span>
                  {keywordHighlight ? (
                    <HighlightLine
                      text={line.text}
                      keywords={[]}
                      className={`${fontClass} text-foreground leading-relaxed`}
                    />
                  ) : (
                    <span className={`${fontClass} text-foreground leading-relaxed`}>{line.text}</span>
                  )}
                </div>
              ))}
              {/* 当前正在转写的句子 */}
              {currentPartial && (
                <div className="rounded-xl px-4 py-3 bg-primary/5 border-l-4 border-primary border-dashed">
                  <span className="text-xl text-muted-foreground block mb-1">{t.captionPartialLabel}</span>
                  <span className={`${fontClass} text-foreground leading-relaxed`}>
                    {currentPartial}
                    <span className="text-primary animate-pulse">|</span>
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 历史侧边栏 */}
        {showHistory && (
          <div className="w-2/5 bg-muted border-l border-border overflow-y-auto px-3 py-4 flex-shrink-0">
            <p className="text-2xl font-bold text-foreground mb-3">{t.history}</p>
            {lines.length === 0 ? (
              <p className="text-xl text-muted-foreground">{t.noHistory}</p>
            ) : (
              <div className="flex flex-col gap-2">
                {[...lines].reverse().map((line) => (
                  <div key={line.id} className="bg-card rounded-lg px-3 py-2">
                    <span className="text-xl text-muted-foreground block">{line.time}</span>
                    <span className="text-xl text-foreground leading-relaxed">{line.text}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 底部控制 */}
      <div className="flex-shrink-0 px-4 py-4 bg-card border-t border-border">
        <button
          type="button"
          className={`w-full py-4 rounded-xl text-2xl font-bold flex items-center justify-center leading-none gap-2 transition ${isRunning ? 'bg-muted text-foreground' : 'bg-gradient-primary text-primary-foreground shadow-elegant'}`}
          onClick={isRunning ? stopCaption : startCaption}
        >
          <div
            className={`text-3xl ${isRunning ? 'i-mdi-pause-circle-outline' : 'i-mdi-play-circle-outline'}`}
          />
          {isRunning ? t.captionStop : t.captionStartBtn}
        </button>
        <p className="text-xl text-muted-foreground text-center mt-2">
          {t.captionDemoNote}
        </p>
      </div>
    </div>
  )
}
