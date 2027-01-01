import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import type { Scene } from '@babylonjs/core/scene'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Vector3 as V } from '@babylonjs/core/Maths/math.vector'
import type { Materials } from '../core/textures'
import type { RegisterCaster } from '../core/engine'
import { forms } from '../core/forms'

export interface RobotHandle {
  root: TransformNode
  radius: number
  update(dt: number, linearSpeed: number, angularSpeed: number): void
  dispose(): void
}
export function createRobot(
  scene: Scene,
  m: Materials,
  register: RegisterCaster,
): RobotHandle {
  const root = new TransformNode('vacuum', scene)
  const { place, lathe, tube } = forms(root, register)
  place(
    CreateGround('contact', { width: 0.5, height: 0.5 }, scene),
    m.contact,
    0,
    0.002,
    0,
    false,
  ).isPickable = false
  lathe(
    'bumper',
    m.darkRubber,
    0,
    0,
    0,
    [
      [0, 0.008],
      [0.155, 0.008],
      [0.174, 0.021],
      [0.175, 0.046],
      [0.168, 0.052],
      [0.168, 0.06],
      [0, 0.06],
    ],
    72,
  )
  lathe(
    'shell',
    m.mattePolymer,
    0,
    0,
    0,
    [
      [0, 0.053],
      [0.172, 0.053],
      [0.174, 0.059],
      [0.17, 0.069],
      [0.155, 0.077],
      [0.124, 0.079],
      [0, 0.079],
    ],
    72,
  )
  lathe(
    'inlay',
    m.brushedMetal,
    0,
    0,
    0,
    [
      [0.17, 0.067],
      [0.169, 0.071],
      [0.165, 0.072],
    ],
    72,
  )
  const arc = (r: number, a: number, y: number) =>
    Array.from({ length: 49 }, (_, i) => {
      const t = a * (i / 24 - 1)
      return new V(Math.sin(t) * r, y, Math.cos(t) * r)
    })
  tube('sensor', m.sensor, arc(0.168, 0.91, 0.046), 0.007)
  tube('indicator', m.status, arc(0.171, 0.13, 0.049), 0.002)
  tube('navigation', m.sensor, arc(0.124, 0.54, 0.079), 0.006)
  tube('power', m.status, arc(0.122, 0.17, 0.084), 0.003)
  const turret = lathe('lidar', m.sensor, 0, 0.078, -0.048, [
    [0, 0],
    [0.052, 0],
    [0.046, 0.005],
    [0.046, 0.015],
    [0, 0.015],
  ])
  lathe('rim', m.brushedMetal, 0, 0.078, -0.048, [
    [0.048, 0.011],
    [0.048, 0.016],
    [0.044, 0.019],
    [0, 0.019],
  ])
  tube('status', m.status, arc(0.038, Math.PI, 0.097), 0.003, 0, 0, -0.048)
  const lens = tube(
    'scanner',
    m.status,
    [new V(0, 0.006, 0.046), new V(0, 0.01, 0.046)],
    0.002,
  )
  lens.parent = turret
  return {
    root,
    radius: 0.175,
    update(dt, linearSpeed, angularSpeed) {
      turret.rotation.y +=
        dt * (2 + Math.abs(linearSpeed) + Math.abs(angularSpeed))
    },
    dispose() {
      root.dispose()
    },
  }
}
