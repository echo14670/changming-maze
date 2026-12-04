# PR 描述

标题：`[render] 第三周答辩级体积光、水面反射与 1080p 性能收口`

## 做了什么

- 将灯笼体积光从几何光锥升级为低分辨率屏幕空间光线步进。
- 使用场景深度裁剪体积射线，高画质真实被墙体遮挡，低画质自动回退几何光锥。
- 为 Gerstner 水面加入半分辨率不透明场景捕获和屏幕空间反射。
- 为水面加入基于水深、UV 边缘和岸线距离的泡沫遮罩。
- 调优雨夜组合：降低雨环和地面涟漪亮度，水面开启时关闭悬浮地面涟漪。
- 将 `capture-main-render` 升级为 1920×1080 / DPR 2 / 5 秒 p99 采样。
- 新增雨夜外海全景对比图。
- 在诊断接口中暴露 `volumetricMode` 和 `waterReflectionMode`。

## 关键结果

- 高画质体积光：`screen-space-raymarch`；
- 低画质体积光：`geometric-fallback`；
- 水面：`screen-space-raymarch` + 深度岸边泡沫；
- Chrome 1920×1080 / DPR 2 高画质：55.4 FPS，p99 36.9 ms；
- Edge 1920×1080 / DPR 2 高画质：54.1 FPS，p99 39.3 ms；
- 同机位几何基线保持率：Chrome 98.1%，Edge 98.0%；
- 低画质 1920×1080：约 300 FPS，p99 3.5 ms；
- 高画质未达 60 FPS 的瓶颈是整个场景；交付文档给出 DPR 1.5、关闭 Bloom、切低画质三档建议；
- 主场景五组对比均产生明显像素差异；
- Chrome / Edge 控制台 error 0，`gl.getError() = 0`。

## 怎么测

```bash
npm run build
npm run test:config
npm run test:maze
npm test
npm run test:game
npm run test:ending
npm run capture:render-lab
npm run capture:main-render
```

`capture:render-lab` 会断言：

- 高画质 `volumetricMode === "screen-space-raymarch"`；
- 低画质 `volumetricMode === "geometric-fallback"`；
- `waterReflectionMode === "screen-space-raymarch"`；
- 四组验收台特性对比均超过差异阈值。

`capture:main-render` 会重新生成五张主场景对比图、
[main-render-results.json](screenshots/main-render-results.json)，并写入 p50 / p95 / p99。

## 截图

- [主场景屏幕空间体积光](screenshots/main-02-volumetric-fog-comparison.png)
- [主场景水面反射与岸边泡沫](screenshots/main-03-water-comparison.png)
- [雨夜全景](screenshots/main-05-rain-comparison.png)
- [主场景阴影](screenshots/main-01-shadow-comparison.png)
- [主场景后期](screenshots/main-04-post-processing-comparison.png)

## 变更边界

- 不修改玩法、HUD、结局或迷宫逻辑；
- 不新增后处理依赖；
- `water` / `rain` 默认仍关闭；
- 低画质保留几何光锥回退，不启用屏幕空间步进；
- `render-lab.html` 与主场景共用同一渲染管线，保持可用。
