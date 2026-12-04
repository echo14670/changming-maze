import * as THREE from 'three'
import { RENDER_QUALITY_PRESETS, resolveRenderQuality } from './config.js'

const WATER_VERTEX_SHADER = `
  uniform float uTime;
  uniform float uWaveScale;
  varying vec3 vWorldPosition;
  varying vec3 vWorldNormal;
  varying vec2 vWaterUv;
  varying vec2 vSurfaceUv;

  void gerstner(vec2 origin, vec2 direction, float steepness, float wavelength,
                float speed, inout vec3 displacement, inout vec3 tangent,
                inout vec3 binormal) {
    float k = 6.2831853 / wavelength;
    float c = sqrt(9.81 / k);
    float phase = k * (dot(direction, origin) - c * speed * uTime);
    float amplitude = steepness / k;
    float s = sin(phase);
    float co = cos(phase);

    displacement.x += direction.x * amplitude * co;
    displacement.z += direction.y * amplitude * co;
    displacement.y += amplitude * s;

    tangent.x += -steepness * direction.x * direction.x * s;
    tangent.y += direction.x * steepness * co;
    tangent.z += -steepness * direction.x * direction.y * s;

    binormal.x += -steepness * direction.x * direction.y * s;
    binormal.y += direction.y * steepness * co;
    binormal.z += -steepness * direction.y * direction.y * s;
  }

  void main() {
    vec3 displaced = position;
    vec3 tangent = vec3(1.0, 0.0, 0.0);
    vec3 binormal = vec3(0.0, 0.0, 1.0);
    vec2 origin = position.xz;

    vec3 waveDisplacement = vec3(0.0);
    gerstner(origin, normalize(vec2(1.0, 0.3)), 0.48 * uWaveScale, 10.4, 0.94,
             waveDisplacement, tangent, binormal);
    gerstner(origin, normalize(vec2(-0.36, 1.0)), 0.33 * uWaveScale, 6.8, 1.1,
             waveDisplacement, tangent, binormal);
    gerstner(origin, normalize(vec2(0.74, -0.67)), 0.2 * uWaveScale, 4.1, 1.28,
             waveDisplacement, tangent, binormal);
    gerstner(origin, normalize(vec2(-0.18, -1.0)), 0.12 * uWaveScale, 2.7, 1.46,
             waveDisplacement, tangent, binormal);

    displaced += waveDisplacement;
    vec3 localNormal = normalize(cross(binormal, tangent));
    vec4 world = modelMatrix * vec4(displaced, 1.0);
    vWorldPosition = world.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * localNormal);
    vSurfaceUv = uv;
    vec4 clip = projectionMatrix * viewMatrix * world;
    // 屏幕空间采样必须用投影后的 NDC UV；直接用平面 uv 会采错深度/颜色，
    // 导致泡沫全屏、SSR 采不到正确像素。
    vWaterUv = clip.xy / max(clip.w, 0.0001) * 0.5 + 0.5;
    gl_Position = clip;
  }
`

const WATER_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uMoonColor;
  uniform vec3 uMoonDirection;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform sampler2D tSceneColor;
  uniform sampler2D tSceneDepth;
  uniform mat4 uProjection;
  uniform mat4 uView;
  uniform mat4 uInverseView;
  uniform mat4 uInverseProjection;
  uniform vec2 uScreenSize;
  uniform float uReflectionEnabled;
  uniform float uRainAmount;
  uniform float uShoreRadius;
  uniform float uShoreWidth;
  varying vec3 vWorldPosition;
  varying vec3 vWorldNormal;
  varying vec2 vWaterUv;
  varying vec2 vSurfaceUv;

  float ripple(vec2 p) {
    return sin(p.x * 2.2 + uTime * 1.3) * 0.5 +
           sin(p.y * 3.1 - uTime * 1.1) * 0.28 +
           sin((p.x + p.y) * 4.7 + uTime * 1.9) * 0.16;
  }

  vec3 reconstructWorld(float depth) {
    vec2 ndc = vWaterUv * 2.0 - 1.0;
    vec4 view = uInverseProjection * vec4(ndc, depth * 2.0 - 1.0, 1.0);
    view.xyz /= max(view.w, 0.0001);
    vec4 world = uInverseView * vec4(view.xyz, 1.0);
    return world.xyz;
  }

  float rainRings(vec2 p) {
    vec2 cell = floor(p * 1.35);
    vec2 local = fract(p * 1.35) - 0.5;
    float seed = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
    float phase = fract(uTime * (0.42 + seed * 0.18) + seed);
    float radius = phase * 0.46;
    float ring = 1.0 - smoothstep(0.025, 0.075, abs(length(local) - radius));
    return ring * (1.0 - phase);
  }

  float screenSpaceReflection(vec3 position, vec3 normal, vec3 viewDirection,
                              out vec3 reflectionColor) {
    vec3 rayDirection = reflect(-viewDirection, normal);
    vec3 rayOrigin = position + normal * 0.035;
    float hit = 0.0;
    reflectionColor = vec3(0.0);

    for (int index = 0; index < 20; index += 1) {
      float distanceAlongRay = 0.35 + float(index) * 0.85;
      vec3 samplePosition = rayOrigin + rayDirection * distanceAlongRay;
      vec4 clip = uProjection * uView * vec4(samplePosition, 1.0);
      if (clip.w <= 0.0) break;
      vec2 sampleUv = clip.xy / clip.w * 0.5 + 0.5;
      if (sampleUv.x <= 0.001 || sampleUv.x >= 0.999 ||
          sampleUv.y <= 0.001 || sampleUv.y >= 0.999) {
        break;
      }
      float sampleDepth = clip.z / clip.w * 0.5 + 0.5;
      float sceneDepth = texture2D(tSceneDepth, sampleUv).x;
      float depthDelta = sampleDepth - sceneDepth;
      if (sceneDepth < 0.999 && depthDelta >= -0.002 && depthDelta <= 0.045) {
        vec2 distortion = normal.xz * 0.0035;
        reflectionColor = texture2D(
          tSceneColor,
          clamp(sampleUv + distortion, 0.002, 0.998)
        ).rgb;
        hit = 1.0;
        break;
      }
    }
    return hit;
  }

  void main() {
    vec2 p = vWorldPosition.xz;
    float e = 0.12;
    float h = ripple(p);
    float hx = ripple(p + vec2(e, 0.0));
    float hz = ripple(p + vec2(0.0, e));
    vec3 detailNormal = normalize(vec3((h - hx) * 0.08, 1.0, (h - hz) * 0.08));
    vec3 normal = normalize(normalize(vWorldNormal) + detailNormal * 0.18);
    vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
    float rings = rainRings(p) * uRainAmount;
    normal = normalize(normal + vec3(
      dFdx(rings) * 0.16,
      0.0,
      dFdy(rings) * 0.16
    ));

    float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(normal, viewDirection), 0.0), 5.0);
    vec3 reflected = reflect(-viewDirection, normal);
    float skyMix = clamp(reflected.y * 0.72 + 0.28, 0.0, 1.0);
    vec3 skyReflection = mix(uHorizonColor, vec3(0.025, 0.075, 0.12), skyMix);
    vec3 ssrColor = vec3(0.0);
    float ssrHit = uReflectionEnabled > 0.5
      ? screenSpaceReflection(vWorldPosition, normal, viewDirection, ssrColor)
      : 0.0;
    vec3 reflection = mix(skyReflection, ssrColor * 0.8, ssrHit * 0.92);
    float moonAlignment = max(dot(normal, normalize(uMoonDirection)), 0.0);
    float broadGlint = pow(moonAlignment, 22.0);
    float sharpGlint = pow(max(dot(reflected, normalize(uMoonDirection)), 0.0), 180.0);
    float stripe = smoothstep(0.88, 1.0, sin(p.x * 0.56 - p.y * 0.23 + uTime * 0.8));

    vec3 deep = mix(uDeepColor, uShallowColor, 0.34 + h * 0.08);
    vec3 color = mix(deep, reflection, fresnel * 0.62);
    color += uMoonColor * broadGlint * (0.08 + stripe * 0.1);
    color += uMoonColor * sharpGlint * 1.2;
    color += uShallowColor * pow(max(normal.y, 0.0), 10.0) * 0.08;
    color += vec3(0.035, 0.06, 0.065) * rings;

    float sceneDepth = texture2D(tSceneDepth, vWaterUv).x;
    vec3 opaquePosition = reconstructWorld(sceneDepth);
    float waterDepth = sceneDepth < 0.999 ? vWorldPosition.y - opaquePosition.y : 4.0;
    float depthFoam = 1.0 - smoothstep(0.015, 0.3, max(waterDepth, 0.0));
    float edgeDistance = min(
      min(vSurfaceUv.x, 1.0 - vSurfaceUv.x),
      min(vSurfaceUv.y, 1.0 - vSurfaceUv.y)
    );
    float edgeFoam = 1.0 - smoothstep(0.0, 0.055, edgeDistance);
    float radialDistance = length(vWorldPosition.xz);
    float radialFoam = uShoreRadius > 0.0
      ? 1.0 - smoothstep(
          uShoreWidth * 0.25,
          uShoreWidth,
          abs(radialDistance - uShoreRadius)
        )
      : 0.0;
    float foamNoise = 0.58 + 0.42 * sin(p.x * 3.7 + uTime * 2.1) *
                           sin(p.y * 4.3 - uTime * 1.7);
    float foam = max(depthFoam * 0.5, max(edgeFoam, radialFoam)) * foamNoise;
    color = mix(color, vec3(0.58, 0.78, 0.76), clamp(foam, 0.0, 0.52));

    float distanceToCamera = distance(cameraPosition, vWorldPosition);
    float fogAmount = 1.0 - exp(-pow(distanceToCamera * uFogDensity, 1.55));
    color = mix(color, uFogColor, clamp(fogAmount, 0.0, 0.82));
    gl_FragColor = vec4(color, 0.96);
  }
`

/**
 * Gerstner water with a half-resolution opaque scene capture, screen-space
 * reflection ray marching and depth-driven shore foam.
 */
export function createWaterSurface(options) {
  const { scene, camera, renderer } = options || {}
  if (!scene) throw new Error('createWaterSurface: scene is required')

  let quality = resolveRenderQuality(options.quality)
  let enabled = true
  let screenSpaceReflection = options.screenSpaceReflection !== false
  let rainAmount = 0
  const size = options.size || { x: 13, z: 9 }
  const position = options.position || { x: 0, y: 0.12, z: 0 }
  const shoreRadius =
    options.shoreRadius == null ? (size.x > 100 ? 48 : 0) : options.shoreRadius
  const shoreWidth = options.shoreWidth == null ? 2.4 : options.shoreWidth
  const sceneDepthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType)
  sceneDepthTexture.format = THREE.DepthFormat
  sceneDepthTexture.minFilter = THREE.NearestFilter
  sceneDepthTexture.magFilter = THREE.NearestFilter
  const sceneCapture = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    depthBuffer: true,
    depthTexture: sceneDepthTexture,
  })
  sceneCapture.texture.colorSpace = THREE.LinearSRGBColorSpace

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWaveScale: { value: options.waveScale == null ? 1 : options.waveScale },
      uDeepColor: { value: new THREE.Color(options.deepColor || 0x0a3540) },
      uShallowColor: { value: new THREE.Color(options.shallowColor || 0x3c8187) },
      uHorizonColor: { value: new THREE.Color(options.horizonColor || 0x446f79) },
      uMoonColor: { value: new THREE.Color(options.moonColor || 0xb8e1f0) },
      uMoonDirection: {
        value: new THREE.Vector3(-0.47, 0.66, -0.58).normalize(),
      },
      uFogColor: { value: new THREE.Color(options.fogColor || 0x0b2028) },
      uFogDensity: { value: RENDER_QUALITY_PRESETS[quality].fogDensity * 0.44 },
      tSceneColor: { value: sceneCapture.texture },
      tSceneDepth: { value: sceneCapture.depthTexture },
      uProjection: { value: new THREE.Matrix4() },
      uView: { value: new THREE.Matrix4() },
      uInverseView: { value: new THREE.Matrix4() },
      uInverseProjection: { value: new THREE.Matrix4() },
      uScreenSize: { value: new THREE.Vector2(1, 1) },
      uReflectionEnabled: { value: screenSpaceReflection ? 1 : 0 },
      uRainAmount: { value: rainAmount },
      uShoreRadius: { value: shoreRadius },
      uShoreWidth: { value: shoreWidth },
    },
    vertexShader: WATER_VERTEX_SHADER,
    fragmentShader: WATER_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  })
  material.userData.fixedLightingModel = true
  material.extensions = { derivatives: true }

  let geometry = createGeometry(quality, size)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = 'GerstnerWaterSurface'
  mesh.position.set(position.x, position.y, position.z)
  mesh.renderOrder = 2
  scene.add(mesh)

  let elapsed = 0
  const drawingBufferSize = new THREE.Vector2()

  function createGeometry(nextQuality, dimensions) {
    const segments = RENDER_QUALITY_PRESETS[nextQuality].waterSegments
    const next = new THREE.PlaneGeometry(dimensions.x, dimensions.z, segments, segments)
    next.rotateX(-Math.PI / 2)
    return next
  }

  function applyQuality(nextQuality) {
    quality = resolveRenderQuality(nextQuality, quality)
    const previous = geometry
    geometry = createGeometry(quality, size)
    mesh.geometry = geometry
    previous.dispose()
    material.uniforms.uFogDensity.value =
      RENDER_QUALITY_PRESETS[quality].fogDensity * 0.44
    resizeSceneCapture()
  }

  function setEnabled(value) {
    enabled = Boolean(value)
    mesh.visible = enabled
    material.uniforms.uReflectionEnabled.value =
      enabled && screenSpaceReflection && Boolean(renderer && camera) ? 1 : 0
  }

  function update(dt) {
    if (!enabled) return
    elapsed += Math.min(dt || 0, 0.1)
    material.uniforms.uTime.value = elapsed
    material.uniforms.uProjection.value.copy(camera.projectionMatrix)
    material.uniforms.uView.value.copy(camera.matrixWorldInverse)
    material.uniforms.uInverseView.value.copy(camera.matrixWorld)
    material.uniforms.uInverseProjection.value.copy(camera.projectionMatrixInverse)
    if (screenSpaceReflection && renderer && camera) {
      captureOpaqueScene()
    }
  }

  function resizeSceneCapture() {
    if (!renderer) return
    renderer.getDrawingBufferSize(drawingBufferSize)
    const scale = RENDER_QUALITY_PRESETS[quality].waterReflectionScale
    const width = Math.max(1, Math.floor(drawingBufferSize.x * scale))
    const height = Math.max(1, Math.floor(drawingBufferSize.y * scale))
    sceneCapture.setSize(width, height)
    material.uniforms.uScreenSize.value.set(width, height)
  }

  function captureOpaqueScene() {
    const previousRenderTarget = renderer.getRenderTarget()
    const previousToneMapping = renderer.toneMapping
    const previousColorSpace = renderer.outputColorSpace
    mesh.visible = false
    renderer.toneMapping = THREE.NoToneMapping
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    renderer.setRenderTarget(sceneCapture)
    renderer.clear()
    renderer.render(scene, camera)
    renderer.setRenderTarget(previousRenderTarget)
    renderer.toneMapping = previousToneMapping
    renderer.outputColorSpace = previousColorSpace
    mesh.visible = enabled
  }

  function setRainAmount(value) {
    rainAmount = THREE.MathUtils.clamp(Number(value) || 0, 0, 1)
    material.uniforms.uRainAmount.value = rainAmount
  }

  function setScreenSpaceReflection(value) {
    screenSpaceReflection = Boolean(value)
    material.uniforms.uReflectionEnabled.value =
      enabled && screenSpaceReflection && Boolean(renderer && camera) ? 1 : 0
  }

  resizeSceneCapture()
  material.uniforms.uReflectionEnabled.value =
    enabled && screenSpaceReflection && Boolean(renderer && camera) ? 1 : 0

  return {
    mesh,
    material,
    sceneCapture,
    update,
    setEnabled,
    setRainAmount,
    setScreenSpaceReflection,
    setQuality: applyQuality,
    isScreenSpaceReflectionEnabled: () =>
      Boolean(screenSpaceReflection && renderer && camera),
    dispose() {
      scene.remove(mesh)
      geometry.dispose()
      material.dispose()
      sceneCapture.dispose()
      sceneDepthTexture.dispose()
    },
  }
}
