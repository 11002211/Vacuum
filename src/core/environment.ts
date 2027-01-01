import { CubeTexture } from '@babylonjs/core/Materials/Textures/cubeTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import '@babylonjs/core/Materials/Textures/baseTexture.polynomial'
import type { Scene } from '@babylonjs/core/scene'

export function createEnvironment(scene: Scene) {
  // Babylon image order: +X, +Y, +Z, -X, -Y, -Z.
  const faces = [
    '#beab96',
    '#fff2da',
    '#d4c3ac',
    '#9c928a',
    '#bf8656',
    '#aa9884',
  ].map((tone, i) => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const c = canvas.getContext('2d')!
    const g = c.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, i === 4 ? '#af7955' : '#fff5e3')
    g.addColorStop(0.5, tone)
    g.addColorStop(1, i === 1 ? '#efdbc8' : '#694933')
    c.fillStyle = g
    c.fillRect(0, 0, 256, 256)
    if (i === 0 || i === 2) {
      c.shadowBlur = 28
      c.shadowColor = '#fff9e7'
      c.fillStyle = '#fffdf6'
      for (let x = 30; x < 220; x += 66) c.fillRect(x, 40, 60, 104)
    }
    return canvas.toDataURL()
  })
  const cube = CubeTexture.CreateFromImages(faces, scene)
  cube.coordinatesMode = Texture.CUBIC_MODE
  cube.level = 0.85
  scene.environmentTexture = cube
}
