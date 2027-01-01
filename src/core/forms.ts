import { Vector3 as V } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreateLathe } from '@babylonjs/core/Meshes/Builders/latheBuilder'
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Material } from '@babylonjs/core/Materials/material'
import type { RegisterCaster } from './engine'

export function forms(root: TransformNode, register: RegisterCaster) {
  const scene = root.getScene()
  function place(
    mesh: Mesh,
    m: Material,
    x: number,
    y: number,
    z: number,
    cast = true,
  ) {
    mesh.parent = root
    mesh.position.set(x, y, z)
    mesh.material = m
    mesh.receiveShadows = true
    if (cast) register(mesh)
    return mesh
  }
  function lathe(
    name: string,
    m: Material,
    x: number,
    y: number,
    z: number,
    profile: [number, number][],
    segments = 48,
  ) {
    return place(
      CreateLathe(
        name,
        {
          shape: profile.map(([r, h]) => new V(r, h, 0)),
          tessellation: segments,
          sideOrientation: Mesh.DOUBLESIDE,
        },
        scene,
      ),
      m,
      x,
      y,
      z,
    )
  }
  function tube(
    name: string,
    m: Material,
    path: V[],
    radius: number,
    x = 0,
    y = 0,
    z = 0,
  ) {
    return place(
      CreateTube(
        name,
        { path, radius, tessellation: 8, cap: Mesh.CAP_ALL },
        scene,
      ),
      m,
      x,
      y,
      z,
    )
  }
  return { place, lathe, tube }
}
