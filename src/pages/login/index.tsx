import {useState, useCallback} from 'react'
import Taro, {useShareAppMessage, useShareTimeline} from '@tarojs/taro'
import {useAuth} from '@/contexts/AuthContext'
import {useT} from '@/i18n'
import {STORAGE_KEY_REDIRECT_PATH} from '@/components/RouteGuard'

type Mode = 'login' | 'register'

function getTabBarPages(): string[] {
  try {
    const app = Taro.getApp()
    const list = app?.config?.tabBar?.list || []
    return list.map((item: {pagePath: string}) => `/${item.pagePath}`)
  } catch {
    return ['/pages/home/index', '/pages/records/index', '/pages/settings/index']
  }
}

export default function LoginPage() {
  useShareAppMessage(() => ({title: '回声桥 — 听障人士博物馆无障碍导览'}))
  useShareTimeline(() => ({title: '回声桥 — 听障人士博物馆无障碍导览'}))

  const {signInWithUsername, signUpWithUsername, signInWithWechat} = useAuth()
  const {t} = useT()
  const [mode, setMode] = useState<Mode>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [agreed, setAgreed] = useState(false)

  const redirectAfterLogin = useCallback(() => {
    const path = Taro.getStorageSync(STORAGE_KEY_REDIRECT_PATH) || '/pages/home/index'
    Taro.removeStorageSync(STORAGE_KEY_REDIRECT_PATH)
    const tabBarPages = getTabBarPages()
    const normalizedPath = path.startsWith('/') ? path : `/${path}`
    if (tabBarPages.some((p) => normalizedPath.includes(p))) {
      Taro.switchTab({url: normalizedPath})
    } else {
      Taro.redirectTo({url: normalizedPath})
    }
  }, [])

  const handleSubmit = useCallback(async () => {
    if (!username.trim() || !password.trim()) {
      Taro.showToast({title: t.loginEmptyError, icon: 'none'})
      return
    }
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      Taro.showToast({title: t.loginUsernameError, icon: 'none'})
      return
    }
    if (!agreed) {
      Taro.showToast({title: t.loginAgreeError, icon: 'none'})
      return
    }
    setLoading(true)
    try {
      if (mode === 'login') {
        const {error} = await signInWithUsername(username.trim(), password)
        if (error) {
          Taro.showToast({title: '用户名或密码错误', icon: 'none'})
          return
        }
        redirectAfterLogin()
      } else {
        if (password.length < 6) {
          Taro.showToast({title: '密码至少6位', icon: 'none'})
          return
        }
        const {error} = await signUpWithUsername(username.trim(), password)
        if (error) {
          const msg = error.message?.includes('already') ? '用户名已被注册' : '注册失败，请稍后重试'
          Taro.showToast({title: msg, icon: 'none'})
          return
        }
        Taro.showToast({title: t.registerSuccess, icon: 'success'})
        redirectAfterLogin()
      }
    } finally {
      setLoading(false)
    }
  }, [username, password, agreed, mode, signInWithUsername, signUpWithUsername, redirectAfterLogin, t])

  const handleWechatLogin = useCallback(async () => {
    if (!agreed) {
      Taro.showToast({title: t.loginAgreeError, icon: 'none'})
      return
    }
    setLoading(true)
    try {
      const {error} = await signInWithWechat()
      if (error) {
        Taro.showToast({title: error.message || '微信登录失败', icon: 'none'})
        return
      }
      redirectAfterLogin()
    } finally {
      setLoading(false)
    }
  }, [agreed, signInWithWechat, redirectAfterLogin, t])

  const handleGuestEntry = useCallback(() => {
    Taro.switchTab({url: '/pages/home/index'})
  }, [])

  const isWeapp = Taro.getEnv() === Taro.ENV_TYPE.WEAPP

  return (
    <div className="min-h-screen flex flex-col">
      {/* 渐变顶部 hero */}
      <div className="bg-gradient-hero px-6 pt-16 pb-12 flex flex-col items-center">
        <div className="w-20 h-20 rounded-full bg-white/20 flex items-center justify-center mb-4">
          <div className="i-mdi-ear-hearing text-5xl text-white" />
        </div>
        <h1 className="text-4xl font-bold text-white mb-2">{t.appName}</h1>
        <p className="text-xl text-white/80 text-center">
          {mode === 'login' ? t.loginSubtitle : t.registerSubtitle}
        </p>
      </div>

      {/* 表单区 */}
      <div className="flex-1 bg-background px-6 pt-8">
        {/* 登录/注册切换 */}
        <div className="flex items-center gap-2 mb-6 bg-muted rounded-xl p-1">
          <button
            type="button"
            className={`flex-1 py-3 rounded-lg text-2xl font-medium flex items-center justify-center leading-none transition ${mode === 'login' ? 'bg-primary text-primary-foreground shadow-card' : 'text-muted-foreground'}`}
            onClick={() => setMode('login')}
          >
            {t.loginBtn}
          </button>
          <button
            type="button"
            className={`flex-1 py-3 rounded-lg text-2xl font-medium flex items-center justify-center leading-none transition ${mode === 'register' ? 'bg-primary text-primary-foreground shadow-card' : 'text-muted-foreground'}`}
            onClick={() => setMode('register')}
          >
            {t.registerBtn}
          </button>
        </div>

        {/* 用户名输入 */}
        <div className="mb-4">
          <span className="text-2xl text-foreground font-medium mb-2 block">{t.username}</span>
          <div className="border-2 border-input rounded-xl px-4 py-3 bg-card overflow-hidden">
            <input
              className="w-full text-2xl text-foreground bg-transparent outline-none"
              placeholder={t.usernamePlaceholder}
              value={username}
              onInput={(e) => {
                const ev = e as unknown as {detail?: {value?: string}; target?: {value?: string}}
                setUsername(ev.detail?.value ?? ev.target?.value ?? '')
              }}
            />
          </div>
        </div>

        {/* 密码输入 */}
        <div className="mb-6">
          <span className="text-2xl text-foreground font-medium mb-2 block">{t.password}</span>
          <div className="border-2 border-input rounded-xl px-4 py-3 bg-card overflow-hidden">
            <input
              type="password"
              className="w-full text-2xl text-foreground bg-transparent outline-none"
              placeholder={t.passwordPlaceholder}
              value={password}
              onInput={(e) => {
                const ev = e as unknown as {detail?: {value?: string}; target?: {value?: string}}
                setPassword(ev.detail?.value ?? ev.target?.value ?? '')
              }}
            />
          </div>
        </div>

        {/* 用户协议 */}
        <div
          className="flex items-center gap-3 mb-6"
          onClick={() => setAgreed(!agreed)}
        >
          <div
            className={`w-6 h-6 rounded border-2 flex items-center justify-center flex-shrink-0 transition ${agreed ? 'bg-primary border-primary' : 'border-border bg-card'}`}
          >
            {agreed && <div className="i-mdi-check text-primary-foreground text-xl" />}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-xl text-muted-foreground">{t.agreeTerms}</span>
            <span className="text-xl text-primary">{t.terms}</span>
          </div>
        </div>

        {/* 提交按钮 */}
        <button
          type="button"
          className={`w-full py-4 rounded-xl text-2xl font-bold flex items-center justify-center leading-none transition mb-4 ${loading ? 'bg-primary/50 text-primary-foreground' : 'bg-gradient-primary text-primary-foreground shadow-elegant'}`}
          onClick={handleSubmit}
        >
          {loading ? '处理中...' : mode === 'login' ? t.loginBtn : t.registerBtn}
        </button>

        {/* 微信登录 */}
        {isWeapp ? (
          <button
            type="button"
            className="w-full py-4 rounded-xl text-2xl font-medium flex items-center justify-center leading-none gap-2 border-2 border-border bg-card text-foreground mb-4"
            onClick={handleWechatLogin}
          >
            <div className="i-mdi-wechat text-2xl text-primary" />
            {t.wechatLogin}
          </button>
        ) : (
          <button
            type="button"
            className="w-full py-4 rounded-xl text-2xl font-medium flex items-center justify-center leading-none gap-2 border-2 border-border bg-card text-muted-foreground mb-4"
            onClick={() => Taro.showToast({title: '微信登录仅在小程序中可用', icon: 'none'})}
          >
            <div className="i-mdi-wechat text-2xl" />
            {t.wechatLogin}
          </button>
        )}

        {/* 游客入场 */}
        <button
          type="button"
          className="w-full py-3 text-2xl text-muted-foreground flex items-center justify-center leading-none gap-1"
          onClick={handleGuestEntry}
        >
          <div className="i-mdi-walk text-2xl" />
          {t.guestMode}
        </button>

        <div className="h-8" />
      </div>
    </div>
  )
}
