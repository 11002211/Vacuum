import type { HouseLayout, Aabb2D } from '../houses/types'
export const columns = 128,
  rows = 96
const distance = (x: number, z: number, b: Aabb2D) =>
  Math.hypot(
    Math.max(b.minX - x, 0, x - b.maxX),
    Math.max(b.minZ - z, 0, z - b.maxZ),
  )

export function createCleaningGrid(
  layout: HouseLayout,
  radius: number,
  random = Math.random,
) {
  const {
    houseBounds: bounds,
    colliders,
    dropOffZone,
    rugFootprints,
    stationReservedSlot,
    spawnPoint,
    spillZones,
    tileRooms,
    hallRooms,
  } = layout
  const cellX = bounds.w / columns,
    cellZ = bounds.d / rows
  const cell = Math.max(cellX, cellZ)
  const worldX = (i: number) => bounds.minX + ((i % columns) + 0.5) * cellX
  const worldZ = (i: number) =>
    bounds.maxZ - (Math.floor(i / columns) + 0.5) * cellZ
  const col = (x: number) => Math.floor((x - bounds.minX) / cellX)
  const row = (z: number) => Math.floor((bounds.maxZ - z) / cellZ)
  const range = Math.ceil(radius / Math.min(cellX, cellZ))
  const size = columns * rows
  const clearance = new Float32Array(size)
  const reachable = new Uint8Array(size)
  const allowed = new Uint8Array(size)
  const dirt = new Uint8Array(size)
  const stains: ('mud' | 'water' | 'spill' | undefined)[] = new Array(size)
  for (let i = 0; i < size; i++) {
    const x = worldX(i),
      z = worldZ(i)
    let gap = Math.min(
      x - bounds.minX,
      bounds.maxX - x,
      z - bounds.minZ,
      bounds.maxZ - z,
    )
    for (const b of colliders) gap = Math.min(gap, distance(x, z, b))
    clearance[i] = gap
  }
  function nearWet(i: number) {
    for (let j = i - columns; j <= i + columns; j += columns) {
      if (dirt[j - 1] === 2 || dirt[j] === 2 || dirt[j + 1] === 2) return true
    }
    return false
  }
  const queue = [row(spawnPoint.z) * columns + col(spawnPoint.x)]
  reachable[queue[0]] = 1
  let total = 0,
    remaining = 0
  // Flood at chassis clearance. The stricter dirt margin must not close narrow passages.
  for (const i of queue) {
    for (const j of [i - 1, i + 1, i - columns, i + columns]) {
      if (clearance[j] >= radius && !reachable[j]) {
        reachable[j] = 1
        queue.push(j)
      }
    }
    const x = worldX(i),
      z = worldZ(i)
    if (
      clearance[i] < radius + 0.04 ||
      distance(x, z, stationReservedSlot) < radius + 0.04 ||
      Math.hypot(x - dropOffZone.x, z - dropOffZone.z) <
        dropOffZone.radius + cell ||
      rugFootprints.some((b) => distance(x, z, b) < cell)
    )
      continue
    allowed[i] = 1
    const room = layout.getCurrentRoomName(x, z)
    const spill = spillZones.some((zone) => {
      if (zone.room !== undefined && room !== zone.room) return false
      const gap = zone.footprint
        ? distance(x, z, zone.footprint)
        : Math.hypot(x - zone.x, z - zone.z)
      return gap < zone.radius
    })
    const stain = spill
      ? 'spill'
      : hallRooms.includes(room)
        ? 'mud'
        : tileRooms.includes(room)
          ? 'water'
          : undefined
    if (stain && !nearWet(i) && random() < (spill ? 0.085 : 0.034)) {
      stains[i] = stain
      dirt[i] = 2
      total++
    }
  }
  // Leave one cell around larger wet stains so dry erasers cannot cut into them.
  for (const i of queue) {
    if (!allowed[i] || dirt[i]) continue
    if (!nearWet(i) && random() < (clearance[i] < 0.44 ? 0.36 : 0.115)) {
      dirt[i] = 1
      total++
    }
  }
  remaining = total
  const threshold = Math.max(2, Math.ceil(total * 0.015))
  return {
    worldX,
    worldZ,
    dirt,
    stains,
    total,
    get remaining() {
      return remaining
    },
    get complete() {
      return remaining <= threshold
    },
    get percent() {
      return remaining <= threshold
        ? 100
        : Math.floor((100 * (total - remaining)) / total)
    },
    canPaint(x: number, z: number) {
      const cx = col(x),
        cy = row(z)
      return (
        cx >= 0 &&
        cx < columns &&
        cy >= 0 &&
        cy < rows &&
        allowed[cy * columns + cx] === 1
      )
    },
    sweep(
      x: number,
      z: number,
      wet: boolean,
      erase?: (i: number, kind: number) => void,
    ) {
      const cx = col(x),
        cy = row(z)
      for (
        let j = Math.max(0, cy - range);
        j <= Math.min(rows - 1, cy + range);
        j++
      ) {
        for (
          let k = Math.max(0, cx - range);
          k <= Math.min(columns - 1, cx + range);
          k++
        ) {
          const i = j * columns + k
          if (!dirt[i] || (!wet && dirt[i] === 2)) continue
          if (Math.hypot(worldX(i) - x, worldZ(i) - z) > radius) continue
          erase?.(i, dirt[i])
          dirt[i] = 0
          remaining--
        }
      }
    },
  }
}
