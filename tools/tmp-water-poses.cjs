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
  const poses = [
    {yaw: Math.PI, pitch: -0.35, name: 'south-down'},
    {yaw: Math.PI - 0.7, pitch: -0.25, name: 'southwest'},
    {yaw: Math.PI + 0.7, pitch: -0.25, name: 'southeast'},
    {yaw: Math.PI, pitch: -0.15, name: 'south-low'},
  ]
  for (const pose of poses) {
    await page.evaluate((pose) => { window.changming.teleport([0,1.62,41.2]); window.__changming.cameraRig.setLook(pose.yaw, pose.pitch) }, pose)
    await page.waitForTimeout(1600)
    await page.screenshot({ path: path.join(ROOT, 'dist', `water-pose-${pose.name}.png`) })
    console.log('shot', pose.name, await page.evaluate(() => window.changming.getState().camera.position))
  }
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
