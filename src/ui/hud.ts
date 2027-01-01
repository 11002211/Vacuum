import { MAPS } from '../houses/registry'
import type { MapInfo } from '../houses/types'
import { saveSettings, scaleInput, type DEFAULT_SETTINGS } from './settings'
import type { CameraMode } from '../robot/controller'
import type { Station } from '../station/createStation'
import { climates, type Weather } from '../core/lighting'
import { presets, type QualityPreset } from '../core/quality'
import './style.css'

export function createHud(
  initial: QualityPreset,
  apply: (q: QualityPreset) => void,
  changeWeather: (w: Weather) => void,
  settings: typeof DEFAULT_SETTINGS,
  map: MapInfo,
  actions: {
    selectMap(id: string): void
    unlock(): void
    setVolume(value: number): void
    previewVolume(): void
    audio(): boolean
    dock(): void
    arm(): void
    mop(): boolean
    camera(): CameraMode
  },
) {
  const hud = document.createElement('div')
  hud.id = 'hud'
  hud.innerHTML = `
 <dialog id="menu" aria-labelledby="title">
   <svg class="mark" viewBox="0 0 64 64" aria-hidden="true">
     <circle cx="32" cy="32" r="29"/><path d="M9 32a23 23 0 0 1 46 0M23 53q9 4 18 0"/>
     <circle cx="32" cy="37" r="8"/><circle cx="32" cy="37" r="4"/>
     <path d="M27 16h10" stroke-width="3"/>
   </svg>
   <h1 id="title">Vacuum</h1>
   <p>Akıllı Robot Süpürge Simülasyonu</p>
   <label for="map">Harita <select id="map" aria-describedby="map-description"></select></label>
   <small id="map-description"></small>
   <button id="play" autofocus>Oyna</button>
   <button id="menu-settings">Ayarlar</button>
   <button id="menu-help">Nasıl Oynanır</button>
 </dialog>
 <dialog id="settings" aria-labelledby="settings-title">
   <h2 id="settings-title">Ayarlar</h2>
   <label for="volume">Ses Seviyesi <span></span></label>
   <input type="range" id="volume" min="0" max="100">
   <label for="sensitivity">Sürüş Hassasiyeti <span></span></label>
   <input type="range" id="sensitivity" min="60" max="160" step="5">
   <button>Kapat</button>
 </dialog>
 <dialog id="help" aria-labelledby="help-title">
   <h2 id="help-title">Nasıl Oynanır</h2>
   <p>Sol kumandayla sür, ekranı sürükleyerek kamerayı döndür. Islak lekeler için paspası aç.</p>
   <dl>
     <dt>WASD / Ok Tuşları</dt><dd>Sürüş</dd>
     <dt>C</dt><dd>Kamera değiştir</dd>
     <dt>E</dt><dd>Eşya al veya bırak</dd>
     <dt>M</dt><dd>Paspası aç veya kapat</dd>
     <dt>H</dt><dd>İstasyona dön veya ayrıl</dd>
     <dt>V</dt><dd>Sesi aç veya kapat</dd>
   </dl>
   <button>Kapat</button>
 </dialog>
 <dialog id="result" aria-labelledby="outcome">
   <h2 id="outcome"></h2>
   <div><button id="restart"></button><button id="continue">Devam Et</button></div>
 </dialog>
 <div id="progress"><button id="camera">Takip</button><span id="clean"></span><span id="count"></span><span id="battery"></span></div>
 <div id="actions"><button id="arm"><svg viewBox="0 0 24 24"><path d="M4 21h9M8 21l-3-9 8-7 6 6m-4 5 1-5h6l1 5M6 12h1"/></svg>Kol</button><button id="mop" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2ZM9 15q0 3 3 3"/></svg>Paspas</button><button id="dock" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 11 12 3l10 8M5 9v12h14V9M9 21v-7h6v7"/></svg>İstasyon</button></div>
 <span id="room" aria-live="polite"></span>
 <div class="bar">
 <label class="weather">
 <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/></svg>
 <select id="weather" aria-label="Hava durumu"></select>
 </label>
 <label class="quality">
 <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/></svg>
 <select id="quality" aria-label="Grafik kalitesi"></select>
 </label>
 <span id="fps">– FPS</span>
 <button id="audio" aria-label="Ses" aria-pressed="false" aria-keyshortcuts="V"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/><path class="waves" d="M16 8q4 4 0 8M19 5q7 7 0 14"/><path class="silent" d="m16 9 6 6m0-6-6 6"/></svg></button>
 <button id="settings-btn" aria-label="Ayarlar" aria-haspopup="dialog">
   <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M10 2h4l.7 2.6 2.1 1.2 2.6-.6 2 3.5-1.9 2v2.6l1.9 2-2 3.5-2.6-.6-2.1 1.2L14 22h-4l-.7-2.6-2.1-1.2-2.6.6-2-3.5 1.9-2v-2.6l-1.9-2 2-3.5 2.6.6 2.1-1.2z"/></svg>
 </button>
 <button id="screen"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2 7V2H7 M11 2H16V7 M16 11V16H11 M7 16H2V11"/></svg><span>Tam Ekran</span></button>
 </div>
 <div id="stick" aria-label="Sürüş kolu">
 <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M45 13L50 8L55 13 M87 45L92 50L87 55 M45 87L50 92L55 87 M13 45L8 50L13 55"/></svg>
 <div></div></div>`
  document.body.append(hud)
  const events = new AbortController()
  const opts = { signal: events.signal }
  const audio = hud.querySelector<HTMLButtonElement>('#audio')!
  const camera = hud.querySelector<HTMLButtonElement>('#camera')!
  const arm = hud.querySelector<HTMLButtonElement>('#arm')!
  const dock = hud.querySelector<HTMLButtonElement>('#dock')!
  const battery = hud.querySelector('#battery')!
  const mop = hud.querySelector<HTMLButtonElement>('#mop')!
  const cleaned = hud.querySelector('#clean')!,
    delivered = hud.querySelector('#count')!
  function isolate(button: HTMLButtonElement, action: () => void) {
    let pointer: number | undefined
    button.onpointerdown = (e) => {
      e.stopPropagation()
      if (pointer !== undefined || e.button !== 0) return
      pointer = e.pointerId
      button.setPointerCapture(pointer)
      action()
    }
    button.onpointerup =
      button.onlostpointercapture =
      button.onpointercancel =
        (e) => {
          e.stopPropagation()
          if (pointer === e.pointerId) pointer = undefined
        }
    button.onclick = (e) => {
      if (e.detail === 0) action()
    }
  }
  const shortcuts: Record<string, () => void> = {
    KeyC: () => {
      camera.textContent = actions.camera()
    },
    KeyV: () => audio.setAttribute('aria-pressed', String(actions.audio())),
    KeyH: actions.dock,
    KeyE: actions.arm,
    KeyM: () => mop.setAttribute('aria-pressed', String(actions.mop())),
  }
  isolate(audio, shortcuts.KeyV)
  isolate(camera, shortcuts.KeyC)
  isolate(arm, shortcuts.KeyE)
  isolate(dock, shortcuts.KeyH)
  isolate(mop, shortcuts.KeyM)
  const room = hud.querySelector('#room')!
  const fps = hud.querySelector('#fps')!
  const screen = hud.querySelector<HTMLButtonElement>('#screen')!
  const stick = hud.querySelector<HTMLElement>('#stick')!
  const knob = stick.querySelector('div')!
  function selector<T extends string>(
    id: string,
    values: Record<T, unknown>,
    value: T,
    change: (v: T) => void,
  ) {
    const element = hud.querySelector<HTMLSelectElement>(id)!
    for (const name of Object.keys(values)) element.add(new Option(name, name))
    element.value = value
    element.onchange = () => {
      change(element.value as T)
      element.blur()
    }
  }
  selector<Weather>('#weather', climates, 'Güneşli', changeWeather)
  selector<QualityPreset>('#quality', presets, initial, apply)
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
  const menu = hud.querySelector<HTMLDialogElement>('#menu')!
  const panel = hud.querySelector<HTMLDialogElement>('#settings')!
  const help = hud.querySelector<HTMLDialogElement>('#help')!
  const result = hud.querySelector<HTMLDialogElement>('#result')!
  const restart = result.querySelector<HTMLButtonElement>('#restart')!
  const resume = result.querySelector<HTMLButtonElement>('#continue')!
  const outcome = result.querySelector('#outcome')!
  const paused = () => result.open || menu.open || panel.open || help.open
  function show(dialog: HTMLDialogElement) {
    keys.clear()
    if (active !== undefined && stick.hasPointerCapture(active))
      stick.releasePointerCapture(active)
    release()
    dialog.showModal()
  }
  let returnToMenu = false
  function openPanel(dialog: HTMLDialogElement) {
    returnToMenu = menu.open
    if (returnToMenu) menu.close()
    show(dialog)
  }
  for (const dialog of [panel, help]) {
    const close = () => {
      dialog.close()
      if (returnToMenu) show(menu)
    }
    dialog.querySelector('button')!.onclick = close
    dialog.oncancel = (event) => {
      event.preventDefault()
      close()
    }
  }
  const maps = menu.querySelector<HTMLSelectElement>('#map')!
  for (const option of MAPS) maps.add(new Option(option.name, option.id))
  maps.value = map.id
  menu.querySelector('#map-description')!.textContent = map.subtitle
  maps.onchange = () => {
    if (maps.value !== map.id) actions.selectMap(maps.value)
  }
  menu.oncancel = (event) => event.preventDefault()
  hud.querySelector<HTMLButtonElement>('#play')!.onclick = () => {
    actions.unlock()
    menu.close()
    hud.classList.remove('starting')
  }
  hud.querySelector<HTMLButtonElement>('#menu-settings')!.onclick = () =>
    openPanel(panel)
  hud.querySelector<HTMLButtonElement>('#settings-btn')!.onclick = () =>
    openPanel(panel)
  hud.querySelector<HTMLButtonElement>('#menu-help')!.onclick = () =>
    openPanel(help)
  for (const field of ['volume', 'sensitivity'] as const) {
    const slider = panel.querySelector<HTMLInputElement>('#' + field)!
    const value = panel.querySelector('label[for="' + field + '"] span')!
    const display = () => {
      value.textContent = '%' + slider.value
      slider.setAttribute('aria-valuetext', value.textContent)
    }
    slider.value = String(Math.round(settings[field] * 100))
    display()
    slider.oninput = () => {
      settings[field] = slider.valueAsNumber / 100
      display()
      saveSettings(settings)
      if (field === 'volume') actions.setVolume(settings.volume)
    }
    if (field === 'volume') slider.onchange = actions.previewVolume
  }
  hud.classList.add('starting')
  show(menu)
  let acknowledged = false
  restart.onclick = () => location.reload()
  resume.onclick = () => {
    acknowledged = true
    result.close()
  }
  result.oncancel = (e) => e.preventDefault()
  function key(e: KeyboardEvent) {
    if (paused()) return
    if (shortcuts[e.code] && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (e.type === 'keydown' && !e.repeat) shortcuts[e.code]()
      return
    }
    if (
      e.target instanceof HTMLSelectElement &&
      e.code.startsWith('Arrow') &&
      e.type === 'keydown'
    )
      return
    if (!/^(Arrow(Left|Right|Up|Down)|Key[WASD])$/.test(e.code)) return
    if (e.code.startsWith('Arrow')) e.preventDefault()
    if (e.type === 'keyup') keys.delete(e.code)
    else if (!e.repeat) keys.add(e.code)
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
  return {
    get paused() {
      return paused()
    },
    get silence() {
      return result.open || menu.open
    },
    setStatus(
      name: string,
      percent: number,
      count: number,
      totalItems: number,
      active: boolean,
      station: Station,
      complete: boolean,
    ) {
      if (!result.open && (station.depleted || (complete && !acknowledged))) {
        outcome.textContent = station.depleted
          ? 'Şarj Bitti — Görev Başarısız'
          : 'Ev Tertemiz — %100'
        restart.textContent = station.depleted ? 'Tekrar Dene' : 'Tekrar Oyna'
        resume.hidden = station.depleted
        show(result)
      }
      const busy = station.state !== 'Boşta'
      const status = busy
        ? station.state
        : station.battery <= 10
          ? 'Düşük pil'
          : ''
      const charge =
        'Pil %' + Math.ceil(station.battery) + (status ? ' · ' + status : '')
      if (battery.textContent !== charge) battery.textContent = charge
      if (dock.getAttribute('aria-pressed') !== String(busy))
        dock.setAttribute('aria-pressed', String(busy))
      const text = '%' + percent + ' Temiz',
        items = count + '/' + totalItems + ' Eşya'
      if (cleaned.textContent !== text) cleaned.textContent = text
      if (delivered.textContent !== items) delivered.textContent = items
      arm.classList.toggle('ready', active)
      if (room.textContent !== name) room.textContent = name
    },
    read(value: number) {
      const now = performance.now()
      if (now - last > 330) {
        fps.textContent = Math.round(value) + ' FPS'
        last = now
      }
      const dx = x + held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft')
      const dy = y + held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown')
      const scaled = scaleInput(dx, dy, settings.sensitivity)
      return { moveX: scaled.x, moveY: scaled.y }
    },
    dispose() {
      events.abort()
      hud.remove()
    },
  }
}
