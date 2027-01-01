import { CreateRibbon } from '@babylonjs/core/Meshes/Builders/ribbonBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Vector3 as V } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import type { Material } from '@babylonjs/core/Materials/material'
import { outline, type Builders } from './builders'
import {
  furniture as f,
  windowPortal,
  sconcePosition,
  zones,
} from './houseLayout'

export function createLivingRoom(
  builders: Builders,
  north: TransformNode,
  west: TransformNode,
) {
  const { scene, place, lathe, tube, rounded, box, contact, m, register } =
    builders
  const walls = [north, west]
  const { minX: westX, maxZ: back, maxX: eastX, minZ: front } = zones.living
  const {
    walnutWood: wood,
    skirtingWood: trim,
    brushedMetal: steel,
    sofaFabric: linen,
  } = m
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
    if (i === 0 && mat === trim) register(mesh)
    return mesh
  }
  const { center: opening, width, height } = windowPortal
  const glass = panel(
    0,
    m.windowGlass,
    opening.x,
    opening.y,
    opening.z + 0.07,
    width,
    height,
    0.01,
  )
  glass.isPickable = false
  glass.receiveShadows = false
  for (const i of [-1.5, -0.5, 0.5, 1.5])
    panel(
      0,
      trim,
      opening.x + ((width - 0.04) * i) / 3,
      opening.y,
      back + 0.02,
      0.055,
      height + 0.04,
      0.13,
    )
  for (const h of [-height / 2 + 0.02, 0.33, height / 2 - 0.02])
    panel(
      0,
      trim,
      opening.x,
      opening.y + h,
      back + 0.02,
      width + 0.04,
      0.055,
      0.13,
    )
  panel(
    0,
    trim,
    opening.x,
    opening.y - height / 2,
    back - 0.03,
    width + 0.14,
    0.055,
    0.31,
  )
  // A walnut feature panel and a pair of framed reliefs.
  for (let i = 0; i < 13; i++)
    panel(
      0,
      wood,
      eastX - 0.98 + i * 0.071,
      1.36,
      back - 0.02,
      0.048,
      2.48,
      0.046,
    )
  for (const x of [f.sofa.x - 0.505, f.sofa.x + 0.505]) {
    panel(0, wood, x, 1.64, back - 0.035, 0.82, 1.13, 0.055)
    panel(0, trim, x, 1.64, back - 0.069, 0.77, 1.08, 0.018)
    const disc = place(
      CreateSphere('sun', { diameter: 0.43, segments: 24 }, scene),
      x < f.sofa.x ? m.rust : linen,
      x,
      1.79,
      back - 0.09,
      false,
    )
    disc.scaling.z = 0.035
    disc.parent = walls[0]
    for (let j = 0; j < 5; j++)
      panel(
        0,
        x < f.sofa.x ? linen : m.rust,
        x,
        1.28 + j * 0.052,
        back - 0.09,
        0.53 - j * 0.045,
        0.033,
        0.015,
      )
  }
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

  const { x: sx, z: sz } = f.sofa
  contact(sx, sz, 3.5, 1.6)
  for (const side of [-1, 1]) {
    for (const end of [-1, 1])
      leg(sx + side * 1.09, sz + end * 0.34, 0.19, side * 0.1)
    rounded(
      'arm',
      linen,
      sx + side * (f.sofa.w / 2 - 0.1),
      0.425,
      sz,
      0.2,
      0.44,
      f.sofa.d,
      0.095,
    )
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
    cushion(x, 0.39, sz - 0.05, 0.682, 0.165, 0.82, 0, linen)
    cushion(x, 0.673, sz + 0.298, 0.684, 0.19, 0.615, 1.76, linen)
  }
  for (const s of [-1, 1])
    cushion(
      sx + s * 0.81,
      0.64,
      sz + 0.01,
      0.372,
      0.15,
      0.392,
      1.91,
      s < 0 ? m.rust : m.lampShadeFabric,
    )

  const { x: tx, z: tz } = f.table
  contact(tx, tz, 1.9, 1.08)
  for (const side of [-1, 1]) {
    for (const end of [-1, 1])
      leg(tx + side * 0.56, tz + end * 0.24, 0.4, side * 0.16)
    tube(
      'stretcher',
      steel,
      [
        new V(tx + side * 0.54, 0.13, tz - 0.24),
        new V(tx + side * 0.54, 0.13, tz + 0.24),
      ],
      0.012,
    )
  }
  rounded('apron', wood, tx, 0.37, tz, 1.25, 0.06, 0.6, 0.13)
  rounded('bevel', m.marbleTop, tx, 0.405, tz, 1.32, 0.026, 0.67, 0.15)
  rounded('slab', m.marbleTop, tx, 0.436, tz, f.table.w, 0.042, f.table.d, 0.16)

  const { x: lx, z: lz } = f.lamp
  contact(lx, lz, 0.65, 0.65)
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
    [
      new V(opening.x - width / 2 - 0.22, 2.42, back - 0.18),
      new V(opening.x + width / 2 + 0.22, 2.42, back - 0.18),
    ],
    0.017,
  )
  rod.parent = walls[0]
  for (const x of [opening.x - width / 2, opening.x + width / 2]) {
    const folds = [0.15, 0.27, 1.32, 2.36, 2.4].map((y) =>
      Array.from({ length: 57 }, (_, j) => {
        const t = j / 56
        return new V(
          x + (t - 0.5) * (0.43 - 0.052 * y),
          y,
          back - 0.183 + 0.049 * Math.sin(t * 10 * Math.PI),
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
            back - 0.18 + 0.034 * Math.sin((k * Math.PI) / 8),
          ),
      )
      tube('ring', m.brass, path, 0.0045).parent = walls[0]
    }
  }

  const { x: cx, z: cz } = f.console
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
  rounded(
    'overhang',
    wood,
    cx,
    0.484,
    cz,
    f.console.w,
    0.035,
    f.console.d,
    0.035,
  )
  tube(
    'cove light',
    m.led,
    [new V(cx + 0.18, 0.109, cz - 0.83), new V(cx + 0.18, 0.109, cz + 0.83)],
    0.006,
  )

  for (let door = 0; door < 3; door++) {
    const center = cz + (door - 1) * 0.59
    for (let j = -7; j <= 7; j++)
      box(
        'reed',
        wood,
        cx + 0.211,
        0.292,
        center + j * 0.038,
        0.018,
        0.318,
        0.023,
      )
    tube(
      'pull',
      m.brass,
      [new V(cx + 0.226, 0.25, center), new V(cx + 0.226, 0.35, center)],
      0.009,
    )
  }

  for (const end of [-1, 1]) {
    tube(
      'TV foot',
      m.charcoal,
      [
        new V(cx + 0.13, 0.503, cz + 0.39 * end),
        new V(cx - 0.07, 0.61, cz + 0.39 * end),
        new V(cx - 0.17, 0.503, cz + 0.39 * end),
      ],
      0.012,
    )
  }
  rounded('bezel', m.charcoal, cx - 0.07, 0.963, cz, 0.048, 0.75, 1.31, 0.016)
  rounded(
    'screen',
    m.display,
    cx - 0.044,
    0.963,
    cz,
    0.009,
    0.714,
    1.271,
    0.004,
  )
  lathe('bud vase', m.ceramic, cx + 0.07, 0.502, cz + 0.754, [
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
      cx + 0.076,
      0.521 + 0.037 * j,
      cz - 0.745,
      0.19,
      0.036,
      0.252,
      0.008,
    ).rotation.y = (j - 1) * 0.09
  // Wall fittings follow the cutaway visibility of their host wall.
  const az = front + 0.61
  panel(1, wood, westX + 0.044, 1.55, az, 0.052, 1.26, 0.84)
  panel(1, trim, westX + 0.075, 1.55, az, 0.018, 1.2, 0.78)
  for (let i = 0; i < 3; i++) {
    const tile = place(
      CreateSphere('relief', { diameter: 0.42, segments: 16 }, scene),
      [m.rust, m.charcoal, m.brass][i],
      westX + 0.09 + i * 0.006,
      1.24 + i * 0.29,
      az + ((i % 2) - 0.5) * 0.18,
      false,
    )
    tile.scaling.set(0.03, 1, 0.86)
    tile.parent = walls[1]
  }
  const { y: sy, z: wallZ } = sconcePosition
  panel(1, m.brass, westX + 0.037, sy, wallZ, 0.065, 0.32, 0.112)
  panel(1, m.brass, westX + 0.09, sy, wallZ, 0.09, 0.055, 0.052)
  lathe(
    'opal diffuser',
    m.bulb,
    westX + 0.132,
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
      westX + 0.132,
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
  panel(1, trim, westX + 0.036, 0.21, wallZ - 0.24, 0.028, 0.135, 0.16)
  for (const z of [wallZ - 0.267, wallZ - 0.213])
    panel(1, m.charcoal, westX + 0.054, 0.21, z, 0.01, 0.018, 0.012)

  function plant(x: number, z: number, height: number) {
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
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4,
        axis = new V(Math.cos(a), 0, Math.sin(a))
      const reach = 0.09 + i * 0.013
      const start = new V(x, 0.36, z)
      const tip = start.add(axis.scale(reach))
      tip.y += height * (1 - i * 0.044)
      const bend = V.Lerp(start, tip, 0.58).subtract(axis.scale(0.07))
      tube(
        'stem',
        m.leaf,
        [start, V.Lerp(start, bend, 0.6), bend, V.Lerp(bend, tip, 0.42), tip],
        0.005,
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
      )
    }
  }
  plant(f.fern.x, f.fern.z, 0.68)
  plant(f.palm.x, f.palm.z, 1.06)
  const trayTop = 0.474
  lathe('saucer tray', m.ceramic, tx + 0.12, 0.457, tz, [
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
    tx + 0.056,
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
    tx + 0.056,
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
          tx + 0.014 - 0.032 * Math.sin((i * Math.PI) / 12),
          0.517 + 0.026 * Math.cos((i * Math.PI) / 12),
          tz,
        ),
    ),
    0.006,
  )
  lathe(
    'candle',
    m.rust,
    tx + 0.205,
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
    tx + 0.205,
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

  return glass
}
