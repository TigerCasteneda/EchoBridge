/**
 * 管理员展品新增/编辑表单页
 * 路由：/pages/admin/edit?id=<exhibitId>（id 为空表示新增）
 */
import {useState, useCallback, useEffect, useMemo} from 'react'
import Taro from '@tarojs/taro'
import {Image, Picker} from '@tarojs/components'
import {useAuth} from '@/contexts/AuthContext'
import {fetchZones, upsertExhibit} from '@/db/api'
import type {Zone} from '@/db/types'
import {supabase} from '@/client/supabase'
import {selectMediaFiles, uploadToSupabase} from '@/utils/upload'
import type {MiniProgramFileInput} from '@/utils/upload'

export default function AdminEditPage() {
  const {profile} = useAuth()
  const exhibitId = useMemo(
    () => decodeURIComponent(Taro.getCurrentInstance().router?.params?.id || ''),
    []
  )
  const isEdit = !!exhibitId

  // 权限守卫
  useEffect(() => {
    if (profile !== undefined && profile?.role !== 'admin') {
      Taro.showToast({title: '无管理员权限', icon: 'none'})
      const pages = Taro.getCurrentPages()
      if (pages.length > 1) Taro.navigateBack()
      else Taro.switchTab({url: '/pages/home/index'})
    }
  }, [profile])

  const [zones, setZones] = useState<Zone[]>([])
  const [saving, setSaving] = useState(false)

  // 表单字段
  const [name, setName] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [description, setDescription] = useState('')
  const [detailText, setDetailText] = useState('')
  const [keywords, setKeywords] = useState('') // 逗号分隔
  const [zoneId, setZoneId] = useState('')
  const [sortOrder, setSortOrder] = useState('10')
  const [signVideoUrl, setSignVideoUrl] = useState('')

  // 图片
  const [imageUrl, setImageUrl] = useState('')
  const [imageFile, setImageFile] = useState<MiniProgramFileInput | File | null>(null)
  const [uploadingImage, setUploadingImage] = useState(false)

  // 视频
  const [videoFile, setVideoFile] = useState<MiniProgramFileInput | File | null>(null)
  const [uploadingVideo, setUploadingVideo] = useState(false)

  const loadZones = useCallback(async () => {
    const data = await fetchZones()
    setZones(data)
    if (data.length > 0 && !zoneId) setZoneId(data[0].id)
  }, [zoneId])

  // 如果是编辑模式，加载展品数据
  const loadExhibit = useCallback(async () => {
    if (!isEdit) return
    const {data} = await supabase
      .from('exhibits')
      .select('*')
      .eq('id', exhibitId)
      .maybeSingle()
    if (!data) return
    setName(data.name ?? '')
    setSubtitle(data.subtitle ?? '')
    setDescription(data.description ?? '')
    setDetailText(data.detail_text ?? '')
    setKeywords((data.keywords ?? []).join('，'))
    setZoneId(data.zone_id ?? '')
    setSortOrder(String(data.sort_order ?? 10))
    setSignVideoUrl(data.sign_video_url ?? '')
    setImageUrl(data.image_url ?? '')
  }, [isEdit, exhibitId])

  useEffect(() => {
    loadZones()
    loadExhibit()
  }, [loadZones, loadExhibit])

  // 选择并上传图片
  const handleSelectImage = useCallback(async () => {
    const files = await selectMediaFiles({count: 1, mediaType: ['image'], sourceType: ['album', 'camera']})
    if (!files.length) return
    const file = files[0] as MiniProgramFileInput
    setImageFile(file)
    // 预览
    if ('tempFilePath' in file) {
      setImageUrl(file.tempFilePath)
    }
    // 立即上传
    setUploadingImage(true)
    const res = await uploadToSupabase(file, {bucket: 'exhibits', userId: 'admin'})
    setUploadingImage(false)
    if (!res.success) {
      Taro.showToast({title: '图片上传失败，请重试', icon: 'none'})
      return
    }
    const {data: urlData} = supabase.storage.from('exhibits').getPublicUrl(res.data.path)
    setImageUrl(urlData.publicUrl)
    setImageFile(null)
  }, [])

  // 选择并上传视频
  const handleSelectVideo = useCallback(async () => {
    const files = await selectMediaFiles({count: 1, mediaType: ['video'], sourceType: ['album']})
    if (!files.length) return
    const file = files[0] as MiniProgramFileInput
    setVideoFile(file)
    setUploadingVideo(true)
    const res = await uploadToSupabase(file, {bucket: 'exhibit-videos', userId: 'admin'})
    setUploadingVideo(false)
    if (!res.success) {
      Taro.showToast({title: '视频上传失败，请重试', icon: 'none'})
      setVideoFile(null)
      return
    }
    const {data: urlData} = supabase.storage.from('exhibit-videos').getPublicUrl(res.data.path)
    setSignVideoUrl(urlData.publicUrl)
    setVideoFile(null)
  }, [])

  const handleSave = useCallback(async () => {
    if (!name.trim()) {
      Taro.showToast({title: '展品名称不能为空', icon: 'none'})
      return
    }
    if (!description.trim()) {
      Taro.showToast({title: '展品描述不能为空', icon: 'none'})
      return
    }
    if (!zoneId) {
      Taro.showToast({title: '请选择所属展区', icon: 'none'})
      return
    }
    if (!imageUrl) {
      Taro.showToast({title: '请上传展品图片', icon: 'none'})
      return
    }

    setSaving(true)
    const kwArray = keywords
      .split(/[，,]/)
      .map(k => k.trim())
      .filter(Boolean)

    const payload = {
      ...(isEdit ? {id: exhibitId} : {}),
      zone_id: zoneId,
      name: name.trim(),
      subtitle: subtitle.trim() || null,
      description: description.trim(),
      detail_text: detailText.trim() || null,
      keywords: kwArray,
      image_url: imageUrl,
      sign_video_url: signVideoUrl.trim() || null,
      sort_order: parseInt(sortOrder, 10) || 10,
    }

    const res = await upsertExhibit(payload)
    setSaving(false)

    if (!res.success) {
      Taro.showToast({title: res.error || '保存失败，请重试', icon: 'none'})
      return
    }
    Taro.showToast({title: isEdit ? '修改成功' : '新增成功', icon: 'success'})
    setTimeout(() => {
      const pages = Taro.getCurrentPages()
      if (pages.length > 1) Taro.navigateBack()
      else Taro.navigateTo({url: '/pages/admin/index'})
    }, 1000)
  }, [name, subtitle, description, detailText, keywords, zoneId, imageUrl, signVideoUrl, sortOrder, isEdit, exhibitId])

  const zoneNames = zones.map(z => z.name)
  const zoneIdx = zones.findIndex(z => z.id === zoneId)

  if (profile?.role !== 'admin') return null

  return (
    <div className="min-h-screen bg-background pb-10">
      {/* 顶栏 */}
      <div className="bg-gradient-hero px-6 pt-6 pb-6">
        <button
          type="button"
          className="w-14 h-14 rounded-xl bg-gradient-primary flex items-center justify-center leading-none mb-3"
          onClick={() => {
            const pages = Taro.getCurrentPages()
            if (pages.length > 1) Taro.navigateBack()
            else Taro.navigateTo({url: '/pages/admin/index'})
          }}
        >
          <div className="i-mdi-arrow-left text-3xl text-white" />
        </button>
        <div className="flex items-center gap-3">
          <div className="i-mdi-pencil text-3xl text-white" />
          <h1 className="text-3xl font-bold text-white">{isEdit ? '编辑展品' : '新增展品'}</h1>
        </div>
      </div>

      <div className="px-5 py-5 flex flex-col gap-5">
        {/* 展品图片 */}
        <div className="flex flex-col gap-2">
          <p className="text-2xl font-bold text-foreground">展品图片<span className="text-destructive ml-1">*</span></p>
          <div
            className="w-full rounded-2xl overflow-hidden bg-muted flex items-center justify-center"
            style={{height: '200px'}}
            onClick={handleSelectImage}
          >
            {uploadingImage ? (
              <div className="flex flex-col items-center gap-2">
                <div className="i-mdi-loading text-4xl text-primary animate-spin" />
                <p className="text-xl text-muted-foreground">上传中...</p>
              </div>
            ) : imageUrl ? (
              <Image src={imageUrl} mode="aspectFill" style={{width: '100%', height: '200px'}} />
            ) : (
              <div className="flex flex-col items-center gap-2">
                <div className="i-mdi-image-plus text-5xl text-muted-foreground" />
                <p className="text-xl text-muted-foreground">点击上传展品图片</p>
              </div>
            )}
          </div>
          {imageUrl && (
            <button
              type="button"
              className="py-2 border-2 border-input rounded-xl flex items-center justify-center gap-2 leading-none"
              onClick={handleSelectImage}
            >
              <div className="i-mdi-refresh text-2xl text-primary" />
              <span className="text-xl text-primary">重新选择</span>
            </button>
          )}
        </div>

        {/* 展品名称 */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1">
            <span className="text-2xl font-bold text-foreground">展品名称</span>
            <span className="text-destructive text-2xl">*</span>
          </div>
          <div className="border-2 border-input rounded-xl px-4 py-3 bg-card overflow-hidden">
            <input
              className="w-full text-xl text-foreground bg-transparent outline-none"
              placeholder="请输入展品名称"
              value={name}
              onInput={(e) => {const ev = e as any; setName(ev.detail?.value ?? ev.target?.value ?? '')}}
            />
          </div>
        </div>

        {/* 副标题 */}
        <div className="flex flex-col gap-2">
          <p className="text-2xl font-bold text-foreground">副标题</p>
          <div className="border-2 border-input rounded-xl px-4 py-3 bg-card overflow-hidden">
            <input
              className="w-full text-xl text-foreground bg-transparent outline-none"
              placeholder="例如：距今约 6600 万年"
              value={subtitle}
              onInput={(e) => {const ev = e as any; setSubtitle(ev.detail?.value ?? ev.target?.value ?? '')}}
            />
          </div>
        </div>

        {/* 展区 */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1">
            <span className="text-2xl font-bold text-foreground">所属展区</span>
            <span className="text-destructive text-2xl">*</span>
          </div>
          <div className="border-2 border-input rounded-xl overflow-hidden bg-card">
            <Picker
              mode="selector"
              range={zoneNames}
              value={zoneIdx >= 0 ? zoneIdx : 0}
              onChange={(e) => {
                const idx = Number((e as any).detail.value)
                setZoneId(zones[idx]?.id ?? '')
              }}
            >
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-xl text-foreground">
                  {zoneIdx >= 0 ? zones[zoneIdx].name : '请选择展区'}
                </span>
                <div className="i-mdi-chevron-down text-2xl text-muted-foreground" />
              </div>
            </Picker>
          </div>
        </div>

        {/* 描述 */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1">
            <span className="text-2xl font-bold text-foreground">展品描述</span>
            <span className="text-destructive text-2xl">*</span>
          </div>
          <div className="border-2 border-input rounded-xl px-4 py-3 bg-card overflow-hidden">
            <textarea
              className="w-full text-xl text-foreground bg-transparent outline-none"
              placeholder="请输入展品描述（100字以内）"
              value={description}
              style={{height: '100px'}}
              onInput={(e) => {const ev = e as any; setDescription(ev.detail?.value ?? ev.target?.value ?? '')}}
            />
          </div>
        </div>

        {/* 详细文本 */}
        <div className="flex flex-col gap-2">
          <p className="text-2xl font-bold text-foreground">详细介绍</p>
          <div className="border-2 border-input rounded-xl px-4 py-3 bg-card overflow-hidden">
            <textarea
              className="w-full text-xl text-foreground bg-transparent outline-none"
              placeholder="请输入详细介绍（可选，支持分段）"
              value={detailText}
              style={{height: '120px'}}
              onInput={(e) => {const ev = e as any; setDetailText(ev.detail?.value ?? ev.target?.value ?? '')}}
            />
          </div>
        </div>

        {/* 关键词 */}
        <div className="flex flex-col gap-2">
          <p className="text-2xl font-bold text-foreground">关键词</p>
          <div className="border-2 border-input rounded-xl px-4 py-3 bg-card overflow-hidden">
            <input
              className="w-full text-xl text-foreground bg-transparent outline-none"
              placeholder="多个关键词用逗号分隔，如：恐龙，白垩纪"
              value={keywords}
              onInput={(e) => {const ev = e as any; setKeywords(ev.detail?.value ?? ev.target?.value ?? '')}}
            />
          </div>
        </div>

        {/* 手语视频 */}
        <div className="flex flex-col gap-2">
          <p className="text-2xl font-bold text-foreground">手语讲解视频</p>
          <div className="flex flex-col gap-2">
            {/* 上传视频 */}
            <button
              type="button"
              className="py-3 border-2 border-dashed border-input rounded-xl flex items-center justify-center gap-2 leading-none"
              onClick={handleSelectVideo}
              disabled={uploadingVideo}
            >
              {uploadingVideo ? (
                <>
                  <div className="i-mdi-loading text-2xl text-primary animate-spin" />
                  <span className="text-xl text-muted-foreground">视频上传中...</span>
                </>
              ) : (
                <>
                  <div className="i-mdi-video-plus text-2xl text-primary" />
                  <span className="text-xl text-primary">从相册上传视频</span>
                </>
              )}
            </button>
            {/* 或输入 URL */}
            <div className="border-2 border-input rounded-xl px-4 py-3 bg-card overflow-hidden">
              <input
                className="w-full text-xl text-foreground bg-transparent outline-none"
                placeholder="或直接输入视频 URL（mp4）"
                value={signVideoUrl}
                onInput={(e) => {const ev = e as any; setSignVideoUrl(ev.detail?.value ?? ev.target?.value ?? '')}}
              />
            </div>
            {signVideoUrl ? (
              <div className="flex items-center gap-2 px-3 py-2 bg-accent rounded-xl">
                <div className="i-mdi-check-circle text-2xl text-primary" />
                <p className="text-xl text-primary flex-1 truncate">视频已设置</p>
                <button
                  type="button"
                  className="w-8 h-8 flex items-center justify-center leading-none"
                  onClick={() => setSignVideoUrl('')}
                >
                  <div className="i-mdi-close text-2xl text-muted-foreground" />
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {/* 排序权重 */}
        <div className="flex flex-col gap-2">
          <p className="text-2xl font-bold text-foreground">排序权重</p>
          <div className="border-2 border-input rounded-xl px-4 py-3 bg-card overflow-hidden">
            <input
              className="w-full text-xl text-foreground bg-transparent outline-none"
              type="number"
              placeholder="数字越小越靠前，默认 10"
              value={sortOrder}
              onInput={(e) => {const ev = e as any; setSortOrder(ev.detail?.value ?? ev.target?.value ?? '10')}}
            />
          </div>
        </div>

        {/* 保存按钮 */}
        <div className="flex flex-col gap-3 mt-2">
          <button
            type="button"
            className={`py-4 rounded-2xl flex items-center justify-center gap-3 leading-none ${saving ? 'bg-primary/50' : 'bg-primary'}`}
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? (
              <div className="i-mdi-loading text-2xl text-white animate-spin" />
            ) : (
              <div className="i-mdi-content-save text-2xl text-white" />
            )}
            <span className="text-2xl text-white font-bold">{saving ? '保存中...' : '保存展品'}</span>
          </button>
          <button
            type="button"
            className="py-3 rounded-2xl border-2 border-input flex items-center justify-center leading-none"
            onClick={() => {
              const pages = Taro.getCurrentPages()
              if (pages.length > 1) Taro.navigateBack()
              else Taro.navigateTo({url: '/pages/admin/index'})
            }}
          >
            <span className="text-2xl text-muted-foreground">取消</span>
          </button>
        </div>
      </div>
    </div>
  )
}
