import type { Scene } from '@babylonjs/core/scene'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Material } from '@babylonjs/core/Materials/material'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import {
  houseBounds as bounds,
  colliders,
  dropOffZone as zone,
  rugFootprints,
  spawnPoint,
} from '../houses/houseLayout'

const columns = 128,
  rows = 96,
  pixels = 4,
  cell = bounds.w / columns
const col = (x: number) => Math.floor((x - bounds.minX) / cell)
// CreateGround puts V=1 at maxZ; invertY uploads canvas row zero there.
const row = (z: number) => Math.floor((bounds.maxZ - z) / cell)
const worldX = (i: number) => bounds.minX + ((i % columns) + 0.5) * cell
const worldZ = (i: number) =>
  bounds.maxZ - (Math.floor(i / columns) + 0.5) * cell
const lifetime = 18

export function createCleaningMap(scene: Scene, radius: number) {
  const texture = new DynamicTexture(
    'floor traces',
    { width: columns * pixels, height: rows * pixels },
    scene,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  texture.hasAlpha = true
  texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE
  const ctx = texture.getContext()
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
  floor.position.y = 0.006
  floor.isPickable = false
  floor.receiveShadows = false
  const size = rows * columns
  const walkable = new Uint8Array(size),
    reachable = new Uint8Array(size)
  const allowed = new Uint8Array(size),
    dust = new Uint8Array(size)
  const wetUntil = new Float32Array(size)
  const wet = new Set<number>(),
    dirty = new Set<number>()
  let total = 0,
    cleared = 0,
    clock = 0,
    nextUpload = 0
  for (let i = 0; i < size; i++) {
    const x = worldX(i),
      z = worldZ(i)
    if (
      colliders.some(
        (b) =>
          Math.hypot(
            Math.max(b.minX - x, 0, x - b.maxX),
            Math.max(b.minZ - z, 0, z - b.maxZ),
          ) < radius,
      )
    )
      continue
    walkable[i] = 1
  }
  // Flood through rugs and the delivery area but never paint them.
  const queue = [row(spawnPoint.z) * columns + col(spawnPoint.x)]
  reachable[queue[0]] = 1
  for (const i of queue) {
    for (const j of [i - 1, i + 1, i - columns, i + columns]) {
      if (walkable[j] && !reachable[j]) {
        reachable[j] = 1
        queue.push(j)
      }
    }
    const x = worldX(i),
      z = worldZ(i)
    if (
      Math.hypot(x - zone.x, z - zone.z) < zone.radius + cell * 0.71 ||
      rugFootprints.some(
        (b) =>
          x > b.minX - cell / 2 &&
          x < b.maxX + cell / 2 &&
          z > b.minZ - cell / 2 &&
          z < b.maxZ + cell / 2,
      )
    )
      continue
    allowed[i] = 1
    if (Math.random() < 0.34) {
      dust[i] = 1
      total++
      const u = (i % columns) * pixels,
        v = Math.floor(i / columns) * pixels
      ctx.fillStyle = 'rgba(75,44,17,.54)'
      ctx.fillRect(
        u + Math.floor(Math.random() * 3),
        v + Math.floor(Math.random() * 3),
        1.35,
        1.2,
      )
      ctx.fillStyle = 'rgba(162,112,55,.54)'
      ctx.fillRect(u + 2, v + 3, 1, 1)
    }
  }
  texture.update(true)
  return {
    get percent() {
      return total === 0 || cleared === total
        ? 100
        : Math.floor((100 * cleared) / total)
    },
    update(dt: number, x: number, z: number, yaw: number, mopping: boolean) {
      clock += dt
      const cx = col(x),
        cy = row(z),
        sin = Math.sin(yaw),
        cos = Math.cos(yaw)
      for (let j = Math.max(0, cy - 3); j <= Math.min(rows - 1, cy + 3); j++) {
        for (
          let k = Math.max(0, cx - 3);
          k <= Math.min(columns - 1, cx + 3);
          k++
        ) {
          const i = j * columns + k
          if (!allowed[i]) continue
          const dx = worldX(i) - x,
            dz = worldZ(i) - z
          if (dx * dx + dz * dz > radius * radius) continue
          if (dust[i]) {
            dust[i] = 0
            cleared++
            dirty.add(i)
          }
          if (
            mopping &&
            Math.hypot(
              Math.abs(dx * cos - dz * sin) - 0.069,
              dx * sin + dz * cos + 0.076,
            ) < 0.079
          ) {
            wetUntil[i] = clock + lifetime
            wet.add(i)
          }
        }
      }
      if (clock < nextUpload || (!dirty.size && !wet.size)) return
      nextUpload = clock + 0.09
      for (const i of wet) dirty.add(i)
      for (const i of dirty) {
        const u = (i % columns) * pixels,
          v = Math.floor(i / columns) * pixels
        ctx.clearRect(u, v, pixels, pixels)
        const remaining = (wetUntil[i] - clock) / lifetime
        if (remaining <= 0) {
          wet.delete(i)
          continue
        }
        ctx.globalAlpha = Math.min(0.22, 0.22 * remaining)
        ctx.fillStyle = '#669cb1'
        ctx.fillRect(u, v, pixels, pixels)
        ctx.globalAlpha = 1
      }
      dirty.clear()
      texture.update(true)
    },
    dispose() {
      floor.dispose()
      material.dispose()
      texture.dispose()
    },
  }
}
