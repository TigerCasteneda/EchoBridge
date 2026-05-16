const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const url = new URL(req.url)
  const modelUrl = url.searchParams.get('url')
  const modelName = url.searchParams.get('name') || '3D模型'

  if (!modelUrl) {
    return new Response(JSON.stringify({ error: '缺少 url 参数' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  // 安全校验：只允许来自 Supabase Storage 的 URL
  const allowedHosts = ['supabase.co', 'supabase.in']
  let parsedUrl: URL
  try {
    parsedUrl = new URL(modelUrl)
  } catch {
    return new Response(JSON.stringify({ error: '无效的 URL' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
  const isAllowed = allowedHosts.some(h => parsedUrl.hostname.endsWith(h))
  if (!isAllowed) {
    return new Response(JSON.stringify({ error: '不允许的资源来源' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const html = `<!DOCTYPE html>
<html lang="zh">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
  <title>${modelName}</title>
  <script type="module" src="https://ajax.googleapis.com/ajax/libs/model-viewer/3.5.0/model-viewer.min.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 100%; height: 100%; background: #0f1923; overflow: hidden; }
    model-viewer {
      width: 100%;
      height: 100%;
      background: radial-gradient(circle at 50% 40%, #1a3a4a 0%, #0f1923 70%);
      --poster-color: transparent;
    }
    .title-bar {
      position: fixed;
      bottom: 0; left: 0; right: 0;
      padding: 12px 20px;
      background: linear-gradient(transparent, rgba(15,25,35,0.9));
      color: #e0f7f4;
      font-family: -apple-system, 'PingFang SC', sans-serif;
      font-size: 15px;
      text-align: center;
      pointer-events: none;
    }
    .hint {
      font-size: 12px;
      color: rgba(200,240,235,0.5);
      margin-top: 4px;
    }
    .loading-overlay {
      position: fixed;
      inset: 0;
      background: #0f1923;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      color: #4dd0c4;
      font-family: -apple-system, 'PingFang SC', sans-serif;
      transition: opacity 0.5s ease;
    }
    .loading-overlay.hidden { opacity: 0; pointer-events: none; }
    .spinner {
      width: 48px; height: 48px;
      border: 3px solid rgba(77,208,196,0.2);
      border-top-color: #4dd0c4;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin-bottom: 16px;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .loading-text { font-size: 15px; }
    .error-overlay {
      position: fixed;
      inset: 0;
      background: #0f1923;
      display: none;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      color: #ff6b6b;
      font-family: -apple-system, 'PingFang SC', sans-serif;
      gap: 12px;
      padding: 24px;
      text-align: center;
    }
    .error-icon { font-size: 48px; }
    .error-title { font-size: 17px; font-weight: 600; }
    .error-desc { font-size: 13px; color: rgba(255,107,107,0.7); }
  </style>
</head>
<body>
  <div class="loading-overlay" id="loading">
    <div class="spinner"></div>
    <div class="loading-text">加载模型中…</div>
  </div>
  <div class="error-overlay" id="error">
    <div class="error-icon">⚠️</div>
    <div class="error-title">模型加载失败</div>
    <div class="error-desc">请检查文件是否为有效的 GLB 格式</div>
  </div>
  <model-viewer
    id="viewer"
    src="${modelUrl}"
    alt="${modelName}"
    auto-rotate
    camera-controls
    shadow-intensity="1"
    environment-image="neutral"
    exposure="0.8"
    tone-mapping="aces"
    ar
  ></model-viewer>
  <div class="title-bar">
    <div>${modelName}</div>
    <div class="hint">双指缩放 · 拖动旋转</div>
  </div>
  <script>
    const viewer = document.getElementById('viewer')
    const loading = document.getElementById('loading')
    const errorEl = document.getElementById('error')

    viewer.addEventListener('load', () => {
      loading.classList.add('hidden')
      setTimeout(() => loading.style.display = 'none', 600)
    })
    viewer.addEventListener('error', () => {
      loading.style.display = 'none'
      errorEl.style.display = 'flex'
    })
  </script>
</body>
</html>`

  return new Response(html, {
    headers: {
      ...corsHeaders,
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache',
    },
  })
})
