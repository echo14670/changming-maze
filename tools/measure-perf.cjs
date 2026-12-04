// 第三周性能终测（林子涵 A3）：1920×1080、DPR 2、真实 GPU、真实游玩相机路径。
// 用法：npm run build && npm run measure:perf（可加 --browser=chrome|edge，默认全部可用浏览器）
const { chromium } = require('playwright-core')
const { buildSync } = require('esbuild')
const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.resolve(__dirname, '..')
const PAGE_URL =
  'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/') + '?seed=20261205&quality=high'
const OUTPUT_DIR = path.join(ROOT, 'docs', 'render', 'screenshots')
const RESULTS_FILE = path.join(OUTPUT_DIR, 'third-week-perf-results.json')
const RUN_SPEED = 4.0 // Shift 快走速度（m/s）
const VIEWPORT = { width: 1920, height: 1080 }
const DPR = 2

const BROWSERS = [
  {
    name: 'Chrome',
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  },
  {
    name: 'Edge',
    executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  },
]

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function runBuild() {
  buildSync({
    absWorkingDir: ROOT,
    entryPoints: ['src/main.js'],
    outfile: 'dist/bundle.js',
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['chrome120', 'edge120'],
    sourcemap: false,
    minify: false,
    legalComments: 'none',
  })
}

function parseArgs() {
  const args = process.argv.slice(2)
  const only = args.find((arg) => arg.startsWith('--browser='))?.split('=')[1]
  return { only: only ? only.toLowerCase() : null }
}

function percentile(sorted, ratio) {
  if (!sorted.length) return 0
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * ratio) - 1))
  return sorted[index]
}

function summarize(frameTimes, drawCalls) {
  const sorted = [...frameTimes].sort((a, b) => a - b)
  const total = frameTimes.reduce((sum, value) => sum + value, 0)
  const average = total / Math.max(1, frameTimes.length)
  return {
    frames: frameTimes.length,
    fps: Number((1000 / average).toFixed(1)),
    frameTimeMs: {
      average: Number(average.toFixed(2)),
      p50: Number(percentile(sorted, 0.5).toFixed(2)),
      p95: Number(percentile(sorted, 0.95).toFixed(2)),
      p99: Number(percentile(sorted, 0.99).toFixed(2)),
    },
    drawCalls: {
      average: Number((drawCalls.reduce((sum, value) => sum + value, 0) / Math.max(1, drawCalls.length)).toFixed(1)),
      max: drawCalls.length ? Math.max(...drawCalls) : 0,
      latest: drawCalls.length ? drawCalls[drawCalls.length - 1] : 0,
    },
  }
}

async function openBrowser(browserConfig) {
  const browser = await chromium.launch({
    executablePath: browserConfig.executablePath,
    headless: true,
    args: [
      '--allow-file-access-from-files',
      '--use-angle=d3d11',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
    ],
  })
  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: DPR })
  const errors = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))

  await page.goto(PAGE_URL, { waitUntil: 'load', timeout: 30000 })
  await page.waitForFunction(() => document.body.dataset.ready === 'true', null, { timeout: 30000 })
  await page.click('canvas')
  await page.waitForFunction(() => window.changming.getState().phase === 'playing', null, {
    timeout: 10000,
  })
  return { browser, page, errors }
}

/**
 * 在页面里走一条 BFS 可行走路线：入口 → 三处火种 → 中央灯塔大门。
 * 每帧以 4 m/s 前进并朝向下一个格子，帧间隔实时记录；顺带采 draw calls。
 */
async function walkRoute(page, quality) {
  const result = await page.evaluate(
    async ({ quality, runSpeed }) => {
      const api = window.changming
      const debug = window.__changming
      const world = debug.world
      const rig = debug.cameraRig
      api.setQuality(quality)
      await new Promise((resolve) => setTimeout(resolve, 1200))

      const cellWalkable = (row, col) => {
        const center = world.cellToWorld(row, col)
        return world.isWalkable(center.x, center.z, 0.34)
      }
      function bfs(from, to) {
        const key = (cell) => `${cell.row},${cell.col}`
        const queue = [from]
        const visited = new Set([key(from)])
        const parents = new Map()
        while (queue.length) {
          const current = queue.shift()
          if (current.row === to.row && current.col === to.col) {
            const path = []
            let node = current
            while (node) {
              path.push(node)
              node = parents.get(key(node))
            }
            return path.reverse()
          }
          for (const [dr, dc] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const row = current.row + dr
            const col = current.col + dc
            if (row < 0 || row > 14 || col < 0 || col > 14) continue
            const next = { row, col }
            if (visited.has(key(next)) || !cellWalkable(row, col)) continue
            visited.add(key(next))
            parents.set(key(next), current)
            queue.push(next)
          }
        }
        return null
      }

      const entrance = { row: world.entrance.cell.row, col: world.entrance.cell.col }
      const seeds = world.spawnPoints.map((spawn) => ({
        row: spawn.row,
        col: spawn.col,
      }))
      const doorCell = { row: 9, col: 7 }

      // 火种锚点可能落在基座格（不可行走），取最近可行走邻格作为路径终点。
      function nearestWalkable(target) {
        if (cellWalkable(target.row, target.col)) return target
        for (let radius = 1; radius <= 3; radius += 1) {
          for (let dr = -radius; dr <= radius; dr += 1) {
            for (let dc = -radius; dc <= radius; dc += 1) {
              if (Math.max(Math.abs(dr), Math.abs(dc)) !== radius) continue
              const row = target.row + dr
              const col = target.col + dc
              if (row < 0 || row > 14 || col < 0 || col > 14) continue
              if (cellWalkable(row, col)) return { row, col }
            }
          }
        }
        throw new Error(`火种附近没有可行走格: ${JSON.stringify(target)}`)
      }

      const stops = [entrance, ...seeds, doorCell].map(nearestWalkable)

      const routeCells = []
      for (let index = 0; index < stops.length - 1; index += 1) {
        const leg = bfs(stops[index], stops[index + 1])
        if (!leg) throw new Error(`BFS 失败: ${JSON.stringify(stops[index])} → ${JSON.stringify(stops[index + 1])}`)
        routeCells.push(...(index === 0 ? leg : leg.slice(1)))
      }
      const route = routeCells.map((cell) => world.cellToWorld(cell.row, cell.col))

      const start = world.cellToWorld(entrance.row, entrance.col)
      rig.setPosition([start.x, 1.62, start.z])
      rig.setLook(0, -0.03)

      const frameTimes = []
      const drawCalls = []
      let index = 1
      let position = { x: start.x, z: start.z }
      let previous = performance.now()
      let lastSample = previous
      let routeLength = 0

      await new Promise((resolve) => {
        function step(now) {
          const dt = Math.min(0.05, Math.max(0.001, (now - previous) / 1000))
          previous = now
          frameTimes.push(dt * 1000)

          const target = route[Math.min(index, route.length - 1)]
          const dx = target.x - position.x
          const dz = target.z - position.z
          const distance = Math.hypot(dx, dz)
          if (distance < 0.06) {
            index += 1
            if (index >= route.length) {
              resolve()
              return
            }
          } else {
            const stepLength = Math.min(distance, runSpeed * dt)
            position.x += (dx / distance) * stepLength
            position.z += (dz / distance) * stepLength
            routeLength += stepLength
            rig.setPosition([position.x, 1.62, position.z])
            rig.setLook(Math.atan2(-dx, -dz), -0.03)
          }
          if (now - lastSample >= 400) {
            lastSample = now
            drawCalls.push(api.getDiagnostics().drawCalls)
          }
          requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      })

      // 前 1 秒是切档/路径起步的预热，不计入统计。
      const warmupFrames = Math.min(60, Math.floor(frameTimes.length * 0.1))
      return {
        quality,
        routeCells: routeCells.length,
        routeMeters: Number(routeLength.toFixed(1)),
        frameTimes: frameTimes.slice(warmupFrames),
        drawCalls: drawCalls.slice(2),
        features: api.getDiagnostics().features,
        pixelRatio: api.getDiagnostics().pixelRatio,
        size: api.getDiagnostics().size,
      }
    },
    { quality, runSpeed: RUN_SPEED },
  )
  return result
}

async function startEndingPerf(page) {
  return page.evaluate(() => {
    const api = window.changming
    const state = window.__changming.state
    state.collected = 3
    state.seedIds = ['seed-1', 'seed-2', 'seed-3']
    state.gateUnlocked = true
    if (!api.triggerEnding()) throw new Error('triggerEnding 失败')

    const frameTimes = []
    const drawCalls = []
    let previous = performance.now()
    let lastSample = previous
    window.__endingPerf = new Promise((resolve) => {
      function step(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - previous) / 1000))
        previous = now
        frameTimes.push(dt * 1000)
        if (now - lastSample >= 400) {
          lastSample = now
          drawCalls.push(api.getDiagnostics().drawCalls)
        }
        if (window.__changming.ending.isComplete()) {
          resolve({
            duration: window.__changming.ending.getDuration(),
            frameTimes,
            drawCalls,
            pathPoints: window.__changming.ending.getPathPoints().map((point) => ({
              x: Number(point.x.toFixed(1)),
              y: Number(point.y.toFixed(1)),
              z: Number(point.z.toFixed(1)),
            })),
          })
          return
        }
        requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    })
    return true
  })
}

async function collectEndingPerf(page) {
  return page.evaluate(() => window.__endingPerf)
}

async function runBrowser(browserConfig) {
  const { browser, page, errors } = await openBrowser(browserConfig)
  try {
    const environment = await page.evaluate(() => {
      const context = window.__changming.renderer.renderer.getContext()
      const debugInfo = context.getExtension('WEBGL_debug_renderer_info')
      return {
        webglVersion: context.getParameter(context.VERSION),
        unmaskedRenderer: debugInfo
          ? context.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
          : 'unavailable',
        devicePixelRatio: window.devicePixelRatio,
      }
    })

    const high = await walkRoute(page, 'high')
    console.log(`[perf] ${browserConfig.name} high done`)
    const low = await walkRoute(page, 'low')
    console.log(`[perf] ${browserConfig.name} low done`)
    await page.evaluate(() => window.changming.setQuality('high'))
    await page.waitForTimeout(1000)

    // 结局镜头：先起采样，飞到 90% 时截一张终局远景，再收完整帧序列。
    await startEndingPerf(page)
    await page.waitForFunction(
      () => window.__changming.ending.getProgress() >= 0.9,
      null,
      { timeout: 30000 },
    )
    await page.screenshot({
      path: path.join(OUTPUT_DIR, `third-week-ending-${browserConfig.name.toLowerCase()}.png`),
    })
    const ending = await collectEndingPerf(page)
    await page.waitForTimeout(300)

    assert(errors.length === 0, `console errors: ${errors.join(' | ')}`)
    if (!/NVIDIA|Radeon|Intel/i.test(environment.unmaskedRenderer)) {
      throw new Error(`GPU 不可用，当前 renderer=${environment.unmaskedRenderer}`)
    }
    return {
      browser: browserConfig.name,
      viewport: `${VIEWPORT.width}x${VIEWPORT.height}`,
      deviceScaleFactor: DPR,
      mode: 'headless / ANGLE D3D11',
      environment,
      route: {
        high: {
          routeCells: high.routeCells,
          routeMeters: high.routeMeters,
          features: high.features,
          ...summarize(high.frameTimes, high.drawCalls),
        },
        low: {
          routeCells: low.routeCells,
          routeMeters: low.routeMeters,
          features: low.features,
          ...summarize(low.frameTimes, low.drawCalls),
        },
      },
      ending: {
        durationSeconds: ending.duration,
        pathPoints: ending.pathPoints,
        ...summarize(ending.frameTimes, ending.drawCalls),
      },
      consoleErrors: errors,
    }
  } finally {
    await browser.close()
  }
}

async function main() {
  runBuild()
  fs.mkdirSync(OUTPUT_DIR, { recursive: true })
  const { only } = parseArgs()
  const browsers = BROWSERS.filter(
    (browser) => (!only || browser.name.toLowerCase() === only) && fs.existsSync(browser.executablePath),
  )
  assert(browsers.length > 0, '未找到可用的 Chrome / Edge')

  const runs = []
  for (const browser of browsers) {
    console.log(`[perf] ${browser.name} 1920x1080 DPR${DPR} …`)
    runs.push(await runBrowser(browser))
  }

  const results = {
    generatedAt: new Date().toISOString(),
    seed: 20261205,
    route: '入口 → 三处火种（外庭/水院/烬厅）→ 中央灯塔大门',
    note:
      'Headless ANGLE D3D11 真实 NVIDIA GPU；帧间隔由 requestAnimationFrame 采样，headless 无垂直同步，FPS 可能高于显示器刷新率。',
    runs,
  }
  fs.writeFileSync(RESULTS_FILE, JSON.stringify(results, null, 2), 'utf8')
  console.log(JSON.stringify(results, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})