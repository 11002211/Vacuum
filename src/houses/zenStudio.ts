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
import type { Rect } from './types'
import {
  garden,
  zenFurniture as furniture,
  zenLayout as layout,
} from './zenLayout'
export { zenLayout } from './zenLayout'

const stones = [
  { x: -0.55, z: 0.32, r: 0.43, h: 0.74 },
  { x: -0.95, z: -0.04, r: 0.29, h: 0.36 },
  { x: 0.58, z: -0.52, r: 0.34, h: 0.42 },
  { x: 0.98, z: -0.33, r: 0.18, h: 0.21 },
]

function finishes(scene: Scene, m: Materials) {
  const owned: PBRMaterial[] = [],
    textures: DynamicTexture[] = []
  function finish(name: string, color: string, roughness = 0.84) {
    const p = new PBRMaterial(name, scene)
    p.albedoColor = Color3.FromHexString(color).toLinearSpace()
    p.roughness = roughness
    p.metallic = 0
    owned.push(p)
    return p
  }
  let seed = 14
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function paint(
    name: string,
    roughness: number,
    draw: (c: CanvasRenderingContext2D) => void,
  ) {
    const p = finish(name, '#ffffff', roughness)
    const t = new DynamicTexture(name, 512, scene, true)
    t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE
    draw(t.getContext() as CanvasRenderingContext2D)
    t.update()
    textures.push(t)
    p.albedoTexture = t
    return p
  }
  const tatami = paint('woven rush', 0.96, (c) => {
    c.fillStyle = '#c9bc88'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 512; i += 4) {
      c.fillStyle = '#62543352'
      c.fillRect(0, i, 512, 1)
      c.fillStyle = '#fff1ae75'
      c.fillRect(0, i + 1, 512, 1)
      c.fillStyle = '#89744055'
      c.fillRect(i * 4, 0, 1, 512)
    }
    for (let i = 0; i <= 512; i += 256) {
      c.fillStyle = '#304337'
      c.fillRect(i - 6, 0, 12, 512)
      c.fillRect(0, i - 4, 512, 8)
      c.fillStyle = '#d4bd7b'
      for (let j = 0; j < 512; j += 8) c.fillRect(i - 1, j, 2, 3)
    }
  })
  const cedar = paint('hinoki', 0.54, (c) => {
    c.fillStyle = '#956938'
    c.fillRect(0, 0, 512, 512)
    for (let row = 0; row < 8; row++) {
      c.fillStyle = ['#e4bf8e', '#efd09f', '#dbb480'][row % 3]
      c.fillRect(0, row * 64, 512, 62)
      for (let i = 0; i < 86; i++) {
        const y = row * 64 + 4 + rand() * 54
        c.strokeStyle = i % 2 ? '#92522729' : '#fff0c74d'
        c.beginPath()
        c.moveTo(0, y)
        c.bezierCurveTo(
          144,
          y + rand() * 12 - 6,
          320,
          y + rand() * 12 - 6,
          512,
          y,
        )
        c.stroke()
      }
    }
  })
  const gravel = paint('raked gravel', 0.98, (c) => {
    const pixels = c.createImageData(512, 512)
    // Deflect the long rake strokes around the two rock groups.
    for (let j = 0; j < 512; j++)
      for (let i = 0; i < 512; i++) {
        const x = (i / 512 - 0.5) * garden.w,
          z = (0.5 - j / 512) * garden.d
        const a = Math.hypot(x - stones[0].x, z - stones[0].z)
        const b = Math.hypot(x - stones[2].x, z - stones[2].z)
        const groove =
          Math.min(a, b + 0.13) < 0.83
            ? Math.min(a, b + 0.13)
            : z + 0.055 * Math.sin(4 * x)
        const light = 194 + 19 * Math.sin(groove * 69) + 64 * (rand() - 0.5)
        const k = 4 * (j * 512 + i)
        pixels.data[k] = light + 6
        pixels.data[k + 1] = light + 4
        pixels.data[k + 2] = light - 4
        pixels.data[k + 3] = 255
      }
    c.putImageData(pixels, 0, 0)
  })
  const stone = finish('basalt', '#565e5b')
  stone.bumpTexture = m.quartz.bumpTexture
  const slate = finish('wet slate', '#696e6b', 0.46)
  slate.albedoTexture = m.tile.albedoTexture
  slate.bumpTexture = m.tile.bumpTexture
  const paper = finish('washi', '#fff1cf')
  paper.alpha = 1
  return {
    cedar,
    tatami,
    gravel,
    stone,
    slate,
    paper,
    water: finish('mineral water', '#437d77', 0.095),
    lantern: finish('andon', '#ffdf99'),
    indigo: finish('indigo', '#364759'),
    dispose() {
      for (const p of owned) p.dispose()
      for (const t of textures) t.dispose()
    },
  }
}
type Finishes = ReturnType<typeof finishes>

function courtyard({ box, lathe, tube, m, register }: Builders, f: Finishes) {
  for (const sign of [-1, 1]) {
    box(
      'garden curb',
      m.walnutWood,
      0,
      0.08,
      sign * (garden.d / 2 - 0.055),
      garden.w,
      0.16,
      0.11,
    )
    box(
      'garden curb',
      m.walnutWood,
      sign * (garden.w / 2 - 0.055),
      0.08,
      0,
      0.11,
      0.16,
      garden.d - 0.22,
    )
  }
  for (const { x, z, r, h } of stones) {
    const rock = lathe(
      'boulder',
      f.stone,
      x,
      0,
      z,
      [
        [0, 0],
        [r * 0.89, 0],
        [r, h * 0.28],
        [r * 0.91, h * 0.63],
        [r * 0.54, h * 0.94],
        [r * 0.26, h],
        [0, h],
      ],
      18,
    )
    rock.scaling.z = 0.78
    rock.rotation.set(0.09, x * 2, 0.12)
    register(rock)
  }
  for (const { x, z } of [stones[0], stones[2]]) {
    const moss = lathe(
      'moss',
      m.leaf,
      x,
      0,
      z,
      [
        [0, 0],
        [0.63, 0],
        [0.51, 0.085],
        [0, 0.16],
      ],
      24,
    )
    moss.scaling.z = 0.73
    moss.rotation.y = -0.4
  }
  lathe(
    'bowl',
    f.stone,
    0.83,
    0,
    0.73,
    [
      [0, 0],
      [0.22, 0],
      [0.26, 0.3],
      [0.24, 0.34],
      [0.17, 0.34],
      [0.14, 0.19],
      [0, 0.19],
    ],
    24,
  )
  lathe(
    'water',
    m.display,
    0.83,
    0.29,
    0.73,
    [
      [0, 0],
      [0.16, 0],
    ],
    24,
  )
  tube(
    'bamboo',
    m.leafLight,
    [new V(0.83, 0, 1.15), new V(0.83, 0.81, 1.15)],
    0.048,
  )
  tube(
    'spout',
    m.paleWood,
    [new V(0.83, 0.71, 1.15), new V(0.83, 0.61, 0.76)],
    0.043,
  )
}

function shell(
  b: Builders,
  f: Finishes,
  north: TransformNode,
  west: TransformNode,
) {
  const { scene, box, place, register, m } = b
  const ceiling = new StandardMaterial('shadow ceiling', scene)
  ceiling.alpha = 1
  ceiling.disableColorWrite = ceiling.disableDepthWrite = true
  const bounds = layout.houseBounds
  box('foundation', m.charcoal, 0, -0.105, 0, bounds.w, 0.2, bounds.d)
  function ground(name: string, r: Rect, mat: PBRMaterial, y = 0) {
    return place(
      CreateGround(name, { width: r.w, height: r.d }, scene),
      mat,
      r.x,
      y,
      r.z,
      false,
    )
  }
  for (const zone of layout.roomZones) {
    const { w, d, x, z } = zone
    const wet = layout.tileRooms.includes(zone.name)
    const floor = ground(zone.name, zone, wet ? f.slate : f.cedar)
    const uv = floor.getVerticesData('uv')!
    for (let i = 0; i < uv.length; i += 2) {
      uv[i] = (zone.minX + w * uv[i]) / 3
      uv[i + 1] = (zone.minZ + d * uv[i + 1]) / (wet ? 3 : 1.6)
    }
    floor.setVerticesData('uv', uv)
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
  ground('Taş Bahçe', garden, f.gravel)
  ground('tatami', furniture.tatami, f.tatami, 0.006)
  ground('stone mat', furniture.mat, m.marbleTop, 0.006)
  for (const d of layout.doorways)
    box('track', m.walnutWood, d.x, 0.0035, d.z, d.w, 0.007, d.d)
  for (const s of layout.wallSegments) {
    const vertical = s.d > s.w,
      h = s.top - s.base
    const group = s.side === 'north' ? north : s.side === 'west' ? west : null
    const shoji = s.side === 'interior' && s.top > 1
    const panel = box(
      shoji ? 'shoji' : 'wall',
      shoji ? f.paper : m.plasterWall,
      s.x,
      s.base + h / 2,
      s.z,
      s.w,
      h,
      s.d,
    )
    if (group) panel.parent = group
    register(panel)
    const length = vertical ? s.d : s.w
    function trim(offset: number, y: number, w: number, height: number) {
      // Bring the uprights slightly forward at lattice intersections.
      const upright = shoji && height === h
      const overhang = upright ? 0.028 : 0.02
      const rail = box(
        'cedar rail',
        m.paleWood,
        s.x + (vertical ? 0 : offset),
        y,
        s.z + (vertical ? offset : 0),
        vertical ? s.w + overhang : w,
        height,
        vertical ? w : s.d + overhang,
      )
      if (group) rail.parent = group
      if (upright) register(rail)
    }
    trim(0, s.base + 0.04, length, 0.08)
    trim(0, s.top - 0.033, length, 0.066)
    if (shoji) {
      for (let i = 1; i < 6; i++) trim(0, (h * i) / 6, length, 0.024)
      for (let i = 0; i <= 4; i++)
        trim(
          (length - 0.055) * (i / 4 - 0.5),
          h / 2,
          i === 0 || i === 4 ? 0.055 : 0.024,
          h,
        )
    }
  }
  const {
    center: { x, y, z },
    width: w,
    height: h,
  } = layout.windowPortal
  const glass = place(
    CreatePlane(
      'sliding glass',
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
  for (let i = 0; i <= 4; i++) {
    const post = box(
      'sash',
      m.walnutWood,
      x + w * (i / 4 - 0.5),
      y,
      z,
      i === 2 ? 0.082 : 0.055,
      h,
      0.106,
    )
    post.parent = north
    register(post)
  }
  for (const offset of [-h / 2, h / 2 - 0.34, h / 2]) {
    const rail = box('lintel', m.walnutWood, x, y + offset, z, w, 0.056, 0.112)
    rail.parent = north
    register(rail)
  }
  return { ceiling, glass }
}

function interiors(
  { rounded, box, lathe, tube, contact, register, m }: Builders,
  f: Finishes,
) {
  const { table, bench, cushions, counter: c, tub: t } = furniture
  for (const top of [table, bench]) {
    const y = layout.floorHeight(top.x, top.z)
    const clearance = top === table ? 0.265 : 0.356
    contact(top.x, top.z, top.w + 0.11, top.d + 0.11)
    for (const l of top.legs)
      rounded(
        'taper',
        m.walnutWood,
        l.x,
        y + clearance / 2,
        l.z,
        l.w,
        clearance,
        l.d,
        0.012,
      )
    rounded(
      'tabletop',
      top === table ? m.walnutWood : m.paleWood,
      top.x,
      y + clearance + 0.034,
      top.z,
      top.w,
      0.068,
      top.d,
      top === table ? 0.17 : 0.045,
    )
  }
  for (const c of cushions) {
    rounded('cushion', f.indigo, c.x, 0.071, c.z, c.w, 0.13, c.d, 0.085)
    rounded(
      'piping',
      m.bedding,
      c.x,
      0.071,
      c.z,
      c.w + 0.003,
      0.007,
      c.d + 0.003,
      0.085,
    )
  }
  lathe(
    'tea tray',
    m.brass,
    table.x,
    0.34,
    table.z,
    [
      [0, 0],
      [0.194, 0],
      [0.2, 0.016],
      [0.185, 0.006],
      [0, 0.006],
    ],
    32,
  )
  for (const dx of [-0.085, 0.085])
    lathe(
      'cup',
      m.ceramic,
      table.x + dx,
      0.346,
      table.z,
      [
        [0, 0],
        [0.026, 0],
        [0.046, 0.066],
        [0.04, 0.066],
        [0.022, 0.01],
        [0, 0.01],
      ],
      16,
    )

  rounded('cabinet', m.paleWood, c.x, 0.418, c.z, c.w, 0.836, c.d, 0.028)
  rounded('counter', m.quartz, c.x, 0.868, c.z, c.w, 0.064, c.d, 0.025)
  for (let i = 0; i < 5; i++) {
    const z = c.minZ + ((i + 0.5) * c.d) / 5
    box('oak door', m.oakParquet, c.maxX, 0.45, z, 0.022, 0.735, c.d / 5 - 0.01)
    box('recess', m.walnutWood, c.maxX + 0.012, 0.748, z, 0.01, 0.03, 0.18)
  }
  rounded('sink', m.brushedMetal, c.x, 0.905, c.z + 0.5, 0.48, 0.02, 0.68, 0.08)
  rounded('basin', f.slate, c.x, 0.914, c.z + 0.5, 0.43, 0.01, 0.63, 0.06)
  tube(
    'spout',
    m.brushedMetal,
    [
      new V(c.x - 0.27, 0.9, c.z + 0.5),
      new V(c.x - 0.27, 1.18, c.z + 0.5),
      new V(c.x - 0.22, 1.23, c.z + 0.5),
      new V(c.x, 1.23, c.z + 0.5),
      new V(c.x, 1.16, c.z + 0.5),
    ],
    0.018,
  )
  rounded('cooktop', m.display, c.x, 0.908, c.z - 0.58, 0.48, 0.018, 0.8, 0.025)
  for (const dz of [-0.76, -0.4])
    lathe(
      'induction ring',
      m.brushedMetal,
      c.x,
      0.918,
      c.z + dz,
      [
        [0.135, 0],
        [0.14, 0],
      ],
      24,
    )

  contact(t.x, t.z, t.w + 0.14, t.d + 0.14)
  // An oval coopered tub with two contrasting binding bands.
  const tub = lathe(
    'hinoki tub',
    f.cedar,
    t.x,
    0,
    t.z,
    [
      [0, 0],
      [0.49, 0],
      [0.55, 0.61],
      [0.548, 0.64],
      [0.49, 0.64],
      [0.44, 0.08],
      [0, 0.08],
    ],
    48,
  )
  tub.scaling.x = t.w / t.d
  register(tub)
  for (const y of [0.12, 0.48]) {
    const r = 0.496 + (0.06 * y) / 0.61
    lathe(
      'hoop',
      m.brass,
      t.x,
      y,
      t.z,
      [
        [r - 0.004, -0.02],
        [r + 0.003, 0.02],
      ],
      48,
    ).scaling.x = tub.scaling.x
  }
  lathe(
    'still water',
    f.water,
    t.x,
    0.54,
    t.z,
    [
      [0, 0],
      [0.485, 0],
    ],
    48,
  ).scaling.x = tub.scaling.x
}

export function createZenStudio(
  scene: Scene,
  m: Materials,
  register: RegisterCaster,
) {
  const root = new TransformNode('Zen studio', scene)
  const b = createBuilders(root, m, register, layout)
  const f = finishes(scene, m)
  function group(name: string) {
    const node = new TransformNode(name, scene)
    node.parent = root
    return node
  }
  const north = group('north'),
    west = group('west'),
    overhead = group('pendants')
  const { ceiling, glass } = shell(b, f, north, west)
  courtyard(b, f)
  interiors(b, f)
  function lantern(x: number, y: number, z: number, parent: TransformNode) {
    b.lathe(
      'andon',
      f.lantern,
      x,
      y,
      z,
      [
        [0, -0.18],
        [0.125, -0.18],
        [0.15, -0.14],
        [0.15, 0.14],
        [0.125, 0.18],
        [0, 0.18],
      ],
      20,
    ).parent = parent
    for (const sign of [-1, 1])
      b.lathe(
        'collar',
        m.walnutWood,
        x,
        y + sign * 0.18,
        z,
        [
          [0, -0.014],
          [0.13, -0.014],
          [0.13, 0.014],
          [0, 0.014],
        ],
        20,
      ).parent = parent
  }
  for (const { x, z } of Object.values(layout.roomFixturePositions)) {
    b.tube(
      'cord',
      m.charcoal,
      [new V(x, 2.6, z), new V(x, 2.33, z)],
      0.009,
    ).parent = overhead
    lantern(x, 2.15, z, overhead)
  }
  const lamp = layout.lampPosition,
    sconce = layout.sconcePosition
  b.box(
    'hanger',
    m.walnutWood,
    lamp.x,
    lamp.y + 0.21,
    lamp.z + 0.14,
    0.06,
    0.055,
    0.36,
  ).parent = north
  lantern(lamp.x, lamp.y, lamp.z, north)
  b.box(
    'hanger',
    m.walnutWood,
    sconce.x - 0.11,
    sconce.y + 0.21,
    sconce.z,
    0.32,
    0.055,
    0.06,
  ).parent = west
  lantern(sconce.x, sconce.y, sconce.z, west)
  root.computeWorldMatrix(true)
  for (const mesh of root.getChildMeshes()) {
    mesh.computeWorldMatrix(true)
    mesh.freezeWorldMatrix()
    mesh.isPickable = false
  }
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
    showPendants = visibility(overhead)
  const cutaway = scene.onBeforeRenderObservable.add(() => {
    const eye = scene.activeCamera!.position
    showNorth(eye.z < layout.houseBounds.maxZ)
    showWest(eye.x > layout.houseBounds.minX)
    showPendants(eye.y < 2.6)
  })
  let disposed = false
  return {
    root,
    glass,
    updateFixtures(lamp: number) {
      f.lantern.emissiveColor.set(1.65, 0.86, 0.39).scaleInPlace(0.6 + lamp)
      f.paper.emissiveColor.set(0.115, 0.074, 0.034).scaleInPlace(0.35 + lamp)
    },
    dispose() {
      if (disposed) return
      disposed = true
      scene.onBeforeRenderObservable.remove(cutaway)
      root.dispose()
      ceiling.dispose()
      f.dispose()
    },
  }
}
