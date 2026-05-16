import {useCallback} from 'react'
import Taro, {useShareAppMessage, useShareTimeline} from '@tarojs/taro'
import {useAuth} from '@/contexts/AuthContext'
import {useA11yStore, FONT_SIZE_CLASS} from '@/store/a11y'
import type {FontSize, ColorTheme} from '@/db/types'

const FONT_OPTIONS: {value: FontSize; label: string; example: string}[] = [
  {value: 'small', label: '小', example: '文字示例'},
  {value: 'medium', label: '中', example: '文字示例'},
  {value: 'large', label: '大', example: '文字示例'},
  {value: 'xlarge', label: '特大', example: '文字示例'},
]

const THEME_OPTIONS: {value: ColorTheme; label: string; desc: string; icon: string}[] = [
  {value: 'default', label: '标准', desc: '清新青绿色调', icon: 'i-mdi-brightness-6'},
  {value: 'high-contrast', label: '高对比', desc: '黑底白字，最高可读性', icon: 'i-mdi-contrast-circle'},
  {value: 'eye-care', label: '护眼', desc: '暖黄底色，减少蓝光', icon: 'i-mdi-eye-outline'},
  {value: 'dark', label: '暗色', desc: '低亮度，适合弱光环境', icon: 'i-mdi-weather-night'},
]

export default function SettingsPage() {
  useShareAppMessage(() => ({title: '回声桥 — 无障碍设置'}))
  useShareTimeline(() => ({title: '回声桥 — 无障碍设置'}))

  const {user, profile, signOut} = useAuth()
  const {fontSize, colorTheme, keywordHighlight, setFontSize, setColorTheme, setKeywordHighlight, resetSettings} = useA11yStore()

  const fontClass = FONT_SIZE_CLASS[fontSize]

  const handleSignOut = useCallback(async () => {
    await signOut()
    Taro.reLaunch({url: '/pages/login/index'})
  }, [signOut])

  const handleReset = useCallback(() => {
    resetSettings()
    Taro.showToast({title: '已恢复默认设置', icon: 'success'})
  }, [resetSettings])

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <div className="bg-gradient-hero px-6 pt-6 pb-8">
        <h1 className="text-3xl font-bold text-white mb-1">无障碍设置</h1>
        <p className="text-xl text-white/70">根据需要定制您的参观体验</p>

        {/* 用户信息 */}
        <div className="mt-4 bg-white/15 rounded-2xl p-4 flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
            <div className="i-mdi-account text-3xl text-white" />
          </div>
          <div className="flex-1">
            {user ? (
              <>
                <p className="text-2xl font-bold text-white">
                  {(profile as {username?: string} | null)?.username || '访客'}
                </p>
                <p className="text-xl text-white/70">已登录</p>
              </>
            ) : (
              <>
                <p className="text-2xl font-bold text-white">游客模式</p>
                <p className="text-xl text-white/70">登录后可同步参观记录</p>
              </>
            )}
          </div>
          {user ? (
            <button
              type="button"
              className="px-3 py-2 bg-white/20 rounded-xl flex items-center justify-center leading-none"
              onClick={handleSignOut}
            >
              <span className="text-xl text-white">退出</span>
            </button>
          ) : (
            <button
              type="button"
              className="px-3 py-2 bg-white/20 rounded-xl flex items-center justify-center leading-none"
              onClick={() => Taro.navigateTo({url: '/pages/login/index'})}
            >
              <span className="text-xl text-white">登录</span>
            </button>
          )}
        </div>
      </div>

      <div className="px-6 mt-4">

        {/* 字体大小 */}
        <div className="bg-card rounded-2xl shadow-card p-4 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <div className="i-mdi-format-size text-3xl text-primary" />
            <span className="text-2xl font-bold text-foreground">字体大小</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {FONT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`flex flex-col items-center gap-2 py-3 px-2 rounded-xl transition leading-none ${fontSize === opt.value ? 'bg-primary text-primary-foreground shadow-card' : 'bg-muted text-foreground'}`}
                onClick={() => setFontSize(opt.value)}
              >
                <span className={FONT_SIZE_CLASS[opt.value]}>{opt.example}</span>
                <span className="text-xl">{opt.label}</span>
              </button>
            ))}
          </div>

          {/* 预览 */}
          <div className="mt-4 bg-muted rounded-xl p-3">
            <p className="text-xl text-muted-foreground mb-1">预览效果</p>
            <p className={`${fontClass} text-foreground leading-relaxed`}>
              马门溪龙是亚洲最大的蜥脚类恐龙之一，体长可达35米。
            </p>
          </div>
        </div>

        {/* 颜色主题 */}
        <div className="bg-card rounded-2xl shadow-card p-4 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <div className="i-mdi-palette-outline text-3xl text-primary" />
            <span className="text-2xl font-bold text-foreground">颜色主题</span>
          </div>
          <div className="flex flex-col gap-2">
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`flex items-center gap-3 p-3 rounded-xl transition leading-none ${colorTheme === opt.value ? 'bg-primary/10 border-2 border-primary' : 'bg-muted border-2 border-transparent'}`}
                onClick={() => setColorTheme(opt.value)}
              >
                <div className={`${opt.icon} text-3xl ${colorTheme === opt.value ? 'text-primary' : 'text-muted-foreground'}`} />
                <div className="flex-1 text-left">
                  <p className={`text-2xl font-medium ${colorTheme === opt.value ? 'text-primary' : 'text-foreground'}`}>
                    {opt.label}
                  </p>
                  <p className="text-xl text-muted-foreground">{opt.desc}</p>
                </div>
                {colorTheme === opt.value && (
                  <div className="i-mdi-check-circle text-3xl text-primary" />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* 字幕偏好 */}
        <div className="bg-card rounded-2xl shadow-card p-4 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <div className="i-mdi-closed-caption text-3xl text-primary" />
            <span className="text-2xl font-bold text-foreground">字幕偏好</span>
          </div>

          {/* 关键词高亮 */}
          <div
            className="flex items-center gap-3 py-2"
            onClick={() => setKeywordHighlight(!keywordHighlight)}
          >
            <div className="i-mdi-marker-outline text-2xl text-muted-foreground" />
            <div className="flex-1">
              <p className="text-2xl text-foreground">关键词高亮</p>
              <p className="text-xl text-muted-foreground">自动高亮展品名称和科学术语</p>
            </div>
            <div
              className={`w-12 h-7 rounded-full transition relative flex-shrink-0 ${keywordHighlight ? 'bg-primary' : 'bg-muted'}`}
            >
              <div
                className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${keywordHighlight ? 'left-6' : 'left-1'}`}
              />
            </div>
          </div>
        </div>

        {/* 快捷功能 */}
        <div className="bg-card rounded-2xl shadow-card p-4 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <div className="i-mdi-lightning-bolt text-3xl text-primary" />
            <span className="text-2xl font-bold text-foreground">快捷功能</span>
          </div>
          <div className="flex flex-col gap-1">
            <button
              type="button"
              className="flex items-center gap-3 py-3 leading-none"
              onClick={() => Taro.navigateTo({url: '/pages/caption/index'})}
            >
              <div className="i-mdi-microphone text-2xl text-primary" />
              <span className="text-2xl text-foreground flex-1">启动实时字幕</span>
              <div className="i-mdi-chevron-right text-2xl text-muted-foreground" />
            </button>
            <div className="h-px bg-border" />
            <button
              type="button"
              className="flex items-center gap-3 py-3 leading-none"
              onClick={() => Taro.navigateTo({url: '/pages/about/index'})}
            >
              <div className="i-mdi-information-outline text-2xl text-primary" />
              <span className="text-2xl text-foreground flex-1">关于回声桥</span>
              <div className="i-mdi-chevron-right text-2xl text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* 管理员后台入口 — 仅 admin 角色可见 */}
        {(profile as {role?: string} | null)?.role === 'admin' && (
          <div className="bg-card rounded-2xl shadow-card p-4 mb-4">
            <div className="flex items-center gap-2 mb-4">
              <div className="i-mdi-shield-crown-outline text-3xl text-primary" />
              <span className="text-2xl font-bold text-foreground">管理员</span>
            </div>
            <button
              type="button"
              className="w-full flex items-center gap-3 py-3 px-4 bg-primary/10 rounded-xl leading-none"
              onClick={() => Taro.navigateTo({url: '/pages/admin/index'})}
            >
              <div className="i-mdi-view-dashboard-outline text-2xl text-primary" />
              <span className="text-2xl text-primary flex-1">管理员后台</span>
              <div className="i-mdi-chevron-right text-2xl text-primary" />
            </button>
          </div>
        )}

        {/* 恢复默认 */}
        <button
          type="button"
          className="w-full py-4 rounded-2xl text-2xl font-medium flex items-center justify-center leading-none gap-2 border-2 border-border text-muted-foreground bg-card mb-6"
          onClick={handleReset}
        >
          <div className="i-mdi-restore text-2xl" />
          恢复默认设置
        </button>
      </div>
    </div>
  )
}
