import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { RobotHandle } from './createRobot'
import type { Aabb2D } from '../houses/houseLayout'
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
  const target = new Vector3(p.x, 0.65, p.z)
  const camera = new ArcRotateCamera(
    'orbit',
    -1.58,
    1.22,
    3.45,
    target,
    robot.root.getScene(),
  )
  camera.minZ = 0.035
  camera.maxZ = 35
  let drivingFov = 1,
    overviewFov = 1
  function frame() {
    const ratio = canvas.clientWidth / Math.max(1, canvas.clientHeight)
    drivingFov = ratio < 1 ? 1.13 : 1.02
    overviewFov = 2 * Math.atan(0.71 / Math.min(1, Math.max(0.28, ratio)))
  }
  frame()
  window.addEventListener('resize', frame)
  camera.lowerRadiusLimit = 1.4
  camera.upperRadiusLimit = 13
  camera.lowerBetaLimit = 0.35
  camera.upperBetaLimit = 1.28
  camera.inertia = 0.76
  camera.pinchDeltaPercentage = 0.007
  camera.wheelDeltaPercentage = 0.025
  camera.panningSensibility = 0
  camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput')
  camera.attachControl(canvas, true)
  let drivingBeta = camera.beta
  return {
    update(dt: number, moveX: number, moveY: number) {
      const blend = 1 - Math.exp(-11 * dt)
      speed += (moveY * 1.15 - speed) * blend
      turn += (moveX * 3 - turn) * blend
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
      robot.update(dt, speed, turn)
      const follow = 1 - Math.exp(-6 * dt)
      // Ease toward a centered overhead composition on the last part of the zoom.
      const zoom = clamp((camera.radius - 5) / 8, 0, 1)
      const wide = zoom * zoom * (3 - 2 * zoom)
      camera.fov = drivingFov + (overviewFov - drivingFov) * wide
      if (wide === 0) drivingBeta = camera.beta
      camera.upperBetaLimit = 1.28 - 0.9 * wide
      if (wide > 0) camera.beta = drivingBeta + (0.38 - drivingBeta) * wide
      target.y = Math.min(0.8, camera.radius * 0.23)
      target.x += (p.x * (1 - wide) - target.x) * follow
      target.z += (p.z * (1 - wide) - target.z) * follow
    },
    dispose() {
      window.removeEventListener('resize', frame)
      camera.detachControl()
      camera.dispose()
    },
  }
}
