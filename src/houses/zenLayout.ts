import { zenInfo } from './catalog.ts'
import type { HouseLayout, Rect, WallSegment, Zone } from './types'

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
const houseBounds = rect(-5.4, 5.4, -4.4, 4.4)
export const garden = rect(-1.65, 1.65, -1.45, 1.45)
const { minX: west, maxX: east, minZ: south, maxZ: north } = houseBounds
const { minX: left, maxX: right, minZ: front, maxZ: back } = garden
const gallery = { name: 'Engawa', ...rect(left, east, back, north) }
const tea = { name: 'Çay Odası', ...rect(west, left, front, north) }
const entry = { name: 'Genkan', ...rect(right, east, front, back) }
const galley = { name: 'Mutfak Köşesi', ...rect(west, 0, south, front) }
const bath = { name: 'Onsen Banyo', ...rect(0, east, south, front) }
const roomZones = [gallery, tea, entry, galley, bath]

const windowPortal = {
  center: { x: 0.65, y: 1.33, z: north },
  width: 3.8,
  height: 2.14,
  normal: { x: 0, y: 0, z: -1 },
}
const { center, width, height } = windowPortal
const a = center.x - width / 2,
  b = center.x + width / 2
function wall(
  side: WallSegment['side'],
  area: Rect,
  top = 2.6,
  base = 0,
): WallSegment {
  return { ...area, side, base, top }
}
const wallSegments = [
  wall('north', rect(west, a, north, north + 0.12)),
  wall('north', rect(b, east, north, north + 0.12)),
  wall('north', rect(a, b, north, north + 0.12), center.y - height / 2),
  wall('north', rect(a, b, north, north + 0.12), 2.6, center.y + height / 2),
  wall('west', rect(west - 0.12, west, south, north + 0.12)),
  wall('south', rect(west, east, south - 0.12, south), 0.4),
  wall('east', rect(east, east + 0.12, south - 0.12, north + 0.12), 0.4),
]
// Each partition is split at its sliding opening. The short returns stay low.
function partition(
  room: Zone,
  vertical: boolean,
  axis: number,
  start: number,
  end: number,
  lo: number,
  hi: number,
) {
  const strip = (u: number, v: number) =>
    vertical
      ? rect(axis - 0.05, axis + 0.05, u, v)
      : rect(u, v, axis - 0.05, axis + 0.05)
  for (const section of [strip(start, lo), strip(hi, end)])
    wallSegments.push(
      wall(
        'interior',
        section,
        Math.max(section.w, section.d) > 0.8 ? 1.86 : 0.38,
      ),
    )
  return { room, ...strip(lo, hi) }
}
const doorways = [
  partition(gallery, true, left, back, north, 2.08, 3.62),
  partition(entry, false, back, right, east, 2.19, 3.82),
  partition(bath, false, front, right, east, 2.19, 3.82),
  partition(galley, true, 0, south, front, -3.55, -2.08),
  partition(tea, false, front, west, left, -3.76, -2.18),
]
function raised(top: Rect) {
  const legs = [top.minX + 0.092, top.maxX - 0.092].flatMap((x) =>
    [top.minZ + 0.092, top.maxZ - 0.092].map((z) =>
      rect(x - 0.032, x + 0.032, z - 0.032, z + 0.032),
    ),
  )
  return { ...top, legs }
}
export const zenFurniture = {
  tatami: rect(-5.14, -2.86, -0.66, 3.5),
  table: raised(rect(-4.61, -3.39, 1.03, 1.81)),
  cushions: [rect(-4.29, -3.71, 0.32, 0.9), rect(-4.29, -3.71, 1.94, 2.52)],
  bench: raised(rect(4.02, 5.25, -1.32, -0.77)),
  counter: rect(-5.27, -4.63, -4.28, -1.59),
  tub: rect(3.38, 5.19, -4.19, -3.09),
  mat: rect(3.74, 4.83, -2.96, -2.39),
}
const { tatami, table, cushions, bench, counter, tub, mat } = zenFurniture
const contains = (r: Rect, x: number, z: number) =>
  x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ
const walls = wallSegments.filter((w) => w.base === 0)
const slot = { ...rect(east - 0.68, east, 0.1, 0.9), w: 0.68, d: 0.8 }
export const zenLayout: HouseLayout = {
  ...zenInfo,
  houseBounds,
  roomZones,
  doorways,
  windowPortal,
  wallSegments,
  getCurrentRoomName(x, z) {
    if (contains(garden, x, z)) return ''
    return roomZones.find((r) => contains(r, x, z))?.name ?? ''
  },
  floorHeight: (x, z) =>
    contains(tatami, x, z) || contains(mat, x, z) ? 0.006 : 0,
  rugFootprints: [tatami, mat],
  colliders: [
    garden,
    ...walls,
    ...table.legs,
    ...bench.legs,
    ...cushions,
    counter,
    tub,
  ],
  cameraWallColliders: [garden, ...walls, counter, tub],
  overheadZones: [table, bench],
  spawnPoint: { x: -2.29, z: 0.12, yaw: -0.62 },
  stationReservedSlot: slot,
  dockPose: { x: slot.maxX - 0.52, z: slot.z, yaw: -Math.PI / 2 },
  dockApproach: { x: slot.maxX - 1, z: slot.z },
  dropOffZone: { x: 2.22, z: -0.49, radius: 0.3 },
  windowRooms: [gallery.name],
  hallRooms: [tea.name, entry.name],
  tileRooms: [galley.name, bath.name],
  roomFixturePositions: {
    [tea.name]: { x: table.x, z: table.z },
    [entry.name]: { x: 3.42, z: 0 },
    [galley.name]: { x: -2.7, z: -2.92 },
    [bath.name]: { x: 2.67, z: -2.92 },
  },
  lampPosition: { x: 3.37, y: 1.66, z: 4.08 },
  sconcePosition: { x: -5.13, y: 1.42, z: 3.8 },
  spillZones: [
    {
      x: counter.x,
      z: counter.z,
      footprint: counter,
      radius: 0.84,
      room: galley.name,
    },
    { x: table.x, z: table.z, radius: 1.64, room: tea.name },
  ],
  lightingTheme: {
    sunTint: '#fff2d5',
    skyTint: '#dfedff',
    lampColor: '#ffbb70',
    envScale: 1.06,
  },
  obstacleSpawns: [
    { id: 1, kind: 'remote', x: -3.07, z: 2.9, yaw: 0.35 },
    { id: 2, kind: 'cloth', x: -4.34, z: -0.82, yaw: -0.7 },
    { id: 3, kind: 'cup', x: 0.44, z: 3.26, yaw: 0.26 },
    { id: 4, kind: 'coil', x: 4.45, z: 2.42, yaw: -0.3 },
    { id: 5, kind: 'slipper', x: 3.33, z: -0.66, yaw: 0.77 },
    { id: 6, kind: 'box', x: -3.74, z: -3.54, yaw: 0.23 },
    { id: 7, kind: 'block', x: -1.24, z: -2.43, yaw: 1.12 },
    { id: 8, kind: 'sock', x: 1.62, z: -3.68, yaw: -0.43 },
  ],
}
