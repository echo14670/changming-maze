import * as THREE from 'three'

/**
 * 结局镜头（接口文档 §5.7，林子涵 A1）。
 *
 * 集齐 3 枚火种并开门后，由 main.js 在 `gate:unlock({ opened: true })` 后自动调用 `start()`：
 *   1. 锁定输入 / 相机 / 小地图交互，`state.phase = 'ending'`，HUD 淡出；
 *   2. 相机沿 5 个控制点飞行 13 秒：大门前 → 光井 → 塔腰 → 石阵上空 → 外海远景；
 *   3. 飞完发 `ending:complete`，把完成屏交给 `screen`（D1 的 `src/ui/ending-screen.js`）；
 *      未传 `screen` 时仍用本文件内置的最小完成屏兜底，保证单独接入也能跑完流程；
 *   4. `Esc` 调用 `skip()`，答辩兜底时直接跳到完成态。
 *
 * 相机不经过碰撞、不受输入影响：结局期间 `cameraRig` 已停用，镜头完全由本模块驱动。
 */

const DURATION = 13

const MEMBERS = [
  { name: '林子涵', role: '技术负责人 · 集成 / 结局镜头' },
  { name: '王圣杰', role: '迷宫 · 世界 / 区域氛围' },
  { name: '黄勇杰', role: '渲染 · 特效' },
  { name: '张洋', role: '玩法 · UI' },
  { name: '吴嘉晔', role: '材质 · 音频 · 测试 · 文档' },
]

const LOOK_KEYS = [
  { t: 0, target: 'beacon' },
  { t: 0.4, target: 'beacon' },
  { t: 0.58, target: 'maze' },
  { t: 0.8, target: 'maze' },
  { t: 1, target: 'beacon' },
]

function smootherstep(value) {
  const t = Math.max(0, Math.min(1, value))
  return t * t * t * (t * (t * 6 - 15) + 10)
}

function createCompletionScreen(onRestart) {
  const style = document.createElement('style')
  style.id = 'ending-screen-style'
  style.textContent = `
    #ending-screen {
      position: fixed;
      inset: 0;
      z-index: 20;
      display: grid;
      place-items: center;
      padding: 32px;
      background:
        radial-gradient(circle at 50% 34%, rgba(255, 180, 92, 0.14), transparent 46%),
        linear-gradient(180deg, rgba(4, 12, 16, 0.55), rgba(3, 8, 11, 0.92));
      color: #d8e2dc;
      font-family: "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif;
      opacity: 0;
      visibility: hidden;
      transition: opacity 1.2s ease, visibility 1.2s ease;
    }
    #ending-screen.is-visible { opacity: 1; visibility: visible; }
    #ending-screen .ending-inner { max-width: 620px; text-align: center; }
    #ending-screen .ending-eyebrow {
      margin: 0 0 10px;
      color: #ffb45c;
      font-size: 11px;
      letter-spacing: 0.32em;
    }
    #ending-screen h1 {
      margin: 0;
      color: #f6e7c8;
      font-family: Georgia, "Songti SC", "SimSun", serif;
      font-size: clamp(44px, 8vw, 82px);
      font-weight: 700;
      letter-spacing: 0.18em;
    }
    #ending-screen .ending-subtitle {
      margin: 6px 0 30px;
      color: #9fb0b5;
      font-size: 13px;
      letter-spacing: 0.28em;
    }
    #ending-screen .ending-credits-label {
      margin: 0 0 12px;
      color: #8ba09d;
      font-size: 10px;
      letter-spacing: 0.3em;
    }
    #ending-screen ul {
      display: grid;
      gap: 7px;
      margin: 0 0 30px;
      padding: 0;
      list-style: none;
    }
    #ending-screen li {
      display: flex;
      justify-content: space-between;
      gap: 14px;
      border-bottom: 1px solid rgba(173, 199, 195, 0.14);
      padding-bottom: 6px;
      font-size: 12px;
      letter-spacing: 0.08em;
    }
    #ending-screen li strong { color: #efe4cd; font-weight: 600; }
    #ending-screen li span { color: #829795; }
    #ending-restart {
      padding: 10px 26px;
      border: 1px solid rgba(255, 180, 92, 0.55);
      border-radius: 2px;
      background: rgba(255, 180, 92, 0.08);
      color: #ffd39b;
      font: inherit;
      font-size: 13px;
      letter-spacing: 0.2em;
      cursor: pointer;
    }
    #ending-restart:hover,
    #ending-restart:focus-visible {
      border-color: #ffb45c;
      background: rgba(255, 180, 92, 0.18);
      outline: none;
    }
    @media (max-width: 560px) {
      #ending-screen li { flex-direction: column; gap: 2px; }
    }
  `
  if (!document.getElementById('ending-screen-style')) document.head.appendChild(style)

  const overlay = document.createElement('div')
  overlay.id = 'ending-screen'
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-modal', 'true')
  overlay.setAttribute('aria-label', '长明：雾海迷宫 结局')
  overlay.innerHTML = `
    <div class="ending-inner">
      <p class="ending-eyebrow">三枚火种 · 灯塔长明</p>
      <h1>长明</h1>
      <p class="ending-subtitle">雾海已归航</p>
      <p class="ending-credits-label">制作名单</p>
      <ul>
        ${MEMBERS.map(
          (member) => `<li><strong>${member.name}</strong><span>${member.role}</span></li>`,
        ).join('')}
      </ul>
      <button id="ending-restart" type="button">重新开始</button>
    </div>`
  document.body.appendChild(overlay)
  overlay.querySelector('#ending-restart')?.addEventListener('click', (event) => {
    event.stopPropagation()
    onRestart()
  })
  return overlay
}

export function createEnding(options = {}) {
  const { camera, world, state, events, input, cameraRig, hud, screen: presentation } = options
  if (!camera) throw new Error('createEnding: camera is required')
  if (!world) throw new Error('createEnding: world is required')
  if (!state) throw new Error('createEnding: state is required')

  const beaconPosition = new THREE.Vector3(0, 20, 0)
  try {
    world.lighthouse?.beaconAnchor?.getWorldPosition(beaconPosition)
  } catch {
    // 世界模块尚未提供锚点时退回灯塔轴心，镜头仍然可播。
  }
  const doorPosition = new THREE.Vector3(
    Number(world.lighthouseDoor?.position?.x) || 0,
    Number(world.lighthouseDoor?.position?.y) || 1.75,
    Number(world.lighthouseDoor?.position?.z) || 4.35,
  )
  const mazeCenter = new THREE.Vector3(0, 0.4, 0)
  const beaconY = beaconPosition.y

  const pathPoints = [
    new THREE.Vector3(doorPosition.x, doorPosition.y + 0.35, doorPosition.z + 3.9),
    // “光井”段改为贴着塔身外侧盘旋上升：原路径从塔内部穿过，镜头会切进塔壁，
    // 出现短暂的黑块与过曝；外侧半径保持在塔基 3.55m 之外。
    new THREE.Vector3(7, Math.max(6, beaconY * 0.42), 7),
    new THREE.Vector3(9, beaconY * 0.62, 9),
    new THREE.Vector3(12, beaconY + 1.8, 30),
    new THREE.Vector3(0, beaconY + 3.6, 84),
  ]
  const path = new THREE.CatmullRomCurve3(pathPoints, false, 'centripetal', 0.5)

  const lookTargets = {
    beacon: beaconPosition.clone(),
    maze: mazeCenter.clone(),
  }

  let elapsed = 0
  let active = false
  let complete = false
  let completedAt = 0
  let screen = null
  let restarted = false

  const TMP_POSITION = new THREE.Vector3()
  const TMP_TARGET = new THREE.Vector3()

  function sampleLookTarget(t) {
    let index = 0
    while (index < LOOK_KEYS.length - 2 && t > LOOK_KEYS[index + 1].t) index += 1
    const current = LOOK_KEYS[index]
    const next = LOOK_KEYS[Math.min(index + 1, LOOK_KEYS.length - 1)]
    const span = Math.max(1e-6, next.t - current.t)
    const local = smootherstep((t - current.t) / span)
    return TMP_TARGET.copy(lookTargets[current.target]).lerp(
      lookTargets[next.target],
      local,
    )
  }

  function applyCamera(progress) {
    const eased = smootherstep(progress)
    path.getPoint(eased, TMP_POSITION)
    camera.position.copy(TMP_POSITION)
    sampleLookTarget(progress)
    camera.lookAt(TMP_TARGET)
    camera.updateMatrixWorld()

    // 火种升入主灯后光柱逐渐增强，到塔腰/石阵段最亮。
    const intensity = 0.9 + Math.sin(Math.min(1, progress / 0.7) * Math.PI) * 0.55
    if (typeof world.setBeaconIntensity === 'function') {
      world.setBeaconIntensity(intensity, true)
    }
  }

  function showCompletionScreen() {
    if (screen) return
    // D1 传入表现层时由它接管完成屏；否则用内置兜底屏，保证单独接入也能跑完。
    if (presentation && typeof presentation.show === 'function') {
      screen = presentation
      document.body.dataset.phase = 'ended'
      presentation.show()
      return
    }
    screen = createCompletionScreen(() => {
      if (restarted) return
      restarted = true
      window.location.reload()
    })
    document.body.dataset.phase = 'ended'
    requestAnimationFrame(() => screen?.classList.add('is-visible'))
    const firstFocus = screen.querySelector('#ending-restart')
    firstFocus?.focus?.({ preventScroll: true })
  }

  function finish(immediate) {
    if (complete) return
    complete = true
    active = false
    completedAt = elapsed
    if (immediate) applyCamera(1)
    else {
      path.getPoint(1, TMP_POSITION)
      camera.position.copy(TMP_POSITION)
    }
    events?.emit('ending:complete', { duration: Number(DURATION.toFixed(2)) })
    showCompletionScreen()
  }

  function start() {
    if (active || complete) return false
    if (state.collected < 3 || !state.gateUnlocked) return false
    if (state.phase === 'ending') return false

    active = true
    elapsed = 0
    state.phase = 'ending'
    state.endingStarted = true
    input?.setEnabled?.(false)
    cameraRig?.setEnabled?.(false)
    hud?.hide?.()
    document.exitPointerLock?.()
    document.body.dataset.phase = 'ending'
    if (typeof world.setDoorOpen === 'function') world.setDoorOpen(1)
    if (typeof world.setBeaconIntensity === 'function') world.setBeaconIntensity(1, true)
    applyCamera(0)
    events?.emit('ending:start', {})
    return true
  }

  function skip() {
    if (!active && !complete) return false
    if (complete) return true
    active = false
    complete = true
    completedAt = elapsed
    applyCamera(1)
    events?.emit('ending:complete', { duration: Number(DURATION.toFixed(2)), skipped: true })
    showCompletionScreen()
    return true
  }

  function update(dt) {
    if (!active) return
    elapsed += Math.max(0, Number(dt) || 0)
    const progress = Math.min(1, elapsed / DURATION)
    if (progress < 1) {
      applyCamera(progress)
      return
    }
    finish(false)
  }

  function onKeyDown(event) {
    if (event.code !== 'Escape' || !active) return
    event.preventDefault()
    skip()
  }
  window.addEventListener('keydown', onKeyDown)

  return {
    start,
    update,
    skip,
    isComplete: () => complete,
    isActive: () => active,
    getProgress: () => Math.min(1, elapsed / DURATION),
    getDuration: () => DURATION,
    getPathPoints: () => pathPoints.map((point) => point.clone()),
    getCompletionScreen: () => screen,
    dispose() {
      window.removeEventListener('keydown', onKeyDown)
      if (screen && screen !== presentation) screen.remove?.()
      screen = null
    },
  }
}

export { DURATION as ENDING_DURATION }