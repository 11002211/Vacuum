import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { RobotHandle } from './createRobot'
import type { Station } from '../station/createStation'
import type { Aabb2D, HouseLayout, Point } from '../houses/types'

export type CameraMode = 'Takip' | 'Serbest' | 'Genel' | 'POV'
const nextMode: Record<CameraMode, CameraMode> = {
  Takip: 'Serbest',
  Serbest: 'Genel',
  Genel: 'POV',
  POV: 'Takip',
}

export function shapeInput(v: number) {
  if (Math.abs(v) < 0.08) return 0
  const t = Math.min(1, (Math.abs(v) - 0.08) / (1 - 0.08))
  return Math.sign(v) * t * (0.35 + 0.65 * t)
}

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

// A swept circle hits either a face of the expanded rectangle or a rounded corner.
export function planReturn(
  start: Point,
  r: number,
  boxes: Aabb2D[],
  layout: HouseLayout,
) {
  const { houseBounds: bounds, doorways, dockApproach } = layout
  const margin = r - 1e-7
  const shapes = boxes.map((b) => ({
    horizontal: { ...b, minX: b.minX - margin, maxX: b.maxX + margin },
    vertical: { ...b, minZ: b.minZ - margin, maxZ: b.maxZ + margin },
    corners: [b.minX, b.maxX].flatMap((x) =>
      [b.minZ, b.maxZ].map((z) => ({ x, z })),
    ),
  }))
  function clear(a: Point, b: Point) {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      len2 = dx * dx + dz * dz
    const minX = Math.min(a.x, b.x),
      maxX = Math.max(a.x, b.x)
    const minZ = Math.min(a.z, b.z),
      maxZ = Math.max(a.z, b.z)
    for (const shape of shapes) {
      // Skip distant furniture before testing individual leg faces and corners.
      if (
        shape.horizontal.maxX < minX ||
        shape.horizontal.minX > maxX ||
        shape.vertical.maxZ < minZ ||
        shape.vertical.minZ > maxZ
      )
        continue
      if (
        segmentHit(a.x, a.z, b.x, b.z, shape.horizontal) !== Infinity ||
        segmentHit(a.x, a.z, b.x, b.z, shape.vertical) !== Infinity
      )
        return false
      for (const c of shape.corners) {
        const x = c.x - a.x,
          z = c.z - a.z
        const t = len2 ? clamp((x * dx + z * dz) / len2, 0, 1) : 0
        if ((x - t * dx) ** 2 + (z - t * dz) ** 2 < margin ** 2) return false
      }
    }
    return true
  }
  const inside = (b: Aabb2D) =>
    start.x >= b.minX &&
    start.x <= b.maxX &&
    start.z >= b.minZ &&
    start.z <= b.maxZ
  const stops: Point[] = []
  if (!layout.directApproachZone || !inside(layout.directApproachZone)) {
    const exit = doorways.find((d) => d.returnWaypoints && inside(d.room))
    if (exit?.returnWaypoints) stops.push(...exit.returnWaypoints)
    if (layout.returnWaypoints) stops.push(...layout.returnWaypoints)
  }
  stops.push(dockApproach)
  const path: Point[] = []
  let from = start
  for (const goal of stops) {
    // Use a small visibility graph only when furniture blocks a required leg.
    if (!clear(from, goal)) {
      const pad = r + 0.01
      const corners = boxes
        .flatMap((b) =>
          [b.minX - pad, b.maxX + pad].flatMap((x) =>
            [b.minZ - pad, b.maxZ + pad].map((z) => ({ x, z })),
          ),
        )
        .filter(
          (p) =>
            p.x >= bounds.minX + r &&
            p.x <= bounds.maxX - r &&
            p.z >= bounds.minZ + r &&
            p.z <= bounds.maxZ - r &&
            clear(p, p),
        )
      // A map without prescribed exits can use any clear doorway as a graph node.
      const exits = doorways.filter((d) => !d.returnWaypoints && clear(d, d))
      const nodes = [from, goal, ...corners, ...exits]
      const distance = nodes.map(() => Infinity),
        previous = nodes.map(() => -1)
      distance[0] = 0
      const visited = new Set<number>()
      while (true) {
        let i = -1
        for (let j = 0; j < nodes.length; j++)
          if (!visited.has(j) && distance[j] < (i < 0 ? Infinity : distance[i]))
            i = j
        if (i < 0) return []
        if (i === 1) break
        visited.add(i)
        const a = nodes[i]
        nodes.forEach((b, j) => {
          const cost = distance[i] + Math.hypot(a.x - b.x, a.z - b.z)
          if (cost < distance[j] && clear(a, b)) {
            distance[j] = cost
            previous[j] = i
          }
        })
      }
      const via: Point[] = []
      for (let i = previous[1]; i > 0; i = previous[i]) via.push(nodes[i])
      path.push(...via.reverse())
    }
    path.push(goal)
    from = goal
  }
  return path
}
export function createController(
  canvas: HTMLCanvasElement,
  robot: RobotHandle,
  layout: HouseLayout,
  station: Station,
) {
  const { spawnPoint, houseBounds, cameraWallColliders, dockApproach } = layout
  const colliders = [...layout.colliders, station.collider]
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
  let mode: CameraMode = 'Takip'
  let recenterTimer = 0,
    dt = 0,
    heading = yaw,
    offset = 0,
    lastAlpha = camera.alpha
  let boom = 1.12,
    back = 0.57,
    look = 0.4,
    wideBeta = 0.74,
    previousBeta = wideBeta
  let freeBeta = 0.88
  function setMode(next: CameraMode) {
    mode = next
    camera.inertialAlphaOffset =
      camera.inertialBetaOffset =
      camera.inertialRadiusOffset =
        0
    const settings = {
      Takip: { radius: 1.12, beta: 1.05, minRadius: 0.16, maxRadius: 1.6, minBeta: 0.01, maxBeta: 1.28 },
      Serbest: { radius: 1.8, beta: 0.88, minRadius: 0.65, maxRadius: 4.2, minBeta: 0.22, maxBeta: 1.32 },
      Genel: { radius: 4.6, beta: wideBeta, minRadius: 1.8, maxRadius: 13, minBeta: 0.01, maxBeta: 1.28 },
      POV: { radius: 0.2, beta: 1.5, minRadius: 0.2, maxRadius: 0.2, minBeta: 1.48, maxBeta: 1.54 },
    }[mode]
    camera.lowerRadiusLimit = settings.minRadius
    camera.upperRadiusLimit = settings.maxRadius
    camera.lowerBetaLimit = settings.minBeta
    camera.upperBetaLimit = settings.maxBeta
    camera.radius = settings.radius
    camera.beta = settings.beta
    if (mode === 'Serbest') freeBeta = settings.beta
    previousBeta = camera.beta
    if (mode === 'Takip' || mode === 'POV') {
      offset = recenterTimer = 0
      heading = yaw
      lastAlpha = camera.alpha = -Math.PI / 2 - yaw
    }
  }
  setMode('Takip')
  // Resolve after Babylon processes drag/pinch, before it computes the view.
  camera.onAfterCheckInputsObservable.add(() => {
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight)
    const portrait = aspect < 1
    if (mode === 'POV') {
      const fx = Math.sin(yaw),
        fz = Math.cos(yaw)
      const ahead = clearance(p.x, p.z, fx, fz, 0.36)
      target.set(p.x + fx * ahead, p.y + 0.06, p.z + fz * ahead)
      camera.radius = 0.2
      camera.beta = 1.5
      camera.alpha = -Math.PI / 2 - yaw
      camera.fov = portrait ? 1.24 : 1.12
      return
    }
    if (mode === 'Serbest' || mode === 'Genel') {
      let beta: number
      if (mode === 'Serbest') {
        freeBeta = clamp(freeBeta + camera.beta - previousBeta, 0.22, 1.32)
        beta = freeBeta
        target.set(p.x, p.y + 0.1, p.z)
        camera.fov = portrait ? 1.13 : 1.02
      } else {
        const zoom = clamp((camera.radius - 5) / 8, 0, 1)
        const wide = zoom * zoom * (3 - 2 * zoom)
        wideBeta = clamp(wideBeta + camera.beta - previousBeta, 0.35, 1.28)
        beta = wideBeta * (1 - wide) + 0.38 * wide
        camera.fov =
          (portrait ? 1.13 : 1.02) * (1 - wide) +
          2 * Math.atan(0.71 / Math.min(1, Math.max(0.28, aspect))) * wide
        target.set(
          p.x * (1 - wide) + houseBounds.x * wide,
          Math.min(0.8, camera.radius * 0.23),
          p.z * (1 - wide) + houseBounds.z * wide,
        )
      }
      const ux = Math.cos(camera.alpha),
        uz = Math.sin(camera.alpha)
      const distance = camera.radius * Math.sin(beta)
      // At overview height the eye is above the entire house. At lower
      // elevations lift the orbit over the hit while preserving pinch zoom.
      const safe = clearance(p.x, p.z, ux, uz, distance)
      camera.beta =
        target.y + camera.radius * Math.cos(beta) > 3
          ? beta
          : Math.min(beta, Math.max(0.01, Math.asin(safe / camera.radius)))
      // Babylon reapplies the orbit input limit before the next frame.
      previousBeta = Math.max(camera.lowerBetaLimit ?? 0, camera.beta)
      return
    }
    const drag = camera.alpha - lastAlpha
    offset = Math.atan2(Math.sin(offset + drag), Math.cos(offset + drag))
    if (Math.abs(drag) >= 0.001) recenterTimer = 3.5
    else recenterTimer = Math.max(0, recenterTimer - dt)
    if (speed > 0.04 && recenterTimer <= 0) offset *= Math.exp(-1.1 * dt)
    heading += (yaw - heading) * (1 - Math.exp(-4.6 * dt))
    lastAlpha = camera.alpha = -Math.PI / 2 - heading + offset
    const ux = Math.cos(camera.alpha),
      uz = Math.sin(camera.alpha)
    const blend = 1 - Math.exp(-5.2 * dt)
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
  let route: Point[] = []
  function driveRoute() {
    const next = route[0]
    const reverse = next === station.dockPose
    const dx = next.x - p.x,
      dz = next.z - p.z
    const distance = Math.hypot(dx, dz)
    speed = turn = 0
    if (distance < 1e-7) {
      route.shift()
      if (reverse) station.startMaintenance()
      else if (!route.length) station.undock()
      return
    }
    const angle = (reverse ? station.dockPose.yaw : Math.atan2(dx, dz)) - yaw
    const delta = Math.atan2(Math.sin(angle), Math.cos(angle))
    turn = clamp(delta / dt, -3, 3)
    yaw += turn * dt
    if (Math.abs(delta) > 3 * dt) return
    if (reverse) {
      // Canonicalize the dock heading without winding the chase camera.
      heading += station.dockPose.yaw - yaw
      yaw = station.dockPose.yaw
    }
    const limit = (reverse ? 0.32 : 1.05) * station.speedScale
    const step = Math.min(distance, dt * limit, dt * Math.sqrt(3 * distance))
    speed = ((reverse ? -1 : 1) * step) / dt
    p.x += (dx * step) / distance
    p.z += (dz * step) / distance
    resolveCircle(p, robot.radius, houseBounds, colliders)
  }
  return {
    dock() {
      if (station.depleted || route.length) return
      if (station.docked) {
        station.undock()
        route = [dockApproach]
      } else {
        route = planReturn(p, robot.radius, colliders, layout)
        if (!route.length) return
        route.push(station.dockPose)
      }
      station.startReturn()
      speed = turn = 0
    },
    toggleCamera(): CameraMode {
      setMode(nextMode[mode])
      return mode
    },
    update(seconds: number, moveX: number, moveY: number, braking: boolean) {
      dt = clamp(seconds, 0, 0.05)
      if (station.depleted) {
        route.length = 0
        if (station.state === 'Dönüyor') station.undock()
        speed = turn = motion.speed = motion.turn = 0
        return motion
      }
      if (!dt) return motion
      moveX = shapeInput(moveX)
      moveY = shapeInput(moveY)
      if ((moveX || moveY) && (route.length || station.docked)) {
        route = []
        station.undock()
        speed = turn = 0
      }
      if (route.length) driveRoute()
      else if (!station.docked) {
        const blend = 1 - Math.exp(-(braking ? 24 : 6.5) * dt)
        speed +=
          ((braking ? 0 : moveY * 1.15 * station.speedScale) - speed) * blend
        turn += ((braking ? 0 : moveX * 2.2) - turn) * blend
        if (braking && Math.abs(speed) < 0.001) speed = 0
        yaw += turn * dt
        const steps = Math.max(
          1,
          Math.ceil(Math.abs(speed * dt) / (robot.radius * 0.2)),
        )
        for (let i = 0; i < steps; i++) {
          p.x += (Math.sin(yaw) * speed * dt) / steps
          p.z += (Math.cos(yaw) * speed * dt) / steps
          resolveCircle(p, robot.radius, houseBounds, colliders)
        }
      }
      robot.root.rotation.y = yaw
      p.y = Math.max(station.rampHeight(p), layout.floorHeight(p.x, p.z))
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
