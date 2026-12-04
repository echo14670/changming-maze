import { createEventBus } from './engine/events.js'
import { createGameState } from './engine/state.js'
import { createRenderer } from './engine/renderer.js'
import { createInput } from './engine/input.js'
import { createCameraRig } from './engine/camera-rig.js'
import { createDiagnostics } from './engine/diagnostics.js'
import { createWorld, createWorldAtmosphere } from './world/index.js'
import { createRenderPipeline } from './render/pipeline.js'
import { RENDER_FEATURE_NAMES } from './render/config.js'
import { createFireSeeds } from './game/fire-seeds.js'
import { createInteraction } from './game/interaction.js'
import { createEnding } from './game/ending.js'
import { createRespawn } from './game/respawn.js'
import { createHud } from './ui/hud.js'
import { createMinimap } from './ui/minimap.js'
import { createTitleScreen } from './ui/title-screen.js'
import { createEndingScreen } from './ui/ending-screen.js'
import { AudioManager } from './audio/AudioManager.js'

const audioManager = new AudioManager()

document.addEventListener('pointerdown', () => {
  audioManager.init()
}, { once: true })

const canvas = document.querySelector('#scene')
const placeholder = document.querySelector('.placeholder')

function fail(message, detail) {
  console.error('[changming]', message, detail || '')
  if (placeholder) {
    placeholder.innerHTML = `<h1>长明</h1><p>${message}<br>${detail || '请使用支持 WebGL2 的 Chrome / Edge'}</p>`
  }
  document.body.dataset.ready = 'error'
}

function readQualityParam(params) {
  const value = params.get('quality')
  return value === 'high' || value === 'medium' || value === 'low' ? value : 'high'
}

function readFeatureOverrides(params) {
  const overrides = {}
  RENDER_FEATURE_NAMES.forEach((name) => {
    const raw = params.get(name)
    if (raw === null) return
    overrides[name] = !['0', 'false', 'off', 'no'].includes(raw.toLowerCase())
  })
  return overrides
}

try {
  if (!canvas) throw new Error('找不到 #scene canvas')

  const params = new URLSearchParams(window.location.search)
  const seedParam = Number(params.get('seed'))
  const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : 20261205

  const events = createEventBus()
  const state = createGameState({ seed, quality: readQualityParam(params) })

  events.on('seed:collect', () => audioManager.playPickup())
  events.on('gate:unlock', () => audioManager.playDoor())

  const renderer = createRenderer(canvas, { quality: state.quality })
  const input = createInput(canvas)
  const atmosphere = createWorldAtmosphere(renderer.scene, renderer.renderer, {
    seed,
  })
  
  atmosphere.group.children
    .filter((child) => child.isLight)
    .forEach((light) => {
      atmosphere.group.remove(light)
      light.dispose?.()
    })

  const world = createWorld({
    scene: renderer.scene,
    seed,
    renderer: renderer.renderer,
    quality: state.quality,
  })
  const cameraRig = createCameraRig({
    camera: renderer.camera,
    input,
    collisionWorld: world.collision,
    getGroundHeight: world.getGroundHeight,
    initialPosition: {
      x: world.entrance.position.x,
      y: 1.62,
      z: world.entrance.position.z,
    },
  })
  cameraRig.setLook(0, -0.035)

  const pipeline = createRenderPipeline({
    scene: renderer.scene,
    camera: renderer.camera,
    renderer: renderer.renderer,
    engine: renderer,
    quality: state.quality,
    features: readFeatureOverrides(params),
    water: {
      size: { x: 320, z: 320 },
      position: { x: 0, y: -1.12, z: 0 },
      deepColor: 0x082f39,
      shallowColor: 0x327b80,
      horizonColor: 0x547a81,
    },
    onFeatureChange(name, enabled) {
      if (name === 'water' && world.ocean?.mesh) {
        world.ocean.mesh.visible = !enabled
      }
      // E2：雨声跟随 rain 特性开关，默认关闭时不占资源。
      if (name === 'rain') audioManager.setRainEnabled(enabled)
    },
  })
  audioManager.setRainEnabled(pipeline.getFeatures ? pipeline.getFeatures().rain : false)

  const playerLantern = {
    getLight: () => pipeline.lighting.lantern,
    setEnabled: (enabled) => pipeline.setFeature('lantern', enabled),
    isEnabled: () => pipeline.getFeatures().lantern,
    update() {},
  }

  const hud = createHud({ state, events, renderer, audio: audioManager })
  const fireSeeds = createFireSeeds({
    scene: renderer.scene,
    world,
  })
  pipeline.lightingModel.refresh()
  const interaction = createInteraction({
    camera: renderer.camera,
    cameraRig,
    input,
    world,
    fireSeeds,
    state,
    events,
    hud,
  })

  // 张洋玩法/UI：小地图迷雾、R 检查点/落水重生、标题开始界面。
  const minimap = createMinimap({ state, world, cameraRig, fireSeeds })
  const respawn = createRespawn({
    state,
    input,
    world,
    cameraRig,
    hud,
    events,
  })

  state.checkpoint = {
    col: world.entrance.cell.col,
    row: world.entrance.cell.row,
  }
  // 标题界面：title → playing 由开始按钮触发，不再临时强制 playing。
  const titleScreen = createTitleScreen({
    state,
    events,
    audio: audioManager,
    input,
    cameraRig,
    hud,
  })

  // 结局镜头（A1）：集齐火种并真正开门后自动播放；?ending=0 供回归/截图关闭。
  // 结局表现层（D1）先建，镜头播完把完成屏交给它（字幕 → 标题 → 名单）。
  const endingScreen = createEndingScreen({ state, events })
  const ending = createEnding({
    camera: renderer.camera,
    world,
    state,
    events,
    input,
    cameraRig,
    hud,
    screen: endingScreen,
  })
  endingScreen.attach(ending)
  const autoEnding = params.get('ending') !== '0'
  let endingTimer = 0
  const offGateOpen = events.on('gate:unlock', (payload) => {
    if (!autoEnding || !payload?.opened || state.endingStarted) return
    clearTimeout(endingTimer)
    // 让双开门、火种升空和提示音先演完，再接管相机。
    endingTimer = window.setTimeout(() => {
      ending.start()
    }, 1600)
  })

  const diagnostics = createDiagnostics({
    state,
    renderer,
    cameraRig,
    events,
    interaction,
    fireSeeds,
    world,
    pipeline,
    ending,
  })

  window.changming.audio = audioManager
  window.changming.pipeline = pipeline

  // 试玩/验收：?preview=ending&quality=low|medium|high
  // 跳过收集与开门直接播放结局镜头，方便逐档对比；不写控制台也能用。
  if (params.get('preview') === 'ending') {
    window.setTimeout(() => {
      diagnostics.previewEnding({ quality: state.quality })
    }, 80)
  }

  renderer.setRenderCallback((dt) => pipeline.render(dt))
  renderer.onQualityChange((quality) => {
    pipeline.setQuality(quality)
    pipeline.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio)
  })

  window.addEventListener('resize', () => {
    renderer.resize()
    pipeline.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio)
  })

  let elapsed = 0
  let activeRegion = ''
  let stepAccumulator = 0
  let lastFootPosition = null
  let emberSampleTimer = 0

  // E2：火盆近距声的距离采样点（含灯塔门口火盆），每 0.25s 更新一次。
  const emberSources = (world.landmarks?.braziers || [])
    .map((brazier) => brazier.group?.position)
    .filter(Boolean)
    .concat([world.lighthouseDoor?.position || null])
    .filter(Boolean)

  function updateAmbientAudio(dt) {
    const position = cameraRig.getPosition()

    // 脚步：按实际位移触发，走 / 跑不同步幅。
    if (lastFootPosition) {
      const moved = Math.hypot(position.x - lastFootPosition.x, position.z - lastFootPosition.z)
      if (moved > 0 && moved < 1.5) {
        stepAccumulator += moved
        const running = input.isDown('ShiftLeft') || input.isDown('ShiftRight')
        const stride = running ? 1.05 : 0.72
        if (stepAccumulator >= stride) {
          stepAccumulator = 0
          audioManager.playStep()
        }
      } else if (moved >= 1.5) {
        stepAccumulator = 0
      }
    }
    lastFootPosition = { x: position.x, z: position.z }

    // 火盆：取最近一盏的距离，平滑控制近距火声。
    emberSampleTimer += dt
    if (emberSampleTimer >= 0.15) {
      emberSampleTimer = 0
      let nearest = Infinity
      for (const source of emberSources) {
        const dx = position.x - source.x
        const dz = position.z - source.z
        nearest = Math.min(nearest, Math.hypot(dx, dz))
      }
      audioManager.setEmberProximity(nearest)
    }
  }

  renderer.start((dt) => {
    elapsed += dt
    if (state.phase === 'playing') {
      cameraRig.update(dt)
      interaction.update(dt)
      respawn.update(dt)
      updateAmbientAudio(dt)

      const position = cameraRig.getPosition()
      const regionName = world.getRegionAt(position.x, position.z).name
      if (regionName !== activeRegion) {
        activeRegion = regionName
        hud.setRegion(regionName)
      }
    } else if (state.phase === 'ending') {
      audioManager.setEmberProximity(Infinity)
      ending.update(dt)
      endingScreen.update(dt)
    }
    playerLantern.update(dt)
    fireSeeds.update(dt, elapsed)
    world.update(elapsed, dt)
    pipeline.update(dt)
    minimap.update(dt)
  })

  window.__changming = {
    renderer,
    input,
    cameraRig,
    playerLantern,
    world,
    atmosphere,
    pipeline,
    fireSeeds,
    interaction,
    respawn,
    minimap,
    titleScreen,
    ending,
    endingScreen,
    hud,
    events,
    state,
    diagnostics,
  }
} catch (error) {
  fail('引擎启动失败', error instanceof Error ? error.message : String(error))
}