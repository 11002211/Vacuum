import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true },
})
const load = (name) => server.ssrLoadModule('/src/' + name + '.ts')
const engine = new NullEngine()
try {
  const { loadMap, saveMapId, readMapId } = await load('houses/registry')
  const values = new Map()
  globalThis.localStorage = {
    getItem: (k) => values.get(k),
    setItem: (k, v) => values.set(k, v),
  }
  saveMapId('loft')
  const { layout: l } = await loadMap(readMapId())
  assert.equal(l.id, 'loft')
  const { layout: modern } = await loadMap('modern')
  const { createStation } = await load('station/createStation')
  const { planReturn, createController } = await load('robot/controller')
  const { createCleaningGrid } = await load('robot/cleaningGrid')
  const names = (layout) => layout.roomZones.map((r) => r.name)
  assert.equal(names(l).length, 5)
  assert(names(l).every((name) => !names(modern).includes(name)))
  assert.notDeepEqual(l.dockPose, modern.dockPose)
  assert.notDeepEqual(l.lightingTheme, modern.lightingTheme)
  const solid = (b) =>
    b.minX === 1 && b.maxX === 5.5 && b.minZ === 0.5 && b.maxZ === 4.5
  assert(l.colliders.some(solid) && !modern.colliders.some(solid))
  assert(l.doorways.every((d) => Math.max(d.w, d.d) >= 1.12))
  const scene = new Scene(engine)
  const m = new Proxy(
    {},
    { get: (o, k) => (o[k] ??= new PBRMaterial(k, scene)) },
  )
  const station = createStation(scene, m, () => {}, l)
  const boxes = [...l.colliders, station.collider],
    r = 0.175
  const gap = ({ x, z }, b) =>
    Math.hypot(
      Math.max(0, b.minX - x, x - b.maxX),
      Math.max(0, b.minZ - z, z - b.maxZ),
    )
  const clear = (p) => boxes.every((b) => gap(p, b) >= r - 1e-7)
  const outside = ({ x, z }) => x >= 1 && z >= 0.5
  assert(gap(l.dropOffZone, l.stationReservedSlot) >= 1.5)
  assert(
    Math.hypot(
      l.dropOffZone.x - l.dockApproach.x,
      l.dropOffZone.z - l.dockApproach.z,
    ) >= 1.5,
  )
  const points = [
    l.spawnPoint,
    l.dockPose,
    l.dockApproach,
    l.dropOffZone,
    ...l.obstacleSpawns,
  ]
  assert.equal(points.length, 12)
  for (const p of points) {
    assert(!outside(p) && clear(p) && l.getCurrentRoomName(p.x, p.z))
    assert.deepEqual(planReturn(p, r, boxes, l).at(-1), l.dockApproach)
    const root = new TransformNode('test', scene)
    const ctrl = createController(null, { root, radius: r }, l, station)
    root.position.set(p.x, 0, p.z)
    ctrl.dock()
    for (let i = 0; i < 800 && !station.docked; i++) {
      ctrl.update(0.05, 0, 0, false)
      assert(clear(root.position))
    }
    assert(station.docked)
    assert(
      Math.hypot(
        root.position.x - l.dockPose.x,
        root.position.z - l.dockPose.z,
      ) < 1e-6,
    )
    station.undock()
    ctrl.dispose()
    root.dispose()
  }
  // Independent 5 cm flood, including the actual station. Sweep only from reachable poses.
  const { minX, minZ, w, d } = l.houseBounds
  const stride = w * 20
  const cell = ({ x, z }) =>
    Math.round((x - minX) * 20) + stride * Math.round((z - minZ) * 20)
  const queue = [cell(l.spawnPoint)],
    seen = new Set(queue),
    times = []
  let leaked = 0
  let seed = 42
  const grid = createCleaningGrid(
    l,
    r,
    () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  )
  assert(grid.total > 0)
  for (let i = 0; i < grid.dirt.length; i++) {
    const x = grid.worldX(i),
      z = grid.worldZ(i)
    if (outside({ x, z })) assert(!grid.canPaint(x, z) && !grid.dirt[i])
  }
  for (const i of queue) {
    const col = i % stride,
      row = Math.floor(i / stride)
    const p = { x: minX + col / 20, z: minZ + row / 20 }
    if (outside(p)) leaked++
    grid.sweep(p.x, p.z, true)
    if (col % 10 === 0 && row % 10 === 0) {
      const start = performance.now()
      const path = planReturn(p, r, boxes, l)
      times.push(performance.now() - start)
      assert.deepEqual(path.at(-1), l.dockApproach)
    }
    for (const j of [i - 1, i + 1, i - stride, i + stride]) {
      if (j < 0 || j >= stride * d * 20 || seen.has(j)) continue
      seen.add(j)
      if (
        clear({
          x: minX + (j % stride) / 20,
          z: minZ + Math.floor(j / stride) / 20,
        })
      )
        queue.push(j)
    }
  }
  assert.equal(leaked, 0)
  assert(grid.complete && grid.percent === 100 && times.length > 100)
  times.sort((a, b) => a - b)
  console.log({
    docked: points.length,
    reachable: queue.length,
    cutout: leaked,
    routes: times.length,
    p95: times[Math.ceil(times.length * 0.95) - 1],
    worst: times.at(-1),
    total: grid.total,
    remaining: grid.remaining,
    percent: grid.percent,
  })
  station.dispose()
} finally {
  engine.dispose()
  await server.close()
}
