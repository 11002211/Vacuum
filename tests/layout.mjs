import assert from 'node:assert/strict'
import { modernLayout, furniture } from '../src/houses/houseLayout.ts'
const {
  houseBounds: bounds,
  roomZones,
  doorways,
  colliders,
  spawnPoint,
  getCurrentRoomName,
  stationReservedSlot,
  obstacleSpawns,
  dropOffZone,
} = modernLayout

const radius = 0.175,
  step = 0.025
for (const { minX, maxX, minZ, maxZ } of colliders) {
  assert([minX, maxX, minZ, maxZ].every(Number.isFinite))
  assert(minX < maxX && minZ < maxZ)
}
for (const d of doorways) {
  assert(d.w >= 1)
  assert.equal(getCurrentRoomName(d.x, d.z), 'Hol')
  for (const b of colliders)
    assert(
      b.maxX <= d.minX ||
        b.minX >= d.maxX ||
        b.minZ >= d.maxZ ||
        b.maxZ <= d.minZ,
    )
}
const { island, stoolA, stoolB } = furniture
for (const a of [island, stoolA, stoolB]) {
  for (const b of colliders) {
    if ([island, stoolA, stoolB].includes(b)) continue
    assert(
      Math.hypot(
        Math.max(0, a.minX - b.maxX, b.minX - a.maxX),
        Math.max(0, a.minZ - b.maxZ, b.minZ - a.maxZ),
      ) >= 0.75,
    )
  }
}
const stride = Math.round(bounds.w / step) + 1
const visited = new Set(),
  rooms = new Set(),
  queue = []
function visit(i, j) {
  const id = j * stride + i
  if (visited.has(id)) return
  const x = bounds.minX + i * step,
    z = bounds.minZ + j * step
  if (
    x < bounds.minX + radius ||
    x > bounds.maxX - radius ||
    z < bounds.minZ + radius ||
    z > bounds.maxZ - radius
  )
    return
  if (
    colliders.some(
      (b) =>
        Math.max(0, b.minX - x, x - b.maxX) ** 2 +
          Math.max(0, b.minZ - z, z - b.maxZ) ** 2 <
        radius ** 2,
    )
  )
    return
  visited.add(id)
  queue.push([i, j])
  rooms.add(getCurrentRoomName(x, z))
}
const index = (v, min) => Math.round((v - min) / step)
visit(index(spawnPoint.x, bounds.minX), index(spawnPoint.z, bounds.minZ))
for (const [i, j] of queue) {
  visit(i + 1, j)
  visit(i - 1, j)
  visit(i, j + 1)
  visit(i, j - 1)
}
assert.deepEqual(rooms, new Set(roomZones.map((r) => r.name)))
assert.equal(rooms.size, 6)
for (const p of [...doorways, stationReservedSlot])
  assert(
    visited.has(index(p.z, bounds.minZ) * stride + index(p.x, bounds.minX)),
  )
console.log(
  [...rooms],
  visited.size,
  'reachable cells',
  colliders.length,
  'valid colliders',
  doorways.map((d) => d.w),
  'door widths',
)
assert.equal(new Set(obstacleSpawns.map((p) => p.id)).size, 8)
assert.equal(obstacleSpawns.length, 8)
assert.equal(getCurrentRoomName(dropOffZone.x, dropOffZone.z), 'Hol')
assert.deepEqual(
  new Set(obstacleSpawns.map((p) => getCurrentRoomName(p.x, p.z))),
  rooms,
)
for (const { x, z } of [...obstacleSpawns, dropOffZone]) {
  const margin = 0.28
  assert(
    x >= bounds.minX + margin &&
      x <= bounds.maxX - margin &&
      z >= bounds.minZ + margin &&
      z <= bounds.maxZ - margin,
  )
  for (const b of colliders)
    assert(
      Math.hypot(
        Math.max(0, b.minX - x, x - b.maxX),
        Math.max(0, b.minZ - z, z - b.maxZ),
      ) >= margin,
      `clearance at ${x},${z}`,
    )
  assert(visited.has(index(z, bounds.minZ) * stride + index(x, bounds.minX)))
}
console.log('8 pickups and Hol drop-off reachable with >= 0.28 m clearance')
