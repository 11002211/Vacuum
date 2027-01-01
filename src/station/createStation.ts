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
    4.158,
    0.352,
    0.244,
    0.008,
    0.003,
  )
  rounded(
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
  rounded(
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
  root.computeWorldMatrix(true)
  for (const mesh of root.getChildMeshes()) {
    mesh.computeWorldMatrix(true)
    mesh.freezeWorldMatrix()
    mesh.isPickable = false
    if (
      mesh instanceof Mesh &&
      mesh.material !== led &&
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
    },
    startMaintenance() {
      initialDust = dust
      initialWater = dirtyWater
      elapsed = 0
      state = 'Boşaltılıyor'
    },
    undock() {
      state = 'Boşta'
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
      if (docked()) led.emissiveColor.set(0.08, 0.86, 1)
      else led.emissiveColor.set(1, state === 'Dönüyor' ? 0.55 : 0.32, 0.04)
    },
    dispose() {
      root.dispose()
      led.dispose()
    },
  }
}
export type Station = ReturnType<typeof createStation>
