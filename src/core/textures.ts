import { Color3 } from '@babylonjs/core/Maths/math.color'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Scene } from '@babylonjs/core/scene'
import { presets } from './quality'

export type Materials = ReturnType<typeof createMaterialLibrary>
export function createMaterialLibrary(scene: Scene) {
  const size = presets.Orta.textureSize
  const owned: (PBRMaterial | DynamicTexture)[] = []
  function material(
    name: string,
    color: string,
    roughness: number,
    metallic = 0,
  ) {
    const m = new PBRMaterial(name, scene)
    owned.push(m)
    m.albedoColor = Color3.FromHexString(color).toLinearSpace()
    m.metallic = metallic
    m.roughness = roughness
    return m
  }
  let seed = 42
  const noise = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5
  function surface(
    name: string,
    color: string,
    rough: number,
    metal = 0,
    pattern = 'fine',
    u = 1,
    v = u,
  ) {
    const m = material(name, color, 1, 1)
    const heights = new Float32Array(size * size)
    const base = new ImageData(size, size),
      packed = new ImageData(size, size),
      normal = new ImageData(size, size)
    for (let y = 0; y < size; y++) {
      const row = Math.floor(y / 32)
      const brush = noise()
      for (let x = 0; x < size; x++) {
        const i = y * size + x,
          n = noise()
        let light = n * 0.05,
          h = n * 0.07,
          r = rough + n * 0.04
        if (pattern === 'wood' || pattern === 'oak') {
          const oak = pattern === 'oak'
          const px = (x + row * 93) % 256
          const seam = oak && (px < 2 || y % 32 < 2)
          const phase =
            y + Math.sin(x * 0.024 + row) * 1.6 + Math.sin(x * 0.06) * 0.35
          const grain =
            Math.sin(phase * 2.4) * 0.04 +
            Math.sin(phase * 0.76) * 0.055 +
            n * 0.08
          light =
            grain +
            (oak
              ? Math.sin(row * 42 + Math.floor((x + row * 93) / 256) * 8) * 0.09
              : 0)
          h = grain * 0.65
          if (seam) {
            light -= 0.25
            h = -0.55
            r += 0.06
          }
        } else if (pattern === 'marble') {
          const wave =
            x * 0.038 +
            y * 0.022 +
            Math.sin(y * 0.042) +
            0.22 * Math.sin(x * 0.13 + y * 0.08) +
            n * 0.12
          const vein = Math.exp(-Math.abs(Math.sin(wave)) * 14)
          light = 0.04 * Math.sin(wave) - vein * 0.32 + n * 0.024
          h = light * 0.14
          r += vein * 0.05
        } else if (pattern === 'weave') {
          h =
            (Math.sin((x * Math.PI) / 2) + Math.sin((y * Math.PI) / 2)) * 0.14 +
            n * 0.24
          light = h * 0.52
        } else if (pattern === 'metal') {
          light = brush * 0.18 + n * 0.045
          h = light
          r += brush * 0.08
        }
        heights[i] = h
        const shade = 225 * (1 + light)
        base.data.set([shade, shade, shade, 255], 4 * i)
        packed.data.set([255, r * 255, metal * 255, 255], 4 * i)
      }
    }
    // Convert the scalar height field to tangent-space normals with periodic edges.
    for (let i = 0; i < heights.length; i++) {
      const x = i % size,
        y = i - x
      const dx =
        heights[y + ((x + size - 1) % size)] - heights[y + ((x + 1) % size)]
      const dy =
        heights[(i + size) % heights.length] -
        heights[(i + heights.length - size) % heights.length]
      const k = 127 / Math.hypot(dx, dy, 1)
      normal.data.set([128 + k * dx, 128 + k * dy, 128 + k, 255], i * 4)
    }
    function map(kind: string, data: ImageData) {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      const tex = new DynamicTexture(
        name + kind,
        canvas,
        scene,
        true,
        Texture.TRILINEAR_SAMPLINGMODE,
      )
      canvas.getContext('2d')!.putImageData(data, 0, 0)
      tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE
      tex.uScale = u
      tex.vScale = v
      tex.gammaSpace = kind === 'color'
      tex.update()
      owned.push(tex)
      return tex
    }
    m.albedoTexture = map('color', base)
    m.bumpTexture = map('normal', normal)
    m.bumpTexture.level = pattern === 'marble' ? 0.15 : 0.4
    m.metallicTexture = map('orm', packed)
    m.useRoughnessFromMetallicTextureAlpha = false
    m.useRoughnessFromMetallicTextureGreen = true
    m.useMetallnessFromMetallicTextureBlue = true
    return m
  }
  function glow(name: string, color: string, intensity: number) {
    const m = material(name, color, 0.25)
    m.emissiveColor = m.albedoColor.scale(intensity)
    return m
  }
  const contact = material('contact', '#2c180e', 1)
  const mask = new DynamicTexture('contact mask', 128, scene, true)
  const ctx = mask.getContext()
  const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  fade.addColorStop(0, 'rgba(255,255,255,.62)')
  fade.addColorStop(0.55, 'rgba(255,255,255,.32)')
  fade.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 128, 128)
  mask.hasAlpha = true
  mask.update()
  owned.push(mask)
  contact.opacityTexture = mask
  const lampShadeFabric = surface('shade', '#ffdfae', 0.91, 0, 'weave', 3, 1)
  lampShadeFabric.emissiveColor = new Color3(0.32, 0.19, 0.08)
  const windowGlass = surface('glass', '#ceeaff', 0.06)
  windowGlass.alpha = 0.22
  windowGlass.bumpTexture!.level = 0.01
  return {
    contact,
    oakParquet: surface('oak', '#daa673', 0.49, 0, 'oak', 2, 2),
    plasterWall: surface('plaster', '#fff6e8', 0.92, 0, 'fine', 3, 2),
    skirtingWood: surface('trim', '#fff9ed', 0.45),
    marbleTop: surface('marble', '#fffaf3', 0.2, 0, 'marble'),
    sofaFabric: surface('linen', '#58877f', 0.94, 0, 'weave', 2, 2),
    walnutWood: surface('walnut', '#895234', 0.55, 0, 'wood'),
    brushedMetal: surface('steel', '#e0e3e4', 0.31, 0.92, 'metal'),
    mattePolymer: surface('shell', '#ffffff', 0.31),
    darkRubber: surface('rubber', '#19232b', 0.84),
    lampShadeFabric,
    windowGlass,
    sky: glow('sky', '#c4e8ff', 2),
    bulb: glow('bulb', '#ffce80', 3),
    status: glow('status', '#23ffcd', 2),
    sensor: material('sensor', '#08131a', 0.11, 0.55),
    piping: material('cord', '#85afa2', 0.85),
    rust: material('terracotta', '#d86c40', 0.86),
    dispose() {
      for (const item of owned) item.dispose()
      owned.length = 0
    },
  }
}
