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
import { opening, lampPosition, sconcePosition } from '../core/lighting'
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
    return place(mesh, mat, x, y, z, name !== 'rug' && name !== 'binding')
  }
  place(
    CreateGround('parquet', { width: 6, height: 5 }, scene),
    m.oakParquet,
    0,
    0,
    0,
    false,
  )
  rounded('foundation', m.charcoal, 0, -0.145, 0, 6.24, 0.12, 5.24, 0.06)
  rounded('walnut fascia', wood, 0, -0.043, 0, 6.22, 0.082, 5.22, 0.045)
  rounded('inlay', m.brass, 0, -0.092, 0, 6.225, 0.009, 5.225, 0.05)
  rounded('binding', wood, 0.16, 0.0015, -0.35, 2.78, 0.003, 1.84, 0.095)
  rounded('rug', m.rug, 0.16, 0.0035, -0.35, 2.76, 0.001, 1.82, 0.085)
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
    if (i === 0 && (mat === trim || mat === plaster) && z > 2.45)
      registerShadowCaster(mesh)
    return mesh
  }
  const plaster = m.plasterWall
  // Recessed opening spans x = -2.7 .. -0.6.
  panel(0, plaster, -2.85, 1.3, 2.55, 0.3, 2.6, 0.1)
  panel(0, plaster, 1.2, 1.3, 2.55, 3.6, 2.6, 0.1)
  panel(0, plaster, -1.65, 0.36, 2.55, 2.1, 0.72, 0.1)
  panel(0, plaster, -1.65, 2.45, 2.55, 2.1, 0.3, 0.1)
  const glass = panel(
    0,
    m.windowGlass,
    opening.x,
    opening.y,
    opening.z + 0.07,
    2.1,
    1.58,
    0.01,
  )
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
  function floorHeight(x: number, z: number) {
    return Math.abs(z + 0.35) < 0.91 && Math.abs(x - 0.16) < 1.38 ? 0.004 : 0
  }
  function contact(x: number, z: number, width: number, height: number) {
    place(
      CreateGround('contact', { width, height }, scene),
      m.contact,
      x,
      floorHeight(x, z) + 0.002,
      z,
      false,
    ).isPickable = false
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
  const { x: lx, z: lz } = lampPosition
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
  // Place the pleats inside the recess, leaving the glazing exposed.
  const rod = tube(
    'curtain pole',
    m.brass,
    [new V(-2.94, 2.42, 2.32), new V(-0.36, 2.42, 2.32)],
    0.017,
  )
  rod.parent = walls[0]
  for (const x of [-2.71, -0.59]) {
    const folds = [0.15, 0.27, 1.32, 2.36, 2.4].map((y) =>
      Array.from({ length: 57 }, (_, j) => {
        const t = j / 56
        return new V(
          x + (t - 0.5) * (0.43 - 0.052 * y),
          y,
          2.317 + 0.049 * Math.sin(t * 10 * Math.PI),
        )
      }),
    )
    const fabric = place(
      CreateRibbon(
        'pleats',
        { pathArray: folds, sideOrientation: Mesh.DOUBLESIDE },
        scene,
      ),
      m.skirtingWood,
      0,
      0,
      0,
    )
    fabric.parent = walls[0]
    for (let j = -2; j <= 2; j++) {
      const path = Array.from(
        { length: 17 },
        (_, k) =>
          new V(
            x + j * 0.062,
            2.41 + 0.034 * Math.cos((k * Math.PI) / 8),
            2.32 + 0.034 * Math.sin((k * Math.PI) / 8),
          ),
      )
      tube('ring', m.brass, path, 0.0045).parent = walls[0]
    }
  }

  // Consolidate repeated details sharing a finish into a single draw.
  function batch(parts: Mesh[]) {
    const merged = Mesh.MergeMeshes(parts, true)
    if (merged) {
      merged.parent = root
      merged.receiveShadows = true
      registerShadowCaster(merged)
    }
  }

  const cx = -2.76,
    cz = -0.36
  footprint(cx, cz, 0.44, 1.82)
  contact(cx, cz, 0.72, 2.32)
  rounded(
    'recessed toe kick',
    m.charcoal,
    cx,
    0.06,
    cz,
    0.32,
    0.12,
    1.64,
    0.025,
  )
  rounded('sideboard', wood, cx, 0.292, cz, 0.41, 0.36, 1.8, 0.025)
  rounded('overhang', wood, cx, 0.484, cz, 0.44, 0.035, 1.82, 0.035)
  tube(
    'cove light',
    m.led,
    [new V(-2.58, 0.109, -1.19), new V(-2.58, 0.109, 0.47)],
    0.006,
  )
  const flutes: Mesh[] = []
  for (let door = 0; door < 3; door++) {
    const center = cz + (door - 1) * 0.59
    for (let j = -7; j <= 7; j++)
      flutes.push(
        box(
          'reed',
          wood,
          -2.549,
          0.292,
          center + j * 0.038,
          0.018,
          0.318,
          0.023,
        ),
      )
    tube(
      'pull',
      m.brass,
      [new V(-2.534, 0.25, center), new V(-2.534, 0.35, center)],
      0.009,
    )
  }
  batch(flutes)
  for (const end of [-1, 1]) {
    tube(
      'TV foot',
      m.charcoal,
      [
        new V(-2.63, 0.503, cz + 0.39 * end),
        new V(-2.83, 0.61, cz + 0.39 * end),
        new V(-2.93, 0.503, cz + 0.39 * end),
      ],
      0.012,
    )
  }
  rounded('bezel', m.charcoal, -2.83, 0.963, cz, 0.048, 0.75, 1.31, 0.016)
  rounded('screen', m.display, -2.804, 0.963, cz, 0.009, 0.714, 1.271, 0.004)
  lathe('bud vase', m.ceramic, -2.69, 0.502, 0.394, [
    [0, 0],
    [0.059, 0],
    [0.084, 0.1],
    [0.08, 0.15],
    [0.034, 0.206],
    [0.033, 0.253],
    [0.025, 0.253],
    [0.024, 0.21],
  ])
  for (let j = 0; j < 3; j++)
    rounded(
      'book',
      [m.rust, trim, m.charcoal][j],
      -2.684,
      0.521 + 0.037 * j,
      -1.105,
      0.19,
      0.036,
      0.252,
      0.008,
    ).rotation.y = (j - 1) * 0.09

  // Wall fittings follow the cutaway visibility of their host wall.
  const az = -1.85
  panel(1, wood, -2.956, 1.55, az, 0.052, 1.26, 0.84)
  panel(1, trim, -2.925, 1.55, az, 0.018, 1.2, 0.78)
  for (let i = 0; i < 3; i++) {
    const tile = place(
      CreateSphere('relief', { diameter: 0.42, segments: 16 }, scene),
      [m.rust, m.charcoal, m.brass][i],
      -2.91 + i * 0.006,
      1.24 + i * 0.29,
      az + ((i % 2) - 0.5) * 0.18,
      false,
    )
    tile.scaling.set(0.03, 1, 0.86)
    tile.parent = walls[1]
  }
  const { y: sy, z: wallZ } = sconcePosition
  panel(1, m.brass, -2.963, sy, wallZ, 0.065, 0.32, 0.112)
  panel(1, m.brass, -2.91, sy, wallZ, 0.09, 0.055, 0.052)
  lathe(
    'opal diffuser',
    m.bulb,
    -2.868,
    sy,
    wallZ,
    [
      [0, -0.26],
      [0.038, -0.25],
      [0.038, 0.25],
      [0, 0.26],
    ],
    24,
  ).parent = walls[1]
  for (const h of [-0.25, 0.25])
    lathe(
      'sconce collar',
      m.brass,
      -2.868,
      sy + h,
      wallZ,
      [
        [0, -0.018],
        [0.043, -0.018],
        [0.043, 0.018],
        [0, 0.018],
      ],
      24,
    ).parent = walls[1]
  panel(1, trim, -2.964, 0.21, 0.74, 0.028, 0.135, 0.16)
  for (const z of [0.713, 0.767])
    panel(1, m.charcoal, -2.946, 0.21, z, 0.01, 0.018, 0.012)

  function plant(x: number, z: number, height: number) {
    footprint(x, z, 0.4, 0.4)
    contact(x, z, 0.64, 0.64)
    const ribs: [number, number][] = [
      [0, 0],
      [0.141, 0],
    ]
    for (let i = 0; i < 24; i++)
      ribs.push([0.146 + i * 0.002 + (i % 2) * 0.007, 0.02 + i * 0.015])
    ribs.push([0.2, 0.38], [0.179, 0.38], [0.17, 0.33], [0, 0.33])
    lathe('ribbed pot', m.ceramic, x, 0, z, ribs, 36)
    lathe(
      'earth',
      m.soil,
      x,
      0.35,
      z,
      [
        [0, 0],
        [0.176, 0],
        [0.17, 0.01],
        [0, 0.012],
      ],
      32,
    )
    const stems: Mesh[] = [],
      leaves: Mesh[][] = [[], []]
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4,
        axis = new V(Math.cos(a), 0, Math.sin(a))
      const reach = 0.09 + i * 0.013
      const start = new V(x, 0.36, z)
      const tip = start.add(axis.scale(reach))
      tip.y += height * (1 - i * 0.044)
      const bend = V.Lerp(start, tip, 0.58).subtract(axis.scale(0.07))
      stems.push(
        tube(
          'stem',
          m.leaf,
          [start, V.Lerp(start, bend, 0.6), bend, V.Lerp(bend, tip, 0.42), tip],
          0.005,
        ),
      )
      const pathArray = [-1, 0, 1].map((side) =>
        Array.from({ length: 10 }, (_, j) => {
          const t = j / 9,
            lobe = Math.sin(t * Math.PI)
          const p = tip.add(axis.scale(t * 0.255))
          p.x -= side * lobe * 0.067 * axis.z
          p.z += side * lobe * 0.067 * axis.x
          p.y +=
            lobe * (0.088 - 0.027 * Math.abs(side)) +
            0.07 * t -
            i * 0.012 * t * t
          return p
        }),
      )
      leaves[i % 2].push(
        place(
          CreateRibbon(
            'leaf',
            { pathArray, sideOrientation: Mesh.DOUBLESIDE },
            scene,
          ),
          i % 2 ? m.leafLight : m.leaf,
          0,
          0,
          0,
        ),
      )
    }
    batch(stems)
    leaves.forEach(batch)
  }
  plant(-2.73, -2.24, 0.68)
  plant(2.72, 2.22, 1.06)

  const trayTop = 0.474
  lathe('saucer tray', m.ceramic, 0.28, 0.457, tz, [
    [0, 0],
    [0.175, 0],
    [0.19, 0.023],
    [0.188, 0.032],
    [0.177, 0.03],
    [0.17, 0.017],
    [0, 0.017],
  ])
  lathe(
    'espresso cup',
    m.ceramic,
    0.216,
    trayTop,
    tz,
    [
      [0, 0],
      [0.037, 0],
      [0.049, 0.083],
      [0.043, 0.083],
      [0.042, 0.065],
      [0, 0.065],
    ],
    32,
  )
  lathe(
    'coffee',
    m.soil,
    0.216,
    trayTop + 0.069,
    tz,
    [
      [0, 0],
      [0.042, 0],
    ],
    32,
  )
  tube(
    'handle',
    m.ceramic,
    Array.from(
      { length: 13 },
      (_, i) =>
        new V(
          0.174 - 0.032 * Math.sin((i * Math.PI) / 12),
          0.517 + 0.026 * Math.cos((i * Math.PI) / 12),
          tz,
        ),
    ),
    0.006,
  )
  lathe(
    'candle',
    m.rust,
    0.365,
    trayTop,
    tz,
    [
      [0, 0],
      [0.042, 0],
      [0.042, 0.098],
      [0.037, 0.098],
      [0.037, 0.09],
      [0, 0.09],
    ],
    32,
  )
  lathe(
    'flame',
    m.led,
    0.365,
    trayTop + 0.09,
    tz,
    [
      [0, 0],
      [0.01, 0.014],
      [0.007, 0.025],
      [0, 0.047],
    ],
    16,
  )
  return {
    root,
    floorHeight,
    glass,
    roomBounds,
    colliders,
    spawnPoint: { x: 0.85, z: -1.5, yaw: -0.65 },
    dispose() {
      scene.onBeforeRenderObservable.remove(visibility)
      root.dispose()
    },
  }
}
