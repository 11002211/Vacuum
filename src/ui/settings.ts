export const DEFAULT_SETTINGS = { volume: 0.85, sensitivity: 1 }
const key = 'vacuum.settings'
const clamp = (value: number, min: number, max: number, fallback: number) =>
  Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback

export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}')
    return {
      volume: clamp(saved.volume, 0, 1, DEFAULT_SETTINGS.volume),
      sensitivity: clamp(
        saved.sensitivity,
        0.6,
        1.6,
        DEFAULT_SETTINGS.sensitivity,
      ),
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings: typeof DEFAULT_SETTINGS) {
  try {
    localStorage.setItem(key, JSON.stringify(settings))
  } catch {
    // Session settings still work when storage is disabled.
  }
}

export function scaleInput(x: number, y: number, sensitivity: number) {
  const gain = clamp(sensitivity, 0.6, 1.6, DEFAULT_SETTINGS.sensitivity)
  const dx = x * gain,
    dy = y * gain
  const length = Math.hypot(dx, dy)
  // Leave a rounding margin for normalized diagonal vectors.
  const divisor = length > 1 ? length * (1 + 2 * Number.EPSILON) : 1
  return { x: dx / divisor, y: dy / divisor }
}
