import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { createAudio } from './core/audio'
import { createStation } from './station/createStation'
import { createObstacles } from './arm/obstacles'
import { createArm } from './arm/createArm'
import { createCleaningMap } from './robot/cleaningMap'
import { createEngine } from './core/engine'
import { createMaterialLibrary } from './core/textures'
import { createModernHouse } from './houses/modernHouse'
import { overheadZones, windowPortal, zones } from './houses/houseLayout'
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
  for (const mat of scene.materials) {
    if (mat instanceof PBRMaterial || mat instanceof StandardMaterial) {
      mat.maxSimultaneousLights = 6
    }
  }
  const audio = createAudio()
  const gestures = new AbortController()
  for (const event of ['pointerdown', 'keydown']) {
    window.addEventListener(event, audio.unlock, {
      capture: true,
      passive: true,
      signal: gestures.signal,
    })
  }
  let wet = false
  const hud = createHud(app.quality, applyQuality, app.lighting.select, {
    audio: audio.toggleMute,
    camera: () => {
      const mode = controller.toggleCamera()
      audio.playToggle('camera', mode === 'Takip')
      return mode
    },
    arm: () => {
      if (station.state === 'Boşta') arm.trigger()
    },
    dock: () => {
      if (arm.state === 'stowed') controller.dock()
    },
    mop: () => {
      wet = !wet
      audio.playToggle('mop', wet)
      return wet
    },
  })
  scene.executeWhenReady(() => {
    document.querySelector('output')!.hidden = true
  })
  let resumeSound = false
  app.run((dt, fps) => {
    room.updateFixtures(app.lighting.state.lamp)
    if (hud.paused) {
      if (!audio.muted) resumeSound = audio.toggleMute()
      return
    }
    if (resumeSound) resumeSound = audio.toggleMute()
    const { moveX, moveY } = hud.read(fps)
    const motion = controller.update(dt, moveX, moveY, arm.braking)
    arm.update(dt)
    const effectiveWet = wet && !station.docked && !station.depleted
    station.update(dt, Math.abs(motion.speed) > 0.03, effectiveWet)
    if (station.depleted) controller.update(0, 0, 0, true)
    const { x, z } = robot.root.position
    cleaning.update(dt, x, z, robot.root.rotation.y, effectiveWet)
    const currentRoom = room.getCurrentRoomName(x, z)
    app.lighting.setRoom(currentRoom)
    const underCover = overheadZones.some(
      (b) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ,
    )
    const dimness = Math.min(
      1,
      Math.max(0, (app.lighting.state.lamp - 0.26) / 0.66),
    )
    const headlight = underCover
      ? 1.2
      : currentRoom === zones.living.name
        ? 0.15 + 0.85 * dimness
        : 0.9 + 0.2 * dimness
    robot.update(
      dt,
      motion.speed,
      motion.turn,
      effectiveWet,
      arm.hatch,
      headlight,
    )
    audio.update(dt, {
      x,
      z,
      speed: motion.speed,
      turn: motion.turn,
      wet: effectiveWet,
      docked: station.docked,
      armState: arm.state,
      stationState: station.state,
      battery: station.battery,
      rain: app.lighting.state.rain,
      room: currentRoom,
    })
    hud.setStatus(
      currentRoom,
      cleaning.percent,
      arm.delivered,
      arm.active && station.state === 'Boşta',
      station,
      cleaning.complete,
    )
    weather.update(dt)
  })
  window.addEventListener(
    'beforeunload',
    () => {
      gestures.abort()
      audio.dispose()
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
