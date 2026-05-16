import {create} from 'zustand'
import Taro from '@tarojs/taro'
import {
  type AccessibilitySettings,
  type ColorTheme,
  type FontSize,
  DEFAULT_ACCESSIBILITY,
} from '@/db/types'

const STORAGE_KEY = 'echo_bridge_a11y'

function loadSettings(): AccessibilitySettings {
  try {
    const raw = Taro.getStorageSync(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as AccessibilitySettings
  } catch {}
  return DEFAULT_ACCESSIBILITY
}

// 字体大小映射
export const FONT_SIZE_MAP: Record<FontSize, string> = {
  small: '16px',
  medium: '20px',
  large: '24px',
  xlarge: '30px',
}

// 字体大小 Tailwind 映射（正文）
export const FONT_SIZE_CLASS: Record<FontSize, string> = {
  small: 'text-xl',
  medium: 'text-2xl',
  large: 'text-3xl',
  xlarge: 'text-4xl',
}

// 颜色主题类名
export const COLOR_THEME_CLASS: Record<ColorTheme, string> = {
  default: '',
  'high-contrast': 'theme-high-contrast',
  'eye-care': 'theme-eye-care',
  dark: 'theme-dark',
}

interface A11yStore extends AccessibilitySettings {
  setFontSize: (size: FontSize) => void
  setColorTheme: (theme: ColorTheme) => void
  setKeywordHighlight: (v: boolean) => void
  resetSettings: () => void
}

export const useA11yStore = create<A11yStore>((set, get) => ({
  ...loadSettings(),

  setFontSize: (fontSize) => {
    set({fontSize})
    Taro.setStorageSync(STORAGE_KEY, JSON.stringify({...get(), fontSize}))
  },

  setColorTheme: (colorTheme) => {
    set({colorTheme})
    Taro.setStorageSync(STORAGE_KEY, JSON.stringify({...get(), colorTheme}))
  },

  setKeywordHighlight: (keywordHighlight) => {
    set({keywordHighlight})
    Taro.setStorageSync(STORAGE_KEY, JSON.stringify({...get(), keywordHighlight}))
  },

  resetSettings: () => {
    set(DEFAULT_ACCESSIBILITY)
    Taro.setStorageSync(STORAGE_KEY, JSON.stringify(DEFAULT_ACCESSIBILITY))
  },
}))
