import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'

export const presets = {
  Düşük: {
    maxDpr: 1,
    shadowsEnabled: false,
    shadowMapSize: 512,
    pcfQuality: ShadowGenerator.QUALITY_LOW,
    textureSize: 512,
  },
  Orta: {
    maxDpr: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    pcfQuality: ShadowGenerator.QUALITY_MEDIUM,
    textureSize: 512,
  },
  Yüksek: {
    maxDpr: 2,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    pcfQuality: ShadowGenerator.QUALITY_HIGH,
    textureSize: 512,
  },
}
export type QualityPreset = keyof typeof presets
export function readQuality(): QualityPreset {
  try {
    const q = localStorage.getItem('vacuum.quality')
    if (q === 'Düşük' || q === 'Yüksek') return q
  } catch {}
  return 'Orta'
}
export function saveQuality(q: QualityPreset) {
  try {
    localStorage.setItem('vacuum.quality', q)
  } catch {}
}
