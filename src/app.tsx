/**
 * @file Taro 应用入口文件 — 回声桥
 */

import type React from 'react'
import type {PropsWithChildren} from 'react'
import {useEffect} from 'react'
import Taro from '@tarojs/taro'
import {useTabBarPageClass} from '@/hooks/useTabBarPageClass'
import {AuthProvider} from '@/contexts/AuthContext'
import {useA11yStore, COLOR_THEME_CLASS} from '@/store/a11y'
import {useLangStore} from '@/i18n'
import AiChatWidget from '@/components/AiChatWidget'

import './app.scss'

// TabBar 标签文本翻译
const TAB_LABELS: Record<string, [string, string, string]> = {
  zh: ['导览', '记录', '设置'],
  en: ['Explore', 'Records', 'Settings'],
}

const AppContent: React.FC<PropsWithChildren<unknown>> = ({children}) => {
  useTabBarPageClass()
  const {colorTheme} = useA11yStore()
  const themeClass = COLOR_THEME_CLASS[colorTheme]
  const {lang} = useLangStore()

  // 语言切换时同步 TabBar 文本
  useEffect(() => {
    const labels = TAB_LABELS[lang] ?? TAB_LABELS.zh
    const env = Taro.getEnv()
    if (env !== Taro.ENV_TYPE.WEAPP) return
    labels.forEach((text, index) => {
      Taro.setTabBarItem({index, text})
    })
  }, [lang])

  return (
    <div className={themeClass || undefined}>
      {children}
      <AiChatWidget />
    </div>
  )
}

const App: React.FC = ({children}: PropsWithChildren<unknown>) => {
  return (
    <AuthProvider>
      <AppContent>{children}</AppContent>
    </AuthProvider>
  )
}

export default App
