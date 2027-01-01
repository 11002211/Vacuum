import type { Aabb2D, HouseLayout, Rect, Doorway } from './types'
import { modernInfo } from './catalog.ts'

function rect(minX: number, maxX: number, minZ: number, maxZ: number) {
  return {
    minX,
    maxX,
    minZ,
    maxZ,
    x: (minX + maxX) / 2,
    z: (minZ + maxZ) / 2,
    w: maxX - minX,
    d: maxZ - minZ,
  }
}
function footprint(x: number, z: number, w: number, d: number) {
  return rect(x - w / 2, x + w / 2, z - d / 2, z + d / 2)
}
export const houseBounds = rect(-6, 6, -4.5, 4.5)
const { minX, maxX, minZ, maxZ } = houseBounds
const south = -0.8,
  north = 0.5
function zone(name: string, bounds: Rect) {
  return { name, ...bounds }
}
export const zones = {
  living: zone('Oturma Odası', rect(minX, -0.5, north, maxZ)),
  foyer: zone('Hol', rect(-0.5, 2, north, maxZ)),
  kitchen: zone('Mutfak', rect(2, maxX, north, maxZ)),
  spine: zone('Hol', rect(minX, maxX, south, north)),
  bedroom: zone('Yatak Odası', rect(minX, -1.2, minZ, south)),
  bath: zone('Banyo', rect(-1.2, 1.6, minZ, south)),
  kids: zone('Çocuk Odası', rect(1.6, maxX, minZ, south)),
}
const roomZones = Object.values(zones)
const { living, foyer, kitchen, bedroom, bath, kids } = zones
const thickness = 0.1
function door(room: typeof living, x: number, width: number): Doorway {
  const z = room.minZ === north ? north + thickness / 2 : south - thickness / 2
  const opening = footprint(x, z, width, thickness)
  return {
    ...opening,
    room,
    returnWaypoints: [
      { x: opening.x, z: opening.z + (room.minZ === north ? 0.35 : -0.35) },
      { x: opening.x, z: zones.spine.z },
    ],
  }
}
export const doorways = [
  door(living, -2.07, 1.38),
  door(kitchen, 3.65, 1.32),
  door(bedroom, -3, 1.24),
  door(bath, 0.27, 1.12),
  door(kids, 3.43, 1.26),
]
function getCurrentRoomName(x: number, z: number) {
  if (
    doorways.some(
      (d) => x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ,
    )
  )
    return 'Hol'
  return (
    roomZones.find((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ)
      ?.name ?? 'Hol'
  )
}

export const windowPortal = {
  center: { x: living.minX + 1.37, y: 1.51, z: living.maxZ },
  width: 2.1,
  height: 1.58,
  normal: { x: 0, y: 0, z: -1 },
}
const { center, width, height } = windowPortal
const left = center.x - width / 2,
  right = center.x + width / 2
const ceiling = 2.6
function wall(
  bounds: Rect,
  side: 'north' | 'west' | 'south' | 'east' | 'interior',
  top: number,
  base = 0,
) {
  return { ...bounds, side, top, base }
}
// All corridor partitions sit on the room side of the clear spine.
export const wallSegments = [
  wall(rect(minX, left, maxZ, maxZ + thickness), 'north', ceiling),
  wall(rect(right, maxX, maxZ, maxZ + thickness), 'north', ceiling),
  wall(
    rect(left, right, maxZ, maxZ + thickness),
    'north',
    center.y - height / 2,
  ),
  wall(
    rect(left, right, maxZ, maxZ + thickness),
    'north',
    ceiling,
    center.y + height / 2,
  ),
  wall(
    rect(minX - thickness, minX, minZ - thickness, maxZ + thickness),
    'west',
    ceiling,
  ),
  wall(rect(minX, maxX, minZ - thickness, minZ), 'south', 0.4),
  wall(
    rect(maxX, maxX + thickness, minZ - thickness, maxZ + thickness),
    'east',
    0.4,
  ),
  ...[living, foyer, bedroom, bath].map((r) =>
    wall(footprint(r.maxX, r.z, thickness, r.d), 'interior', 0.87),
  ),
  ...doorways.flatMap((d) => [
    wall(rect(d.room.minX, d.minX, d.minZ, d.maxZ), 'interior', 0.46),
    wall(rect(d.maxX, d.room.maxX, d.minZ, d.maxZ), 'interior', 0.46),
  ]),
]
export const stairs = rect(0.9, 1.95, 1.7, 4.3)
export const treadCount = 11
const stationReservedSlot = rect(-0.25, 0.55, maxZ - 0.68, maxZ)
export const sconcePosition = {
  x: living.minX + 0.18,
  y: 1.64,
  z: living.maxZ - 1.12,
}
const sofa = footprint(living.x + 0.53, living.maxZ - 0.91, 2.48, 0.92)
const table = footprint(sofa.x, sofa.z - 1.56, 1.34, 0.69)
const island = footprint(kitchen.x - 0.29, kitchen.z - 0.11, 1.35, 0.72)
const counterDepth = 0.62
const bed = footprint(bedroom.minX + 1.93, minZ + 1.15, 1.82, 2.14)
export const furniture = {
  sofa,
  table,
  lamp: footprint(living.minX + 0.97, living.maxZ - 0.73, 0.42, 0.42),
  console: footprint(living.minX + 0.24, living.minZ + 1.61, 0.44, 1.82),
  fern: footprint(living.minX + 0.3, living.minZ + 0.38, 0.4, 0.4),
  palm: footprint(living.maxX - 0.36, living.maxZ - 0.36, 0.4, 0.4),
  firstStep: rect(
    stairs.minX,
    stairs.maxX,
    stairs.minZ,
    stairs.minZ + stairs.d / treadCount,
  ),
  bench: footprint(foyer.minX + 0.235, 1.14, 0.35, 0.92),
  northRun: rect(kitchen.minX + 0.8, maxX, maxZ - counterDepth, maxZ),
  eastRun: rect(maxX - counterDepth, maxX, north + 0.14, maxZ - counterDepth),
  fridge: rect(kitchen.minX + 0.07, kitchen.minX + 0.79, maxZ - 0.72, maxZ),
  island,
  stoolA: footprint(island.x - 0.36, island.minZ - 0.21, 0.38, 0.38),
  stoolB: footprint(island.x + 0.36, island.minZ - 0.21, 0.38, 0.38),
  bed,
  standA: footprint(bed.minX - 0.34, minZ + 0.38, 0.52, 0.52),
  standB: footprint(bed.maxX + 0.34, minZ + 0.38, 0.52, 0.52),
  wardrobe: footprint(bedroom.maxX - 0.36, minZ + 1.14, 0.58, 2.12),
  single: footprint(kids.maxX - 0.65, minZ + 1.1, 1.07, 2),
  desk: footprint(kids.minX + 0.39, minZ + 1.06, 0.64, 1.55),
  chair: footprint(kids.minX + 1.04, minZ + 1.06, 0.48, 0.48),
  shelf: footprint(kids.maxX - 0.98, kids.maxZ - 0.32, 1.72, 0.4),
  vanity: footprint(bath.minX + 0.34, bath.maxZ - 1, 0.54, 1.13),
  shower: footprint(bath.maxX - 1.04, minZ + 0.66, 0.048, 1.32),
  toilet: footprint(bath.minX + 0.68, minZ + 0.44, 0.43, 0.8),
}
export const rugs = {
  living: footprint(table.x, table.z, 2.76, 1.82),
  mat: footprint(0.22, 2.52, 0.94, 1.32),
  bedroom: footprint(bed.x, bed.z + 0.6, 2.82, 2.36),
  kids: footprint(3.66, -2.25, 1.85, 1.75),
}
const rugFootprints: Aabb2D[] = Object.values(rugs)
function floorHeight(x: number, z: number) {
  return rugFootprints.some(
    (r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ,
  )
    ? 0.004
    : 0
}
const spawnPoint = {
  x: table.x + 0.62,
  z: living.minZ + 0.47,
  yaw: -0.65,
}
const { desk, chair, vanity } = furniture
const overheadZones: Aabb2D[] = [sofa, table, desk, chair, vanity]
function legs(r: Rect, dx: number, dz: number, size: number) {
  return [-dx, dx].flatMap((x) =>
    [-dz, dz].map((z) => footprint(r.x + x, r.z + z, size, size)),
  )
}
// The shoe shelf under the bench leaves only 81 mm of clearance.
const colliders: Aabb2D[] = [
  ...wallSegments.filter((w) => w.base === 0),
  ...Object.values(furniture).filter((r) => !overheadZones.includes(r)),
  ...legs(sofa, 1.09, 0.34, 0.08),
  ...legs(table, 0.56, 0.24, 0.07),
  ...legs(chair, 0.19, 0.19, 0.06),
  ...[-1, 1].map((side) =>
    footprint(
      desk.x,
      desk.z + side * (desk.d / 2 - 0.08),
      desk.w - 0.07,
      0.063,
    ),
  ),
]

const cameraWallColliders: Aabb2D[] = [
  ...wallSegments.filter((w) => w.base === 0),
  furniture.fridge,
  furniture.wardrobe,
  furniture.northRun,
  furniture.eastRun,
  // Include the brass sconce projection in its host wall.
  rect(minX, minX + 0.18, sconcePosition.z - 0.08, sconcePosition.z + 0.08),
]
const dropOffZone = { x: 1.35, z: 1, radius: 0.3 }
const dockApproach = {
  x: stationReservedSlot.x,
  z: stationReservedSlot.minZ - 0.32,
}
const obstacleSpawns = [
  { id: 1, kind: 'remote', x: -2.48, z: 1.33, yaw: 0.56 },
  { id: 2, kind: 'slipper', x: -4.66, z: 2.25, yaw: -0.7 },
  { id: 3, kind: 'coil', x: 1.26, z: -0.17, yaw: 0.3 },
  { id: 4, kind: 'cup', x: 4.91, z: 2.07, yaw: -0.25 },
  { id: 5, kind: 'box', x: 2.52, z: 3.25, yaw: 0.32 },
  { id: 6, kind: 'sock', x: -3.7, z: -1.47, yaw: -0.45 },
  { id: 7, kind: 'cloth', x: 0.22, z: -2.65, yaw: 1.2 },
  { id: 8, kind: 'block', x: 3.83, z: -2.12, yaw: -0.3 },
] as const

function spill(room: string, footprint: Rect, radius: number) {
  return { x: footprint.x, z: footprint.z, room, footprint, radius }
}

export const modernLayout: HouseLayout = {
  ...modernInfo,
  houseBounds,
  roomZones,
  doorways,
  getCurrentRoomName,
  windowPortal,
  wallSegments,
  rugFootprints,
  floorHeight,
  spawnPoint,
  stationReservedSlot,
  dockPose: { x: 0.15, z: 3.98, yaw: Math.PI },
  dockApproach,
  dropOffZone,
  colliders,
  overheadZones,
  cameraWallColliders,
  directApproachZone: rect(-0.05, 0.85, 1.65, maxZ),
  returnWaypoints: [{ x: dockApproach.x, z: zones.spine.z }],
  sconcePosition,
  lampPosition: { x: furniture.lamp.x, y: 1.48, z: furniture.lamp.z },
  roomFixturePositions: Object.fromEntries(
    [zones.spine, kitchen, bath, bedroom, kids].map(({ name, x, z }) => [
      name,
      { x, z },
    ]),
  ),
  shaftMask: { minX: sofa.minX, minZ: sofa.minZ },
  tileRooms: [kitchen.name, bath.name],
  windowRooms: [living.name],
  hallRooms: [foyer.name],
  spillZones: [
    spill(kitchen.name, furniture.northRun, 0.8),
    spill(kitchen.name, furniture.eastRun, 0.8),
    spill(living.name, table, 1.05),
  ],
  obstacleSpawns,
}
