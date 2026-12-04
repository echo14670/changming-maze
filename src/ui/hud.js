export function createHud(options) {
  const { state, events, renderer } = options
  if (!state) throw new Error('createHud: state is required')

  const root = document.querySelector('#hud')
  const count = document.querySelector('#ember-count')
  const dots = [...document.querySelectorAll('[data-ember-dot]')]
  const prompt = document.querySelector('#interaction-prompt')
  const promptKey = document.querySelector('#interaction-key')
  const promptTitle = document.querySelector('#interaction-title')
  const promptDetail = document.querySelector('#interaction-detail')
  const guide = document.querySelector('#interaction-guide')
  const toast = document.querySelector('#toast')
  const toastTitle = document.querySelector('#toast-title')
  const toastDetail = document.querySelector('#toast-detail')
  const region = document.querySelector('#region-name')
  const crosshair = document.querySelector('#crosshair')
  let toastTimer = 0
  let currentGuide = ''

  function setCount(value, total = 3) {
    const safe = Math.max(0, Math.min(total, Number(value) || 0))
    if (count) count.textContent = String(safe)
    dots.forEach((dot, index) => {
      dot.classList.toggle('is-filled', index < safe)
    })
    root?.classList.toggle('has-all-seeds', safe >= total)
  }

  function setInteraction(next) {
    if (!next) {
      prompt?.classList.remove('is-visible')
      crosshair?.classList.remove('is-focused')
      return
    }
    if (promptKey) promptKey.textContent = next.key || 'E'
    if (promptTitle) promptTitle.textContent = next.title || ''
    if (promptDetail) promptDetail.textContent = next.detail || ''
    prompt?.classList.add('is-visible')
    prompt?.classList.toggle('is-warm', next.tone === 'ember')
    crosshair?.classList.add('is-focused')
  }

  function setGuide(text) {
    if (text === currentGuide) return
    currentGuide = text || ''
    if (guide) guide.textContent = currentGuide
    guide?.classList.toggle('is-visible', Boolean(currentGuide))
  }

  function showToast(title, detail = '') {
    if (toastTitle) toastTitle.textContent = title
    if (toastDetail) toastDetail.textContent = detail
    toast?.classList.add('is-visible')
    clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => {
      toast?.classList.remove('is-visible')
    }, 2600)
  }

  function setRegion(name) {
    if (region && name) region.textContent = name
  }

  /**
   * 拾取反馈（D3）：准星处飞出一粒余烬，落到右上角火种计数上，把「我捡到了」
   * 这件事讲清楚。用 Web Animations API，不新增 draw call；不支持时静默跳过。
   */
  function popEmber() {
    const target = count?.closest('.hud-objective-count') || count
    if (!target || typeof target.animate !== 'function') return
    const rect = target.getBoundingClientRect()
    const dot = document.createElement('span')
    dot.className = 'ember-pop'
    dot.setAttribute('aria-hidden', 'true')
    document.body.appendChild(dot)
    const fromX = window.innerWidth / 2
    const fromY = window.innerHeight / 2
    const toX = rect.left + rect.width / 2
    const toY = rect.top + rect.height / 2
    dot.style.left = `${fromX}px`
    dot.style.top = `${fromY}px`
    const animation = dot.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.4)', opacity: 0 },
        { transform: `translate(calc(-50% + ${(toX - fromX) * 0.35}px), calc(-50% + ${(toY - fromY) * 0.35 - 26}px)) scale(1.15)`, opacity: 1, offset: 0.45 },
        { transform: `translate(calc(-50% + ${toX - fromX}px), calc(-50% + ${toY - fromY}px)) scale(0.35)`, opacity: 0.15 },
      ],
      { duration: 760, easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)' },
    )
    animation.onfinish = () => dot.remove()
    animation.oncancel = () => dot.remove()
    target.animate?.(
      [
        { transform: 'scale(1)', color: 'var(--hud-ember)' },
        { transform: 'scale(1.35)', color: '#fff3d4' },
        { transform: 'scale(1)', color: 'var(--hud-ember)' },
      ],
      { duration: 460, easing: 'ease-out' },
    )
  }

  function show() {
    root?.classList.remove('is-hidden')
  }

  function hide() {
    root?.classList.add('is-hidden')
    setInteraction(null)
  }

  const offCollect = events?.on('seed:collect', (payload) => {
    setCount(payload.collected, payload.total)
    popEmber()
  })
  const offGate = events?.on('gate:unlock', () => {
    setGuide('')
    setInteraction(null)
  })

  setCount(state.collected, 3)
  setGuide('找到三枚火种，靠近后按 E 拾取')
  // ====== 音频 UI 绑定 ======
  const muteBtn = document.querySelector('#mute-btn')
  const volSlider = document.querySelector('#vol-slider')
  
  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      const audio = window.changming?.audio
      if (!audio) return
      audio.setMute(!audio.isMuted)
      muteBtn.textContent = audio.isMuted ? '🔇 静音' : '🔊 音量'
      muteBtn.style.color = audio.isMuted ? 'var(--hud-muted)' : 'var(--hud-ember)'
    })
  }

  if (volSlider) {
    volSlider.addEventListener('input', (e) => {
      const audio = window.changming?.audio
      if (audio) audio.setVolume(parseFloat(e.target.value))
    })
  }
  // ==========================
  // 画质快捷键（D3，答辩现场用）：L 循环 高 → 中 → 低 → 高，
  // 走 UI 自己的通道（renderer.setQuality → quality:change），不需要开发者工具。
  const QUALITY_ORDER = ['high', 'medium', 'low']
  const QUALITY_LABELS = { high: '高', medium: '中', low: '低' }

  function cycleQuality() {
    if (!renderer?.setQuality || state.phase !== 'playing') return
    const current = QUALITY_ORDER.indexOf(state.quality)
    const next = QUALITY_ORDER[(current + 1) % QUALITY_ORDER.length]
    if (!renderer.setQuality(next)) return
    state.quality = next
    events?.emit('quality:change', { quality: next })
    showToast(`画质 · ${QUALITY_LABELS[next]}`, '按 L 继续切换（阴影 / 体积光 / 水面 / Bloom 随之降级）')
  }

  const onQualityKey = (event) => {
    if (event.code !== 'KeyL' || event.repeat) return
    if (state.phase !== 'playing') return
    event.preventDefault()
    cycleQuality()
  }
  document.addEventListener('keydown', onQualityKey)

  return {
    setCount,
    setInteraction,
    setGuide,
    showToast,
    setRegion,
    show,
    hide,
    cycleQuality,
    dispose() {
      offCollect?.()
      offGate?.()
      clearTimeout(toastTimer)
      document.removeEventListener('keydown', onQualityKey)
    },
  }
}
