import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Quaternion, Vector3 as V } from '@babylonjs/core/Maths/math.vector'
import type { Materials } from '../core/textures'
import type { RegisterCaster } from '../core/engine'
import { forms } from '../core/forms'
import type { HouseLayout } from '../houses/types'
import type { RobotHandle } from '../robot/createRobot'
import { segmentHit } from '../robot/controller'
import type { Obstacles } from './obstacles'

type Item = Obstacles['items'][number]
type State =
  | 'stowed'
  | 'opening'
  | 'reaching'
  | 'grabbing'
  | 'carrying'
  | 'placing'
  | 'retracting'
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export function createArm(
  robot: RobotHandle,
  m: Materials,
  register: RegisterCaster,
  objects: Obstacles,
  layout: HouseLayout,
) {
  const { colliders, overheadZones, dropOffZone: zone } = layout
  const scene = robot.root.getScene()
  function pivot(name: string, parent: TransformNode, z = 0) {
    const node = new TransformNode(name, scene)
    node.parent = parent
    node.position.z = z
    return node
  }
  const bay = pivot('bayPivot', robot.armMountNode)
  const shoulder = pivot('shoulderPivot', bay)
  shoulder.position.y = 0.062
  const elbow = pivot('elbowPivot', shoulder)
  const wrist = pivot('wristPivot', elbow)
  const roll = pivot('wrist roll', wrist)
  const attach = pivot('gripperAttachNode', roll, 0.105)
  const links = [shoulder, elbow].map((joint, i) => {
    const { tube, lathe } = forms(joint, register)
    const axle = lathe(
      'servo',
      m.brushedMetal,
      0,
      0,
      0,
      [
        [0, -0.018],
        [0.0105, -0.018],
        [0.0145, -0.015],
        [0.0145, 0.015],
        [0.0105, 0.018],
        [0, 0.018],
      ],
      24,
    )
    axle.rotation.z = Math.PI / 2
    tube('axle', m.brass, [new V(-0.02, 0, 0), new V(0.02, 0, 0)], 0.006)
    const link = pivot(i ? 'forearm' : 'upperArm', joint)
    const skin = forms(link, register)
    const casing = skin.lathe(
      'telescopic casing',
      m.mattePolymer,
      0,
      0,
      0,
      [
        [0, 0],
        [0.012, 0.04],
        [0.011, 0.42],
        [0.009, 0.57],
        [0, 0.57],
      ],
      20,
    )
    casing.rotation.x = Math.PI / 2
    skin.tube(
      'piston',
      m.brushedMetal,
      [new V(0, 0, 0.54), new V(0, 0, 1)],
      0.0065,
    )
    skin.tube(
      'spine',
      m.darkRubber,
      [new V(0, 0.011, 0.07), new V(0, 0.008, 0.94)],
      0.0022,
    )
    return link
  })
  const wristForms = forms(roll, register)
  wristForms.tube('wrist', m.darkRubber, [V.Zero(), new V(0, 0, 0.032)], 0.013)
  wristForms.tube(
    'grip rail',
    m.brushedMetal,
    [new V(-0.04, 0, 0.02), new V(0.04, 0, 0.02)],
    0.0055,
  )
  const jaws = [-1, 1].map((sign) => {
    const jaw = pivot('jaw', roll, 0.02)
    jaw.position.x = sign * 0.038
    const { tube } = forms(jaw, register)
    tube(
      'claw',
      m.brass,
      [
        V.Zero(),
        new V(sign * 0.018, 0, 0.022),
        new V(sign * 0.018, 0, 0.062),
        new V(sign * 0.011, 0, 0.071),
      ],
      0.004,
    )
    tube(
      'pad',
      m.darkRubber,
      [new V(sign * 0.012, 0, 0.045), new V(sign * 0.012, 0, 0.07)],
      0.0035,
    )
    return jaw
  })
  // Solve equal-length telescoping links in the rotating shoulder plane.
  // Pitch is measured down from +Z; the wrist cancels both link rotations.
  function pose(
    angle: number,
    distance: number,
    y: number,
    closed: number,
    scale: number,
    twist: number,
  ) {
    bay.scaling.setAll(scale)
    bay.rotation.y = angle
    const dy =
      y +
      attach.position.z -
      shoulder.position.y -
      robot.armMountNode.position.y
    const span = Math.hypot(distance, dy)
    const length = Math.max(0.104, span * 0.53 + 0.018)
    const bend = Math.acos(span / (2 * length))
    shoulder.rotation.x = -Math.atan2(dy, distance) - bend
    elbow.rotation.x = 2 * bend
    wrist.rotation.x = Math.PI / 2 - shoulder.rotation.x - elbow.rotation.x
    roll.rotation.z = twist
    for (const link of links) link.scaling.z = length
    elbow.position.z = wrist.position.z = length
    jaws[0].rotation.y = -0.22 + 0.43 * closed
    jaws[1].rotation.y = -jaws[0].rotation.y
  }
  let state: State = 'stowed',
    elapsed = 0,
    count = 0,
    hatch = 0
  let selected: Item | undefined
  const p = robot.root.position,
    slot = new V()
  const home = Quaternion.Identity()
  let slotYaw = 0,
    angle = 0,
    reach = 0,
    ground = 0,
    twist = 0
  bay.setEnabled(false)
  function nearest() {
    // Suppress both the target ring and deployment under overhead furniture.
    if (
      overheadZones.some(
        (b) => p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ,
      )
    )
      return
    let best: Item | undefined,
      limit = 0.75
    for (const item of objects.items) {
      if (item.delivered) continue
      const q = item.root.position,
        d = Math.hypot(q.x - p.x, q.z - p.z)
      if (
        d > limit ||
        colliders.some((b) => segmentHit(p.x, p.z, q.x, q.z, b) <= 1)
      )
        continue
      best = item
      limit = d
    }
    return best
  }
  function enter(next: State) {
    state = next
    elapsed = 0
  }
  function aim(q: V, yaw: number) {
    angle = wrap(Math.atan2(q.x - p.x, q.z - p.z) - robot.root.rotation.y)
    reach = Math.hypot(q.x - p.x, q.z - p.z)
    ground = q.y - p.y
    twist = wrap(robot.root.rotation.y + angle - yaw)
  }
  function trigger() {
    if (state === 'stowed') {
      selected = nearest()
      if (selected) enter('opening')
    } else if (
      state === 'carrying' &&
      elapsed >= 0.55 &&
      Math.hypot(p.x - zone.x, p.z - zone.z) <= 0.85
    ) {
      slotYaw = (count * 2 * Math.PI) / objects.items.length
      slot.set(
        zone.x + Math.sin(slotYaw) * (zone.radius * 0.6),
        0,
        zone.z + Math.cos(slotYaw) * (zone.radius * 0.6),
      )
      enter('placing')
    }
  }
  return {
    trigger,
    get state() {
      return state
    },
    get hatch() {
      return hatch
    },
    get delivered() {
      return count
    },
    get braking() {
      return state !== 'stowed' && state !== 'carrying'
    },
    get active() {
      return !!selected || !!nearest()
    },
    update(dt: number) {
      elapsed += dt
      objects.show(
        state === 'stowed' ? nearest()?.root.position : undefined,
        state === 'carrying',
        dt,
      )
      if (!selected) return
      const item = selected.root
      switch (state) {
        case 'opening':
          hatch = ease(elapsed / 0.34)
          if (hatch === 1) {
            bay.setEnabled(true)
            enter('reaching')
          }
          break
        case 'reaching': {
          aim(item.position, item.rotation.y)
          const t = ease(elapsed / 0.85)
          pose(
            angle * t,
            0.1 + (reach - 0.1) * t,
            0.18 * (1 - t) + ground * t + 0.16 * Math.sin(t * Math.PI),
            0,
            0.025 + 0.975 * ease(elapsed / 0.26),
            twist * t,
          )
          if (t === 1) enter('grabbing')
          break
        }
        case 'grabbing': {
          const t = ease(elapsed / 0.21)
          pose(angle, reach, ground, t, 1, twist)
          if (t === 1) {
            robot.root.computeWorldMatrix(true)
            attach.computeWorldMatrix(true)
            item.computeWorldMatrix(true)
            item.setParent(attach)
            item.rotationQuaternion = Quaternion.FromEulerVector(item.rotation)
            home.copyFrom(Quaternion.RotationAxis(V.Right(), -Math.PI / 2))
            enter('carrying')
          }
          break
        }
        case 'carrying': {
          const t = ease(elapsed / 0.55)
          const k = 1 - Math.exp(-12 * dt)
          item.position.scaleInPlace(1 - k)
          Quaternion.SlerpToRef(
            item.rotationQuaternion!,
            home,
            k,
            item.rotationQuaternion!,
          )
          pose(
            angle * (1 - t),
            reach + (0.215 - reach) * t,
            ground + (0.205 - ground) * t + 0.11 * Math.sin(t * Math.PI),
            1,
            1,
            twist * (1 - t),
          )
          break
        }
        case 'placing': {
          aim(slot, slotYaw)
          const t = ease(elapsed / 0.88)
          pose(
            angle * t,
            0.215 + (reach - 0.215) * t,
            0.205 * (1 - t) + ground * t + 0.14 * Math.sin(t * Math.PI),
            1 - ease((elapsed - 0.88) / 0.18),
            1,
            twist * t,
          )
          if (elapsed >= 1.06) {
            item.setParent(null)
            item.rotationQuaternion = null
            item.rotation.set(0, slotYaw, 0)
            item.position.copyFrom(slot)
            selected.delivered = true
            count++
            enter('retracting')
          }
          break
        }
        case 'retracting': {
          const t = ease(elapsed / 0.61)
          pose(
            angle * (1 - t),
            reach + (0.1 - reach) * t,
            ground * (1 - t) + 0.21 * Math.sin(t * Math.PI),
            0,
            1 - 0.975 * ease((elapsed - 0.36) / 0.25),
            twist * (1 - t),
          )
          if (t === 1) bay.setEnabled(false)
          hatch = 1 - ease((elapsed - 0.61) / 0.34)
          if (hatch === 0) {
            selected = undefined
            enter('stowed')
          }
          break
        }
      }
    },
    dispose() {
      bay.dispose()
    },
  }
}
