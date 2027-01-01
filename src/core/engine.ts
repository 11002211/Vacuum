import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import {
  presets,
  readQuality,
  saveQuality,
  type QualityPreset,
} from './quality'
import { createEnvironment } from './environment'

export type RegisterCaster = (mesh: Mesh) => void
export function createEngine(canvas: HTMLCanvasElement) {
  const message = document.querySelector('output')!
  let engine: Engine
  try {
    engine = new Engine(canvas, true, {
      antialias: true,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
      adaptToDeviceRatio: false,
    })
  } catch {
    message.hidden = false
    message.textContent =
      'WebGL başlatılamadı. Donanım hızlandırmayı açın veya başka bir tarayıcı deneyin.'
    return
  }
  const scene = new Scene(engine)
  scene.clearColor = new Color4(0.13, 0.18, 0.2, 1)
  createEnvironment(scene)
  Object.assign(scene.imageProcessingConfiguration, {
    toneMappingEnabled: true,
    toneMappingType: ImageProcessingConfiguration.TONEMAPPING_ACES,
    exposure: 1.05,
    contrast: 1.08,
  })
  const sky = new HemisphericLight('daylight', Vector3.Up(), scene)
  sky.diffuse = Color3.FromHexString('#dce7f5')
  sky.groundColor = Color3.FromHexString('#7a6856')
  sky.intensity = 0.55
  const sun = new DirectionalLight(
    'sun',
    new Vector3(0.45, -0.9, -1).normalize(),
    scene,
  )
  sun.position = sun.direction.scale(-7)
  sun.diffuse = Color3.FromHexString('#fff1da')
  sun.intensity = 2.2
  sun.shadowFrustumSize = 8
  sun.autoCalcShadowZBounds = false
  sun.shadowMinZ = 1
  sun.shadowMaxZ = 13
  const casters = new Set<Mesh>()
  let shadows: ShadowGenerator | undefined
  const registerShadowCaster: RegisterCaster = (mesh) => {
    casters.add(mesh)
    shadows?.addShadowCaster(mesh, false)
    mesh.onDisposeObservable.addOnce(() => {
      casters.delete(mesh)
      shadows?.removeShadowCaster(mesh, false)
    })
  }
  let quality = readQuality()
  function resize() {
    engine.setHardwareScalingLevel(
      1 / Math.min(window.devicePixelRatio || 1, presets[quality].maxDpr),
    )
    engine.resize()
  }
  function applyQuality(q: QualityPreset) {
    quality = q
    saveQuality(q)
    resize()
    shadows?.dispose()
    shadows = undefined
    const preset = presets[q]
    if (!preset.shadowsEnabled) return
    shadows = new ShadowGenerator(preset.shadowMapSize, sun)
    shadows.bias = 0.0005
    shadows.normalBias = 0.02
    shadows.usePercentageCloserFiltering = true
    shadows.filteringQuality = preset.pcfQuality
    for (const mesh of casters) shadows.addShadowCaster(mesh, false)
  }
  applyQuality(quality)
  const events = new AbortController()
  const opts = { signal: events.signal }
  window.addEventListener('resize', resize, opts)
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault()
      message.hidden = false
      message.textContent = 'Grafik bağlantısı yeniden kuruluyor…'
    },
    opts,
  )
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      message.hidden = true
      resize()
    },
    opts,
  )
  return {
    scene,
    quality,
    registerShadowCaster,
    applyQuality,
    run(update: (dt: number, fps: number) => void) {
      engine.runRenderLoop(() => {
        const dt = Math.min(engine.getDeltaTime() / 1000, 0.05)
        update(dt, engine.getFps())
        scene.render()
      })
    },
    dispose() {
      events.abort()
      engine.stopRenderLoop()
      shadows?.dispose()
      scene.dispose()
      engine.dispose()
    },
  }
}
