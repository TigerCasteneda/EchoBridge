import Taro, {useShareAppMessage, useShareTimeline} from '@tarojs/taro'

const FEATURES = [
  {
    icon: 'i-mdi-closed-caption',
    title: '实时语音字幕',
    desc: '通过麦克风捕获展厅讲解音频，实时转写为文字字幕，关键词自动高亮，支持历史记录回看。',
  },
  {
    icon: 'i-mdi-hand-wave',
    title: '手语视频讲解',
    desc: '为每件展品提供专业手语讲解视频，同步展示结构化图文内容，全聋用户无需依赖语音即可深入了解展品。',
  },
  {
    icon: 'i-mdi-text-box-outline',
    title: '结构化图文导览',
    desc: '所有展品配备高清图片与分章节文字说明，支持离线浏览，字体大小与配色方案可自由调整。',
  },
  {
    icon: 'i-mdi-qrcode-scan',
    title: '扫码即达',
    desc: '扫描展品旁的二维码即可直接进入对应展品详情页，无需手动搜索，减少使用门槛。',
  },
  {
    icon: 'i-mdi-contrast-circle',
    title: '多主题无障碍',
    desc: '提供标准、高对比度、护眼、暗色四种颜色主题，字体支持小/中/大/特大四档切换，符合WCAG AA标准。',
  },
  {
    icon: 'i-mdi-history',
    title: '参观记录管理',
    desc: '自动记录浏览过的展品与收藏列表，随时回顾参观轨迹，支持登录后云端同步。',
  },
]

const HOW_TO_USE = [
  {step: '1', title: '扫码进入', desc: '扫描展品旁的二维码进入展品详情页'},
  {step: '2', title: '选择模式', desc: '图文 / 手语视频 / 实时字幕 三种模式任意切换'},
  {step: '3', title: '开启字幕', desc: '在字幕模式下点击「开始字幕」即可接收实时转写'},
  {step: '4', title: '调整设置', desc: '在「设置」页面随时调整字体大小和颜色主题'},
]

const POLICY_REFS = [
  '《中华人民共和国无障碍环境建设法》（2023年9月施行）',
  '《中国博物馆无障碍建设指南》（2025年发布）',
  '《信息技术 互联网内容无障碍可访问性技术要求与测试方法》（GB/T 37668-2019）',
]

export default function AboutPage() {
  useShareAppMessage(() => ({title: '回声桥 — 听障人士博物馆无障碍导览'}))
  useShareTimeline(() => ({title: '回声桥 — 听障人士博物馆无障碍导览'}))

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <div className="bg-gradient-hero px-6 pt-8 pb-10 flex flex-col items-center">
        <div className="w-24 h-24 rounded-full bg-white/20 flex items-center justify-center mb-4">
          <div className="i-mdi-ear-hearing text-5xl text-white" />
        </div>
        <h1 className="text-4xl font-bold text-white mb-2">回声桥</h1>
        <p className="text-2xl text-white/80 text-center">让声音的边界不再是参观的边界</p>
        <div className="mt-4 flex items-center gap-2 bg-white/15 rounded-full px-4 py-2">
          <div className="i-mdi-tag-outline text-xl text-white/80" />
          <span className="text-xl text-white/80">v1.0.0 · 上海自然博物馆专属版</span>
        </div>
      </div>

      <div className="px-6 mt-4">

        {/* 产品理念 */}
        <div className="bg-card rounded-2xl shadow-card p-5 mb-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="i-mdi-lightbulb-outline text-3xl text-primary" />
            <span className="text-2xl font-bold text-foreground">产品理念</span>
          </div>
          <p className="text-2xl text-foreground leading-relaxed">
            中国有约2780万听力残障人士，博物馆参观对他们而言常常意味着信息隔离。
          </p>
          <p className="text-2xl text-foreground leading-relaxed mt-3">
            回声桥是一个纯软件无障碍导览解决方案，无需任何硬件设备，通过实时语音字幕、手语视频与结构化图文三种互补方式，为不同程度听障人士提供平等的文化参观体验。
          </p>
          <p className="text-2xl text-primary font-medium mt-3">
            我们相信，博物馆的每一件展品，都值得被每一个人感受。
          </p>
        </div>

        {/* 核心功能 */}
        <div className="bg-card rounded-2xl shadow-card p-5 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <div className="i-mdi-star-outline text-3xl text-primary" />
            <span className="text-2xl font-bold text-foreground">核心功能</span>
          </div>
          <div className="flex flex-col gap-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex items-start gap-3">
                <div className={`${f.icon} text-3xl text-primary flex-shrink-0 mt-1`} />
                <div>
                  <p className="text-2xl font-semibold text-foreground">{f.title}</p>
                  <p className="text-xl text-muted-foreground leading-relaxed mt-1">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 使用指南 */}
        <div className="bg-card rounded-2xl shadow-card p-5 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <div className="i-mdi-book-open-outline text-3xl text-primary" />
            <span className="text-2xl font-bold text-foreground">使用指南</span>
          </div>
          <div className="flex flex-col gap-3">
            {HOW_TO_USE.map((item) => (
              <div key={item.step} className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-gradient-primary flex items-center justify-center flex-shrink-0">
                  <span className="text-2xl font-bold text-primary-foreground">{item.step}</span>
                </div>
                <div>
                  <p className="text-2xl font-semibold text-foreground">{item.title}</p>
                  <p className="text-xl text-muted-foreground mt-1">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 政策依据 */}
        <div className="bg-card rounded-2xl shadow-card p-5 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <div className="i-mdi-gavel text-3xl text-primary" />
            <span className="text-2xl font-bold text-foreground">政策依据</span>
          </div>
          <div className="flex flex-col gap-2">
            {POLICY_REFS.map((ref) => (
              <div key={ref} className="flex items-start gap-2">
                <div className="i-mdi-check-circle-outline text-2xl text-primary flex-shrink-0 mt-1" />
                <p className="text-xl text-foreground leading-relaxed">{ref}</p>
              </div>
            ))}
          </div>
        </div>

        {/* 反馈 */}
        <div className="bg-card rounded-2xl shadow-card p-5 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <div className="i-mdi-message-text-outline text-3xl text-primary" />
            <span className="text-2xl font-bold text-foreground">意见反馈</span>
          </div>
          <p className="text-2xl text-muted-foreground mb-4">
            您的反馈对我们至关重要，帮助我们持续改善听障人士的参观体验。
          </p>
          <button
            type="button"
            className="w-full py-4 rounded-xl bg-gradient-primary text-primary-foreground text-2xl font-bold flex items-center justify-center leading-none gap-2"
            onClick={() => Taro.showToast({title: '感谢您的支持！反馈功能即将上线', icon: 'none'})}
          >
            <div className="i-mdi-send-outline text-2xl" />
            提交反馈
          </button>
        </div>

        {/* 版权 */}
        <div className="py-6 flex flex-col items-center gap-1">
          <p className="text-xl text-muted-foreground">© 2025 回声桥团队</p>
          <p className="text-xl text-muted-foreground">上海自然博物馆无障碍科技创新项目</p>
        </div>
      </div>
    </div>
  )
}
