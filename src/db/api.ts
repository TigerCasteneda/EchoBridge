import {supabase} from '@/client/supabase'
import type {Exhibit, VisitRecord, Zone, SubtitleHistoryItem, CommunityVideo, VisitMemory, AvatarPreference} from './types'

// ===== 展区 =====
export async function fetchZones(): Promise<Zone[]> {
  const {data, error} = await supabase
    .from('zones')
    .select('*')
    .order('sort_order', {ascending: true})
  if (error) {
    console.error('fetchZones error:', error)
    return []
  }
  return Array.isArray(data) ? data : []
}

// ===== 展品 =====
export async function fetchExhibitsByZone(zoneId: string): Promise<Exhibit[]> {
  const {data, error} = await supabase
    .from('exhibits')
    .select('*')
    .eq('zone_id', zoneId)
    .order('sort_order', {ascending: true})
  if (error) {
    console.error('fetchExhibitsByZone error:', error)
    return []
  }
  return Array.isArray(data) ? data : []
}

export async function fetchExhibitById(id: string): Promise<Exhibit | null> {
  const {data, error} = await supabase
    .from('exhibits')
    .select('*, zone:zones(*)')
    .eq('id', id)
    .maybeSingle()
  if (error) {
    console.error('fetchExhibitById error:', error)
    return null
  }
  return data
}

export async function fetchExhibitByQrCode(qrCode: string): Promise<Exhibit | null> {
  const {data, error} = await supabase
    .from('exhibits')
    .select('*, zone:zones(*)')
    .eq('qr_code', qrCode)
    .maybeSingle()
  if (error) {
    console.error('fetchExhibitByQrCode error:', error)
    return null
  }
  return data
}

export async function searchExhibits(keyword: string): Promise<Exhibit[]> {
  const {data, error} = await supabase
    .from('exhibits')
    .select('*')
    .or(`name.ilike.%${keyword}%,subtitle.ilike.%${keyword}%`)
    .order('sort_order', {ascending: true})
    .limit(20)
  if (error) {
    console.error('searchExhibits error:', error)
    return []
  }
  return Array.isArray(data) ? data : []
}

// ===== 参观记录 =====
export async function fetchVisitRecords(userId: string): Promise<VisitRecord[]> {
  const {data, error} = await supabase
    .from('visit_records')
    .select('*, exhibit:exhibits(*)')
    .eq('user_id', userId)
    .order('visited_at', {ascending: false})
    .limit(50)
  if (error) {
    console.error('fetchVisitRecords error:', error)
    return []
  }
  return Array.isArray(data) ? data : []
}

export async function upsertVisitRecord(
  userId: string,
  exhibitId: string,
  isFavorited?: boolean
): Promise<void> {
  // 检查是否已有记录
  const {data: existing} = await supabase
    .from('visit_records')
    .select('id, is_favorited')
    .eq('user_id', userId)
    .eq('exhibit_id', exhibitId)
    .maybeSingle()

  if (existing) {
    const updates: Record<string, unknown> = {visited_at: new Date().toISOString()}
    if (isFavorited !== undefined) {
      updates.is_favorited = isFavorited
    }
    await supabase.from('visit_records').update(updates).eq('id', existing.id)
  } else {
    await supabase.from('visit_records').insert({
      user_id: userId,
      exhibit_id: exhibitId,
      is_favorited: isFavorited ?? false,
    })
  }
}

export async function toggleFavorite(
  userId: string,
  exhibitId: string,
  isFavorited: boolean
): Promise<void> {
  const {data: existing} = await supabase
    .from('visit_records')
    .select('id')
    .eq('user_id', userId)
    .eq('exhibit_id', exhibitId)
    .maybeSingle()

  if (existing) {
    await supabase.from('visit_records').update({is_favorited: isFavorited}).eq('id', existing.id)
  } else {
    await supabase.from('visit_records').insert({
      user_id: userId,
      exhibit_id: exhibitId,
      is_favorited: isFavorited,
    })
  }
}

// ===== 字幕历史 =====
export async function saveSubtitleHistory(
  userId: string,
  text: string,
  exhibitId?: string | null
): Promise<void> {
  if (!text.trim()) return
  await supabase.from('subtitle_history').insert({
    user_id: userId,
    exhibit_id: exhibitId ?? null,
    text: text.trim(),
  })
}

export async function fetchSubtitleHistory(
  userId: string,
  exhibitId?: string
): Promise<SubtitleHistoryItem[]> {
  let query = supabase
    .from('subtitle_history')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', {ascending: false})
    .limit(100)

  if (exhibitId) {
    query = query.eq('exhibit_id', exhibitId)
  }

  const {data, error} = await query
  if (error) {
    console.error('fetchSubtitleHistory error:', error)
    return []
  }
  return Array.isArray(data) ? data : []
}

// ===== 展品（全量，用于投稿选择） =====
export async function fetchExhibits(): Promise<Exhibit[]> {
  const {data, error} = await supabase
    .from('exhibits')
    .select('id,name,subtitle,image_url,zone_id')
    .order('sort_order', {ascending: true})
    .limit(100)
  if (error) {
    console.error('fetchExhibits error:', error)
    return []
  }
  return Array.isArray(data) ? (data as unknown as Exhibit[]) : []
}

// ===== Phase 2: 社区手语投稿 =====
export async function fetchCommunityVideos(exhibitId?: string): Promise<CommunityVideo[]> {
  let query = supabase
    .from('community_videos')
    .select('*, exhibit:exhibits(id,name,subtitle,image_url), profile:profiles(id,username)')
    .eq('status', 'approved')
    .order('created_at', {ascending: false})
    .limit(30)

  if (exhibitId) query = query.eq('exhibit_id', exhibitId)

  const {data, error} = await query
  if (error) {
    console.error('fetchCommunityVideos error:', error)
    return []
  }
  return Array.isArray(data) ? data : []
}

export async function fetchMyVideos(userId: string): Promise<CommunityVideo[]> {
  const {data, error} = await supabase
    .from('community_videos')
    .select('*, exhibit:exhibits(id,name,subtitle,image_url)')
    .eq('user_id', userId)
    .order('created_at', {ascending: false})
    .limit(30)
  if (error) {
    console.error('fetchMyVideos error:', error)
    return []
  }
  return Array.isArray(data) ? data : []
}

export async function fetchAdminPendingVideos(): Promise<CommunityVideo[]> {
  const {data, error} = await supabase
    .from('community_videos')
    .select('*, exhibit:exhibits(id,name,subtitle), profile:profiles(id,username)')
    .eq('status', 'pending')
    .order('created_at', {ascending: true})
    .limit(50)
  if (error) {
    console.error('fetchAdminPendingVideos error:', error)
    return []
  }
  return Array.isArray(data) ? data : []
}

export async function submitCommunityVideo(params: {
  userId: string
  exhibitId: string
  title: string
  description?: string
  videoUrl: string
  coverUrl?: string
  durationSeconds?: number
}): Promise<{success: boolean; error?: string}> {
  const {error} = await supabase.from('community_videos').insert({
    user_id: params.userId,
    exhibit_id: params.exhibitId,
    title: params.title,
    description: params.description ?? null,
    video_url: params.videoUrl,
    cover_url: params.coverUrl ?? null,
    duration_seconds: params.durationSeconds ?? 0,
  })
  if (error) {
    console.error('submitCommunityVideo error:', error)
    return {success: false, error: error.message}
  }
  return {success: true}
}

export async function reviewCommunityVideo(
  videoId: string,
  status: 'approved' | 'rejected'
): Promise<void> {
  await supabase
    .from('community_videos')
    .update({status, updated_at: new Date().toISOString()})
    .eq('id', videoId)
}

export async function toggleVideoLike(
  userId: string,
  videoId: string,
  liked: boolean
): Promise<void> {
  if (liked) {
    await supabase.from('community_video_likes').insert({user_id: userId, video_id: videoId})
    await supabase.rpc('increment_video_likes', {vid: videoId})
  } else {
    await supabase
      .from('community_video_likes')
      .delete()
      .eq('user_id', userId)
      .eq('video_id', videoId)
    await supabase.rpc('decrement_video_likes', {vid: videoId})
  }
}

export async function checkVideoLiked(userId: string, videoId: string): Promise<boolean> {
  const {data} = await supabase
    .from('community_video_likes')
    .select('id')
    .eq('user_id', userId)
    .eq('video_id', videoId)
    .maybeSingle()
  return !!data
}

export async function incrementVideoViews(videoId: string): Promise<void> {
  await supabase.rpc('increment_video_views', {vid: videoId})
}

// ===== Phase 2: AI 参观回忆 =====
export async function fetchVisitMemories(userId: string): Promise<VisitMemory[]> {
  const {data, error} = await supabase
    .from('visit_memories')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', {ascending: false})
    .limit(20)
  if (error) {
    console.error('fetchVisitMemories error:', error)
    return []
  }
  return Array.isArray(data) ? data : []
}

export async function saveVisitMemory(
  userId: string,
  content: string,
  exhibitIds: string[]
): Promise<void> {
  await supabase.from('visit_memories').insert({
    user_id: userId,
    content,
    exhibit_ids: exhibitIds,
  })
}

export async function deleteVisitMemory(memoryId: string): Promise<void> {
  await supabase.from('visit_memories').delete().eq('id', memoryId)
}

// ===== Phase 2: 数字人偏好 =====
export async function fetchAvatarPreference(userId: string): Promise<string | null> {
  const {data} = await supabase
    .from('avatar_preferences')
    .select('avatar_id')
    .eq('user_id', userId)
    .maybeSingle()
  return data?.avatar_id ?? null
}

export async function saveAvatarPreference(userId: string, avatarId: string): Promise<void> {
  await supabase.from('avatar_preferences').upsert(
    {user_id: userId, avatar_id: avatarId, updated_at: new Date().toISOString()},
    {onConflict: 'user_id'}
  )
}
