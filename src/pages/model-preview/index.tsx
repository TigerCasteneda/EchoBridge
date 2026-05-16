import {useMemo, useEffect} from 'react'
import Taro from '@tarojs/taro'
import {WebView} from '@tarojs/components'

export default function ModelPreviewPage() {
  const params = useMemo(() => Taro.getCurrentInstance().router?.params || {}, [])

  const modelUrl = useMemo(() => {
    const raw = params.url as string || ''
    try { return decodeURIComponent(raw) } catch { return raw }
  }, [params.url])

  const modelName = useMemo(() => {
    const raw = params.name as string || '3D模型'
    try { return decodeURIComponent(raw) } catch { return raw }
  }, [params.name])

  const narration = useMemo(() => {
    const raw = params.narration as string || ''
    try { return decodeURIComponent(raw) } catch { return raw }
  }, [params.narration])

  const supabaseUrl = process.env.TARO_APP_SUPABASE_URL || ''

  const viewerUrl = useMemo(() => {
    if (!modelUrl) return ''
    const base = `${supabaseUrl}/functions/v1/model-viewer`
    let url = `${base}?url=${encodeURIComponent(modelUrl)}&name=${encodeURIComponent(modelName)}`
    if (narration) url += `&narration=${encodeURIComponent(narration)}`
    return url
  }, [modelUrl, modelName, narration, supabaseUrl])

  // H5 iframe 模式：监听 WebView 内部发来的 navigateBack 消息
  useEffect(() => {
    if (typeof window === 'undefined') return
    const handler = (e: MessageEvent) => {
      if (e.data?.type === 'navigateBack') {
        Taro.navigateBack()
      }
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [])

  if (!viewerUrl) return null

  const isH5 = Taro.getEnv() === Taro.ENV_TYPE.WEB

  return (
    <div style={{position: 'relative', width: '100%', height: '100vh'}}>
      {/* H5 预览时叠加原生返回按钮（微信小程序自带导航栏返回键，无需此按钮） */}
      {isH5 && (
        <button
          type="button"
          onClick={() => Taro.navigateBack()}
          style={{
            position: 'fixed', top: 16, left: 16, zIndex: 9999,
            width: 48, height: 48, borderRadius: 14,
            background: 'linear-gradient(135deg,#1a9e94,#0e7fa8)',
            border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
          }}
        >
          <div style={{
            width: 0, height: 0,
            borderTop: '8px solid transparent',
            borderBottom: '8px solid transparent',
            borderRight: '12px solid #fff',
            marginRight: 3,
          }} />
        </button>
      )}
      <WebView src={viewerUrl} style={{width: '100%', height: '100vh'}} />
    </div>
  )
}
