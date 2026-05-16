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
  const narration = url.searchParams.get('narration') || ''

  if (!modelUrl) {
    return new Response(JSON.stringify({ error: '缺少 url 参数' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  // 安全校验
  const allowedHosts = ['supabase.co', 'supabase.in', 'appmiaoda.com']
  let parsedUrl: URL
  try {
    parsedUrl = new URL(modelUrl)
  } catch {
    return new Response(JSON.stringify({ error: '无效的 URL' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
  const isAllowed = allowedHosts.some(h => parsedUrl.hostname === h || parsedUrl.hostname.endsWith('.' + h))
  if (!isAllowed) {
    return new Response(JSON.stringify({ error: '不允许的资源来源' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  // HTML 转义
  const escape = (s: string) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')
  const safeName = escape(modelName)
  const safeNarration = escape(narration)

  const html = `<!DOCTYPE html>
<html lang="zh">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"/>
  <title>${safeName}</title>
  <!-- Three.js UMD — 兼容微信 WebView X5/WKWebView，无需 ES module -->
  <script src="https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js"></script>
  <!-- 微信 JSSDK：确保 wx.miniProgram.navigateBack 在所有微信版本可用 -->
  <script src="https://res.wx.qq.com/open/js/jweixin-1.6.0.js"></script>
  <style>
    *{margin:0;padding:0;box-sizing:border-box}
    html,body{width:100%;height:100%;background:#0f1923;overflow:hidden;font-family:-apple-system,'PingFang SC',sans-serif}
    #canvas{width:100%;height:100%;display:block}

    /* ── 返回按钮 ── */
    .btn-back{
      position:fixed;top:16px;left:16px;
      width:48px;height:48px;border-radius:14px;
      background:linear-gradient(135deg,#1a9e94,#0e7fa8);
      border:none;display:flex;align-items:center;justify-content:center;
      cursor:pointer;z-index:100;-webkit-tap-highlight-color:transparent;
      box-shadow:0 4px 12px rgba(0,0,0,0.4);
    }
    .btn-back svg{width:24px;height:24px;fill:none;stroke:#fff;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}

    /* ── 加载遮罩 ── */
    .loading{
      position:fixed;inset:0;background:#0f1923;
      display:flex;flex-direction:column;align-items:center;justify-content:center;
      color:#4dd0c4;z-index:50;transition:opacity .5s;
    }
    .loading.hide{opacity:0;pointer-events:none}
    .spinner{
      width:48px;height:48px;border-radius:50%;
      border:3px solid rgba(77,208,196,.2);border-top-color:#4dd0c4;
      animation:spin .8s linear infinite;margin-bottom:16px;
    }
    @keyframes spin{to{transform:rotate(360deg)}}
    .load-text{font-size:15px}
    .load-sub{font-size:12px;color:rgba(77,208,196,.5);margin-top:6px}

    /* ── 错误遮罩 ── */
    .error{
      position:fixed;inset:0;background:#0f1923;
      display:none;flex-direction:column;align-items:center;justify-content:center;
      color:#ff6b6b;gap:12px;padding:24px;text-align:center;
    }
    .error-icon{font-size:48px}
    .error-title{font-size:17px;font-weight:600}
    .error-desc{font-size:13px;color:rgba(255,107,107,.6)}

    /* ── 底部讲解栏 ── */
    .narration-bar{
      position:fixed;bottom:0;left:0;right:0;
      background:linear-gradient(transparent,rgba(10,20,28,.95) 30%);
      padding:32px 20px 24px;z-index:100;
    }
    .model-title{font-size:15px;font-weight:700;color:#e0f7f4;margin-bottom:6px}
    .narration-text{
      font-size:14px;line-height:1.7;color:#c8f0eb;
      overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;
    }
    .narration-text.expanded{display:block;max-height:160px;overflow-y:auto}
    .no-narration{font-size:13px;color:rgba(200,240,235,.45);margin-bottom:6px}
    .controls{display:flex;align-items:center;gap:10px;margin-top:10px}
    .btn-speak{
      flex:1;padding:10px 0;border:none;border-radius:12px;
      background:linear-gradient(135deg,#1a9e94,#0e7fa8);
      color:#fff;font-size:15px;font-weight:600;cursor:pointer;
      display:flex;align-items:center;justify-content:center;gap:6px;
      -webkit-tap-highlight-color:transparent;
    }
    .btn-speak:active{opacity:.8}
    .btn-speak:disabled{background:rgba(255,255,255,.1);color:rgba(255,255,255,.3);cursor:default}
    .btn-expand{
      padding:10px 14px;background:rgba(255,255,255,.08);
      color:#8eb8c8;border:1px solid rgba(255,255,255,.12);
      border-radius:12px;font-size:13px;cursor:pointer;white-space:nowrap;
      -webkit-tap-highlight-color:transparent;
    }
    .hint{font-size:12px;color:rgba(200,240,235,.35);margin-top:4px}

    /* ── 声波动效 ── */
    .wave-wrap{display:flex;align-items:center;gap:3px;height:18px}
    .wave-bar{width:3px;border-radius:2px;background:#4dd0c4;animation:wave .6s ease-in-out infinite}
    .wave-bar:nth-child(2){animation-delay:.1s}
    .wave-bar:nth-child(3){animation-delay:.2s}
    .wave-bar:nth-child(4){animation-delay:.3s}
    @keyframes wave{0%,100%{height:4px}50%{height:16px}}
  </style>
</head>
<body>

<!-- 返回按钮（嵌在 HTML 内，避免被 WebView 原生层遮挡） -->
<button class="btn-back" onclick="goBack()">
  <svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6"/></svg>
</button>

<canvas id="canvas"></canvas>

<div class="loading" id="loading">
  <div class="spinner"></div>
  <div class="load-text">加载模型中…</div>
  <div class="load-sub">大文件需要较长时间，请耐心等待</div>
</div>
<div class="error" id="error">
  <div class="error-icon">⚠️</div>
  <div class="error-title">模型加载失败</div>
  <div class="error-desc">请确认文件为有效的 GLB 格式，或检查网络连接</div>
</div>

<!-- 讲解栏（始终显示） -->
<div class="narration-bar" id="narrationBar">
  <div class="model-title">${safeName}</div>
  ${safeNarration
    ? `<div class="narration-text" id="narrationText">${safeNarration}</div>`
    : `<div class="no-narration">暂无讲解文字，可在模型列表中编辑后重新预览</div>`
  }
  <div class="controls">
    <button class="btn-speak" id="btnSpeak" ${!narration ? 'disabled' : ''} onclick="toggleSpeak()">
      <span id="speakIcon">▶</span>
      <span id="speakLabel">${narration ? '开始讲解' : '无讲解内容'}</span>
    </button>
    ${safeNarration ? `<button class="btn-expand" id="btnExpand" onclick="toggleExpand()">展开</button>` : ''}
  </div>
  <div class="hint">双指缩放 · 拖动旋转</div>
</div>

<script>
// ── 返回 ──────────────────────────────────────────────────────────────
function goBack() {
  // 优先 WeChat JSSDK（需已加载）
  if (typeof wx !== 'undefined' && wx.miniProgram) {
    wx.miniProgram.navigateBack({ delta: 1 })
    return
  }
  // H5 iframe 模式：通知父框架执行 navigateBack
  try { window.parent.postMessage({ type: 'navigateBack' }, '*') } catch(_) {}
  // 最后备用：浏览器 history
  if (window.history.length > 1) { window.history.back() }
}

// ── Three.js 渲染器 ───────────────────────────────────────────────────
const canvas = document.getElementById('canvas')
const loading = document.getElementById('loading')
const errorEl = document.getElementById('error')

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.outputEncoding = THREE.sRGBEncoding
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 0.9
renderer.shadowMap.enabled = true

const scene = new THREE.Scene()
scene.background = new THREE.Color(0x0f1923)

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.01, 1000)
camera.position.set(0, 1, 3)

// 灯光
const ambient = new THREE.AmbientLight(0xffffff, 0.6)
scene.add(ambient)
const dirLight = new THREE.DirectionalLight(0xffffff, 1.2)
dirLight.position.set(5, 10, 7)
dirLight.castShadow = true
scene.add(dirLight)
const fillLight = new THREE.DirectionalLight(0x4dd0c4, 0.3)
fillLight.position.set(-5, 3, -5)
scene.add(fillLight)

// 轨道控制
const controls = new THREE.OrbitControls(camera, canvas)
controls.enableDamping = true
controls.dampingFactor = 0.08
controls.autoRotate = true
controls.autoRotateSpeed = 1.2
controls.enablePan = false
controls.minDistance = 0.5
controls.maxDistance = 50

// 加载 GLB
const loader = new THREE.GLTFLoader()
loader.load(
  '${modelUrl}',
  function(gltf) {
    // 自动缩放到合适大小并居中
    const box = new THREE.Box3().setFromObject(gltf.scene)
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())
    const maxDim = Math.max(size.x, size.y, size.z)
    const scale = 2 / maxDim
    gltf.scene.scale.setScalar(scale)
    gltf.scene.position.sub(center.multiplyScalar(scale))

    scene.add(gltf.scene)

    // 调整相机距离
    camera.position.set(0, size.y * scale * 0.5, maxDim * scale * 2)
    controls.target.set(0, 0, 0)
    controls.update()

    // 隐藏加载遮罩
    loading.classList.add('hide')
    setTimeout(() => { loading.style.display = 'none' }, 600)

    // 播放模型自带动画（如果有）
    if (gltf.animations && gltf.animations.length > 0) {
      const mixer = new THREE.AnimationMixer(gltf.scene)
      gltf.animations.forEach(clip => mixer.clipAction(clip).play())
      // 将 mixer 加入动画循环
      window._mixer = mixer
    }
  },
  function(xhr) {
    if (xhr.total > 0) {
      const pct = Math.round(xhr.loaded / xhr.total * 100)
      document.querySelector('.load-text').textContent = '加载模型中… ' + pct + '%'
    }
  },
  function(err) {
    console.error('GLB load error', err)
    loading.style.display = 'none'
    errorEl.style.display = 'flex'
  }
)

// 动画循环
const clock = new THREE.Clock()
function animate() {
  requestAnimationFrame(animate)
  const delta = clock.getDelta()
  if (window._mixer) window._mixer.update(delta)
  controls.update()
  renderer.render(scene, camera)
}
animate()

// 响应窗口尺寸
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
})

// ── 语音讲解 ─────────────────────────────────────────────────────────
const NARRATION_TEXT = ${JSON.stringify(narration)}
let isSpeaking = false

function toggleSpeak() {
  if (!NARRATION_TEXT) return
  isSpeaking ? stopSpeak() : startSpeak()
}

function startSpeak() {
  if (!('speechSynthesis' in window)) {
    alert('当前环境不支持语音合成')
    return
  }
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(NARRATION_TEXT)
  u.lang = 'zh-CN'; u.rate = 0.9; u.pitch = 1.0; u.volume = 1.0
  const voices = speechSynthesis.getVoices()
  const zhVoice = voices.find(v => v.lang.startsWith('zh') && /female|woman/i.test(v.name))
    || voices.find(v => v.lang.startsWith('zh'))
  if (zhVoice) u.voice = zhVoice
  u.onstart = () => setUI(true)
  u.onend = () => setUI(false)
  u.onerror = () => setUI(false)
  speechSynthesis.speak(u)
}

function stopSpeak() {
  speechSynthesis.cancel()
  setUI(false)
}

function setUI(speaking) {
  isSpeaking = speaking
  const btn = document.getElementById('btnSpeak')
  const icon = document.getElementById('speakIcon')
  const label = document.getElementById('speakLabel')
  if (!btn) return
  if (speaking) {
    icon.innerHTML = '<div class="wave-wrap"><div class="wave-bar"></div><div class="wave-bar"></div><div class="wave-bar"></div><div class="wave-bar"></div></div>'
    label.textContent = '停止讲解'
    btn.style.background = 'linear-gradient(135deg,#c0392b,#e74c3c)'
  } else {
    icon.textContent = '▶'
    label.textContent = '开始讲解'
    btn.style.background = 'linear-gradient(135deg,#1a9e94,#0e7fa8)'
  }
}

function toggleExpand() {
  const t = document.getElementById('narrationText')
  const b = document.getElementById('btnExpand')
  if (!t || !b) return
  const ex = t.classList.toggle('expanded')
  b.textContent = ex ? '收起' : '展开'
}

document.addEventListener('visibilitychange', () => { if (document.hidden) stopSpeak() })
if ('speechSynthesis' in window) {
  speechSynthesis.getVoices()
  speechSynthesis.addEventListener('voiceschanged', () => speechSynthesis.getVoices())
}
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const url = new URL(req.url)
  const modelUrl = url.searchParams.get('url')
  const modelName = url.searchParams.get('name') || '3D模型'
  const narration = url.searchParams.get('narration') || ''  // 讲解文字

  if (!modelUrl) {
    return new Response(JSON.stringify({ error: '缺少 url 参数' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  // 安全校验：允许 Supabase 官方域名 + 平台自定义域名
  const allowedHosts = ['supabase.co', 'supabase.in', 'appmiaoda.com']
  let parsedUrl: URL
  try {
    parsedUrl = new URL(modelUrl)
  } catch {
    return new Response(JSON.stringify({ error: '无效的 URL' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
  const isAllowed = allowedHosts.some(h => parsedUrl.hostname === h || parsedUrl.hostname.endsWith('.' + h))
  if (!isAllowed) {
    return new Response(JSON.stringify({ error: '不允许的资源来源' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  // 对讲解文字做 HTML 转义，防止 XSS
  const safeNarration = narration
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
  const safeName = modelName
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

  const html = `<!DOCTYPE html>
<html lang="zh">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
  <title>${safeName}</title>
  <script type="module" src="https://cdn.jsdelivr.net/npm/@google/model-viewer@3.5.0/dist/model-viewer.min.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 100%; height: 100%; background: #0f1923; overflow: hidden; font-family: -apple-system, 'PingFang SC', sans-serif; }

    model-viewer {
      width: 100%;
      height: 100%;
      background: radial-gradient(circle at 50% 40%, #1a3a4a 0%, #0f1923 70%);
      --poster-color: transparent;
    }

    /* ── 加载遮罩 ── */
    .loading-overlay {
      position: fixed; inset: 0; background: #0f1923;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      color: #4dd0c4; transition: opacity 0.5s ease; z-index: 10;
    }
    .loading-overlay.hidden { opacity: 0; pointer-events: none; }
    .spinner {
      width: 48px; height: 48px;
      border: 3px solid rgba(77,208,196,0.2); border-top-color: #4dd0c4;
      border-radius: 50%; animation: spin 0.8s linear infinite; margin-bottom: 16px;
    }
    @keyframes spin { to { transform: rotate(360deg); } }

    /* ── 错误遮罩 ── */
    .error-overlay {
      position: fixed; inset: 0; background: #0f1923;
      display: none; flex-direction: column; align-items: center; justify-content: center;
      color: #ff6b6b; gap: 12px; padding: 24px; text-align: center;
    }
    .error-icon { font-size: 48px; }
    .error-title { font-size: 17px; font-weight: 600; }
    .error-desc { font-size: 13px; color: rgba(255,107,107,0.7); }

    /* ── 底部讲解栏 ── */
    .narration-bar {
      position: fixed; bottom: 0; left: 0; right: 0;
      background: linear-gradient(transparent, rgba(10,20,28,0.95) 30%);
      padding: 32px 20px 20px;
    }
    .narration-text {
      font-size: 14px; line-height: 1.7; color: #c8f0eb;
      max-height: 96px; overflow-y: auto;
      display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .narration-text.expanded {
      display: block; max-height: 200px; overflow-y: auto;
    }
    .controls {
      display: flex; align-items: center; gap: 10px; margin-top: 10px;
    }
    .btn-speak {
      flex: 1; padding: 10px 0;
      background: linear-gradient(135deg, #1a9e94, #0e7fa8);
      color: #fff; border: none; border-radius: 12px;
      font-size: 15px; font-weight: 600; cursor: pointer;
      display: flex; align-items: center; justify-content: center; gap: 6px;
      -webkit-tap-highlight-color: transparent;
    }
    .btn-speak:active { opacity: 0.8; }
    .btn-expand {
      padding: 10px 14px;
      background: rgba(255,255,255,0.08); color: #8eb8c8;
      border: 1px solid rgba(255,255,255,0.12); border-radius: 12px;
      font-size: 13px; cursor: pointer; white-space: nowrap;
      -webkit-tap-highlight-color: transparent;
    }

    /* ── 播放中动效 ── */
    .wave-wrap { display: flex; align-items: center; gap: 3px; height: 18px; }
    .wave-bar {
      width: 3px; border-radius: 2px; background: #4dd0c4;
      animation: wave 0.6s ease-in-out infinite;
    }
    .wave-bar:nth-child(2) { animation-delay: 0.1s; }
    .wave-bar:nth-child(3) { animation-delay: 0.2s; }
    .wave-bar:nth-child(4) { animation-delay: 0.3s; }
    @keyframes wave {
      0%, 100% { height: 4px; }
      50% { height: 16px; }
    }

    /* ── 模型名称 ── */
    .model-title {
      font-size: 15px; font-weight: 700; color: #e0f7f4; margin-bottom: 6px;
    }
    .hint { font-size: 12px; color: rgba(200,240,235,0.4); margin-top: 4px; }
  </style>
</head>
<body>
  <div class="loading-overlay" id="loading">
    <div class="spinner"></div>
    <div style="font-size:15px">加载模型中…</div>
  </div>
  <div class="error-overlay" id="error">
    <div class="error-icon">⚠️</div>
    <div class="error-title">模型加载失败</div>
    <div class="error-desc">请检查文件是否为有效的 GLB 格式</div>
  </div>

  <model-viewer
    id="viewer"
    src="${modelUrl}"
    alt="${safeName}"
    auto-rotate
    camera-controls
    shadow-intensity="1"
    environment-image="neutral"
    exposure="0.8"
    tone-mapping="aces"
  ></model-viewer>

  <div class="narration-bar" id="narrationBar">
    <div class="model-title">${safeName}</div>
    ${safeNarration ? `
    <div class="narration-text" id="narrationText">${safeNarration}</div>
    <div class="controls">
      <button class="btn-speak" id="btnSpeak" onclick="toggleSpeak()">
        <span id="speakIcon">▶</span>
        <span id="speakLabel">开始讲解</span>
      </button>
      <button class="btn-expand" id="btnExpand" onclick="toggleExpand()">展开</button>
    </div>
    ` : `<div class="hint">双指缩放 · 拖动旋转</div>`}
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

    // ── 语音讲解 ──────────────────────────────────────────
    const NARRATION_TEXT = ${JSON.stringify(narration)}
    let isSpeaking = false
    let utterance = null

    function toggleSpeak() {
      if (isSpeaking) {
        stopSpeak()
      } else {
        startSpeak()
      }
    }

    function startSpeak() {
      if (!('speechSynthesis' in window)) {
        alert('当前环境不支持语音合成')
        return
      }
      speechSynthesis.cancel()
      utterance = new SpeechSynthesisUtterance(NARRATION_TEXT)
      utterance.lang = 'zh-CN'
      utterance.rate = 0.9
      utterance.pitch = 1.0
      utterance.volume = 1.0

      // 优先选择中文女声
      const voices = speechSynthesis.getVoices()
      const zhVoice = voices.find(v => v.lang.startsWith('zh') && v.name.includes('Female'))
        || voices.find(v => v.lang.startsWith('zh'))
      if (zhVoice) utterance.voice = zhVoice

      utterance.onstart = () => setSpeakingUI(true)
      utterance.onend = () => setSpeakingUI(false)
      utterance.onerror = () => setSpeakingUI(false)
      speechSynthesis.speak(utterance)
    }

    function stopSpeak() {
      speechSynthesis.cancel()
      setSpeakingUI(false)
    }

    function setSpeakingUI(speaking) {
      isSpeaking = speaking
      const btnSpeak = document.getElementById('btnSpeak')
      const speakIcon = document.getElementById('speakIcon')
      const speakLabel = document.getElementById('speakLabel')
      if (speaking) {
        speakIcon.innerHTML = '<div class="wave-wrap"><div class="wave-bar"></div><div class="wave-bar"></div><div class="wave-bar"></div><div class="wave-bar"></div></div>'
        speakLabel.textContent = '停止讲解'
        btnSpeak.style.background = 'linear-gradient(135deg, #c0392b, #e74c3c)'
      } else {
        speakIcon.textContent = '▶'
        speakLabel.textContent = '开始讲解'
        btnSpeak.style.background = 'linear-gradient(135deg, #1a9e94, #0e7fa8)'
      }
    }

    function toggleExpand() {
      const t = document.getElementById('narrationText')
      const btn = document.getElementById('btnExpand')
      const expanded = t.classList.toggle('expanded')
      btn.textContent = expanded ? '收起' : '展开'
    }

    // 页面隐藏时停止播放
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopSpeak()
    })

    // 预加载声音列表（某些浏览器需要触发）
    if ('speechSynthesis' in window) {
      speechSynthesis.getVoices()
      speechSynthesis.addEventListener('voiceschanged', () => speechSynthesis.getVoices())
    }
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
