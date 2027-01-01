import type { createArm } from '../arm/createArm'
import type { Station } from '../station/createStation'
import type { HouseLayout } from '../houses/types'

interface AudioState {
  x: number
  z: number
  speed: number
  turn: number
  wet: boolean
  docked: boolean
  armState: ReturnType<typeof createArm>['state']
  stationState: Station['state']
  battery: number
  rain: number
  room: string
}

function noise(ctx: AudioContext, pink: boolean) {
  const length = 2 * ctx.sampleRate
  const fade = Math.round(ctx.sampleRate * 0.03)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let a = 0,
    b = 0,
    c = 0,
    d = 0,
    e = 0,
    f = 0,
    g = 0
  for (let i = 0; i < length + fade; i++) {
    const w = Math.random() * 2 - 1
    let sample = w
    if (pink) {
      // Paul Kellet's refined pink noise filter.
      a = 0.99886 * a + w * 0.0555179
      b = 0.99332 * b + w * 0.0750759
      c = 0.969 * c + w * 0.153852
      d = 0.8665 * d + w * 0.3104856
      e = 0.55 * e + w * 0.5329522
      f = -0.7616 * f - w * 0.016898
      sample = a + b + c + d + e + f + g + w * 0.5362
      g = w * 0.115926
    }
    // Continue the filter past the loop end and blend that tail into the head.
    if (i < length) data[i] = sample
    else {
      const j = i - length
      const theta = ((j / (fade - 1)) * Math.PI) / 2
      data[j] = sample * Math.cos(theta) + data[j] * Math.sin(theta)
    }
  }
  let peak = 0
  for (const sample of data) peak = Math.max(peak, Math.abs(sample))
  if (peak) for (let i = 0; i < length; i++) data[i] *= 0.85 / peak
  return buffer
}

function impulse(ctx: AudioContext) {
  const buffer = ctx.createBuffer(
    2,
    Math.round(ctx.sampleRate * 0.24),
    ctx.sampleRate,
  )
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    let low = 0
    for (let i = 0; i < data.length; i++) {
      low += 0.36 * (Math.random() * 2 - 1 - low)
      data[i] = low * Math.exp((-7 * i) / data.length)
    }
  }
  return buffer
}

function clampVolume(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0
}

function createMixer(
  ctx: AudioContext,
  initialVolume: number,
  muted: boolean,
  layout: HouseLayout,
) {
  const { rugFootprints, tileRooms, hallRooms, windowRooms } = layout
  let volume = initialVolume
  const nodes = new Set<AudioNode>()
  function keep<T extends AudioNode>(node: T) {
    nodes.add(node)
    return node
  }
  function gain(out: AudioNode, level = 0) {
    const node = keep(new GainNode(ctx, { gain: level }))
    node.connect(out)
    return node
  }
  function filter(
    out: AudioNode,
    type: BiquadFilterType,
    frequency: number,
    Q = 0.72,
  ) {
    const node = keep(new BiquadFilterNode(ctx, { type, frequency, Q }))
    node.connect(out)
    return node
  }
  function oscillator(out: AudioNode, type: OscillatorType, frequency: number) {
    const source = keep(new OscillatorNode(ctx, { type, frequency }))
    source.connect(out)
    source.start()
    return source.frequency
  }
  const targets = new WeakMap<AudioParam, number>()
  function target(param: AudioParam, value: number, tau = 0.065) {
    if (targets.get(param) === value) return
    targets.set(param, value)
    param.setTargetAtTime(value, ctx.currentTime, tau)
  }
  const master = gain(ctx.destination, muted ? 0 : 0.78 * volume)
  const limiter = keep(
    new DynamicsCompressorNode(ctx, {
      threshold: -12,
      ratio: 4,
      attack: 0.005,
      release: 0.15,
    }),
  )
  limiter.connect(master)
  const mix = gain(limiter, 1)
  const room = keep(new ConvolverNode(ctx, { buffer: impulse(ctx) }))
  mix.connect(room)
  room.connect(gain(limiter, 0.11))
  const white = noise(ctx, false),
    pink = noise(ctx, true)
  function bed(out: AudioNode, buffer: AudioBuffer, hz: number, q = 0.8) {
    const volume = gain(out)
    const band = filter(volume, 'bandpass', hz, q)
    const source = keep(new AudioBufferSourceNode(ctx, { buffer, loop: true }))
    source.connect(band)
    source.start(0, Math.random() * buffer.duration)
    return { level: volume.gain, hz: band.frequency }
  }

  const motor = gain(mix)
  const rotor = gain(motor)
  const resonance = filter(rotor, 'bandpass', 150, 1.45)
  const fundamental = oscillator(resonance, 'triangle', 130)
  const harmonic = oscillator(
    filter(gain(resonance, 0.31), 'lowpass', 680),
    'sawtooth',
    132,
  )
  const intake = filter(motor, 'lowpass', 1600)
  const air = bed(intake, pink, 500),
    roll = bed(motor, pink, 160),
    brush = bed(motor, white, 1500)
  const mop = gain(mix)
  const scrub = bed(mop, pink, 850, 1.35)
  const weather = gain(mix)
  const glass = filter(weather, 'lowpass', 3000)
  const patter = bed(glass, white, 4300),
    rainBody = bed(glass, pink, 1200)
  const hold = bed(mix, pink, 390, 3.2)
  const canister = bed(mix, pink, 480)
  const turbine = gain(mix)
  const rpm = oscillator(turbine, 'triangle', 110)
  const pump = bed(mix, pink, 360, 2),
    rinse = bed(mix, white, 1700),
    dryer = bed(mix, pink, 2400)
  let phase = 0,
    stationTime = 0

  // Short voices share the noise buffers. Release every voice on completion,
  // including delayed second notes that might otherwise survive a mute.
  const voices = new Map<AudioScheduledSourceNode, () => void>()
  function shot(
    type: 'sine' | 'triangle' | 'noise',
    start: number,
    end: number,
    level: number,
    duration: number,
    delay = 0,
    attack = 0.004,
  ) {
    const t = ctx.currentTime + delay
    const envelope = new GainNode(ctx, { gain: 0 })
    const band =
      type === 'noise'
        ? new BiquadFilterNode(ctx, {
            type: 'bandpass',
            frequency: start,
            Q: 1.5,
          })
        : null
    const source =
      type === 'noise'
        ? new AudioBufferSourceNode(ctx, { buffer: white, loop: true })
        : new OscillatorNode(ctx, { type, frequency: start })
    const pitch = 'frequency' in source ? source.frequency : band!.frequency
    pitch.setValueAtTime(start, t)
    pitch.exponentialRampToValueAtTime(end, t + duration * 0.85)
    envelope.gain.setValueAtTime(0, t)
    envelope.gain.linearRampToValueAtTime(level, t + attack)
    envelope.gain.exponentialRampToValueAtTime(0.00001, t + duration)
    source.connect(band ?? envelope)
    band?.connect(envelope)
    envelope.connect(mix)
    const release = () => {
      source.onended = null
      voices.delete(source)
      source.disconnect()
      band?.disconnect()
      envelope.disconnect()
    }
    voices.set(source, release)
    source.onended = release
    source.start(t)
    source.stop(t + duration)
  }
  function tick(hz: number, delay = 0) {
    shot('noise', hz, hz * 0.6, 0.34, 0.064, delay)
    shot('sine', hz * 0.35, hz * 0.19, 0.032, 0.046, delay)
  }
  function drop(hz: number, delay = 0, level = 0.025) {
    shot('sine', hz, hz * 1.48, level, 0.125, delay)
  }
  function armCue(
    state: AudioState['armState'],
    previous: AudioState['armState'],
  ) {
    switch (state) {
      case 'opening':
        tick(2100)
        shot('triangle', 190, 520, 0.038, 0.42, 0.03, 0.13)
        break
      case 'reaching':
        shot('triangle', 335, 710, 0.027, 0.55, 0, 0.21)
        shot('noise', 820, 1800, 0.12, 0.51, 0, 0.14)
        break
      case 'grabbing':
        shot('sine', 145, 52, 0.085, 0.12)
        shot('triangle', 650, 890, 0.025, 0.095, 0.05)
        break
      case 'placing':
        tick(980)
        shot('sine', 128, 48, 0.081, 0.18, 0.18)
        break
      case 'retracting':
        shot('triangle', 620, 165, 0.035, 0.53, 0, 0.17)
        break
      case 'stowed':
        if (previous === 'retracting') tick(790)
    }
  }
  function stationCue(state: Station['state']) {
    switch (state) {
      case 'Dönüyor':
        shot('triangle', 392, 392, 0.05, 0.33)
        shot('sine', 523, 523, 0.056, 0.36, 0.115)
        break
      case 'Yıkanıyor':
        drop(830, 0.09)
        drop(1130, 0.56)
        drop(710, 1.14)
        break
      case 'Şarj':
        tick(1650)
        shot('sine', 523, 523, 0.062, 0.46, 0.05)
        shot('triangle', 784, 784, 0.043, 0.49, 0.2)
        break
      case 'Boşta':
        tick(1300)
        tick(840, 0.077)
    }
  }
  function continuous(dt: number, s: AudioState, changed: boolean) {
    const speed = Math.min(1, Math.abs(s.speed) / 1.15)
    const motion = Math.min(1, speed + 0.085 * Math.abs(s.turn))
    let rug = false
    for (const r of rugFootprints) {
      if (s.x >= r.minX && s.x <= r.maxX && s.z >= r.minZ && s.z <= r.maxZ) {
        rug = true
        break
      }
    }
    const tile = tileRooms.includes(s.room)
    const hz = (rug ? 115 : 131) + 94 * motion
    target(motor.gain, s.docked ? 0 : 1)
    target(fundamental, hz)
    target(harmonic, hz * 1.013)
    target(resonance.frequency, hz * 1.22)
    target(rotor.gain, 0.045 + motion * (rug ? 0.165 : 0.13))
    target(air.hz, 310 + motion * (rug ? 220 : 490))
    target(intake.frequency, (rug ? 900 : 1800) + motion * 900)
    target(air.level, 0.03 + 0.11 * motion)
    target(roll.hz, rug ? 128 : tile ? 340 : 195)
    target(roll.level, motion * (rug ? 0.16 : 0.09))
    target(brush.hz, rug ? 950 : tile ? 3250 : 1850)
    target(brush.level, motion * (rug ? 0.018 : tile ? 0.045 : 0.03))
    phase = (phase + dt * (2.4 + speed * 3.1) * Math.PI * 2) % (Math.PI * 2)
    const wave = Math.sin(phase)
    target(mop.gain, s.wet && !s.docked ? 0.24 + 0.38 * speed : 0)
    target(scrub.level, 0.28 + 0.12 * wave, 0.019)
    target(scrub.hz, 920 + speed * 450 + wave * 290, 0.02)
    target(hold.level, s.armState === 'carrying' ? 0.085 : 0)
    const near = windowRooms.includes(s.room)
    const distance = near ? 1 : hallRooms.includes(s.room) ? 0.49 : 0.26
    target(weather.gain, s.rain * distance, 0.22)
    target(glass.frequency, near ? 6500 : 950 + distance * 2200, 0.2)
    target(patter.level, 0.08)
    target(rainBody.level, 0.22)

    stationTime = changed ? 0 : stationTime + dt
    const empty = s.stationState === 'Boşaltılıyor'
    const wash = s.stationState === 'Yıkanıyor'
    const sweep = Math.sin(Math.PI * Math.min(1, stationTime / 2.2))
    target(canister.level, empty ? 0.38 + 0.34 * sweep : 0)
    target(canister.hz, 280 + 570 * sweep)
    target(rpm, 93 + 115 * sweep)
    target(turbine.gain, empty ? 0.072 : 0)
    target(pump.level, wash ? 0.24 : 0)
    target(
      rinse.level,
      wash ? 0.09 + 0.08 * Math.sin(stationTime * 19) : 0,
      0.025,
    )
    target(dryer.level, s.stationState === 'Kurutuluyor' ? 0.18 : 0)
  }
  return {
    continuous,
    armCue,
    stationCue,
    shot,
    tick,
    drop,
    setVolume(value: number) {
      volume = clampVolume(value)
      if (!muted) target(master.gain, 0.78 * volume, 0.018)
    },
    mute(next: boolean) {
      muted = next
      target(master.gain, muted ? 0 : 0.78 * volume, 0.018)
      if (muted)
        for (const voice of voices.keys()) voice.stop(ctx.currentTime + 0.055)
    },
    dispose() {
      for (const [voice, release] of voices) {
        voice.stop()
        release()
      }
      for (const node of nodes) node.disconnect()
      nodes.clear()
    },
  }
}

export function createAudio(layout: HouseLayout) {
  const { doorways, tileRooms, windowRooms } = layout
  let volume = 1
  let ctx: AudioContext | undefined,
    mixer: ReturnType<typeof createMixer> | undefined
  let muted = false,
    disposed = false,
    lowArmed = true
  let prevArmState: AudioState['armState'] = 'stowed'
  let prevStationState: Station['state'] = 'Boşta'
  let prevX = NaN,
    prevZ = NaN,
    prevBattery = 100,
    prevDoorway = -1
  let bumperWait = 0,
    doorWait = 0
  function unlock() {
    if (disposed) return
    try {
      if (!ctx) {
        const Context =
          window.AudioContext ??
          (window as Window & { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext
        if (!Context) return
        ctx = new Context()
        mixer = createMixer(ctx, volume, muted, layout)
      }
      if (ctx.state !== 'running') void ctx.resume().catch(() => {})
    } catch {
      if (!mixer) {
        void ctx?.close().catch(() => {})
        ctx = undefined
      }
    }
  }
  function update(dt: number, s: AudioState) {
    const { x, z, speed, armState, stationState, battery } = s
    let doorway = -1
    for (let i = 0; i < doorways.length; i++) {
      const d = doorways[i]
      const crossingStrip =
        d.w >= d.d
          ? Math.abs(z - d.z) < Math.max(0.06, d.d / 2) &&
            x >= d.minX &&
            x <= d.maxX
          : Math.abs(x - d.x) < Math.max(0.06, d.w / 2) &&
            z >= d.minZ &&
            z <= d.maxZ
      if (crossingStrip) {
        doorway = i
        break
      }
    }
    bumperWait -= dt
    doorWait -= dt
    const bump =
      stationState === 'Boşta' &&
      armState === 'stowed' &&
      Math.abs(speed) > 0.25 &&
      dt > 0 &&
      Math.hypot(x - prevX, z - prevZ) < Math.abs(speed * dt) * 0.42 &&
      bumperWait <= 0
    const crossing = doorway !== -1 && doorway !== prevDoorway && doorWait <= 0
    const full = s.docked && prevBattery < 100 && battery >= 100
    const low = lowArmed && prevBattery >= 20 && battery < 20
    const previousArm = prevArmState
    const changed = prevStationState !== stationState
    // Consume edges even before unlock, while suspended, or while muted.
    if (bump) bumperWait = 0.31
    if (crossing) doorWait = 0.36
    if (low) lowArmed = false
    if (battery > 25) lowArmed = true
    prevX = x
    prevZ = z
    prevDoorway = doorway
    prevBattery = battery
    prevArmState = armState
    prevStationState = stationState
    if (!mixer || ctx?.state !== 'running') return
    mixer.continuous(dt, s, changed)
    if (muted) return
    if (previousArm !== armState) mixer.armCue(armState, previousArm)
    if (changed) mixer.stationCue(stationState)
    if (full) mixer.shot('sine', 1175, 1175, 0.037, 0.53)
    if (low) {
      mixer.shot('triangle', 392, 360, 0.047, 0.27)
      mixer.shot('sine', 294, 262, 0.05, 0.34, 0.14)
    }
    if (bump) mixer.shot('sine', 128, 44, 0.115 * Math.abs(speed), 0.17)
    if (crossing) {
      const room = doorways[doorway].room.name
      const hz = tileRooms.includes(room) ? 2600 : 1420
      mixer.tick(hz)
      mixer.tick(hz * 0.91, 0.071)
    }
    if (s.rain > 0.15 && Math.random() < dt * s.rain * 0.85) {
      const near = windowRooms.includes(s.room)
      mixer.drop(
        (near ? 1050 : 560) + Math.random() * 420,
        0,
        s.rain * (near ? 0.016 : 0.005),
      )
    }
  }
  return {
    get muted() {
      return muted
    },
    unlock,
    update,
    setVolume(value: number) {
      volume = clampVolume(value)
      mixer?.setVolume(volume)
    },
    previewVolume() {
      if (!muted && ctx?.state === 'running') mixer?.tick(1250)
    },
    toggleMute() {
      muted = !muted
      mixer?.mute(muted)
      return muted
    },
    playToggle(kind: 'camera' | 'mop', active = false) {
      if (muted || ctx?.state !== 'running' || !mixer) return
      if (kind === 'camera') {
        mixer.tick(1600)
        mixer.shot(
          'noise',
          active ? 630 : 2100,
          active ? 2100 : 630,
          0.16,
          0.17,
          0,
          0.043,
        )
      } else {
        mixer.tick(active ? 2450 : 1700)
        mixer.drop(active ? 1060 : 670, 0.04)
      }
    },
    dispose() {
      disposed = true
      mixer?.dispose()
      mixer = undefined
      void ctx?.close().catch(() => {})
      ctx = undefined
    },
  }
}
