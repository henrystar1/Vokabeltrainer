/** Geräusche der Halle, direkt erzeugt (keine Dateien). Folgt dem Ton-Schalter des Auto-Spiels. */
import { sfxOn } from '../cars/race/sfx'
let ac: AudioContext | null = null, noise: AudioBuffer | null = null
export type Snd = 'pop' | 'splat' | 'zap' | 'spark' | 'hit' | 'hurt' | 'out' | 'load' | 'dry' | 'beep' | 'start' | 'win'
export function snd(k: Snd, dist = 0): void {
  if (!sfxOn() || typeof AudioContext === 'undefined') return
  try {
    const a = (ac ??= new AudioContext()), t = a.currentTime; if (a.state === 'suspended') void a.resume()
    if (!noise) { noise = a.createBuffer(1, a.sampleRate * 0.4, a.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
    const vol = Math.max(0, 1 - dist / 40) ** 1.5 * 0.35; if (vol < 0.01) return
    const env = (v: number, len: number, at = 0) => { const g = a.createGain(); g.gain.setValueAtTime(v * vol, t + at); g.gain.exponentialRampToValueAtTime(0.0008, t + at + len); g.connect(a.destination); return g }
    const tone = (f0: number, f1: number, len: number, v: number, type: OscillatorType = 'sine', at = 0) => { const o = a.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t + at); o.frequency.exponentialRampToValueAtTime(f1, t + at + len); o.connect(env(v, len, at)); o.start(t + at); o.stop(t + at + len) }
    const hiss = (f: number, len: number, v: number, q = 1, at = 0) => { const s = a.createBufferSource(); s.buffer = noise; const b = a.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(env(v, len, at)); s.start(t + at); s.stop(t + at + len) }
    if (k === 'pop') { hiss(1400, 0.07, 1.1); tone(320, 90, 0.07, 0.7) } else if (k === 'splat') { hiss(700, 0.12, 0.9, 0.7); tone(180, 70, 0.08, 0.5) }
    else if (k === 'zap') { tone(1900, 240, 0.16, 0.35, 'sawtooth'); tone(2500, 500, 0.1, 0.25, 'square') } else if (k === 'spark') { hiss(5200, 0.06, 0.4, 3) }
    else if (k === 'hit') { tone(1300, 1700, 0.07, 0.6, 'triangle'); tone(1900, 2300, 0.08, 0.5, 'triangle', 0.06) } else if (k === 'hurt') { hiss(420, 0.18, 1.3, 0.8); tone(260, 80, 0.22, 0.8, 'square') }
    else if (k === 'out') { tone(620, 140, 0.5, 0.6, 'sawtooth') } else if (k === 'load') { hiss(2600, 0.05, 0.6, 4); hiss(1800, 0.06, 0.7, 4, 0.3); tone(500, 760, 0.09, 0.3, 'triangle', 0.42) }
    else if (k === 'dry') hiss(3200, 0.03, 0.5, 5); else if (k === 'beep') tone(760, 760, 0.12, 0.5, 'triangle'); else if (k === 'start') tone(1180, 1180, 0.4, 0.6, 'triangle'); else [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.28, 0.5, 'triangle', i * 0.13))
  } catch { /* ohne Ton */ }
}
