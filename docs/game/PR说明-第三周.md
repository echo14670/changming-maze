# PR 描述

标题：`[game] 第三周玩法与 UI：结局表现层、小地图/HUD 终版、交互打磨`

## 做了什么

- 新增 `src/ui/ending-screen.js`：D1 结局表现层。字幕按 `ending.getProgress()` 推进（4 条，13 秒内），
  `Esc` 跳过，完成后切标题 + 5 人名单 + 本轮数据 + 重新开始，视觉沿用 E 的色板与字体规范。
- `src/game/ending.js` 新增可选 `screen`：传了就交给 `presentation.show()`，没传仍走内置兜底屏；
  `dispose()` 不删自定义屏，避免重开后结局空白。
- `src/main.js` 创建并接线 `endingScreen`（`attach(ending)` 解开循环引用、ending 分支 `update(dt)`）、
  `createHud` 传入 `renderer`、暴露 `window.__changming.endingScreen`。
- `src/ui/minimap.js`（D2）：标题栏实时 `石阵舆图 · <区域名>`、入口空心菱形、集齐后大门圆环呼吸、底部图例，
  仍为 Canvas 2D + 8fps 节流，零额外 draw call。
- `src/ui/hud.css` / `index.html`（D2）：音量面板从右上挪到右下避免压住交互提示、音量控件改挂 `.hud-audio`
  去掉内联样式、≥1600px 加大字号与小地图 208px、≤720px 隐藏 `R`/`L` 提示、≤430px 小地图 96px。
- `src/ui/hud.js`（D3）：`popEmber()` 拾取余烬动画 + 计数 bump、`L` 键 high→medium→low 循环切画质并
  发 `quality:change`、`dispose()` 移除监听。
- `src/game/interaction.js`（D3）：focus 提示按已收集数分四档，开局即写明「小地图会记下走过的路，按 R 可回检查点」。
- `src/ui/title-screen.js`（D3）：目标行、两条提示（小地图 / `Esc` 跳过结局）、按键表补 `L` 切画质。
- `src/game/respawn.js`：卡死判定改用 `performance.now()` 墙钟计时，不再依赖被钳到 0.05s 的渲染 `dt`。
- `tools/check-game-ui.cjs`：新增 `L` 切画质、1920/1440/700/390 四档布局、D1 结局流程（字幕 → `Esc` →
  完成屏 → 重开）检查与 3 张新截图；`waitForFunction` 改 200ms 固定轮询，`R` 步骤允许重按，适配 0.5fps 软渲染。
- 新增 `docs/game/张洋-演示脚本.md`（D4，2 分钟试玩 + 5 分钟答辩时间轴/演讲稿/兜底/复现清单）与
  `docs/game/张洋-第三周交付.md`；同步 `docs/接口文档.md`。

## 为什么

第三周方案里张洋的 D1–D4 在 `main` 上都是缺口：A1 的镜头有了，但结局只有一行兜底文字；
小地图没有区域名与图例，超宽屏/极窄屏下 HUD 会挤在一起；开局没有引导，玩家不知道下一步做什么；
答辩没有可复现的时间轴。本 PR 只补这些缺口。

顺带修掉一个真 bug：`renderer.tick` 把 `dt` 钳在 0.05s，软件渲染 0.5fps 时 `respawn` 的 0.45s 卡死判定
会被拖到约 18s，表现就是「卡住了不重生」。改成墙钟计时后与帧率解耦。

## 接口变化

```text
createEnding({ ..., screen?: EndingScreen })      EndingScreen 可选，缺省走兜底屏
EndingScreen: attach(ending) / begin() / show() / update(dt) / reset() / dispose()
quality:change  { quality: 'high' | 'medium' | 'low' }                        HUD → Audio / 观察者
```

无破坏性变更：`createEnding` 原调用方式不变，`createHud` 只是多了一个可选 `renderer` 入参，
`world` / `render` / `audio` 一行未改，`window.changming` 诊断 API 只增不改。

## 怎么测

```bash
npm run build
npm run test:config
npm run test:maze
npm run test:ending
npm test
npm run test:game
```

当前自动结果：

- `build` 通过，`dist/bundle.js` 2.0mb；
- `test:config` 5 pass，`test:maze` 4 pass；
- `test:ending` 14 pass：五点镜头路径、13 秒、`Esc` 跳过、完成屏（`h1=长明` / 5 名单 / 重新开始 / `body[data-phase=ended]`）、重开回 title、0 error；
- `npm test`（Edge）通过，console error 0（本机无 Chrome，Chrome 用例 skipped）；
- `test:game` 20 项全绿：标题期输入锁定 `moved=0`、`L` 切画质 `medium,low,high`、
  迷雾揭示 `0 → 9 → 15 → 21 → 30`、`R` 回检查点落点误差 < 0.01m、卡墙自动重生落点可行走、
  1920/1440/700/390 四档 `overflow=[]` 且提示/目标/区域/音量/引导零重叠、
  D1 字幕 `progress=0.1` 出 1/4 条、完成屏 `火种 3 / 3 · 用时 01:56 · 画质 高`、结局后可重开。

## 截图

- [标题 / 开始界面](screenshots/01-title-screen.png)
- [HUD + 小地图（区域名、图例）](screenshots/02-hud-minimap.png)
- [火种 focus 与余烬拾取](screenshots/03-seed-focus.png)
- [R 回检查点提示](screenshots/04-respawn-toast.png)
- [集齐后大门呼吸圆环](screenshots/05-gate-ready.png)
- [700px / 390px 窄屏](screenshots/06-narrow-700.png)
- [1920px 超宽屏](screenshots/10-wide-1920.png)
- [D1 结局字幕](screenshots/11-ending-subtitle.png)
- [D1 完成屏（名单 + 本轮数据）](screenshots/12-ending-credits.png)

## 检查

- [x] 没有提交 `node_modules/`、`dist/`、`tests/shots/`
- [x] 未新增外部资产，`assets/LICENSES.md` 无需改动
- [x] 接口变更已同步 `docs/接口文档.md`
- [x] 只改了 `src/game/`、`src/ui/`、`src/main.js`（接入）、`tools/`（本人脚本）与 `docs/game/` 下本人文档
- [x] `index.html` 只动了音量控件类名与底部按键提示，未改他人结构

## 已知边界

结局字幕时间点与 A1 的镜头总时长绑定（改时长需同步 `SUBTITLES`）；重开走 `location.reload()`，
不做多结局与存档；`L` 切画质只改 `state.quality` 与渲染开关，不改 HUD 布局。