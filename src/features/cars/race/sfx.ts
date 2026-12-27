/** Geräusche ohne Tondateien: kurz gerechnete Klänge (Schuss, Schlag, Bohrer, Glas, Alarm). Der Schalter liegt im Spielmenü. */
type Snd = 'boom' | 'bigboom' | 'crash' | 'msg' | 'ring' | 'pistol' | 'revolver' | 'smg' | 'shotgun' | 'rifle' | 'scout' | 'sniper' | 'heavy' | 'rocket' | 'empty' | 'reload' | 'magout' | 'magin' | 'rack' | 'shell' | 'twirl' | 'splash' | 'punch' | 'swing' | 'glass' | 'pick' | 'drill' | 'jam' | 'open' | 'alarm' | 'siren'
let ctx: AudioContext | null = null, noise: AudioBuffer | null = null, on = (() => { try { return localStorage.getItem('vt-race-sfx') !== '0' } catch { return true } })()
export const sfxOn = (): boolean => on
export function setSfx(v: boolean): void { on = v; try { localStorage.setItem('vt-race-sfx', v ? '1' : '0') } catch { /* egal */ } }
function ready(): AudioContext | null {
  if (!on || typeof AudioContext === 'undefined') return null
  try {
    ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined)
    if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
    return ctx
  } catch { return null }
}
/** Rauschstoß durch einen Filter */
function burst(c: AudioContext, vol: number, len: number, f0: number, f1: number, type: BiquadFilterType = 'lowpass', at = 0): void {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at
  s.buffer = noise; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0006, t + len)
  s.connect(f).connect(g).connect(c.destination); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02)
}
function tone(c: AudioContext, vol: number, len: number, f0: number, f1: number, type: OscillatorType = 'sine', at = 0): void {
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0006, t + len); o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + 0.02)
}
/** Geräusch abspielen; `dist` = Entfernung in Metern (leiser) */
export function sfx(k: Snd, dist = 0): void {
  const c = ready(); if (!c) return
  const v = Math.min(1, 14 / (14 + dist)) * 0.5; if (v < 0.03) return
  if (k === 'pistol') { burst(c, v * 0.7, 0.13, 5200, 500); tone(c, v * 0.5, 0.09, 190, 60) }
  else if (k === 'revolver') { burst(c, v, 0.24, 4200, 260); tone(c, v * 0.8, 0.16, 150, 42) }
  else if (k === 'smg') { burst(c, v * 0.45, 0.075, 6200, 900); tone(c, v * 0.3, 0.05, 230, 90) }
  else if (k === 'shotgun') { burst(c, v * 1.1, 0.36, 3000, 140); tone(c, v, 0.22, 110, 32); burst(c, v * 0.25, 0.06, 2600, 1500, 'bandpass', 0.42); burst(c, v * 0.25, 0.06, 1900, 1100, 'bandpass', 0.54) }
  else if (k === 'rifle') { burst(c, v * 0.65, 0.12, 5600, 420); tone(c, v * 0.45, 0.08, 170, 55) }
  else if (k === 'sniper') { burst(c, v * 1.1, 0.5, 4600, 120); tone(c, v * 0.9, 0.24, 140, 34) }
  else if (k === 'scout') { burst(c, v * 0.85, 0.3, 5000, 220); tone(c, v * 0.65, 0.15, 165, 48) }
  else if (k === 'heavy') { burst(c, v * 1.25, 0.75, 3600, 80); tone(c, v * 1.1, 0.38, 105, 26); burst(c, v * 0.3, 0.6, 1400, 300, 'bandpass', 0.12) }
  else if (k === 'rocket') { burst(c, v * 1.1, 0.9, 900, 160); tone(c, v * 0.9, 0.3, 90, 34); burst(c, v * 0.5, 0.7, 3200, 700, 'bandpass', 0.05) }
  else if (k === 'empty') burst(c, v * 0.2, 0.03, 3000, 2000, 'bandpass')
  else if (k === 'reload') { burst(c, v * 0.25, 0.05, 1800, 900, 'bandpass'); burst(c, v * 0.3, 0.06, 2600, 1200, 'bandpass', 0.35) }
  else if (k === 'magout') { burst(c, v * 0.28, 0.04, 2400, 1500, 'bandpass'); burst(c, v * 0.2, 0.12, 1100, 500, 'bandpass', 0.03) }
  else if (k === 'magin') { burst(c, v * 0.2, 0.07, 700, 1500, 'bandpass'); burst(c, v * 0.42, 0.045, 1900, 900, 'bandpass', 0.06); tone(c, v * 0.2, 0.05, 240, 120, 'triangle', 0.06) }
  else if (k === 'rack') { burst(c, v * 0.26, 0.06, 1500, 2600, 'bandpass'); burst(c, v * 0.42, 0.05, 3000, 1300, 'bandpass', 0.11); tone(c, v * 0.18, 0.05, 320, 150, 'triangle', 0.11) }
  else if (k === 'shell') { burst(c, v * 0.3, 0.035, 2100, 1400, 'bandpass'); burst(c, v * 0.2, 0.04, 1300, 800, 'bandpass', 0.05) }
  else if (k === 'twirl') { for (let i = 0; i < 3; i++) burst(c, v * 0.1, 0.09, 700, 1900, 'bandpass', i * 0.09) }
  else if (k === 'splash') { burst(c, v * 0.9, 0.55, 2600, 320); burst(c, v * 0.35, 0.8, 5200, 1400, 'bandpass', 0.06); tone(c, v * 0.35, 0.2, 130, 50) }
  else if (k === 'boom') { burst(c, v * 1.5, 0.12, 7000, 900); burst(c, v * 1.6, 1.1, 1500, 60); tone(c, v * 1.6, 0.6, 92, 24); burst(c, v * 0.5, 1.8, 500, 90, 'lowpass', 0.18); burst(c, v * 0.18, 0.5, 3600, 1600, 'bandpass', 0.35) }
  else if (k === 'bigboom') { burst(c, v * 1.8, 0.16, 8000, 700); burst(c, v * 1.9, 2.2, 1200, 38); tone(c, v * 1.9, 1.1, 74, 18); burst(c, v * 0.9, 3.2, 360, 50, 'lowpass', 0.25); tone(c, v * 0.9, 1.4, 46, 22, 'sine', 0.35) }
  else if (k === 'crash') { burst(c, v * 0.9, 0.2, 2600, 300); burst(c, v * 0.5, 0.35, 4200, 1500, 'bandpass', 0.02); tone(c, v * 0.7, 0.16, 130, 45); for (let i = 0; i < 3; i++) tone(c, v * 0.1, 0.12, 900 + Math.random() * 1500, 500, 'triangle', 0.04 + Math.random() * 0.18) }
  else if (k === 'msg') { tone(c, v * 0.22, 0.12, 1180, 1180); tone(c, v * 0.2, 0.22, 1570, 1570, 'sine', 0.09) }
  else if (k === 'ring') { for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) tone(c, v * 0.18, 0.11, [784, 988, 1175, 988][j], [784, 988, 1175, 988][j], 'sine', i * 0.75 + j * 0.12) }
  else if (k === 'swing') burst(c, v * 0.16, 0.14, 500, 1700, 'bandpass')
  else if (k === 'punch') { burst(c, v * 0.5, 0.08, 1100, 180); tone(c, v * 0.7, 0.1, 120, 48) }
  else if (k === 'glass') { burst(c, v * 0.6, 0.35, 5000, 7800, 'highpass'); for (let i = 0; i < 6; i++) tone(c, v * 0.14, 0.2, 2200 + Math.random() * 3600, 1800, 'triangle', Math.random() * 0.2) }
  else if (k === 'pick') { tone(c, v * 0.25, 0.09, 900, 1300, 'triangle'); tone(c, v * 0.25, 0.14, 1350, 1800, 'triangle', 0.07) }
  else if (k === 'drill') { tone(c, v * 0.16, 0.26, 165 + Math.random() * 20, 150, 'sawtooth'); burst(c, v * 0.18, 0.26, 2600, 2100, 'bandpass') }
  else if (k === 'jam') { tone(c, v * 0.3, 0.3, 160, 45, 'square'); burst(c, v * 0.3, 0.12, 1500, 300) }
  else if (k === 'open') { tone(c, v * 0.5, 0.7, 70, 46, 'sawtooth'); burst(c, v * 0.35, 0.5, 700, 160) }
  else if (k === 'alarm') { for (let i = 0; i < 2; i++) { tone(c, v * 0.16, 0.24, 980, 980, 'square', i * 0.5); tone(c, v * 0.16, 0.24, 740, 740, 'square', i * 0.5 + 0.25) } }
  else tone(c, v * 0.12, 0.6, 620, 940, 'triangle')
}
