const { chromium } = require('playwright-core')
const path = require('node:path')
const ROOT = 'C:/Users/lin20/Documents/ChatGPT/计算机图形学实践作业/changming-maze'
const URL = 'file:///' + ROOT + '/index.html?seed=20261205&quality=high&water=1&rain=1'
;(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--allow-file-access-from-files','--use-angle=d3d11','--enable-gpu'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(URL, { waitUntil: 'load', timeout: 30000 })
  await page.waitForFunction(() => document.body.dataset.ready === 'true', null, { timeout: 30000 })
  await page.click('canvas')
  await page.waitForFunction(() => window.changming.getState().phase === 'playing', null, { timeout: 15000 })
  for (const pose of [{p:[0,1.62,58],yaw:0,pitch:-0.12,name:'sea-view'}, {p:[0,1.62,47],yaw:0.5,pitch:-0.2,name:'shore-view'}]) {
    await page.evaluate((pose) => { window.changming.teleport(pose.p); window.__changming.cameraRig.setLook(pose.yaw, pose.pitch) }, pose)
    await page.waitForTimeout(1800)
    await page.screenshot({ path: path.join(ROOT, 'dist', `water-${pose.name}.png`) })
    console.log('shot', pose.name)
  }
  const before = await page.evaluate(() => window.__changming.pipeline.getFeatures())
  await page.keyboard.press('v'); await page.waitForTimeout(300)
  const afterV = await page.evaluate(() => window.__changming.pipeline.getFeatures())
  await page.keyboard.press('n'); await page.waitForTimeout(300)
  const afterN = await page.evaluate(() => window.__changming.pipeline.getFeatures())
  console.log(JSON.stringify({ before, afterV, afterN }))
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
