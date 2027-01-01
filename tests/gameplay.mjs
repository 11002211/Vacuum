import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial.js'

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true },
})
const load = (name) => server.ssrLoadModule('/src/' + name + '.ts')
const engine = new NullEngine()
try {
  const { modernLayout: layout, furniture: f } =
    await load('houses/houseLayout')
  const { createCleaningGrid } = await load('robot/cleaningGrid')
  const { planReturn, createController } = await load('robot/controller')
  const { createStation } = await load('station/createStation')
  const { colliders, dockApproach } = layout
  const radius = 0.175
  const gap = ({ x, z }, b) =>
    Math.hypot(
      Math.max(b.minX - x, x - b.maxX, 0),
      Math.max(b.minZ - z, z - b.maxZ, 0),
    )
  for (const center of [f.vanity, f.sofa, f.table, f.chair, f.desk])
    assert(colliders.every((b) => gap(center, b) >= radius))
  assert(colliders.includes(f.bench))
  let seed = 42
  const grid = createCleaningGrid(
    layout,
    radius,
    () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  )
  const { worldX, worldZ } = grid
  const sweep = (i, wet) => grid.sweep(worldX(i), worldZ(i), wet)
  const wet = grid.dirt.indexOf(2),
    dry = grid.dirt.indexOf(1)
  assert(wet >= 0 && dry >= 0)
  assert(!grid.canPaint(f.chair.x, f.chair.z))
  grid.dirt.forEach((v, i) => {
    if (v)
      assert(
        colliders.every(
          (b) => gap({ x: worldX(i), z: worldZ(i) }, b) >= radius + 0.04,
        ),
      )
  })
  sweep(dry, false)
  assert.equal(grid.dirt[dry], 0)
  sweep(wet, false)
  assert.equal(grid.dirt[wet], 2)
  sweep(wet, true)
  assert.equal(grid.dirt[wet], 0)
  for (let i = 0; i < grid.dirt.length && !grid.complete; i++) {
    if (grid.dirt[i]) sweep(i, true)
  }
  assert(grid.complete && grid.percent === 100)
  assert(grid.remaining <= Math.max(2, Math.ceil(grid.total * 0.015)))
  console.log(
    'Clearance, dry/wet and completion passed',
    grid.remaining,
    'remaining of',
    grid.total,
  )

  const scene = new Scene(engine)
  const materials = {}
  for (const key of [
    'charcoal',
    'brushedMetal',
    'mattePolymer',
    'darkRubber',
    'sensor',
    'display',
    'brass',
    'status',
  ])
    materials[key] = new PBRMaterial(key, scene)
  const station = createStation(scene, materials, () => {}, layout)
  const root = new TransformNode('test', scene)
  const controller = createController(null, { root, radius }, layout, station)
  const boxes = [...colliders, station.collider]
  const starts = [
    layout.spawnPoint,
    ...layout.obstacleSpawns,
    ...layout.doorways,
    f.sofa,
    f.table,
    f.vanity,
    f.desk,
    layout.dropOffZone,
  ]
  let worst = 0
  for (const start of starts) {
    const t = performance.now()
    const route = planReturn(start, radius, boxes, layout)
    worst = Math.max(worst, performance.now() - t)
    assert.deepEqual(route.at(-1), dockApproach)
    root.position.set(start.x, 0, start.z)
    controller.dock()
    for (let i = 0; i < 1200 && !station.docked; i++) {
      controller.update(0.05, 0, 0, false)
      assert(boxes.every((b) => gap(root.position, b) >= radius - 1e-6))
    }
    assert(station.docked)
    assert(
      Math.hypot(
        root.position.x - station.dockPose.x,
        root.position.z - station.dockPose.z,
      ) < 1e-6,
    )
    controller.dock()
    for (let i = 0; i < 80; i++) controller.update(0.05, 0, 0, false)
    assert(
      Math.hypot(
        root.position.x - dockApproach.x,
        root.position.z - dockApproach.z,
      ) < 1e-6,
    )
  }
  console.log(
    starts.length,
    'routes passed, worst planReturn',
    worst.toFixed(2),
    'ms',
  )
  controller.dock()
  for (let i = 0; i < 6000; i++) station.update(0.05, true, true)
  assert.equal(station.battery, 0)
  assert(station.depleted && station.speedScale === 0)
  const before = root.position.clone()
  controller.update(0.05, 1, 1, false)
  controller.dock()
  assert.equal(station.state, 'Boşta')
  assert(root.position.equals(before))
  console.log('Depletion, driving lock and return cancellation passed')
  controller.dispose()
  station.dispose()
} finally {
  engine.dispose()
  await server.close()
}
