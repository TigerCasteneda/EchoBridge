import {useState, useCallback, useEffect} from 'react'
import Taro, {useDidShow, useShareAppMessage, useShareTimeline} from '@tarojs/taro'
import {Image} from '@tarojs/components'
import {fetchVisitRecords} from '@/db/api'
import {useAuth} from '@/contexts/AuthContext'
import {useT} from '@/i18n'
import type {VisitRecord} from '@/db/types'

type Tab = 'all' | 'favorites'

function formatDate(iso: string): string {
  const d = new Date(iso)
  return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`
}

export default function RecordsPage() {
  useShareAppMessage(() => ({title: '回声桥 — 我的参观记录'}))
  useShareTimeline(() => ({title: '回声桥 — 我的参观记录'}))

  const {user} = useAuth()
  const {t} = useT()
  const [records, setRecords] = useState<VisitRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState<Tab>('all')

  const loadRecords = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const data = await fetchVisitRecords(user.id)
    setRecords(data)
    setLoading(false)
  }, [user])

  useEffect(() => {
    loadRecords()
  }, [loadRecords])

  useDidShow(() => {
    loadRecords()
    Taro.setNavigationBarTitle({title: t.tabRecords})
  })

  // 语言切换时同步更新导航标题
  useEffect(() => {
    Taro.setNavigationBarTitle({title: t.tabRecords})
  }, [t.tabRecords])

  const displayed = tab === 'favorites'
    ? records.filter((r) => r.is_favorited)
    : records

  const goToExhibit = useCallback((record: VisitRecord) => {
    if (record.exhibit_id) {
      Taro.navigateTo({url: `/pages/exhibit/index?id=${record.exhibit_id}`})
    }
  }, [])

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <div className="bg-gradient-hero px-6 pt-6 pb-8">
        <h1 className="text-3xl font-bold text-white mb-1">{t.recordsTitle}</h1>
        <p className="text-xl text-white/70">{t.recordsSubtitle}</p>
        <div className="flex items-center gap-4 mt-4">
          <div className="bg-white/15 rounded-xl px-4 py-3 flex-1 text-center">
            <p className="text-3xl font-bold text-white">{records.length}</p>
            <p className="text-xl text-white/70">{t.browsed}</p>
          </div>
          <div className="bg-white/15 rounded-xl px-4 py-3 flex-1 text-center">
            <p className="text-3xl font-bold text-white">
              {records.filter((r) => r.is_favorited).length}
            </p>
            <p className="text-xl text-white/70">{t.favoriteCount}</p>
          </div>
        </div>
        {/* AI 回忆入口 */}
        {user && records.length > 0 && (
          <button
            type="button"
            className="mt-4 w-full flex items-center gap-3 bg-white/15 rounded-2xl px-4 py-3 leading-none"
            onClick={() => Taro.navigateTo({url: '/pages/memory/index'})}
          >
            <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{background: 'rgba(167,139,250,0.5)'}}>
              <div className="i-mdi-creation text-2xl text-white" />
            </div>
            <div className="flex-1 text-left">
              <p className="text-2xl font-bold text-white">{t.aiMemoryBtn}</p>
              <p className="text-xl text-white/70">{t.aiMemoryDesc}</p>
            </div>
            <div className="i-mdi-chevron-right text-2xl text-white/70" />
          </button>
        )}
      </div>

      {/* 未登录提示 */}
      {!user && (
        <div className="px-6 mt-6">
          <div className="bg-card rounded-2xl shadow-card p-6 flex flex-col items-center gap-4">
            <div className="i-mdi-account-circle-outline text-6xl text-muted-foreground" />
            <p className="text-2xl font-bold text-foreground">{t.loginToView}</p>
            <p className="text-xl text-muted-foreground text-center">{t.loginToViewDesc}</p>
            <button
              type="button"
              className="px-6 py-3 bg-gradient-primary rounded-xl text-primary-foreground text-2xl font-bold flex items-center justify-center leading-none"
              onClick={() => Taro.navigateTo({url: '/pages/login/index'})}
            >
              {t.login}
            </button>
          </div>
        </div>
      )}

      {user && (
        <>
          {/* Tab 切换 */}
          <div className="px-6 mt-4">
            <div className="flex items-center gap-2 bg-muted rounded-xl p-1">
              <button
                type="button"
                className={`flex-1 py-3 rounded-lg text-2xl font-medium flex items-center justify-center leading-none gap-1 transition ${tab === 'all' ? 'bg-primary text-primary-foreground shadow-card' : 'text-muted-foreground'}`}
                onClick={() => setTab('all')}
              >
                <div className="i-mdi-clock-outline text-2xl" />
                {t.tabAll}
              </button>
              <button
                type="button"
                className={`flex-1 py-3 rounded-lg text-2xl font-medium flex items-center justify-center leading-none gap-1 transition ${tab === 'favorites' ? 'bg-primary text-primary-foreground shadow-card' : 'text-muted-foreground'}`}
                onClick={() => setTab('favorites')}
              >
                <div className="i-mdi-heart-outline text-2xl" />
                {t.tabFavorites}
              </button>
            </div>
          </div>

          {/* 列表 */}
          <div className="px-6 mt-4 pb-6">
            {loading ? (
              <div className="flex flex-col items-center py-12 gap-3">
                <div className="i-mdi-loading text-5xl text-primary animate-spin" />
                <p className="text-2xl text-muted-foreground">{t.loading}</p>
              </div>
            ) : displayed.length === 0 ? (
              <div className="flex flex-col items-center py-16 gap-4">
                <div className="i-mdi-folder-open-outline text-6xl text-muted-foreground" />
                <p className="text-2xl font-bold text-foreground">
                  {tab === 'favorites' ? t.emptyFavorites : t.emptyRecords}
                </p>
                <p className="text-xl text-muted-foreground text-center">
                  {tab === 'favorites' ? t.emptyFavoritesDesc : t.emptyRecordsDesc}
                </p>
                <button
                  type="button"
                  className="px-6 py-3 bg-gradient-primary rounded-xl text-primary-foreground text-2xl font-bold flex items-center justify-center leading-none"
                  onClick={() => Taro.switchTab({url: '/pages/home/index'})}
                >
                  {t.selectHall}
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {displayed.map((record) => (
                  <div
                    key={record.id}
                    className="bg-card rounded-2xl shadow-card overflow-hidden flex items-center gap-4 p-3"
                    onClick={() => goToExhibit(record)}
                  >
                    <div className="w-16 h-16 rounded-xl overflow-hidden flex-shrink-0">
                      <Image
                        src={record.exhibit?.image_url || ''}
                        mode="aspectFill"
                        style={{width: '64px', height: '64px'}}
                      />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-2xl font-semibold text-foreground">
                          {record.exhibit?.name || '未知展品'}
                        </p>
                        {record.is_favorited && (
                          <div className="i-mdi-heart text-xl text-destructive" />
                        )}
                      </div>
                      <p className="text-xl text-primary mt-1">
                        {record.exhibit?.subtitle}
                      </p>
                      <div className="flex items-center gap-1 mt-1">
                        <div className="i-mdi-clock-outline text-xl text-muted-foreground" />
                        <span className="text-xl text-muted-foreground">
                          {formatDate(record.visited_at)}
                        </span>
                      </div>
                    </div>
                    <div className="i-mdi-chevron-right text-3xl text-muted-foreground flex-shrink-0" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
