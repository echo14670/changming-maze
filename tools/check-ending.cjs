// 结局镜头自检（林子涵 A1）：自动触发、镜头路径、Esc 跳过、完成屏与重开。
// 用法：npm run build && npm run test:ending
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
function check(name, ok, detail) {
  results[name] = { ok, detail }
  if (!ok) throw new Error(`${name} 失败：${detail}`)
}

async function launch(executablePath) {
  return chromium.launch({
    executablePath,
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--allow-file-access-from-files'],
  })
}

async function openGame(page) {
  await page.goto(PAGE_URL, { waitUntil: 'load', timeout: 30000 })
  await page.waitForFunction(() => document.body.dataset.ready === 'true', null, {
    timeout: 30000,
  })
  await page.click('canvas')
  await page.waitForFunction(() => window.changming.getState().phase === 'playing', null, {
    timeout: 10000,
  })
}

async function main() {
  fs.mkdirSync(SHOT_DIR, { recursive: true })
  const executablePath = CANDIDATES.find((candidate) => fs.existsSync(candidate))
  if (!executablePath) {
    console.error('未找到 Chrome / Edge，跳过结局自检')
    process.exitCode = 1
    return
  }

  const browser = await launch(executablePath)
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })

  try {
    await openGame(page)

    // 1. 火种不足时不能开始
    await page.evaluate(() => window.changming.giveSeeds(2))
    const earlyStart = await page.evaluate(() => window.__changming.ending.start())
    check('2 枚火种不能开始结局', earlyStart === false, String(earlyStart))

    // 2. 集齐火种但未开门：不应自动播放
    await page.evaluate(() => window.changming.giveSeeds(3))
    await page.waitForTimeout(2600)
    const beforeGate = await page.evaluate(() => window.changming.getState().phase)
    check('未开门不自动播放', beforeGate === 'playing', beforeGate)

    // 3. 走到大门按 E：开门 → 自动进入 ending
    await page.evaluate(() => window.changming.teleport([0, 1.62, 6.2]))
    await page.waitForFunction(
      () => window.changming.getDiagnostics().focus?.type === 'gate',
      null,
      { timeout: 15000 },
    )
    await page.keyboard.press('e')
    await page.waitForFunction(() => window.changming.getState().phase === 'ending', null, {
      timeout: 20000,
    })
    const started = await page.evaluate(() => ({
      state: window.changming.getState(),
      diagnostics: window.changming.getDiagnostics(),
      cameraEnabled: window.__changming.cameraRig.enabled,
      hudHidden: document.querySelector('#hud')?.classList.contains('is-hidden'),
      bodyPhase: document.body.dataset.phase,
      ending: window.changming.getDiagnostics().ending,
    }))
    check(
      '开门后自动进入 ending',
      started.diagnostics.phase === 'ending' && started.ending.active === true,
      JSON.stringify(started.ending),
    )
    check('结局期相机锁定', started.cameraEnabled === false, String(started.cameraEnabled))
    check(
      '结局期 HUD 淡出',
      started.hudHidden === true && started.bodyPhase === 'ending',
      `${started.hudHidden} / ${started.bodyPhase}`,
    )

    // 4. 镜头路径：暂停主循环后按固定步长驱动，检查高度爬升与终点
    //    分两段步进，中段渲染一帧留截图（headless 真实帧率太低，不按墙钟等待）。
    const firstHalf = await page.evaluate(() => {
      const ending = window.__changming.ending
      window.__changming.renderer.stop()
      const samples = []
      for (let step = 1; step <= 33; step += 1) {
        ending.update(0.2)
        const position = window.__changming.renderer.camera.position
        samples.push({
          progress: Number(ending.getProgress().toFixed(3)),
          y: Number(position.y.toFixed(2)),
          z: Number(position.z.toFixed(2)),
        })
      }
      window.__changming.pipeline.render(1 / 60)
      return {
        samples,
        points: ending
          .getPathPoints()
          .map((point) => ({
            x: Number(point.x.toFixed(2)),
            y: Number(point.y.toFixed(2)),
            z: Number(point.z.toFixed(2)),
          })),
        duration: ending.getDuration(),
        progress: ending.getProgress(),
      }
    })
    check('镜头路径 5 个控制点', firstHalf.points.length === 5, JSON.stringify(firstHalf.points))
    check(
      '镜头总时长 12–15 秒',
      firstHalf.duration >= 12 && firstHalf.duration <= 15,
      String(firstHalf.duration),
    )
    await page.waitForTimeout(1200)
    await page.screenshot({ path: path.join(SHOT_DIR, '08-ending-ascent.png') })

    const secondHalf = await page.evaluate(() => {
      const ending = window.__changming.ending
      const samples = []
      for (let step = 34; step <= 66; step += 1) {
        ending.update(0.2)
        const position = window.__changming.renderer.camera.position
        samples.push({
          progress: Number(ending.getProgress().toFixed(3)),
          y: Number(position.y.toFixed(2)),
          z: Number(position.z.toFixed(2)),
        })
      }
      window.__changming.pipeline.render(1 / 60)
      return {
        samples,
        complete: ending.isComplete(),
        progress: ending.getProgress(),
      }
    })
    const samples = [...firstHalf.samples, ...secondHalf.samples]
    const heights = samples.map((sample) => sample.y)
    const finalSample = samples[samples.length - 1]
    const climbs = heights.every((height, index) =>
      index === 0 ? true : height >= heights[index - 1] - 0.2,
    )
    check('镜头持续爬升', climbs, JSON.stringify(heights))
    check(
      '终点在外海远景',
      finalSample.z >= 55 && finalSample.y >= 18 && secondHalf.progress === 1,
      JSON.stringify(finalSample),
    )
    check('播放完毕 isComplete', secondHalf.complete === true, JSON.stringify(secondHalf))

    await page.waitForFunction(
      () => document.querySelector('#ending-screen')?.classList.contains('is-visible') === true,
      null,
      { timeout: 5000 },
    )

    // 5. 完成屏：标题、制作名单、重开按钮
    const completion = await page.evaluate(() => {
      const screen = document.querySelector('#ending-screen')
      return {
        visible: Boolean(screen && screen.classList.contains('is-visible')),
        title: screen?.querySelector('h1')?.textContent?.trim(),
        credits: screen ? screen.querySelectorAll('li').length : 0,
        restart: screen?.querySelector('#ending-restart')?.textContent?.trim(),
        bodyPhase: document.body.dataset.phase,
      }
    })
    check(
      '结局完成屏与制作名单',
      completion.visible === true &&
        completion.title === '长明' &&
        completion.credits === 5 &&
        completion.restart === '重新开始' &&
        completion.bodyPhase === 'ended',
      JSON.stringify(completion),
    )
    await page.waitForTimeout(1500)
    await page.screenshot({ path: path.join(SHOT_DIR, '09-ending-credits.png') })

    // 6. 重新开始：点击按钮后回到标题界面
    await page.click('#ending-restart')
    await page.waitForFunction(
      () => document.body.dataset.phase === 'title' &&
        window.changming?.getState?.().phase === 'title',
      null,
      { timeout: 30000 },
    )
    check('结局后可重开', true, 'title')

    // 7. Esc 跳过
    await openGame(page)
    await page.evaluate(() => {
      window.changming.giveSeeds(3)
      const state = window.__changming.state
      state.gateUnlocked = true
      window.changming.triggerEnding()
    })
    await page.waitForFunction(
      () => window.__changming?.ending?.isActive() === true,
      null,
      { timeout: 10000 },
    )
    await page.keyboard.press('Escape')
    await page.waitForFunction(
      () => window.__changming?.ending?.isComplete() === true &&
        document.querySelector('#ending-screen')?.classList.contains('is-visible') === true,
      null,
      { timeout: 5000 },
    )
    const skipped = await page.evaluate(() => ({
      complete: window.__changming.ending.isComplete(),
      screen: Boolean(document.querySelector('#ending-screen.is-visible')),
    }))
    check('Esc 可跳过结局', skipped.complete === true && skipped.screen === true, JSON.stringify(skipped))

    check('控制台零 error', errors.length === 0, errors.join(' | '))
  } finally {
    await browser.close()
  }

  fs.writeFileSync(
    path.join(SHOT_DIR, 'ending-check-results.json'),
    JSON.stringify({ results }, null, 2),
    'utf8',
  )
  console.log(JSON.stringify({ results }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})