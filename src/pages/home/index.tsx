import {useState, useCallback, useEffect} from 'react'
import Taro, {useShareAppMessage, useShareTimeline, useDidShow} from '@tarojs/taro'
import {Image} from '@tarojs/components'
import {fetchZones, fetchExhibitsByZone, searchExhibits} from '@/db/api'
import {useT} from '@/i18n'
import type {Zone, Exhibit} from '@/db/types'

// 展区颜色图标映射
const ZONE_ICONS: Record<string, string> = {
  'dinosaur-outline': 'i-mdi-dinosaur',
  'dna': 'i-mdi-dna',
  'earth': 'i-mdi-earth',
  'leaf': 'i-mdi-leaf',
  'account-group': 'i-mdi-account-group',
}

export default function HomePage() {
  useShareAppMessage(() => ({title: '回声桥 — 上海自然博物馆无障碍导览'}))
  useShareTimeline(() => ({title: '回声桥 — 上海自然博物馆无障碍导览'}))

  const {t} = useT()
  const [zones, setZones] = useState<Zone[]>([])
  const [activeZone, setActiveZone] = useState<Zone | null>(null)
  const [exhibits, setExhibits] = useState<Exhibit[]>([])
  const [searchText, setSearchText] = useState('')
  const [searchResults, setSearchResults] = useState<Exhibit[]>([])
  const [searching, setSearching] = useState(false)
  const [loadingExhibits, setLoadingExhibits] = useState(false)

  const loadZones = useCallback(async () => {
    const data = await fetchZones()
    setZones(data)
    if (data.length > 0 && !activeZone) {
      setActiveZone(data[0])
    }
  }, [activeZone])

  const loadExhibits = useCallback(async (zone: Zone) => {
    setLoadingExhibits(true)
    const data = await fetchExhibitsByZone(zone.id)
    setExhibits(data)
    setLoadingExhibits(false)
  }, [])

  useEffect(() => {
    loadZones()
  }, [loadZones])

  useDidShow(() => {
    loadZones()
    Taro.setNavigationBarTitle({title: t.tabHome})
  })

  // 语言切换时同步更新导航标题
  useEffect(() => {
    Taro.setNavigationBarTitle({title: t.tabHome})
  }, [t.tabHome])

  useEffect(() => {
    if (activeZone) loadExhibits(activeZone)
  }, [activeZone, loadExhibits])

  const handleSearch = useCallback(async (text: string) => {
    setSearchText(text)
    if (!text.trim()) {
      setSearchResults([])
      setSearching(false)
      return
    }
    setSearching(true)
    const results = await searchExhibits(text.trim())
    setSearchResults(results)
  }, [])

  const handleScan = useCallback(() => {
    if (Taro.getEnv() !== Taro.ENV_TYPE.WEAPP) {
      Taro.showToast({title: t.scanWeappOnly, icon: 'none'})
      return
    }
    Taro.scanCode({
      success: (res) => {
        const code = res.result
        Taro.navigateTo({url: `/pages/exhibit/index?qr=${encodeURIComponent(code)}`})
      },
      fail: () => {
        Taro.showToast({title: t.scanCancelled, icon: 'none'})
      },
    })
  }, [t])

  const goToExhibit = useCallback((exhibit: Exhibit) => {
    Taro.navigateTo({url: `/pages/exhibit/index?id=${exhibit.id}`})
  }, [])

  const displayList = searching ? searchResults : exhibits

  return (
    <div className="min-h-screen bg-background">
      {/* Hero 头部 */}
      <div className="bg-gradient-hero px-6 pt-6 pb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-3xl font-bold text-white">{t.homeTitle}</h1>
            <p className="text-xl text-white/70 mt-1">{t.homeSubtitle}</p>
          </div>
          <button
            type="button"
            className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center leading-none"
            onClick={handleScan}
          >
            <div className="i-mdi-qrcode-scan text-3xl text-white" />
          </button>
        </div>

        {/* 搜索框 */}
        <div className="bg-white/15 rounded-xl px-4 py-3 flex items-center gap-3">
          <div className="i-mdi-magnify text-2xl text-white/70" />
          <input
            className="flex-1 text-2xl text-white bg-transparent outline-none"
            placeholder={t.search}
            value={searchText}
            onInput={(e) => {
              const ev = e as unknown as {detail?: {value?: string}; target?: {value?: string}}
              handleSearch(ev.detail?.value ?? ev.target?.value ?? '')
            }}
          />
          {searchText ? (
            <button
              type="button"
              className="flex items-center justify-center leading-none"
              onClick={() => handleSearch('')}
            >
              <div className="i-mdi-close text-2xl text-white/70" />
            </button>
          ) : null}
        </div>
      </div>

      {/* 快捷入口 */}
      {!searching && (
        <div className="px-6 -mt-4">
          <div className="bg-card rounded-2xl shadow-card p-4 grid grid-cols-3 gap-3">
            <button
              type="button"
              className="flex flex-col items-center gap-1"
              onClick={handleScan}
            >
              <div className="w-14 h-14 rounded-xl bg-gradient-primary flex items-center justify-center">
                <div className="i-mdi-qrcode-scan text-3xl text-white" />
              </div>
              <span className="text-xl font-medium text-card-foreground">{t.scanEntry}</span>
            </button>
            <button
              type="button"
              className="flex flex-col items-center gap-1"
              onClick={() => Taro.navigateTo({url: '/pages/caption/index'})}
            >
              <div className="w-14 h-14 rounded-xl bg-gradient-primary flex items-center justify-center">
                <div className="i-mdi-closed-caption text-3xl text-white" />
              </div>
              <span className="text-xl font-medium text-card-foreground">{t.captionEntry}</span>
            </button>
            <button
              type="button"
              className="flex flex-col items-center gap-1"
              onClick={() => Taro.switchTab({url: '/pages/settings/index'})}
            >
              <div className="w-14 h-14 rounded-xl bg-gradient-primary flex items-center justify-center">
                <div className="i-mdi-tune text-3xl text-white" />
              </div>
              <span className="text-xl font-medium text-card-foreground">{t.accessibilityEntry}</span>
            </button>
          </div>

          {/* Phase 2 功能入口 */}
          <div className="grid grid-cols-3 gap-3 mt-3">
            <button
              type="button"
              className="flex flex-col items-center gap-1 bg-card rounded-2xl shadow-card p-3"
              onClick={() => Taro.navigateTo({url: '/pages/memory/index'})}
            >
              <div className="w-14 h-14 rounded-xl flex items-center justify-center" style={{background: 'linear-gradient(135deg, #7C3AED, #A78BFA)'}}>
                <div className="i-mdi-creation text-3xl text-white" />
              </div>
              <span className="text-xl text-foreground">{t.aiMemoryEntry}</span>
            </button>
            <button
              type="button"
              className="flex flex-col items-center gap-1 bg-card rounded-2xl shadow-card p-3"
              onClick={() => Taro.navigateTo({url: '/pages/community/index'})}
            >
              <div className="w-14 h-14 rounded-xl flex items-center justify-center" style={{background: 'linear-gradient(135deg, #0891B2, #22D3EE)'}}>
                <div className="i-mdi-account-group text-3xl text-white" />
              </div>
              <span className="text-xl text-foreground">{t.signShareEntry}</span>
            </button>
            <button
              type="button"
              className="flex flex-col items-center gap-1 bg-card rounded-2xl shadow-card p-3"
              onClick={() => Taro.navigateTo({url: '/pages/avatar/index'})}
            >
              <div className="w-14 h-14 rounded-xl flex items-center justify-center" style={{background: 'linear-gradient(135deg, #0D9488, #34D399)'}}>
                <div className="i-mdi-robot-happy text-3xl text-white" />
              </div>
              <span className="text-xl text-foreground">{t.avatarEntry}</span>
            </button>
          </div>
        </div>
      )}

      {/* 搜索结果 */}
      {searching ? (
        <div className="px-6 mt-4">
          <p className="text-2xl text-muted-foreground mb-3">
            {t.searchResultCount(searchResults.length)}
          </p>
          {searchResults.map((item) => (
            <div
              key={item.id}
              className="bg-card rounded-2xl shadow-card mb-3 overflow-hidden flex items-center gap-4 p-3"
              onClick={() => goToExhibit(item)}
            >
              <div className="w-16 h-16 rounded-xl overflow-hidden flex-shrink-0">
                <Image
                  src={item.image_url || ''}
                  mode="aspectFill"
                  style={{width: '64px', height: '64px'}}
                />
              </div>
              <div className="flex-1">
                <p className="text-2xl font-semibold text-foreground">{item.name}</p>
                <p className="text-xl text-muted-foreground mt-1">{item.subtitle}</p>
              </div>
              <div className="i-mdi-chevron-right text-2xl text-muted-foreground" />
            </div>
          ))}
          {searchResults.length === 0 && (
            <div className="flex flex-col items-center py-12 gap-3">
              <div className="i-mdi-magnify-close text-5xl text-muted-foreground" />
              <p className="text-2xl text-muted-foreground">{t.noResult}</p>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* 展区选择 */}
          <div className="mt-5 px-6">
            <p className="text-2xl font-bold text-foreground mb-3">{t.selectHall}</p>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {zones.map((zone) => {
                const isActive = activeZone?.id === zone.id
                const iconClass = ZONE_ICONS[zone.icon] || 'i-mdi-museum'
                return (
                  <button
                    key={zone.id}
                    type="button"
                    className={`flex-shrink-0 flex flex-col items-center gap-1 px-4 py-3 rounded-xl transition leading-none ${isActive ? 'bg-primary text-primary-foreground shadow-elegant' : 'bg-card text-foreground shadow-card'}`}
                    onClick={() => setActiveZone(zone)}
                  >
                    <div className={`${iconClass} text-3xl`} />
                    <span className="text-xl font-medium">{zone.name}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* 展区描述 */}
          {activeZone && (
            <div className="px-6 mt-3">
              <p className="text-xl text-muted-foreground">{activeZone.description}</p>
            </div>
          )}

          {/* 展品列表 */}
          <div className="px-6 mt-4">
            <p className="text-2xl font-bold text-foreground mb-3">{t.exhibitList}</p>
            {loadingExhibits ? (
              <div className="flex flex-col items-center py-10 gap-3">
                <div className="i-mdi-loading text-4xl text-primary animate-spin" />
                <p className="text-2xl text-muted-foreground">{t.loading}</p>
              </div>
            ) : (
              <div className="flex flex-col gap-3 pb-6">
                {displayList.map((exhibit) => (
                  <div
                    key={exhibit.id}
                    className="bg-card rounded-2xl shadow-card overflow-hidden"
                    onClick={() => goToExhibit(exhibit)}
                  >
                    <div style={{height: '160px'}} className="overflow-hidden">
                      <Image
                        src={exhibit.image_url || ''}
                        mode="aspectFill"
                        style={{width: '100%', height: '160px'}}
                      />
                    </div>
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <p className="text-2xl font-bold text-foreground">{exhibit.name}</p>
                          <p className="text-xl text-primary mt-1">{exhibit.subtitle}</p>
                          <p className="text-xl text-muted-foreground mt-2 leading-relaxed">
                            {exhibit.description?.slice(0, 50)}...
                          </p>
                        </div>
                        <div className="flex-shrink-0 mt-1">
                          <div className="i-mdi-chevron-right text-3xl text-muted-foreground" />
                        </div>
                      </div>
                      {/* 关键词标签 */}
                      <div className="flex flex-wrap gap-2 mt-3">
                        {(exhibit.keywords || []).slice(0, 3).map((kw) => (
                          <span
                            key={kw}
                            className="text-xl px-2 py-1 rounded-md bg-accent text-accent-foreground"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                      {/* 功能标记 */}
                      <div className="flex items-center gap-3 mt-3">
                        {exhibit.sign_video_url && (
                          <div className="flex items-center gap-1">
                            <div className="i-mdi-hand-wave text-xl text-primary" />
                            <span className="text-xl text-primary">{t.badgeSign}</span>
                          </div>
                        )}
                        <div className="flex items-center gap-1">
                          <div className="i-mdi-closed-caption text-xl text-primary" />
                          <span className="text-xl text-primary">{t.badgeCaption}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <div className="i-mdi-text-box-outline text-xl text-primary" />
                          <span className="text-xl text-primary">{t.badgeText}</span>
                        </div>
                      </div>
                    </div>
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
