import type { Scene } from '@babylonjs/core/scene'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Vector3 as V } from '@babylonjs/core/Maths/math.vector'
import type { Materials } from '../core/textures'
import type { RegisterCaster } from '../core/engine'
import { createBuilders } from '../houses/builders'
import type { HouseLayout } from '../houses/types'
import { forms } from '../core/forms'

export function createObstacles(
  scene: Scene,
  m: Materials,
  register: RegisterCaster,
  layout: HouseLayout,
) {
  const { dropOffZone: zone, obstacleSpawns } = layout
  const items = obstacleSpawns.map(({ kind, x, z, yaw, id }) => {
    const root = new TransformNode(kind, scene)
    root.position.set(x, layout.floorHeight(x, z), z)
    root.rotation.y = yaw
    const { rounded, lathe, tube } = createBuilders(root, m, register, layout)
    switch (kind) {
      case 'remote':
        rounded('case', m.darkRubber, 0, 0.012, 0, 0.055, 0.024, 0.144, 0.017)
        rounded('face', m.sensor, 0, 0.024, 0, 0.05, 0.004, 0.132, 0.012)
        for (let j = 0; j < 4; j++)
          for (const side of [-1, 1])
            lathe(
              'key',
              j ? m.skirtingWood : m.rust,
              0.012 * side,
              0.026,
              0.043 - j * 0.025,
              [
                [0, 0],
                [0.007, 0],
                [0.006, 0.003],
                [0, 0.003],
              ],
              10,
            )
        break
      case 'slipper':
        rounded('sole', m.leafLight, 0, 0.01, 0, 0.086, 0.02, 0.16, 0.041)
        rounded('cushion', m.bedding, 0, 0.021, 0, 0.081, 0.016, 0.152, 0.039)
        for (let j = 0; j < 5; j++)
          tube(
            'strap',
            j === 2 ? m.rust : m.sofaFabric,
            Array.from(
              { length: 13 },
              (_, k) =>
                new V(
                  0.038 * Math.cos((k * Math.PI) / 12),
                  0.024 + 0.035 * Math.sin((k * Math.PI) / 12),
                  j * 0.012,
                ),
            ),
            0.007,
          )
        break
      case 'sock':
        for (let j = 0; j < 7; j++) {
          const fold = lathe(
            'knit',
            j === 1 || j === 5 ? m.rust : m.bedding,
            0,
            0.036,
            (j - 3) * 0.012,
            [
              [0, -0.009],
              [0.034, -0.007],
              [0.038, 0],
              [0.034, 0.008],
              [0, 0.009],
            ],
            24,
          )
          fold.rotation.x = Math.PI / 2
        }
        break
      case 'block':
        rounded('block', m.rust, 0, 0.044, 0, 0.09, 0.088, 0.09, 0.012)
        for (const i of [-1, 1])
          for (const j of [-1, 1])
            lathe(
              'stud',
              m.paleWood,
              0.022 * i,
              0.088,
              0.022 * j,
              [
                [0, 0],
                [0.015, 0],
                [0.014, 0.01],
                [0, 0.01],
              ],
              20,
            )
        break
      case 'coil':
        tube(
          'cable',
          m.darkRubber,
          Array.from(
            { length: 98 },
            (_, j) =>
              new V(
                0.055 * Math.sin(j * 0.2),
                0.006 + j * 0.00023,
                0.055 * Math.cos(j * 0.2),
              ),
          ),
          0.005,
        )
        rounded(
          'plug',
          m.brushedMetal,
          0.036,
          0.019,
          0.055,
          0.043,
          0.024,
          0.028,
          0.006,
        )
        break
      case 'cup':
        lathe(
          'paper',
          m.ceramic,
          0,
          0,
          0,
          [
            [0, 0],
            [0.032, 0],
            [0.045, 0.096],
            [0.04, 0.096],
            [0.029, 0.008],
            [0, 0.008],
          ],
          32,
        )
        lathe(
          'sleeve',
          m.rust,
          0,
          0,
          0,
          [
            [0.037, 0.029],
            [0.043, 0.07],
          ],
          32,
        )
        break
      case 'box':
        rounded('parcel', m.paleWood, 0, 0.037, 0, 0.096, 0.074, 0.12, 0.006)
        rounded('tape', m.walnutWood, 0, 0.038, 0, 0.024, 0.077, 0.122, 0.005)
        break
      case 'cloth':
        for (let j = 0; j < 3; j++)
          rounded(
            'cushion',
            j === 1 ? m.bedding : m.stripe,
            0,
            0.011 + 0.019 * j,
            0,
            0.18,
            0.021,
            0.173,
            0.085,
          ).scaling.set(0.56, 1, 0.74)
    }
    register(
      root.getChildMeshes()[0] as import('@babylonjs/core/Meshes/mesh').Mesh,
    )
    return { root, id, delivered: false }
  })
  const target = new TransformNode('target', scene),
    mat = new TransformNode('drop-off', scene)
  mat.position.set(zone.x, 0.005, zone.z)
  const glow = m.led.clone('drop-off brass')!
  glow.albedoColor.copyFrom(m.brass.albedoColor)
  function ring(parent: TransformNode, r: number, count: number) {
    const { tube } = forms(parent, () => {})
    for (let i = 0; i < count; i++) {
      const path = Array.from({ length: count === 1 ? 49 : 7 }, (_, j) => {
        const a =
          ((i + (count === 1 ? j / 48 : j * 0.12)) * Math.PI * 2) / count
        return new V(r * Math.sin(a), 0, r * Math.cos(a))
      })
      tube('marker', count === 1 ? m.brass : glow, path, 0.004).isPickable =
        false
    }
  }
  ring(target, 0.121, 1)
  ring(mat, zone.radius, 20)
  target.setEnabled(false)
  let time = 0
  return {
    items,
    show(point: V | undefined, carrying: boolean, dt: number) {
      time += dt
      target.setEnabled(!!point)
      if (point) target.position.set(point.x, point.y + 0.011, point.z)
      glow.emissiveColor
        .set(1, 0.49, 0.115)
        .scaleInPlace(carrying ? 1.6 + 0.7 * Math.sin(4 * time) : 0.48)
    },
    dispose() {
      for (const item of items) item.root.dispose()
      mat.dispose()
      target.dispose()
      glow.dispose()
    },
  }
}
export type Obstacles = ReturnType<typeof createObstacles>
