import type { Scene } from '@babylonjs/core/scene'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Material } from '@babylonjs/core/Materials/material'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { HouseLayout } from '../houses/types'
import { createCleaningGrid, columns, rows } from './cleaningGrid'

const pixels = 8,
  width = columns * pixels,
  height = rows * pixels
function layer() {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d')!
}
function blob(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  core = 0.2,
) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, r)
  gradient.addColorStop(core, color)
  gradient.addColorStop(1, 'transparent')
  ctx.fillStyle = gradient
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

export function createCleaningMap(
  scene: Scene,
  radius: number,
  layout: HouseLayout,
) {
  const bounds = layout.houseBounds
  const scaleX = width / bounds.w,
    scaleZ = height / bounds.d
  const texture = new DynamicTexture(
    'floor traces',
    { width: columns * pixels, height: rows * pixels },
    scene,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  texture.hasAlpha = true
  texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE
  const ctx = texture.getContext() as CanvasRenderingContext2D
  const material = new StandardMaterial('floor traces', scene)
  material.diffuseTexture = texture
  material.useAlphaFromDiffuseTexture = true
  material.transparencyMode = Material.MATERIAL_ALPHABLEND
  material.disableDepthWrite = true
  material.zOffset = -1
  material.specularColor = new Color3(0.48, 0.54, 0.62)
  material.specularPower = 55
  const floor = CreateGround(
    'cleaning layer',
    { width: bounds.w, height: bounds.d },
    scene,
  )
  floor.material = material
  floor.position.set(bounds.x, 0.006, bounds.z)
  floor.isPickable = false
  floor.receiveShadows = false
  const grid = createCleaningGrid(layout, radius)
  const dirt = layer(),
    trail = layer()
  const colors = { mud: '#69442782', water: '#5087a05c', spill: '#a75916a3' }
  const u = (i: number) => ((i % columns) + 0.5) * pixels
  const v = (i: number) => (Math.floor(i / columns) + 0.5) * pixels
  grid.dirt.forEach((kind, i) => {
    if (!kind) return
    const stain = grid.stains[i]
    const color = stain ? colors[stain] : '#88796696'
    blob(dirt, u(i), v(i), stain ? 5 : 2.5, color)
    for (let n = 0; n < 5; n++) {
      const angle = Math.random() * Math.PI * 2
      const offset = Math.random() * (stain ? 4 : 2.5)
      blob(
        dirt,
        u(i) + Math.cos(angle) * offset,
        v(i) + Math.sin(angle) * offset,
        stain ? 1.5 + Math.random() * 1.8 : 0.7 + Math.random() * 0.7,
        stain ? color : n % 2 ? '#695338ba' : '#b7a78ed9',
      )
    }
  })
  dirt.globalCompositeOperation = 'destination-out'
  let changed = true,
    clock = 0,
    nextUpload = 0
  function erase(i: number, kind: number) {
    blob(dirt, u(i), v(i), kind === 2 ? 9 : 5, 'black', 0.83)
    changed = true
  }
  // Rebuild only the fading trail layer at upload time. Stamp each disc
  // independently, including while pivoting in place.
  const marks: { x: number; y: number; time: number; side: number }[] = []
  const last = [-1, -1]
  function stamp(side: number, x: number, z: number) {
    if (!grid.canPaint(x, z)) return
    const px = (x - bounds.minX) * scaleX,
      py = (bounds.maxZ - z) * scaleZ
    const prev = marks[last[side]]
    if (
      prev &&
      clock - prev.time < 0.35 &&
      Math.hypot(px - prev.x, py - prev.y) < 3
    )
      return
    last[side] = marks.length
    marks.push({ x: px, y: py, time: clock, side })
  }
  return {
    get percent() {
      return grid.percent
    },
    get complete() {
      return grid.complete
    },
    update(dt: number, x: number, z: number, yaw: number, mopping: boolean) {
      clock += dt
      grid.sweep(x, z, mopping, erase)
      if (mopping) {
        const sin = Math.sin(yaw),
          cos = Math.cos(yaw)
        for (let side = 0; side < 2; side++) {
          const offset = side ? 0.069 : -0.069
          stamp(
            side,
            x - 0.076 * sin + offset * cos,
            z - 0.076 * cos - offset * sin,
          )
        }
      }
      if (clock < nextUpload || (!changed && !marks.length)) return
      nextUpload = clock + 0.09
      trail.clearRect(0, 0, width, height)
      let count = 0
      last.fill(-1)
      for (const mark of marks) {
        const fade = 1 - (clock - mark.time) / 18
        if (fade <= 0) continue
        marks[count] = mark
        last[mark.side] = count++
        trail.globalAlpha = fade
        trail.beginPath()
        trail.ellipse(
          mark.x,
          mark.y,
          0.063 * scaleX,
          0.063 * scaleZ,
          0,
          0,
          Math.PI * 2,
        )
        trail.fillStyle = '#669cb1'
        trail.fill()
      }
      marks.length = count
      ctx.globalCompositeOperation = 'copy'
      ctx.drawImage(dirt.canvas, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 0.21
      ctx.drawImage(trail.canvas, 0, 0)
      ctx.globalAlpha = 1
      changed = false
      texture.update(true)
    },
    dispose() {
      floor.dispose()
      material.dispose()
      texture.dispose()
    },
  }
}
