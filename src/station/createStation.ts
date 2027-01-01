import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { RegisterCaster } from '../core/engine'
import type { Materials } from '../core/textures'
import { createBuilders } from '../houses/builders'
import type { HouseLayout, Point, Aabb2D } from '../houses/types'

// Model origin is the ramp/tower seam at the center of the reserved slot.
// Local +Z runs into the tower, opposite to the parked robot's heading.
const halfWidth = 0.22,
  depth = 0.34
function placement({ stationReservedSlot: slot, dockPose }: HouseLayout) {
  const yaw = dockPose.yaw - Math.PI
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw)
  const x = slot.x + (sin * depth) / 2,
    z = slot.z + (cos * depth) / 2
  const dx = Math.abs(cos) * halfWidth + (Math.abs(sin) * depth) / 2
  const dz = Math.abs(sin) * halfWidth + (Math.abs(cos) * depth) / 2
  // Remove machine epsilon at cardinal rotations.
  const metres = (value: number) => Number(value.toFixed(12))
  const collider: Aabb2D = {
    minX: metres(x - dx),
    maxX: metres(x + dx),
    minZ: metres(z - dz),
    maxZ: metres(z + dz),
  }
  function rampHeight(p: Point) {
    const u = p.x - slot.x,
      v = p.z - slot.z
    if (Math.abs(u * cos - v * sin) >= 0.213) return 0
    return Math.max(0, Math.min(1, (u * sin + v * cos + depth) / 0.12)) * 0.012
  }
  return { yaw, collider, rampHeight }
}
type State =
  'Boşta' | 'Dönüyor' | 'Boşaltılıyor' | 'Yıkanıyor' | 'Kurutuluyor' | 'Şarj'

export function createStation(
  scene: Scene,
  m: Materials,
  registerShadowCaster: RegisterCaster,
  layout: HouseLayout,
) {
  const root = new TransformNode('maintenance station', scene)
  const { rounded } = createBuilders(root, m, registerShadowCaster, layout)
  const { stationReservedSlot: slot, dockPose } = layout
  const { yaw, collider, rampHeight } = placement(layout)
  const z = depth / 2
  const led = m.status.clone('dock indicator')!
  rounded(
    'tower chassis',
    m.charcoal,
    0,
    0.23,
    z,
    2 * halfWidth,
    0.46,
    depth,
    0.044,
  )
  rounded('trim band', m.brushedMetal, 0, 0.131, z, 0.439, 0.009, 0.342, 0.044)
  rounded(
    'porcelain shell',
    m.mattePolymer,
    0,
    0.294,
    z - 0.001,
    0.438,
    0.312,
    0.342,
    0.044,
  )
  rounded(
    'dustbag gasket',
    m.darkRubber,
    0,
    0.291,
    -0.001,
    0.352,
    0.244,
    0.008,
    0.003,
  )
  const dustbag = rounded(
    'sealed dustbag',
    m.mattePolymer,
    0,
    0.291,
    -0.006,
    0.345,
    0.237,
    0.006,
    0.002,
  )
  const pull = rounded(
    'finger pull',
    m.brushedMetal,
    0,
    0.389,
    -0.01,
    0.09,
    0.008,
    0.004,
    0.001,
  )
  rounded('status inset', m.sensor, 0, 0.114, 0, 0.226, 0.021, 0.008, 0.004)
  rounded('dock light', led, 0, 0.114, -0.005, 0.168, 0.005, 0.004, 0.002)
  const bagZ = dustbag.position.z,
    pullZ = pull.position.z
  const animated = new Set([dustbag, pull])
  const indicators = new Set<StandardMaterial>()
  function indicator(name: string, alpha = 1) {
    const material = new StandardMaterial(name, scene)
    material.disableLighting = true
    material.alpha = alpha
    material.disableDepthWrite = alpha < 1
    indicators.add(material)
    return material
  }
  const zEnd = z + 0.125
  const barDepth = 0.185
  function levelBar(tank: number, clean: boolean) {
    const name = clean ? 'clean level' : 'waste level'
    const material = indicator(name)
    if (clean) material.emissiveColor.set(0.08, 0.8, 1)
    else material.emissiveColor.set(1, 0.48, 0.09)
    const bar = rounded(
      name,
      material,
      tank,
      0.466,
      zEnd - barDepth / 2,
      0.012,
      0.004,
      barDepth,
      0.005,
    )
    animated.add(bar)
    return (level: number) => {
      const f = Math.max(0.04, Math.min(1, level))
      bar.scaling.z = f
      bar.position.z = zEnd - (barDepth * f) / 2
    }
  }
  const cleanLevel = levelBar(-0.101, true)
  const wasteLevel = levelBar(0.101, false)
  for (const side of [-1, 1]) {
    const tank = side * 0.101
    rounded(
      'tank gasket',
      m.darkRubber,
      tank,
      0.46,
      z,
      0.191,
      0.003,
      0.291,
      0.027,
    )
    rounded(
      side < 0 ? 'clean reservoir' : 'waste reservoir',
      side < 0 ? m.sensor : m.display,
      tank,
      0.462,
      z,
      0.18,
      0.004,
      0.28,
      0.024,
    )
    rounded(
      'tank grip',
      m.brushedMetal,
      tank,
      0.465,
      z - 0.09,
      0.096,
      0.004,
      0.012,
      0.005,
    )
    rounded(
      'charging terminal',
      m.brass,
      side * 0.045,
      0.039,
      -0.005,
      0.03,
      0.025,
      0.01,
      0.004,
    )
  }
  // The entry wedge rises from floor level to the wash deck.
  const ramp = rounded(
    'entry plate',
    m.charcoal,
    0,
    0.003,
    -depth + 0.06,
    0.426,
    0.006,
    0.12,
    0.017,
  )
  ramp.bakeCurrentTransformIntoVertices()
  const positions = ramp.getVerticesData('position')!
  for (let i = 0; i < positions.length; i += 3) {
    if (positions[i + 1] > 0.003)
      positions[i + 1] = 0.001 + (0.011 * (positions[i + 2] + depth)) / 0.12
  }
  ramp.setVerticesData('position', positions)
  ramp.createNormals(false)
  rounded(
    'wash basin',
    m.darkRubber,
    0,
    0.004,
    -0.11,
    0.426,
    0.008,
    0.22,
    0.018,
  )
  for (const side of [-1, 1]) {
    rounded(
      'wheel track',
      m.charcoal,
      side * 0.153,
      0.01,
      -0.11,
      0.12,
      0.004,
      0.22,
      0.014,
    )
    rounded(
      'guide groove',
      m.darkRubber,
      side * 0.125,
      0.012,
      -0.11,
      0.025,
      0.001,
      0.205,
      0.008,
    )
    rounded(
      'drain lip',
      m.brushedMetal,
      side * 0.091,
      0.01,
      -0.11,
      0.004,
      0.004,
      0.214,
      0.002,
    )
  }
  for (let i = 0; i < 7; i++)
    rounded(
      'wash rib',
      m.charcoal,
      0,
      0.009,
      -0.19 + i * 0.026,
      0.154,
      0.002,
      0.006,
      0.003,
    )
  // The side rails sit outside the parked chassis, with a continuous front lip.
  const glow = indicator('basin glow', 0.65)
  const foam = indicator('rinse shimmer', 0.8)
  foam.emissiveColor.set(0.63, 1.4, 1.55)
  const rim = [
    rounded('front glow', glow, 0, 0.015, -0.225, 0.426, 0.003, 0.01, 0.005),
  ]
  const front = rounded(
    'front shimmer',
    foam,
    0,
    0.017,
    -0.225,
    0.05,
    0.002,
    0.006,
    0.003,
  )
  animated.add(front)
  const sides = [-1, 1].map((side) => {
    const railX = side * 0.208
    rim.push(
      rounded(
        'side glow',
        glow,
        railX,
        0.015,
        -0.115,
        0.01,
        0.003,
        0.21,
        0.005,
      ),
    )
    const glint = rounded(
      'side shimmer',
      foam,
      railX,
      0.017,
      -0.115,
      0.006,
      0.002,
      0.035,
      0.003,
    )
    animated.add(glint)
    return glint
  })
  root.position.set(slot.x, 0, slot.z)
  root.rotation.y = yaw
  root.computeWorldMatrix(true)
  for (const mesh of root.getChildMeshes()) {
    if (!(mesh instanceof Mesh)) continue
    mesh.computeWorldMatrix(true)
    if (!animated.has(mesh)) mesh.freezeWorldMatrix()
    mesh.isPickable = false
    if (
      mesh.material !== led &&
      !(
        mesh.material instanceof StandardMaterial &&
        indicators.has(mesh.material)
      ) &&
      mesh.material?.alpha === 1
    )
      registerShadowCaster(mesh)
  }
  let state: State = 'Boşta',
    battery = 100,
    dust = 12,
    dirtyWater = 0,
    elapsed = 0,
    initialDust = 0,
    initialWater = 0
  const docked = () => state !== 'Boşta' && state !== 'Dönüyor'
  function updateIndicators() {
    cleanLevel(1 - dirtyWater / 100)
    wasteLevel(dirtyWater / 100)
    const emptying = state === 'Boşaltılıyor'
    const washing = state === 'Yıkanıyor'
    const drying = state === 'Kurutuluyor'
    const dz = emptying ? 0.0035 * Math.sin(elapsed * 16 * Math.PI) : 0
    dustbag.position.z = bagZ + dz
    pull.position.z = pullZ + dz
    for (const strip of rim) strip.isVisible = washing || drying
    front.isVisible = washing
    for (const side of sides) side.isVisible = washing

    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4 * Math.PI)
    if (emptying) {
      led.emissiveColor.set(0.5, 0.72, 1).scaleInPlace(0.65 + pulse)
    } else if (washing) {
      led.emissiveColor.set(0.04, 1.15, 1.35)
      glow.emissiveColor.copyFrom(led.emissiveColor)
      glow.alpha = 0.55 + 0.2 * pulse
      const wave = Math.sin((elapsed - 2.2) * 3 * Math.PI)
      front.position.x = 0.18 * wave
      sides[0].position.z = -0.115 + 0.085 * wave
      sides[1].position.z = -0.115 - 0.085 * wave
    } else if (drying) {
      led.emissiveColor.set(1, 0.47, 0.08).scaleInPlace(0.85 + 0.65 * pulse)
      glow.emissiveColor.copyFrom(led.emissiveColor)
      glow.alpha = 0.45 + 0.4 * pulse
    } else if (state === 'Şarj') {
      led.emissiveColor.set(0.08, 0.68, 0.8)
    } else {
      led.emissiveColor.set(1, state === 'Dönüyor' ? 0.55 : 0.32, 0.04)
    }
  }
  updateIndicators()
  return {
    root,
    collider,
    dockPose,
    rampHeight,
    get state() {
      return state
    },
    get battery() {
      return battery
    },
    get dust() {
      return dust
    },
    get cleanWater() {
      return 100 - dirtyWater
    },
    get dirtyWater() {
      return dirtyWater
    },
    get docked() {
      return docked()
    },
    get depleted() {
      return battery <= 0 && !docked()
    },
    get speedScale() {
      return battery > 0 ? 1 : 0
    },
    startReturn() {
      state = 'Dönüyor'
      updateIndicators()
    },
    startMaintenance() {
      initialDust = dust
      initialWater = dirtyWater
      elapsed = 0
      state = 'Boşaltılıyor'
      updateIndicators()
    },
    undock() {
      state = 'Boşta'
      updateIndicators()
    },
    update(seconds: number, moving: boolean, wet: boolean) {
      const dt = Math.min(0.05, Math.max(0, seconds))
      if (docked()) {
        battery = Math.min(100, battery + 18 * dt)
        elapsed += dt
        dust = initialDust * Math.max(0, 1 - elapsed / 2.2)
        dirtyWater =
          initialWater * Math.min(1, Math.max(0, 1 - (elapsed - 2.2) / 2.5))
        state =
          elapsed < 2.2
            ? 'Boşaltılıyor'
            : elapsed < 3.7
              ? 'Yıkanıyor'
              : elapsed < 4.7
                ? 'Kurutuluyor'
                : 'Şarj'
      } else {
        battery = Math.max(
          0,
          battery - ((moving ? 0.22 : 0.02) + (wet ? 0.12 : 0)) * dt,
        )
        if (moving) dust = Math.min(100, dust + 1.2 * dt)
        if (wet) dirtyWater = Math.min(100, dirtyWater + 1.4 * dt)
      }
      updateIndicators()
    },
    dispose() {
      root.dispose()
      led.dispose()
      for (const material of indicators) material.dispose()
    },
  }
}
export type Station = ReturnType<typeof createStation>
