/**
 * Small game sounds made on the fly with WebAudio: no audio files to load. The audio context is only created
 * after the player taps something (browsers require that), and every call is a no-op where WebAudio is missing.
 */
let ctx: AudioContext | null = null

function ac(): AudioContext | null {
  try {
    if (!ctx) {
      const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!C) return null
      ctx = new C()
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    return ctx
  } catch {
    return null
  }
}

function tone(freq: number, at: number, dur: number, type: OscillatorType = 'sine', vol = 0.12, slideTo?: number) {
  const a = ac()
  if (!a) return
  const t = a.currentTime + at
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(a.destination)
  o.start(t)
  o.stop(t + dur + 0.02)
}

export const sfx = {
  /** Wakes the audio context inside a tap, so later sounds (the timer ticks) are allowed to play. */
  unlock: () => void ac(),
  tap: () => tone(520, 0, 0.06, 'triangle', 0.06),
  right: () => {
    tone(660, 0, 0.12, 'triangle', 0.12)
    tone(990, 0.09, 0.22, 'triangle', 0.12)
  },
  wrong: () => tone(220, 0, 0.28, 'sawtooth', 0.05, 150),
  tick: () => tone(1250, 0, 0.035, 'square', 0.025),
  timeUp: () => {
    tone(440, 0, 0.14, 'triangle', 0.08)
    tone(330, 0.13, 0.26, 'triangle', 0.08)
  },
  fanfare: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, i === 3 ? 0.4 : 0.14, 'triangle', 0.1)),
}

/** A short buzz where the phone supports it. */
export function buzz(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* not supported */
  }
}
