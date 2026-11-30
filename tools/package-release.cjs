// v1.0.0 发布打包（林子涵 A4）：构建 → 暂存 → zip，解压后双击 index.html 可离线运行。
// 用法：node tools/package-release.cjs [--version=v1.0.0] [--skip-build]
const { buildSync } = require('esbuild')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.resolve(__dirname, '..')
const args = process.argv.slice(2)
const version = args.find((arg) => arg.startsWith('--version='))?.split('=')[1] || 'v1.0.0'
const skipBuild = args.includes('--skip-build')

const NAME = `changming-maze-${version}`
const RELEASE_ROOT = path.join(ROOT, 'release')
const STAGE_DIR = path.join(RELEASE_ROOT, NAME)
const ZIP_PATH = path.join(RELEASE_ROOT, `${NAME}.zip`)

const INCLUDE = [
  'index.html',
  'render-lab.html',
  'README.md',
  'CONTRIBUTING.md',
  'package.json',
  'package-lock.json',
  'src',
  'tests',
  'tools',
  'assets',
  'docs',
]

const DIST_FILES = ['dist/bundle.js', 'dist/render-lab.js']

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function build() {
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
  buildSync({
    absWorkingDir: ROOT,
    entryPoints: ['src/render/lab/main.js'],
    outfile: 'dist/render-lab.js',
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['chrome120', 'edge120'],
    sourcemap: false,
    minify: false,
    legalComments: 'none',
  })
}

function copy(source, target) {
  fs.cpSync(path.join(ROOT, source), path.join(STAGE_DIR, target || source), {
    recursive: true,
    filter: (item) => !item.includes(`${path.sep}node_modules${path.sep}`) && !item.endsWith('.log'),
  })
}

function main() {
  if (!skipBuild) build()
  for (const file of DIST_FILES) assert(fs.existsSync(path.join(ROOT, file)), `缺少构建产物 ${file}`)
  assert(
    fs.existsSync(path.join(ROOT, 'dist', 'bundle.js')),
    '缺少 dist/bundle.js，请先 npm run build',
  )

  fs.rmSync(STAGE_DIR, { recursive: true, force: true })
  fs.mkdirSync(STAGE_DIR, { recursive: true })

  for (const entry of INCLUDE) {
    const source = path.join(ROOT, entry)
    if (!fs.existsSync(source)) {
      console.warn(`[package] 跳过不存在的 ${entry}`)
      continue
    }
    copy(entry)
  }
  fs.mkdirSync(path.join(STAGE_DIR, 'dist'), { recursive: true })
  for (const file of DIST_FILES) copy(file)

  const readme = path.join(STAGE_DIR, 'README.md')
  if (fs.existsSync(readme)) {
    const text = fs.readFileSync(readme, 'utf8')
    if (!text.includes('本压缩包')) {
      fs.appendFileSync(
        readme,
        `\n\n## 离线运行（${version} 提交包）\n\n` +
          '本压缩包已含 `dist/bundle.js`，解压后直接双击 `index.html` 即可离线运行（file://）。\n' +
          '若浏览器拦截本地 WebGL，请用任意静态服务器托管解压目录，例如 `npx serve .`。\n',
      )
    }
  }

  fs.rmSync(ZIP_PATH, { force: true })
  const command = `Compress-Archive -Path '${STAGE_DIR}\\*' -DestinationPath '${ZIP_PATH}' -CompressionLevel Optimal -Force`
  const result = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', command], {
    cwd: ROOT,
    encoding: 'utf8',
  })
  assert(result.status === 0, `Compress-Archive 失败: ${result.stderr || result.stdout}`)
  const size = fs.statSync(ZIP_PATH).size
  console.log(`[package] ${path.relative(ROOT, ZIP_PATH)} (${(size / 1024 / 1024).toFixed(2)} MiB)`)
  console.log(`[package] 暂存目录：${path.relative(ROOT, STAGE_DIR)}`)
}

main()