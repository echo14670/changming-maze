export function createHud(options) {
  const { state, events, renderer, audio } = options
  if (!state) throw new Error('createHud: state is required')
  const audioManager = audio || null
  const STORAGE_KEYS = { volume: 'changming:volume', muted: 'changming:muted' }

  // E3：音量 / 静音本地记忆；localStorage 异常（隐私模式、配额）时静默降级。
  function readStored(key) {
    try {
      return window.localStorage.getItem(key)
    } catch {
      return null
    }
  }
  function writeStored(key, value) {
    try {
      window.localStorage.setItem(key, value)
    } catch {
      // 忽略：不能持久化时只影响下次启动的默认值。
    }
  }
  const storedVolumeRaw = readStored(STORAGE_KEYS.volume)
  const storedMutedRaw = readStored(STORAGE_KEYS.muted)
  const storedVolume = Number(storedVolumeRaw)
  const initialVolume = Number.isFinite(storedVolume)
    ? Math.max(0, Math.min(1, storedVolume))
    : 0.5
  const initialMuted = storedMutedRaw === '1' || storedMutedRaw === 'true'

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
  // ====== 音频 UI 绑定（E3：静音 / 音量 + 本地记忆 + 键盘 M） ======
  const muteBtn = document.querySelector('#mute-btn')
  const volSlider = document.querySelector('#vol-slider')

  function audioOf() {
    return audioManager || window.changming?.audio || null
  }

  function syncAudioUi() {
    const current = audioOf()
    if (!current) return
    if (muteBtn) {
      muteBtn.textContent = current.isMuted ? '🔇 静音' : '🔊 音量'
      muteBtn.setAttribute('aria-pressed', current.isMuted ? 'true' : 'false')
      muteBtn.style.color = current.isMuted ? 'var(--hud-muted)' : 'var(--hud-ember)'
    }
    if (volSlider && document.activeElement !== volSlider) {
      volSlider.value = String(current.masterVolume)
    }
  }

  function setMuted(next) {
    const current = audioOf()
    if (!current) return
    current.setMute(next)
    writeStored(STORAGE_KEYS.muted, current.isMuted ? '1' : '0')
    syncAudioUi()
  }

  function setVolume(next) {
    const current = audioOf()
    if (!current) return
    current.setVolume(next)
    writeStored(STORAGE_KEYS.volume, String(current.masterVolume))
  }

  // 恢复上次的音量 / 静音（此时 AudioContext 可能尚未解锁，字段先写入即可）。
  if (audioManager) {
    audioManager.setVolume(initialVolume)
    audioManager.setMute(initialMuted)
  }
  if (volSlider) volSlider.value = String(initialVolume)
  syncAudioUi()

  muteBtn?.addEventListener('click', () => {
    const current = audioOf()
    if (!current) return
    setMuted(!current.isMuted)
  })

  volSlider?.addEventListener('input', (event) => {
    setVolume(parseFloat(event.target.value))
  })

  const onMuteKey = (event) => {
    if (event.code !== 'KeyM' || event.repeat) return
    if (state.phase !== 'playing') return
    const current = audioOf()
    if (!current) return
    event.preventDefault()
    setMuted(!current.isMuted)
    showToast(current.isMuted ? '已静音' : '声音已开启', '按 M 或右下角按钮切换')
  }
  document.addEventListener('keydown', onMuteKey)
  // ==========================
  // 画质快捷键（D3，答辩现场用）：L 循环 高 → 中 → 低 → 高，
  // 走 UI 自己的通道（renderer.setQuality → quality:change），不需要开发者工具。
  const QUALITY_ORDER = ['high', 'medium', 'low']
  const QUALITY_LABELS = { high: '高', medium: '中', low: '低' }

  function cycleQuality() {
    if (!renderer?.setQuality) return
    // playing 与 ending 都允许切画质：结局镜头期间可以直接对比高/中/低。
    if (state.phase !== 'playing' && state.phase !== 'ending') return
    const current = QUALITY_ORDER.indexOf(state.quality)
    const next = QUALITY_ORDER[(current + 1) % QUALITY_ORDER.length]
    if (!renderer.setQuality(next)) return
    state.quality = next
    events?.emit('quality:change', { quality: next })
    showToast(`画质 · ${QUALITY_LABELS[next]}`, '按 L 继续切换（阴影 / 体积光 / 水面 / Bloom 随之降级）')
  }

  const onQualityKey = (event) => {
    if (event.code !== 'KeyL' || event.repeat) return
    if (state.phase !== 'playing' && state.phase !== 'ending') return
    event.preventDefault()
    cycleQuality()
  }
  document.addEventListener('keydown', onQualityKey)

  // 答辩演示快捷键：V 水面 / N 雨 / B SSR / J 法线 / K 体积光。
  const effectButtons = [...document.querySelectorAll('[data-effect]')]

  function effectState(name) {
    if (name === 'ssr') {
      return Boolean(
        renderer?.getFeatures?.().water &&
          window.__changming?.pipeline?.water?.isScreenSpaceReflectionEnabled?.(),
      )
    }
    if (name === 'normal') {
      return Boolean(window.__changming?.world?.materials?.wall?.courtyard?.normalMap)
    }
    return Boolean(renderer?.getFeatures?.()[name])
  }

  function syncEffectButtons() {
    const waterOn = effectState('water')
    for (const button of effectButtons) {
      const name = button.dataset.effect
      const on = effectState(name)
      button.classList.toggle('is-on', on)
      button.setAttribute('aria-pressed', on ? 'true' : 'false')
      if (name === 'ssr') button.disabled = !waterOn
    }
  }

  function toggleFeature(name) {
    const features = renderer?.getFeatures?.()
    if (!features || !renderer?.setFeature) return
    const next = !features[name]
    if (!renderer.setFeature(name, next)) return
    if (name === 'water') {
      showToast(
        next ? '水面已开启' : '水面已关闭',
        next
          ? '看向海面/岸边：屏幕空间反射、岸边泡沫；再按 N 可加雨环'
          : '恢复 B 模块外海；按 V 可再次开启',
      )
    } else if (name === 'volumetric') {
      showToast(
        next ? '体积光已开启' : '体积光已关闭',
        next ? '在暗处/雾里看灯笼周围的光束与光晕' : '只保留灯笼照明，没有体积散射',
      )
    } else {
      showToast(
        next ? '雨已开启' : '雨已关闭',
        next ? '雨丝 + 水面雨环（建议先按 V 开启水面）' : '',
      )
    }
    syncEffectButtons()
  }

  function toggleReflection() {
    const features = renderer?.getFeatures?.()
    const water = window.__changming?.pipeline?.water
    if (!features?.water) {
      showToast('先按 V 开启水面', 'SSR 反射只在水面开启时生效')
      syncEffectButtons()
      return
    }
    if (!water?.setScreenSpaceReflection) return
    const next = !water.isScreenSpaceReflectionEnabled()
    water.setScreenSpaceReflection(next)
    showToast(
      next ? 'SSR 反射已开启' : 'SSR 反射已关闭',
      next
        ? '礁石/灯塔/岸线的倒影来自屏幕空间反射'
        : '只剩天空解析反射，可对比水面倒影差异',
    )
    syncEffectButtons()
  }

  function toggleNormalMaps() {
    const walls = window.__changming?.world?.materials?.wall
    if (!walls) return
    const materials = Object.values(walls)
    const sample = materials[0]
    if (!sample) return
    const next = !sample.normalMap
    for (const material of materials) {
      if (!material.__savedNormalMap) {
        material.__savedNormalMap = material.normalMap
        material.__savedNormalScale = material.normalScale?.clone?.() || null
      }
      material.normalMap = next ? material.__savedNormalMap : null
      if (next && material.__savedNormalScale) {
        material.normalScale = material.__savedNormalScale
      }
      material.needsUpdate = true
    }
    showToast(
      next ? '墙面法线贴图已开启' : '墙面法线贴图已关闭',
      next
        ? '贴近墙、让灯光以很斜的角度扫过：砖缝/石纹会有凹凸明暗'
        : '只剩基础色与 bump，对比墙面细节差异',
    )
    syncEffectButtons()
  }

  const onFeatureKey = (event) => {
    if (event.repeat) return
    if (state.phase !== 'playing' && state.phase !== 'ending') return
    if (event.code === 'KeyV') {
      event.preventDefault()
      toggleFeature('water')
    } else if (event.code === 'KeyN') {
      event.preventDefault()
      toggleFeature('rain')
    } else if (event.code === 'KeyB') {
      event.preventDefault()
      toggleReflection()
    } else if (event.code === 'KeyJ') {
      event.preventDefault()
      toggleNormalMaps()
    } else if (event.code === 'KeyK') {
      event.preventDefault()
      toggleFeature('volumetric')
    }
  }
  document.addEventListener('keydown', onFeatureKey)

  // UI 按钮与快捷键共用同一套 toggle；图标状态在点击/键盘/URL 初始化后同步。
  for (const button of effectButtons) {
    button.addEventListener('click', () => {
      const name = button.dataset.effect
      if (name === 'ssr') toggleReflection()
      else if (name === 'normal') toggleNormalMaps()
      else toggleFeature(name)
    })
  }
  requestAnimationFrame(syncEffectButtons)
  window.setTimeout(syncEffectButtons, 350)
  events?.on('game:start', () => syncEffectButtons())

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
      document.removeEventListener('keydown', onMuteKey)
      document.removeEventListener('keydown', onFeatureKey)
    },
  }
}
