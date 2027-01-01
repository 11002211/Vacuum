import { Color3 } from '@babylonjs/core/Maths/math.color'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Scene } from '@babylonjs/core/scene'

export type Materials = ReturnType<typeof createMaterialLibrary>
export function createMaterialLibrary(scene: Scene) {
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
    const size =
      pattern === 'oak' || pattern === 'marble' || pattern === 'rug'
        ? 1024
        : 512
    const m = material(name, color, 1, 1)
    const heights = new Float32Array(size * size)
    const base = new ImageData(size, size),
      packed = new ImageData(size, size),
      normal = new ImageData(size, size)
    for (let y = 0; y < size; y++) {
      const row = Math.floor(y / (size / 16))
      const brush = noise()
      for (let x = 0; x < size; x++) {
        const i = y * size + x,
          n = noise()
        let light = n * 0.05,
          h = n * 0.07,
          r = rough + n * 0.04
        if (pattern === 'wood' || pattern === 'oak') {
          const oak = pattern === 'oak'
          const plank = x / (size / 2) + row * 0.363
          const px = ((plank % 1) * size) / 2
          const seam = oak && (px < 2 || y % (size / 16) < 2)
          const phase =
            y + Math.sin(x * 0.024 + row) * 1.6 + Math.sin(x * 0.06) * 0.35
          const grain =
            Math.sin(phase * 2.4) * 0.04 +
            Math.sin(phase * 0.76) * 0.055 +
            n * 0.08
          light =
            grain +
            (oak ? Math.sin(row * 42 + Math.floor(plank) * 8) * 0.09 : 0)
          h = grain * 0.65
          if (seam) {
            light -= 0.25
            h = -0.55
            r += 0.06
          }
        } else if (pattern === 'tile') {
          const seam = x % 128 < 2 || y % 128 < 2
          h = seam ? -0.5 : n * 0.045
          light = seam
            ? -0.28
            : n * 0.025 +
              0.03 * Math.sin(Math.floor(x / 128) * 3 + Math.floor(y / 128))
          if (seam) r = 0.82
        } else if (pattern === 'quartz' || pattern === 'terrazzo') {
          const cell = pattern === 'quartz' ? 5 : 14
          const phase =
            Math.sin(Math.floor(x / cell) * 73 + Math.floor(y / cell) * 131) *
            782.9
          const chip =
            Math.hypot((x % cell) - cell * 0.5, (y % cell) - cell * 0.5) <
            cell * (0.24 + 0.18 * Math.sin(phase))
          light = n * 0.09 + (chip ? 0.38 * Math.cos(phase) : 0)
          r += chip ? 0.07 : 0
        } else if (pattern === 'marble') {
          const wave =
            x * 0.019 +
            y * 0.011 +
            Math.sin(y * 0.042) +
            0.22 * Math.sin(x * 0.13 + y * 0.08) +
            n * 0.12
          const vein = Math.exp(-Math.abs(Math.sin(wave)) * 14)
          light = 0.04 * Math.sin(wave) - vein * 0.32 + n * 0.024
          h = light * 0.14
          r += vein * 0.05
        } else if (['weave', 'rug', 'pastel', 'stripe'].includes(pattern)) {
          h =
            (Math.sin((x * Math.PI) / 2) + Math.sin((y * Math.PI) / 2)) * 0.14 +
            n * 0.24
          light = h * 0.52
          if (pattern === 'stripe' && x % 64 < 23) light -= 0.32
        } else if (pattern === 'metal') {
          light = brush * 0.18 + n * 0.045
          h = light
          r += brush * 0.08
        }
        heights[i] = h
        const shade = 225 * (1 + light)
        let red = shade,
          green = shade,
          blue = shade
        if (pattern === 'rug') {
          const a = x / size - 0.5,
            b = y / size - 0.5
          const hem = Math.min(0.5 - Math.abs(a), (0.5 - Math.abs(b)) * 0.68)
          const arc = Math.hypot(a + 0.28, b * 0.68 - 0.21)
          const arch = Math.hypot(a - 0.29, b * 0.68 + 0.22)
          if (
            hem < 0.012 ||
            Math.abs(hem - 0.028) < 0.003 ||
            (arc < 0.44 && arc > 0.27 && arc % 0.021 < 0.004)
          ) {
            red *= 0.32
            green *= 0.28
            blue *= 0.24
          } else if (arch < 0.23 || arc < 0.21) {
            red *= 0.78
            green *= 0.44
            blue *= 0.27
          } else if (arch < 0.3 || (a < -0.27 && b < -0.14)) {
            red *= 0.47
            green *= 0.52
            blue *= 0.46
          }
        }
        if (pattern === 'pastel') {
          const band = Math.floor(Math.hypot(x - 120, y - 350) / 40) % 4
          red *= [0.95, 0.73, 1, 0.99][band]
          green *= [0.71, 0.9, 0.89, 0.95][band]
          blue *= [0.67, 0.91, 0.61, 0.84][band]
        }
        const offset = 4 * i
        base.data[offset] = red
        base.data[offset + 1] = green
        base.data[offset + 2] = blue
        base.data[offset + 3] = 255
        packed.data[offset] = packed.data[offset + 3] = 255
        packed.data[offset + 1] = r * 255
        packed.data[offset + 2] = metal * 255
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
      normal.data[i * 4] = 128 + k * dx
      normal.data[i * 4 + 1] = 128 + k * dy
      normal.data[i * 4 + 2] = 128 + k
      normal.data[i * 4 + 3] = 255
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
    m.bumpTexture.level = pattern === 'marble' ? 0.08 : 0.4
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
  function coat(
    m: PBRMaterial,
    intensity: number,
    roughness: number,
    ior = 1.5,
  ) {
    m.clearCoat.isEnabled = true
    m.clearCoat.intensity = intensity
    m.clearCoat.roughness = roughness
    m.clearCoat.indexOfRefraction = ior
    return m
  }

  return {
    contact,
    rug: surface('kelim', '#ffe6c3', 0.95, 0, 'rug'),
    brass: surface('brass', '#e6b46d', 0.31, 0.89, 'metal'),
    ceramic: coat(material('stoneware', '#f8e4c4', 0.32), 0.72, 0.1),
    charcoal: material('charcoal', '#312b26', 0.7),
    leaf: material('leaf', '#506338', 0.63),
    leafLight: material('new leaf', '#8c9a53', 0.58),
    soil: material('soil', '#3c291f', 0.94),
    display: coat(material('TV glass', '#10161d', 0.05, 0.12), 1, 0.03, 1.52),
    tile: coat(surface('porcelain', '#ebdfce', 0.35, 0, 'tile', 2), 0.48, 0.18),
    quartz: coat(surface('quartz', '#454140', 0.24, 0, 'quartz'), 0.68, 0.1),
    terrazzo: surface('terrazzo', '#dfd5bf', 0.45, 0, 'terrazzo', 3),
    pastel: surface('pastel', '#ffffff', 0.93, 0, 'pastel'),
    bedding: surface('linen duvet', '#f0dfcc', 0.91, 0, 'weave', 2),
    stripe: surface('candy stripe', '#94cbda', 0.88, 0, 'stripe'),
    paleWood: coat(
      surface('ash', '#f7daa4', 0.48, 0, 'wood', 2, 3),
      0.22,
      0.32,
    ),
    led: glow('warm LED', '#ffac52', 3.4),
    oakParquet: coat(
      surface('oak', '#daa673', 0.49, 0, 'oak', 2, 2),
      0.26,
      0.28,
    ),
    plasterWall: surface('plaster', '#fff6e8', 0.92, 0, 'fine', 3, 2),
    skirtingWood: surface('trim', '#fff9ed', 0.45),
    marbleTop: coat(surface('marble', '#fffaf3', 0.2, 0, 'marble'), 0.8, 0.07),
    sofaFabric: surface('linen', '#58877f', 0.94, 0, 'weave', 2, 2),
    walnutWood: coat(surface('walnut', '#895234', 0.55, 0, 'wood'), 0.22, 0.32),
    brushedMetal: surface('steel', '#e0e3e4', 0.31, 0.92, 'metal'),
    mattePolymer: coat(surface('shell', '#ffffff', 0.31), 0.42, 0.22),
    darkRubber: surface('rubber', '#19232b', 0.84),
    lampShadeFabric,
    windowGlass,
    bulb: glow('bulb', '#ffce80', 3),
    status: glow('status', '#ffbd61', 2),
    sensor: coat(material('sensor', '#08131a', 0.11, 0.55), 1, 0.04, 1.52),
    piping: material('cord', '#85afa2', 0.85),
    rust: material('terracotta', '#d86c40', 0.86),
    dispose() {
      for (const item of owned) item.dispose()
      owned.length = 0
    },
  }
}
