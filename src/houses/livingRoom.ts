import { CreateRibbon } from '@babylonjs/core/Meshes/Builders/ribbonBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Matrix } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { Vector3 as V } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { ExtrudePolygon } from '@babylonjs/core/Meshes/Builders/polygonBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import type { Material } from '@babylonjs/core/Materials/material'
import earcut from 'earcut'
import type { RegisterCaster } from '../core/engine'
import type { Materials } from '../core/textures'
import { forms } from '../core/forms'

export interface Aabb2D {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}
function outline(w: number, d: number, r: number) {
  const path: V[] = []
  for (let q = 0; q < 4; q++) {
    const x = (q === 0 || q === 3 ? 1 : -1) * (w / 2 - r)
    const z = (q < 2 ? 1 : -1) * (d / 2 - r)
    for (let j = 0; j <= 6; j++) {
      const a = ((q + j / 6) * Math.PI) / 2
      path.push(new V(x + r * Math.cos(a), 0, z + r * Math.sin(a)))
    }
  }
  return path
}
export function createLivingRoom(
  scene: Scene,
  m: Materials,
  registerShadowCaster: RegisterCaster,
) {
  const root = new TransformNode('living room', scene)
  const { place, lathe, tube } = forms(root, registerShadowCaster)
  const {
    walnutWood: wood,
    skirtingWood: trim,
    brushedMetal: steel,
    sofaFabric: linen,
  } = m
  const roomBounds = { minX: -3, maxX: 3, minZ: -2.5, maxZ: 2.5 }
  const colliders: Aabb2D[] = []
  function footprint(x: number, z: number, w: number, d: number) {
    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    })
  }
  function box(
    name: string,
    mat: Material,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
  ) {
    return place(
      CreateBox(name, { width, height, depth }, scene),
      mat,
      x,
      y,
      z,
      false,
    )
  }
  function rounded(
    name: string,
    mat: Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r: number,
  ) {
    if (name === 'cushion' || name === 'arm') {
      // Loft concentric rounded profiles to crown the upholstery on both faces.
      const sections = [
        [0.001, -0.5],
        [0.76, -0.48],
        [0.94, -0.42],
        [0.99, -0.32],
        [1, 0],
        [0.99, 0.32],
        [0.94, 0.42],
        [0.76, 0.48],
        [0.001, 0.5],
      ]
      const pathArray = sections.map(([scale, height]) =>
        outline(w * scale, d * scale, r * scale).map((point) => {
          point.y = height * h
          return point
        }),
      )
      return place(
        CreateRibbon(
          name,
          { pathArray, closePath: true, sideOrientation: Mesh.DOUBLESIDE },
          scene,
        ),
        mat,
        x,
        y,
        z,
      )
    }
    const mesh = ExtrudePolygon(
      name,
      { shape: outline(w, d, r), depth: h },
      scene,
      earcut,
    )
    mesh.bakeTransformIntoVertices(Matrix.Translation(0, h / 2, 0))
    return place(mesh, mat, x, y, z)
  }
  place(
    CreateGround('parquet', { width: 6, height: 5 }, scene),
    m.oakParquet,
    0,
    0,
    0,
    false,
  )
  box('foundation', wood, 0, -0.08, 0, 6.22, 0.15, 5.22)
  const walls = Array.from({ length: 4 }, (_, i) => {
    const node = new TransformNode('wall ' + i, scene)
    node.parent = root
    return node
  })
  function panel(
    i: number,
    mat: Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const mesh = box('architecture', mat, x, y, z, w, h, d)
    mesh.parent = walls[i]
  }
  const plaster = m.plasterWall
  // Recessed opening spans x = -2.7 .. -0.6.
  panel(0, plaster, -2.85, 1.3, 2.55, 0.3, 2.6, 0.1)
  panel(0, plaster, 1.2, 1.3, 2.55, 3.6, 2.6, 0.1)
  panel(0, plaster, -1.65, 0.36, 2.55, 2.1, 0.72, 0.1)
  panel(0, plaster, -1.65, 2.45, 2.55, 2.1, 0.3, 0.1)
  panel(0, m.sky, -1.65, 1.51, 2.62, 2.1, 1.58, 0.01)
  panel(0, m.windowGlass, -1.65, 1.51, 2.57, 2.1, 1.58, 0.01)
  for (const x of [-2.68, -2, -1.3, -0.62])
    panel(0, trim, x, 1.51, 2.52, 0.055, 1.62, 0.13)
  for (const y of [0.74, 1.84, 2.28])
    panel(0, trim, -1.65, y, 2.52, 2.14, 0.055, 0.13)
  panel(0, trim, -1.65, 0.72, 2.47, 2.24, 0.055, 0.31)
  panel(1, plaster, -3.05, 1.3, 0, 0.1, 2.6, 5.2)
  panel(2, plaster, 3.05, 0.17, 0, 0.1, 0.34, 5.2)
  panel(3, plaster, 0, 0.17, -2.55, 6, 0.34, 0.1)
  panel(2, wood, 3.05, 0.355, 0, 0.12, 0.03, 5.2)
  panel(3, wood, 0, 0.355, -2.55, 6, 0.03, 0.12)
  for (const [y, h, t] of [
    [0.048, 0.096, 0.028],
    [0.102, 0.012, 0.018],
    [0.114, 0.012, 0.034],
  ]) {
    panel(0, trim, 0, y, 2.5 - t / 2, 6, h, t)
    panel(1, trim, -3 + t / 2, y, 0, t, h, 5)
  }
  // A walnut feature panel and a pair of framed reliefs.
  for (let i = 0; i < 13; i++)
    panel(0, wood, 2.12 + i * 0.071, 1.36, 2.48, 0.048, 2.48, 0.046)
  for (const x of [0.21, 1.22]) {
    panel(0, wood, x, 1.64, 2.465, 0.82, 1.13, 0.055)
    panel(0, trim, x, 1.64, 2.431, 0.77, 1.08, 0.018)
    const disc = place(
      CreateSphere('sun', { diameter: 0.43, segments: 24 }, scene),
      x < 1 ? m.rust : linen,
      x,
      1.79,
      2.41,
      false,
    )
    disc.scaling.z = 0.035
    disc.parent = walls[0]
    for (let j = 0; j < 5; j++)
      panel(
        0,
        x < 1 ? linen : m.rust,
        x,
        1.28 + j * 0.052,
        2.41,
        0.53 - j * 0.045,
        0.033,
        0.015,
      )
  }
  const visibility = scene.onBeforeRenderObservable.add(() => {
    const p = scene.activeCamera!.position
    walls[0].setEnabled(p.z < 2.49)
    walls[1].setEnabled(p.x > -2.99)
    walls[2].setEnabled(p.x < 3 || p.y > 1)
    walls[3].setEnabled(p.z > -2.5 || p.y > 1)
  })
  function leg(x: number, z: number, h: number, tilt: number) {
    contact(x, z, 0.24, 0.24)
    const foot = lathe(
      'ferrule',
      steel,
      x,
      0,
      z,
      [
        [0, 0],
        [0.024, 0],
        [0.026, 0.04],
        [0, 0.04],
      ],
      20,
    )
    const post = lathe(
      'taper',
      wood,
      x,
      0,
      z,
      [
        [0, 0.04],
        [0.026, 0.04],
        [0.044, h],
        [0, h],
      ],
      20,
    )
    post.rotation.z = foot.rotation.z = tilt
  }
  function contact(x: number, z: number, width: number, height: number) {
    place(
      CreateGround('contact', { width, height }, scene),
      m.contact,
      x,
      0.001,
      z,
      false,
    )
  }
  const sx = 0.16,
    sz = 1.3
  contact(sx, sz, 3.5, 1.6)
  footprint(sx, sz, 2.48, 0.92)
  for (const side of [-1, 1]) {
    for (const end of [-1, 1])
      leg(sx + side * 1.09, sz + end * 0.34, 0.19, side * 0.1)
    rounded('arm', linen, sx + side * 1.14, 0.425, sz, 0.2, 0.44, 0.92, 0.095)
  }
  rounded('plinth', wood, sx, 0.167, sz, 2.4, 0.065, 0.86, 0.09)
  rounded('frame', linen, sx, 0.25, sz, 2.45, 0.13, 0.91, 0.09)
  function cushion(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle: number,
    mat: Material,
  ) {
    const pad = rounded('cushion', mat, x, y, z, w, h, d, 0.085)
    pad.rotation.x = angle
    const path = outline(w - 0.012, d - 0.012, 0.08)
    path.push(path[0].clone())
    const cord = tube('piping', m.piping, path, 0.006)
    cord.parent = pad
    cord.position.y = h * 0.32
  }
  for (const i of [-1, 0, 1]) {
    const x = sx + i * 0.694
    cushion(x, 0.39, 1.25, 0.682, 0.165, 0.82, 0, linen)
    cushion(x, 0.673, 1.598, 0.684, 0.19, 0.615, 1.76, linen)
  }
  for (const s of [-1, 1])
    cushion(
      sx + s * 0.81,
      0.64,
      1.31,
      0.372,
      0.15,
      0.392,
      1.91,
      s < 0 ? m.rust : m.lampShadeFabric,
    )
  const tz = -0.35
  contact(sx, tz, 1.9, 1.08)
  footprint(sx, tz, 1.34, 0.69)
  for (const side of [-1, 1]) {
    for (const end of [-1, 1])
      leg(sx + side * 0.56, tz + end * 0.24, 0.4, side * 0.16)
    tube(
      'stretcher',
      steel,
      [
        new V(sx + side * 0.54, 0.13, tz - 0.24),
        new V(sx + side * 0.54, 0.13, tz + 0.24),
      ],
      0.012,
    )
  }
  rounded('apron', wood, sx, 0.37, tz, 1.25, 0.06, 0.6, 0.13)
  rounded('bevel', m.marbleTop, sx, 0.405, tz, 1.32, 0.026, 0.67, 0.15)
  rounded('slab', m.marbleTop, sx, 0.436, tz, 1.34, 0.042, 0.69, 0.16)
  const lx = -2.05,
    lz = 1.45
  contact(lx, lz, 0.65, 0.65)
  footprint(lx, lz, 0.42, 0.42)
  lathe('base', steel, lx, 0, lz, [
    [0, 0],
    [0.21, 0],
    [0.21, 0.022],
    [0.198, 0.033],
    [0.105, 0.038],
    [0.08, 0.052],
    [0, 0.052],
  ])
  tube('stem', steel, [new V(lx, 0.04, lz), new V(lx, 1.46, lz)], 0.017)
  lathe('socket', wood, lx, 1.32, lz, [
    [0, 0],
    [0.035, 0],
    [0.047, 0.095],
    [0, 0.095],
  ])
  lathe('shade', m.lampShadeFabric, lx, 1.34, lz, [
    [0.253, 0.005],
    [0.26, 0],
    [0.19, 0.41],
    [0.183, 0.405],
  ])
  place(CreateSphere('bulb', { diameter: 0.13 }, scene), m.bulb, lx, 1.48, lz)
  return {
    root,
    roomBounds,
    colliders,
    spawnPoint: { x: 0.85, z: -1.29, yaw: -0.65 },
    dispose() {
      scene.onBeforeRenderObservable.remove(visibility)
      root.dispose()
    },
  }
}
