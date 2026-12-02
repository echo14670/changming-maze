const { chromium } = require('playwright-core')
const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.resolve(__dirname, '..')
const OUT_DIR = path.join(ROOT, 'docs', 'world', 'screenshots')
const PAGE_URL =
  'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/') + '?seed=20261205'

const BROWSER = process.env.BROWSER_PATH ||
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'

const REGIONS = [
  { key: 'courtyard', file: '01-outer-court.png', x: 0, z: 40, yaw: 0 },
  { key: 'water', file: '02-water-court.png', x: -4, z: -12, yaw: Math.PI / 2 },
  { key: 'ember', file: '03-ember-hall.png', x: 18.5, z: -16, yaw: Math.PI / 2 },
  { key: 'atrium', file: '04-atrium.png', x: 0, z: 9.2, yaw: 0 },
]

async function main() {
  if (!fs.existsSync(BROWSER)) throw new Error('browser not found: ' + BROWSER)
  if (!fs.existsSync(path.join(ROOT, 'dist', 'bundle.js'))) {
    throw new Error('缺少 dist/bundle.js，请先运行 npm run build')
  }
  fs.mkdirSync(OUT_DIR, { recursive: true })

  const browser = await chromium.launch({
    executablePath: BROWSER,
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--allow-file-access-from-files'],
  })

  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const errors = []
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))

    await page.goto(PAGE_URL, { waitUntil: 'load', timeout: 30000 })
    await page.waitForFunction(() => document.body.dataset.ready === 'true', null, {
      timeout: 30000,
    })
    // 标题 -> playing：遮罩 pointer-events:none，点击穿透到 canvas。
    await page.mouse.click(720, 450)
    await page.waitForFunction(
      () => document.body.dataset.phase === 'playing',
      null,
      { timeout: 10000 },
    )
    // 等开始 toast 消失，得到干净 HUD。
    await page.waitForTimeout(3200)

    for (const region of REGIONS) {
      await page.evaluate((goal) => {
        window.changming.teleport([goal.x, 1.62, goal.z])
        window.__changming.cameraRig.setLook(goal.yaw, -0.05)
      }, region)

      await page.waitForTimeout(1400)
      const label = await page.evaluate(
        () => document.querySelector('#region-name')?.textContent || '',
      )
      await page.screenshot({ path: path.join(OUT_DIR, region.file) })
      console.log(
        `${region.file}  region=${label}  position=(${region.x.toFixed(1)},${region.z.toFixed(1)})`,
      )
    }

    if (errors.length) throw new Error('控制台错误：' + errors.join(' | '))
    console.log('done ->', OUT_DIR)
  } finally {
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
