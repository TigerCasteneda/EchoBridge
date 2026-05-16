// 数据库类型定义

export type UserRole = 'user' | 'admin'

export interface Profile {
  id: string
  username: string | null
  email: string | null
  openid: string | null
  role: UserRole
  created_at: string
}

export interface Zone {
  id: string
  name: string
  description: string | null
  floor: number | null
  color: string
  icon: string
  sort_order: number
  created_at: string
}

export interface Exhibit {
  id: string
  zone_id: string | null
  name: string
  subtitle: string | null
  description: string | null
  detail_text: string | null
  image_url: string | null
  sign_video_url: string | null
  keywords: string[]
  qr_code: string | null
  sort_order: number
  created_at: string
  zone?: Zone
}

export interface VisitRecord {
  id: string
  user_id: string
  exhibit_id: string
  visited_at: string
  duration_seconds: number
  is_favorited: boolean
  exhibit?: Exhibit
}

export interface SubtitleHistoryItem {
  id: string
  user_id: string
  exhibit_id: string | null
  text: string
  created_at: string
}

// 无障碍设置（本地存储）
export type FontSize = 'small' | 'medium' | 'large' | 'xlarge'
export type ColorTheme = 'default' | 'high-contrast' | 'eye-care' | 'dark'

export interface AccessibilitySettings {
  fontSize: FontSize
  colorTheme: ColorTheme
  keywordHighlight: boolean
}

export const DEFAULT_ACCESSIBILITY: AccessibilitySettings = {
  fontSize: 'large',
  colorTheme: 'default',
  keywordHighlight: true,
}

// ===== Phase 2 =====

export type CommunityVideoStatus = 'pending' | 'approved' | 'rejected'

export interface CommunityVideo {
  id: string
  user_id: string
  exhibit_id: string
  title: string
  description: string | null
  video_url: string
  cover_url: string | null
  duration_seconds: number
  likes_count: number
  views_count: number
  status: CommunityVideoStatus
  created_at: string
  updated_at: string
  exhibit?: Exhibit
  profile?: Profile
  is_liked?: boolean
}

export interface VisitMemory {
  id: string
  user_id: string
  content: string
  exhibit_ids: string[]
  created_at: string
}

// 数字人形象定义
export type AvatarStyle = 'outline' | 'filled'
export interface AvatarConfig {
  id: string
  name: string
  description: string
  emoji: string          // 用于 CSS 动画主角色的占位图
  primaryColor: string   // HSL 格式颜色变量对应的 tailwind class
  accentColor: string
  style: AvatarStyle
}

export const AVATAR_CATALOG: AvatarConfig[] = [
  {
    id: 'xiao_ming',
    name: '小明',
    description: '活泼开朗的少年形象，适合轻松场景',
    emoji: '🧒',
    primaryColor: 'bg-blue-500',
    accentColor: 'bg-yellow-400',
    style: 'outline',
  },
  {
    id: 'xiao_hong',
    name: '小红',
    description: '亲切温柔的女生形象，表达细腻',
    emoji: '👧',
    primaryColor: 'bg-pink-500',
    accentColor: 'bg-red-300',
    style: 'filled',
  },
  {
    id: 'teacher_li',
    name: '李老师',
    description: '专业权威的博物馆讲解员形象',
    emoji: '🧑‍🏫',
    primaryColor: 'bg-teal-600',
    accentColor: 'bg-amber-400',
    style: 'filled',
  },
  {
    id: 'robot_a',
    name: 'Echo机器人',
    description: '科技感十足的机器人形象，适合科技展区',
    emoji: '🤖',
    primaryColor: 'bg-violet-600',
    accentColor: 'bg-cyan-400',
    style: 'outline',
  },
]

export interface AvatarPreference {
  user_id: string
  avatar_id: string
  updated_at: string
}
