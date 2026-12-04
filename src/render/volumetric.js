import * as THREE from 'three'
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { RENDER_QUALITY_PRESETS, resolveRenderQuality } from './config.js'

const SCREEN_SPACE_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SCREEN_SPACE_FRAGMENT_SHADER = `
  precision highp float;

  uniform sampler2D tDepth;
  uniform mat4 uInverseProjectionView;
  uniform mat4 uProjection;
  uniform mat4 uView;
  uniform vec3 uCameraPosition;
  uniform vec3 uLightPosition;
  uniform vec3 uLightDirection;
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uSteps;
  uniform float uLightRange;
  uniform float uConeCos;
  uniform float uIntensity;
  uniform vec2 uResolution;
  varying vec2 vUv;

  float hash13(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float valueNoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash13(i);
    float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash13(i + vec3(1.0, 1.0, 1.0));
    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
  }

  vec3 reconstructWorld(float depth) {
    vec4 clip = vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
    vec4 world = uInverseProjectionView * clip;
    return world.xyz / max(world.w, 0.00001);
  }

  void main() {
    float sceneDepth = texture2D(tDepth, vUv).x;
    vec3 rayDirection = normalize(reconstructWorld(sceneDepth) - uCameraPosition);
    vec3 rayEnd = sceneDepth >= 0.99999
      ? uCameraPosition + rayDirection * min(uLightRange, 22.0)
      : reconstructWorld(sceneDepth);
    float skyFactor = sceneDepth >= 0.99999 ? 0.42 : 1.0;
    vec3 ray = rayEnd - uCameraPosition;
    float rayLength = length(ray);
    if (rayLength < 0.05) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    // 交错梯度噪声只做轻微抖动；幅度过大在上采样后会变成规则噪点。
    float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uTime * 0.37, vec2(0.06711056, 0.00583715))));
    float dither = 0.5 + (ign - 0.5) * 0.42;
    vec3 scattering = vec3(0.0);
    float stepLength = rayLength / max(uSteps, 1.0);

    for (int index = 0; index < 32; index += 1) {
      if (float(index) >= uSteps) break;
      float t = (float(index) + dither) / max(uSteps, 1.0);
      vec3 samplePosition = uCameraPosition + ray * t;
      vec3 lightVector = uLightPosition - samplePosition;
      float distanceToLight = length(lightVector);
      vec3 fromLight = lightVector / max(distanceToLight, 0.0001);
      float cone = smoothstep(uConeCos * 0.92, uConeCos, dot(fromLight, uLightDirection));
      float rangeFade = 1.0 - smoothstep(uLightRange * 0.58, uLightRange, distanceToLight);
      float nearFade = smoothstep(0.15, 1.3, distanceToLight);
      float mist = valueNoise(samplePosition * 1.75 + vec3(0.0, uTime * 0.16, uTime * 0.08));
      mist = 0.55 + mist * 0.55;
      float density = cone * rangeFade * nearFade * mist * 0.42;
      scattering += uColor * density * stepLength;
    }

    gl_FragColor = vec4(scattering * uIntensity * skyFactor, 1.0);
  }
`

// 低分辨率体积纹理上采样前做一次可分离模糊，去掉步进抖动形成的规则噪点。
const VOLUME_BLUR_FRAGMENT_SHADER = `
  uniform sampler2D tDiffuse;
  uniform vec2 uDirection;
  varying vec2 vUv;
  void main() {
    vec4 sum = texture2D(tDiffuse, vUv) * 0.227027;
    sum += texture2D(tDiffuse, vUv + uDirection * 1.384615) * 0.316216;
    sum += texture2D(tDiffuse, vUv - uDirection * 1.384615) * 0.316216;
    sum += texture2D(tDiffuse, vUv + uDirection * 3.230769) * 0.070270;
    sum += texture2D(tDiffuse, vUv - uDirection * 3.230769) * 0.070270;
    gl_FragColor = sum;
  }
`

const SCREEN_SPACE_COMPOSITE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    tVolume: { value: null },
    uStrength: { value: 1 },
  },
  vertexShader: SCREEN_SPACE_VERTEX_SHADER,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform sampler2D tVolume;
    uniform float uStrength;
    varying vec2 vUv;
    void main() {
      vec4 scene = texture2D(tDiffuse, vUv);
      vec3 volume = texture2D(tVolume, vUv).rgb;
      gl_FragColor = vec4(scene.rgb + volume * uStrength, scene.a);
    }
  `,
}

class ScreenSpaceVolumetricPass extends Pass {
  constructor(options) {
    super()
    this.needsSwap = false
    this.camera = options.camera
    this.quality = resolveRenderQuality(options.quality)
    this.target = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      depthBuffer: false,
    })
    this.target.texture.colorSpace = THREE.LinearSRGBColorSpace
    this.blurTarget = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      depthBuffer: false,
    })
    this.blurTarget.texture.colorSpace = THREE.LinearSRGBColorSpace
    this.blurMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uDirection: { value: new THREE.Vector2(0, 0) },
      },
      vertexShader: SCREEN_SPACE_VERTEX_SHADER,
      fragmentShader: VOLUME_BLUR_FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
    })
    this.blurQuad = new FullScreenQuad(this.blurMaterial)

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tDepth: { value: null },
        uInverseProjectionView: { value: new THREE.Matrix4() },
        uProjection: { value: new THREE.Matrix4() },
        uView: { value: new THREE.Matrix4() },
        uCameraPosition: { value: new THREE.Vector3() },
        uLightPosition: { value: new THREE.Vector3() },
        uLightDirection: { value: new THREE.Vector3(0, 0, -1) },
        uColor: { value: new THREE.Color(0xffbf72) },
        uTime: { value: 0 },
        uSteps: { value: RENDER_QUALITY_PRESETS[this.quality].volumetricSteps },
        uLightRange: { value: 28 },
        uConeCos: { value: 0.8 },
        uIntensity: {
          value: RENDER_QUALITY_PRESETS[this.quality].volumetricRayIntensity,
        },
        uResolution: { value: new THREE.Vector2(1, 1) },
      },
      vertexShader: SCREEN_SPACE_VERTEX_SHADER,
      fragmentShader: SCREEN_SPACE_FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
    })
    this.material.userData.fixedLightingModel = true
    this.quad = new FullScreenQuad(this.material)
  }

  setQuality(quality) {
    this.quality = resolveRenderQuality(quality, this.quality)
    const preset = RENDER_QUALITY_PRESETS[this.quality]
    this.material.uniforms.uSteps.value = preset.volumetricSteps
    this.material.uniforms.uIntensity.value = preset.volumetricRayIntensity
  }

  setRenderState(camera, lightPosition, lightDirection, time, lightRange, coneCos) {
    const uniforms = this.material.uniforms
    camera.updateMatrixWorld()
    camera.updateProjectionMatrix()
    uniforms.uInverseProjectionView.value
      .multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
    uniforms.uProjection.value.copy(camera.projectionMatrix)
    uniforms.uView.value.copy(camera.matrixWorldInverse)
    uniforms.uCameraPosition.value.setFromMatrixPosition(camera.matrixWorld)
    uniforms.uLightPosition.value.copy(lightPosition)
    uniforms.uLightDirection.value.copy(lightDirection)
    uniforms.uLightRange.value = lightRange
    uniforms.uConeCos.value = coneCos
    uniforms.uTime.value = time
  }

  setSize(width, height) {
    const scale = RENDER_QUALITY_PRESETS[this.quality].volumetricResolutionScale
    const targetWidth = Math.max(1, Math.floor(width * scale))
    const targetHeight = Math.max(1, Math.floor(height * scale))
    this.target.setSize(targetWidth, targetHeight)
    this.blurTarget.setSize(targetWidth, targetHeight)
    this.material.uniforms.uResolution.value.set(targetWidth, targetHeight)
    this.blurRadius = 1 / Math.max(1, targetWidth)
  }

  render(renderer, writeBuffer, readBuffer) {
    this.material.uniforms.tDepth.value = readBuffer.depthTexture
    renderer.setRenderTarget(this.target)
    renderer.clear()
    this.quad.render(renderer)

    // 水平 + 垂直两次 5-tap 模糊，消除低分辨率抖动噪点。
    this.blurMaterial.uniforms.tDiffuse.value = this.target.texture
    this.blurMaterial.uniforms.uDirection.value.set(this.blurRadius || 0.002, 0)
    renderer.setRenderTarget(this.blurTarget)
    renderer.clear()
    this.blurQuad.render(renderer)

    this.blurMaterial.uniforms.tDiffuse.value = this.blurTarget.texture
    this.blurMaterial.uniforms.uDirection.value.set(0, this.blurRadius || 0.002)
    renderer.setRenderTarget(this.target)
    renderer.clear()
    this.blurQuad.render(renderer)
  }

  dispose() {
    this.target.dispose()
    this.blurTarget.dispose()
    this.blurMaterial.dispose()
    this.blurQuad.dispose()
    this.material.dispose()
    this.quad.dispose()
  }
}

const CONE_VERTEX_SHADER = `
  varying vec3 vWorldPosition;
  varying vec2 vSurfaceUv;
  varying float vDepthAlongLight;

  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPosition = world.xyz;
    vSurfaceUv = uv;
    vDepthAlongLight = uv.y;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const CONE_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColor;
  uniform vec3 uLanternPosition;
  varying vec3 vWorldPosition;
  varying vec2 vSurfaceUv;
  varying float vDepthAlongLight;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    float endFade = smoothstep(0.0, 0.08, vDepthAlongLight) *
                    (1.0 - smoothstep(0.72, 1.0, vDepthAlongLight));
    float radialFade = pow(max(sin(vDepthAlongLight * 3.14159), 0.0), 0.72);
    float grain = noise(vWorldPosition.xz * 0.19 + vec2(uTime * 0.07, -uTime * 0.04));
    grain = mix(0.58, 1.18, grain);
    float dust = pow(max(dot(normalize(uLanternPosition - vWorldPosition),
                             normalize(vec3(0.0, 1.0, 0.0))), 0.0), 2.0);
    vec3 color = uColor * (0.72 + dust * 0.34);
    float alpha = uOpacity * endFade * radialFade * grain;
    gl_FragColor = vec4(color, alpha);
  }
`

const MIST_VERTEX_SHADER = `
  varying vec2 vUv;
  varying vec3 vWorldPosition;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPosition = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const MIST_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying vec3 vWorldPosition;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(41.3, 289.7))) * 45761.17);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.55;
    for (int i = 0; i < 4; i++) {
      value += noise(p) * amplitude;
      p = p * 2.03 + vec2(13.1, 7.7);
      amplitude *= 0.48;
    }
    return value;
  }

  void main() {
    vec2 flow = vec2(uTime * 0.012, -uTime * 0.007);
    float fog = fbm(vWorldPosition.xz * 0.085 + flow);
    float distanceFade = 1.0 - smoothstep(0.05, 0.5, distance(vUv, vec2(0.5)));
    float alpha = smoothstep(0.22, 0.88, fog) * distanceFade * 0.22;
    gl_FragColor = vec4(uColor, alpha);
  }
`

function createConeMesh(color, opacity) {
  const geometry = new THREE.ConeGeometry(6.2, 21, 36, 12, true)
  geometry.translate(0, -10.5, 0)
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uColor: { value: new THREE.Color(color) },
      uLanternPosition: { value: new THREE.Vector3() },
    },
    vertexShader: CONE_VERTEX_SHADER,
    fragmentShader: CONE_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  })
  material.userData.fixedLightingModel = true
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = 'LanternVolumetricCone'
  mesh.frustumCulled = false
  mesh.renderOrder = 8
  return mesh
}

function createMistLayer(size, y, color) {
  const geometry = new THREE.PlaneGeometry(size, size, 1, 1)
  geometry.rotateX(-Math.PI / 2)
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: MIST_VERTEX_SHADER,
    fragmentShader: MIST_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  })
  material.userData.fixedLightingModel = true
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = 'GroundMist'
  mesh.position.y = y
  mesh.renderOrder = 7
  return mesh
}

export function createVolumetricFog(options) {
  const { scene, camera, lanternLight } = options || {}
  if (!scene) throw new Error('createVolumetricFog: scene is required')
  if (!camera) throw new Error('createVolumetricFog: camera is required')

  let quality = resolveRenderQuality(options.quality)
  let enabled = true
  let elapsed = 0
  let forceGeometricFallback = false
  const previousFog = scene.fog
  const group = new THREE.Group()
  group.name = 'VolumetricFog'

  const cone = createConeMesh(0xffbf72, RENDER_QUALITY_PRESETS[quality].volumetricOpacity)
  const mistLayers = [
    createMistLayer(80, 0.12, 0x9eb9b6),
    createMistLayer(64, 0.3, 0x70989a),
    createMistLayer(52, 0.62, 0x5c8589),
  ]
  group.add(cone, ...mistLayers)
  scene.add(group)

  const screenSpacePass = new ScreenSpaceVolumetricPass({
    camera,
    quality,
  })
  const screenSpaceComposite = new ShaderPass(SCREEN_SPACE_COMPOSITE_SHADER)
  screenSpaceComposite.uniforms.tVolume.value = screenSpacePass.target.texture
  const screenSpacePasses = [screenSpacePass, screenSpaceComposite]

  const defaultFog = new THREE.FogExp2(0x0b1d25, RENDER_QUALITY_PRESETS[quality].fogDensity)
  scene.fog = defaultFog

  const forward = new THREE.Vector3()
  const quaternion = new THREE.Quaternion()
  const directionDown = new THREE.Vector3(0, -1, 0)
  const target = new THREE.Vector3()

  function applyQuality(nextQuality) {
    quality = resolveRenderQuality(nextQuality, quality)
    const preset = RENDER_QUALITY_PRESETS[quality]
    const color = new THREE.Color(0xffbf72)
    cone.material.uniforms.uOpacity.value = preset.volumetricOpacity
    cone.material.uniforms.uColor.value.copy(color)
    defaultFog.density = preset.fogDensity
    screenSpacePass.setQuality(quality)
    screenSpaceComposite.uniforms.uStrength.value =
      quality === 'high' ? 1 : 0.82
    syncScreenSpace()
  }

  function syncScreenSpace() {
    const useRaymarch =
      enabled &&
      !forceGeometricFallback &&
      RENDER_QUALITY_PRESETS[quality].volumetricSteps > 0
    screenSpacePass.enabled = useRaymarch
    screenSpaceComposite.enabled = useRaymarch
    cone.visible = enabled && !useRaymarch
  }

  function setForceGeometricFallback(value) {
    forceGeometricFallback = Boolean(value)
    syncScreenSpace()
  }

  function setEnabled(value) {
    enabled = Boolean(value)
    group.visible = enabled
    scene.fog = enabled ? defaultFog : previousFog
    syncScreenSpace()
  }

  function update(dt) {
    if (!enabled) return
    elapsed += Math.min(dt || 0, 0.1)
    camera.updateMatrixWorld()
    camera.getWorldDirection(forward)

    const lightPosition = lanternLight?.getWorldPosition
      ? lanternLight.getWorldPosition(target)
      : target.copy(camera.position)
    target.copy(lightPosition).addScaledVector(forward, 10.5)

    cone.position.copy(lightPosition)
    cone.quaternion.copy(
      quaternion.setFromUnitVectors(directionDown, forward),
    )

    cone.material.uniforms.uTime.value = elapsed
    cone.material.uniforms.uLanternPosition.value.copy(lightPosition)
    screenSpacePass.setRenderState(
      camera,
      lightPosition,
      forward,
      elapsed,
      lanternLight?.distance || 28,
      // 第一人称灯笼在相机上：按锥体实际半角（约 20°）收紧，而不是用 SpotLight 的 35°，
      // 否则抬眼看天时整块天空会被棕色雾填满。
      Math.max(Math.cos(lanternLight?.angle || Math.PI / 5.2), 0.94),
    )
    mistLayers.forEach((layer, index) => {
      layer.material.uniforms.uTime.value = elapsed + index * 5.7
      layer.position.x = Math.sin(elapsed * 0.035 + index) * 1.4
      layer.position.z = Math.cos(elapsed * 0.028 + index * 0.7) * 1.2
    })
  }

  group.visible = enabled
  applyQuality(quality)

  return {
    group,
    cone,
    mistLayers,
    screenSpacePass,
    screenSpaceComposite,
    screenSpacePasses,
    update,
    setEnabled,
    setForceGeometricFallback,
    setQuality: applyQuality,
    isScreenSpaceEnabled: () => screenSpacePass.enabled,
    dispose() {
      scene.fog = previousFog
      scene.remove(group)
      cone.geometry.dispose()
      cone.material.dispose()
      mistLayers.forEach((layer) => {
        layer.geometry.dispose()
        layer.material.dispose()
      })
      screenSpacePass.dispose()
      screenSpaceComposite.dispose()
    },
  }
}
