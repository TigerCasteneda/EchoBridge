import {useCallback, useEffect} from 'react'
import Taro, {useShareAppMessage, useShareTimeline, useDidShow} from '@tarojs/taro'
import {useAuth} from '@/contexts/AuthContext'
import {useA11yStore, FONT_SIZE_CLASS} from '@/store/a11y'
import {useT, useLangStore} from '@/i18n'
import type {FontSize, ColorTheme} from '@/db/types'

export default function SettingsPage() {
  useShareAppMessage(() => ({title: '回声桥 — 无障碍设置'}))
  useShareTimeline(() => ({title: '回声桥 — 无障碍设置'}))

  const {user, profile, signOut} = useAuth()
  const {fontSize, colorTheme, keywordHighlight, setFontSize, setColorTheme, setKeywordHighlight, resetSettings} = useA11yStore()
  const {t, lang} = useT()
  const {setLang} = useLangStore()

  const fontClass = FONT_SIZE_CLASS[fontSize]

  // 导航标题随语言切换
  useDidShow(() => {
    Taro.setNavigationBarTitle({title: t.tabSettings})
  })
  useEffect(() => {
    Taro.setNavigationBarTitle({title: t.tabSettings})
  }, [t.tabSettings])

  const FONT_OPTIONS: {value: FontSize; label: string; example: string}[] = [
    {value: 'small', label: t.fontSmall, example: t.previewText.slice(0, 4)},
    {value: 'medium', label: t.fontMedium, example: t.previewText.slice(0, 4)},
    {value: 'large', label: t.fontLarge, example: t.previewText.slice(0, 4)},
    {value: 'xlarge', label: t.fontXLarge, example: t.previewText.slice(0, 4)},
  ]

  const THEME_OPTIONS: {value: ColorTheme; label: string; desc: string; icon: string}[] = [
    {value: 'default', label: t.themeDefault, desc: t.themeDefaultDesc, icon: 'i-mdi-brightness-6'},
    {value: 'high-contrast', label: t.themeHighContrast, desc: t.themeHighContrastDesc, icon: 'i-mdi-contrast-circle'},
    {value: 'eye-care', label: t.themeEyeCare, desc: t.themeEyeCareDesc, icon: 'i-mdi-eye-outline'},
    {value: 'dark', label: t.themeDark, desc: t.themeDarkDesc, icon: 'i-mdi-weather-night'},
  ]

  const handleSignOut = useCallback(async () => {
    await signOut()
    Taro.reLaunch({url: '/pages/login/index'})
  }, [signOut])

  const handleReset = useCallback(() => {
    resetSettings()
    Taro.showToast({title: t.resetSuccess, icon: 'success'})
  }, [resetSettings, t])

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <div className="bg-gradient-hero px-6 pt-6 pb-8">
        <h1 className="text-3xl font-bold text-white mb-1">{t.settingsTitle}</h1>
        <p className="text-xl text-white/70">{t.settingsSubtitle}</p>

        {/* 用户信息 */}
        <div className="mt-4 bg-white/15 rounded-2xl p-4 flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
            <div className="i-mdi-account text-3xl text-white" />
          </div>
          <div className="flex-1">
            {user ? (
              <>
                <p className="text-2xl font-bold text-white">
                  {(profile as {username?: string} | null)?.username || t.guestMode}
                </p>
                <p className="text-xl text-white/70">{t.loggedIn}</p>
              </>
            ) : (
              <>
                <p className="text-2xl font-bold text-white">{t.guestMode}</p>
                <p className="text-xl text-white/70">{t.guestModeDesc}</p>
              </>
            )}
          </div>
          {user ? (
            <button
              type="button"
              className="px-3 py-2 bg-white/20 rounded-xl flex items-center justify-center leading-none"
              onClick={handleSignOut}
            >
              <span className="text-xl text-white">{t.logout}</span>
            </button>
          ) : (
            <button
              type="button"
              className="px-3 py-2 bg-white/20 rounded-xl flex items-center justify-center leading-none"
              onClick={() => Taro.navigateTo({url: '/pages/login/index'})}
            >
              <span className="text-xl text-white">{t.login}</span>
            </button>
          )}
        </div>
      </div>

      <div className="px-6 mt-4">

        {/* 字体大小 */}
        <div className="bg-card rounded-2xl shadow-card p-4 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <div className="i-mdi-format-size text-3xl text-primary" />
            <span className="text-2xl font-bold text-foreground">{t.fontSize}</span>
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
            <p className="text-xl text-muted-foreground mb-1">{t.previewLabel}</p>
            <p className={`${fontClass} text-foreground leading-relaxed`}>
              {t.previewText}
            </p>
          </div>
        </div>

        {/* 颜色主题 */}
        <div className="bg-card rounded-2xl shadow-card p-4 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <div className="i-mdi-palette-outline text-3xl text-primary" />
            <span className="text-2xl font-bold text-foreground">{t.colorTheme}</span>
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

        {/* 语言切换 */}
        <div className="bg-card rounded-2xl shadow-card p-4 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <div className="i-mdi-translate text-3xl text-primary" />
            <span className="text-2xl font-bold text-foreground">{t.language}</span>
          </div>
          <div className="flex gap-3">
            {(['zh', 'en'] as const).map((l) => (
              <button
                key={l}
                type="button"
                className={`flex-1 py-3 rounded-xl flex items-center justify-center leading-none transition border-2 ${lang === l ? 'bg-primary/10 border-primary' : 'bg-muted border-transparent'}`}
                onClick={() => {
                  setLang(l)
                  // 切换后立即更新当前页导航标题
                  const labels: Record<string, string> = {zh: '设置', en: 'Settings'}
                  Taro.setNavigationBarTitle({title: labels[l] ?? '设置'})
                }}
              >
                <span className={`text-2xl font-medium ${lang === l ? 'text-primary' : 'text-foreground'}`}>
                  {l === 'zh' ? t.langZh : t.langEn}
                </span>
                {lang === l && <div className="i-mdi-check-circle text-2xl text-primary ml-2" />}
              </button>
            ))}
          </div>
        </div>

        {/* 字幕偏好 */}
        <div className="bg-card rounded-2xl shadow-card p-4 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <div className="i-mdi-closed-caption text-3xl text-primary" />
            <span className="text-2xl font-bold text-foreground">{t.captionPref}</span>
          </div>

          {/* 关键词高亮 */}
          <div
            className="flex items-center gap-3 py-2"
            onClick={() => setKeywordHighlight(!keywordHighlight)}
          >
            <div className="i-mdi-marker-outline text-2xl text-muted-foreground" />
            <div className="flex-1">
              <p className="text-2xl text-foreground">{t.keywordHighlightLabel}</p>
              <p className="text-xl text-muted-foreground">{t.keywordHighlightDesc}</p>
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
            <span className="text-2xl font-bold text-foreground">{t.quickFunctions}</span>
          </div>
          <div className="flex flex-col gap-1">
            <button
              type="button"
              className="flex items-center gap-3 py-3 leading-none"
              onClick={() => Taro.navigateTo({url: '/pages/caption/index'})}
            >
              <div className="i-mdi-microphone text-2xl text-primary" />
              <span className="text-2xl text-foreground flex-1">{t.startCaption2}</span>
              <div className="i-mdi-chevron-right text-2xl text-muted-foreground" />
            </button>
            <div className="h-px bg-border" />
            <button
              type="button"
              className="flex items-center gap-3 py-3 leading-none"
              onClick={() => Taro.navigateTo({url: '/pages/about/index'})}
            >
              <div className="i-mdi-information-outline text-2xl text-primary" />
              <span className="text-2xl text-foreground flex-1">{t.aboutApp}</span>
              <div className="i-mdi-chevron-right text-2xl text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* 管理员后台入口 — 仅 admin 角色可见 */}
        {(profile as {role?: string} | null)?.role === 'admin' && (
          <div className="bg-card rounded-2xl shadow-card p-4 mb-4">
            <div className="flex items-center gap-2 mb-4">
              <div className="i-mdi-shield-crown-outline text-3xl text-primary" />
              <span className="text-2xl font-bold text-foreground">{t.adminPanel}</span>
            </div>
            <button
              type="button"
              className="w-full flex items-center gap-3 py-3 px-4 bg-primary/10 rounded-xl leading-none"
              onClick={() => Taro.navigateTo({url: '/pages/admin/index'})}
            >
              <div className="i-mdi-view-dashboard-outline text-2xl text-primary" />
              <span className="text-2xl text-primary flex-1">{t.adminBackend}</span>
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
          {t.resetSettings}
        </button>
      </div>
    </div>
  )
}
