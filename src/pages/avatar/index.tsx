import {useState, useCallback, useEffect, useMemo} from 'react'
import Taro, {useShareAppMessage, useShareTimeline} from '@tarojs/taro'
import {useAuth} from '@/contexts/AuthContext'
import {fetchAvatarPreference, saveAvatarPreference} from '@/db/api'
import {AVATAR_CATALOG, type AvatarConfig} from '@/db/types'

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
    // 自动轮播手语词汇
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
          className="w-10 h-10 flex items-center justify-center leading-none mb-3"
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
    </div>
  )
}
