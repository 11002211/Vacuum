import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'

export const presets = {
  Düşük: {
    maxDpr: 1,
    shadowsEnabled: false,
    shadowMapSize: 512,
    pcfQuality: ShadowGenerator.QUALITY_LOW,
    samples: 1,
    threshold: 1,
    weight: 0,
    layers: 0,
    dust: 0,
    rain: 0,
  },
  Orta: {
    maxDpr: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    pcfQuality: ShadowGenerator.QUALITY_MEDIUM,
    samples: 1,
    threshold: 0.98,
    weight: 0.12,
    layers: 4,
    dust: 22,
    rain: 1,
  },
  Yüksek: {
    maxDpr: 2,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    pcfQuality: ShadowGenerator.QUALITY_HIGH,
    samples: 2,
    threshold: 0.96,
    weight: 0.15,
    layers: 8,
    dust: 48,
    rain: 2,
  },
  Ultra: {
    maxDpr: 2,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    pcfQuality: ShadowGenerator.QUALITY_HIGH,
    samples: 4,
    threshold: 0.94,
    weight: 0.17,
    layers: 14,
    dust: 85,
    rain: 3,
  },
}
export type QualityPreset = keyof typeof presets
export function readQuality(): QualityPreset {
  try {
    const q = localStorage.getItem('vacuum.quality')
    if (q === 'Düşük' || q === 'Yüksek' || q === 'Ultra') return q
  } catch {}
  return 'Orta'
}
export function saveQuality(q: QualityPreset) {
  try {
    localStorage.setItem('vacuum.quality', q)
  } catch {}
}
