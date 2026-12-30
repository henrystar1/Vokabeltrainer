/** Geräusche ohne Tondateien: kurz gerechnete Klänge (Schuss, Schlag, Bohrer, Glas, Alarm). Der Schalter liegt im Spielmenü. */
type Snd = 'meissel' | 'boeller' | 'bumm' | 'knister' | 'pfeif' | 'zisch' | 'erbse' | 'schuss' | 'feuerzeug' | 'lunte' | 'glocke' | 'jubel' | 'schiffshorn' | 'donner' | 'foto' | 'bau' | 'bruch' | 'boom' | 'feuer' | 'bigboom' | 'crash' | 'msg' | 'ring' | 'pistol' | 'revolver' | 'smg' | 'shotgun' | 'rifle' | 'scout' | 'sniper' | 'heavy' | 'rocket' | 'empty' | 'reload' | 'magout' | 'magin' | 'rack' | 'shell' | 'twirl' | 'splash' | 'punch' | 'swing' | 'glass' | 'pick' | 'drill' | 'jam' | 'open' | 'alarm' | 'siren'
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
/** Ausgang des gerade gespielten Klangs: dumpfer mit der Entfernung, dazu Nachhall von den Häusern; ein Begrenzer hält alles unter der Verzerrung */
let bus: AudioNode | null = null, master: DynamicsCompressorNode | null = null, hall: ConvolverNode | null = null
function mix(c: AudioContext): DynamicsCompressorNode {
  if (master) return master
  master = c.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 7; master.attack.value = 0.002; master.release.value = 0.16; master.connect(c.destination)
  const n = Math.floor(c.sampleRate * 1.5), b = c.createBuffer(2, n, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let low = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate, k = 0.5 * Math.exp(-t * 8) + 0.05; low += ((Math.random() * 2 - 1) - low) * k; d[i] = low * Math.exp(-t * 4.2) * (t < 0.018 ? 0 : 1) } for (const [t, a] of [[0.07 + ch * 0.013, 0.5], [0.16 - ch * 0.017, 0.34], [0.29 + ch * 0.021, 0.2]] as const) { const o = Math.floor(t * c.sampleRate); for (let i = 0; i < 260; i++) d[o + i] += (Math.random() * 2 - 1) * a * (1 - i / 260) } }
  hall = c.createConvolver(); hall.buffer = b; hall.connect(master); return master
}
/** Tonspur der Geräusche für Clips (null, solange noch nichts zu hören war) */
/** Spielton stückweise an einen Hintergrund-Rechner geben (Clip-Aufnahme): mono, je 2048 Werte */
export async function sfxPort(): Promise<{ port: MessagePort; rate: number; weg: () => void } | null> {
  const c = ready(); if (!c || !c.audioWorklet) return null
  const src = `registerProcessor('clip-ton', class extends AudioWorkletProcessor { constructor() { super(); this.b = new Float32Array(2048); this.n = 0; this.port.onmessage = (e) => { this.p = e.data } } process(i) { const k = i[0]; for (let j = 0; j < 128; j++) { let v = 0; for (const q of k) v += q[j]; this.b[this.n++] = k.length ? v / k.length : 0 } if (this.n >= 2048) { if (this.p) this.p.postMessage(this.b, [this.b.buffer]); this.b = new Float32Array(2048); this.n = 0 } return true } })`, url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))
  try { await c.audioWorklet.addModule(url); const n = new AudioWorkletNode(c, 'clip-ton', { numberOfInputs: 1, numberOfOutputs: 1 }), k = new MessageChannel(), still = c.createGain(); still.gain.value = 0; n.port.postMessage(k.port1, [k.port1]); mix(c).connect(n); n.connect(still); still.connect(c.destination); return { port: k.port2, rate: c.sampleRate, weg: () => { try { mix(c).disconnect(n); n.disconnect() } catch { /* egal */ } } } } catch { return null } finally { URL.revokeObjectURL(url) }
}
export function sfxSpur(): MediaStreamTrack | null { const c = ready(); if (!c || typeof c.createMediaStreamDestination !== 'function') return null; const d = c.createMediaStreamDestination(); mix(c).connect(d); return d.stream.getAudioTracks()[0] ?? null }
/** Anteil Nachhall je Geräusch */
const ECHO: Partial<Record<Snd, number>> = { boeller: 0.75, bumm: 0.95, knister: 0.4, schuss: 0.4, glocke: 0.6, jubel: 0.5, pistol: 0.35, revolver: 0.5, smg: 0.25, shotgun: 0.55, rifle: 0.4, scout: 0.65, sniper: 0.8, heavy: 0.95, rocket: 0.5, boom: 0.7, bigboom: 0.9, crash: 0.3, glass: 0.15 }
/** Rauschstoß durch einen Filter */
function burst(c: AudioContext, vol: number, len: number, f0: number, f1: number, type: BiquadFilterType = 'lowpass', at = 0): void {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at
  s.buffer = noise; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0006, t + len)
  s.connect(f).connect(g).connect(bus ?? c.destination); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02)
}
function tone(c: AudioContext, vol: number, len: number, f0: number, f1: number, type: OscillatorType = 'sine', at = 0): void {
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0006, t + len); o.connect(g).connect(bus ?? c.destination); o.start(t); o.stop(t + len + 0.02)
}
/** Geräusch abspielen; `dist` = Entfernung in Metern (leiser) */
export function sfx(k: Snd, dist = 0): void {
  const c = ready(); if (!c) return
  const v = Math.min(1, 14 / (14 + dist)) * 0.5; if (v < 0.03) return
  { const m = mix(c), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(700, 19000 / (1 + dist / 22)); f.connect(m); const e = ECHO[k]; if (e && hall) { const g = c.createGain(); g.gain.value = e * Math.min(1.6, 0.7 + dist / 60); f.connect(g).connect(hall); setTimeout(() => { f.disconnect(); g.disconnect() }, 4500) } else setTimeout(() => f.disconnect(), 3500); bus = f }
  if (k === 'boeller') { burst(c, v * 1.2, 0.016, 12000, 5000, 'highpass'); burst(c, v * 1.2, 0.26, 5200, 150); tone(c, v * 1.1, 0.2, 150, 34); burst(c, v * 0.25, 0.5, 1200, 240, 'bandpass', 0.07) }
  else if (k === 'bumm') { tone(c, v * 1.25, 0.5, 84, 26); burst(c, v * 1.1, 0.75, 1500, 60); burst(c, v * 0.3, 0.05, 6000, 2500, 'highpass') }
  else if (k === 'knister') for (let i = 0; i < 34; i++) burst(c, v * (0.15 + Math.random() * 0.35), 0.014, 9500, 4500, 'highpass', Math.random() * 1.15)
  else if (k === 'pfeif') { tone(c, v * 0.22, 1.15, 1500, 3900, 'sine'); tone(c, v * 0.1, 1.15, 3020, 7700, 'triangle'); burst(c, v * 0.55, 1.2, 2600, 5200, 'bandpass'); burst(c, v * 0.4, 0.22, 900, 300) }
  else if (k === 'zisch') { burst(c, v * 0.3, 0.7, 5200, 7000, 'bandpass'); burst(c, v * 0.12, 0.6, 8500, 6000, 'highpass') }
  else if (k === 'erbse') { burst(c, v * 0.95, 0.011, 12000, 7000, 'highpass'); burst(c, v * 0.45, 0.05, 5200, 900) }
  else if (k === 'schuss') { tone(c, v * 0.9, 0.12, 190, 60); burst(c, v * 0.6, 0.16, 2200, 260); burst(c, v * 0.2, 0.4, 3800, 5600, 'bandpass', 0.05) }
  else if (k === 'feuerzeug') { for (const t of [0, 0.02, 0.041, 0.06]) burst(c, v * 0.32, 0.013, 7000, 3500, 'bandpass', t); tone(c, v * 0.16, 0.03, 2300, 1300, 'square', 0.075); burst(c, v * 0.14, 0.3, 1100, 500, 'bandpass', 0.09) }
  else if (k === 'lunte') { burst(c, v * 0.2, 0.46, 7000, 6000, 'bandpass'); for (let i = 0; i < 7; i++) burst(c, v * 0.13, 0.01, 9000, 5000, 'highpass', Math.random() * 0.4) }
  else if (k === 'glocke') for (const [f, a, l] of [[146, 0.5, 3.4], [293, 0.42, 2.8], [349, 0.3, 2.2], [440, 0.26, 1.9], [587, 0.22, 1.4], [881, 0.12, 0.9]] as const) tone(c, v * a, l, f, f * 0.998)
  else if (k === 'jubel') for (let i = 0; i < 9; i++) { const f = 380 + Math.random() * 520, t = Math.random() * 0.5; tone(c, v * 0.07, 0.9 + Math.random() * 0.7, f, f * (1.15 + Math.random() * 0.4), 'sawtooth', t); burst(c, v * 0.16, 1.3, 900 + i * 130, 1500 + i * 60, 'bandpass', t) }
  else if (k === 'pistol') { burst(c, v * 0.9, 0.018, 12000, 5000, 'highpass'); burst(c, v * 0.75, 0.11, 6400, 420); tone(c, v * 0.6, 0.09, 210, 58); burst(c, v * 0.12, 0.03, 3200, 2100, 'bandpass', 0.06) }
  else if (k === 'revolver') { burst(c, v * 1.1, 0.022, 11000, 4200, 'highpass'); burst(c, v, 0.24, 5200, 220); tone(c, v * 0.95, 0.17, 160, 40) }
  else if (k === 'smg') { burst(c, v * 0.5, 0.012, 11000, 6000, 'highpass'); burst(c, v * 0.48, 0.07, 6800, 700); tone(c, v * 0.36, 0.055, 240, 80); burst(c, v * 0.1, 0.02, 2700, 2000, 'bandpass', 0.035) }
  else if (k === 'shotgun') { burst(c, v, 0.02, 9000, 3000, 'highpass'); burst(c, v * 1.2, 0.36, 3400, 120); tone(c, v, 0.22, 110, 32); burst(c, v * 0.25, 0.06, 2600, 1500, 'bandpass', 0.42); burst(c, v * 0.25, 0.06, 1900, 1100, 'bandpass', 0.54) }
  else if (k === 'rifle') { burst(c, v * 0.85, 0.016, 12000, 5200, 'highpass'); burst(c, v * 0.72, 0.13, 6200, 340); tone(c, v * 0.6, 0.09, 180, 48); burst(c, v * 0.1, 0.022, 3400, 2300, 'bandpass', 0.05) }
  else if (k === 'sniper') { burst(c, v * 1.4, 0.024, 12000, 4000, 'highpass'); burst(c, v * 1.15, 0.5, 5400, 100); tone(c, v * 1.05, 0.26, 150, 32); burst(c, v * 0.2, 0.05, 1700, 2700, 'bandpass', 0.5); burst(c, v * 0.28, 0.05, 2900, 1400, 'bandpass', 0.66) }
  else if (k === 'scout') { burst(c, v * 1.1, 0.02, 12000, 4600, 'highpass'); burst(c, v * 0.9, 0.3, 5600, 180); tone(c, v * 0.75, 0.16, 170, 44) }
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
  else if (k === 'schiffshorn') { for (const [f, g] of [[88, 1], [110, 0.7], [176, 0.35], [264, 0.16]] as const) tone(c, v * 1.1 * g, 2.6, f, f * 0.985, 'sawtooth'); burst(c, v * 0.15, 2.4, 500, 220) }
  else if (k === 'donner') { burst(c, v * 1.1, 0.16, 5200, 600); burst(c, v * 1.7, 3.4, 420, 34, 'lowpass', 0.05); burst(c, v * 0.9, 2.2, 240, 40, 'lowpass', 0.9); tone(c, v * 0.8, 2.6, 52, 26, 'sine', 0.1) }
  else if (k === 'foto') { burst(c, v * 0.5, 0.02, 7000, 2500, 'bandpass'); burst(c, v * 0.45, 0.05, 3200, 900, 'bandpass', 0.07) }
  else if (k === 'boom') { burst(c, v * 1.5, 0.12, 7000, 900); burst(c, v * 1.6, 1.1, 1500, 60); tone(c, v * 1.6, 0.6, 92, 24); burst(c, v * 0.5, 1.8, 500, 90, 'lowpass', 0.18); burst(c, v * 0.18, 0.5, 3600, 1600, 'bandpass', 0.35) }
  else if (k === 'bigboom') { burst(c, v * 1.8, 0.16, 8000, 700); burst(c, v * 1.9, 2.2, 1200, 38); tone(c, v * 1.9, 1.1, 74, 18); burst(c, v * 0.9, 3.2, 360, 50, 'lowpass', 0.25); tone(c, v * 0.9, 1.4, 46, 22, 'sine', 0.35) }
  else if (k === 'feuer') { burst(c, v * 0.22, 0.55, 620, 260); for (let i = 0; i < 4; i++) burst(c, v * (0.1 + Math.random() * 0.14), 0.02, 5200, 2400, 'highpass', Math.random() * 0.4) }
  else if (k === 'bau') { burst(c, v * 0.7, 0.07, 1500, 500); tone(c, v * 0.5, 0.09, 210, 120, 'triangle'); burst(c, v * 0.4, 0.05, 2600, 1200, 'bandpass', 0.09); tone(c, v * 0.35, 0.08, 270, 150, 'triangle', 0.09) }
  else if (k === 'bruch') { burst(c, v * 0.8, 0.3, 1700, 250); for (let i = 0; i < 4; i++) { burst(c, v * 0.45, 0.07, 1900 - i * 300, 600, 'bandpass', 0.05 + i * 0.07); tone(c, v * 0.3, 0.07, 240 - i * 25, 110, 'triangle', 0.05 + i * 0.07) } }
  else if (k === 'crash') { burst(c, v * 0.5, 0.5, 900, 2400, 'bandpass', 0.05); burst(c, v * 0.35, 0.7, 6000, 7500, 'highpass', 0.09); burst(c, v * 0.9, 0.2, 2600, 300); burst(c, v * 0.5, 0.35, 4200, 1500, 'bandpass', 0.02); tone(c, v * 0.7, 0.16, 130, 45); for (let i = 0; i < 3; i++) tone(c, v * 0.1, 0.12, 900 + Math.random() * 1500, 500, 'triangle', 0.04 + Math.random() * 0.18) }
  else if (k === 'msg') { tone(c, v * 0.22, 0.12, 1180, 1180); tone(c, v * 0.2, 0.22, 1570, 1570, 'sine', 0.09) }
  else if (k === 'ring') { for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) tone(c, v * 0.18, 0.11, [784, 988, 1175, 988][j], [784, 988, 1175, 988][j], 'sine', i * 0.75 + j * 0.12) }
  else if (k === 'swing') { burst(c, v * 0.2, 0.09, 500, 1900, 'bandpass'); burst(c, v * 0.16, 0.11, 1900, 600, 'bandpass', 0.08) }
  else if (k === 'punch') { burst(c, v * 0.35, 0.02, 3800, 1200); burst(c, v * 0.55, 0.09, 1000, 150); tone(c, v * 0.85, 0.11, 125, 44) }
  else if (k === 'glass') { burst(c, v * 0.5, 0.03, 9000, 4000, 'highpass'); for (let i = 0; i < 7; i++) tone(c, v * 0.06, 0.12, 3800 + Math.random() * 3600, 3200, 'sine', 0.25 + Math.random() * 0.45); burst(c, v * 0.6, 0.35, 5000, 7800, 'highpass'); for (let i = 0; i < 6; i++) tone(c, v * 0.14, 0.2, 2200 + Math.random() * 3600, 1800, 'triangle', Math.random() * 0.2) }
  else if (k === 'meissel') { tone(c, v * 0.3, 0.05, 2600 + Math.random() * 500, 2100, 'triangle'); burst(c, v * 0.4, 0.03, 5200, 2200, 'bandpass'); burst(c, v * 0.2, 0.09, 900, 300, 'bandpass', 0.02) }
  else if (k === 'pick') { tone(c, v * 0.25, 0.09, 900, 1300, 'triangle'); tone(c, v * 0.25, 0.14, 1350, 1800, 'triangle', 0.07) }
  else if (k === 'drill') { tone(c, v * 0.16, 0.26, 165 + Math.random() * 20, 150, 'sawtooth'); burst(c, v * 0.18, 0.26, 2600, 2100, 'bandpass') }
  else if (k === 'jam') { tone(c, v * 0.3, 0.3, 160, 45, 'square'); burst(c, v * 0.3, 0.12, 1500, 300) }
  else if (k === 'open') { tone(c, v * 0.5, 0.7, 70, 46, 'sawtooth'); burst(c, v * 0.35, 0.5, 700, 160) }
  else if (k === 'alarm') { for (let i = 0; i < 2; i++) { tone(c, v * 0.16, 0.24, 980, 980, 'square', i * 0.5); tone(c, v * 0.16, 0.24, 740, 740, 'square', i * 0.5 + 0.25) } }
  else tone(c, v * 0.12, 0.6, 620, 940, 'triangle')
}
/** kleine eigene Melodie auf dem Klavier: `n` = welche der drei; liefert die Dauer in Sekunden */
export function klavier(n: number): number {
  const L: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
    [[0, 0], [4, 0.25], [7, 0.5], [12, 0.75], [11, 1.25], [7, 1.5], [9, 1.75], [5, 2.25], [9, 2.5], [14, 2.75], [12, 3.25], [7, 3.75], [4, 4], [0, 4.5]],
    [[7, 0], [7, 0.2], [10, 0.4], [7, 0.8], [5, 1], [3, 1.2], [0, 1.6], [3, 2], [5, 2.2], [7, 2.4], [12, 2.8], [10, 3.2], [7, 3.6], [0, 4.2]],
    [[12, 0], [7, 0.5], [4, 1], [9, 1.5], [5, 2], [0, 2.5], [2, 3], [4, 3.25], [5, 3.5], [7, 4], [0, 4.6]],
  ]
  const c = ready(), l = L[n % L.length], ende = l[l.length - 1][1] + 1.6; if (!c) return ende
  bus = mix(c); for (const [h, t] of l) { const f = 261.6 * 2 ** (h / 12); tone(c, 0.2, 1.5, f, f, 'triangle', t); tone(c, 0.07, 0.9, f * 2, f * 2, 'sine', t); if (h < 8) tone(c, 0.09, 1.8, f / 2, f / 2, 'sine', t) }
  return ende
}
