import {useState, useCallback, useEffect, useMemo} from 'react'
import Taro, {useShareAppMessage, useShareTimeline} from '@tarojs/taro'
import {Image} from '@tarojs/components'
import {fetchExhibitById, fetchExhibitByQrCode, upsertVisitRecord, toggleFavorite} from '@/db/api'
import {useAuth} from '@/contexts/AuthContext'
import {useA11yStore, FONT_SIZE_CLASS} from '@/store/a11y'
import {useT} from '@/i18n'
import type {Exhibit} from '@/db/types'

type ViewMode = 'caption' | 'sign' | 'text'

// 关键词高亮组件
function HighlightedText({
  text,
  keywords,
  className,
}: {
  text: string
  keywords: string[]
  className?: string
}) {
  if (!keywords.length) return <span className={className}>{text}</span>

  const pattern = new RegExp(`(${keywords.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi')
  const parts = text.split(pattern)

  return (
    <span className={className}>
      {parts.map((part, i) => {
        const isKw = keywords.some((k) => k.toLowerCase() === part.toLowerCase())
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

export default function ExhibitPage() {
  const params = useMemo(() => Taro.getCurrentInstance().router?.params || {}, [])
  const exhibitId = params.id as string | undefined
  const qrCode = params.qr ? decodeURIComponent(params.qr as string) : undefined

  const {user} = useAuth()
  const {fontSize, keywordHighlight} = useA11yStore()
  const {t} = useT()
  const fontClass = FONT_SIZE_CLASS[fontSize]

  const [exhibit, setExhibit] = useState<Exhibit | null>(null)
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<ViewMode>('text')
  const [isFavorited, setIsFavorited] = useState(false)

  useShareAppMessage(() => ({title: exhibit?.name || '展品详情'}))
  useShareTimeline(() => ({title: exhibit?.name || '展品详情'}))

  const loadExhibit = useCallback(async () => {
    setLoading(true)
    let data: Exhibit | null = null
    if (exhibitId) {
      data = await fetchExhibitById(exhibitId)
    } else if (qrCode) {
      data = await fetchExhibitByQrCode(qrCode)
    }
    if (data) {
      setExhibit(data)
      // 记录访问
      if (user) {
        await upsertVisitRecord(user.id, data.id)
      }
    } else {
      Taro.showToast({title: t.exhibitNotFound, icon: 'none'})
    }
    setLoading(false)
  }, [exhibitId, qrCode, user, t])

  useEffect(() => {
    loadExhibit()
  }, [loadExhibit])

  const handleToggleFavorite = useCallback(async () => {
    if (!user) {
      Taro.showToast({title: t.loginRequired, icon: 'none'})
      return
    }
    if (!exhibit) return
    const next = !isFavorited
    setIsFavorited(next)
    await toggleFavorite(user.id, exhibit.id, next)
    Taro.showToast({title: next ? t.favorited : t.notFavorited, icon: 'none'})
  }, [user, exhibit, isFavorited, t])

  const handleStartCaption = useCallback(() => {
    const url = exhibit
      ? `/pages/caption/index?exhibitId=${exhibit.id}&exhibitName=${encodeURIComponent(exhibit.name)}`
      : '/pages/caption/index'
    Taro.navigateTo({url})
  }, [exhibit])

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <div className="i-mdi-loading text-5xl text-primary animate-spin" />
        <p className={`${fontClass} text-muted-foreground`}>{t.loadingExhibit}</p>
      </div>
    )
  }

  if (!exhibit) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6">
        <div className="i-mdi-alert-circle-outline text-6xl text-destructive" />
        <p className={`${fontClass} text-foreground text-center`}>{t.exhibitNotFound}</p>
        <button
          type="button"
          className="mt-4 w-14 h-14 rounded-xl bg-gradient-primary flex items-center justify-center leading-none"
          onClick={() => {
            const pages = Taro.getCurrentPages()
            if (pages.length > 1) Taro.navigateBack()
            else Taro.switchTab({url: '/pages/home/index'})
          }}
        >
          <div className="i-mdi-arrow-left text-3xl text-white" />
        </button>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* 展品封面 */}
      <div className="relative" style={{height: '240px'}}>
        <Image
          src={exhibit.image_url || ''}
          mode="aspectFill"
          style={{width: '100%', height: '240px'}}
        />
        {/* 渐变遮罩 */}
        <div
          className="absolute bottom-0 left-0 right-0"
          style={{
            height: '80px',
            background: 'linear-gradient(to top, hsl(var(--background)), transparent)',
          }}
        />
        {/* 返回按钮 */}
        <button
          type="button"
          className="absolute top-4 left-4 w-14 h-14 rounded-xl bg-gradient-primary flex items-center justify-center leading-none"
          onClick={() => {
            const pages = Taro.getCurrentPages()
            if (pages.length > 1) Taro.navigateBack()
            else Taro.switchTab({url: '/pages/home/index'})
          }}
        >
          <div className="i-mdi-arrow-left text-3xl text-white" />
        </button>
        {/* 收藏按钮 */}
        <button
          type="button"
          className="absolute top-4 right-4 w-12 h-12 rounded-full bg-black/30 flex items-center justify-center leading-none"
          onClick={handleToggleFavorite}
        >
          <div
            className={`text-3xl ${isFavorited ? 'i-mdi-heart text-destructive' : 'i-mdi-heart-outline text-white'}`}
          />
        </button>
      </div>

      {/* 展品标题 */}
      <div className="px-6 -mt-2">
        <h1 className="text-3xl font-bold text-foreground">{exhibit.name}</h1>
        {exhibit.subtitle && (
          <p className="text-2xl text-primary mt-1">{exhibit.subtitle}</p>
        )}
        {exhibit.zone && (
          <div className="flex items-center gap-1 mt-1">
            <div className="i-mdi-map-marker-outline text-xl text-muted-foreground" />
            <span className="text-xl text-muted-foreground">{exhibit.zone.name}</span>
          </div>
        )}
      </div>

      {/* 模式切换 */}
      <div className="px-6 mt-4">
        <div className="flex items-center gap-2 bg-muted rounded-xl p-1">
          {[
            {key: 'text' as ViewMode, icon: 'i-mdi-text-box-outline', label: t.modeText},
            {key: 'sign' as ViewMode, icon: 'i-mdi-hand-wave', label: t.modeSign},
            {key: 'caption' as ViewMode, icon: 'i-mdi-closed-caption', label: t.modeCaption},
          ].map(({key, icon, label}) => (
            <button
              key={key}
              type="button"
              className={`flex-1 py-3 rounded-lg flex items-center justify-center leading-none gap-1 transition text-2xl font-medium ${viewMode === key ? 'bg-primary text-primary-foreground shadow-card' : 'text-muted-foreground'}`}
              onClick={() => key === 'caption' ? handleStartCaption() : setViewMode(key)}
            >
              <div className={`${icon} text-2xl`} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 内容区 */}
      <div className="px-6 mt-4 pb-8">
        {viewMode === 'text' && (
          <TextModeContent exhibit={exhibit} fontClass={fontClass} highlight={keywordHighlight} />
        )}
        {viewMode === 'sign' && (
          <SignModeContent exhibit={exhibit} fontClass={fontClass} />
        )}
      </div>
    </div>
  )
}

// 图文模式
function TextModeContent({
  exhibit,
  fontClass,
  highlight,
}: {
  exhibit: Exhibit
  fontClass: string
  highlight: boolean
}) {
  return (
    <div>
      {/* 简介 */}
      <div className="bg-card rounded-2xl shadow-card p-4 mb-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="i-mdi-information-outline text-2xl text-primary" />
          <span className="text-2xl font-bold text-foreground">简介</span>
        </div>
        <HighlightedText
          text={exhibit.description || ''}
          keywords={highlight ? exhibit.keywords || [] : []}
          className={`${fontClass} text-foreground leading-relaxed`}
        />
      </div>

      {/* 详细说明 */}
      {exhibit.detail_text && (
        <div className="bg-card rounded-2xl shadow-card p-4 mb-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="i-mdi-book-open-page-variant text-2xl text-primary" />
            <span className="text-2xl font-bold text-foreground">详细说明</span>
          </div>
          <HighlightedText
            text={exhibit.detail_text}
            keywords={highlight ? exhibit.keywords || [] : []}
            className={`${fontClass} text-foreground leading-relaxed`}
          />
        </div>
      )}

      {/* 关键词 */}
      {exhibit.keywords?.length > 0 && (
        <div className="bg-card rounded-2xl shadow-card p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="i-mdi-tag-multiple-outline text-2xl text-primary" />
            <span className="text-2xl font-bold text-foreground">相关词汇</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {exhibit.keywords.map((kw) => (
              <span key={kw} className="text-xl px-3 py-1 rounded-full bg-accent text-accent-foreground font-medium">
                {kw}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// 手语模式
function SignModeContent({exhibit, fontClass}: {exhibit: Exhibit; fontClass: string}) {
  const [playing, setPlaying] = useState(false)

  if (!exhibit.sign_video_url) {
    return (
      <div className="flex flex-col gap-3">
        <div className="bg-card rounded-2xl shadow-card p-6 flex flex-col items-center gap-4">
          <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center">
            <div className="i-mdi-hand-wave text-5xl text-muted-foreground" />
          </div>
          <p className="text-2xl font-bold text-foreground">手语视频准备中</p>
          <p className="text-xl text-muted-foreground text-center">
            该展品的手语讲解视频正在制作中，敬请期待
          </p>
          <p className="text-xl text-muted-foreground text-center">
            您可以切换至「图文」模式查看详细内容
          </p>
        </div>
        {/* AI 数字人入口 */}
        <button
          type="button"
          className="w-full rounded-2xl p-4 flex items-center gap-4 leading-none"
          style={{background: 'linear-gradient(135deg, #0D9488, #7C3AED)'}}
          onClick={() => Taro.navigateTo({url: '/pages/avatar/index'})}
        >
          <div className="w-14 h-14 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
            <div className="i-mdi-robot-happy text-4xl text-white" />
          </div>
          <div className="flex-1 text-left">
            <p className="text-2xl font-bold text-white">体验 AI 手语数字人</p>
            <p className="text-xl text-white/80">选择数字人形象，查看手语演示 Demo</p>
          </div>
          <div className="i-mdi-chevron-right text-2xl text-white/80" />
        </button>
        {/* 社区共创入口 */}
        <button
          type="button"
          className="w-full bg-card rounded-2xl shadow-card p-4 flex items-center gap-4 leading-none"
          onClick={() => Taro.navigateTo({url: '/pages/community/index'})}
        >
          <div className="w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0" style={{background: 'linear-gradient(135deg, #0891B2, #22D3EE)'}}>
            <div className="i-mdi-account-group text-3xl text-white" />
          </div>
          <div className="flex-1 text-left">
            <p className="text-2xl font-bold text-foreground">查看社区手语共创</p>
            <p className="text-xl text-muted-foreground">其他听障朋友上传的手语讲解</p>
          </div>
          <div className="i-mdi-chevron-right text-2xl text-muted-foreground" />
        </button>
      </div>
    )
  }

  return (
    <div>
      {/* 视频播放区 */}
      <div className="bg-black rounded-2xl overflow-hidden mb-4">
        <div style={{height: '56vw'}} className="flex items-center justify-center relative">
          {playing ? (
            <video
              className="w-full h-full"
              src={exhibit.sign_video_url}
              controls
              autoPlay
            />
          ) : (
            <>
              <Image
                src={exhibit.image_url || ''}
                mode="aspectFill"
                style={{width: '100%', height: '56vw'}}
              />
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                <button
                  type="button"
                  className="w-20 h-20 rounded-full bg-white/90 flex items-center justify-center leading-none"
                  onClick={() => setPlaying(true)}
                >
                  <div className="i-mdi-play text-5xl text-primary" />
                </button>
              </div>
              <div className="absolute bottom-3 left-4">
                <div className="flex items-center gap-2 bg-black/50 rounded-full px-3 py-1">
                  <div className="i-mdi-hand-wave text-xl text-white" />
                  <span className="text-xl text-white">手语讲解</span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 图文对照 */}
      <div className="bg-card rounded-2xl shadow-card p-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="i-mdi-text-box-outline text-2xl text-primary" />
          <span className="text-2xl font-bold text-foreground">同步图文</span>
        </div>
        <p className={`${fontClass} text-foreground leading-relaxed`}>
          {exhibit.description}
        </p>
      </div>
    </div>
  )
}
