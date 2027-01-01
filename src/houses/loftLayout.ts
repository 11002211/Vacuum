import { loftInfo } from './catalog.ts'
import type { HouseLayout, Rect, WallSegment } from './types'

function rect(minX: number, maxX: number, minZ: number, maxZ: number): Rect {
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

const houseBounds = rect(-5.5, 5.5, -4.5, 4.5)
const cutout = rect(1, 5.5, 0.5, 4.5)
const lounge = { name: 'Şömine Salonu', ...rect(-5.5, 1, 0.5, 4.5) }
const studio = { name: 'Atölye', ...rect(-5.5, -1.6, -1.8, 0.5) }
const entry = { name: 'Antre', ...rect(-5.5, -1.6, -4.5, -1.8) }
const kitchen = { name: 'Demir Mutfak', ...rect(-1.6, 2.5, -4.5, 0.5) }
const bath = { name: 'Taş Banyo', ...rect(2.5, 5.5, -4.5, 0.5) }
const roomZones = [lounge, studio, entry, kitchen, bath]
const doorways = [
  { room: lounge, ...rect(-4.1, -2.5, 0.44, 0.56) },
  { room: entry, ...rect(-4.05, -2.6, -1.86, -1.74) },
  { room: kitchen, ...rect(-1.66, -1.54, -1.32, -0.02) },
  { room: bath, ...rect(2.44, 2.56, -1.65, -0.4) },
]
const windowPortal = {
  center: { x: -2.65, y: 1.45, z: 4.5 },
  width: 2.8,
  height: 2.0,
  normal: { x: 0, y: 0, z: -1 },
}
function wall(
  side: WallSegment['side'],
  area: Rect,
  top = 2.6,
  base = 0,
): WallSegment {
  return { ...area, side, base, top }
}
const { center, width, height } = windowPortal
const left = center.x - width / 2,
  right = center.x + width / 2
const opening = rect(left, right, 4.5, 4.62)
const [salon, hall, cook, wash] = doorways
const wallSegments = [
  wall('north', rect(-5.5, left, 4.5, 4.62)),
  wall('north', rect(right, 1, 4.5, 4.62)),
  wall('north', opening, center.y - height / 2),
  wall('north', opening, 2.6, center.y + height / 2),
  wall('west', rect(-5.62, -5.5, -4.5, 4.62)),
  wall('south', rect(-5.5, 5.5, -4.62, -4.5), 0.4),
  wall('east', rect(5.5, 5.62, -4.62, 0.5), 0.4),
  // Both returns of the missing corner have a finished exterior face.
  wall('east', rect(1, 1.12, 0.62, 4.62), 0.55),
  wall('north', rect(1, 5.62, 0.5, 0.62)),
  wall('interior', rect(-5.5, salon.minX, 0.44, 0.56), 0.65),
  wall('interior', rect(salon.maxX, 1, 0.44, 0.56), 0.65),
  wall('interior', rect(-5.5, hall.minX, -1.86, -1.74), 0.58),
  wall('interior', rect(hall.maxX, -1.66, -1.86, -1.74), 0.58),
  ...[cook, wash].flatMap((d) => [
    wall('interior', rect(d.minX, d.maxX, -4.5, d.minZ), 0.92),
    wall(
      'interior',
      rect(d.minX, d.maxX, d.maxZ, d === wash ? 0.5 : 0.44),
      0.92,
    ),
  ]),
]
// Share the exact same support footprints between geometry and navigation.
function raised(top: Rect, inset: number, size: number) {
  const legs = [top.minX + inset, top.maxX - inset].flatMap((x) =>
    [top.minZ + inset, top.maxZ - inset].map((z) =>
      rect(x - size / 2, x + size / 2, z - size / 2, z + size / 2),
    ),
  )
  return { ...top, legs }
}
export const loftFurniture = {
  sofa: raised(rect(-5.42, -4.46, 1.32, 3.72), 0.115, 0.085),
  bench: raised(rect(-5.43, -4.67, -1.54, 0.24), 0.09, 0.08),
  dining: raised(rect(-0.41, 1.21, -2.63, -1.79), 0.1, 0.07),
  vanity: raised(rect(3.05, 4.72, -0.13, 0.48), 0.08, 0.055),
  trunk: rect(-3.6, -2.88, 1.91, 3.13),
  hearth: rect(-0.93, 0.77, 3.75, 4.5),
  shelf: rect(-2.39, -1.72, -1.73, -1.4),
  counter: rect(-1.48, 2.38, -4.48, -3.86),
  stools: [rect(-0.22, 0.12, -3.11, -2.77), rect(0.69, 1.03, -3.11, -2.77)],
  tub: rect(4.45, 5.36, -4.22, -2.32),
  rug: rect(-4.4, -2.02, 1.1, 3.94),
}
const {
  sofa,
  bench,
  dining,
  vanity,
  trunk,
  hearth,
  shelf,
  counter,
  stools,
  tub,
  rug,
} = loftFurniture
export const raisedFurniture = [sofa, bench, dining, vanity]
const walls = [cutout, ...wallSegments.filter((s) => s.base === 0)]
const contains = (b: Rect, x: number, z: number) =>
  x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ

export const loftLayout: HouseLayout = {
  ...loftInfo,
  houseBounds,
  roomZones,
  doorways,
  wallSegments,
  windowPortal,
  getCurrentRoomName(x, z) {
    if (contains(cutout, x, z)) return ''
    return roomZones.find((b) => contains(b, x, z))?.name ?? ''
  },
  rugFootprints: [rug],
  floorHeight: (x, z) => (contains(rug, x, z) ? 0.005 : 0),
  colliders: [
    ...walls,
    hearth,
    shelf,
    counter,
    tub,
    trunk,
    ...stools,
    ...raisedFurniture.flatMap((b) => b.legs),
  ],
  overheadZones: raisedFurniture,
  cameraWallColliders: [...walls, hearth, shelf, counter],
  spawnPoint: { x: -1.66, z: 1.35, yaw: -0.24 },
  stationReservedSlot: rect(-5.05, -4.25, -4.5, -3.82),
  dockPose: { x: -4.65, z: -3.98, yaw: 0 },
  dockApproach: { x: -4.65, z: -3.5 },
  dropOffZone: { x: -2.39, z: -3.24, radius: 0.3 },
  lampPosition: { x: hearth.x, y: 0.5, z: hearth.minZ - 0.09 },
  sconcePosition: { x: -5.23, y: 1.55, z: 2.52 },
  roomFixturePositions: {
    [studio.name]: { x: -3.35, z: -0.65 },
    [entry.name]: { x: -3.6, z: -3.15 },
    [kitchen.name]: { x: dining.x, z: dining.z },
    [bath.name]: { x: 4, z: -1.75 },
  },
  lightingTheme: { skyTint: '#a9ceff', lampColor: '#ff9c4a', envScale: 0.84 },
  windowRooms: [lounge.name],
  tileRooms: [kitchen.name, bath.name],
  hallRooms: [studio.name, entry.name],
  spillZones: [
    { x: dining.x, z: dining.z, radius: 1 },
    {
      x: counter.x,
      z: counter.z,
      footprint: counter,
      radius: 0.72,
      room: kitchen.name,
    },
  ],
  obstacleSpawns: [
    { id: 1, kind: 'remote', x: -3.98, z: 1.62, yaw: 0.4 },
    { id: 2, kind: 'slipper', x: -1.35, z: 3.17, yaw: -0.8 },
    { id: 3, kind: 'coil', x: -4.15, z: -0.42, yaw: -0.3 },
    { id: 4, kind: 'box', x: -2.21, z: -0.97, yaw: 0.2 },
    { id: 5, kind: 'sock', x: -3.38, z: -3.68, yaw: 1.3 },
    { id: 6, kind: 'cup', x: 0.76, z: -0.65, yaw: 0.8 },
    { id: 7, kind: 'block', x: 1.84, z: -3.24, yaw: -0.2 },
    { id: 8, kind: 'cloth', x: 3.42, z: -2.64, yaw: 0.55 },
  ],
}
