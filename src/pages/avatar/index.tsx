import {useState, useCallback, useEffect, useMemo} from 'react'
import Taro, {useShareAppMessage, useShareTimeline, useDidShow} from '@tarojs/taro'
import {useAuth} from '@/contexts/AuthContext'
import {
  fetchAvatarPreference, saveAvatarPreference,
  fetchMyModels, saveModelRecord, deleteModel, toggleModelPublic, updateModelNarration,
  type AvatarModel,
} from '@/db/api'
import {AVATAR_CATALOG, type AvatarConfig} from '@/db/types'
import {selectMessageFile} from '@/utils/upload'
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
  const [uploadProgress, setUploadProgress] = useState(0)

  // 讲解文字编辑弹窗
  const [editingModel, setEditingModel] = useState<AvatarModel | null>(null)
  const [editNarration, setEditNarration] = useState('')
  const [savingNarration, setSavingNarration] = useState(false)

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
    const fileSizeBytes = (file as any).size || 0
    if (fileSizeBytes > 100 * 1024 * 1024) {
      Taro.showToast({title: '文件不能超过 100 MB', icon: 'none'})
      return
    }
    // 大文件提前提示
    if (fileSizeBytes > 50 * 1024 * 1024) {
      Taro.showToast({title: '文件较大，上传和加载可能需要较长时间', icon: 'none'})
    }
    const modelName = fileName.replace(/\.glb$/i, '')

    setUploading(true)
    setUploadProgress(10)
    try {
      const supabaseUrl = process.env.TARO_APP_SUPABASE_URL || ''
      const anonKey = process.env.TARO_APP_SUPABASE_ANON_KEY || ''
      const ext = fileName.split('.').pop()?.toLowerCase() || 'glb'
      const storagePath = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`

      const {data: sessionData} = await supabase.auth.getSession()
      const accessToken = sessionData?.session?.access_token || anonKey

      // ── TUS 分块上传，绕开平台代理的单次请求体大小限制 ──────────
      // 每块 6 MB，每个 PATCH 请求体远小于代理 body 上限。
      const CHUNK = 6 * 1024 * 1024 // 6 MB / chunk
      const isWeapp = Taro.getEnv() === Taro.ENV_TYPE.WEAPP

      // 纯 JS base64（只处理 ASCII 字符串，用于 TUS metadata）
      const b64 = (str: string) => {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
        let out = ''
        let i = 0
        const bytes: number[] = []
        for (let k = 0; k < str.length; k++) bytes.push(str.charCodeAt(k))
        while (i < bytes.length) {
          const b0 = bytes[i++] ?? 0, b1 = bytes[i++] ?? 0, b2 = bytes[i++] ?? 0
          out += chars[b0 >> 2]
          out += chars[((b0 & 3) << 4) | (b1 >> 4)]
          out += i - 1 < bytes.length + 1 ? chars[((b1 & 15) << 2) | (b2 >> 6)] : '='
          out += i <= bytes.length ? chars[b2 & 63] : '='
        }
        return out
      }

      const tusHeaders: Record<string, string> = {
        'Authorization': `Bearer ${accessToken}`,
        'apikey': anonKey,
        'Tus-Resumable': '1.0.0',
      }

      // Step 1: 创建 TUS 上传任务（空 body POST）
      const metadata = [
        `bucketName ${b64('models')}`,
        `objectName ${b64(storagePath)}`,
        `contentType ${b64('model/gltf-binary')}`,
        `cacheControl ${b64('3600')}`,
      ].join(',')

      let uploadLocation = ''
      if (isWeapp) {
        const createRes = await new Promise<any>((resolve, reject) => {
          Taro.request({
            url: `${supabaseUrl}/storage/v1/upload/resumable`,
            method: 'POST',
            header: {
              ...tusHeaders,
              'Upload-Length': String(fileSizeBytes),
              'Upload-Metadata': metadata,
              'Content-Length': '0',
            },
            data: '',
            success: resolve,
            fail: reject,
          })
        })
        if (createRes.statusCode !== 201) {
          throw new Error(`TUS 创建失败: ${JSON.stringify(createRes.data)}`)
        }
        uploadLocation = createRes.header?.['Location'] || createRes.header?.['location'] || ''
      } else {
        const createRes = await fetch(`${supabaseUrl}/storage/v1/upload/resumable`, {
          method: 'POST',
          headers: {
            ...tusHeaders,
            'Upload-Length': String(fileSizeBytes),
            'Upload-Metadata': metadata,
            'Content-Length': '0',
          },
        })
        if (createRes.status !== 201) {
          throw new Error(`TUS 创建失败: ${createRes.status}`)
        }
        uploadLocation = createRes.headers.get('Location') || ''
      }

      if (!uploadLocation) throw new Error('TUS 未返回上传地址')
      // 转为绝对 URL
      if (uploadLocation.startsWith('/')) {
        uploadLocation = `${supabaseUrl}${uploadLocation}`
      }

      // Step 2: 分块 PATCH 上传
      const totalChunks = Math.ceil(fileSizeBytes / CHUNK)
      for (let ci = 0; ci < totalChunks; ci++) {
        const offset = ci * CHUNK
        const chunkSize = Math.min(CHUNK, fileSizeBytes - offset)

        setUploadProgress(10 + Math.round(((ci + 0.5) / totalChunks) * 80))

        if (isWeapp) {
          // 微信：用 getFileSystemManager 读取 ArrayBuffer 分块
          const fs = Taro.getFileSystemManager()
          const tempPath = (file as any).tempFilePath as string
          const chunkBuf: ArrayBuffer = await new Promise((resolve, reject) => {
            fs.readFile({
              filePath: tempPath,
              position: offset,
              length: chunkSize,
              success: (r: any) => resolve(r.data as ArrayBuffer),
              fail: (e: any) => reject(new Error(e.errMsg || '读取文件失败')),
            })
          })
          const patchRes = await new Promise<any>((resolve, reject) => {
            Taro.request({
              url: uploadLocation,
              method: 'PATCH',
              header: {
                ...tusHeaders,
                'Content-Type': 'application/offset+octet-stream',
                'Content-Length': String(chunkSize),
                'Upload-Offset': String(offset),
              },
              data: chunkBuf,
              responseType: 'text',
              success: resolve,
              fail: reject,
            })
          })
          if (patchRes.statusCode !== 204 && patchRes.statusCode !== 200) {
            throw new Error(`分块 ${ci + 1} 上传失败: ${patchRes.statusCode} ${JSON.stringify(patchRes.data)}`)
          }
        } else {
          // H5：用 File.slice 读取分块
          const fileObj = file as File
          const chunk = fileObj.slice(offset, offset + chunkSize)
          const patchRes = await fetch(uploadLocation, {
            method: 'PATCH',
            headers: {
              ...tusHeaders,
              'Content-Type': 'application/offset+octet-stream',
              'Content-Length': String(chunkSize),
              'Upload-Offset': String(offset),
            },
            body: chunk,
          })
          if (patchRes.status !== 204 && patchRes.status !== 200) {
            const msg = await patchRes.text()
            throw new Error(`分块 ${ci + 1} 上传失败: ${patchRes.status} ${msg}`)
          }
        }
      }

      setUploadProgress(92)
      const publicUrl = `${supabaseUrl}/storage/v1/object/public/models/${storagePath}`

      await saveModelRecord({
        user_id: user.id,
        name: modelName,
        file_path: storagePath,
        file_url: publicUrl,
        file_size: fileSizeBytes,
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

  /** 打开 model-preview 独立页预览（携带讲解文字） */
  const handlePreview = useCallback((model: AvatarModel) => {
    Taro.navigateTo({
      url: `/pages/model-preview/index?url=${encodeURIComponent(model.file_url)}&name=${encodeURIComponent(model.name)}${model.narration ? `&narration=${encodeURIComponent(model.narration)}` : ''}`,
    })
  }, [])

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

  /** 打开讲解文字编辑弹窗 */
  const handleEditNarration = useCallback((model: AvatarModel) => {
    setEditingModel(model)
    setEditNarration(model.narration || '')
  }, [])

  /** 保存讲解文字 */
  const handleSaveNarration = useCallback(async () => {
    if (!editingModel) return
    setSavingNarration(true)
    try {
      await updateModelNarration(editingModel.id, editNarration)
      setModels(prev => prev.map(m => m.id === editingModel.id ? {...m, narration: editNarration} : m))
      setEditingModel(null)
      Taro.showToast({title: '讲解文字已保存', icon: 'success'})
    } catch {
      Taro.showToast({title: '保存失败', icon: 'none'})
    } finally {
      setSavingNarration(false)
    }
  }, [editingModel, editNarration])

  // 讲解文字编辑弹窗
  if (editingModel) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        {/* 顶栏 */}
        <div className="flex items-center gap-3 px-6 py-4 border-b border-border">
          <button
            type="button"
            className="w-14 h-14 rounded-xl bg-gradient-primary flex items-center justify-center leading-none"
            onClick={() => setEditingModel(null)}
          >
            <div className="i-mdi-arrow-left text-3xl text-white" />
          </button>
          <div className="flex flex-col">
            <span className="text-2xl font-bold text-foreground">编辑讲解文字</span>
            <span className="text-xl text-muted-foreground">{editingModel.name}</span>
          </div>
        </div>

        <div className="flex-1 px-6 py-5 flex flex-col gap-4">
          {/* 说明 */}
          <div className="bg-primary/10 rounded-2xl p-4 flex gap-3 items-start">
            <div className="i-mdi-volume-high text-2xl text-primary mt-1 shrink-0" />
            <span className="text-xl text-foreground">填写讲解内容，数字人将在展示 3D 模型时为访客朗读这段文字</span>
          </div>

          {/* 文本输入区 */}
          <div className="border-2 border-input rounded-2xl px-4 py-3 bg-card flex-1">
            <textarea
              className="w-full bg-transparent outline-none text-2xl text-foreground resize-none"
              style={{height: '40vh'}}
              placeholder="请输入讲解内容，例如：这是一只侏罗纪晚期的马门溪龙，体长可达26米，是目前已知体型最大的蜥脚类恐龙之一……"
              value={editNarration}
              onInput={(e) => { const ev = e as any; setEditNarration(ev.detail?.value ?? ev.target?.value ?? '') }}
            />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xl text-muted-foreground">{editNarration.length} 字</span>
            {editNarration.length > 0 && (
              <button
                type="button"
                className="text-xl text-destructive"
                onClick={() => setEditNarration('')}
              >清空</button>
            )}
          </div>
        </div>

        {/* 保存按钮 */}
        <div className="px-6 pb-10">
          <button
            type="button"
            className={`w-full py-4 rounded-2xl text-2xl font-bold flex items-center justify-center leading-none gap-2 transition ${savingNarration ? 'bg-primary/50 text-primary-foreground' : 'bg-gradient-primary text-primary-foreground shadow-elegant'}`}
            onClick={handleSaveNarration}
          >
            {savingNarration ? (
              <><div className="i-mdi-loading text-3xl animate-spin" />保存中…</>
            ) : (
              <><div className="i-mdi-content-save text-3xl" />保存讲解文字</>
            )}
          </button>
        </div>
      </div>
    )
  }

  // WebView 预览已迁移到独立的 model-preview 页面（pages/model-preview/index.tsx）
  // wx.miniProgram.navigateBack() 可正确返回到 avatar 页面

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
                <span className="text-xl text-muted-foreground">最大 100 MB，支持含动画/材质的 GLB</span>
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
                      className="flex-1 py-3 rounded-xl bg-muted flex items-center justify-center leading-none gap-2 text-xl text-foreground font-medium"
                      onClick={() => handleEditNarration(model)}
                    >
                      <div className="i-mdi-microphone-outline text-2xl" />
                      讲解
                    </button>
                    <button
                      type="button"
                      className="flex-1 py-3 rounded-xl bg-muted flex items-center justify-center leading-none gap-2 text-xl text-muted-foreground font-medium"
                      onClick={() => handleTogglePublic(model)}
                    >
                      <div className={`${model.is_public ? 'i-mdi-lock-outline' : 'i-mdi-earth'} text-2xl`} />
                      {model.is_public ? '私有' : '公开'}
                    </button>
                    <button
                      type="button"
                      className="w-14 h-14 rounded-xl bg-destructive/10 flex items-center justify-center leading-none"
                      onClick={() => handleDelete(model)}
                    >
                      <div className="i-mdi-delete-outline text-2xl text-destructive" />
                    </button>
                  </div>
                  {/* 有讲解文字时显示摘要 */}
                  {model.narration && (
                    <div className="mt-3 bg-muted rounded-xl px-3 py-2 flex items-start gap-2">
                      <div className="i-mdi-volume-high text-xl text-primary mt-1 shrink-0" />
                      <span className="text-xl text-muted-foreground line-clamp-2">{model.narration}</span>
                    </div>
                  )}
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
