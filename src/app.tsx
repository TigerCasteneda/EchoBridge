/**
 * @file Taro 应用入口文件 — 回声桥
 */

import type React from 'react'
import type {PropsWithChildren} from 'react'
import {useTabBarPageClass} from '@/hooks/useTabBarPageClass'
import {AuthProvider} from '@/contexts/AuthContext'
import {useA11yStore, COLOR_THEME_CLASS} from '@/store/a11y'
import AiChatWidget from '@/components/AiChatWidget'

import './app.scss'

const AppContent: React.FC<PropsWithChildren<unknown>> = ({children}) => {
  useTabBarPageClass()
  const {colorTheme} = useA11yStore()
  const themeClass = COLOR_THEME_CLASS[colorTheme]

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
