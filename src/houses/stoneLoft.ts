import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 as V } from '@babylonjs/core/Maths/math.vector'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { RegisterCaster } from '../core/engine'
import type { Materials } from '../core/textures'
import { createBuilders, type Builders } from './builders'
import {
  loftLayout as layout,
  loftFurniture as furniture,
  raisedFurniture,
} from './loftLayout'
export { loftLayout } from './loftLayout'

function finishes(scene: Scene, m: Materials) {
  const materials: PBRMaterial[] = [],
    textures: DynamicTexture[] = []
  function finish(
    name: string,
    color: string,
    roughness: number,
    metallic = 0,
  ) {
    const p = new PBRMaterial(name, scene)
    p.albedoColor = Color3.FromHexString(color).toLinearSpace()
    p.roughness = roughness
    p.metallic = metallic
    materials.push(p)
    return p
  }
  let seed = 1327
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function painted(
    name: string,
    roughness: number,
    paint: (c: CanvasRenderingContext2D) => void,
  ) {
    const p = finish(name, '#ffffff', roughness)
    const texture = new DynamicTexture(name, 512, scene, true)
    texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE
    const c = texture.getContext() as CanvasRenderingContext2D
    paint(c)
    texture.update()
    textures.push(texture)
    p.albedoTexture = texture
    return p
  }
  const brick = painted('reclaimed brick', 0.92, (c) => {
    c.fillStyle = '#968377'
    c.fillRect(0, 0, 512, 512)
    for (let row = 0; row < 16; row++) {
      for (let x = -(row % 2) * 32; x < 512; x += 64) {
        const y = row * 32
        c.fillStyle = '#58392f'
        c.fillRect(x + 1, y + 1, 62, 30)
        c.fillStyle = [
          '#9b5039',
          '#aa6345',
          '#854535',
          '#a85a42',
          '#824233',
          '#b66d51',
        ][Math.floor(rand() * 6)]
        c.fillRect(x + 2, y + 2, 60, 27)
        c.fillStyle = '#f6c89755'
        c.fillRect(x + 3, y + 2, 58, 1)
      }
    }
    for (let i = 0; i < 25000; i++) {
      c.fillStyle = rand() < 0.5 ? '#32160629' : '#ffdfb42e'
      c.fillRect(rand() * 512, rand() * 512, 1 + rand() * 5, 1 + rand() * 2)
    }
  })
  const oak = painted('smoked oak', 0.47, (c) => {
    c.fillStyle = '#311d19'
    c.fillRect(0, 0, 512, 512)
    for (let row = 0; row < 8; row++) {
      for (let x = -((row * 93) % 256); x < 512; x += 256) {
        const y = row * 64
        c.fillStyle = ['#764b34', '#64422f', '#82583e', '#684031'][
          Math.floor(rand() * 4)
        ]
        c.fillRect(x + 1, y + 1, 254, 62)
        for (let i = 0; i < 120; i++) {
          const a = x + rand() * 180,
            b = y + 4 + rand() * 56
          c.strokeStyle = i % 2 ? '#f8bd7c22' : '#26120f36'
          c.beginPath()
          c.moveTo(a, b)
          c.quadraticCurveTo(
            a + 35,
            b + rand() * 8 - 4,
            a + 74,
            b + rand() * 3 - 1.5,
          )
          c.stroke()
        }
      }
    }
  })
  const rug = painted('kilim', 0.97, (c) => {
    c.fillStyle = '#702535'
    c.fillRect(0, 0, 512, 512)
    const gold = '#cc9e67',
      olive = '#65613c'
    for (const inset of [12, 24, 48, 56]) {
      c.lineWidth = inset === 24 ? 15 : 3
      c.strokeStyle = inset === 24 ? olive : gold
      c.strokeRect(inset, inset, 512 - 2 * inset, 512 - 2 * inset)
    }
    c.translate(256, 256)
    c.rotate(Math.PI / 4)
    for (const size of [124, 99, 80, 58, 32]) {
      c.fillStyle = size % 2 === 1 ? gold : size === 58 ? '#802e39' : olive
      c.fillRect(-size, -size, size * 2, size * 2)
    }
    c.resetTransform()
    for (let i = 0; i < 512; i += 3) {
      c.fillStyle = '#130a0845'
      c.fillRect(0, i, 512, 1)
      c.fillStyle = '#ffe1bf25'
      c.fillRect(i, 0, 1, 512)
    }
  })
  const slate = finish('slate', '#454c51', 0.51)
  slate.albedoTexture = m.tile.albedoTexture
  slate.bumpTexture = m.tile.bumpTexture
  return {
    brick,
    oak,
    rug,
    slate,
    iron: finish('blackened steel', '#34383e', 0.38, 0.68),
    leather: finish('saddle leather', '#663724', 0.45),
    enamel: finish('green enamel', '#1d403c', 0.27, 0.22),
    ember: finish('embers', '#be4011', 0.82),
    bulb: finish('tungsten', '#ffd49a', 0.26),
    dispose() {
      for (const p of materials) p.dispose()
      for (const t of textures) t.dispose()
    },
  }
}
type Finishes = ReturnType<typeof finishes>

// Project in metres to keep the mortar courses and planks aligned across seams.
function project(mesh: Mesh, width: number, height: number) {
  const p = mesh.getVerticesData('position')!,
    n = mesh.getVerticesData('normal')!
  const uv: number[] = []
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i] + mesh.position.x,
      y = p[i + 1] + mesh.position.y,
      z = p[i + 2] + mesh.position.z
    uv.push(
      (Math.abs(n[i]) > 0.5 ? z : x) / width,
      (Math.abs(n[i + 1]) > 0.5 ? z : y) / height,
    )
  }
  mesh.setVerticesData('uv', uv)
  return mesh
}

function shell(
  b: Builders,
  f: Finishes,
  north: TransformNode,
  west: TransformNode,
  notch: TransformNode,
) {
  const { box, scene, place, register, m } = b
  const ceiling = new StandardMaterial('loft shadow roof', scene)
  ceiling.alpha = 1
  ceiling.disableColorWrite = ceiling.disableDepthWrite = true
  for (const { name, x, z, w, d } of layout.roomZones) {
    const wet = layout.tileRooms.includes(name)
    box('plinth', f.iron, x, -0.1, z, w, 0.19, d)
    const floor = place(
      CreateGround(name, { width: w, height: d }, scene),
      wet ? f.slate : f.oak,
      x,
      0,
      z,
      false,
    )
    project(floor, wet ? 2.4 : 4, wet ? 2.4 : 2)
    const roof = place(
      CreatePlane(
        'roof',
        { width: w, height: d, sideOrientation: Mesh.DOUBLESIDE },
        scene,
      ),
      ceiling,
      x,
      2.6,
      z,
      false,
    )
    roof.rotation.x = Math.PI / 2
    roof.receiveShadows = false
    register(roof)
  }
  for (const s of layout.wallSegments) {
    const wall = project(
      box(
        'brickwork',
        f.brick,
        s.x,
        (s.base + s.top) / 2,
        s.z,
        s.w,
        s.top - s.base,
        s.d,
      ),
      1.92,
      1.92,
    )
    if (s.side === 'north')
      wall.parent = s.z > layout.windowPortal.center.z ? north : notch
    if (s.side === 'west') wall.parent = west
    register(wall)
    if (s.top < 2 && s.side !== 'north')
      box(
        'steel coping',
        f.iron,
        s.x,
        s.top + 0.014,
        s.z,
        s.w + 0.008,
        0.028,
        s.d + 0.008,
      )
  }
  for (const d of layout.doorways)
    box('threshold', m.brass, d.x, 0.0035, d.z, d.w, 0.007, d.d)
  const {
    center: { x, y, z },
    width: w,
    height: h,
  } = layout.windowPortal
  const glass = place(
    CreatePlane(
      'factory glass',
      { width: w, height: h, sideOrientation: Mesh.DOUBLESIDE },
      scene,
    ),
    m.windowGlass,
    x,
    y,
    z,
    false,
  )
  glass.parent = north
  glass.receiveShadows = false
  for (let i = 0; i <= 5; i++) {
    const post = box(
      'mullion',
      f.iron,
      x + w * (i / 5 - 0.5),
      y,
      z,
      i === 0 || i === 5 ? 0.085 : 0.035,
      h,
      0.11,
    )
    post.parent = north
    register(post)
  }
  for (let i = 0; i <= 3; i++) {
    const rail = box(
      'transom',
      f.iron,
      x,
      y + h * (i / 3 - 0.5),
      z,
      w,
      i === 0 || i === 3 ? 0.08 : 0.035,
      0.12,
    )
    rail.parent = north
    register(rail)
  }
  box(
    'sill',
    m.walnutWood,
    x,
    y - h / 2 - 0.04,
    z - 0.04,
    w + 0.18,
    0.08,
    0.32,
  ).parent = north
  return { glass, ceiling }
}

function lounge(b: Builders, f: Finishes, north: TransformNode) {
  const { scene, place, box, rounded, register, contact, m } = b
  const { hearth: h, sofa: s, trunk: t, rug } = furniture
  place(
    CreateGround('kilim', { width: rug.w, height: rug.d }, scene),
    f.rug,
    rug.x,
    0.005,
    rug.z,
    false,
  )
  const masonry = (x: number, y: number, w: number, height: number) => {
    const block = project(
      box('chimney', f.brick, x, y, h.z + 0.045, w, height, h.d - 0.09),
      1.92,
      1.92,
    )
    block.parent = north
    register(block)
  }
  masonry(h.x, 1.78, h.w, 1.64)
  for (const side of [-1, 1]) masonry(h.x + side * 0.705, 0.48, 0.29, 0.96)
  box(
    'firebox',
    m.darkRubber,
    h.x,
    0.52,
    h.maxZ - 0.06,
    1.12,
    0.88,
    0.12,
  ).parent = north
  rounded('slab', m.quartz, h.x, 0.065, h.z, h.w, 0.13, h.d, 0.04).parent =
    north
  rounded(
    'mantel',
    m.walnutWood,
    h.x,
    1.03,
    h.minZ + 0.07,
    h.w + 0.07,
    0.13,
    0.36,
    0.034,
  ).parent = north
  for (const sign of [-1, 1]) {
    const log = rounded(
      'charred timber',
      m.charcoal,
      h.x,
      0.215,
      h.z + sign * 0.095,
      0.94,
      0.17,
      0.17,
      0.07,
    )
    log.rotation.z = sign * 0.085
    log.parent = north
  }
  for (let i = -3; i <= 3; i++) {
    const height = 0.08 + 0.16 * Math.cos(i * 1.23) ** 2
    rounded(
      'coals',
      f.ember,
      h.x + i * 0.135,
      0.22 + height / 2,
      h.z,
      0.143,
      height,
      0.16,
      0.055,
    ).parent = north
  }
  box(
    'ember strip',
    f.ember,
    h.x,
    0.153,
    h.minZ + 0.15,
    0.96,
    0.043,
    0.095,
  ).parent = north

  contact(s.x, s.z, s.w, s.d)
  rounded('frame', m.walnutWood, s.x, 0.215, s.z, s.w, 0.11, s.d, 0.07)
  for (const sign of [-1, 1]) {
    rounded(
      'arm',
      f.leather,
      s.x,
      0.446,
      s.z + sign * 1.088,
      s.w,
      0.43,
      0.224,
      0.106,
    )
    rounded(
      'cushion',
      f.leather,
      s.x + 0.09,
      0.375,
      s.z + sign * 0.487,
      0.78,
      0.24,
      0.973,
      0.09,
    )
    rounded(
      'cushion',
      f.leather,
      s.x - 0.338,
      0.62,
      s.z + sign * 0.487,
      0.225,
      0.733,
      0.975,
      0.09,
    ).rotation.z = 0.14
  }
  contact(t.x, t.z, t.w + 0.2, t.d + 0.2)
  rounded('base', f.iron, t.x, 0.18, t.z, t.w, 0.35, t.d, 0.05)
  rounded('slab', m.walnutWood, t.x, 0.392, t.z, t.w, 0.075, t.d, 0.05)
  for (const sign of [-1, 1]) {
    rounded(
      'strap',
      m.brushedMetal,
      t.x,
      0.222,
      t.z + sign * 0.39,
      t.w + 0.008,
      0.435,
      0.062,
      0.012,
    )
    box(
      'clasp',
      m.brass,
      t.maxX + 0.01,
      0.33,
      t.z + sign * 0.39,
      0.032,
      0.11,
      0.083,
    )
  }
}

function workshopAndKitchen(b: Builders, f: Finishes) {
  const { box, rounded, lathe, tube, contact, m } = b
  const { bench, shelf, dining, stools, counter: c } = furniture
  for (const top of raisedFurniture) {
    // The four raised assemblies have different clearances but share leg geometry.
    const height = top === furniture.sofa ? 0.16 : top === dining ? 0.69 : 0.8
    for (const leg of top.legs)
      rounded(
        'taper',
        top === furniture.sofa ? m.walnutWood : f.iron,
        leg.x,
        height / 2,
        leg.z,
        leg.w,
        height,
        leg.d,
        0.012,
      )
  }
  for (const top of [bench, dining]) {
    const y = top === bench ? 0.86 : 0.75
    contact(top.x, top.z, top.w, top.d)
    rounded(
      'tabletop',
      m.walnutWood,
      top.x,
      y,
      top.z,
      top.w,
      0.12,
      top.d,
      0.024,
    )
    for (const side of [-1, 1])
      box(
        'apron',
        f.iron,
        top.x,
        y - 0.106,
        top.z + side * (top.d / 2 - 0.096),
        top.w - 0.16,
        0.092,
        0.065,
      )
  }
  rounded(
    'cutting mat',
    f.enamel,
    bench.x,
    0.925,
    bench.z,
    0.55,
    0.01,
    0.91,
    0.01,
  )
  box(
    'drafting rule',
    m.brushedMetal,
    bench.x + 0.04,
    0.934,
    bench.z,
    0.046,
    0.009,
    0.76,
  ).rotation.y = 0.31
  for (const dx of [-1, 1])
    for (const dz of [-1, 1])
      box(
        'angle iron',
        f.iron,
        shelf.x + dx * (shelf.w / 2 - 0.022),
        0.9,
        shelf.z + dz * (shelf.d / 2 - 0.022),
        0.044,
        1.8,
        0.044,
      )
  for (const y of [0.085, 0.51, 0.935, 1.36, 1.785])
    rounded(
      'shelf',
      m.walnutWood,
      shelf.x,
      y,
      shelf.z,
      shelf.w,
      0.052,
      shelf.d,
      0.012,
    )
  for (const stool of stools) {
    lathe(
      'base',
      f.iron,
      stool.x,
      0,
      stool.z,
      [
        [0, 0],
        [0.17, 0],
        [0.16, 0.025],
        [0.04, 0.075],
        [0.027, 0.4],
        [0.11, 0.43],
        [0, 0.43],
      ],
      24,
    )
    lathe(
      'seat',
      f.leather,
      stool.x,
      0.43,
      stool.z,
      [
        [0, 0],
        [0.145, 0],
        [0.17, 0.023],
        [0.16, 0.063],
        [0, 0.069],
      ],
      24,
    )
  }
  rounded('cabinet', f.iron, c.x, 0.42, c.z, c.w, 0.84, c.d, 0.03)
  rounded('counter', m.quartz, c.x, 0.875, c.z, c.w, 0.07, c.d, 0.02)
  for (let i = 0; i < 6; i++) {
    const x = c.minX + ((i + 0.5) * c.w) / 6
    rounded(
      'enamel panel',
      f.enamel,
      x,
      0.455,
      c.maxZ - 0.005,
      c.w / 6 - 0.014,
      0.741,
      0.026,
      0.01,
    )
    box('pull', m.brass, x, 0.735, c.maxZ + 0.02, 0.23, 0.027, 0.03)
  }
  rounded('cooktop', m.display, c.x - 1, 0.92, c.z, 0.91, 0.022, 0.49, 0.04)
  for (const x of [c.x - 1.2, c.x - 0.8])
    lathe(
      'hob',
      m.brushedMetal,
      x,
      0.932,
      c.z,
      [
        [0.148, 0],
        [0.155, 0],
      ],
      32,
    )
  rounded(
    'sink rim',
    m.brushedMetal,
    c.x + 1,
    0.919,
    c.z,
    0.73,
    0.024,
    0.43,
    0.08,
  )
  rounded('basin', f.iron, c.x + 1, 0.93, c.z, 0.67, 0.008, 0.38, 0.07)
  tube(
    'tap',
    m.brass,
    [
      new V(c.x + 1, 0.91, c.z - 0.25),
      new V(c.x + 1, 1.21, c.z - 0.25),
      new V(c.x + 1, 1.24, c.z - 0.2),
      new V(c.x + 1, 1.24, c.z),
      new V(c.x + 1, 1.18, c.z),
    ],
    0.02,
  )
}

function bathroom({ rounded, lathe, contact, m }: Builders, f: Finishes) {
  const { tub: t, vanity: v } = furniture
  contact(t.x, t.z, t.w + 0.13, t.d + 0.1)
  const bath = lathe(
    'bowl',
    f.iron,
    t.x,
    0,
    t.z,
    [
      [0, 0],
      [0.27, 0],
      [0.27, 0.075],
      [0.35, 0.11],
      [0.455, 0.53],
      [0.45, 0.58],
      [0.41, 0.59],
      [0.36, 0.24],
      [0, 0.16],
    ],
    40,
  )
  bath.scaling.z = t.d / t.w
  lathe(
    'rolled rim',
    m.brushedMetal,
    t.x,
    0.58,
    t.z,
    [
      [0.41, 0.009],
      [0.43, 0.018],
      [0.45, 0],
    ],
    40,
  ).scaling.z = bath.scaling.z
  rounded('vanity', m.marbleTop, v.x, 0.85, v.z, v.w, 0.1, v.d, 0.04)
  lathe(
    'bowl',
    m.ceramic,
    v.x,
    0.9,
    v.z,
    [
      [0, 0],
      [0.14, 0],
      [0.237, 0.14],
      [0.218, 0.15],
      [0.13, 0.024],
      [0, 0.021],
    ],
    32,
  )
  lathe(
    'faucet',
    m.brass,
    v.x + 0.26,
    0.9,
    v.z - 0.02,
    [
      [0, 0],
      [0.028, 0],
      [0.018, 0.25],
      [0, 0.26],
    ],
    16,
  )
  rounded(
    'mirror frame',
    m.brass,
    v.x,
    1.58,
    v.maxZ - 0.02,
    0.87,
    0.82,
    0.048,
    0.022,
  )
  rounded(
    'mirror',
    m.brushedMetal,
    v.x,
    1.58,
    v.maxZ - 0.05,
    0.83,
    0.78,
    0.014,
    0.006,
  )
}

function fixtures(
  { box, lathe, tube, m }: Builders,
  f: Finishes,
  overhead: TransformNode,
  west: TransformNode,
) {
  for (const [x, z, span] of [
    [-2.25, 1.07, 6.5],
    [-2.25, 3.97, 6.5],
    [0, -1.81, 11],
    [0, -4.04, 11],
  ]) {
    box('web', f.iron, x, 2.49, z, span, 0.22, 0.055).parent = overhead
    box('flange', f.iron, x, 2.375, z, span, 0.03, 0.18).parent = overhead
  }
  for (const { x, z } of Object.values(layout.roomFixturePositions)) {
    tube('flex', f.iron, [new V(x, 2.6, z), new V(x, 2.24, z)], 0.01).parent =
      overhead
    lathe(
      'shade',
      f.enamel,
      x,
      2.08,
      z,
      [
        [0.23, 0],
        [0.235, 0.018],
        [0.093, 0.127],
        [0.05, 0.14],
        [0.046, 0.202],
        [0, 0.202],
      ],
      24,
    ).parent = overhead
    lathe(
      'diffuser',
      f.bulb,
      x,
      2.08,
      z,
      [
        [0, -0.035],
        [0.11, -0.01],
        [0.21, 0.01],
      ],
      24,
    ).parent = overhead
  }
  const { x, y, z } = layout.sconcePosition
  box('bracket', m.brass, x - 0.138, y, z, 0.276, 0.05, 0.06).parent = west
  lathe(
    'lantern',
    f.bulb,
    x,
    y,
    z,
    [
      [0, -0.18],
      [0.076, -0.14],
      [0.076, 0.14],
      [0, 0.18],
    ],
    20,
  ).parent = west
  for (const sign of [-1, 1])
    lathe(
      'cap',
      f.iron,
      x,
      y + sign * 0.154,
      z,
      [
        [0, -0.024],
        [0.095, -0.024],
        [0.095, 0.024],
        [0, 0.024],
      ],
      20,
    ).parent = west
}

export function createStoneLoft(
  scene: Scene,
  m: Materials,
  register: RegisterCaster,
) {
  const root = new TransformNode('stone loft', scene)
  function group(name: string) {
    const node = new TransformNode(name, scene)
    node.parent = root
    return node
  }
  const north = group('window wall'),
    west = group('west wall'),
    notch = group('courtyard'),
    overhead = group('rafters')
  const b = createBuilders(root, m, register, layout)
  const f = finishes(scene, m)
  const { glass, ceiling } = shell(b, f, north, west, notch)
  lounge(b, f, north)
  workshopAndKitchen(b, f)
  bathroom(b, f)
  fixtures(b, f, overhead, west)
  root.computeWorldMatrix(true)
  for (const mesh of root.getChildMeshes()) {
    mesh.computeWorldMatrix(true)
    mesh.freezeWorldMatrix()
    mesh.isPickable = false
  }
  // Camera-only cutaways keep the wall shadows and include the weather planes.
  function visibility(node: TransformNode) {
    let shown = true
    return (visible: boolean) => {
      if (visible === shown) return
      shown = visible
      for (const mesh of node.getChildMeshes())
        mesh.layerMask = visible ? 0x0fffffff : 0
    }
  }
  const showNorth = visibility(north),
    showWest = visibility(west),
    showNotch = visibility(notch),
    showBeams = visibility(overhead)
  const cutaway = scene.onBeforeRenderObservable.add(() => {
    const eye = scene.activeCamera!.position
    showNorth(eye.z < layout.houseBounds.maxZ)
    showWest(eye.x > layout.houseBounds.minX)
    showNotch(eye.z < 0.5)
    showBeams(eye.y < 2.6)
  })
  return {
    root,
    glass,
    updateFixtures(lamp: number) {
      const t = performance.now() * 0.001
      const glow = 2.4 + 0.38 * Math.sin(t * 7) + 0.18 * Math.sin(t * 16.3)
      f.ember.emissiveColor.set(glow, glow * 0.21, glow * 0.022)
      f.bulb.emissiveColor.set(1.5, 0.75, 0.29).scaleInPlace(0.7 + lamp)
    },
    dispose() {
      scene.onBeforeRenderObservable.remove(cutaway)
      root.dispose()
      ceiling.dispose()
      f.dispose()
    },
  }
}
