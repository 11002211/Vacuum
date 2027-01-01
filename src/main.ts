import { createStation } from './station/createStation'
import { createObstacles } from './arm/obstacles'
import { createArm } from './arm/createArm'
import { createCleaningMap } from './robot/cleaningMap'
import { createEngine } from './core/engine'
import { createMaterialLibrary } from './core/textures'
import { createModernHouse } from './houses/modernHouse'
import { windowPortal } from './houses/houseLayout'
import { createRobot } from './robot/createRobot'
import { createController } from './robot/controller'
import { createWeather } from './core/weather'
import type { QualityPreset } from './core/quality'
import { createHud } from './ui/hud'

function start() {
  const canvas = document.querySelector('canvas')!
  const app = createEngine(canvas, windowPortal)
  if (!app) return
  const { scene, registerShadowCaster } = app
  const materials = createMaterialLibrary(scene)
  const room = createModernHouse(scene, materials, registerShadowCaster)
  const robot = createRobot(scene, materials, registerShadowCaster)
  const station = createStation(scene, materials, registerShadowCaster)
  const controller = createController(canvas, robot, room, station)
  const weather = createWeather(
    scene,
    room.glass,
    app.lighting,
    room.windowPortal,
  )
  const applyQuality = (q: QualityPreset) => {
    app.applyQuality(q)
    weather.apply(q)
  }
  applyQuality(app.quality)
  const objects = createObstacles(scene, materials, registerShadowCaster)
  const arm = createArm(robot, materials, registerShadowCaster, objects)
  const cleaning = createCleaningMap(scene, robot.radius)
  let wet = false
  const hud = createHud(app.quality, applyQuality, app.lighting.select, {
    camera: controller.toggleCamera,
    arm: () => {
      if (station.state === 'Boşta') arm.trigger()
    },
    dock: () => {
      if (arm.state === 'stowed') controller.dock()
    },
    mop: () => (wet = !wet),
  })
  scene.executeWhenReady(() => {
    document.querySelector('output')!.hidden = true
  })
  app.run((dt, fps) => {
    const { moveX, moveY } = hud.read(fps)
    const motion = controller.update(dt, moveX, moveY, arm.braking)
    arm.update(dt)
    const effectiveWet = wet && !station.docked
    station.update(dt, Math.abs(motion.speed) > 0.03, effectiveWet)
    robot.update(dt, motion.speed, motion.turn, effectiveWet, arm.hatch)
    const { x, z } = robot.root.position
    cleaning.update(dt, x, z, robot.root.rotation.y, effectiveWet)
    hud.setStatus(
      room.getCurrentRoomName(x, z),
      cleaning.percent,
      arm.delivered,
      arm.active && station.state === 'Boşta',
      station,
    )
    weather.update(dt)
  })
  window.addEventListener(
    'beforeunload',
    () => {
      hud.dispose()
      cleaning.dispose()
      objects.dispose()
      arm.dispose()
      weather.dispose()
      controller.dispose()
      station.dispose()
      robot.dispose()
      room.dispose()
      materials.dispose()
      app.dispose()
    },
    { once: true },
  )
}
start()
