import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { RobotHandle } from './createRobot'
import { cameraWallColliders, type Aabb2D } from '../houses/houseLayout'
import type { createModernHouse } from '../houses/modernHouse'

const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v))
export function resolveCircle(
  p: { x: number; z: number },
  r: number,
  bounds: Aabb2D,
  boxes: Aabb2D[],
) {
  p.x = clamp(p.x, bounds.minX + r, bounds.maxX - r)
  p.z = clamp(p.z, bounds.minZ + r, bounds.maxZ - r)
  for (const b of boxes) {
    const dx = p.x - clamp(p.x, b.minX, b.maxX)
    const dz = p.z - clamp(p.z, b.minZ, b.maxZ)
    const distance = Math.hypot(dx, dz)
    if (distance >= r) continue
    if (distance > 0) {
      const scale = (r - distance) / distance
      p.x += dx * scale
      p.z += dz * scale
    } else {
      // Recover an embedded center along the closest face.
      const gap = Math.min(
        p.x - b.minX,
        b.maxX - p.x,
        p.z - b.minZ,
        b.maxZ - p.z,
      )
      if (gap === p.x - b.minX) p.x = b.minX - r
      else if (gap === b.maxX - p.x) p.x = b.maxX + r
      else if (gap === p.z - b.minZ) p.z = b.minZ - r
      else p.z = b.maxZ + r
    }
  }
}

// Slab intersection, expressed as a fraction along the finite XZ segment.
export function segmentHit(
  x: number,
  z: number,
  cx: number,
  cz: number,
  b: Aabb2D,
) {
  let near = 0,
    far = 1
  const dx = cx - x,
    dz = cz - z
  if (Math.abs(dx) < 1e-9) {
    if (x < b.minX || x > b.maxX) return Infinity
  } else {
    const a = (b.minX - x) / dx,
      c = (b.maxX - x) / dx
    near = Math.max(near, Math.min(a, c))
    far = Math.min(far, Math.max(a, c))
  }
  if (Math.abs(dz) < 1e-9) {
    if (z < b.minZ || z > b.maxZ) return Infinity
  } else {
    const a = (b.minZ - z) / dz,
      c = (b.maxZ - z) / dz
    near = Math.max(near, Math.min(a, c))
    far = Math.min(far, Math.max(a, c))
  }
  return near <= far ? near : Infinity
}
// Expand in wall-normal space so oblique hits also keep 15 cm of clearance.
const cameraKeepOut = cameraWallColliders.map((b) => ({
  minX: b.minX - 0.15,
  maxX: b.maxX + 0.15,
  minZ: b.minZ - 0.15,
  maxZ: b.maxZ + 0.15,
}))
function clearance(
  x: number,
  z: number,
  ux: number,
  uz: number,
  length: number,
) {
  let safe = length
  for (const b of cameraKeepOut) {
    const hit = segmentHit(x, z, x + ux * length, z + uz * length, b)
    safe = Math.min(safe, hit * length)
  }
  return Math.max(0, safe)
}
export function createController(
  canvas: HTMLCanvasElement,
  robot: RobotHandle,
  room: ReturnType<typeof createModernHouse>,
) {
  const { spawnPoint, houseBounds, colliders } = room
  const p = robot.root.position
  p.set(spawnPoint.x, 0, spawnPoint.z)
  let yaw = spawnPoint.yaw,
    speed = 0,
    turn = 0

  robot.root.rotation.y = yaw
  const target = new Vector3(p.x, 0.1, p.z)
  const camera = new ArcRotateCamera(
    'orbit',
    -Math.PI / 2 - yaw,
    1.05,
    1.12,
    target,
    robot.root.getScene(),
  )
  camera.minZ = 0.018
  camera.maxZ = 35
  camera.inertia = 0.76
  camera.pinchDeltaPercentage = 0.007
  camera.wheelDeltaPercentage = 0.025
  camera.panningSensibility = 0
  camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput')
  camera.attachControl(canvas, true)
  let chase = true,
    dt = 0,
    heading = yaw,
    offset = 0,
    lastAlpha = camera.alpha
  let boom = 1.12,
    back = 0.57,
    look = 0.4,
    wideBeta = 0.74,
    previousBeta = wideBeta
  function setMode(follow: boolean) {
    chase = follow
    camera.lowerRadiusLimit = follow ? 0.16 : 1.8
    camera.upperRadiusLimit = follow ? 1.6 : 13
    camera.lowerBetaLimit = 0.01
    camera.upperBetaLimit = 1.28
    camera.radius = follow ? 1.12 : 4.6
    camera.beta = follow ? 1.05 : wideBeta
    previousBeta = camera.beta
    if (follow) {
      offset = 0
      heading = yaw
      lastAlpha = camera.alpha = -Math.PI / 2 - yaw
    }
  }
  setMode(true)
  // Resolve after Babylon processes drag/pinch, before it computes the view.
  camera.onAfterCheckInputsObservable.add(() => {
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight)
    const portrait = aspect < 1
    if (!chase) {
      const zoom = clamp((camera.radius - 5) / 8, 0, 1)
      const wide = zoom * zoom * (3 - 2 * zoom)
      wideBeta = clamp(wideBeta + camera.beta - previousBeta, 0.35, 1.28)
      const beta = wideBeta * (1 - wide) + 0.38 * wide
      camera.fov =
        (portrait ? 1.13 : 1.02) * (1 - wide) +
        2 * Math.atan(0.71 / Math.min(1, Math.max(0.28, aspect))) * wide
      target.set(
        p.x * (1 - wide),
        Math.min(0.8, camera.radius * 0.23),
        p.z * (1 - wide),
      )
      const ux = Math.cos(camera.alpha),
        uz = Math.sin(camera.alpha)
      const distance = camera.radius * Math.sin(beta)
      // At overview height the eye is above the entire house. At lower
      // elevations lift the orbit over the hit while preserving pinch zoom.
      const safe = clearance(p.x, p.z, ux, uz, distance)
      camera.beta = previousBeta =
        target.y + camera.radius * Math.cos(beta) > 3
          ? beta
          : Math.min(beta, Math.max(0.01, Math.asin(safe / camera.radius)))
      return
    }
    const drag = camera.alpha - lastAlpha
    offset = Math.atan2(Math.sin(offset + drag), Math.cos(offset + drag))
    if (speed > 0.04 && Math.abs(drag) < 0.001) offset *= Math.exp(-2.6 * dt)
    heading += (yaw - heading) * (1 - Math.exp(-12 * dt))
    lastAlpha = camera.alpha = -Math.PI / 2 - heading + offset
    const ux = Math.cos(camera.alpha),
      uz = Math.sin(camera.alpha)
    const blend = 1 - Math.exp(-9 * dt)
    boom += (1.12 + 0.135 * Math.abs(speed) - boom) * blend
    const desired = boom * Math.sin(1.05) - 0.4
    const safe = clearance(p.x, p.z, ux, uz, desired)
    back = Math.min(safe, back + (desired - back) * blend)
    const ahead = Math.min(
      0.4,
      clearance(p.x, p.z, -ux, -uz, 0.4),
      0.08 + back * 0.85,
    )
    look = Math.min(ahead, look + (0.4 - look) * blend)
    target.set(p.x - ux * look, p.y + 0.1, p.z - uz * look)
    const height = boom * Math.cos(1.05)
    camera.beta = Math.atan2(back + look, height)
    camera.radius = Math.hypot(back + look, height)
    camera.fov = (portrait ? 1.24 : 1.09) + 0.12 * (1 - back / desired)
  })
  const motion = { speed: 0, turn: 0 }
  return {
    toggleCamera() {
      setMode(!chase)
      return chase
    },
    update(seconds: number, moveX: number, moveY: number, braking: boolean) {
      dt = seconds
      const blend = 1 - Math.exp(-(braking ? 24 : 11) * dt)
      speed += ((braking ? 0 : moveY * 1.15) - speed) * blend
      turn += ((braking ? 0 : moveX * 3) - turn) * blend
      if (braking && Math.abs(speed) < 0.001) speed = 0
      yaw += turn * dt
      robot.root.rotation.y = yaw
      const steps = Math.max(
        1,
        Math.ceil(Math.abs(speed * dt) / (robot.radius * 0.2)),
      )
      for (let i = 0; i < steps; i++) {
        p.x += (Math.sin(yaw) * speed * dt) / steps
        p.z += (Math.cos(yaw) * speed * dt) / steps
        resolveCircle(p, robot.radius, houseBounds, colliders)
      }
      p.y = room.floorHeight(p.x, p.z)
      motion.speed = speed
      motion.turn = turn
      return motion
    },
    dispose() {
      camera.detachControl()
      camera.dispose()
    },
  }
}
