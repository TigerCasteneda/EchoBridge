import {useState, useCallback, useEffect, useMemo} from 'react'
import Taro, {useShareAppMessage, useShareTimeline, useDidShow} from '@tarojs/taro'
import {WebView} from '@tarojs/components'
import {useAuth} from '@/contexts/AuthContext'
import {
  fetchAvatarPreference, saveAvatarPreference,
  fetchMyModels, saveModelRecord, deleteModel, toggleModelPublic,
  type AvatarModel,
} from '@/db/api'
import {AVATAR_CATALOG, type AvatarConfig} from '@/db/types'
import {selectMessageFile, uploadToSupabase} from '@/utils/upload'
import {supabase} from '@/client/supabase'

// 手语动作帧序列（纯CSS关键帧动画）
const SIGN_PHRASES = [
  {label: '欢迎', frames: ['双手前推', '掌心向外', '缓缓展开']},
  {label: '展品', frames: ['指向远方', '双手托举', '画圈展示']},
  {label: '自然', frames: ['双手从中心展开', '向上抬起', '轻轻摇摆']},
  {label: '感谢', frames: ['双手合十', '向前鞠躬', '微微点头']},
]

// 数字人动画组件
function AvatarAnimator({avatar, isPlaying, phrase}: {
  avatar: AvatarConfig
  isPlaying: boolean
  phrase: string
}) {
  const primaryBg = avatar.id === 'xiao_ming' ? '#3B82F6'
    : avatar.id === 'xiao_hong' ? '#EC4899'
    : avatar.id === 'teacher_li' ? '#0D9488'
    : '#7C3AED'
  const accentBg = avatar.id === 'xiao_ming' ? '#FBBF24'
    : avatar.id === 'xiao_hong' ? '#FCA5A5'
    : avatar.id === 'teacher_li' ? '#F59E0B'
    : '#22D3EE'

  return (
    <div className="flex flex-col items-center">
      {/* 数字人SVG动画容器 */}
      <div
        className="relative flex items-center justify-center"
        style={{width: '200px', height: '260px'}}
      >
        {/* 背景光晕 */}
        <div
          className="absolute inset-0 rounded-full opacity-20"
          style={{
            background: `radial-gradient(circle, ${primaryBg}, transparent)`,
            transform: isPlaying ? 'scale(1.1)' : 'scale(1)',
            transition: 'transform 0.6s ease',
          }}
        />

        {/* 身体 */}
        <div className="relative flex flex-col items-center" style={{gap: '4px'}}>
          {/* 头部 */}
          <div
            className="rounded-full flex items-center justify-center text-5xl"
            style={{
              width: '80px', height: '80px',
              background: primaryBg,
              animation: isPlaying ? 'avatarNod 1.2s ease-in-out infinite' : 'none',
            }}
          >
            {avatar.emoji}
          </div>

          {/* 颈部 */}
          <div style={{width: '12px', height: '16px', background: primaryBg, borderRadius: '4px'}} />

          {/* 身体 */}
          <div
            className="relative flex items-center justify-center"
            style={{
              width: '100px', height: '90px',
              background: primaryBg,
              borderRadius: '16px 16px 12px 12px',
            }}
          >
            {/* 胸口标志 */}
            <div
              className="rounded-full flex items-center justify-center"
              style={{width: '32px', height: '32px', background: accentBg}}
            >
              <div className="i-mdi-hand-wave text-2xl" style={{color: primaryBg}} />
            </div>

            {/* 左臂 */}
            <div
              className="absolute"
              style={{
                left: '-24px', top: '10px',
                width: '20px', height: '60px',
                background: primaryBg,
                borderRadius: '10px',
                transformOrigin: 'top center',
                animation: isPlaying ? 'avatarLeftArm 1.2s ease-in-out infinite' : 'none',
              }}
            >
              {/* 左手 */}
              <div
                className="absolute bottom-0 left-1/2"
                style={{
                  transform: 'translateX(-50%)',
                  width: '20px', height: '20px',
                  background: accentBg,
                  borderRadius: '50%',
                }}
              />
            </div>

            {/* 右臂 */}
            <div
              className="absolute"
              style={{
                right: '-24px', top: '10px',
                width: '20px', height: '60px',
                background: primaryBg,
                borderRadius: '10px',
                transformOrigin: 'top center',
                animation: isPlaying ? 'avatarRightArm 1.2s ease-in-out infinite 0.3s' : 'none',
              }}
            >
              {/* 右手 */}
              <div
                className="absolute bottom-0 left-1/2"
                style={{
                  transform: 'translateX(-50%)',
                  width: '20px', height: '20px',
                  background: accentBg,
                  borderRadius: '50%',
                }}
              />
            </div>
          </div>

          {/* 腿部 */}
          <div className="flex items-end gap-2" style={{marginTop: '4px'}}>
            <div
              style={{
                width: '40px', height: '60px',
                background: primaryBg,
                borderRadius: '8px 8px 12px 12px',
                animation: isPlaying ? 'avatarLeftLeg 1.6s ease-in-out infinite' : 'none',
              }}
            />
            <div
              style={{
                width: '40px', height: '60px',
                background: primaryBg,
                borderRadius: '8px 8px 12px 12px',
                animation: isPlaying ? 'avatarRightLeg 1.6s ease-in-out infinite 0.4s' : 'none',
              }}
            />
          </div>
        </div>
      </div>

      {/* 动作状态文字 */}
      <div className="mt-2 px-4 py-2 rounded-full" style={{background: primaryBg}}>
        <span className="text-xl text-white font-medium">
          {isPlaying ? `正在演示「${phrase}」手语` : '点击播放查看手语演示'}
        </span>
      </div>
    </div>
  )
}

export default function AvatarPage() {
  useShareAppMessage(() => ({title: '回声桥 — AI手语数字人'}))
  useShareTimeline(() => ({title: '回声桥 — AI手语数字人'}))

  const {user} = useAuth()

  // 标签页：avatar=数字人形象  models=3D模型库
  const [tab, setTab] = useState<'avatar' | 'models'>('avatar')

  // ─── 数字人形象 state ─────────────────────────────────────────────
  const [selectedId, setSelectedId] = useState<string>('xiao_ming')
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentPhraseIdx, setCurrentPhraseIdx] = useState(0)
  const [saving, setSaving] = useState(false)

  const selectedAvatar = useMemo(
    () => AVATAR_CATALOG.find(a => a.id === selectedId) || AVATAR_CATALOG[0],
    [selectedId]
  )

  useEffect(() => {
    if (user) {
      fetchAvatarPreference(user.id).then(id => {
        if (id) setSelectedId(id)
      })
    }
  }, [user])

  const handleSave = useCallback(async () => {
    if (!user) {
      Taro.showToast({title: '请先登录后保存偏好', icon: 'none'})
      return
    }
    setSaving(true)
    await saveAvatarPreference(user.id, selectedId)
    setSaving(false)
    Taro.showToast({title: '形象已保存', icon: 'success'})
  }, [user, selectedId])

  const handlePlay = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false)
      return
    }
    setIsPlaying(true)
    let idx = 0
    setCurrentPhraseIdx(0)
    const timer = setInterval(() => {
      idx++
      if (idx >= SIGN_PHRASES.length) {
        clearInterval(timer)
        setIsPlaying(false)
        return
      }
      setCurrentPhraseIdx(idx)
    }, 2000)
  }, [isPlaying])

  // ─── 3D 模型库 state ──────────────────────────────────────────────
  const [models, setModels] = useState<AvatarModel[]>([])
  const [loadingModels, setLoadingModels] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)  // WebView 地址
  const [uploadProgress, setUploadProgress] = useState(0)

  const supabaseUrl = process.env.TARO_APP_SUPABASE_URL || ''
  const viewerBase = `${supabaseUrl}/functions/v1/model-viewer`

  const loadModels = useCallback(async () => {
    if (!user) return
    setLoadingModels(true)
    try {
      const list = await fetchMyModels()
      setModels(list)
    } catch {
      Taro.showToast({title: '加载模型列表失败', icon: 'none'})
    } finally {
      setLoadingModels(false)
    }
  }, [user])

  useEffect(() => {
    if (tab === 'models') loadModels()
  }, [tab, loadModels])

  useDidShow(() => {
    if (tab === 'models') loadModels()
  })

  /** 选择并上传 GLB 文件 */
  const handleUploadModel = useCallback(async () => {
    if (!user) {
      Taro.showToast({title: '请先登录', icon: 'none'})
      return
    }
    // 选择文件（从聊天文件或系统文件选择器）
    const file = await selectMessageFile({
      count: 1,
      type: 'file',
      extension: ['glb'],
    })
    if (!file) return

    const fileName = (file as any).name || 'model.glb'
    if (!fileName.toLowerCase().endsWith('.glb')) {
      Taro.showToast({title: '请选择 .glb 格式文件', icon: 'none'})
      return
    }
    const modelName = fileName.replace(/\.glb$/i, '')

    setUploading(true)
    setUploadProgress(10)
    try {
      // 为 GLB 补充 type 字段（微信选文件可能缺 type）
      const fileWithType = {
        ...(file as any),
        type: (file as any).type || 'model/gltf-binary',
      }
      const result = await uploadToSupabase(fileWithType as any, {
        bucket: 'models',
        userId: user.id,
      })
      if (!result.success || !result.data) {
        throw new Error(result.error || '上传失败')
      }
      setUploadProgress(80)
      const {data: urlData} = supabase.storage.from('models').getPublicUrl(result.data.path)
      await saveModelRecord({
        user_id: user.id,
        name: modelName,
        file_path: result.data.path,
        file_url: urlData.publicUrl,
        file_size: (file as any).size,
      })
      setUploadProgress(100)
      Taro.showToast({title: '上传成功', icon: 'success'})
      await loadModels()
    } catch (err: any) {
      Taro.showToast({title: err.message || '上传失败', icon: 'none'})
    } finally {
      setUploading(false)
      setUploadProgress(0)
    }
  }, [user, loadModels])

  /** 打开 WebView 预览 */
  const handlePreview = useCallback((model: AvatarModel) => {
    const url = `${viewerBase}?url=${encodeURIComponent(model.file_url)}&name=${encodeURIComponent(model.name)}`
    setPreviewUrl(url)
  }, [viewerBase])

  /** 删除模型 */
  const handleDelete = useCallback((model: AvatarModel) => {
    Taro.showModal({
      title: '删除确认',
      content: `确定删除「${model.name}」吗？`,
      success: async (res) => {
        if (!res.confirm) return
        try {
          await deleteModel(model.id, model.file_path)
          setModels(prev => prev.filter(m => m.id !== model.id))
          Taro.showToast({title: '已删除', icon: 'success'})
        } catch {
          Taro.showToast({title: '删除失败', icon: 'none'})
        }
      },
    })
  }, [])

  /** 切换公开/私有 */
  const handleTogglePublic = useCallback(async (model: AvatarModel) => {
    try {
      await toggleModelPublic(model.id, !model.is_public)
      setModels(prev => prev.map(m => m.id === model.id ? {...m, is_public: !m.is_public} : m))
    } catch {
      Taro.showToast({title: '操作失败', icon: 'none'})
    }
  }, [])

  // WebView 预览模式（全屏）
  if (previewUrl) {
    return (
      <div style={{height: '100vh', display: 'flex', flexDirection: 'column'}}>
        {/* 顶部关闭栏 */}
        <div className="flex items-center gap-3 px-4 py-3 bg-background border-b border-border">
          <button
            type="button"
            className="w-14 h-14 rounded-xl bg-gradient-primary flex items-center justify-center leading-none"
            onClick={() => setPreviewUrl(null)}
          >
            <div className="i-mdi-arrow-left text-3xl text-white" />
          </button>
          <span className="text-2xl font-bold text-foreground">3D 模型预览</span>
          <span className="text-xl text-muted-foreground ml-2">双指缩放 · 拖动旋转</span>
        </div>
        <WebView src={previewUrl} style={{flex: 1}} />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* 内联关键帧动画 */}
      <style>{`
        @keyframes avatarNod {
          0%, 100% { transform: rotate(-3deg); }
          50% { transform: rotate(3deg); }
        }
        @keyframes avatarLeftArm {
          0%, 100% { transform: rotate(-20deg); }
          50% { transform: rotate(30deg) translateX(-4px); }
        }
        @keyframes avatarRightArm {
          0%, 100% { transform: rotate(20deg); }
          50% { transform: rotate(-30deg) translateX(4px); }
        }
        @keyframes avatarLeftLeg {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-6px); }
        }
        @keyframes avatarRightLeg {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-6px); }
        }
      `}</style>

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
          <div className="i-mdi-robot-happy text-4xl text-white" />
          <h1 className="text-3xl font-bold text-white">AI手语数字人</h1>
        </div>
        <p className="text-xl text-white/70">选择专属数字人形象，后续将接入3D真实手语演示</p>
        <div className="mt-3 inline-flex items-center gap-2 bg-white/15 rounded-full px-3 py-2">
          <div className="i-mdi-flask-outline text-xl text-white/80" />
          <span className="text-xl text-white/80">Demo 演示版</span>
        </div>
      </div>

      {/* Tab 切换 */}
      <div className="px-6 mt-5">
        <div className="flex bg-muted rounded-2xl p-1 gap-1">
          {([
            {key: 'avatar', icon: 'i-mdi-robot-happy', label: '数字人形象'},
            {key: 'models', icon: 'i-mdi-cube-outline', label: '3D模型库'},
          ] as const).map(t => (
            <button
              key={t.key}
              type="button"
              className={`flex-1 py-3 rounded-xl flex items-center justify-center leading-none gap-2 text-2xl font-medium transition ${tab === t.key ? 'bg-card shadow-card text-primary' : 'text-muted-foreground'}`}
              onClick={() => setTab(t.key)}
            >
              <div className={`${t.icon} text-2xl`} />
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* ══════════ 3D 模型库 Tab ══════════ */}
      {tab === 'models' && (
        <div className="px-6 mt-5 pb-10">
          {/* 上传入口 */}
          <button
            type="button"
            className={`w-full py-5 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2 transition mb-5 ${uploading ? 'border-primary/40 bg-primary/5' : 'border-primary bg-primary/10'}`}
            onClick={handleUploadModel}
          >
            {uploading ? (
              <>
                <div className="i-mdi-loading text-5xl text-primary animate-spin" />
                <span className="text-2xl font-bold text-primary">上传中 {uploadProgress}%</span>
                <span className="text-xl text-muted-foreground">请稍候，正在处理 GLB 文件</span>
              </>
            ) : (
              <>
                <div className="i-mdi-cube-send text-5xl text-primary" />
                <span className="text-2xl font-bold text-primary">上传 GLB 模型</span>
                <span className="text-xl text-muted-foreground">从聊天文件或设备选择 .glb 文件</span>
                <span className="text-xl text-muted-foreground">最大 50 MB</span>
              </>
            )}
          </button>

          {/* 说明提示 */}
          <div className="bg-card rounded-2xl shadow-card p-4 mb-5 flex gap-3 items-start">
            <div className="i-mdi-information-outline text-2xl text-primary mt-1 shrink-0" />
            <div className="flex flex-col gap-1">
              <span className="text-2xl font-bold text-foreground">使用说明</span>
              <span className="text-xl text-muted-foreground">支持 GLB 格式（glTF 2.0 二进制），含材质、贴图、动画的单文件格式</span>
              <span className="text-xl text-muted-foreground">预览页支持旋转、缩放、自动旋转</span>
            </div>
          </div>

          {/* 模型列表 */}
          {!user ? (
            <div className="flex flex-col items-center gap-3 py-12">
              <div className="i-mdi-account-lock-outline text-6xl text-muted-foreground" />
              <span className="text-2xl text-muted-foreground">登录后上传和管理 3D 模型</span>
            </div>
          ) : loadingModels ? (
            <div className="flex flex-col items-center gap-3 py-12">
              <div className="i-mdi-loading text-5xl text-primary animate-spin" />
              <span className="text-2xl text-muted-foreground">加载中…</span>
            </div>
          ) : models.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12">
              <div className="i-mdi-cube-off-outline text-6xl text-muted-foreground" />
              <span className="text-2xl text-muted-foreground">还没有上传任何 3D 模型</span>
              <span className="text-xl text-muted-foreground">点击上方按钮上传第一个 GLB 文件</span>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {models.map(model => (
                <div key={model.id} className="bg-card rounded-2xl shadow-card p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-14 h-14 rounded-xl bg-gradient-primary flex items-center justify-center shrink-0">
                      <div className="i-mdi-cube-outline text-3xl text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-2xl font-bold text-foreground truncate">{model.name}</p>
                      <p className="text-xl text-muted-foreground">
                        {model.file_size ? `${(model.file_size / 1024 / 1024).toFixed(1)} MB` : 'GLB 模型'}
                        {' · '}
                        {new Date(model.created_at).toLocaleDateString('zh-CN')}
                      </p>
                    </div>
                    <div className={`px-2 py-1 rounded-lg text-xl ${model.is_public ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                      {model.is_public ? '公开' : '私有'}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="flex-1 py-3 rounded-xl bg-gradient-primary flex items-center justify-center leading-none gap-2 text-xl text-white font-medium"
                      onClick={() => handlePreview(model)}
                    >
                      <div className="i-mdi-eye-outline text-2xl" />
                      预览
                    </button>
                    <button
                      type="button"
                      className="flex-1 py-3 rounded-xl bg-muted flex items-center justify-center leading-none gap-2 text-xl text-muted-foreground font-medium"
                      onClick={() => handleTogglePublic(model)}
                    >
                      <div className={`${model.is_public ? 'i-mdi-lock-outline' : 'i-mdi-earth'} text-2xl`} />
                      {model.is_public ? '设为私有' : '设为公开'}
                    </button>
                    <button
                      type="button"
                      className="w-14 h-14 rounded-xl bg-destructive/10 flex items-center justify-center leading-none"
                      onClick={() => handleDelete(model)}
                    >
                      <div className="i-mdi-delete-outline text-2xl text-destructive" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ══════════ 数字人形象 Tab ══════════ */}
      {tab === 'avatar' && <>

      {/* 数字人展示区 */}
      <div className="px-6 mt-6">
        <div className="bg-card rounded-3xl shadow-elegant p-6 flex flex-col items-center">
          <AvatarAnimator
            avatar={selectedAvatar}
            isPlaying={isPlaying}
            phrase={SIGN_PHRASES[currentPhraseIdx]?.label || ''}
          />

          {/* 当前词汇帧 */}
          {isPlaying && (
            <div className="mt-4 w-full">
              <div className="flex items-center justify-between mb-2">
                <span className="text-2xl font-bold text-foreground">
                  当前手语：{SIGN_PHRASES[currentPhraseIdx]?.label}
                </span>
                <span className="text-xl text-muted-foreground">{currentPhraseIdx + 1}/{SIGN_PHRASES.length}</span>
              </div>
              <div className="flex gap-2">
                {SIGN_PHRASES[currentPhraseIdx]?.frames.map((f, i) => (
                  <div
                    key={i}
                    className="flex-1 bg-muted rounded-xl py-2 flex items-center justify-center"
                  >
                    <span className="text-xl text-foreground text-center">{f}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 播放按钮 */}
          <button
            type="button"
            className={`mt-4 w-full py-4 rounded-2xl text-2xl font-bold flex items-center justify-center leading-none gap-2 transition ${isPlaying ? 'bg-muted text-foreground' : 'bg-gradient-primary text-primary-foreground shadow-elegant'}`}
            onClick={handlePlay}
          >
            {isPlaying ? (
              <><div className="i-mdi-stop text-3xl" />停止演示</>
            ) : (
              <><div className="i-mdi-play text-3xl" />播放手语演示</>
            )}
          </button>
        </div>
      </div>

      {/* 形象选择 */}
      <div className="px-6 mt-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-2xl font-bold text-foreground">选择数字人形象</h2>
          <div className="flex items-center gap-1">
            <div className="i-mdi-cube-outline text-xl text-muted-foreground" />
            <span className="text-xl text-muted-foreground">后续接入3D形象</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {AVATAR_CATALOG.map(avatar => (
            <div
              key={avatar.id}
              className={`rounded-2xl p-4 flex flex-col items-center gap-2 transition border-2 ${selectedId === avatar.id ? 'border-primary bg-primary/10' : 'border-transparent bg-card shadow-card'}`}
              onClick={() => setSelectedId(avatar.id)}
            >
              <div className="text-5xl">{avatar.emoji}</div>
              <p className="text-2xl font-bold text-foreground">{avatar.name}</p>
              <p className="text-xl text-muted-foreground text-center">{avatar.description}</p>
              {selectedId === avatar.id && (
                <div className="flex items-center gap-1">
                  <div className="i-mdi-check-circle text-xl text-primary" />
                  <span className="text-xl text-primary font-medium">已选择</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 功能说明 */}
      <div className="px-6 mt-6">
        <div className="bg-card rounded-2xl shadow-card p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="i-mdi-road-variant text-2xl text-primary" />
            <span className="text-2xl font-bold text-foreground">功能规划</span>
          </div>
          <div className="flex flex-col gap-3">
            {[
              {icon: 'i-mdi-check-circle', color: 'text-primary', label: '数字人形象选择', done: true},
              {icon: 'i-mdi-check-circle', color: 'text-primary', label: 'CSS动画手语演示', done: true},
              {icon: 'i-mdi-timer-sand', color: 'text-amber-500', label: '3D真实手语动作库', done: false},
              {icon: 'i-mdi-timer-sand', color: 'text-amber-500', label: 'AI文字转手语实时生成', done: false},
              {icon: 'i-mdi-timer-sand', color: 'text-amber-500', label: '展品讲解全程手语配音', done: false},
            ].map(item => (
              <div key={item.label} className="flex items-center gap-3">
                <div className={`${item.icon} text-2xl ${item.color}`} />
                <span className={`text-2xl ${item.done ? 'text-foreground' : 'text-muted-foreground'}`}>
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 保存按钮 */}
      <div className="px-6 mt-6 pb-10">
        <button
          type="button"
          className={`w-full py-4 rounded-2xl text-2xl font-bold flex items-center justify-center leading-none gap-2 transition ${saving ? 'bg-primary/50 text-primary-foreground' : 'bg-gradient-primary text-primary-foreground shadow-elegant'}`}
          onClick={handleSave}
        >
          {saving ? (
            <><div className="i-mdi-loading text-3xl animate-spin" />保存中...</>
          ) : (
            <><div className="i-mdi-content-save text-3xl" />保存我的形象偏好</>
          )}
        </button>
        <p className="text-xl text-muted-foreground text-center mt-2">
          登录后可将偏好同步至云端
        </p>
      </div>

      </> /* end tab === 'avatar' */}
    </div>
  )
}
