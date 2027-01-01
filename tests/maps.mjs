import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Color3 } from '@babylonjs/core/Maths/math.color.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { createHash } from 'node:crypto'

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true },
})
const load = (name) => server.ssrLoadModule('/src/' + name + '.ts')
const engine = new NullEngine()
const close = (actual, expected, epsilon = 1e-6) =>
  assert(Math.abs(actual - expected) < epsilon, actual + ' vs ' + expected)
function rect(minX, maxX, minZ, maxZ) {
  return {
    minX,
    maxX,
    minZ,
    maxZ,
    x: (minX + maxX) / 2,
    z: (minZ + maxZ) / 2,
    w: maxX - minX,
    d: maxZ - minZ,
  }
}
const east = {
  id: 'test',
  name: 'L',
  subtitle: 'Test only',
  houseBounds: rect(0, 8, 0, 6),
  roomZones: [
    { name: 'Entry', ...rect(0, 2, 0, 4) },
    { name: 'Stone', ...rect(0, 4, 4, 6) },
    { name: 'Bay', ...rect(4, 8, 4, 6) },
  ],
  doorways: [],
  wallSegments: [],
  rugFootprints: [],
  overheadZones: [],
  cameraWallColliders: [],
  getCurrentRoomName: (x, z) => (z < 4 ? 'Entry' : x < 4 ? 'Stone' : 'Bay'),
  floorHeight: () => 0,
  spawnPoint: { x: 1, z: 1, yaw: 0 },
  stationReservedSlot: rect(7.32, 8, 4.6, 5.4),
  dockPose: { x: 7.48, z: 5, yaw: 1.5 * Math.PI },
  dockApproach: { x: 7, z: 5 },
  dropOffZone: { x: 1, z: 2, radius: 0.3 },
  colliders: [rect(2, 8, 0, 4)],
  lampPosition: { x: 4, y: 1, z: 5 },
  sconcePosition: { x: 1, y: 1.5, z: 3 },
  windowPortal: {
    center: { x: 8, y: 1.5, z: 4.5 },
    normal: { x: -1, y: 0, z: 0 },
    width: 1,
    height: 1,
  },
  roomFixturePositions: { Entry: { x: 1, z: 2 } },
  lightingTheme: {
    sunTint: '#ff0000',
    skyTint: '#0000ff',
    lampColor: '#00ff00',
    envScale: 0.5,
  },
  tileRooms: ['Stone'],
  windowRooms: ['Bay'],
  hallRooms: ['Entry'],
  spillZones: [{ x: 5, z: 5, radius: 0.55 }],
  obstacleSpawns: [],
}

try {
  const { MAPS, loadMap, readMapId, saveMapId } = await load('houses/registry')
  assert.equal(MAPS[0].name, 'Modern Ev')
  assert.equal(readMapId(), 'modern')
  const values = new Map()
  globalThis.localStorage = {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => values.set(k, v),
  }
  saveMapId('modern')
  assert.equal(values.get('vacuum.map'), 'modern')
  values.set('vacuum.map', 'invalid')
  assert.equal(readMapId(), 'modern')
  const { layout, build } = await loadMap(readMapId())
  assert.equal(layout.id, 'modern')
  assert.deepEqual(layout.spawnPoint, {
    x: -2.0999999999999996,
    z: 0.97,
    yaw: -0.65,
  })
  assert.deepEqual(layout.dockApproach, { x: 0.15000000000000002, z: 3.5 })
  assert.deepEqual(layout.dropOffZone, { x: 1.35, z: 1, radius: 0.3 })
  assert.deepEqual(layout.dockPose, { x: 0.15, z: 3.98, yaw: Math.PI })
  const { furniture: f } = await load('houses/houseLayout')
  assert.deepEqual(layout.overheadZones, [
    f.sofa,
    f.table,
    f.desk,
    f.chair,
    f.vanity,
  ])
  const scene = new Scene(engine)
  const materials = new Proxy(
    {},
    { get: (o, k) => (o[k] ??= new PBRMaterial(k, scene)) },
  )
  const house = build(scene, materials, () => {})
  assert(house.glass && house.root.getChildMeshes().length > 0)
  house.dispose()

  const { createStation } = await load('station/createStation')
  const { planReturn, createController } = await load('robot/controller')
  for (const map of [layout, east]) {
    const station = createStation(scene, materials, () => {}, map)
    const modern = map === layout
    const box = station.collider
    assert.deepEqual(
      box,
      modern
        ? { minX: -0.07, maxX: 0.37, minZ: 4.16, maxZ: 4.5 }
        : { minX: 7.66, maxX: 8, minZ: 4.78, maxZ: 5.22 },
    )
    assert.deepEqual(station.dockPose, map.dockPose)
    const body = scene
      .getMeshByName('tower chassis')
      .getBoundingInfo().boundingBox
    for (const dim of ['x', 'z']) {
      close(body.minimumWorld[dim], box['min' + dim.toUpperCase()])
      close(body.maximumWorld[dim], box['max' + dim.toUpperCase()])
    }
    close(station.rampHeight(map.dockPose), 0.012)
    close(station.rampHeight(map.dockApproach), 0)
    const bag = scene.getMeshByName('sealed dustbag')
    const pull = scene.getMeshByName('finger pull')
    station.startMaintenance()
    for (const dt of [0, 1 / 32, 1 / 32, 1 / 32]) {
      station.update(dt, false, false)
      const dz = dt === 0 ? 0 : bag.position.z + 0.006
      close(pull.position.z + 0.01, dz)
      bag.computeWorldMatrix(true)
      close(bag.absolutePosition.x, modern ? 0.15 : 7.654 + dz)
      close(bag.absolutePosition.z, modern ? 4.154 + dz : 5)
    }
    close(bag.position.z, -0.0095)
    station.undock()
    if (!modern) {
      const route = planReturn(
        map.spawnPoint,
        0.175,
        [...map.colliders, box],
        map,
      )
      assert(route.length >= 2)
      assert.deepEqual(route.at(-1), map.dockApproach)
      const root = new TransformNode('drive', scene)
      const ctrl = createController(null, { root, radius: 0.175 }, map, station)
      ctrl.dock()
      for (let i = 0; i < 800 && !station.docked; i++) {
        ctrl.update(0.05, 0, 0, false)
        const { x, z } = root.position
        assert(
          Math.hypot(Math.max(0, 2 - x), Math.max(0, z - 4)) >= 0.175 - 1e-7,
        )
        assert(x <= 7.66 - 0.175 + 1e-7)
      }
      assert(station.docked)
      close(root.position.x, 7.48)
      close(root.position.z, 5)
      close(root.rotation.y, map.dockPose.yaw)
      ctrl.dispose()
      root.dispose()
    }
    station.dispose()
  }
  console.log(
    'Map registry, modern coordinates, east-facing geometry and L route passed',
  )

  const { createCleaningGrid } = await load('robot/cleaningGrid')
  let seed = 42
  const grid = createCleaningGrid(
    layout,
    0.175,
    () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  )
  // Phase 12 snapshot of the seeded cell classes and stain types.
  assert.equal(
    createHash('sha256')
      .update(grid.dirt)
      .update(JSON.stringify(grid.stains))
      .digest('hex'),
    'e26e16f9fb1c127475a3612d4bf56221bd0d7a05ac8fb56d2e9235b09de0f62a',
  )
  assert(grid.dirt.includes(1) && grid.dirt.includes(2))
  for (const map of [grid, createCleaningGrid(east, 0.175, () => 0)]) {
    for (const kind of ['mud', 'water', 'spill'])
      assert(map.stains.includes(kind))
    map.dirt.forEach((v, i) => {
      if (v) map.sweep(map.worldX(i), map.worldZ(i), true)
    })
    assert.equal(map.remaining, 0)
    assert(map.complete && map.percent === 100)
  }
  console.log(
    'Phase 12 dirt snapshot, renamed surfaces, spill circles and completion passed',
  )
  const { createLighting, createShaftMaterial } = await load('core/lighting')
  const lights = createLighting(scene, east)
  lights.setRoom('Entry')
  lights.update(0.05)
  assert(lights.sun.diffuse.equals(Color3.Red()))
  assert(scene.getLightByName('daylight').diffuse.equals(Color3.Blue()))
  assert(scene.getLightByName('floor lamp').diffuse.equals(Color3.Green()))
  assert(
    scene.getLightByName('room light').position.equals(new Vector3(1, 2.56, 2)),
  )
  close(scene.environmentIntensity, 0.21)
  const shaft = createShaftMaterial(scene, east)
  assert.equal(shaft._floats.maskEnabled, 0)
  shaft.dispose()
  lights.dispose()
  assert.equal(scene.lights.length, 0)
  await checkAudio((await load('core/audio')).createAudio)
} finally {
  delete globalThis.window
  engine.dispose()
  await server.close()
}

async function checkAudio(createAudio) {
  // Track filter automation by the initial frequencies of the roll and rain filters.
  const filters = new Map()
  class Param {
    setTargetAtTime(v) {
      this.current = v
    }
    setValueAtTime(v) {
      this.current = v
    }
    linearRampToValueAtTime() {}
    exponentialRampToValueAtTime() {}
  }
  class Node {
    gain = new Param()
    disconnect() {}
    connect() {}
    start() {}
    stop() {}
  }
  class Filter extends Node {
    frequency = new Param()
    constructor(ctx, options) {
      super()
      filters.set(options.frequency, this.frequency)
    }
  }
  class Context {
    state = 'running'
    sampleRate = 44100
    currentTime = 0
    createBuffer(channels, length) {
      const data = Array.from(
        { length: channels },
        () => new Float32Array(length),
      )
      return {
        getChannelData: (i) => data[i],
        duration: length / this.sampleRate,
      }
    }
    async close() {
      this.state = 'closed'
    }
  }
  Object.assign(globalThis, {
    window: { AudioContext: Context },
    GainNode: Node,
    OscillatorNode: Filter,
    DynamicsCompressorNode: Node,
    ConvolverNode: Node,
    BiquadFilterNode: Filter,
    AudioBufferSourceNode: Node,
  })
  const audio = createAudio({
    ...east,
    doorways: [{ ...rect(1, 1.1, 2, 3), room: east.roomZones[1] }],
  })
  audio.unlock()
  const frame = (room, x = 1, z = 1) =>
    audio.update(0.01, {
      room,
      x,
      z,
      rain: 0.1,
      speed: 1,
      turn: 0,
      wet: false,
      docked: false,
      stationState: 'Boşta',
      armState: 'stowed',
      battery: 100,
    })
  for (const [room, roll, cutoff] of [
    ['Bay', 195, 6500],
    ['Entry', 195, 2028],
    ['Stone', 340, 1522],
    ['Mutfak', 195, 1522],
    ['Oturma Odası', 195, 1522],
  ]) {
    frame(room)
    close(filters.get(160).current, roll)
    close(filters.get(3000).current, cutoff)
  }
  frame('Stone', 1.05, 2.5)
  assert(filters.has(2600))
  audio.dispose()
  console.log(
    'Mock Web Audio verified tile resonance, window/hall attenuation and vertical threshold ticks',
  )
}
