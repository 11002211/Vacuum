import type { Scene } from '@babylonjs/core/scene'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem'
import type { Portal, HouseLayout } from '../houses/types'
import { createShaftMaterial, type Lighting } from './lighting'
import { presets, type QualityPreset } from './quality'

const vertex = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec3 local;
varying vec2 tex;
void main(){
  local=position;
  tex=uv;
  gl_Position=worldViewProjection*vec4(position,1.);
}`
const noise = `
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float cloudNoise(vec2 p){
  vec2 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),
             mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);
}`
const skySource = `
precision highp float;
varying vec3 local;
uniform vec3 sunDir,skyTint,beam,cameraPosition,origin,axis;
uniform float clock,cloud,rain;
${noise}
void main(){
  vec3 ray=normalize(origin+axis*local.x+vec3(0.,local.y,0.)-cameraPosition);
  float altitude=smoothstep(-.28,.21,ray.y);
  vec3 horizon=mix(beam,skyTint,.54)*(1.55-rain*.98);
  vec3 sky=mix(horizon,skyTint*vec3(.18,.54,1.3),altitude);
  float a=max(dot(ray,-sunDir),0.);
  sky+=beam*(pow(a,32.)*.68+pow(a,490.)*.8+3.*smoothstep(.9993,.9997,a));
  vec2 p=ray.xz*3./(.48+max(ray.y,-.18))+vec2(0.,ray.y*4.);
  float n=.58*cloudNoise(p+vec2(clock*.027,0.))
         +.29*cloudNoise(p*2.6+vec2(clock*.047,.7))
         +.13*cloudNoise(p*6.8+vec2(clock*.073,1.8));
  float cover=smoothstep(.53-cloud*.48,.85-cloud*.39,n);
  vec3 vapor=mix(vec3(1.34,1.29,1.2),vec3(.19,.25,.33),cloud)*(.66+n*.65);
  sky=mix(sky,vapor,cover);
  gl_FragColor=vec4(mix(vec3(.035,.028,.024),sky,smoothstep(-.62,-.14,ray.y)),1.);
}`
const rainSource = `
precision highp float;
varying vec2 tex;
uniform float clock,rain,detail,exterior;
${noise}
float streak(vec2 p,float speed,float width){
  float seed=hash(vec2(floor(p.x),speed));
  p.y+=clock*speed*(.55+seed)+seed*15.;
  float r=hash(floor(p));
  vec2 d=fract(p)-vec2(.18+.64*r,.26);
  d.x+=.024*sin(10.*p.y+seed*9.);
  float trail=(1.-smoothstep(0.,width,abs(d.x)))*smoothstep(-.04,0.,d.y)*(1.-smoothstep(0.,.61,d.y));
  float drop=1.-smoothstep(.45,1.,length(d*vec2(.7,1.)/width));
  return (.5*trail+drop)*smoothstep(.35,.85,r);
}
void main(){
  vec2 p=tex*vec2(27.,12.);
  float a;
  if(exterior>.5){
    p.x-=p.y*.34;
    a=streak(p*1.7,5.,.062);
    if(detail>1.) a+=streak(p*2.3,7.,.042);
    if(detail>2.) a+=streak(p*3.1,9.,.035);
  }else{
    a=streak(p,.47,.068);
    if(detail>1.)a+=.68*streak(p*1.73,.29,.055);
    if(detail>2.)a+=.52*streak(p*3.,.16,.08);
  }
  gl_FragColor=vec4(vec3(.55,.73,.88)+a*.67,rain*(a*.68+.055*(1.-exterior)));
}`

function createDust(scene: Scene, lights: Lighting, portal: Portal) {
  const opening = Vector3.FromArray([
    portal.center.x,
    portal.center.y,
    portal.center.z,
  ])
  const dust = new ParticleSystem('window dust', 320, scene)
  const sprite = new DynamicTexture('mote', 32, scene, false)
  const ctx = sprite.getContext()
  const fade = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
  fade.addColorStop(0, 'white')
  fade.addColorStop(1, 'transparent')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 32, 32)
  sprite.hasAlpha = true
  sprite.update()
  dust.particleTexture = sprite
  dust.emitter = opening
  dust.startPositionFunction = (_, p) => {
    const d = lights.sun.direction
    const y = opening.y + (Math.random() - 0.5) * portal.height * 0.76
    const t = Math.min((y - 0.24) / -d.y, 3.15) * Math.random()
    const across = (Math.random() - 0.72) * portal.width * 0.46
    const n = portal.normal
    p.set(
      opening.x - n.z * across + n.x * 0.12 + d.x * t,
      y + d.y * t,
      opening.z + n.x * across + n.z * 0.12 + d.z * t,
    )
  }
  dust.direction1 = new Vector3(-0.045, 0.01, -0.055)
  dust.direction2 = new Vector3(0.045, 0.068, -0.015)
  dust.minSize = 0.004
  dust.maxSize = 0.0085
  dust.minLifeTime = 1.5
  dust.maxLifeTime = 3.6
  dust.color1 = new Color4(1, 0.84, 0.52, 0.22)
  dust.color2 = new Color4(1, 0.94, 0.77, 0.1)
  dust.colorDead = new Color4(0.72, 0.52, 0.38, 0)
  dust.updateSpeed = 1 / 60
  dust.start()
  return dust
}

export function createWeather(
  scene: Scene,
  glass: Mesh,
  lights: Lighting,
  layout: HouseLayout,
) {
  const portal = layout.windowPortal
  const { width, height, center, normal } = portal
  const opening = new Vector3(center.x, center.y, center.z)
  const { state, sun } = lights
  function shader(
    name: string,
    fragmentSource: string,
    uniforms: string[],
    transparent = true,
  ) {
    const mat = new ShaderMaterial(
      name,
      scene,
      { vertexSource: vertex, fragmentSource },
      {
        attributes: ['position', 'uv'],
        uniforms: ['worldViewProjection', 'viewProjection', ...uniforms],
        needAlphaBlending: transparent,
      },
    )
    mat.disableDepthWrite = transparent
    mat.fogEnabled = false
    return mat
  }
  const backing = CreatePlane(
    'exterior sky',
    { width, height, sideOrientation: Mesh.DOUBLESIDE },
    scene,
  )
  backing.parent = glass.parent
  backing.rotation.y = Math.atan2(-normal.x, -normal.z)
  backing.position
    .copyFrom(opening)
    .subtractInPlace(new Vector3(normal.x, normal.y, normal.z).scale(0.2))
  backing.isPickable = false
  backing.receiveShadows = false
  const sky = shader(
    'sky',
    skySource,
    [
      'clock',
      'cameraPosition',
      'origin',
      'axis',
      'sunDir',
      'skyTint',
      'beam',
      'cloud',
      'rain',
    ],
    false,
  )
  sky.setVector3('origin', backing.position)
  sky.setVector3('axis', new Vector3(-normal.z, 0, normal.x))
  backing.material = sky
  const panes = [0, 1].map((i) => {
    const pane = CreatePlane(
      i ? 'exterior rain' : 'droplets',
      { width, height },
      scene,
    )
    pane.parent = glass.parent
    pane.position.copyFrom(glass.position)
    pane.rotation.y = backing.rotation.y
    const offset = i ? -0.028 : 0.012
    pane.position.x += normal.x * offset
    pane.position.z += normal.z * offset
    pane.isPickable = false
    pane.receiveShadows = false
    const mat = shader(pane.name, rainSource, [
      'clock',
      'rain',
      'detail',
      'exterior',
    ])
    mat.setFloat('exterior', i)
    pane.material = mat
    return { pane, mat }
  })
  const rays = createShaftMaterial(scene, layout)
  let shaft: Mesh | undefined, dust: ParticleSystem | undefined
  let clock = 0,
    quality = presets.Orta
  function apply(q: QualityPreset) {
    quality = presets[q]
    for (const { mat } of panes) mat.setFloat('detail', quality.rain)
    shaft?.dispose()
    shaft = undefined
    const n = quality.layers
    if (!n) {
      dust?.dispose()
      dust = undefined
      return
    }
    dust ??= createDust(scene, lights, portal)
    const data = new VertexData()
    const positions: number[] = [],
      indices: number[] = []
    for (let i = 0; i < n; i++) {
      const h = ((i + 0.5) / n - 0.5) * height * 0.88,
        k = i * 4
      const half = width * 0.32
      positions.push(-half, h, 0, half, h, 0, half, h, 1, -half, h, 1)
      indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
    }
    data.positions = positions
    data.indices = indices
    shaft = new Mesh('sun volume', scene)
    data.applyToMesh(shaft)
    shaft.alwaysSelectAsActiveMesh = true
    shaft.isPickable = false
    shaft.material = rays
  }
  // Babylon multiplies updateSpeed by its animation ratio during particle animation.
  let frameSeconds = 0
  const particleStep = scene.onBeforeParticlesRenderingObservable.add(() => {
    if (dust) dust.updateSpeed = frameSeconds / (scene.getAnimationRatio() || 1)
  })
  function update(dt: number) {
    frameSeconds = dt
    clock += dt
    sky
      .setFloat('clock', clock)
      .setFloat('cloud', state.cloud)
      .setFloat('rain', state.rain)
      .setVector3('sunDir', sun.direction)
      .setColor3('skyTint', state.sky)
      .setColor3('beam', state.beam)
    panes.forEach(({ pane, mat }, i) => {
      pane.isVisible = state.rain > 0.002 && (!i || quality.rain > 0)
      mat.setFloat('clock', clock).setFloat('rain', state.rain)
    })
    if (!dust || !shaft) return
    dust.emitRate = quality.dust * state.opacity * 1.9
    rays
      .setVector3('sunDir', sun.direction)
      .setColor3('beam', state.beam)
      .setFloat('strength', (state.opacity * 1.65) / quality.layers)
  }
  return {
    apply,
    update,
    dispose() {
      scene.onBeforeParticlesRenderingObservable.remove(particleStep)
      dust?.dispose()
      shaft?.dispose()
      rays.dispose()
      backing.dispose()
      sky.dispose()
      for (const { pane, mat } of panes) {
        pane.dispose()
        mat.dispose()
      }
    },
  }
}
