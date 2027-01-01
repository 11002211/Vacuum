// All layout coordinates are world-space metres, independent of Babylon.
export interface Point {
  x: number
  z: number
}
export interface Pose extends Point {
  yaw: number
}
export interface Position extends Point {
  y: number
}
export interface Aabb2D {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}
export interface Rect extends Aabb2D, Point {
  w: number
  d: number
}
export interface Zone extends Rect {
  name: string
}
export interface Doorway extends Rect {
  room: Zone
  // Ordered stops from the room interior to its shared corridor.
  returnWaypoints?: Point[]
}
export interface WallSegment extends Rect {
  side: 'north' | 'west' | 'south' | 'east' | 'interior'
  base: number
  top: number
}
export interface Portal {
  center: Position
  width: number
  height: number
  normal: Position
}
export interface ObstacleSpawn extends Pose {
  id: number
  kind:
    'remote' | 'slipper' | 'coil' | 'cup' | 'box' | 'sock' | 'cloth' | 'block'
}
export interface SpillZone extends Point {
  radius: number
  // For long counters the radius extends from the edge instead of the center.
  footprint?: Aabb2D
  room?: string
}
export interface MapInfo {
  id: string
  name: string
  subtitle: string
}
export interface HouseLayout extends MapInfo {
  houseBounds: Rect
  roomZones: Zone[]
  doorways: Doorway[]
  getCurrentRoomName(x: number, z: number): string
  windowPortal: Portal
  wallSegments: WallSegment[]
  rugFootprints: Aabb2D[]
  floorHeight(x: number, z: number): number
  spawnPoint: Pose
  stationReservedSlot: Rect
  dockPose: Pose
  dockApproach: Point
  dropOffZone: Point & { radius: number }
  colliders: Aabb2D[]
  overheadZones: Aabb2D[]
  cameraWallColliders: Aabb2D[]
  returnWaypoints?: Point[]
  directApproachZone?: Aabb2D
  sconcePosition: Position
  lampPosition: Position
  roomFixturePositions: Record<string, Point>
  shaftMask?: Pick<Aabb2D, 'minX' | 'minZ'>
  lightingTheme?: {
    sunTint?: string
    skyTint?: string
    lampColor?: string
    envScale?: number
  }
  tileRooms: string[]
  windowRooms: string[]
  hallRooms: string[]
  spillZones: SpillZone[]
  obstacleSpawns: readonly ObstacleSpawn[]
}
