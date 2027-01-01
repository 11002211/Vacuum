import { presets, type QualityPreset } from '../core/quality'
import './style.css'

export function createHud(
  initial: QualityPreset,
  apply: (q: QualityPreset) => void,
) {
  const hud = document.createElement('div')
  hud.id = 'hud'
  hud.innerHTML = `
 <div class="bar">
 <div role="group" aria-label="Grafik kalitesi"></div>
 <span id="fps">– FPS</span>
 <button id="screen"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2 7V2H7 M11 2H16V7 M16 11V16H11 M7 16H2V11"/></svg><span>Tam Ekran</span></button>
 </div>
 <div id="stick" aria-label="Sürüş kolu">
 <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M45 13L50 8L55 13 M87 45L92 50L87 55 M45 87L50 92L55 87 M13 45L8 50L13 55"/></svg>
 <div></div></div>`
  document.body.append(hud)
  const events = new AbortController()
  const opts = { signal: events.signal }
  const group = hud.querySelector('[role=group]')!
  const fps = hud.querySelector('#fps')!
  const screen = hud.querySelector<HTMLButtonElement>('#screen')!
  const stick = hud.querySelector<HTMLElement>('#stick')!
  const knob = stick.querySelector('div')!
  function select(q: QualityPreset) {
    for (const button of group.children)
      button.setAttribute('aria-pressed', String(button.textContent === q))
  }
  for (const q of Object.keys(presets) as QualityPreset[]) {
    const button = document.createElement('button')
    button.textContent = q
    button.onclick = () => {
      apply(q)
      select(q)
    }
    group.append(button)
  }
  select(initial)
  function fullscreen() {
    screen.querySelector('span')!.textContent = document.fullscreenElement
      ? 'Çıkış'
      : 'Tam Ekran'
    screen.disabled = !document.fullscreenEnabled
    if (screen.disabled) screen.title = 'Tam ekran desteklenmiyor'
  }
  fullscreen()
  document.addEventListener('fullscreenchange', fullscreen, opts)
  screen.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      screen.title = 'Tam ekran açılamadı'
    }
  }
  let active: number | undefined,
    x = 0,
    y = 0
  function move(e: PointerEvent) {
    e.stopPropagation()
    if (e.pointerId !== active) return
    const rect = stick.getBoundingClientRect()
    const dx = e.clientX - rect.left - rect.width / 2,
      dy = e.clientY - rect.top - rect.height / 2
    const radius = rect.width * 0.32
    const length = Math.max(radius, Math.hypot(dx, dy))
    x = dx / length
    y = -dy / length
    knob.style.transform =
      'translate(' + x * radius + 'px,' + -y * radius + 'px)'
  }
  function release() {
    active = undefined
    x = y = 0
    knob.style.transform = ''
  }
  stick.onpointerdown = (e) => {
    e.stopPropagation()
    if (active !== undefined) return
    active = e.pointerId
    stick.setPointerCapture(active)
    move(e)
  }
  stick.onpointermove = move
  stick.onpointerup =
    stick.onpointercancel =
    stick.onlostpointercapture =
      (e) => {
        e.stopPropagation()
        if (active === e.pointerId) release()
      }
  const keys = new Set<string>()
  function key(e: KeyboardEvent) {
    if (!/^(Arrow(Left|Right|Up|Down)|Key[WASD])$/.test(e.code)) return
    if (e.code.startsWith('Arrow')) e.preventDefault()
    if (e.type === 'keydown') keys.add(e.code)
    else keys.delete(e.code)
  }
  window.addEventListener('keydown', key, opts)
  window.addEventListener('keyup', key, opts)
  window.addEventListener(
    'blur',
    () => {
      release()
      keys.clear()
    },
    opts,
  )
  const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
  let last = 0
  const input = { moveX: 0, moveY: 0 }
  return {
    read(value: number) {
      const now = performance.now()
      if (now - last > 330) {
        fps.textContent = Math.round(value) + ' FPS'
        last = now
      }
      const dx = x + held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft')
      const dy = y + held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown')
      const scale = Math.max(1, Math.hypot(dx, dy))
      input.moveX = dx / scale
      input.moveY = dy / scale
      return input
    },
    dispose() {
      events.abort()
      hud.remove()
    },
  }
}
