/**
 * 管理员展品管理列表页
 */
import {useState, useCallback, useEffect} from 'react'
import Taro, {useDidShow} from '@tarojs/taro'
import {Image} from '@tarojs/components'
import {useAuth} from '@/contexts/AuthContext'
import {fetchAllExhibitsAdmin, deleteExhibit} from '@/db/api'
import type {Exhibit} from '@/db/types'

export default function AdminIndexPage() {
  const {user, profile} = useAuth()
  const [exhibits, setExhibits] = useState<Exhibit[]>([])
  const [filtered, setFiltered] = useState<Exhibit[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)

  // 权限守卫
  useEffect(() => {
    if (profile !== undefined && profile?.role !== 'admin') {
      Taro.showToast({title: '无管理员权限', icon: 'none'})
      const pages = Taro.getCurrentPages()
      if (pages.length > 1) Taro.navigateBack()
      else Taro.switchTab({url: '/pages/home/index'})
    }
  }, [profile])

  const loadExhibits = useCallback(async () => {
    setLoading(true)
    const data = await fetchAllExhibitsAdmin()
    setExhibits(data)
    setFiltered(data)
    setLoading(false)
  }, [])

  useEffect(() => {loadExhibits()}, [loadExhibits])
  useDidShow(() => {loadExhibits()})

  // 搜索过滤
  useEffect(() => {
    if (!search.trim()) {
      setFiltered(exhibits)
    } else {
      setFiltered(
        exhibits.filter(e =>
          e.name.toLowerCase().includes(search.toLowerCase())
        )
      )
    }
  }, [search, exhibits])

  const handleDelete = useCallback((exhibit: Exhibit) => {
    Taro.showModal({
      title: '确认删除',
      content: `确定要删除「${exhibit.name}」吗？此操作不可恢复。`,
      confirmText: '删除',
      confirmColor: '#ef4444',
      success: async ({confirm}) => {
        if (!confirm) return
        Taro.showLoading({title: '删除中...'})
        const res = await deleteExhibit(exhibit.id)
        Taro.hideLoading()
        if (res.success) {
          Taro.showToast({title: '已删除', icon: 'success'})
          setExhibits(prev => prev.filter(e => e.id !== exhibit.id))
        } else {
          Taro.showToast({title: res.error || '删除失败', icon: 'none'})
        }
      },
    })
  }, [])

  const goEdit = useCallback((exhibit?: Exhibit) => {
    const id = exhibit ? encodeURIComponent(exhibit.id) : ''
    Taro.navigateTo({url: `/pages/admin/edit?id=${id}`})
  }, [])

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
            else Taro.switchTab({url: '/pages/home/index'})
          }}
        >
          <div className="i-mdi-arrow-left text-3xl text-white" />
        </button>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="i-mdi-view-list text-4xl text-white" />
            <h1 className="text-3xl font-bold text-white">展品管理</h1>
          </div>
          <button
            type="button"
            className="px-4 py-2 bg-white/20 rounded-xl flex items-center gap-2 leading-none"
            onClick={() => Taro.navigateTo({url: '/pages/admin/zones'})}
          >
            <div className="i-mdi-map-marker-multiple text-2xl text-white" />
            <span className="text-xl text-white">展区</span>
          </button>
        </div>
        <p className="text-xl text-white/80 mt-2">共 {exhibits.length} 件展品</p>
      </div>

      {/* 搜索 + 新增 */}
      <div className="px-5 py-4 flex items-center gap-3">
        <div className="flex-1 border-2 border-input rounded-xl px-4 py-2 bg-card overflow-hidden">
          <input
            className="w-full text-xl text-foreground bg-transparent outline-none"
            placeholder="搜索展品名称..."
            value={search}
            onInput={(e) => {
              const ev = e as any
              setSearch(ev.detail?.value ?? ev.target?.value ?? '')
            }}
          />
        </div>
        <button
          type="button"
          className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center leading-none"
          onClick={() => goEdit()}
        >
          <div className="i-mdi-plus text-3xl text-white" />
        </button>
      </div>

      {/* 展品列表 */}
      {loading ? (
        <div className="flex flex-col items-center py-16 gap-3">
          <div className="i-mdi-loading text-4xl text-primary animate-spin" />
          <p className="text-2xl text-muted-foreground">加载中...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center py-16 gap-3">
          <div className="i-mdi-package-variant-closed text-5xl text-muted-foreground" />
          <p className="text-2xl text-muted-foreground">暂无展品</p>
          <button
            type="button"
            className="mt-2 px-6 py-3 bg-primary rounded-xl flex items-center gap-2 justify-center leading-none"
            onClick={() => goEdit()}
          >
            <div className="i-mdi-plus text-2xl text-white" />
            <span className="text-xl text-white">新增展品</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-0 pb-8">
          {filtered.map((exhibit, idx) => (
            <div
              key={exhibit.id}
              className={`flex items-center gap-4 px-5 py-4 bg-card ${idx < filtered.length - 1 ? 'border-b border-border' : ''}`}
            >
              {/* 缩略图 */}
              <div className="w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 bg-muted">
                {exhibit.image_url ? (
                  <Image
                    src={exhibit.image_url}
                    mode="aspectFill"
                    style={{width: '64px', height: '64px'}}
                  />
                ) : (
                  <div className="w-16 h-16 flex items-center justify-center">
                    <div className="i-mdi-image-off text-2xl text-muted-foreground" />
                  </div>
                )}
              </div>

              {/* 信息 */}
              <div className="flex-1 min-w-0">
                <p className="text-2xl font-bold text-foreground truncate">{exhibit.name}</p>
                <p className="text-xl text-muted-foreground truncate mt-0.5">
                  {(exhibit as any).zone?.name || '未分配展区'}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  {exhibit.sign_video_url && (
                    <div className="flex items-center gap-1">
                      <div className="i-mdi-hand-wave text-xl text-primary" />
                      <span className="text-xl text-primary">手语</span>
                    </div>
                  )}
                  <span className="text-xl text-muted-foreground">排序 {exhibit.sort_order}</span>
                </div>
              </div>

              {/* 操作 */}
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  type="button"
                  className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center leading-none"
                  onClick={() => goEdit(exhibit)}
                >
                  <div className="i-mdi-pencil text-2xl text-primary" />
                </button>
                <button
                  type="button"
                  className="w-10 h-10 rounded-xl bg-destructive/10 flex items-center justify-center leading-none"
                  onClick={() => handleDelete(exhibit)}
                >
                  <div className="i-mdi-delete text-2xl text-destructive" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
