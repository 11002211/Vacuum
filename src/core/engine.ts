import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { createLighting } from './lighting'
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline'
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent'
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

import type { HouseLayout } from '../houses/types'
export type RegisterCaster = (mesh: Mesh) => void
export function createEngine(canvas: HTMLCanvasElement, layout: HouseLayout) {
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
  scene.clearColor = new Color4(0.034, 0.031, 0.029, 1)
  createEnvironment(scene)
  Object.assign(scene.imageProcessingConfiguration, {
    toneMappingEnabled: true,
    toneMappingType: ImageProcessingConfiguration.TONEMAPPING_ACES,
    exposure: 1.02,
    contrast: 1.12,
  })
  const { houseBounds } = layout
  const lighting = createLighting(scene, layout)
  const { sun } = lighting
  const halfSpan = Math.hypot(houseBounds.w, houseBounds.d) / 2 + 0.45
  sun.autoUpdateExtends = false
  sun.autoCalcShadowZBounds = false
  sun.shadowOrthoScale = 0
  sun.orthoLeft = -halfSpan
  sun.orthoRight = halfSpan
  sun.orthoTop = halfSpan
  sun.orthoBottom = -halfSpan
  sun.shadowMinZ = 1
  sun.shadowMaxZ = 21
  let pipeline: DefaultRenderingPipeline | undefined
  const casters = new Set<Mesh>()
  let shadows: ShadowGenerator | undefined
  const registerShadowCaster: RegisterCaster = (mesh) => {
    if (mesh.material?.alpha !== 1) return
    casters.add(mesh)
    shadows?.addShadowCaster(mesh, true)
    mesh.onDisposeObservable.addOnce(() => {
      casters.delete(mesh)
      shadows?.removeShadowCaster(mesh, true)
    })
  }
  let quality = readQuality()
  function resize() {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight)
    const caps = engine.getCaps()
    const limit = Math.min(caps.maxTextureSize, caps.maxRenderTextureSize)
    // Bound offscreen attachments even with desktop zoom or high-density tablets.
    const dpr = Math.min(
      window.devicePixelRatio || 1,
      presets[quality].maxDpr,
      limit / w,
      limit / h,
      Math.sqrt((2800 * 1840) / (w * h)),
    )
    engine.setHardwareScalingLevel(1 / dpr)
    engine.resize()
  }
  function applyQuality(q: QualityPreset) {
    pipeline?.dispose()
    pipeline = undefined
    scene.imageProcessingConfiguration.applyByPostProcess = false
    quality = q
    saveQuality(q)
    resize()
    shadows?.dispose()
    shadows = undefined
    const preset = presets[q]
    if (!preset.shadowsEnabled) return
    const caps = engine.getCaps()
    pipeline = new DefaultRenderingPipeline(
      'interior',
      true,
      scene,
      [scene.activeCamera!],
      false,
    )
    pipeline.bloomEnabled = true
    pipeline.bloomThreshold = preset.threshold
    pipeline.bloomWeight = preset.weight
    pipeline.fxaaEnabled = true
    pipeline.samples =
      engine.webGLVersion >= 2
        ? Math.min(preset.samples, caps.maxMSAASamples || 1)
        : 1
    pipeline.prepare()
    shadows = new ShadowGenerator(
      Math.min(preset.shadowMapSize, caps.maxRenderTextureSize),
      lighting.sun,
    )
    shadows.bias = 0.00032
    shadows.normalBias = 0.012
    shadows.usePercentageCloserFiltering = true
    shadows.filteringQuality = preset.pcfQuality
    for (const mesh of casters) shadows.addShadowCaster(mesh, true)
  }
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
    lighting,
    applyQuality,
    run(update: (dt: number, fps: number) => void) {
      engine.runRenderLoop(() => {
        const dt = Math.min(engine.getDeltaTime() / 1000, 0.05)
        lighting.update(dt)
        update(dt, engine.getFps())
        scene.render()
      })
    },
    dispose() {
      events.abort()
      engine.stopRenderLoop()
      pipeline?.dispose()
      shadows?.dispose()
      lighting.dispose()
      scene.dispose()
      engine.dispose()
    },
  }
}
