# 长明：雾海迷宫

> 计算机图形学综合实验四 · 第一人称 3D 迷宫 · WebGL2 / three.js

风暴夜，灯塔熄灭，三枚火种散落在环塔石阵。玩家提灯进入迷宫，找回火种，回到中央灯塔大门，把火种送入主灯；光束穿透雾海后，镜头自动脱离第一人称、拉远展示灯塔、石阵、海岛与大海。

## 项目状态

当前 `main` 已接入可运行的 B 场景与火种拾取闭环：

- three.js + esbuild IIFE，`npm run build` 产出 `dist/bundle.js`；
- WebGL2 渲染循环、resize/DPR、性能统计；
- 输入抽象（Pointer Lock + 拖动回退）、调试相机；
- 15×15 DFS 石阵、四区域、灯塔、礁岛、外海与墙体碰撞；
- 三枚带发光核心、光晕、旋转环和火星的火种；
- 玩家随身灯笼：跟随相机、投射动态阴影，可通过 `setFeature('lantern', …)` 开关；
- 黄勇杰渲染管线已接入主场景：三光源 / 阴影 / 体积光 / Gerstner 水面 /
  雨与涟漪 / Bloom / PBR↔Blinn，七项特性均可开关；
- AudioManager 已接入火种拾取 / 大门开启事件（首次点击解锁 AudioContext）；
- 宽松距离/视线判定、自动高亮、`E` 提示、拾取动画和 `0/3 → 3/3` HUD；
- 集齐火种后灯塔大门提示与开门/主灯接口；
- 标题/开始界面（开始按钮解锁音频、`title → playing`）；
- `R` 检查点回退与落水/卡死自动重生；
- Canvas 2D 小地图 + 迷雾（走过格揭示、大门/火种/玩家标记）；
- `window.changming` 诊断接口；
- Playwright 冒烟测试，自动验证三枚火种均可拾取；
- **v1.0（第三周）**：屏幕空间体积光（低画质几何回退）、水面 SSR + 岸边泡沫 + 雨夜组合、
  四区补光与第三轮合批、结局表现层（4 条字幕 + 标题 + 名单）、`Esc` 跳过、
  程序化音频闭环（雨 / 火盆 / 脚步）、音量静音本地记忆、四套墙体法线贴图；
- 一键发布：`npm run package:release` 生成 `file://` 可运行的 v1.0.0 压缩包。

## 团队

| 成员 | 分工 |
| --- | --- |
| 林子涵 | 技术负责人 / 架构：构建链、渲染循环、相机输入、性能、集成、测试框架 |
| 王圣杰 | 迷宫 / 场景：DFS 生成、墙体与碰撞、灯塔外景、礁岛、外海、资产管线 |
| 黄勇杰 | 渲染 / 特效：PBR、三类光源、阴影、体积光、水面、雨、后期、光束 |
| 张洋 | 玩法 / UI：第一人称控制器、交互、火种与灯塔大门、结局镜头、小地图、HUD |
| 吴嘉晔 | 材质 / 音频 / 测试 / 文档：程序化纹理、UI 视觉、WebAudio、测试用例、答辩物料 |

## 目录结构

```
.
├─ docs/                 # 设计文档与调研
│  ├─ 游戏方向方案与排期.md
│  ├─ 第一周任务.md
│  ├─ 接口文档.md
│  ├─ 提交与协作说明.md
│  └─ 开源模型渲染方案.md
├─ src/
│  ├─ main.js            # 入口
│  ├─ engine/            # 渲染器、构建、输入、资源、性能
│  ├─ maze/              # DFS 生成、墙体合批、碰撞、区域
│  ├─ world/             # 灯塔外景、礁岛、露天石阵俯视、外海
│  ├─ render/            # 光照、阴影、体积光、水面、雨、后期
│  ├─ game/              # 玩家、交互、火种、灯塔大门、结局镜头
│  ├─ ui/                # HUD、菜单、小地图、设置
│  └─ audio/             # WebAudio
├─ assets/               # 纹理、模型 Base64、许可登记
├─ tests/                # Playwright 回归
├─ tools/                # 构建与资源脚本
├─ index.html
├─ CONTRIBUTING.md
└─ package.json
```

## 本地开发

```bash
npm install
npm run build     # esbuild 打包到 dist/bundle.js
npm run watch     # 开发时监听
npm run test:config  # 渲染特性/画质组合的 Node 侧契约测试（CI 也跑）
npm run test:maze    # 15×15 规格、同 seed 一致性、100 个 seed 可达性（CI 也跑）
npm run test:game    # 玩法/UI 自检（29 项：布局、迷雾、重生、音频、结局）
npm run test:ending  # 结局镜头（5 控制点/13 秒/跳过/完成屏/重开）
npm test          # Playwright 冒烟测试（先 build，Chrome + Edge）
npm run measure:world  # B 场景网格、实例批次、材质与 draw call 统计
npm run measure:perf   # 1920×1080 DPR2 真 GPU：真实路线 FPS + p99 frame time
npm run capture:main-render  # 主场景五组对比图 + Chrome/Edge 性能记录
npm run package:release      # 生成 release/changming-maze-v1.0.0.zip
```

构建后双击 `index.html` 即可运行（`file://`，不需要本地服务器）。

当前已接入：迷宫世界、第一人称移动、火种拾取与 HUD、标题界面、`R` 检查点、小地图、
渲染管线（三光源 / 阴影 / 屏幕空间体积光 / Gerstner + SSR 水面 / 雨与涟漪 / Bloom /
PBR↔Blinn 特性开关）、结局镜头与字幕 / 名单、程序化环境音与音量记忆。
调试参数：`index.html?quality=low&water=1&rain=1&bloom=0&ending=0`；
预览结局镜头：`index.html?preview=ending&quality=low`（可把 quality 换成 high/medium 逐档对比，播放中按 L 实时切档）。
第三周答辩材料见 [答辩 PPT](docs/答辩PPT-v1.0.1.pptx) 与 [v1.0.3 发布说明](docs/发布说明-v1.0.3.md)；第三周周报与提交包本期暂不提交。

## 操作

| 输入 | 功能 |
| --- | --- |
| `W A S D` | 移动 |
| 鼠标 | 点击场景后 Pointer Lock 环视；失败时按住拖动 |
| `Shift` | 快走 |
| `E` | 靠近火种后拾取；集齐后操作中央灯塔大门 |
| `R` | 回到最近检查点；落水/卡死时自动重生 |
| `L` | 循环切换画质（高 → 中 → 低） |
| `M` | 静音切换（也可点右下角音量控件） |
| `V` | 开关水面（SSR 反射 + 岸边泡沫） |
| `N` | 开关雨（雨丝 + 水面雨环，建议先按 V） |
| `B` | 开关 SSR 反射，用于对比水面倒影 |
| `J` | 开关墙面法线贴图，用于对比砖缝/石纹凹凸 |
| `K` | 开关体积光（灯笼光束/散射） |
| `Esc` | 跳过结局镜头（答辩兜底） |
| `Enter / Space` | 标题界面开始游戏（也可直接点击） |

火种拾取采用宽松判定：约 2 m 内靠近即可聚焦，2–4.5 m 内只需把火种放进较宽的视线范围。屏幕会自动显示目标距离和 `E` 提示。

## 文档

- [参与开发 / 提交规范](CONTRIBUTING.md)
- [游戏方向方案与排期](docs/游戏方向方案与排期.md)
- [第一周任务](docs/第一周任务.md)
- [第二周方案](docs/第二周方案.md)
- [第三周任务](docs/第三周任务.md)
- [王圣杰第二周交付](docs/world/王圣杰-第二周交付.md)
- [王圣杰第三周交付](docs/world/王圣杰-第三周交付.md)
- [黄勇杰第二周交付](docs/render/黄勇杰-第二周交付.md)
- [黄勇杰第三周交付](docs/render/黄勇杰-第三周交付.md)
- [张洋第二周交付](docs/game/张洋-第二周交付.md)
- [张洋第三周交付](docs/game/张洋-第三周交付.md)
- [张洋演示脚本](docs/game/张洋-演示脚本.md)
- [林子涵第三周交付（集成 / 性能 / 发布）](docs/game/林子涵-第三周交付.md)
- [吴嘉晔第三周交付（材质 / 音频 / 测试）](docs/audio/吴嘉晔-第三周交付.md)
- [四区域截图](docs/world/screenshots/)
- [第三周答辩 PPT](docs/答辩PPT-v1.0.1.pptx)
- [v0.5.0 发布说明](docs/发布说明-v0.5.0.md)
- [v1.0.0 发布说明](docs/发布说明-v1.0.0.md)
- [v1.0.1 发布说明](docs/发布说明-v1.0.1.md)
- [v1.0.2 发布说明](docs/发布说明-v1.0.2.md)
- [v1.0.3 发布说明（答辩最终版）](docs/发布说明-v1.0.3.md)
- [接口文档](docs/接口文档.md)
- [提交与协作说明](docs/提交与协作说明.md)
- [开源模型渲染方案](docs/开源模型渲染方案.md)

## 资产与许可

外部模型、贴图、HDRI 只使用 CC0 / CC BY 等允许再分发的素材；每个资产在 `assets/LICENSES.md` 登记来源、作者与许可。

## License

课程作业项目，暂未选择开源许可证；如需复用代码，请先联系作者。

