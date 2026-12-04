// 玩法 / UI 自检：小地图迷雾、R 检查点、卡墙自动重生、标题期输入锁定、窄屏布局。
// 用法：npm run build && npm run test:game
const { chromium } = require('playwright-core')
const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.resolve(__dirname, '..')
const SHOT_DIR = path.join(ROOT, 'docs', 'game', 'screenshots')
const PAGE_URL =
  'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/') + '?seed=20261205'

const CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
]

const results = {}
let previous = 0
const trail = []
function check(name, ok, detail) {
  results[name] = { ok, detail }
  if (!ok) throw new Error(`${name} 失败：${detail}`)
}

async function main() {
  fs.mkdirSync(SHOT_DIR, { recursive: true })
  const executablePath = CANDIDATES.find((candidate) => fs.existsSync(candidate))
  if (!executablePath) {
    console.error('未找到 Chrome / Edge，跳过玩法自检')
    process.exitCode = 1
    return
  }

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--allow-file-access-from-files'],
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  // 软件渲染时 rAF 可能只有 0.5fps，waitForFunction 默认按 rAF 轮询会误判超时，改成固定 200ms 轮询。
  const waitFor = (fn, arg, options = {}) => page.waitForFunction(fn, arg, { ...options, polling: 200 })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })

  try {
    await page.goto(PAGE_URL, { waitUntil: 'load', timeout: 30000 })
    await waitFor(() => document.body.dataset.ready === 'true', null, {
      timeout: 30000,
    })

    // 1. 标题期锁定输入：此时按 W 不应移动
    const titlePos = await page.evaluate(() => window.changming.getState())
    await page.keyboard.down('w')
    await page.waitForTimeout(900)
    await page.keyboard.up('w')
    const titlePos2 = await page.evaluate(() => window.changming.getState())
    const movedAtTitle = Math.abs(titlePos2.camera.position.z - titlePos.camera.position.z)
    check('标题期输入锁定', titlePos2.phase === 'title' && movedAtTitle < 0.01, `moved=${movedAtTitle}`)

    // 2. 开始游戏
    await page.click('canvas')
    await waitFor(() => window.changming.getState().phase === 'playing', null, {
      timeout: 5000,
    })
    const afterStart = await page.evaluate(() => window.changming.getState().phase)
    check('title → playing', afterStart === 'playing', afterStart)

    // 2b. L 切画质（答辩现场用）：高 → 中 → 低 → 高，切完要回到高画质截图
    const qualityPath = []
    for (let index = 0; index < 3; index += 1) {
      await page.keyboard.press('l')
      await page.waitForTimeout(150)
      qualityPath.push(await page.evaluate(() => window.changming.getState().quality))
    }
    check(
      'L 循环切画质',
      qualityPath.join(',') === 'medium,low,high',
      qualityPath.join(','),
    )

    // 3. 小地图迷雾：逐格传送，揭示格数必须严格增长
    const cells = [
      [12, 7],
      [10, 7],
      [8, 7],
      [12, 3],
    ]
    previous = await page.evaluate(() => window.__changming.minimap.getVisitedCount())
    trail.push(previous)
    for (const [row, col] of cells) {
      const center = await page.evaluate(
        ({ row: r, col: c }) => window.__changming.world.cellToWorld(r, c),
        { row, col },
      )
      await page.evaluate(
        (p) => window.changming.teleport([p.x, 1.62, p.z]),
        center,
      )
      await page.waitForTimeout(400)
      const current = await page.evaluate(() => window.__changming.minimap.getVisitedCount())
      check(`迷雾揭示 ${row},${col}`, current > previous, `${previous} → ${current}`)
      previous = current
      trail.push(current)
    }

    // 4. R 手动回检查点
    // 软件渲染下单帧可能长达 2s，按键要排队等一帧才被处理，这里允许重按几次。
    const respawnBefore = await page.evaluate(() => window.__changming.respawn.getRespawnCount())
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await page.keyboard.press('r')
      const changed = await page
        .waitForFunction(
          (before) => window.__changming.respawn.getRespawnCount() > before,
          respawnBefore,
          { timeout: 8000, polling: 200 },
        )
        .then(() => true)
        .catch(() => false)
      if (changed) break
      if (attempt === 2) throw new Error('R 回检查点失败：重按 3 次仍未触发重生')
    }
    const respawnAfter = await page.evaluate(() => ({
      count: window.__changming.respawn.getRespawnCount(),
      safe: window.__changming.respawn.getSafePosition(),
      pos: window.changming.getState().camera.position,
    }))
    const backToSafe =
      Math.abs(respawnAfter.pos.x - respawnAfter.safe.x) < 0.01 &&
      Math.abs(respawnAfter.pos.z - respawnAfter.safe.z) < 0.01
    check('R 回检查点', backToSafe, JSON.stringify(respawnAfter))

    // 5. 站进墙体 → 自动重生，且重生点必须可行走
    const blocked = await page.evaluate(() => {
      const w = window.__changming.world
      for (let row = 0; row < 15; row += 1) {
        for (let col = 0; col < 15; col += 1) {
          const center = w.cellToWorld(row, col)
          if (!w.isWalkable(center.x, center.z, 0.34)) {
            return { x: center.x, z: center.z, row, col }
          }
        }
      }
      return null
    })
    check('找到不可行走坐标', Boolean(blocked), JSON.stringify(blocked))
    const autoBefore = await page.evaluate(() => window.__changming.respawn.getRespawnCount())
    await page.evaluate((p) => window.changming.teleport([p.x, 1.62, p.z]), blocked)
    await waitFor(
      (before) => window.__changming.respawn.getRespawnCount() > before,
      autoBefore,
      { timeout: 10000 },
    )
    const autoAfter = await page.evaluate(() => {
      const position = window.changming.getState().camera.position
      return {
        count: window.__changming.respawn.getRespawnCount(),
        walkable: window.__changming.world.isWalkable(position.x, position.z, 0.34),
        reason: window.__changming.respawn.getRespawnCount(),
      }
    })
    check('卡墙自动重生到可行走点', autoAfter.walkable === true, JSON.stringify(autoAfter))

    // 6. 多宽度布局：1920 / 1440 / 700 / 390 都不溢出、不互相遮挡
    for (const width of [1920, 1440, 700, 390]) {
      await page.setViewportSize({ width, height: width >= 1000 ? 1080 : 844 })
      await page.waitForTimeout(500)
      const layout = await page.evaluate(() => {
        const box = (selector) => {
          const element = document.querySelector(selector)
          if (!element) return null
          const rect = element.getBoundingClientRect()
          return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height }
        }
        const intersects = (a, b) =>
          Boolean(a && b) &&
          !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top)
        const map = box('#minimap')
        const prompt = box('#interaction-prompt')
        const objective = box('.hud-objective')
        const region = box('.hud-region')
        const brand = box('.hud-brand')
        const controls = box('.hud-controls')
        const audio = box('#audio-controls')
        const guide = box('#interaction-guide')
        const boxes = { map, prompt, objective, region, brand, controls, audio }
        const overflow = Object.entries(boxes)
          .filter(([, rect]) => rect)
          .filter(
            ([, rect]) =>
              rect.left < -1 ||
              rect.top < -1 ||
              rect.right > window.innerWidth + 1 ||
              rect.bottom > window.innerHeight + 1,
          )
          .map(([name, rect]) => `${name}:${Math.round(rect.right)}x${Math.round(rect.bottom)}`)
        return {
          width: window.innerWidth,
          overflow,
          overlapPrompt: intersects(map, prompt),
          overlapObjective: intersects(map, objective),
          overlapRegion: intersects(map, region) || intersects(map, brand),
          overlapAudio: intersects(map, audio) || intersects(prompt, audio),
          overlapGuide: intersects(map, guide),
          overlapTop: intersects(region, objective),
        }
      })
      check(
        `布局 ${width} 不溢出/不遮挡`,
        layout.overflow.length === 0 &&
          !layout.overlapPrompt &&
          !layout.overlapObjective &&
          !layout.overlapRegion &&
          !layout.overlapAudio &&
          !layout.overlapGuide &&
          !layout.overlapTop,
        JSON.stringify(layout),
      )
      if (width === 1920) {
        await page.screenshot({ path: path.join(SHOT_DIR, '10-wide-1920.png') })
      }
      if (width === 700 || width === 390) {
        await page.screenshot({
          path: path.join(SHOT_DIR, width === 700 ? '06-narrow-700.png' : '07-narrow-390.png'),
        })
      }
    }

    // 6.5 E 区音频 / 音量记忆（E1 法线、E2 环境声、E3 本地记忆）
    await page.setViewportSize({ width: 1440, height: 900 })

    const wallNormals = await page.evaluate(() => {
      const walls = window.__changming.world.materials.wall
      return Object.entries(walls).map(([zone, material]) => ({
        zone,
        normalMap: Boolean(material.normalMap),
        normalScale: material.normalScale?.x ?? 0,
      }))
    })
    check(
      'E1 四套墙体接入法线贴图',
      wallNormals.length === 4 &&
        wallNormals.every((wall) => wall.normalMap && wall.normalScale > 0),
      JSON.stringify(wallNormals),
    )
    check(
      'E1 删除 textureGenerator 死代码',
      !fs.existsSync(path.join(ROOT, 'src', 'materials', 'textureGenerator.js')),
      'src/materials/textureGenerator.js',
    )

    await page.evaluate(() => {
      window.__audioSteps = 0
      const current = window.changming.audio
      const proto = Object.getPrototypeOf(current)
      if (!proto.__stepPatched) {
        const original = proto.playStep
        proto.playStep = function patchedStep(...args) {
          window.__audioSteps = (window.__audioSteps || 0) + 1
          return original.apply(this, args)
        }
        proto.__stepPatched = true
      }
    })

    // E3：音量滑块写入 localStorage，静音按钮 / M 键同步并持久化
    await page.evaluate(() => {
      const slider = document.querySelector('#vol-slider')
      slider.value = '0.3'
      slider.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const volumeState = await page.evaluate(() => ({
      volume: window.changming.audio.masterVolume,
      stored: localStorage.getItem('changming:volume'),
      slider: document.querySelector('#vol-slider')?.value,
    }))
    check(
      'E3 音量写入本地记忆',
      Math.abs(volumeState.volume - 0.3) < 0.001 &&
        volumeState.stored === '0.3' &&
        volumeState.slider === '0.3',
      JSON.stringify(volumeState),
    )

    await page.keyboard.press('m')
    const mutedState = await page.evaluate(() => ({
      muted: window.changming.audio.isMuted,
      stored: localStorage.getItem('changming:muted'),
      label: document.querySelector('#mute-btn')?.textContent || '',
    }))
    check(
      'E3 M 键静音并持久化',
      mutedState.muted === true &&
        mutedState.stored === '1' &&
        mutedState.label.includes('静音'),
      JSON.stringify(mutedState),
    )
    await page.keyboard.press('m')
    const unmuted = await page.evaluate(() => window.changming.audio.isMuted)
    check('E3 再按 M 恢复声音', unmuted === false, String(unmuted))

    // E2：雨声绑定 rain 特性
    await page.evaluate(() => window.changming.setFeature('rain', true))
    await page.waitForTimeout(700)
    const rainOn = await page.evaluate(() => ({
      enabled: window.changming.audio.rainEnabled,
      gain: window.changming.audio.rainGain?.gain?.value ?? null,
      feature: window.__changming.pipeline.getFeatures?.().rain,
    }))
    check(
      'E2 雨声绑定 rain 特性',
      rainOn.enabled === true && rainOn.feature === true && rainOn.gain > 0.001,
      JSON.stringify(rainOn),
    )
    await page.evaluate(() => window.changming.setFeature('rain', false))
    await page.waitForTimeout(400)
    const rainOff = await page.evaluate(() => ({
      enabled: window.changming.audio.rainEnabled,
      gain: window.changming.audio.rainGain?.gain?.value ?? null,
    }))
    check('E2 关闭 rain 后雨声静音', rainOff.enabled === false && rainOff.gain < 0.02, JSON.stringify(rainOff))

    // E2：脚步随位移触发（直接推动相机，避开 headless 低帧率下的按键排队）
    await page.evaluate(() => {
      const position = window.__changming.cameraRig.getPosition()
      window.__stepBase = { x: position.x, z: position.z }
    })
    for (let index = 1; index <= 3; index += 1) {
      await page.evaluate((step) => {
        const base = window.__stepBase
        window.__changming.cameraRig.setPosition([base.x, 1.62, base.z - step * 0.9])
      }, index)
      await page.waitForTimeout(500)
    }
    await page.waitForFunction(() => (window.__audioSteps || 0) > 0, null, {
      timeout: 15000,
      polling: 200,
    })
    const stepCount = await page.evaluate(() => window.__audioSteps || 0)
    check('E2 脚步声随位移触发', stepCount > 0, String(stepCount))

    // E2：火盆近距声随距离变化
    const brazier = await page.evaluate(() => {
      const target = window.__changming.world.landmarks.braziers[0].group.position
      return { x: target.x, z: target.z }
    })
    await page.evaluate(
      (target) => window.changming.teleport([target.x + 1.8, 1.62, target.z]),
      brazier,
    )
    await page.waitForFunction(() => window.changming.audio.emberLevel > 0.15, null, {
      timeout: 20000,
      polling: 200,
    })
    const emberNear = await page.evaluate(() => window.changming.audio.emberLevel)
    await page.evaluate(() => window.changming.teleport([0, 1.62, 40]))
    await page.waitForFunction(() => window.changming.audio.emberLevel < 0.05, null, {
      timeout: 20000,
      polling: 200,
    })
    const emberFar = await page.evaluate(() => window.changming.audio.emberLevel)
    check('E2 火盆声随距离衰减', emberNear > 0.15 && emberFar < 0.05, `${emberNear}→${emberFar}`)

    // 7. 结局表现层（D1）：字幕按镜头进度出现、完成屏名单、可重开
    await page.evaluate(() => {
      window.changming.giveSeeds(3)
      window.__changming.state.gateUnlocked = true
      window.changming.triggerEnding()
    })
    await waitFor(() => window.__changming.ending.isActive() === true, null, {
      timeout: 10000,
    })
    await waitFor(
      () => document.querySelector('#ending-subtitles')?.classList.contains('is-visible') === true,
      null,
      { timeout: 10000 },
    )
    check(
      'D1 结局接管画面',
      (await page.evaluate(() => document.body.dataset.phase)) === 'ending',
      'phase',
    )

    const caption = await page.evaluate(() => {
      const ending = window.__changming.ending
      const screen = window.__changming.endingScreen
      // 手动步进镜头，不靠 headless 的墙钟（这里软件渲染只有个位数 FPS）
      for (let step = 0; step < 6; step += 1) ending.update(0.2)
      screen.update()
      const on = [...document.querySelectorAll('.ending-line.is-on')]
      return {
        progress: Number(ending.getProgress().toFixed(3)),
        lines: on.length,
        text: on[0]?.textContent?.trim() || '',
        total: document.querySelectorAll('.ending-line').length,
      }
    })
    check(
      'D1 字幕随时间轴出现',
      caption.lines === 1 && caption.total === 4 && caption.text.includes('三枚火种归位'),
      JSON.stringify(caption),
    )
    await page.waitForTimeout(900)
    await page.screenshot({ path: path.join(SHOT_DIR, '11-ending-subtitle.png') })

    await page.keyboard.press('Escape')
    await waitFor(
      () =>
        window.__changming.ending.isComplete() === true &&
        document.querySelector('#ending-screen')?.classList.contains('is-visible') === true,
      null,
      { timeout: 10000 },
    )
    const credits = await page.evaluate(() => {
      const screen = document.querySelector('#ending-screen')
      return {
        title: screen.querySelector('h1')?.textContent?.trim(),
        credits: screen.querySelectorAll('li').length,
        run: screen.querySelector('#ending-run')?.textContent?.trim(),
        restart: screen.querySelector('#ending-restart')?.textContent?.trim(),
        subtitlesHidden: document.querySelector('#ending-subtitles')?.classList.contains('is-hidden') === true,
        bodyPhase: document.body.dataset.phase,
      }
    })
    check(
      'D1 完成屏标题/名单/本轮数据',
      credits.title === '长明' &&
        credits.credits === 5 &&
        credits.restart === '重新开始' &&
        credits.run.includes('火种 3 / 3') &&
        credits.subtitlesHidden === true &&
        credits.bodyPhase === 'ended',
      JSON.stringify(credits),
    )
    await page.waitForTimeout(1400)
    await page.screenshot({ path: path.join(SHOT_DIR, '12-ending-credits.png') })

    check('控制台零 error', errors.length === 0, errors.join(' | '))

    // 8. 重新开始：回到标题界面
    await page.click('#ending-restart')
    await waitFor(
      () => document.body.dataset.phase === 'title' && window.changming?.getState?.().phase === 'title',
      null,
      { timeout: 30000 },
    )
    check('结局后可重开', true, 'title')

    const persisted = await page.evaluate(() => ({
      volume: window.changming?.audio?.masterVolume,
      slider: document.querySelector('#vol-slider')?.value,
      stored: localStorage.getItem('changming:volume'),
    }))
    check(
      'E3 刷新后音量保留',
      Math.abs(Number(persisted.volume) - 0.3) < 0.001 &&
        persisted.slider === '0.3' &&
        persisted.stored === '0.3',
      JSON.stringify(persisted),
    )
  } finally {
    await browser.close()
  }

  fs.writeFileSync(
    path.join(SHOT_DIR, 'game-check-results.json'),
    JSON.stringify({ trail, results }, null, 2),
    'utf8',
  )
  console.log(JSON.stringify({ trail, results }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
