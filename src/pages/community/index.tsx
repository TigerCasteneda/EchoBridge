import {useState, useCallback, useEffect} from 'react'
import Taro, {useDidShow, useShareAppMessage, useShareTimeline} from '@tarojs/taro'
import {Image} from '@tarojs/components'
import {
  fetchCommunityVideos,
  fetchMyVideos,
  fetchAdminPendingVideos,
  reviewCommunityVideo,
  toggleVideoLike,
  checkVideoLiked,
  incrementVideoViews,
  submitCommunityVideo,
} from '@/db/api'
import {fetchExhibits} from '@/db/api'
import {useAuth} from '@/contexts/AuthContext'
import {uploadToSupabase, selectMediaFiles, type MiniProgramFileInput} from '@/utils/upload'
import type {CommunityVideo, Exhibit} from '@/db/types'

type TabKey = 'browse' | 'submit' | 'mine' | 'admin'

function formatCount(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n)
}

function StatusBadge({status}: {status: string}) {
  const map: Record<string, {label: string; cls: string}> = {
    pending: {label: '审核中', cls: 'bg-amber-100 text-amber-700'},
    approved: {label: '已发布', cls: 'bg-green-100 text-green-700'},
    rejected: {label: '未通过', cls: 'bg-red-100 text-red-700'},
  }
  const {label, cls} = map[status] || {label: status, cls: 'bg-muted text-foreground'}
  return <span className={`text-xl px-2 py-1 rounded-full font-medium ${cls}`}>{label}</span>
}

// 视频卡片
function VideoCard({
  video,
  userId,
  onPlay,
  onLike,
}: {
  video: CommunityVideo
  userId?: string
  onPlay: (v: CommunityVideo) => void
  onLike?: (v: CommunityVideo) => void
}) {
  return (
    <div className="bg-card rounded-2xl shadow-card overflow-hidden mb-3">
      {/* 封面 */}
      <div
        className="relative"
        style={{height: '160px'}}
        onClick={() => onPlay(video)}
      >
        {video.cover_url ? (
          <Image src={video.cover_url} mode="aspectFill" style={{width: '100%', height: '160px'}} />
        ) : (
          <div className="w-full h-full bg-muted flex items-center justify-center">
            <div className="i-mdi-hand-wave text-5xl text-muted-foreground" />
          </div>
        )}
        <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
          <div className="w-14 h-14 rounded-full bg-white/80 flex items-center justify-center">
            <div className="i-mdi-play text-4xl text-primary" />
          </div>
        </div>
        {video.duration_seconds > 0 && (
          <div className="absolute bottom-2 right-2 bg-black/60 rounded px-2 py-1">
            <span className="text-xl text-white">{Math.floor(video.duration_seconds / 60)}:{String(video.duration_seconds % 60).padStart(2, '0')}</span>
          </div>
        )}
      </div>
      {/* 信息 */}
      <div className="p-3">
        <p className="text-2xl font-bold text-foreground">{video.title}</p>
        {video.exhibit && (
          <p className="text-xl text-primary mt-1">{video.exhibit.name}</p>
        )}
        {video.description && (
          <p className="text-xl text-muted-foreground mt-1">{video.description}</p>
        )}
        <div className="flex items-center justify-between mt-3">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              <div className="i-mdi-eye-outline text-xl text-muted-foreground" />
              <span className="text-xl text-muted-foreground">{formatCount(video.views_count)}</span>
            </div>
            <button
              type="button"
              className="flex items-center gap-1 leading-none"
              onClick={() => onLike?.(video)}
            >
              <div className={`text-xl ${video.is_liked ? 'i-mdi-heart text-destructive' : 'i-mdi-heart-outline text-muted-foreground'}`} />
              <span className="text-xl text-muted-foreground">{formatCount(video.likes_count)}</span>
            </button>
          </div>
          {video.profile && (
            <div className="flex items-center gap-1">
              <div className="i-mdi-account-circle-outline text-xl text-muted-foreground" />
              <span className="text-xl text-muted-foreground">{video.profile.username || '匿名'}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function CommunityPage() {
  useShareAppMessage(() => ({title: '回声桥 — 手语共创社区'}))
  useShareTimeline(() => ({title: '回声桥 — 手语共创社区'}))

  const {user, profile} = useAuth()
  const isAdmin = (profile as {role?: string} | null)?.role === 'admin'

  const [tab, setTab] = useState<TabKey>('browse')
  const [videos, setVideos] = useState<CommunityVideo[]>([])
  const [myVideos, setMyVideos] = useState<CommunityVideo[]>([])
  const [pendingVideos, setPendingVideos] = useState<CommunityVideo[]>([])
  const [loading, setLoading] = useState(false)
  const [exhibits, setExhibits] = useState<Exhibit[]>([])
  const [playingVideo, setPlayingVideo] = useState<CommunityVideo | null>(null)

  // 投稿表单
  const [formTitle, setFormTitle] = useState('')
  const [formDesc, setFormDesc] = useState('')
  const [formExhibitId, setFormExhibitId] = useState('')
  const [formVideoFile, setFormVideoFile] = useState<MiniProgramFileInput | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const loadBrowse = useCallback(async () => {
    setLoading(true)
    const data = await fetchCommunityVideos()
    // 检查点赞状态
    if (user) {
      const withLike = await Promise.all(
        data.map(async (v) => ({...v, is_liked: await checkVideoLiked(user.id, v.id)}))
      )
      setVideos(withLike)
    } else {
      setVideos(data)
    }
    setLoading(false)
  }, [user])

  const loadMine = useCallback(async () => {
    if (!user) return
    const data = await fetchMyVideos(user.id)
    setMyVideos(data)
  }, [user])

  const loadPending = useCallback(async () => {
    if (!isAdmin) return
    const data = await fetchAdminPendingVideos()
    setPendingVideos(data)
  }, [isAdmin])

  const loadExhibits = useCallback(async () => {
    const data = await fetchExhibits()
    setExhibits(data)
  }, [])

  const loadAll = useCallback(async () => {
    await Promise.all([loadBrowse(), loadMine(), loadExhibits()])
    if (isAdmin) await loadPending()
  }, [loadBrowse, loadMine, loadExhibits, loadPending, isAdmin])

  useEffect(() => {loadAll()}, [loadAll])
  useDidShow(() => {loadAll()})

  const handleLike = useCallback(async (video: CommunityVideo) => {
    if (!user) {
      Taro.showToast({title: '请先登录', icon: 'none'})
      return
    }
    const newLiked = !video.is_liked
    setVideos(prev => prev.map(v =>
      v.id === video.id
        ? {...v, is_liked: newLiked, likes_count: newLiked ? v.likes_count + 1 : v.likes_count - 1}
        : v
    ))
    await toggleVideoLike(user.id, video.id, newLiked)
  }, [user])

  const handlePlay = useCallback(async (video: CommunityVideo) => {
    setPlayingVideo(video)
    await incrementVideoViews(video.id)
  }, [])

  const handleSelectVideo = useCallback(async () => {
    const files = await selectMediaFiles({mediaType: ['video'], count: 1})
    if (files && files.length > 0) {
      const f = files[0] as MiniProgramFileInput
      setFormVideoFile(f)
    }
  }, [])

  const handleSubmit = useCallback(async () => {
    if (!user) {
      Taro.navigateTo({url: '/pages/login/index'})
      return
    }
    if (!formTitle.trim()) {
      Taro.showToast({title: '请填写视频标题', icon: 'none'})
      return
    }
    if (!formExhibitId) {
      Taro.showToast({title: '请选择对应展品', icon: 'none'})
      return
    }
    if (!formVideoFile) {
      Taro.showToast({title: '请选择要上传的视频', icon: 'none'})
      return
    }
    setSubmitting(true)
    try {
      const result = await uploadToSupabase(formVideoFile, {
        bucket: 'community-videos',
        userId: user.id,
      })
      if (!result.success || !result.data) {
        Taro.showToast({title: '视频上传失败', icon: 'none'})
        return
      }
      const {supabase: supabaseClient} = await import('@/client/supabase')
      const {data: urlData} = supabaseClient.storage
        .from('community-videos')
        .getPublicUrl(result.data.path)

      const res = await submitCommunityVideo({
        userId: user.id,
        exhibitId: formExhibitId,
        title: formTitle.trim(),
        description: formDesc.trim() || undefined,
        videoUrl: urlData.publicUrl,
      })
      if (!res.success) {
        Taro.showToast({title: '投稿失败，请重试', icon: 'none'})
        return
      }
      Taro.showToast({title: '投稿成功，等待审核', icon: 'success'})
      setFormTitle('')
      setFormDesc('')
      setFormExhibitId('')
      setFormVideoFile(null)
      setTab('mine')
      await loadMine()
    } finally {
      setSubmitting(false)
    }
  }, [user, formTitle, formDesc, formExhibitId, formVideoFile, loadMine])

  const handleReview = useCallback(async (videoId: string, approved: boolean) => {
    await reviewCommunityVideo(videoId, approved ? 'approved' : 'rejected')
    setPendingVideos(prev => prev.filter(v => v.id !== videoId))
    Taro.showToast({title: approved ? '已通过' : '已拒绝', icon: 'success'})
  }, [])

  const tabs: {key: TabKey; label: string; icon: string}[] = [
    {key: 'browse', label: '浏览', icon: 'i-mdi-play-circle-outline'},
    {key: 'submit', label: '投稿', icon: 'i-mdi-upload-outline'},
    {key: 'mine', label: '我的', icon: 'i-mdi-account-outline'},
    ...(isAdmin ? [{key: 'admin' as TabKey, label: '审核', icon: 'i-mdi-shield-check-outline'}] : []),
  ]

  return (
    <div className="min-h-screen bg-background">
      {/* 视频播放全屏弹窗 */}
      {playingVideo && (
        <div className="fixed inset-0 bg-black z-50 flex flex-col">
          <div className="flex items-center justify-between px-4 py-3">
            <button
              type="button"
              className="w-10 h-10 flex items-center justify-center leading-none"
              onClick={() => setPlayingVideo(null)}
            >
              <div className="i-mdi-close text-3xl text-white" />
            </button>
            <span className="text-2xl text-white font-bold flex-1 ml-2">{playingVideo.title}</span>
          </div>
          <div style={{height: '56vw'}} className="flex-shrink-0">
            <video
              className="w-full h-full"
              src={playingVideo.video_url}
              controls
              autoPlay
            />
          </div>
          <div className="flex-1 px-4 py-3 overflow-y-auto">
            {playingVideo.exhibit && (
              <p className="text-2xl text-primary mb-1">{playingVideo.exhibit.name}</p>
            )}
            {playingVideo.description && (
              <p className="text-2xl text-white/80 leading-relaxed">{playingVideo.description}</p>
            )}
          </div>
        </div>
      )}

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
          <div className="i-mdi-account-group text-4xl text-white" />
          <h1 className="text-3xl font-bold text-white">手语共创社区</h1>
        </div>
        <p className="text-xl text-white/70">听障朋友共同创作展品手语讲解</p>
      </div>

      {/* Tab */}
      <div className="px-6 mt-4">
        <div className="flex items-center gap-1 bg-muted rounded-xl p-1">
          {tabs.map(t => (
            <button
              key={t.key}
              type="button"
              className={`flex-1 py-3 rounded-lg text-xl font-medium flex items-center justify-center leading-none gap-1 transition ${tab === t.key ? 'bg-primary text-primary-foreground shadow-card' : 'text-muted-foreground'}`}
              onClick={() => setTab(t.key)}
            >
              <div className={`${t.icon} text-xl`} />
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-6 mt-4 pb-8">
        {/* 浏览 */}
        {tab === 'browse' && (
          loading ? (
            <div className="flex flex-col items-center py-12 gap-3">
              <div className="i-mdi-loading text-5xl text-primary animate-spin" />
              <p className="text-2xl text-muted-foreground">加载中...</p>
            </div>
          ) : videos.length === 0 ? (
            <div className="flex flex-col items-center py-16 gap-4">
              <div className="i-mdi-hand-wave text-6xl text-muted-foreground" />
              <p className="text-2xl font-bold text-foreground">社区暂无视频</p>
              <p className="text-xl text-muted-foreground">成为第一个投稿的人吧！</p>
              <button
                type="button"
                className="px-6 py-3 bg-gradient-primary rounded-xl text-primary-foreground text-2xl font-bold flex items-center justify-center leading-none"
                onClick={() => setTab('submit')}
              >
                去投稿
              </button>
            </div>
          ) : (
            videos.map(v => (
              <VideoCard key={v.id} video={v} userId={user?.id} onPlay={handlePlay} onLike={handleLike} />
            ))
          )
        )}

        {/* 投稿 */}
        {tab === 'submit' && (
          <div>
            <div className="bg-card rounded-2xl shadow-card p-4 mb-4">
              <div className="flex items-center gap-2 mb-4">
                <div className="i-mdi-information-outline text-2xl text-primary" />
                <span className="text-2xl font-bold text-foreground">投稿须知</span>
              </div>
              <div className="flex flex-col gap-2">
                {['视频时长建议30秒至5分钟', '画面清晰，手势完整可见', '内容需与所选展品相关', '投稿经审核后发布至社区'].map(tip => (
                  <div key={tip} className="flex items-start gap-2">
                    <div className="i-mdi-check-circle text-xl text-primary flex-shrink-0 mt-1" />
                    <span className="text-xl text-foreground">{tip}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* 表单 */}
            <div className="flex flex-col gap-4">
              <div>
                <div className="flex items-center gap-1 mb-2">
                  <span className="text-2xl text-foreground font-medium">视频标题</span>
                  <span className="text-xl text-destructive">*</span>
                </div>
                <div className="border-2 border-input rounded-xl px-4 py-3 bg-card overflow-hidden">
                  <input
                    className="w-full text-2xl text-foreground bg-transparent outline-none"
                    placeholder="简短描述这个手语讲解视频"
                    value={formTitle}
                    onInput={(e) => {
                      const ev = e as unknown as {detail?: {value?: string}; target?: {value?: string}}
                      setFormTitle(ev.detail?.value ?? ev.target?.value ?? '')
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1 mb-2">
                  <span className="text-2xl text-foreground font-medium">对应展品</span>
                  <span className="text-xl text-destructive">*</span>
                </div>
                <div className="border-2 border-input rounded-xl overflow-hidden bg-card">
                  <select
                    className="w-full text-2xl text-foreground bg-transparent outline-none px-4 py-3"
                    value={formExhibitId}
                    onChange={(e) => setFormExhibitId((e.target as HTMLSelectElement).value)}
                  >
                    <option value="">请选择展品</option>
                    {exhibits.map(ex => (
                      <option key={ex.id} value={ex.id}>{ex.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <span className="text-2xl text-foreground font-medium block mb-2">补充说明（可选）</span>
                <div className="border-2 border-input rounded-xl px-4 py-3 bg-card overflow-hidden">
                  <textarea
                    className="w-full text-2xl text-foreground bg-transparent outline-none"
                    placeholder="对视频内容的补充说明..."
                    rows={3}
                    value={formDesc}
                    onInput={(e) => {
                      const ev = e as unknown as {detail?: {value?: string}; target?: {value?: string}}
                      setFormDesc(ev.detail?.value ?? ev.target?.value ?? '')
                    }}
                  />
                </div>
              </div>

              {/* 视频选择 */}
              <div>
                <div className="flex items-center gap-1 mb-2">
                  <span className="text-2xl text-foreground font-medium">上传视频</span>
                  <span className="text-xl text-destructive">*</span>
                </div>
                {formVideoFile ? (
                  <div className="border-2 border-primary rounded-xl p-4 flex items-center gap-3">
                    <div className="i-mdi-video-check text-4xl text-primary" />
                    <div className="flex-1">
                      <p className="text-2xl text-foreground">视频已选择</p>
                      <p className="text-xl text-muted-foreground">{formVideoFile.name}</p>
                    </div>
                    <button
                      type="button"
                      className="flex items-center justify-center leading-none"
                      onClick={() => setFormVideoFile(null)}
                    >
                      <div className="i-mdi-close text-2xl text-muted-foreground" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="w-full border-2 border-dashed border-border rounded-xl py-8 flex flex-col items-center gap-3 leading-none"
                    onClick={handleSelectVideo}
                  >
                    <div className="i-mdi-upload text-5xl text-muted-foreground" />
                    <span className="text-2xl text-muted-foreground">点击选择视频文件</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                className={`w-full py-4 rounded-2xl text-2xl font-bold flex items-center justify-center leading-none gap-2 transition ${submitting ? 'bg-primary/50 text-primary-foreground' : 'bg-gradient-primary text-primary-foreground shadow-elegant'}`}
                onClick={handleSubmit}
              >
                {submitting ? (
                  <><div className="i-mdi-loading text-3xl animate-spin" />上传中...</>
                ) : (
                  <><div className="i-mdi-send text-3xl" />提交投稿</>
                )}
              </button>
            </div>
          </div>
        )}

        {/* 我的投稿 */}
        {tab === 'mine' && (
          !user ? (
            <div className="flex flex-col items-center py-12 gap-4">
              <div className="i-mdi-account-circle-outline text-6xl text-muted-foreground" />
              <p className="text-2xl font-bold text-foreground">登录后查看我的投稿</p>
              <button
                type="button"
                className="px-6 py-3 bg-gradient-primary rounded-xl text-primary-foreground text-2xl font-bold flex items-center justify-center leading-none"
                onClick={() => Taro.navigateTo({url: '/pages/login/index'})}
              >
                立即登录
              </button>
            </div>
          ) : myVideos.length === 0 ? (
            <div className="flex flex-col items-center py-16 gap-4">
              <div className="i-mdi-video-outline text-6xl text-muted-foreground" />
              <p className="text-2xl font-bold text-foreground">还没有投稿记录</p>
              <button
                type="button"
                className="px-6 py-3 bg-gradient-primary rounded-xl text-primary-foreground text-2xl font-bold flex items-center justify-center leading-none"
                onClick={() => setTab('submit')}
              >
                立即投稿
              </button>
            </div>
          ) : (
            myVideos.map(v => (
              <div key={v.id} className="bg-card rounded-2xl shadow-card p-4 mb-3">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <p className="text-2xl font-bold text-foreground flex-1">{v.title}</p>
                  <StatusBadge status={v.status} />
                </div>
                {v.exhibit && <p className="text-xl text-primary">{v.exhibit.name}</p>}
                <div className="flex items-center gap-3 mt-2">
                  <div className="flex items-center gap-1">
                    <div className="i-mdi-eye-outline text-xl text-muted-foreground" />
                    <span className="text-xl text-muted-foreground">{v.views_count}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="i-mdi-heart-outline text-xl text-muted-foreground" />
                    <span className="text-xl text-muted-foreground">{v.likes_count}</span>
                  </div>
                </div>
              </div>
            ))
          )
        )}

        {/* 管理员审核 */}
        {tab === 'admin' && isAdmin && (
          pendingVideos.length === 0 ? (
            <div className="flex flex-col items-center py-16 gap-4">
              <div className="i-mdi-check-circle-outline text-6xl text-primary" />
              <p className="text-2xl font-bold text-foreground">没有待审核的投稿</p>
            </div>
          ) : (
            pendingVideos.map(v => (
              <div key={v.id} className="bg-card rounded-2xl shadow-card p-4 mb-3">
                <p className="text-2xl font-bold text-foreground mb-1">{v.title}</p>
                {v.exhibit && <p className="text-xl text-primary mb-1">{v.exhibit.name}</p>}
                {v.profile && (
                  <div className="flex items-center gap-1 mb-2">
                    <div className="i-mdi-account-outline text-xl text-muted-foreground" />
                    <span className="text-xl text-muted-foreground">{v.profile.username || '匿名'}</span>
                  </div>
                )}
                <button
                  type="button"
                  className="w-full py-2 mb-2 bg-muted rounded-lg text-2xl text-foreground flex items-center justify-center leading-none gap-1"
                  onClick={() => setPlayingVideo(v)}
                >
                  <div className="i-mdi-play text-2xl text-primary" />
                  预览视频
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="flex-1 py-3 bg-gradient-primary rounded-xl text-primary-foreground text-2xl font-bold flex items-center justify-center leading-none gap-1"
                    onClick={() => handleReview(v.id, true)}
                  >
                    <div className="i-mdi-check text-2xl" />
                    通过
                  </button>
                  <button
                    type="button"
                    className="flex-1 py-3 border-2 border-destructive rounded-xl text-destructive text-2xl font-bold flex items-center justify-center leading-none gap-1"
                    onClick={() => handleReview(v.id, false)}
                  >
                    <div className="i-mdi-close text-2xl" />
                    拒绝
                  </button>
                </div>
              </div>
            ))
          )
        )}
      </div>
    </div>
  )
}
