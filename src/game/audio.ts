const MUTE_KEY = 'khoj-audio-muted-v1'
const VOLUME_KEY = 'khoj-audio-volume-v1'
const MUSIC_CHOICE_KEY = 'khoj-music-choice-v1'

export type MusicChoice = 'auto' | 'the-farewell' | 'detective' | 'shark-thank' | 'off'

export const MUSIC_CHOICES: { id: MusicChoice; label: string; hint: string }[] = [
  { id: 'auto', label: 'Auto (Dynamic)', hint: 'Scene-based soundtrack' },
  { id: 'the-farewell', label: 'The Farewell', hint: 'Film Score · Investigation' },
  { id: 'detective', label: 'Masking the Masters', hint: 'Detective Orchestral' },
  { id: 'shark-thank', label: 'Shark Thank', hint: 'Orchestral Hybrid' },
  { id: 'off', label: 'Music Off', hint: 'Rain & SFX only' },
]

export type MusicTrack = 'none' | 'crime_scene' | 'questioning' | 'shark_thank' | 'walkthrough'

const TRACK_CONFIG: Record<Exclude<MusicTrack, 'none'>, { src: string; gain: number; restart: boolean }> = {
  crime_scene: { src: '/assets/audio/crime-scene.mp3', gain: 0.5, restart: false }, // Masking the Masters
  questioning: { src: '/assets/audio/the-farewell.mp3', gain: 0.48, restart: false }, // The Farewell
  shark_thank: { src: '/assets/audio/shark-thank.mp3', gain: 0.5, restart: false }, // Shark Thank
  walkthrough: { src: '/assets/audio/moon-walk.mp3', gain: 0.65, restart: true }, // Moon Walk
}

class SoundEngine {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private noiseBuf: AudioBuffer | null = null
  private rainGain: GainNode | null = null
  private rainFilter: BiquadFilterNode | null = null
  private tracks: Partial<Record<Exclude<MusicTrack, 'none'>, HTMLAudioElement>> = {}
  private fadeTimers: Partial<Record<Exclude<MusicTrack, 'none'>, number>> = {}
  private currentTrack: MusicTrack = 'none'
  private musicChoice: MusicChoice = 'auto'
  private muted: boolean
  private volume: number

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1'
      const savedVol = Number(localStorage.getItem(VOLUME_KEY))
      this.volume = Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1 && localStorage.getItem(VOLUME_KEY) !== null ? savedVol : 0.8
      const savedChoice = localStorage.getItem(MUSIC_CHOICE_KEY)
      if (savedChoice === 'auto' || savedChoice === 'the-farewell' || savedChoice === 'detective' || savedChoice === 'shark-thank' || savedChoice === 'off') {
        this.musicChoice = savedChoice
      }
    } catch {
      this.muted = false
      this.volume = 0.8
      this.musicChoice = 'auto'
    }
  }

  getMusicChoice(): MusicChoice {
    return this.musicChoice
  }

  setMusicChoice(choice: MusicChoice) {
    this.musicChoice = choice
    try {
      localStorage.setItem(MUSIC_CHOICE_KEY, choice)
    } catch {
      /* ignore storage failure */
    }
    if (choice === 'off') this.setMusicTrack('none')
    else if (choice === 'the-farewell') this.setMusicTrack('questioning')
    else if (choice === 'detective') this.setMusicTrack('crime_scene')
    else if (choice === 'shark-thank') this.setMusicTrack('shark_thank')
  }

  getVolume() {
    return this.volume
  }

  setVolume(value: number) {
    this.volume = Math.max(0, Math.min(1, value))
    try {
      localStorage.setItem(VOLUME_KEY, String(this.volume))
    } catch {
      /* ignore storage failure */
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05)
    }
    if (this.currentTrack !== 'none' && !this.muted) {
      const audio = this.tracks[this.currentTrack]
      if (audio) {
        audio.volume = Math.max(0, Math.min(1, this.volume * TRACK_CONFIG[this.currentTrack].gain))
      }
    }
  }

  isMuted() {
    return this.muted
  }

  toggleMute() {
    this.muted = !this.muted
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0')
    } catch {
      /* ignore storage failure */
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.08)
    }
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(this.muted ? 0 : this.targetRainGain, this.ctx.currentTime, 0.15)
    }
    if (this.muted) {
      for (const key of Object.keys(this.tracks) as Exclude<MusicTrack, 'none'>[]) {
        this.clearFade(key)
        const a = this.tracks[key]
        if (a) a.volume = 0
      }
    } else if (this.currentTrack !== 'none') {
      this.fadeInTrack(this.currentTrack, false)
    }
    return this.muted
  }

  private targetRainGain = 0.015

  private ensureTrackAudio(key: Exclude<MusicTrack, 'none'>): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null
    let audio = this.tracks[key]
    if (!audio) {
      audio = new Audio(TRACK_CONFIG[key].src)
      audio.loop = true
      audio.preload = 'auto'
      audio.volume = 0
      this.tracks[key] = audio
    }
    return audio
  }

  private clearFade(key: Exclude<MusicTrack, 'none'>) {
    const id = this.fadeTimers[key]
    if (id !== undefined) {
      window.clearInterval(id)
      delete this.fadeTimers[key]
    }
  }

  private fadeInTrack(key: Exclude<MusicTrack, 'none'>, allowRestart: boolean) {
    this.clearFade(key)
    const audio = this.ensureTrackAudio(key)
    if (!audio) return
    if (this.muted) {
      audio.volume = 0
      return
    }
    const cfg = TRACK_CONFIG[key]
    if (allowRestart && cfg.restart) audio.currentTime = 0
    const startVol = audio.paused ? 0 : audio.volume
    audio.volume = startVol
    void audio.play().catch(() => {})
    const target = Math.max(0, Math.min(1, this.volume * cfg.gain))
    const steps = 16
    let i = 0
    this.fadeTimers[key] = window.setInterval(() => {
      i++
      if (this.currentTrack !== key || this.muted) {
        this.clearFade(key)
        return
      }
      audio.volume = Math.max(0, Math.min(target, startVol + ((target - startVol) * i) / steps))
      if (i >= steps) this.clearFade(key)
    }, 55)
  }

  private fadeOutTrack(key: Exclude<MusicTrack, 'none'>) {
    this.clearFade(key)
    const audio = this.tracks[key]
    if (!audio) return
    const startVol = audio.volume
    if (startVol <= 0.005 || audio.paused) {
      audio.pause()
      audio.volume = 0
      if (TRACK_CONFIG[key].restart) audio.currentTime = 0
      return
    }
    const steps = 14
    let i = 0
    this.fadeTimers[key] = window.setInterval(() => {
      i++
      if (this.currentTrack === key && !this.muted) {
        this.clearFade(key)
        return
      }
      audio.volume = Math.max(0, startVol * (1 - i / steps))
      if (i >= steps) {
        this.clearFade(key)
        audio.pause()
        audio.volume = 0
        if (TRACK_CONFIG[key].restart) audio.currentTime = 0
      }
    }, 55)
  }

  /**
   * Smoothly crossfades between the 3 real Mixkit soundtrack cues (Eugenio Mininni):
   * - `crime_scene`: Masking the Masters (exploring Cricket Academy crime scene)
   * - `questioning`: The Farewell (ongoing investigation & questioning suspects)
   * - `walkthrough`: Moon Walk (guided 3D walkthroughs)
   */
  setMusicTrack(track: MusicTrack) {
    if (this.currentTrack === track) return
    const prev = this.currentTrack
    this.currentTrack = track
    if (prev !== 'none') this.fadeOutTrack(prev)
    if (track !== 'none' && !this.muted) this.fadeInTrack(track, true)
  }

  setWalkthroughMusic(active: boolean) {
    this.setMusicTrack(active ? 'walkthrough' : 'none')
  }
  setCrimeSceneMusic(active: boolean) {
    if (active) this.setMusicTrack('crime_scene')
    else if (this.currentTrack === 'crime_scene') this.setMusicTrack('none')
  }
  setMusicDuck(_ducked: boolean) {}

  private ensure(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return null
      try {
        this.ctx = new AC()
        this.masterGain = this.ctx.createGain()
        this.masterGain.gain.value = this.muted ? 0 : this.volume
        this.masterGain.connect(this.ctx.destination)
      } catch {
        return null
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {})
    }
    if (!this.noiseBuf) {
      const sr = this.ctx.sampleRate
      const buf = this.ctx.createBuffer(1, sr * 2, sr)
      const data = buf.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      this.noiseBuf = buf
    }
    return this.ctx
  }

  unlock() {
    const ctx = this.ensure()
    if (!ctx || this.rainGain || !this.noiseBuf || !this.masterGain) return
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuf
    src.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 950
    filter.Q.value = 0.55
    const gain = ctx.createGain()
    gain.gain.value = 0
    src.connect(filter)
    filter.connect(gain)
    gain.connect(this.masterGain)
    src.start()
    this.rainFilter = filter
    this.rainGain = gain
    gain.gain.setTargetAtTime(this.targetRainGain, ctx.currentTime, 0.6)
    if (this.currentTrack !== 'none' && !this.muted) {
      this.fadeInTrack(this.currentTrack, false)
    }
  }

  setAmbience(scene: 'station' | 'academy') {
    this.targetRainGain = scene === 'academy' ? 0.018 : 0.011
    if (!this.ctx || !this.rainGain || !this.rainFilter) return
    this.rainFilter.frequency.setTargetAtTime(scene === 'academy' ? 1200 : 620, this.ctx.currentTime, 0.35)
    this.rainGain.gain.setTargetAtTime(this.muted ? 0 : this.targetRainGain, this.ctx.currentTime, 0.35)
  }

  playClick() {
    const ctx = this.ensure()
    if (!ctx) return
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(520, t)
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.045)
    gain.gain.setValueAtTime(0.06, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05)
    osc.connect(gain)
    gain.connect(this.masterGain || ctx.destination)
    osc.start(t)
    osc.stop(t + 0.055)
  }

  playPaper() {
    const ctx = this.ensure()
    if (!ctx || !this.noiseBuf) return
    const t = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuf
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(1800, t)
    filter.frequency.exponentialRampToValueAtTime(900, t + 0.14)
    filter.Q.value = 1.2
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.001, t)
    gain.gain.linearRampToValueAtTime(0.09, t + 0.025)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(this.masterGain || ctx.destination)
    src.start(t)
    src.stop(t + 0.17)
  }

  playShutter() {
    const ctx = this.ensure()
    if (!ctx || !this.noiseBuf) return
    const t = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuf
    const filter = ctx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = 1600
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.14, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(this.masterGain || ctx.destination)
    src.start(t)
    src.stop(t + 0.07)
  }

  playClue() {
    const ctx = this.ensure()
    if (!ctx) return
    const t = ctx.currentTime
    // Crisp tactile pickup snap so collecting physical evidence feels immediate over rain/BGM.
    const snap = ctx.createOscillator()
    const snapGain = ctx.createGain()
    snap.type = 'triangle'
    snap.frequency.setValueAtTime(720, t)
    snap.frequency.exponentialRampToValueAtTime(320, t + 0.055)
    snapGain.gain.setValueAtTime(0.001, t)
    snapGain.gain.linearRampToValueAtTime(0.14, t + 0.008)
    snapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.07)
    snap.connect(snapGain)
    snapGain.connect(this.masterGain || ctx.destination)
    snap.start(t)
    snap.stop(t + 0.08)

    const notes = [523.25, 659.25, 783.99]
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      const st = t + 0.03 + i * 0.065
      gain.gain.setValueAtTime(0.001, st)
      gain.gain.linearRampToValueAtTime(0.13, st + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.44)
      osc.connect(gain)
      gain.connect(this.masterGain || ctx.destination)
      osc.start(st)
      osc.stop(st + 0.48)
    })
  }

  playStamp() {
    const ctx = this.ensure()
    if (!ctx) return
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(145, t)
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.14)
    gain.gain.setValueAtTime(0.24, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18)
    osc.connect(gain)
    gain.connect(this.masterGain || ctx.destination)
    osc.start(t)
    osc.stop(t + 0.2)
  }

  playDoor() {
    const ctx = this.ensure()
    if (!ctx) return
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(190, t)
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.22)
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 320
    gain.gain.setValueAtTime(0.05, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24)
    osc.connect(filter)
    filter.connect(gain)
    gain.connect(this.masterGain || ctx.destination)
    osc.start(t)
    osc.stop(t + 0.25)
  }

  playEngine() {
    const ctx = this.ensure()
    if (!ctx) return
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(52, t)
    osc.frequency.linearRampToValueAtTime(94, t + 0.45)
    osc.frequency.linearRampToValueAtTime(66, t + 1.15)
    filter.type = 'lowpass'
    filter.frequency.value = 180
    gain.gain.setValueAtTime(0.001, t)
    gain.gain.linearRampToValueAtTime(0.11, t + 0.15)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.3)
    osc.connect(filter)
    filter.connect(gain)
    gain.connect(this.masterGain || ctx.destination)
    osc.start(t)
    osc.stop(t + 1.35)
  }

  playBell() {
    const ctx = this.ensure()
    if (!ctx) return
    const ring = (delay: number) => {
      const t = ctx.currentTime + delay
      for (const [freq, amp, dur] of [
        [1396.9, 0.22, 0.95],
        [2793.8, 0.09, 0.6],
        [4186.0, 0.04, 0.32],
      ] as const) {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(freq, t)
        gain.gain.setValueAtTime(0.001, t)
        gain.gain.linearRampToValueAtTime(amp, t + 0.008)
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur)
        osc.connect(gain)
        gain.connect(this.masterGain || ctx.destination)
        osc.start(t)
        osc.stop(t + dur + 0.05)
      }
    }
    ring(0)
    ring(0.24)
  }

  playLandlineRing() {
    const ctx = this.ensure()
    if (!ctx) return
    // Classic twin-bell Indian office landline double trill
    const burst = (delay: number) => {
      const t = ctx.currentTime + delay
      for (const freq of [1180, 1480] as const) {
        const osc = ctx.createOscillator()
        const lfo = ctx.createOscillator()
        const lfoGain = ctx.createGain()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(freq, t)
        lfo.type = 'square'
        lfo.frequency.setValueAtTime(22, t)
        lfoGain.gain.setValueAtTime(0.055, t)
        gain.gain.setValueAtTime(0.055, t)
        lfo.connect(lfoGain)
        lfoGain.connect(gain.gain)
        osc.connect(gain)
        gain.connect(this.masterGain || ctx.destination)
        osc.start(t)
        lfo.start(t)
        osc.stop(t + 0.36)
        lfo.stop(t + 0.36)
      }
    }
    burst(0)
    burst(0.55)
  }

  playMobileRing() {
    const ctx = this.ensure()
    if (!ctx) return
    // Clean modern smartphone ring chime
    const notes: [number, number, number][] = [
      [587.33, 0, 0.16],
      [783.99, 0.18, 0.16],
      [987.77, 0.36, 0.24],
      [783.99, 0.72, 0.18],
      [1046.5, 0.92, 0.28],
    ]
    for (const [freq, delay, dur] of notes) {
      const t = ctx.currentTime + delay
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, t)
      gain.gain.setValueAtTime(0.001, t)
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur)
      osc.connect(gain)
      gain.connect(this.masterGain || ctx.destination)
      osc.start(t)
      osc.stop(t + dur + 0.03)
    }
  }

  playPhoneClick() {
    const ctx = this.ensure()
    if (!ctx) return
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'square'
    osc.frequency.setValueAtTime(640, t)
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.045)
    gain.gain.setValueAtTime(0.06, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055)
    osc.connect(gain)
    gain.connect(this.masterGain || ctx.destination)
    osc.start(t)
    osc.stop(t + 0.06)
  }

  playStep(surface: 'indoor' | 'outdoor') {
    const ctx = this.ensure()
    if (!ctx || !this.noiseBuf) return
    const t = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuf
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = surface === 'indoor' ? 380 + Math.random() * 120 : 620 + Math.random() * 160
    filter.Q.value = surface === 'indoor' ? 2.1 : 1.0
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(surface === 'indoor' ? 0.045 : 0.032, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(this.masterGain || ctx.destination)
    src.start(t)
    src.stop(t + 0.08)
  }
}

export const sound = new SoundEngine()
