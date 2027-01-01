import { createEngine } from './core/engine'
import { createMaterialLibrary } from './core/textures'
import { createLivingRoom } from './houses/livingRoom'
import { createRobot } from './robot/createRobot'
import { createController } from './robot/controller'
import { createWeather } from './core/weather'
import type { QualityPreset } from './core/quality'
import { createHud } from './ui/hud'

function start() {
  const canvas = document.querySelector('canvas')!
  const app = createEngine(canvas)
  if (!app) return
  const { scene, registerShadowCaster } = app
  const materials = createMaterialLibrary(scene)
  const room = createLivingRoom(scene, materials, registerShadowCaster)
  const robot = createRobot(scene, materials, registerShadowCaster)
  const controller = createController(canvas, robot, room)
  const weather = createWeather(scene, room.glass, app.lighting)
  const applyQuality = (q: QualityPreset) => {
    app.applyQuality(q)
    weather.apply(q)
  }
  applyQuality(app.quality)
  const hud = createHud(app.quality, applyQuality, app.lighting.select)
  scene.executeWhenReady(() => {
    document.querySelector('output')!.hidden = true
  })
  app.run((dt, fps) => {
    const { moveX, moveY } = hud.read(fps)
    controller.update(dt, moveX, moveY)
    weather.update(dt)
  })
  window.addEventListener(
    'beforeunload',
    () => {
      hud.dispose()
      weather.dispose()
      controller.dispose()
      robot.dispose()
      room.dispose()
      materials.dispose()
      app.dispose()
    },
    { once: true },
  )
}
start()
