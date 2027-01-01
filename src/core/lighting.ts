import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import type { Scene } from '@babylonjs/core/scene'

export const opening = new Vector3(-1.65, 1.51, 2.5)
export const lampPosition = new Vector3(-2.05, 1.48, 1.45)
export const sconcePosition = new Vector3(-2.82, 1.64, 1.08)

function mood(
  dx: number,
  dy: number,
  sun: string,
  sky: string,
  beam: string,
  power: number,
  fill: number,
  lamp: number,
  opacity: number,
  cloud: number,
  rain = 0,
) {
  return {
    direction: new Vector3(dx, dy, -1).normalize(),
    sun: Color3.FromHexString(sun),
    sky: Color3.FromHexString(sky),
    beam: Color3.FromHexString(beam),
    power,
    fill,
    lamp,
    opacity,
    cloud,
    rain,
  }
}
export const climates = {
  Güneşli: mood(
    0.56,
    -0.72,
    '#fff0cf',
    '#cfe3ff',
    '#ffd383',
    3.25,
    0.74,
    0.15,
    0.52,
    0.18,
  ),
  'Gün Batımı': mood(
    0.72,
    -0.38,
    '#ff9951',
    '#b3b4de',
    '#ff8038',
    2.55,
    0.48,
    0.65,
    0.45,
    0.32,
  ),
  Bulutlu: mood(
    0.43,
    -0.86,
    '#e4efff',
    '#c8d7e4',
    '#b6d8ff',
    0.68,
    0.86,
    0.39,
    0.095,
    0.79,
  ),
  Yağmurlu: mood(
    0.35,
    -0.92,
    '#a4bad8',
    '#96abc6',
    '#a8c9f5',
    0.24,
    0.56,
    0.83,
    0.012,
    1,
    1,
  ),
}
export type Weather = keyof typeof climates

export function createLighting(scene: Scene) {
  const sky = new HemisphericLight('daylight', Vector3.Up(), scene)
  sky.groundColor = Color3.FromHexString('#897259')
  const sun = new DirectionalLight(
    'sun',
    climates.Güneşli.direction.clone(),
    scene,
  )
  sun.shadowFrustumSize = 8
  sun.autoCalcShadowZBounds = false
  sun.shadowMinZ = 1
  sun.shadowMaxZ = 13
  const lamp = new PointLight('floor lamp', lampPosition.clone(), scene)
  const sconce = new PointLight('wall wash', sconcePosition.clone(), scene)
  lamp.diffuse = Color3.FromHexString('#ffb565')
  sconce.diffuse = Color3.FromHexString('#ffbf77')
  lamp.range = 2.55
  sconce.range = 1.8
  lamp.radius = 0.16
  sconce.radius = 0.1
  let goal = climates.Güneşli
  const state = {
    ...goal,
    direction: goal.direction.clone(),
    sun: goal.sun.clone(),
    sky: goal.sky.clone(),
    beam: goal.beam.clone(),
  }
  const scalarKeys = [
    'power',
    'fill',
    'lamp',
    'opacity',
    'cloud',
    'rain',
  ] as const
  function update(dt: number) {
    const t = 1 - Math.exp(-2.4 * dt)
    for (const k of scalarKeys) state[k] += (goal[k] - state[k]) * t
    Vector3.LerpToRef(state.direction, goal.direction, t, state.direction)
    Color3.LerpToRef(state.sun, goal.sun, t, state.sun)
    Color3.LerpToRef(state.sky, goal.sky, t, state.sky)
    Color3.LerpToRef(state.beam, goal.beam, t, state.beam)
    state.direction.normalizeToRef(sun.direction)
    sun.direction.scaleToRef(-7, sun.position)
    sun.position.y += 1
    sky.diffuse.copyFrom(state.sky)
    sky.intensity = state.fill
    sun.diffuse.copyFrom(state.sun)
    sun.intensity = state.power
    lamp.intensity = state.lamp
    sconce.intensity = state.lamp * 0.54
    scene.environmentIntensity = 0.62 - 0.25 * state.rain
  }
  update(0)
  return {
    sun,
    state,
    update,
    select(w: Weather) {
      goal = climates[w]
    },
  }
}
export type Lighting = ReturnType<typeof createLighting>
