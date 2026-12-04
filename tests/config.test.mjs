import test from 'node:test'
import assert from 'node:assert/strict'

import {
  RENDER_FEATURE_NAMES,
  RENDER_QUALITY_FEATURES,
  RENDER_QUALITY_PRESETS,
  resolveQualityFeatures,
  resolveRenderQuality,
} from '../src/render/config.js'

test('render feature names are the seven contract features', () => {
  assert.deepEqual([...RENDER_FEATURE_NAMES], [
    'shadow',
    'lantern',
    'volumetric',
    'water',
    'rain',
    'bloom',
    'pbr',
  ])
})

test('every quality preset has params and a complete feature combo', () => {
  for (const quality of ['high', 'medium', 'low']) {
    assert.ok(RENDER_QUALITY_PRESETS[quality], `missing preset ${quality}`)
    assert.ok(RENDER_QUALITY_FEATURES[quality], `missing features ${quality}`)
    for (const name of RENDER_FEATURE_NAMES) {
      assert.equal(
        typeof RENDER_QUALITY_FEATURES[quality][name],
        'boolean',
        `${quality}.${name} must be boolean`,
      )
    }
    assert.ok(
      RENDER_QUALITY_PRESETS[quality].pixelRatioCap >= 1,
      `${quality} pixelRatioCap must be >= 1`,
    )
  }
})

test('low quality uses a cheap raymarch and disables expensive post', () => {
  const low = RENDER_QUALITY_FEATURES.low
  assert.equal(low.volumetric, true)
  // v1.0.1：低画质也走低分辨率屏幕空间步进；几何光锥仅保留为强制回退，
  // 因为第一人称空心锥在大仰角会投影成明显光圈。
  assert.ok(RENDER_QUALITY_PRESETS.low.volumetricSteps > 0)
  assert.ok(RENDER_QUALITY_PRESETS.low.volumetricSteps < RENDER_QUALITY_PRESETS.high.volumetricSteps)
  assert.equal(low.bloom, false)
  assert.equal(low.pbr, false)
  assert.equal(low.rain, false)
  // 灯笼和阴影保留，低画质仍然要能看清路。
  assert.equal(low.lantern, true)
  assert.equal(low.shadow, true)
})

test('quality tiers form a real ladder, not just pixelRatio changes', () => {
  assert.equal(RENDER_QUALITY_FEATURES.high.volumetric, true)
  // v1.0.3：中画质也保留体积光，低画质步数更少。
  assert.equal(RENDER_QUALITY_FEATURES.medium.volumetric, true)
  assert.ok(
    RENDER_QUALITY_PRESETS.medium.volumetricSteps < RENDER_QUALITY_PRESETS.high.volumetricSteps,
  )
  assert.equal(RENDER_QUALITY_FEATURES.medium.bloom, true)
  assert.equal(RENDER_QUALITY_FEATURES.low.bloom, false)
})

test('quality helpers fall back to high for unknown values', () => {
  assert.equal(resolveRenderQuality('ultra'), 'high')
  assert.equal(resolveQualityFeatures('ultra'), RENDER_QUALITY_FEATURES.high)
  assert.equal(resolveRenderQuality('low'), 'low')
})
