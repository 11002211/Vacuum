import { SpotLight } from '@babylonjs/core/Lights/spotLight'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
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
  armMountNode: TransformNode
  update(
    dt: number,
    linearSpeed: number,
    angularSpeed: number,
    mopping: boolean,
    hatch: number,
    headlightIntensity: number,
  ): void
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
      [0, 0.017],
      [0.155, 0.017],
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
      [0.067, 0.079],
      [0.063, 0.074],
      [0.063, 0.061],
      [0, 0.061],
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

  tube('bumper seam', m.darkRubber, arc(0.171, 1.45, 0.054), 0.0024)
  tube('optical visor', m.sensor, arc(0.165, 0.84, 0.044), 0.01)
  const headlight = new SpotLight(
    'headlight',
    new V(0, 0.048, 0.168),
    new V(0, -0.22, 1),
    0.95,
    2.2,
    scene,
  )
  headlight.parent = root
  headlight.range = 2.4
  headlight.diffuse = Color3.FromHexString('#fff4dc')
  headlight.intensity = 0.15
  const led = new StandardMaterial('visor LED', scene)
  led.disableLighting = true
  forms(root, () => {}).tube(
    'headlight slit',
    led,
    arc(0.174, 0.17, 0.052),
    0.0011,
  )
  for (const a of [-0.41, 0, 0.41]) {
    const x = Math.sin(a),
      z = Math.cos(a)
    tube(
      'lens bezel',
      m.brushedMetal,
      [new V(0.17 * x, 0.044, 0.17 * z), new V(0.175 * x, 0.044, 0.175 * z)],
      0.007,
    )
    tube(
      'aperture',
      m.display,
      [
        new V(0.174 * x, 0.044, 0.174 * z),
        new V(0.1755 * x, 0.044, 0.1755 * z),
      ],
      0.005,
    )
  }
  tube('smoked crescent', m.sensor, arc(0.132, 1.14, 0.078), 0.008)
  tube('status arc', m.status, arc(0.132, 0.47, 0.085), 0.0026)
  tube('rim highlight', m.brass, arc(0.151, Math.PI, 0.077), 0.0013)

  const armMountNode = new TransformNode('arm mount', scene)
  armMountNode.parent = root
  armMountNode.position.y = 0.062
  lathe('bay lining', m.darkRubber, 0, 0.061, 0, [
    [0, 0],
    [0.062, 0],
    [0.063, 0.014],
    [0.059, 0.014],
    [0.058, 0.003],
    [0, 0.003],
  ])
  const hinge = new TransformNode('hatch hinge', scene)
  hinge.parent = root
  hinge.position.set(0.064, 0.08, 0)
  const lid = forms(hinge, register)
  lid.lathe('hatch', m.brushedMetal, -0.064, 0, 0, [
    [0, -0.004],
    [0.061, -0.004],
    [0.064, 0],
    [0.06, 0.004],
    [0, 0.004],
  ])
  lid.lathe('smoked inlay', m.display, -0.064, 0.004, 0, [
    [0, 0],
    [0.055, 0],
    [0.051, 0.002],
    [0, 0.002],
  ])
  lid.tube('bay indicator', m.status, arc(0.045, 0.31, 0.007), 0.0016, -0.064)
  tube(
    'hinge pin',
    m.brass,
    [new V(0.064, 0.08, -0.02), new V(0.064, 0.08, 0.02)],
    0.004,
  )
  const turret = lathe('scanner core', m.sensor, 0, 0.079, -0.103, [
    [0, 0],
    [0.038, 0],
    [0.034, 0.005],
    [0.034, 0.015],
    [0, 0.015],
  ])
  lathe('lidar cap', m.brushedMetal, 0, 0.079, -0.103, [
    [0.036, 0.012],
    [0.038, 0.014],
    [0.035, 0.019],
    [0, 0.019],
  ])
  lathe('lidar glass', m.display, 0, 0.098, -0.103, [
    [0, 0],
    [0.03, 0],
    [0.028, 0.001],
    [0, 0.001],
  ])
  forms(turret, register).tube(
    'laser',
    m.status,
    [new V(0, 0.005, 0.034), new V(0, 0.011, 0.034)],
    0.0025,
  )
  const brush = lathe(
    'side brush',
    m.sensor,
    0.148,
    0.009,
    0.022,
    [
      [0, 0],
      [0.018, 0],
      [0.016, 0.011],
      [0, 0.011],
    ],
    24,
  )
  const bristles = forms(brush, () => {})
  for (let i = 0; i < 3; i++) {
    for (const spread of [-0.09, 0, 0.09]) {
      const a = (i * 2 * Math.PI) / 3 + spread
      bristles.tube(
        'sweeper',
        spread ? m.darkRubber : m.brass,
        [
          new V(0, 0.004, 0),
          new V(Math.sin(a) * 0.044, 0, Math.cos(a) * 0.044),
          new V(Math.sin(a + 0.19) * 0.082, -0.003, Math.cos(a + 0.19) * 0.082),
        ],
        0.003,
      )
    }
  }
  const roller = lathe(
    'front roller',
    m.darkRubber,
    -0.073,
    0.012,
    0.102,
    [
      [0, 0],
      [0.011, 0.004],
      [0.011, 0.142],
      [0, 0.146],
    ],
    20,
  )
  roller.rotation.z = -Math.PI / 2
  for (const phase of [0, Math.PI]) {
    forms(roller, () => {}).tube(
      'helical fin',
      m.rust,
      Array.from(
        { length: 25 },
        (_, j) =>
          new V(
            0.01 * Math.cos(j * 0.32 + phase),
            0.006 + j * 0.0056,
            0.01 * Math.sin(j * 0.32 + phase),
          ),
      ),
      0.0017,
    )
  }
  const pads = [-1, 1].map((sign) => {
    const pad = lathe(
      'mop',
      m.bedding,
      sign * 0.069,
      0.006,
      -0.076,
      [
        [0, 0],
        [0.06, 0],
        [0.066, 0.005],
        [0.062, 0.012],
        [0, 0.012],
      ],
      36,
    )
    const rim = forms(pad, () => {})
    rim.lathe(
      'pad drive',
      m.darkRubber,
      0,
      0.01,
      0,
      [
        [0, 0],
        [0.062, 0],
        [0.058, 0.008],
        [0, 0.008],
      ],
      32,
    )
    for (let j = 0; j < 3; j++) {
      const angle = (j * Math.PI * 2) / 3
      rim.tube(
        'pad stitch',
        m.stripe,
        [
          new V(0, 0.001, 0),
          new V(0.065 * Math.sin(angle), 0.004, 0.065 * Math.cos(angle)),
        ],
        0.002,
      )
    }
    return pad
  })
  const idle = new Color3(1.5, 0.68, 0.12),
    clean = new Color3(1.7, 1.38, 0.74),
    wet = new Color3(0.22, 0.81, 1.8),
    busy = new Color3(2, 0.31, 0.06)
  return {
    root,
    armMountNode,
    radius: 0.175,
    update(dt, linearSpeed, angularSpeed, mopping, hatch, headlightIntensity) {
      const activity = Math.min(
        1,
        Math.abs(linearSpeed) * 2 + Math.abs(angularSpeed) * 0.3,
      )
      const blend = 1 - Math.exp(-9 * dt)
      headlight.intensity += (headlightIntensity - headlight.intensity) * blend
      headlight.diffuse.scaleToRef(
        0.28 + headlight.intensity,
        led.emissiveColor,
      )
      hinge.rotation.z = -hatch * 1.36
      turret.rotation.y += dt * (2 + activity * 6)
      brush.rotation.y += dt * (4 + activity * 17)
      roller.rotation.y += (linearSpeed * dt) / 0.011
      for (const pad of pads) {
        pad.position.y += ((mopping ? 0.0006 : 0.006) - pad.position.y) * blend
        if (mopping) pad.rotation.y += Math.sign(pad.position.x) * dt * 12
      }
      Color3.LerpToRef(
        m.status.emissiveColor,
        hatch > 0 ? busy : mopping ? wet : activity > 0.05 ? clean : idle,
        blend,
        m.status.emissiveColor,
      )
    },
    dispose() {
      headlight.dispose()
      root.dispose()
      led.dispose()
    },
  }
}
