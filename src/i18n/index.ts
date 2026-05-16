import {create} from 'zustand'
import Taro from '@tarojs/taro'

// ─── 语言类型 ────────────────────────────────────────────────────────────────
export type Lang = 'zh' | 'en'

const LANG_STORAGE_KEY = 'echo_bridge_lang'

// ─── 翻译字典 ────────────────────────────────────────────────────────────────
const translations = {
  zh: {
    // ── App / TabBar ──
    appName: '回声桥',
    tabHome: '探索',
    tabRecords: '记录',
    tabSettings: '设置',

    // ── 通用 ──
    loading: '加载中...',
    confirm: '确定',
    cancel: '取消',
    save: '保存',
    delete: '删除',
    back: '返回',
    retry: '重试',
    edit: '编辑',
    close: '关闭',
    send: '发送',
    search: '搜索展品...',
    noResult: '未找到相关展品',
    loginRequired: '请先登录',
    loggedIn: '已登录',
    guestMode: '游客模式',
    guestModeDesc: '登录后可同步参观记录',
    login: '登录',
    logout: '退出',

    // ── 首页 ──
    homeTitle: '上海自然博物馆',
    homeSubtitle: '无障碍导览',
    scanEntry: '扫码入场',
    captionEntry: '实时字幕',
    accessibilityEntry: '无障碍',
    aiMemoryEntry: 'AI回忆',
    signShareEntry: '手语共创',
    avatarEntry: '数字人',
    selectHall: '选择展厅',
    exhibitList: '展品列表',
    searchResultCount: (n: number) => `找到 ${n} 个结果`,
    scanWeappOnly: '扫码功能仅在微信小程序中可用',
    scanCancelled: '扫码取消',

    // ── 展品详情 ──
    modeText: '图文',
    modeSign: '手语',
    modeCaption: '字幕',
    favorited: '已收藏',
    notFavorited: '收藏',
    quickInfo: '快速信息',
    period: '年代',
    classification: '分类',
    size: '体型',
    location: '发现地',
    detailDesc: '详细介绍',
    signVideo: '手语视频讲解',
    captionHint: '字幕模式请前往实时字幕页面',
    goToCaption: '前往字幕页',
    noSignVideo: '暂无手语视频',
    loadingExhibit: '加载展品信息...',
    exhibitNotFound: '展品不存在',

    // ── 参观记录 ──
    recordsTitle: '参观记录',
    recordsSubtitle: '记录每一段博物馆之旅',
    browsed: '浏览展品',
    favoriteCount: '收藏展品',
    aiMemoryBtn: '生成今日参观回忆',
    aiMemoryDesc: '用 AI 将你的参观化为专属叙事',
    tabAll: '全部',
    tabFavorites: '收藏',
    emptyRecords: '暂无参观记录',
    emptyRecordsDesc: '扫描展品二维码开始你的参观之旅',
    emptyFavorites: '暂无收藏展品',
    emptyFavoritesDesc: '在展品详情页点击收藏按钮',
    loginToView: '登录后查看记录',
    loginToViewDesc: '记录将自动同步到云端',

    // ── 字幕页 ──
    captionTitle: '实时字幕',
    captionSubtitle: '接收展厅讲解实时转写',
    captionLang: '识别语言',
    captionRunning: '转写中...',
    captionPaused: '已暂停',
    captionListening: '正在监听展厅讲解...',
    captionStart: '点击下方按钮开始实时字幕',
    captionPartialLabel: '转写中',
    captionMicPermission: '需要麦克风权限以使用实时字幕功能',
    captionStop: '暂停字幕',
    captionStartBtn: '开始字幕',
    captionDemoNote: '演示模式 — 实际部署时接入讯飞实时语音识别',
    goSettings: '去设置',
    history: '历史记录',
    noHistory: '暂无历史',
    listening: '正在监听...',
    startCaption: '开始字幕',
    stopCaption: '停止字幕',
    captionHistory: '字幕历史',
    clearHistory: '清空历史',
    keywordHighlight: '关键词高亮',
    historyEmpty: '暂无字幕记录',

    // ── 设置页 ──
    settingsTitle: '无障碍设置',
    settingsSubtitle: '根据需要定制您的参观体验',
    fontSize: '字体大小',
    fontSmall: '小',
    fontMedium: '中',
    fontLarge: '大',
    fontXLarge: '特大',
    previewLabel: '预览效果',
    previewText: '马门溪龙是亚洲最大的蜥脚类恐龙之一，体长可达35米。',
    colorTheme: '颜色主题',
    themeDefault: '标准',
    themeDefaultDesc: '清新青绿色调',
    themeHighContrast: '高对比',
    themeHighContrastDesc: '黑底白字，最高可读性',
    themeEyeCare: '护眼',
    themeEyeCareDesc: '暖黄底色，减少蓝光',
    themeDark: '暗色',
    themeDarkDesc: '低亮度，适合弱光环境',
    captionPref: '字幕偏好',
    keywordHighlightLabel: '关键词高亮',
    keywordHighlightDesc: '自动高亮展品名称和科学术语',
    language: '语言',
    languageLabel: '界面语言',
    langZh: '中文',
    langEn: 'English',
    quickFunctions: '快捷功能',
    startCaption2: '启动实时字幕',
    aboutApp: '关于回声桥',
    adminPanel: '管理员',
    adminBackend: '管理员后台',
    resetSettings: '恢复默认设置',
    resetSuccess: '已恢复默认设置',

    // ── 关于页 ──
    aboutTitle: '回声桥',
    aboutSubtitle: '为听障朋友打造的无障碍博物馆导览',
    aboutVersion: '版本 1.0.0 · 上海自然博物馆专属',
    aboutMission: '我们的使命',
    aboutMissionText: '每一位参观者都应该平等地感受自然的魅力。回声桥通过实时字幕、手语讲解和视觉辅助，帮助听障朋友无障碍地探索上海自然博物馆的每一件珍贵展品。',
    coreFeatures: '核心功能',
    howToUse: '使用说明',
    legalBasis: '法律依据',

    // ── 登录页 ──
    loginTitle: '欢迎回来',
    loginSubtitle: '登录以同步你的参观记录',
    registerTitle: '创建账号',
    registerSubtitle: '开始你的无障碍博物馆之旅',
    username: '用户名',
    usernamePlaceholder: '字母、数字或下划线',
    password: '密码',
    passwordPlaceholder: '请输入密码',
    loginBtn: '登录',
    registerBtn: '注册',
    switchToRegister: '还没有账号？立即注册',
    switchToLogin: '已有账号？返回登录',
    agreeTerms: '我已阅读并同意',
    terms: '《用户协议》',
    wechatLogin: '微信一键登录',
    loginEmptyError: '请填写用户名和密码',
    loginUsernameError: '用户名只能含字母、数字和下划线',
    loginAgreeError: '请先同意用户协议',
    loginSuccess: '登录成功',
    registerSuccess: '注册成功',

    // ── 手语 / 标签 ──
    badgeSign: '手语',
    badgeCaption: '字幕',
    badgeText: '图文',
  },

  en: {
    // ── App / TabBar ──
    appName: 'EchoBridge',
    tabHome: 'Explore',
    tabRecords: 'Records',
    tabSettings: 'Settings',

    // ── 通用 ──
    loading: 'Loading...',
    confirm: 'OK',
    cancel: 'Cancel',
    save: 'Save',
    delete: 'Delete',
    back: 'Back',
    retry: 'Retry',
    edit: 'Edit',
    close: 'Close',
    send: 'Send',
    search: 'Search exhibits...',
    noResult: 'No exhibits found',
    loginRequired: 'Please log in first',
    loggedIn: 'Logged in',
    guestMode: 'Guest Mode',
    guestModeDesc: 'Log in to sync visit records',
    login: 'Log In',
    logout: 'Log Out',

    // ── 首页 ──
    homeTitle: 'Shanghai Natural History Museum',
    homeSubtitle: 'Accessible Guide',
    scanEntry: 'Scan QR',
    captionEntry: 'Captions',
    accessibilityEntry: 'A11y',
    aiMemoryEntry: 'AI Memory',
    signShareEntry: 'Sign Share',
    avatarEntry: 'Digital Guide',
    selectHall: 'Select Hall',
    exhibitList: 'Exhibits',
    searchResultCount: (n: number) => `${n} result${n !== 1 ? 's' : ''} found`,
    scanWeappOnly: 'QR scan is only available in WeChat Mini Program',
    scanCancelled: 'Scan cancelled',

    // ── 展品详情 ──
    modeText: 'Text',
    modeSign: 'Sign',
    modeCaption: 'Caption',
    favorited: 'Favorited',
    notFavorited: 'Favorite',
    quickInfo: 'Quick Info',
    period: 'Period',
    classification: 'Type',
    size: 'Size',
    location: 'Discovery Site',
    detailDesc: 'Details',
    signVideo: 'Sign Language Video',
    captionHint: 'Go to the Caption page for live subtitles',
    goToCaption: 'Open Captions',
    noSignVideo: 'No sign language video yet',
    loadingExhibit: 'Loading exhibit...',
    exhibitNotFound: 'Exhibit not found',

    // ── 参观记录 ──
    recordsTitle: 'Visit Records',
    recordsSubtitle: 'Every museum journey remembered',
    browsed: 'Viewed',
    favoriteCount: 'Favorites',
    aiMemoryBtn: "Generate Today's Memory",
    aiMemoryDesc: 'Let AI turn your visit into a personal narrative',
    tabAll: 'All',
    tabFavorites: 'Favorites',
    emptyRecords: 'No visit records yet',
    emptyRecordsDesc: 'Scan a QR code to start your tour',
    emptyFavorites: 'No favorites yet',
    emptyFavoritesDesc: 'Tap the favorite button on any exhibit',
    loginToView: 'Log in to view records',
    loginToViewDesc: 'Records will sync automatically',

    // ── 字幕页 ──
    captionTitle: 'Live Captions',
    captionSubtitle: 'Real-time transcription of exhibit narration',
    captionLang: 'Language',
    captionRunning: 'Transcribing...',
    captionPaused: 'Paused',
    captionListening: 'Listening to exhibit narration...',
    captionStart: 'Tap the button below to start live captions',
    captionPartialLabel: 'Transcribing',
    captionMicPermission: 'Microphone access is required for live captions',
    captionStop: 'Pause Captions',
    captionStartBtn: 'Start Captions',
    captionDemoNote: 'Demo mode — production will use real-time ASR',
    goSettings: 'Settings',
    history: 'History',
    noHistory: 'No history yet',
    listening: 'Listening...',
    startCaption: 'Start Captions',
    stopCaption: 'Stop Captions',
    captionHistory: 'Caption History',
    clearHistory: 'Clear History',
    keywordHighlight: 'Keyword Highlight',
    historyEmpty: 'No captions yet',

    // ── 设置页 ──
    settingsTitle: 'Accessibility',
    settingsSubtitle: 'Customize your visit experience',
    fontSize: 'Font Size',
    fontSmall: 'S',
    fontMedium: 'M',
    fontLarge: 'L',
    fontXLarge: 'XL',
    previewLabel: 'Preview',
    previewText: 'Mamenchisaurus is one of the largest sauropod dinosaurs in Asia, reaching up to 35 meters in length.',
    colorTheme: 'Color Theme',
    themeDefault: 'Standard',
    themeDefaultDesc: 'Fresh teal palette',
    themeHighContrast: 'High Contrast',
    themeHighContrastDesc: 'Black background, maximum readability',
    themeEyeCare: 'Eye Care',
    themeEyeCareDesc: 'Warm yellow tones, reduced blue light',
    themeDark: 'Dark',
    themeDarkDesc: 'Low brightness, ideal for dim environments',
    captionPref: 'Caption Preferences',
    keywordHighlightLabel: 'Keyword Highlight',
    keywordHighlightDesc: 'Auto-highlight exhibit names and scientific terms',
    language: 'Language',
    languageLabel: 'Interface Language',
    langZh: '中文',
    langEn: 'English',
    quickFunctions: 'Quick Actions',
    startCaption2: 'Start Live Captions',
    aboutApp: 'About EchoBridge',
    adminPanel: 'Admin',
    adminBackend: 'Admin Dashboard',
    resetSettings: 'Reset to Defaults',
    resetSuccess: 'Settings reset',

    // ── 关于页 ──
    aboutTitle: 'EchoBridge',
    aboutSubtitle: 'Accessible museum guide for the deaf and hard of hearing',
    aboutVersion: 'v1.0.0 · Shanghai Natural History Museum',
    aboutMission: 'Our Mission',
    aboutMissionText: 'Every visitor deserves equal access to the wonders of nature. EchoBridge provides real-time captions, sign language explanations, and visual aids to help deaf visitors fully explore every precious exhibit at the Shanghai Natural History Museum.',
    coreFeatures: 'Core Features',
    howToUse: 'How to Use',
    legalBasis: 'Legal Basis',

    // ── 登录页 ──
    loginTitle: 'Welcome Back',
    loginSubtitle: 'Log in to sync your visit records',
    registerTitle: 'Create Account',
    registerSubtitle: 'Start your accessible museum journey',
    username: 'Username',
    usernamePlaceholder: 'Letters, numbers or underscore',
    password: 'Password',
    passwordPlaceholder: 'Enter password',
    loginBtn: 'Log In',
    registerBtn: 'Register',
    switchToRegister: "Don't have an account? Sign up",
    switchToLogin: 'Already have an account? Log in',
    agreeTerms: 'I have read and agree to the',
    terms: 'Terms of Service',
    wechatLogin: 'WeChat Login',
    loginEmptyError: 'Please enter username and password',
    loginUsernameError: 'Username can only contain letters, numbers and underscores',
    loginAgreeError: 'Please agree to the Terms of Service',
    loginSuccess: 'Login successful',
    registerSuccess: 'Registration successful',

    // ── 手语 / 标签 ──
    badgeSign: 'Sign',
    badgeCaption: 'Caption',
    badgeText: 'Text',
  },
} as const

type TranslationKey = keyof typeof translations.zh

// ─── Lang Store ──────────────────────────────────────────────────────────────
interface LangStore {
  lang: Lang
  setLang: (lang: Lang) => void
}

function loadLang(): Lang {
  try {
    const raw = Taro.getStorageSync(LANG_STORAGE_KEY)
    if (raw === 'zh' || raw === 'en') return raw
  } catch {}
  return 'zh'
}

export const useLangStore = create<LangStore>((set) => ({
  lang: loadLang(),
  setLang: (lang) => {
    set({lang})
    Taro.setStorageSync(LANG_STORAGE_KEY, lang)
  },
}))

// ─── useT hook ───────────────────────────────────────────────────────────────
export function useT() {
  const {lang} = useLangStore()
  const t = translations[lang] as typeof translations.zh
  return {t, lang}
}

export type {TranslationKey}
