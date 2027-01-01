import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import type { Scene } from '@babylonjs/core/scene'

import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Constants } from '@babylonjs/core/Engines/constants'
import {
  furniture,
  sconcePosition,
  zones,
  type Portal,
} from '../houses/houseLayout'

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
    -0.62,
    '#fff0cf',
    '#cfe3ff',
    '#ffd383',
    3.7,
    0.12,
    0.26,
    0.21,
    0.18,
  ),
  'Gün Batımı': mood(
    0.72,
    -0.38,
    '#ff9951',
    '#b3b4de',
    '#ff8038',
    3.1,
    0.09,
    1.65,
    0.15,
    0.32,
  ),
  Bulutlu: mood(
    0.43,
    -0.86,
    '#e4efff',
    '#c8d7e4',
    '#b6d8ff',
    0.68,
    0.24,
    0.92,
    0.045,
    0.79,
  ),
  Yağmurlu: mood(
    0.35,
    -0.92,
    '#a4bad8',
    '#96abc6',
    '#a8c9f5',
    0.24,
    0.12,
    1.75,
    0.012,
    1,
    1,
  ),
}
export type Weather = keyof typeof climates

// The corridor and stair foyer share the Hol label and one ceiling fixture.
export const ceilingFixtures = new Map(
  [zones.spine, zones.kitchen, zones.bath, zones.bedroom, zones.kids].map(
    ({ name, x, z }) => [name, new Vector3(x, 2.56, z)] as const,
  ),
)

export function createLighting(scene: Scene, portal: Portal) {
  const sky = new HemisphericLight('daylight', Vector3.Up(), scene)
  sky.groundColor = Color3.FromHexString('#897259')
  const sun = new DirectionalLight(
    'sun',
    climates.Güneşli.direction.clone(),
    scene,
  )
  const lampPosition = new Vector3(furniture.lamp.x, 1.48, furniture.lamp.z)
  const lamp = new PointLight('floor lamp', lampPosition, scene)
  const sconce = new PointLight(
    'wall wash',
    new Vector3(sconcePosition.x, sconcePosition.y, sconcePosition.z),
    scene,
  )
  lamp.diffuse = Color3.FromHexString('#ffb565')
  sconce.diffuse = Color3.FromHexString('#ffbf77')
  lamp.radius = 0.16
  sconce.radius = 0.1
  const roomLight = new PointLight(
    'room light',
    ceilingFixtures.get(zones.spine.name)!.clone(),
    scene,
  )
  roomLight.diffuse = Color3.FromHexString('#ffd59f')
  roomLight.range = 4.2
  roomLight.radius = 0.14
  roomLight.intensity = 0
  let fixture: Vector3 | undefined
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
    // Express the climate angles in the portal's inward-facing basis.
    const n = portal.normal,
      d = state.direction
    sun.direction
      .set(-n.z * d.x - n.x * d.z, d.y, n.x * d.x - n.z * d.z)
      .normalize()
    sun.direction.scaleToRef(-11, sun.position)
    sun.position.y += 1
    sky.diffuse.copyFrom(state.sky)
    sky.intensity = state.fill
    sun.diffuse.copyFrom(state.sun)
    sun.intensity = state.power
    lamp.intensity = state.lamp
    sconce.intensity = state.lamp * 0.62
    lamp.range = 2.6 + state.lamp * 0.78
    sconce.range = 1.9 + state.lamp * 0.65
    // Stay at the last fixture and fade out in the lamp-lit living room.
    const blend = 1 - Math.exp(-5 * dt)
    if (fixture)
      Vector3.LerpToRef(roomLight.position, fixture, blend, roomLight.position)
    const intensity = fixture ? 0.8 + state.lamp * 1.4 : 0
    roomLight.intensity += (intensity - roomLight.intensity) * blend
    scene.environmentIntensity = 0.42 - 0.12 * state.rain
  }
  update(0)
  return {
    sun,
    state,
    update,
    setRoom(name: string) {
      fixture = ceilingFixtures.get(name)
    },
    dispose() {
      roomLight.dispose()
      sconce.dispose()
      lamp.dispose()
      sun.dispose()
      sky.dispose()
    },
    select(w: Weather) {
      goal = climates[w]
    },
  }
}
export type Lighting = ReturnType<typeof createLighting>

// Each sheet follows the light from a different height of the aperture.
// Opaque geometry depth-tests individual samples before additive integration.
const shaftVertex = `
precision highp float;
attribute vec3 position;
uniform mat4 viewProjection;
uniform vec3 origin,sunDir;
varying vec3 worldPos,source;
void main(){
  source=origin+vec3(position.x,position.y,-.04);
  worldPos=source+sunDir*position.z*source.y/max(-sunDir.y,.1);
  gl_Position=viewProjection*vec4(worldPos,1.);
}`
const shaftFragment = `
precision highp float;
varying vec3 worldPos,source;
uniform vec3 cameraPosition,beam,sunDir,origin;
uniform float halfWidth,sofaEdge,sofaFront;
uniform float strength;
void main(){
  float across=source.x-origin.x;
  float windowEdge=1.-smoothstep(.16*halfWidth,halfWidth,abs(across));
  float bars=smoothstep(.012,.12,abs(abs(across)-halfWidth*.52))*smoothstep(.01,.1,abs(source.y-origin.y-.33));
  vec3 view=normalize(cameraPosition-worldPos);
  vec3 normal=normalize(vec3(0.,-sunDir.z,sunDir.y));
  float fresnel=pow(1.-abs(dot(normal,view)),1.6);
  float dist=length(worldPos-source);
  float density=exp(-.62*dist)*smoothstep(.0,.36,worldPos.y)*smoothstep(.0,.14,dist);
  float cushionMask=smoothstep(sofaEdge-.42,sofaEdge,worldPos.x)*smoothstep(sofaFront-.48,sofaFront,worldPos.z);
  density*=(1.-cushionMask)*(1.-smoothstep(2.8,3.62,dist));
  gl_FragColor=vec4(beam,strength*windowEdge*mix(.22,1.,bars)*density*(1.-.83*fresnel));
}`

export function createShaftMaterial(scene: Scene, portal: Portal) {
  const rays = new ShaderMaterial(
    'window shafts',
    scene,
    { vertexSource: shaftVertex, fragmentSource: shaftFragment },
    {
      attributes: ['position'],
      uniforms: [
        'viewProjection',
        'origin',
        'sunDir',
        'cameraPosition',
        'beam',
        'strength',
        'halfWidth',
        'sofaEdge',
        'sofaFront',
      ],
      needAlphaBlending: true,
    },
  )
  rays.alphaMode = Constants.ALPHA_ADD
  rays.disableDepthWrite = true
  rays.backFaceCulling = false
  rays.fogEnabled = false
  const { center, width } = portal
  rays.setVector3(
    'origin',
    new Vector3(center.x - width * 0.1, center.y, center.z),
  )
  rays.setFloat('halfWidth', width * 0.32)
  rays.setFloat('sofaEdge', furniture.sofa.minX)
  rays.setFloat('sofaFront', furniture.sofa.minZ)
  return rays
}
