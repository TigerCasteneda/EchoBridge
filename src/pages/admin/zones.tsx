/**
 * 管理员展区管理页
 * 列表 + 弹窗表单新增/编辑/删除
 */
import {useState, useCallback, useEffect} from 'react'
import Taro from '@tarojs/taro'
import {useAuth} from '@/contexts/AuthContext'
import {fetchZones, upsertZone, deleteZone} from '@/db/api'
import type {Zone} from '@/db/types'

const ZONE_COLOR_OPTIONS = ['#1A4D2E', '#2563EB', '#7C3AED', '#D97706', '#DC2626', '#0891B2']
const ICON_OPTIONS = [
  'dinosaur-outline', 'dna', 'earth', 'leaf', 'account-group',
  'fish', 'bug-outline', 'flower-outline', 'star-outline', 'map-marker-outline',
]

interface ZoneFormState {
  id?: string
  name: string
  description: string
  icon: string
  color: string
  floor: string
  sort_order: string
}

const defaultForm = (): ZoneFormState => ({
  name: '', description: '', icon: 'star-outline', color: '#1A4D2E', floor: '', sort_order: '10',
})

export default function AdminZonesPage() {
  const {profile} = useAuth()
  const [zones, setZones] = useState<Zone[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState<ZoneFormState>(defaultForm())

  // 权限守卫
  useEffect(() => {
    if (profile !== undefined && profile?.role !== 'admin') {
      Taro.showToast({title: '无管理员权限', icon: 'none'})
      const pages = Taro.getCurrentPages()
      if (pages.length > 1) Taro.navigateBack()
      else Taro.switchTab({url: '/pages/home/index'})
    }
  }, [profile])

  const loadZones = useCallback(async () => {
    setLoading(true)
    const data = await fetchZones()
    setZones(data)
    setLoading(false)
  }, [])

  useEffect(() => {loadZones()}, [loadZones])

  const openAdd = useCallback(() => {
    setForm(defaultForm())
    setShowModal(true)
  }, [])

  const openEdit = useCallback((zone: Zone) => {
    setForm({
      id: zone.id,
      name: zone.name,
      description: zone.description ?? '',
      icon: zone.icon ?? 'star-outline',
      color: zone.color ?? '#1A4D2E',
      floor: zone.floor != null ? String(zone.floor) : '',
      sort_order: String(zone.sort_order ?? 10),
    })
    setShowModal(true)
  }, [])

  const handleSave = useCallback(async () => {
    if (!form.name.trim()) {
      Taro.showToast({title: '展区名称不能为空', icon: 'none'})
      return
    }
    setSaving(true)
    const res = await upsertZone({
      ...(form.id ? {id: form.id} : {}),
      name: form.name.trim(),
      description: form.description.trim() || null,
      icon: form.icon,
      color: form.color,
      floor: form.floor ? parseInt(form.floor, 10) : null,
      sort_order: parseInt(form.sort_order, 10) || 10,
    })
    setSaving(false)
    if (!res.success) {
      Taro.showToast({title: res.error || '保存失败', icon: 'none'})
      return
    }
    Taro.showToast({title: form.id ? '修改成功' : '新增成功', icon: 'success'})
    setShowModal(false)
    await loadZones()
  }, [form, loadZones])

  const handleDelete = useCallback((zone: Zone) => {
    Taro.showModal({
      title: '确认删除',
      content: `确定要删除展区「${zone.name}」吗？`,
      confirmText: '删除',
      confirmColor: '#ef4444',
      success: async ({confirm}) => {
        if (!confirm) return
        Taro.showLoading({title: '删除中...'})
        const res = await deleteZone(zone.id)
        Taro.hideLoading()
        if (res.success) {
          Taro.showToast({title: '已删除', icon: 'success'})
          await loadZones()
        } else {
          Taro.showToast({title: res.error || '删除失败', icon: 'none'})
        }
      },
    })
  }, [loadZones])

  const setField = (key: keyof ZoneFormState, val: string) =>
    setForm(prev => ({...prev, [key]: val}))

  if (profile?.role !== 'admin') return null

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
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
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="i-mdi-map-marker-multiple text-4xl text-white" />
            <h1 className="text-3xl font-bold text-white">展区管理</h1>
          </div>
          <button
            type="button"
            className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center leading-none"
            onClick={openAdd}
          >
            <div className="i-mdi-plus text-3xl text-white" />
          </button>
        </div>
        <p className="text-xl text-white/80 mt-2">共 {zones.length} 个展区</p>
      </div>

      {/* 展区列表 */}
      {loading ? (
        <div className="flex flex-col items-center py-16 gap-3">
          <div className="i-mdi-loading text-4xl text-primary animate-spin" />
          <p className="text-2xl text-muted-foreground">加载中...</p>
        </div>
      ) : zones.length === 0 ? (
        <div className="flex flex-col items-center py-16 gap-4">
          <div className="i-mdi-map-off text-5xl text-muted-foreground" />
          <p className="text-2xl text-muted-foreground">暂无展区</p>
          <button
            type="button"
            className="px-6 py-3 bg-primary rounded-xl flex items-center gap-2 justify-center leading-none"
            onClick={openAdd}
          >
            <div className="i-mdi-plus text-2xl text-white" />
            <span className="text-xl text-white">新增展区</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-0 pb-8">
          {zones.map((zone, idx) => (
            <div
              key={zone.id}
              className={`flex items-center gap-4 px-5 py-4 bg-card ${idx < zones.length - 1 ? 'border-b border-border' : ''}`}
            >
              {/* 颜色图标 */}
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{background: zone.color || '#1A4D2E'}}
              >
                <div className={`i-mdi-${zone.icon || 'star-outline'} text-2xl text-white`} />
              </div>

              {/* 信息 */}
              <div className="flex-1 min-w-0">
                <p className="text-2xl font-bold text-foreground">{zone.name}</p>
                {zone.description && (
                  <p className="text-xl text-muted-foreground mt-0.5 truncate">{zone.description}</p>
                )}
                <div className="flex items-center gap-3 mt-1">
                  {zone.floor != null && (
                    <span className="text-xl text-muted-foreground">{zone.floor}F</span>
                  )}
                  <span className="text-xl text-muted-foreground">排序 {zone.sort_order}</span>
                </div>
              </div>

              {/* 操作 */}
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  type="button"
                  className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center leading-none"
                  onClick={() => openEdit(zone)}
                >
                  <div className="i-mdi-pencil text-2xl text-primary" />
                </button>
                <button
                  type="button"
                  className="w-10 h-10 rounded-xl bg-destructive/10 flex items-center justify-center leading-none"
                  onClick={() => handleDelete(zone)}
                >
                  <div className="i-mdi-delete text-2xl text-destructive" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 弹窗遮罩 */}
      {showModal && (
        <div
          style={{position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.5)'}}
          onClick={() => setShowModal(false)}
        />
      )}

      {/* 新增/编辑弹窗 */}
      {showModal && (
        <div
          style={{
            position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 1001,
            borderRadius: '20px 20px 0 0', maxHeight: '85vh', overflowY: 'auto',
          }}
          className="bg-card px-5 py-5 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between">
            <p className="text-2xl font-bold text-foreground">{form.id ? '编辑展区' : '新增展区'}</p>
            <button
              type="button"
              className="w-9 h-9 flex items-center justify-center leading-none"
              onClick={() => setShowModal(false)}
            >
              <div className="i-mdi-close text-2xl text-muted-foreground" />
            </button>
          </div>

          {/* 展区名称 */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1">
              <span className="text-xl font-bold text-foreground">展区名称</span>
              <span className="text-destructive text-xl">*</span>
            </div>
            <div className="border-2 border-input rounded-xl px-4 py-3 bg-background overflow-hidden">
              <input
                className="w-full text-xl text-foreground bg-transparent outline-none"
                placeholder="请输入展区名称"
                value={form.name}
                onInput={(e) => {const ev = e as any; setField('name', ev.detail?.value ?? ev.target?.value ?? '')}}
              />
            </div>
          </div>

          {/* 描述 */}
          <div className="flex flex-col gap-2">
            <p className="text-xl font-bold text-foreground">描述</p>
            <div className="border-2 border-input rounded-xl px-4 py-3 bg-background overflow-hidden">
              <input
                className="w-full text-xl text-foreground bg-transparent outline-none"
                placeholder="展区简短描述（可选）"
                value={form.description}
                onInput={(e) => {const ev = e as any; setField('description', ev.detail?.value ?? ev.target?.value ?? '')}}
              />
            </div>
          </div>

          {/* 图标选择 */}
          <div className="flex flex-col gap-2">
            <p className="text-xl font-bold text-foreground">图标</p>
            <div className="flex flex-wrap gap-3">
              {ICON_OPTIONS.map(icon => (
                <button
                  key={icon}
                  type="button"
                  className={`w-12 h-12 rounded-xl flex items-center justify-center leading-none transition ${form.icon === icon ? 'bg-primary' : 'bg-muted'}`}
                  onClick={() => setField('icon', icon)}
                >
                  <div className={`i-mdi-${icon} text-2xl ${form.icon === icon ? 'text-white' : 'text-muted-foreground'}`} />
                </button>
              ))}
            </div>
          </div>

          {/* 颜色选择 */}
          <div className="flex flex-col gap-2">
            <p className="text-xl font-bold text-foreground">主题颜色</p>
            <div className="flex flex-wrap gap-3">
              {ZONE_COLOR_OPTIONS.map(color => (
                <button
                  key={color}
                  type="button"
                  className={`w-10 h-10 rounded-full leading-none flex items-center justify-center transition ${form.color === color ? 'ring-2 ring-offset-2 ring-foreground' : ''}`}
                  style={{background: color}}
                  onClick={() => setField('color', color)}
                >
                  {form.color === color && <div className="i-mdi-check text-xl text-white" />}
                </button>
              ))}
            </div>
          </div>

          {/* 楼层 + 排序 */}
          <div className="flex items-center gap-3">
            <div className="flex-1 flex flex-col gap-2">
              <p className="text-xl font-bold text-foreground">楼层</p>
              <div className="border-2 border-input rounded-xl px-4 py-3 bg-background overflow-hidden">
                <input
                  className="w-full text-xl text-foreground bg-transparent outline-none"
                  type="number"
                  placeholder="如：1"
                  value={form.floor}
                  onInput={(e) => {const ev = e as any; setField('floor', ev.detail?.value ?? ev.target?.value ?? '')}}
                />
              </div>
            </div>
            <div className="flex-1 flex flex-col gap-2">
              <p className="text-xl font-bold text-foreground">排序</p>
              <div className="border-2 border-input rounded-xl px-4 py-3 bg-background overflow-hidden">
                <input
                  className="w-full text-xl text-foreground bg-transparent outline-none"
                  type="number"
                  placeholder="默认 10"
                  value={form.sort_order}
                  onInput={(e) => {const ev = e as any; setField('sort_order', ev.detail?.value ?? ev.target?.value ?? '10')}}
                />
              </div>
            </div>
          </div>

          {/* 保存 */}
          <button
            type="button"
            className={`py-4 rounded-2xl flex items-center justify-center gap-2 leading-none mt-2 ${saving ? 'bg-primary/50' : 'bg-primary'}`}
            onClick={handleSave}
            disabled={saving}
          >
            {saving && <div className="i-mdi-loading text-2xl text-white animate-spin" />}
            <span className="text-2xl font-bold text-white">{saving ? '保存中...' : '保存展区'}</span>
          </button>

          <div style={{height: '20px'}} />
        </div>
      )}
    </div>
  )
}
