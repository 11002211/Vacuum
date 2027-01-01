import { CreateRibbon } from '@babylonjs/core/Meshes/Builders/ribbonBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Matrix } from '@babylonjs/core/Maths/math.vector'
import { Vector3 as V } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { ExtrudePolygon } from '@babylonjs/core/Meshes/Builders/polygonBuilder'
import type { Material } from '@babylonjs/core/Materials/material'
import earcut from 'earcut'
import type { RegisterCaster } from '../core/engine'
import type { Materials } from '../core/textures'
import { forms } from '../core/forms'
import type { HouseLayout } from './types'

export function outline(w: number, d: number, r: number) {
  const path: V[] = []
  for (let q = 0; q < 4; q++) {
    const x = (q === 0 || q === 3 ? 1 : -1) * (w / 2 - r)
    const z = (q < 2 ? 1 : -1) * (d / 2 - r)
    for (let j = 0; j <= 6; j++) {
      const a = ((q + j / 6) * Math.PI) / 2
      path.push(new V(x + r * Math.cos(a), 0, z + r * Math.sin(a)))
    }
  }
  return path
}

const shadowNames = new Set([
  'cushion',
  'arm',
  'frame',
  'slab',
  'taper',
  'shade',
  'base',
  'sideboard',
  'bezel',
  'ribbed pot',
  'pleats',
  'cabinet',
  'counter',
  'fridge',
  'seat',
  'tread',
  'bed',
  'wardrobe',
  'shelf',
  'vanity',
  'bowl',
  'tabletop',
])
export function createBuilders(
  root: TransformNode,
  m: Materials,
  register: RegisterCaster,
  layout: HouseLayout,
) {
  const scene = root.getScene()
  const { place, lathe, tube } = forms(root, (mesh) => {
    if (shadowNames.has(mesh.name)) register(mesh)
  })
  function box(
    name: string,
    mat: Material,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
  ) {
    return place(
      CreateBox(name, { width, height, depth }, scene),
      mat,
      x,
      y,
      z,
      false,
    )
  }
  function rounded(
    name: string,
    mat: Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r: number,
  ) {
    if (name === 'cushion' || name === 'arm') {
      // Loft concentric rounded profiles to crown the upholstery on both faces.
      const sections = [
        [0.001, -0.5],
        [0.76, -0.48],
        [0.94, -0.42],
        [0.99, -0.32],
        [1, 0],
        [0.99, 0.32],
        [0.94, 0.42],
        [0.76, 0.48],
        [0.001, 0.5],
      ]
      const pathArray = sections.map(([scale, height]) =>
        outline(w * scale, d * scale, r * scale).map((point) => {
          point.y = height * h
          return point
        }),
      )
      return place(
        CreateRibbon(
          name,
          { pathArray, closePath: true, sideOrientation: Mesh.DOUBLESIDE },
          scene,
        ),
        mat,
        x,
        y,
        z,
      )
    }
    const mesh = ExtrudePolygon(
      name,
      { shape: outline(w, d, r), depth: h },
      scene,
      earcut,
    )
    mesh.bakeTransformIntoVertices(Matrix.Translation(0, h / 2, 0))
    return place(mesh, mat, x, y, z, name !== 'rug' && name !== 'binding')
  }
  function contact(x: number, z: number, width: number, height: number) {
    place(
      CreateGround('contact', { width, height }, scene),
      m.contact,
      x,
      layout.floorHeight(x, z) + 0.002,
      z,
      false,
    ).isPickable = false
  }

  return { scene, place, lathe, tube, rounded, box, contact, m, register }
}
export type Builders = ReturnType<typeof createBuilders>
