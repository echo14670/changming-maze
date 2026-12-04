const { chromium } = require('playwright-core')
const path = require('node:path')
const ROOT = path.resolve(__dirname, '..')
const BASE = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/')

async function shot(browser, query, name, pose) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(`${BASE}?seed=20261205&quality=high${query}`, { waitUntil: 'load', timeout: 30000 })
  await page.waitForFunction(() => document.body.dataset.ready === 'true', null, { timeout: 30000 })
  await page.click('canvas')
  await page.waitForFunction(() => window.changming.getState().phase === 'playing', null, { timeout: 15000 })
  await page.evaluate((pose) => {
    window.changming.teleport(pose.position)
    window.__changming.cameraRig.setLook(pose.yaw, pose.pitch)
  }, pose)
  await page.waitForTimeout(1800)
  await page.screenshot({ path: path.join(ROOT, 'dist', name) })
  const state = await page.evaluate(() => ({
    features: window.__changming.pipeline.getFeatures(),
    waterMesh: window.__changming.pipeline.water?.mesh?.visible,
    oceanVisible: window.__changming.world.ocean?.mesh?.visible,
  }))
  console.log(name, JSON.stringify(state))
  await page.close()
}

;(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
    args: ['--allow-file-access-from-files', '--use-angle=d3d11', '--enable-gpu'],
  })
  const pose = { position: [0, 1.62, 41.2], yaw: Math.PI, pitch: -0.08 }
  await shot(browser, '', 'water-off.png', pose)
  await shot(browser, '&water=1', 'water-on.png', pose)
  await shot(browser, '&water=1&rain=1', 'water-rain.png', pose)
  await browser.close()
})().catch((e) => { console.error(e); process.exit(1) })