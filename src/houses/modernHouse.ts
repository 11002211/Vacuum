import type { Scene } from '@babylonjs/core/scene'
import { Vector3 as V } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { ceilingFixtures } from '../core/lighting'
import type { Materials } from '../core/textures'
import type { RegisterCaster } from '../core/engine'
import { createBuilders, type Builders } from './builders'
import { createLivingRoom } from './livingRoom'
import {
  houseBounds,
  roomZones,
  zones,
  doorways,
  wallSegments,
  colliders,
  spawnPoint,
  stationReservedSlot,
  windowPortal,
  getCurrentRoomName,
  furniture as f,
  rugs,
  stairs,
  treadCount,
  floorHeight,
  type Rect,
} from './houseLayout'

function architecture(b: Builders, root: TransformNode) {
  const { scene, m, place, box, rounded, register } = b
  const { w, d } = houseBounds
  rounded(
    'foundation',
    m.charcoal,
    0,
    -0.145,
    0,
    w + 0.24,
    0.12,
    d + 0.24,
    0.06,
  )
  rounded(
    'walnut fascia',
    m.walnutWood,
    0,
    -0.043,
    0,
    w + 0.22,
    0.082,
    d + 0.22,
    0.045,
  )
  rounded('inlay', m.brass, 0, -0.092, 0, w + 0.225, 0.009, d + 0.225, 0.05)
  for (const r of Object.values(zones)) {
    const wet = r === zones.kitchen || r === zones.bath
    const floor = CreateGround(r.name, { width: r.w, height: r.d }, scene)
    if (!wet) {
      // Anchor every dry floor to the same world-space parquet repeat.
      const uv = floor.getVerticesData('uv')!
      for (let i = 0; i < uv.length; i += 2) {
        uv[i] = (r.minX + uv[i] * r.w - houseBounds.minX) / 6
        uv[i + 1] = (r.minZ + uv[i + 1] * r.d - houseBounds.minZ) / 5
      }
      floor.setVerticesData('uv', uv)
    }
    place(floor, wet ? m.tile : m.oakParquet, r.x, 0, r.z, false)
  }
  for (const d of doorways) {
    const wet = d.room === zones.kitchen || d.room === zones.bath
    const strip = rounded(
      'threshold',
      wet ? m.brass : m.walnutWood,
      d.x,
      0.0035,
      d.z,
      d.w,
      0.007,
      0.085,
      0.009,
    )
    const vertices = strip.getVerticesData('position')!
    for (let i = 0; i < vertices.length; i += 3) {
      if (vertices[i + 1] >= 0) vertices[i + 2] *= 0.78
    }
    strip.setVerticesData('position', vertices)
    strip.createNormals(false)
    strip.receiveShadows = true
    strip.isPickable = false
  }
  const fabrics = {
    living: m.rug,
    mat: m.sofaFabric,
    bedroom: m.bedding,
    kids: m.pastel,
  }
  for (const key of Object.keys(rugs) as (keyof typeof rugs)[]) {
    const r = rugs[key]
    rounded(
      'binding',
      m.walnutWood,
      r.x,
      0.0015,
      r.z,
      r.w + 0.02,
      0.003,
      r.d + 0.02,
      0.09,
    )
    rounded('rug', fabrics[key], r.x, 0.0035, r.z, r.w, 0.001, r.d, 0.08)
  }
  const north = new TransformNode('north elevation', scene),
    west = new TransformNode('west elevation', scene)
  north.parent = west.parent = root
  for (const s of wallSegments) {
    const parent = s.side === 'north' ? north : s.side === 'west' ? west : root
    const vertical = s.d > s.w
    // Recess interior plaster so skirting and caps stay inside the collision footprint.
    const inset = s.side === 'interior' ? 0.032 : 0
    const face = box(
      'wall',
      m.plasterWall,
      s.x,
      (s.base + s.top) / 2,
      s.z,
      s.w - (vertical ? inset : 0),
      s.top - s.base,
      s.d - (vertical ? 0 : inset),
    )
    face.parent = parent
    if (s.side === 'north' || s.side === 'west' || s.side === 'interior')
      register(face)
    if (s.base > 0) continue
    const trim = (
      y: number,
      h: number,
      t: number,
      finish: typeof m.walnutWood,
    ) => {
      if (inset) t = Math.min(0, t - inset - 0.017)
      box(
        'trim',
        finish,
        s.x,
        y,
        s.z,
        s.w + (vertical ? t : 0),
        h,
        s.d + (vertical ? 0 : t),
      ).parent = parent
    }
    trim(0.05, 0.1, 0.044, m.skirtingWood)
    trim(0.112, 0.024, 0.054, m.skirtingWood)
    if (parent === root) trim(s.top + 0.013, 0.026, 0.024, m.walnutWood)
  }
  return { north, west }
}

// Split a worktop around a real recessed basin. Use the same lip and spout
// construction for the north-facing kitchen and the west-facing vanity.
function basin(b: Builders, r: Rect, y: number, west = false) {
  const { m, box, rounded, tube } = b
  const w = west ? 0.34 : 0.55,
    d = west ? 0.52 : 0.37
  const finish = west ? m.marbleTop : m.quartz
  for (const sign of [-1, 1]) {
    box(
      'worktop wing',
      finish,
      r.x + (sign * (w + r.w)) / 4,
      y,
      r.z,
      (r.w - w) / 2,
      0.055,
      r.d,
    )
    box(
      'worktop rim',
      finish,
      r.x,
      y,
      r.z + (sign * (d + r.d)) / 4,
      w,
      0.055,
      (r.d - d) / 2,
    )
  }
  rounded(
    'sink',
    west ? m.ceramic : m.brushedMetal,
    r.x,
    y - 0.078,
    r.z,
    w,
    0.04,
    d,
    0.05,
  )
  const dx = west ? -0.235 : 0,
    dz = west ? 0 : 0.25
  tube(
    'gooseneck',
    m.brushedMetal,
    [
      [1, 0],
      [1, 0.21],
      [0.89, 0.27],
      [0.63, 0.29],
      [0.37, 0.27],
      [0.29, 0.2],
    ].map(([k, h]) => new V(r.x + dx * k, y + h, r.z + dz * k)),
    0.014,
  )
}

function kitchen(b: Builders) {
  const { box, rounded, tube, lathe, m, contact } = b
  const { northRun: n, eastRun: e, fridge, island } = f
  for (const r of [n, e]) {
    const alongX = r === n
    const count = Math.round((alongX ? r.w : r.d) / 0.6)
    rounded(
      'toe kick',
      m.charcoal,
      r.x,
      0.06,
      r.z,
      r.w - 0.09,
      0.12,
      r.d - 0.09,
      0.018,
    )
    rounded(
      'cabinet',
      m.paleWood,
      r.x,
      0.454,
      r.z,
      r.w - 0.04,
      0.718,
      r.d - 0.04,
      0.018,
    )
    for (let i = 0; i < count; i++) {
      const x = alongX ? r.minX + (r.w * (i + 0.5)) / count : r.minX + 0.013
      const z = alongX ? r.minZ + 0.013 : r.minZ + (r.d * (i + 0.5)) / count
      const span = (alongX ? r.w : r.d) / count
      for (let j = -3; j <= 3; j++) {
        const offset = (j * span) / 7
        box(
          'fluting',
          m.walnutWood,
          x + (alongX ? offset : 0),
          0.45,
          z + (alongX ? 0 : offset),
          alongX ? span / 7 - 0.008 : 0.022,
          0.69,
          alongX ? 0.022 : span / 7 - 0.008,
        )
      }
      tube(
        'brass pull',
        m.brass,
        [-1, 1].map(
          (sign) =>
            new V(
              x + (alongX ? sign * 0.09 : -0.02),
              0.71,
              z + (alongX ? -0.02 : sign * 0.09),
            ),
        ),
        0.009,
      )
    }
  }
  basin(b, n, 0.84)
  rounded('counter', m.quartz, e.x, 0.84, e.z, e.w, 0.055, e.d, 0.014)
  box('backsplash', m.tile, n.x, 1.22, n.maxZ - 0.017, n.w, 0.73, 0.033)
  rounded(
    'wall units',
    m.skirtingWood,
    n.x,
    1.85,
    n.maxZ - 0.19,
    n.w,
    0.72,
    0.36,
    0.02,
  )
  for (let i = 1; i < 5; i++)
    box(
      'reveal',
      m.brass,
      n.minX + (i * n.w) / 5,
      1.85,
      n.maxZ - 0.372,
      0.009,
      0.68,
      0.006,
    )
  tube(
    'task light',
    m.led,
    [new V(n.minX, 1.482, n.maxZ - 0.31), new V(n.maxX, 1.482, n.maxZ - 0.31)],
    0.008,
  )
  rounded('induction', m.sensor, e.x, 0.875, e.z, 0.53, 0.016, 0.74, 0.045)
  for (const i of [-1, 1])
    for (const j of [-1, 1])
      lathe(
        'hob',
        m.brushedMetal,
        e.x + i * 0.125,
        0.885,
        e.z + j * 0.16,
        [
          [0.096, 0],
          [0.1, 0],
        ],
        32,
      )
  rounded(
    'fridge',
    m.brushedMetal,
    fridge.x,
    1,
    fridge.z,
    fridge.w,
    2,
    fridge.d,
    0.048,
  )
  box(
    'freezer seam',
    m.charcoal,
    fridge.x,
    0.65,
    fridge.minZ,
    fridge.w - 0.06,
    0.018,
    0.01,
  )
  for (const y of [0.37, 1.3])
    tube(
      'pull',
      m.brass,
      [-0.2, 0.2].map(
        (h) => new V(fridge.maxX - 0.09, y + h, fridge.minZ - 0.02),
      ),
      0.014,
    )
  contact(island.x, island.z, island.w + 0.4, island.d + 0.32)
  rounded(
    'cabinet',
    m.sofaFabric,
    island.x,
    0.433,
    island.z,
    island.w - 0.12,
    0.864,
    island.d - 0.13,
    0.04,
  )
  rounded(
    'counter',
    m.quartz,
    island.x,
    0.89,
    island.z,
    island.w,
    0.055,
    island.d,
    0.055,
  )
  for (const s of [f.stoolA, f.stoolB]) {
    lathe(
      'pedestal',
      m.brass,
      s.x,
      0,
      s.z,
      [
        [0, 0],
        [0.17, 0],
        [0.15, 0.023],
        [0.023, 0.05],
        [0.023, 0.57],
        [0.12, 0.59],
      ],
      24,
    )
    lathe(
      'seat',
      m.rust,
      s.x,
      0.586,
      s.z,
      [
        [0, 0],
        [0.178, 0],
        [s.w / 2, 0.042],
        [0.17, 0.07],
        [0, 0.084],
      ],
      32,
    )
  }
}

function foyer(b: Builders) {
  const { box, rounded, tube, m } = b
  const rise = 0.194,
    run = stairs.d / treadCount
  for (let i = 0; i < treadCount; i++) {
    const z = stairs.minZ + run * (i + 0.5),
      y = rise * (i + 1)
    rounded(
      'tread',
      m.oakParquet,
      stairs.x,
      y - 0.054,
      z,
      stairs.w,
      0.072,
      run,
      0.023,
    )
    // Close the last nosing's rear reveal where it meets the landing.
    const extension = i === treadCount - 1 ? 0.005 : 0
    rounded(
      'nosing',
      m.paleWood,
      stairs.x,
      y - 0.01,
      z + extension / 2,
      stairs.w - 0.015,
      0.02,
      run - 0.01 + extension,
      0.016,
    )
    box(
      'stringer',
      m.brushedMetal,
      stairs.x,
      y - rise / 2 - 0.07,
      z,
      0.14,
      rise,
      0.13,
    )
  }
  const landingY = rise * treadCount
  const depth = houseBounds.maxZ - stairs.maxZ
  box(
    'walnut landing',
    m.walnutWood,
    stairs.x,
    landingY - 0.045,
    stairs.maxZ + depth / 2,
    stairs.w,
    0.09,
    depth,
  )
  box(
    'stairwell header',
    m.charcoal,
    stairs.x,
    (landingY + 2.58) / 2,
    houseBounds.maxZ - 0.009,
    stairs.w,
    2.58 - landingY,
    0.018,
  ).isPickable = false
  const slope = Math.atan2(rise, run)
  const handrail = [0, treadCount - 1].map(
    (i) =>
      new V(
        stairs.minX + 0.036,
        rise * (i + 1) + 0.78,
        stairs.minZ + run * (i + 0.5),
      ),
  )
  tube('handrail', m.brushedMetal, handrail, 0.024)
  const mid = V.Center(handrail[0], handrail[1])
  box(
    'balustrade',
    m.windowGlass,
    mid.x,
    mid.y - 0.36,
    mid.z,
    0.024,
    0.53,
    V.Distance(handrail[0], handrail[1]),
  ).rotation.x = -slope
  for (const p of [...handrail, mid])
    tube('post', m.brushedMetal, [p, p.subtract(new V(0, 0.8, 0))], 0.018)
  const r = f.bench
  rounded('seat', m.sofaFabric, r.x, 0.46, r.z, r.w, 0.09, r.d, 0.05)
  for (const z of [r.minZ + 0.04, r.maxZ - 0.04])
    rounded('end', m.walnutWood, r.x, 0.21, z, r.w, 0.42, 0.055, 0.014)
  for (const y of [0.095, 0.26])
    box('shoe shelf', m.paleWood, r.x, y, r.z, r.w - 0.02, 0.028, r.d - 0.08)
  const outlet = stationReservedSlot
  box(
    'outlet',
    m.skirtingWood,
    outlet.x,
    0.27,
    outlet.maxZ - 0.014,
    0.17,
    0.135,
    0.028,
  )
  for (const dx of [-0.028, 0.028])
    box(
      'socket',
      m.charcoal,
      outlet.x + dx,
      0.27,
      outlet.maxZ - 0.03,
      0.014,
      0.022,
      0.008,
    )
}

function bedrooms(b: Builders) {
  const { box, rounded, tube, lathe, m, contact } = b
  for (const r of [f.bed, f.single]) {
    const single = r === f.single,
      finish = single ? m.paleWood : m.walnutWood
    contact(r.x, r.z, r.w + 0.44, r.d + 0.55)
    rounded('bed', finish, r.x, 0.148, r.z, r.w, 0.29, r.d, 0.055)
    rounded(
      'cushion',
      m.bedding,
      r.x,
      0.38,
      r.z + 0.045,
      r.w - 0.06,
      0.23,
      r.d - 0.12,
      0.085,
    )
    rounded(
      'cushion',
      single ? m.stripe : m.bedding,
      r.x,
      0.518,
      r.z + 0.306,
      r.w - 0.025,
      0.144,
      r.d - 0.64,
      0.084,
    )
    rounded(
      'cushion',
      single ? m.pastel : m.sofaFabric,
      r.x,
      0.605,
      r.maxZ - 0.36,
      r.w - 0.04,
      0.075,
      0.47,
      0.07,
    )
    rounded('headboard', finish, r.x, 0.5, r.minZ + 0.06, r.w, 1, 0.12, 0.036)
    if (!single)
      for (let i = 0; i < 12; i++)
        rounded(
          'rib',
          m.bedding,
          r.minX + (r.w * (i + 0.5)) / 12,
          0.712,
          r.minZ + 0.14,
          r.w / 12 - 0.008,
          0.61,
          0.093,
          0.043,
        )
    for (const side of single ? [0] : [-1, 1])
      for (let row = 0; row < 2; row++) {
        const pillow = rounded(
          'cushion',
          row ? (single ? m.rust : m.sofaFabric) : m.skirtingWood,
          r.x + side * 0.42,
          0.69 - row * 0.07,
          r.minZ + 0.31 + row * 0.17,
          row ? 0.57 : 0.75,
          0.17,
          row ? 0.32 : 0.46,
          0.078,
        )
        pillow.rotation.x = -1.03
      }
  }
  for (const r of [f.standA, f.standB]) {
    rounded('cabinet', m.walnutWood, r.x, 0.272, r.z, r.w, 0.52, r.d, 0.026)
    for (const y of [0.16, 0.407]) {
      box('drawer', m.paleWood, r.x, y, r.maxZ, r.w - 0.04, 0.226, 0.012)
      box('handle', m.brass, r.x, y, r.maxZ + 0.018, 0.12, 0.019, 0.022)
    }
    lathe(
      'lamp foot',
      m.brass,
      r.x,
      0.536,
      r.z,
      [
        [0, 0],
        [0.106, 0],
        [0.101, 0.024],
        [0.016, 0.05],
        [0.016, 0.22],
      ],
      24,
    )
    lathe(
      'lamp shade',
      m.bulb,
      r.x,
      0.735,
      r.z,
      [
        [0.153, 0],
        [0.104, 0.195],
        [0.098, 0.19],
      ],
      32,
    )
  }
  const w = f.wardrobe
  rounded('wardrobe', m.paleWood, w.x, 1.025, w.z, w.w, 2.05, w.d, 0.026)
  for (let i = 0; i < 4; i++) {
    const z = w.minZ + (w.d * (i + 0.5)) / 4
    box('door', m.skirtingWood, w.minX, 1.06, z, 0.02, 1.94, w.d / 4 - 0.012)
    const pull = z + (i % 2 ? -1 : 1) * 0.19
    tube(
      'wardrobe pull',
      m.brass,
      [new V(w.minX - 0.026, 0.89, pull), new V(w.minX - 0.026, 1.31, pull)],
      0.012,
    )
  }
  const desk = f.desk,
    chair = f.chair,
    shelf = f.shelf
  rounded(
    'tabletop',
    m.paleWood,
    desk.x,
    0.74,
    desk.z,
    desk.w,
    0.064,
    desk.d,
    0.035,
  )
  for (const sign of [-1, 1])
    rounded(
      'trestle',
      m.sofaFabric,
      desk.x,
      0.36,
      desk.z + sign * (desk.d / 2 - 0.08),
      desk.w - 0.07,
      0.72,
      0.063,
      0.023,
    )
  for (let i = 0; i < 3; i++)
    rounded(
      'notebook',
      [m.stripe, m.rust, m.bedding][i],
      desk.x,
      0.789 + 0.034 * i,
      desk.z + 0.43,
      0.23,
      0.032,
      0.33,
      0.01,
    ).rotation.y = i * 0.11
  rounded(
    'seat',
    m.stripe,
    chair.x - 0.035,
    0.43,
    chair.z,
    chair.w - 0.07,
    0.075,
    chair.d,
    0.055,
  )
  rounded(
    'backrest',
    m.paleWood,
    chair.maxX - 0.035,
    0.615,
    chair.z,
    0.07,
    0.48,
    chair.d,
    0.028,
  )
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      tube(
        'leg',
        m.walnutWood,
        [
          new V(chair.x + x * 0.19, 0, chair.z + z * 0.19),
          new V(chair.x + x * 0.14, 0.4, chair.z + z * 0.14),
        ],
        0.024,
      )
  for (const y of [0.043, 0.36, 0.68])
    rounded(
      'shelf',
      m.paleWood,
      shelf.x,
      y,
      shelf.z,
      shelf.w,
      0.06,
      shelf.d,
      0.021,
    )
  for (let i = 0; i < 4; i++)
    box(
      'divider',
      m.skirtingWood,
      shelf.minX + 0.025 + (i * (shelf.w - 0.05)) / 3,
      0.36,
      shelf.z,
      0.05,
      0.62,
      shelf.d,
    )
  const colors = [m.rust, m.leafLight, m.stripe, m.brass, m.sofaFabric]
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 5; j++) {
      const h = 0.16 + ((i + j) % 3) * 0.042
      rounded(
        'book',
        colors[(i + j) % 5],
        shelf.minX + 0.115 + i * 0.556 + j * 0.084,
        0.39 + h / 2,
        shelf.z,
        0.078,
        h,
        0.27,
        0.008,
      )
    }
    for (let j = 0; j < 2; j++)
      rounded(
        'block',
        colors[i + j],
        shelf.minX + 0.175 + i * 0.556 + j * 0.22,
        0.164,
        shelf.z,
        0.18,
        0.18,
        0.18,
        0.021,
      )
  }
}

function bathroom(b: Builders) {
  const { rounded, lathe, tube, box, m } = b
  const r = f.vanity
  rounded('vanity', m.walnutWood, r.x, 0.561, r.z, r.w, 0.38, r.d, 0.026)
  basin(b, r, 0.852, true)
  for (const y of [0.46, 0.655])
    box('pull', m.brass, r.maxX + 0.008, y, r.z, 0.02, 0.017, r.d * 0.48)
  box('mirror backing', m.tile, r.minX, 1.3, r.z, 0.044, 1.52, r.d)
  for (const [finish, dx, radius] of [
    [m.led, 0.041, 0.42],
    [m.brass, 0.055, 0.399],
    [m.brushedMetal, 0.068, 0.38],
  ] as const) {
    lathe(
      'round mirror',
      finish,
      r.minX + dx,
      1.48,
      r.z,
      [
        [0, 0],
        [radius, 0],
        [radius, 0.012],
        [0, 0.012],
      ],
      56,
    ).rotation.z = -Math.PI / 2
  }
  const shower = f.shower
  box(
    'shower screen',
    m.windowGlass,
    shower.x,
    0.97,
    shower.z,
    shower.w,
    1.94,
    shower.d,
  )
  for (const y of [0.03, 1.94])
    box(
      'channel',
      m.brushedMetal,
      shower.x,
      y,
      shower.z,
      shower.w + 0.014,
      0.036,
      shower.d,
    )
  const head = shower.x + 0.59
  tube(
    'riser',
    m.brass,
    [
      new V(head, 0.14, shower.minZ + 0.09),
      new V(head, 1.91, shower.minZ + 0.09),
      new V(head, 1.98, shower.minZ + 0.17),
      new V(head, 1.98, shower.z),
    ],
    0.018,
  )
  lathe(
    'rain head',
    m.brushedMetal,
    head,
    1.94,
    shower.z,
    [
      [0, 0],
      [0.14, 0],
      [0.14, 0.025],
      [0, 0.042],
    ],
    32,
  )
  const wc = f.toilet
  rounded(
    'cistern',
    m.ceramic,
    wc.x,
    0.365,
    wc.minZ + 0.1,
    wc.w,
    0.73,
    0.2,
    0.054,
  )
  rounded(
    'flush',
    m.brushedMetal,
    wc.x,
    0.739,
    wc.minZ + 0.1,
    0.096,
    0.02,
    0.053,
    0.02,
  )
  lathe('bowl', m.ceramic, wc.x, 0, wc.z + 0.1, [
    [0, 0],
    [0.146, 0],
    [0.13, 0.18],
    [0.2, 0.33],
    [0.207, 0.399],
    [0.151, 0.399],
    [0.11, 0.29],
    [0, 0.29],
  ]).scaling.z = 1.43
  rounded(
    'lid',
    m.skirtingWood,
    wc.x,
    0.423,
    wc.z + 0.1,
    0.416,
    0.045,
    0.597,
    0.2,
  )
}

function createCeiling({ scene, m, register }: Builders, root: TransformNode) {
  const blocker = new StandardMaterial('ceiling shadow caster', scene)
  blocker.alpha = 1
  blocker.disableColorWrite = true
  blocker.disableDepthWrite = true
  blocker.disableLighting = true
  const ceiling = CreateGround(
    'ceiling',
    { width: houseBounds.w, height: houseBounds.d },
    scene,
  )
  ceiling.parent = root
  ceiling.position.set(houseBounds.x, 2.6, houseBounds.z)
  ceiling.material = blocker
  ceiling.isPickable = false
  ceiling.receiveShadows = false
  register(ceiling)

  const diffuser = new StandardMaterial('warm ceiling diffuser', scene)
  diffuser.disableLighting = true
  for (const [name, center] of ceilingFixtures) {
    const rim = CreateCylinder(
      name + ' trim',
      { diameter: 0.23, height: 0.036, tessellation: 32 },
      scene,
    )
    rim.parent = root
    rim.position.copyFrom(center)
    rim.position.y += 0.022
    rim.material = m.brushedMetal
    const disc = CreateCylinder(
      name + ' diffuser',
      { diameter: 0.196, height: 0.01, tessellation: 32 },
      scene,
    )
    disc.parent = root
    disc.position.copyFrom(center)
    disc.material = diffuser
  }
  return {
    update(lamp: number) {
      const glow = 0.36 + lamp * 0.53
      diffuser.emissiveColor.set(glow, glow * 0.78, glow * 0.51)
    },
    dispose() {
      blocker.dispose()
      diffuser.dispose()
    },
  }
}

// A disabled elevation also disappears from the sun's explicit shadow list.
// Mask only the camera view, including the window panes attached after setup.
function elevationVisibility(elevation: TransformNode) {
  let visible = true
  return (show: boolean) => {
    if (show === visible) return
    visible = show
    for (const mesh of elevation.getChildMeshes())
      mesh.layerMask = show ? 0x0fffffff : 0
  }
}

export function createModernHouse(
  scene: Scene,
  materials: Materials,
  register: RegisterCaster,
) {
  const root = new TransformNode('modern house', scene)
  const b = createBuilders(root, materials, register)
  const { north, west } = architecture(b, root)
  const ceiling = createCeiling(b, root)
  const glass = createLivingRoom(b, north, west)
  kitchen(b)
  foyer(b)
  bedrooms(b)
  bathroom(b)
  root.computeWorldMatrix(true)
  for (const mesh of root.getChildMeshes()) {
    mesh.computeWorldMatrix(true)
    mesh.freezeWorldMatrix()
    mesh.isPickable = false
  }
  const showNorth = elevationVisibility(north)
  const showWest = elevationVisibility(west)
  const cutaway = scene.onBeforeRenderObservable.add(() => {
    const eye = scene.activeCamera!.position
    showNorth(eye.z < houseBounds.maxZ)
    showWest(eye.x > houseBounds.minX)
  })
  return {
    root,
    glass,
    houseBounds,
    roomZones,
    colliders,
    spawnPoint,
    stationReservedSlot,
    windowPortal,
    getCurrentRoomName,
    floorHeight,
    updateFixtures: ceiling.update,
    dispose() {
      scene.onBeforeRenderObservable.remove(cutaway)
      root.dispose()
      ceiling.dispose()
    },
  }
}
