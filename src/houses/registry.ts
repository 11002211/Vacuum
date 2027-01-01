import type { Scene } from '@babylonjs/core/scene'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { RegisterCaster } from '../core/engine'
import type { Materials } from '../core/textures'
import type { HouseLayout, MapInfo } from './types'
import { loftInfo, modernInfo, zenInfo } from './catalog.ts'

export interface LoadedMap {
  layout: HouseLayout
  build(
    scene: Scene,
    materials: Materials,
    register: RegisterCaster,
  ): {
    root: TransformNode
    glass: Mesh
    updateFixtures(lamp: number): void
    dispose(): void
  }
}

const entries = [
  {
    info: modernInfo,
    async load(): Promise<LoadedMap> {
      const { modernLayout, createModernHouse } = await import('./modernHouse')
      return { layout: modernLayout, build: createModernHouse }
    },
  },
  {
    info: loftInfo,
    async load(): Promise<LoadedMap> {
      const { loftLayout, createStoneLoft } = await import('./stoneLoft')
      return { layout: loftLayout, build: createStoneLoft }
    },
  },
  {
    info: zenInfo,
    async load(): Promise<LoadedMap> {
      const { zenLayout, createZenStudio } = await import('./zenStudio')
      return { layout: zenLayout, build: createZenStudio }
    },
  },
] as const
export const MAPS: readonly MapInfo[] = entries.map((entry) => entry.info)
const key = 'vacuum.map'
function resolve(id: string | null) {
  return entries.find((entry) => entry.info.id === id) ?? entries[0]
}
export function readMapId(): string {
  try {
    return resolve(localStorage.getItem(key)).info.id
  } catch {
    return entries[0].info.id
  }
}
export function saveMapId(id: string) {
  try {
    localStorage.setItem(key, resolve(id).info.id)
  } catch {
    // The current session can load a map without persistent storage.
  }
}
export function loadMap(id: string): Promise<LoadedMap> {
  return resolve(id).load()
}
