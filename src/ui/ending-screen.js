/**
 * 结局表现层（D1，张洋）。
 *
 * A1 的 `createEnding()` 负责镜头与状态切换，本模块负责玩家在这一段里「看到的字」：
 *   1. `ending:start` 后接管画面：淡入字幕层，接管 A1 的兜底完成屏；
 *   2. 字幕按镜头进度（`ending.getProgress()`）逐条淡入淡出，13 秒内 4 条，不看墙钟，
 *      所以 `Esc` 跳过、手动步进（回归脚本）都能对齐；
 *   3. `ending:complete` 后切标题 + 制作名单 + 重新开始，视觉沿用 E 的色板与字体规范；
 *   4. 重开走 `location.reload()`，回到标题界面（不做存档 / 多结局）。
 *
 * 与 A 的接口：`createEnding({ screen })`，本对象需要提供 `show()` / `update()`；
 * `#ending-screen`、`h1`、5 条 `li`、`#ending-restart` 是 `test:ending` 的契约，不能改名。
 */

const SUBTITLES = [
  {
    from: 0.9,
    to: 4.2,
    text: '三枚火种归位，长明之门重新亮起。',
  },
  {
    from: 4.5,
    to: 7.3,
    text: '石阵退成剪影，光柱刺穿雾海。',
  },
  {
    from: 7.6,
    to: 10.4,
    text: '从雾海上空回望，整座迷宫的灯火连成一线。',
  },
  {
    from: 10.7,
    to: 12.8,
    text: '雾海未平，灯不会再灭。',
  },
]

const MEMBERS = [
  { name: '林子涵', role: '技术负责人 · 集成 / 结局镜头' },
  { name: '王圣杰', role: '迷宫 · 世界 / 区域氛围' },
  { name: '黄勇杰', role: '渲染 · 特效' },
  { name: '张洋', role: '玩法 · UI' },
  { name: '吴嘉晔', role: '材质 · 音频 · 测试 · 文档' },
]

const QUALITY_LABELS = { high: '高', medium: '中', low: '低' }

function formatClock(totalSeconds) {
  const safe = Math.max(0, Math.round(Number(totalSeconds) || 0))
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function createEndingScreen(options = {}) {
  const { state, events } = options
  // 与 A1 的 createEnding 循环依赖（ending 需要 screen，screen 需要 ending 的进度），
  // 由 main.js 在两边都建好之后 `attach(ending)` 补上引用。
  let ending = options.ending || null

  let active = false
  let shown = false
  let runStartedAt = 0
  let runSeconds = 0
  let lastLineIndex = -1

  // ---------- 字幕层（镜头期间） ----------
  const subtitleLayer = document.createElement('div')
  subtitleLayer.id = 'ending-subtitles'
  subtitleLayer.setAttribute('aria-live', 'polite')
  subtitleLayer.innerHTML = `
    <p class="ending-caption">结局镜头 · 长明</p>
    <div class="ending-lines">
      ${SUBTITLES.map(
        (line, index) =>
          `<p class="ending-line" data-line="${index}"></p>`,
      ).join('')}
    </div>
    <p class="ending-skip" aria-hidden="true">Esc 跳过</p>`
  document.body.appendChild(subtitleLayer)

  const lineNodes = [...subtitleLayer.querySelectorAll('.ending-line')]
  SUBTITLES.forEach((line, index) => {
    if (lineNodes[index]) lineNodes[index].textContent = line.text
  })

  // ---------- 完成屏（标题 + 名单） ----------
  const overlay = document.createElement('div')
  overlay.id = 'ending-screen'
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-modal', 'true')
  overlay.setAttribute('aria-hidden', 'true')
  overlay.setAttribute('aria-label', '长明：雾海迷宫 结局')
  overlay.innerHTML = `
    <div class="ending-inner">
      <p class="ending-eyebrow">三枚火种 · 灯塔长明</p>
      <h1 class="ending-title">长明</h1>
      <p class="ending-subtitle">雾海已归航</p>
      <p class="ending-run" id="ending-run"></p>
      <p class="ending-credits-label">制作名单</p>
      <ul class="ending-credits">
        ${MEMBERS.map(
          (member) => `<li><strong>${member.name}</strong><span>${member.role}</span></li>`,
        ).join('')}
      </ul>
      <button id="ending-restart" class="ending-restart" type="button">重新开始</button>
      <p class="ending-footnote">重新开始会回到「提灯入阵」，本轮进度不保留</p>
    </div>`
  document.body.appendChild(overlay)

  const runLabel = overlay.querySelector('#ending-run')
  const restartButton = overlay.querySelector('#ending-restart')

  let restarted = false
  function restart() {
    if (restarted) return
    restarted = true
    window.location.reload()
  }
  restartButton?.addEventListener('click', (event) => {
    event.stopPropagation()
    restart()
  })

  function updateRunLabel() {
    if (!runLabel) return
    const parts = ['火种 3 / 3']
    if (runSeconds > 0) parts.push(`用时 ${formatClock(runSeconds)}`)
    const quality = state?.quality
    if (quality && QUALITY_LABELS[quality]) parts.push(`画质 ${QUALITY_LABELS[quality]}`)
    runLabel.textContent = parts.join(' · ')
  }

  // ---------- 状态切换 ----------
  function begin() {
    if (active || shown) return false
    active = true
    runSeconds = runStartedAt > 0 ? (performance.now() - runStartedAt) / 1000 : 0
    document.body.dataset.phase = 'ending'
    // 让镜头先走 0.6s 再上字幕，避免和「开门 → 镜头」的第一次位移撞在一起
    requestAnimationFrame(() => subtitleLayer.classList.add('is-visible'))
    return true
  }

  /** A1 播完（或 Esc 跳过）后调用；负责把字幕收掉、露出标题与名单。 */
  function show() {
    if (shown) return false
    shown = true
    active = false
    lastLineIndex = -1
    lineNodes.forEach((node) => node.classList.remove('is-on'))
    subtitleLayer.classList.remove('is-visible')
    subtitleLayer.classList.add('is-hidden')

    updateRunLabel()
    document.body.dataset.phase = 'ended'
    overlay.setAttribute('aria-hidden', 'false')
    overlay.classList.add('is-visible')

    // 等一帧再加 is-ready，保证 CSS 过渡真的跑起来（headless 也能过）
    requestAnimationFrame(() => {
      overlay.classList.add('is-ready')
      restartButton?.focus?.({ preventScroll: true })
    })
    return true
  }

  /** 每帧调用（可传 dt，也可不传）；时间轴以镜头进度为准，不依赖墙钟。 */
  function update() {
    if (!active) return
    const duration = Number(ending?.getDuration?.()) || 13
    const progress = Math.max(0, Math.min(1, Number(ending?.getProgress?.()) || 0))
    const time = progress * duration

    let current = -1
    for (let index = 0; index < SUBTITLES.length; index += 1) {
      const line = SUBTITLES[index]
      if (time >= line.from && time <= line.to) {
        current = index
        break
      }
    }
    if (current === lastLineIndex) return
    lastLineIndex = current
    lineNodes.forEach((node, index) => {
      node.classList.toggle('is-on', index === current)
    })
  }

  function reset() {
    active = false
    shown = false
    restarted = false
    lastLineIndex = -1
    subtitleLayer.classList.remove('is-hidden', 'is-visible')
    overlay.classList.remove('is-visible', 'is-ready')
    overlay.setAttribute('aria-hidden', 'true')
  }

  const offStart = events?.on('ending:start', () => begin())
  const offComplete = events?.on('ending:complete', () => show())
  const offGameStart = events?.on('game:start', () => {
    runStartedAt = performance.now()
  })

  return {
    begin,
    show,
    update,
    reset,
    attach(nextEnding) {
      ending = nextEnding || null
      return ending
    },
    get subtitles() {
      return SUBTITLES.map((line) => ({ ...line }))
    },
    isActive: () => active,
    isShown: () => shown,
    getRunSeconds: () => runSeconds,
    dispose() {
      offStart?.()
      offComplete?.()
      offGameStart?.()
      subtitleLayer.remove()
      overlay.remove()
    },
  }
}