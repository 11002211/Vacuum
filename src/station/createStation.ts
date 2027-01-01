import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { RegisterCaster } from '../core/engine'
import type { Materials } from '../core/textures'
import { createBuilders } from '../houses/builders'
import { stationReservedSlot as slot, type Aabb2D } from '../houses/houseLayout'

export const collider: Aabb2D = {
  minX: -0.07,
  maxX: 0.37,
  minZ: 4.16,
  maxZ: 4.5,
}
export const dockPose = { x: 0.15, z: 3.98, yaw: Math.PI }
type State =
  'Boşta' | 'Dönüyor' | 'Boşaltılıyor' | 'Yıkanıyor' | 'Kurutuluyor' | 'Şarj'

export function createStation(
  scene: Scene,
  m: Materials,
  registerShadowCaster: RegisterCaster,
) {
  const root = new TransformNode('maintenance station', scene)
  const { rounded } = createBuilders(root, m, registerShadowCaster)
  const { x } = slot
  const z = (collider.minZ + slot.maxZ) / 2
  const led = m.status.clone('dock indicator')!
  rounded('tower chassis', m.charcoal, x, 0.23, z, 0.44, 0.46, 0.34, 0.044)
  rounded('trim band', m.brushedMetal, x, 0.131, z, 0.439, 0.009, 0.342, 0.044)
  rounded(
    'porcelain shell',
    m.mattePolymer,
    x,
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
    x,
    0.291,
    4.159,
    0.352,
    0.244,
    0.008,
    0.003,
  )
  const dustbag = rounded(
    'sealed dustbag',
    m.mattePolymer,
    x,
    0.291,
    4.154,
    0.345,
    0.237,
    0.006,
    0.002,
  )
  const pull = rounded(
    'finger pull',
    m.brushedMetal,
    x,
    0.389,
    4.15,
    0.09,
    0.008,
    0.004,
    0.001,
  )
  rounded('status inset', m.sensor, x, 0.114, 4.16, 0.226, 0.021, 0.008, 0.004)
  rounded('dock light', led, x, 0.114, 4.155, 0.168, 0.005, 0.004, 0.002)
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
  const cleanLevel = levelBar(x - 0.101, true)
  const wasteLevel = levelBar(x + 0.101, false)
  for (const side of [-1, 1]) {
    const tank = x + side * 0.101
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
      x + side * 0.045,
      0.039,
      4.155,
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
    x,
    0.003,
    slot.minZ + 0.06,
    0.426,
    0.006,
    0.12,
    0.017,
  )
  ramp.bakeCurrentTransformIntoVertices()
  const positions = ramp.getVerticesData('position')!
  for (let i = 0; i < positions.length; i += 3) {
    if (positions[i + 1] > 0.003)
      positions[i + 1] = 0.001 + (0.011 * (positions[i + 2] - slot.minZ)) / 0.12
  }
  ramp.setVerticesData('position', positions)
  ramp.createNormals(false)
  rounded('wash basin', m.darkRubber, x, 0.004, 4.05, 0.426, 0.008, 0.22, 0.018)
  for (const side of [-1, 1]) {
    rounded(
      'wheel track',
      m.charcoal,
      x + side * 0.153,
      0.01,
      4.05,
      0.12,
      0.004,
      0.22,
      0.014,
    )
    rounded(
      'guide groove',
      m.darkRubber,
      x + side * 0.125,
      0.012,
      4.05,
      0.025,
      0.001,
      0.205,
      0.008,
    )
    rounded(
      'drain lip',
      m.brushedMetal,
      x + side * 0.091,
      0.01,
      4.05,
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
      x,
      0.009,
      3.97 + i * 0.026,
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
    rounded('front glow', glow, x, 0.015, 3.935, 0.426, 0.003, 0.01, 0.005),
  ]
  const front = rounded(
    'front shimmer',
    foam,
    x,
    0.017,
    3.935,
    0.05,
    0.002,
    0.006,
    0.003,
  )
  animated.add(front)
  const sides = [-1, 1].map((side) => {
    const railX = x + side * 0.208
    rim.push(
      rounded('side glow', glow, railX, 0.015, 4.045, 0.01, 0.003, 0.21, 0.005),
    )
    const glint = rounded(
      'side shimmer',
      foam,
      railX,
      0.017,
      4.045,
      0.006,
      0.002,
      0.035,
      0.003,
    )
    animated.add(glint)
    return glint
  })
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
    dustbag.position.z = 4.154 + dz
    pull.position.z = 4.15 + dz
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
      front.position.x = x + 0.18 * wave
      sides[0].position.z = 4.045 + 0.085 * wave
      sides[1].position.z = 4.045 - 0.085 * wave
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
