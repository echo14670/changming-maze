export const RENDER_FEATURE_NAMES = Object.freeze([
  'shadow',
  'lantern',
  'volumetric',
  'water',
  'rain',
  'bloom',
  'pbr',
])

export const RENDER_QUALITY_PRESETS = Object.freeze({
  high: Object.freeze({
    label: '高',
    pixelRatioCap: 2,
    shadowMapSize: 2048,
    shadowRadius: 2.2,
    waterSegments: 160,
    waterReflectionScale: 0.42,
    bloomStrength: 0.4,
    bloomRadius: 0.56,
    bloomThreshold: 0.9,
    volumetricOpacity: 0.17,
    volumetricSteps: 10,
    volumetricResolutionScale: 0.22,
    volumetricRayIntensity: 0.016,
    fogDensity: 0.011,
    rainCount: 1800,
    rainOpacity: 0.4,
    rainPointScale: 1.8,
  }),
  medium: Object.freeze({
    label: '中',
    pixelRatioCap: 1.5,
    shadowMapSize: 1536,
    shadowRadius: 1.6,
    waterSegments: 112,
    waterReflectionScale: 0.32,
    bloomStrength: 0.3,
    bloomRadius: 0.48,
    bloomThreshold: 0.96,
    volumetricOpacity: 0.12,
    volumetricSteps: 8,
    volumetricResolutionScale: 0.18,
    volumetricRayIntensity: 0.013,
    fogDensity: 0.009,
    rainCount: 1200,
    rainOpacity: 0.32,
    rainPointScale: 1.4,
  }),
  low: Object.freeze({
    label: '低',
    pixelRatioCap: 1,
    shadowMapSize: 1024,
    shadowRadius: 1,
    waterSegments: 72,
    waterReflectionScale: 0.24,
    bloomStrength: 0.22,
    bloomRadius: 0.42,
    bloomThreshold: 1.05,
    volumetricOpacity: 0.085,
    // 低画质不再用几何光锥（第一人称下空心锥会在大仰角时投影成“光圈”），
    // 改为 4 步低分辨率屏幕空间步进，成本仍然很低。
    volumetricSteps: 4,
    volumetricResolutionScale: 0.2,
    volumetricRayIntensity: 0.012,
    fogDensity: 0.007,
    rainCount: 720,
    rainOpacity: 0.24,
    rainPointScale: 1.1,
  }),
})

/**
 * 每个画质档对应的特性组合。切档时由管线统一应用，避免“只改 pixelRatio、
 * 阴影/体积光/Bloom 仍按高画质跑”的假降级。
 * water 默认关闭：主场景外海仍由 B 的 ocean 兜底，需要对比时单独开。
 */
export const RENDER_QUALITY_FEATURES = Object.freeze({
  high: Object.freeze({
    shadow: true,
    lantern: true,
    volumetric: true,
    water: false,
    rain: false,
    bloom: true,
    pbr: true,
  }),
  medium: Object.freeze({
    shadow: true,
    lantern: true,
    // v1.0.3：中画质也保留体积光（8 步），让三档都有可演示的散射效果。
    volumetric: true,
    water: false,
    rain: false,
    bloom: true,
    pbr: true,
  }),
  low: Object.freeze({
    shadow: true,
    lantern: true,
    volumetric: true,
    water: false,
    rain: false,
    bloom: false,
    pbr: false,
  }),
})

export function resolveRenderQuality(value, fallback = 'high') {
  return RENDER_QUALITY_PRESETS[value] ? value : fallback
}

export function resolveQualityFeatures(value, fallback = 'high') {
  return RENDER_QUALITY_FEATURES[value] || RENDER_QUALITY_FEATURES[fallback]
}
