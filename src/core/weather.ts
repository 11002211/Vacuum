import type { Scene } from '@babylonjs/core/scene'
import { Constants } from '@babylonjs/core/Engines/constants'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem'
import { opening, type Lighting } from './lighting'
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
uniform vec3 sunDir,skyTint,beam,cameraPosition,origin;
uniform float clock,cloud,rain;
${noise}
void main(){
  vec3 ray=normalize(local);
  // Leave the cutaway on a studio backdrop. Shade clouds only through the aperture.
  float t=(origin.z-cameraPosition.z)/max(.001,ray.z);
  vec2 hit=cameraPosition.xy+t*ray.xy-origin.xy;
  if(t<0.||ray.z<=0.||abs(hit.x)>1.055||abs(hit.y)>.795){
    gl_FragColor=vec4(mix(vec3(.012,.009,.008),vec3(.092,.077,.061),smoothstep(-.9,.23,ray.y)),1.);
    return;
  }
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
uniform vec3 cameraPosition,beam,sunDir;
uniform float strength;
void main(){
  float across=source.x+1.65;
  float windowEdge=1.-smoothstep(.74,1.04,abs(across));
  float bars=smoothstep(.012,.12,abs(abs(across)-.35))*smoothstep(.01,.1,abs(source.y-1.84));
  vec3 view=normalize(cameraPosition-worldPos);
  vec3 normal=normalize(vec3(0.,-sunDir.z,sunDir.y));
  float fresnel=pow(1.-abs(dot(normal,view)),3.);
  float dist=length(worldPos-source);
  float density=exp(-.62*dist)*smoothstep(.0,.36,worldPos.y)*smoothstep(.0,.14,dist);
  density*=smoothstep(-2.5,-2.12,worldPos.z)*(1.-smoothstep(2.6,3.,worldPos.x));
  gl_FragColor=vec4(beam,strength*windowEdge*mix(.22,1.,bars)*density*(1.-.83*fresnel));
}`

function createDust(scene: Scene, lights: Lighting) {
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
    const y = 0.85 + Math.random() * 1.34
    const t = Math.min((y - 0.24) / -d.y, 4.2) * Math.random()
    p.set(
      opening.x + (Math.random() - 0.5) * 1.86 + d.x * t,
      y + d.y * t,
      2.4 + d.z * t,
    )
  }
  dust.direction1 = new Vector3(-0.045, 0.01, -0.055)
  dust.direction2 = new Vector3(0.045, 0.068, -0.015)
  dust.minSize = 0.005
  dust.maxSize = 0.015
  dust.minLifeTime = 1.5
  dust.maxLifeTime = 3.6
  dust.color1 = new Color4(1, 0.84, 0.52, 0.48)
  dust.color2 = new Color4(1, 0.94, 0.77, 0.24)
  dust.colorDead = new Color4(0.72, 0.52, 0.38, 0)
  dust.updateSpeed = 1 / 60
  dust.start()
  return dust
}

export function createWeather(scene: Scene, glass: Mesh, lights: Lighting) {
  const { state, sun } = lights
  function shader(
    name: string,
    fragmentSource: string,
    uniforms: string[],
    transparent = true,
    vertexSource = vertex,
  ) {
    const mat = new ShaderMaterial(
      name,
      scene,
      { vertexSource, fragmentSource },
      {
        attributes: vertexSource === vertex ? ['position', 'uv'] : ['position'],
        uniforms: ['worldViewProjection', 'viewProjection', ...uniforms],
        needAlphaBlending: transparent,
      },
    )
    mat.disableDepthWrite = transparent
    mat.fogEnabled = false
    return mat
  }
  const dome = CreateSphere(
    'atmosphere',
    { diameter: 54, segments: 20, sideOrientation: Mesh.BACKSIDE },
    scene,
  )
  dome.infiniteDistance = true
  dome.isPickable = false
  dome.receiveShadows = false
  const sky = shader(
    'sky',
    skySource,
    [
      'clock',
      'cameraPosition',
      'origin',
      'sunDir',
      'skyTint',
      'beam',
      'cloud',
      'rain',
    ],
    false,
  )
  sky.setVector3('origin', opening)
  dome.material = sky
  const panes = [0, 1].map((i) => {
    const pane = CreatePlane(
      i ? 'exterior rain' : 'droplets',
      { width: 2.1, height: 1.58 },
      scene,
    )
    pane.parent = glass.parent
    pane.position.copyFrom(glass.position)
    pane.position.z += i ? 0.028 : -0.012
    pane.isPickable = false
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
  const rays = shader(
    'window shafts',
    shaftFragment,
    ['origin', 'sunDir', 'cameraPosition', 'beam', 'strength'],
    true,
    shaftVertex,
  )
  rays.alphaMode = Constants.ALPHA_ADD
  rays.backFaceCulling = false
  rays.setVector3('origin', opening)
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
    dust ??= createDust(scene, lights)
    const data = new VertexData()
    const positions: number[] = [],
      indices: number[] = []
    for (let i = 0; i < n; i++) {
      const h = ((i + 0.5) / n - 0.5) * 1.52,
        k = i * 4
      positions.push(-1.04, h, 0, 1.04, h, 0, 1.04, h, 1, -1.04, h, 1)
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
      .setFloat('strength', (state.opacity * 2.2) / quality.layers)
  }
  return {
    apply,
    update,
    dispose() {
      scene.onBeforeParticlesRenderingObservable.remove(particleStep)
      dust?.dispose()
      shaft?.dispose()
      rays.dispose()
      dome.dispose()
      sky.dispose()
      for (const { pane, mat } of panes) {
        pane.dispose()
        mat.dispose()
      }
    },
  }
}
