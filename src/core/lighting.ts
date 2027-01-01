import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import type { Scene } from '@babylonjs/core/scene'

import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { HouseLayout } from '../houses/types'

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

export function fixturePositions(layout: HouseLayout) {
  return new Map(
    Object.entries(layout.roomFixturePositions).map(
      ([name, { x, z }]) => [name, new Vector3(x, 2.56, z)] as const,
    ),
  )
}

export function createLighting(scene: Scene, layout: HouseLayout) {
  const {
    windowPortal: portal,
    sconcePosition,
    lampPosition,
    lightingTheme: theme,
    houseBounds,
  } = layout
  const ceilingFixtures = fixturePositions(layout)
  const sunTint = theme?.sunTint
    ? Color3.FromHexString(theme.sunTint)
    : undefined
  const skyTint = theme?.skyTint
    ? Color3.FromHexString(theme.skyTint)
    : undefined
  const sky = new HemisphericLight('daylight', Vector3.Up(), scene)
  sky.groundColor = Color3.FromHexString('#897259')
  const sun = new DirectionalLight(
    'sun',
    climates.Güneşli.direction.clone(),
    scene,
  )
  const lamp = new PointLight(
    'floor lamp',
    new Vector3(lampPosition.x, lampPosition.y, lampPosition.z),
    scene,
  )
  const sconce = new PointLight(
    'wall wash',
    new Vector3(sconcePosition.x, sconcePosition.y, sconcePosition.z),
    scene,
  )
  lamp.diffuse = Color3.FromHexString(theme?.lampColor ?? '#ffb565')
  sconce.diffuse = Color3.FromHexString('#ffbf77')
  lamp.radius = 0.16
  sconce.radius = 0.1
  const roomLight = new PointLight(
    'room light',
    ceilingFixtures.values().next().value?.clone() ??
      new Vector3(houseBounds.x, 2.56, houseBounds.z),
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
    sun: (sunTint ?? goal.sun).clone(),
    sky: (skyTint ?? goal.sky).clone(),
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
    Color3.LerpToRef(state.sun, sunTint ?? goal.sun, t, state.sun)
    Color3.LerpToRef(state.sky, skyTint ?? goal.sky, t, state.sky)
    Color3.LerpToRef(state.beam, goal.beam, t, state.beam)
    // Express the climate angles in the portal's inward-facing basis.
    const n = portal.normal,
      d = state.direction
    sun.direction
      .set(-n.z * d.x - n.x * d.z, d.y, n.x * d.x - n.z * d.z)
      .normalize()
    sun.direction.scaleToRef(-11, sun.position)
    sun.position.x += houseBounds.x
    sun.position.y += 1
    sun.position.z += houseBounds.z
    sky.diffuse.copyFrom(state.sky)
    sky.intensity = state.fill
    sun.diffuse.copyFrom(state.sun)
    sun.intensity = state.power
    lamp.intensity = state.lamp
    sconce.intensity = state.lamp * 0.62
    lamp.range = 2.6 + state.lamp * 0.78
    sconce.range = 1.9 + state.lamp * 0.65
    // Stay at the last fixture and fade out in rooms without a ceiling light.
    const blend = 1 - Math.exp(-5 * dt)
    if (fixture)
      Vector3.LerpToRef(roomLight.position, fixture, blend, roomLight.position)
    const intensity = fixture ? 0.8 + state.lamp * 1.4 : 0
    roomLight.intensity += (intensity - roomLight.intensity) * blend
    scene.environmentIntensity =
      (0.42 - 0.12 * state.rain) * (theme?.envScale ?? 1)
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
uniform vec3 origin,sunDir,axis;
varying vec3 worldPos,source;
void main(){
  source=origin+axis*position.x+vec3(.04*axis.z,position.y,-.04*axis.x);
  worldPos=source+sunDir*position.z*source.y/max(-sunDir.y,.1);
  gl_Position=viewProjection*vec4(worldPos,1.);
}`
const shaftFragment = `
precision highp float;
varying vec3 worldPos,source;
uniform vec3 cameraPosition,beam,sunDir,origin;
uniform vec3 axis;
uniform float halfWidth,maskX,maskZ,maskEnabled;
uniform float strength;
void main(){
  float across=dot(source-origin,axis);
  float windowEdge=1.-smoothstep(.16*halfWidth,halfWidth,abs(across));
  float bars=smoothstep(.012,.12,abs(abs(across)-halfWidth*.52))*smoothstep(.01,.1,abs(source.y-origin.y-.33));
  vec3 view=normalize(cameraPosition-worldPos);
  vec3 normal=normalize(vec3(0.,-sunDir.z,sunDir.y));
  float fresnel=pow(1.-abs(dot(normal,view)),1.6);
  float dist=length(worldPos-source);
  float density=exp(-.62*dist)*smoothstep(.0,.36,worldPos.y)*smoothstep(.0,.14,dist);
  float mask=maskEnabled*smoothstep(maskX-.42,maskX,worldPos.x)*smoothstep(maskZ-.48,maskZ,worldPos.z);
  density*=(1.-mask)*(1.-smoothstep(2.8,3.62,dist));
  gl_FragColor=vec4(beam,strength*windowEdge*mix(.22,1.,bars)*density*(1.-.83*fresnel));
}`

export function createShaftMaterial(scene: Scene, layout: HouseLayout) {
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
        'axis',
        'maskX',
        'maskZ',
        'maskEnabled',
      ],
      needAlphaBlending: true,
    },
  )
  rays.alphaMode = Constants.ALPHA_ADD
  rays.disableDepthWrite = true
  rays.backFaceCulling = false
  rays.fogEnabled = false
  const { center, width, normal } = layout.windowPortal
  const axis = new Vector3(-normal.z, 0, normal.x)
  rays.setVector3('axis', axis)
  rays.setVector3(
    'origin',
    new Vector3(
      center.x - axis.x * width * 0.1,
      center.y,
      center.z - axis.z * width * 0.1,
    ),
  )
  rays.setFloat('halfWidth', width * 0.32)
  rays.setFloat('maskEnabled', layout.shaftMask ? 1 : 0)
  rays.setFloat('maskX', layout.shaftMask?.minX ?? 0)
  rays.setFloat('maskZ', layout.shaftMask?.minZ ?? 0)
  return rays
}
