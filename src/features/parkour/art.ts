import { PH, PW, type Pressed } from './engine'
import { ROWS, TILE, VIEW_H, VIEW_W, tileAt, type Level } from './levels'

/** Grafik des Parkour-Spiels: sechs Welten mit Hintergrund in mehreren Ebenen, gezeichnete Blöcke, Figuren mit Beinen und Schwung, Staub und Funken.
 *  Teures (Himmel, Berge, Blöcke) wird einmal auf kleine Leinwände gemalt und danach nur noch kopiert, damit es am Handy flüssig bleibt. Rein optisch: das Spiel rechnet in engine.ts. */
type C2 = CanvasRenderingContext2D
export interface World { name: string; sky: [string, string, string]; far: string; mid: string; near: string; /** Block: Fläche, hell, dunkel */ block: [string, string, string]; /** Oberkante: Farbe, Glanz */ top: [string, string]; style: 'rock' | 'brick' | 'earth' | 'ice' | 'basalt' | 'tech'; scene: 'berge' | 'stadt' | 'wald' | 'eis' | 'vulkan' | 'weltraum'; /** Schimmer im Abgrund */ pit: string; dust: string }
export const WORLDS: readonly World[] = [
  { name: 'Nachtberge', sky: ['#070b24', '#1b2763', '#5a4a9c'], far: '#2a2f6b', mid: '#1e2355', near: '#141838', block: ['#39406b', '#4d5688', '#232849'], top: ['#2fbf83', '#86f0bd'], style: 'rock', scene: 'berge', pit: '120,110,255', dust: '#c7d2fe' },
  { name: 'Abendstadt', sky: ['#2a1650', '#b4456f', '#ffb066'], far: '#7d3a6d', mid: '#4f2758', near: '#2e173c', block: ['#8a4a48', '#a8605a', '#5a2c33'], top: ['#d9c7b0', '#fff3dc'], style: 'brick', scene: 'stadt', pit: '255,140,90', dust: '#fde4c8' },
  { name: 'Zauberwald', sky: ['#0a2a33', '#1f6a63', '#b9e08a'], far: '#2f7a68', mid: '#1c574f', near: '#0f3a38', block: ['#6b4a34', '#86603f', '#41291d'], top: ['#58b947', '#b7ef7f'], style: 'earth', scene: 'wald', pit: '120,230,160', dust: '#e7f7c4' },
  { name: 'Eiswelt', sky: ['#0c2350', '#3f7fbf', '#d8f1ff'], far: '#8fbbe0', mid: '#5e92c4', near: '#3a6a9e', block: ['#6ba4d2', '#a5d4f2', '#3f73a6'], top: ['#f2fbff', '#ffffff'], style: 'ice', scene: 'eis', pit: '150,215,255', dust: '#ffffff' },
  { name: 'Vulkan', sky: ['#16060d', '#5c1420', '#e2602a'], far: '#4c1620', mid: '#331019', near: '#1f0a11', block: ['#3b2f35', '#55454b', '#211a1f'], top: ['#7a6068', '#c9a9a4'], style: 'basalt', scene: 'vulkan', pit: '255,96,24', dust: '#ffb48a' },
  { name: 'Weltraum', sky: ['#05030f', '#1a0f45', '#4b1d7a'], far: '#33206e', mid: '#23164f', near: '#150d33', block: ['#2f2a63', '#4b43a0', '#1a1740'], top: ['#22d3ee', '#cffafe'], style: 'tech', scene: 'weltraum', pit: '190,90,255', dust: '#a5f3fc' },
]
export const worldOf = (lv: number): World => WORLDS[((Math.floor(lv) % WORLDS.length) + WORLDS.length) % WORLDS.length]
const hash = (n: number): number => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
/** Offene Seiten eines Blocks: 1 oben, 2 rechts, 4 unten, 8 links */
export function openSides(l: Level, x: number, y: number): number {
  const f = (a: number, b: number) => a < 0 || a >= l.cols || b >= ROWS || tileAt(l, a, b) === '#'
  return (f(x, y - 1) ? 0 : 1) | (f(x + 1, y) ? 0 : 2) | (f(x, y + 1) ? 0 : 4) | (f(x - 1, y) ? 0 : 8)
}
/** Haltung aus der Bewegung (px/s): Beinschwung, Strecken beim Sprung, Stauchen bei der Landung */
export interface Motion { x: number; y: number; t: number; vx: number; vy: number; ph: number; squash: number; air: boolean; dead: boolean }
export function stepMotion(m: Motion | undefined, x: number, y: number, t: number, dead = false): Motion & { landed: number; died: boolean } {
  if (!m || t <= m.t || t - m.t > 0.4 || Math.hypot(x - m.x, y - m.y) > 120) return { x, y, t, vx: 0, vy: 0, ph: m?.ph ?? 0, squash: 0, air: false, dead, landed: 0, died: !!m && dead && !m.dead }
  const dt = t - m.t, k = Math.min(1, dt * 22), vx = m.vx + ((x - m.x) / dt - m.vx) * k, raw = (y - m.y) / dt, vy = m.vy + (raw - m.vy) * k, air = Math.abs(raw) > 24, landed = m.air && !air && m.vy > 170 ? Math.min(1, m.vy / 620) : 0
  return { x, y, t, vx, vy, ph: m.ph + Math.abs(x - m.x) * 0.16, squash: landed ? landed * 0.3 : m.squash * Math.exp(-dt * 11), air, dead, landed, died: dead && !m.dead }
}

const LAYER_W = 1408 // Breite einer Hintergrund-Ebene, wiederholt sich nahtlos
interface Bit { x: number; y: number; vx: number; vy: number; g: number; life: number; max: number; size: number; color: string }
export class ParkourArt {
  private layers = new Map<string, HTMLCanvasElement>()
  private atlas = new Map<string, HTMLCanvasElement>()
  private moves = new Map<string, Motion>()
  private bits: Bit[] = []
  private lastCp: number | null = null
  constructor(private readonly dpr: number) {}
  clear(): void { this.bits.length = 0; this.moves.clear(); this.lastCp = null }

  private canvas(w: number, h: number, draw: (c: C2) => void): HTMLCanvasElement {
    const cv = document.createElement('canvas'); cv.width = Math.ceil(w * this.dpr); cv.height = Math.ceil(h * this.dpr)
    const c = cv.getContext('2d'); if (c) { c.scale(this.dpr, this.dpr); draw(c) } return cv
  }
  private layer(w: World, k: 'sky' | 'far' | 'mid' | 'near'): HTMLCanvasElement {
    const id = `${w.name}|${k}`; let cv = this.layers.get(id)
    if (!cv) { if (this.layers.size > 11) this.layers.clear(); cv = this.canvas(k === 'sky' ? VIEW_W : LAYER_W, VIEW_H + (k === 'sky' ? 0 : 60), (c) => (k === 'sky' ? sky(c, w) : scenery(c, w, k))); this.layers.set(id, cv) }
    return cv
  }
  background(c: C2, lv: number, cx: number, cy: number, t: number): void {
    const w = worldOf(lv), up = -cy
    c.drawImage(this.layer(w, 'sky'), 0, 0, VIEW_W, VIEW_H)
    // Sterne funkeln, Polarlicht wabert, der Vulkan glüht
    if (w.scene === 'berge' || w.scene === 'weltraum' || w.scene === 'eis') for (let k = 0; k < 34; k++) { const sx = (((hash(k) * VIEW_W * 2 - cx * 0.05) % VIEW_W) + VIEW_W) % VIEW_W, s = hash(k + 9) > 0.8 ? 2.2 : 1.3; c.globalAlpha = 0.25 + 0.6 * Math.abs(Math.sin(t * (0.6 + hash(k + 3)) + k)); c.fillStyle = '#fff'; c.fillRect(sx, (hash(k + 50) * VIEW_H * 0.55 + up * 0.1) % VIEW_H, s, s) }
    c.globalAlpha = 1
    if (w.scene === 'eis') for (let b = 0; b < 2; b++) { c.beginPath(); for (let x = 0; x <= VIEW_W; x += 32) c.lineTo(x, 62 + b * 26 + Math.sin(x * 0.011 + t * 0.4 + b * 2) * 20); for (let x = VIEW_W; x >= 0; x -= 32) c.lineTo(x, 118 + b * 26 + Math.sin(x * 0.009 + t * 0.3 + b) * 24); c.closePath(); c.fillStyle = b ? 'rgba(120,255,214,0.10)' : 'rgba(150,170,255,0.12)'; c.fill() }
    for (const [k, f, v] of [['far', 0.12, 0.12], ['mid', 0.26, 0.2], ['near', 0.45, 0.3]] as const) {
      const cv = this.layer(w, k), off = (((cx * f) % LAYER_W) + LAYER_W) % LAYER_W, y = up * v; if (y > VIEW_H) continue
      c.drawImage(cv, -off, y, LAYER_W, VIEW_H + 60); if (LAYER_W - off < VIEW_W) c.drawImage(cv, LAYER_W - off, y, LAYER_W, VIEW_H + 60)
    }
    // Schwebendes: Schnee, Funken, Glühwürmchen, Blätter
    const n = 26, sc = w.scene
    for (let k = 0; k < n; k++) {
      const a = hash(k + 200), b = hash(k + 300), s = 0.5 + hash(k + 400), rise = sc === 'vulkan' || sc === 'wald' || sc === 'weltraum', sp = sc === 'eis' ? 34 : sc === 'vulkan' ? 30 : 9
      const y = (((b * VIEW_H + (rise ? -1 : 1) * t * sp * s) % VIEW_H) + VIEW_H) % VIEW_H, x = (((a * VIEW_W + Math.sin(t * 0.7 * s + k) * 22 - cx * 0.6 * s) % VIEW_W) + VIEW_W) % VIEW_W
      c.globalAlpha = sc === 'eis' ? 0.75 : 0.25 + 0.5 * Math.abs(Math.sin(t * 1.3 * s + k)); c.fillStyle = sc === 'vulkan' ? (k % 3 ? '#ff8a3c' : '#ffd08a') : sc === 'wald' ? '#e9ff9a' : sc === 'stadt' ? '#ffd9a8' : w.dust
      c.beginPath(); c.arc(x, y, (sc === 'eis' ? 1.7 : 1.3) * s + 0.4, 0, 7); c.fill()
    }
    c.globalAlpha = 1
  }
  /** Schimmer unten im Abgrund (Weltkoordinaten): macht Löcher auf einen Blick erkennbar */
  pit(c: C2, lv: number, cx: number, t: number): void {
    const y = ROWS * TILE, g = c.createLinearGradient(0, y - 74, 0, y), p = worldOf(lv).pit; g.addColorStop(0, `rgba(${p},0)`); g.addColorStop(1, `rgba(${p},${(0.42 + 0.08 * Math.sin(t * 2)).toFixed(3)})`); c.fillStyle = g; c.fillRect(cx, y - 74, VIEW_W, 74)
  }
  /** Jeder Block hat seine eigene kleine Leinwand: auf einer gemeinsamen liefen die Ränder der Nachbarn ineinander */
  private block(w: World, m: number, v: number): HTMLCanvasElement {
    const id = `${w.name}|${m}|${v}`; let cv = this.atlas.get(id); if (!cv) this.atlas.set(id, (cv = this.canvas(TILE, TILE, (c) => block(c, w, m, v)))); return cv
  }
  tile(c: C2, l: Level, lv: number, ch: string, tx: number, ty: number, t: number, pressed: Pressed, cp: number | null): void {
    const x = tx * TILE, y = ty * TILE, w = worldOf(lv)
    if (ch === '#') {
      const m = openSides(l, tx, ty), v = Math.floor(hash(tx * 13.7 + ty * 71.3) * 4), cv = this.block(w, m, v); c.drawImage(cv, x, y, cv.width / this.dpr, cv.height / this.dpr)
      if (m & 1) tuft(c, w, tx, x, y, t)
    } else if (ch === '^') {
      for (let k = 0; k < 2; k++) { const sx = x + k * 16; c.fillStyle = '#8f1d35'; c.beginPath(); c.moveTo(sx + 1, y + 32); c.lineTo(sx + 8, y + 10); c.lineTo(sx + 15, y + 32); c.fill(); c.fillStyle = '#ff5d78'; c.beginPath(); c.moveTo(sx + 1, y + 32); c.lineTo(sx + 8, y + 10); c.lineTo(sx + 8.6, y + 32); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(sx + 6, y + 16.5); c.lineTo(sx + 8, y + 10); c.lineTo(sx + 9.9, y + 16.5); c.fill() }
      c.fillStyle = 'rgba(20,8,16,0.55)'; c.fillRect(x, y + 29, TILE, 3)
    } else if (ch === 'a' || ch === 'b' || ch === 'c') {
      const on = !!pressed[ch], col = CH[ch], d = on ? 3 : 0
      const g = c.createLinearGradient(0, y - 6, 0, y + 28); g.addColorStop(0, `rgba(${col.rgb},0)`); g.addColorStop(1, `rgba(${col.rgb},${on ? 0.55 : 0.22 + 0.08 * Math.sin(t * 4)})`); c.fillStyle = g; c.fillRect(x + 4, y - 6, TILE - 8, 34)
      c.fillStyle = '#1a2036'; rr(c, x, y + 28, TILE, 4, 2); c.fillStyle = col.c; rr(c, x + 3, y + 25 + d, TILE - 6, 6 - d, 2.5); c.fillStyle = 'rgba(255,255,255,0.65)'; c.fillRect(x + 6, y + 25.6 + d, TILE - 12, 1.4)
    } else if (ch >= 'A' && ch <= 'C') {
      const key = ch.toLowerCase(), col = CH[key], open = !!pressed[key]
      if (open) { c.fillStyle = `rgba(${col.rgb},0.14)`; c.fillRect(x + 13, y, 6, TILE); c.fillStyle = `rgba(${col.rgb},0.5)`; c.fillRect(x + 6, y, 2, TILE); c.fillRect(x + 24, y, 2, TILE) } else {
        const g = c.createLinearGradient(x + 5, 0, x + 27, 0); g.addColorStop(0, `rgba(${col.rgb},0.35)`); g.addColorStop(0.5, col.c); g.addColorStop(1, `rgba(${col.rgb},0.35)`); c.fillStyle = '#141a30'; c.fillRect(x + 4, y, 24, TILE); c.fillStyle = g; c.fillRect(x + 6, y, 20, TILE)
        c.fillStyle = 'rgba(255,255,255,0.55)'; for (let k = 0; k < 2; k++) { const yy = y + (((t * 26 + k * 16) % 32) + 32) % 32; c.fillRect(x + 6, yy, 20, 1.6) } c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(x + 15, y, 2, TILE); c.fillStyle = '#2b3355'; c.fillRect(x + 4, y, 2, TILE); c.fillRect(x + 26, y, 2, TILE)
      }
    } else if (ch >= 'x' && ch <= 'z') {
      const key = String.fromCharCode(ch.charCodeAt(0) - 23), col = CH[key], on = !!pressed[key]
      if (on) { const g = c.createLinearGradient(0, y, 0, y + 20); g.addColorStop(0, col.c); g.addColorStop(1, `rgba(${col.rgb},0)`); c.fillStyle = g; c.fillRect(x, y, TILE, 20); c.fillStyle = '#fff'; c.fillRect(x, y, TILE, 2); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(x + ((t * 40) % 32), y + 3, 6, 3) } else { c.strokeStyle = `rgba(${col.rgb},0.45)`; c.lineWidth = 2; c.setLineDash([5, 6]); c.lineDashOffset = -t * 8; c.beginPath(); c.moveTo(x, y + 2); c.lineTo(x + TILE, y + 2); c.stroke(); c.setLineDash([]) }
    } else if (ch === 'J') {
      const b = Math.sin(t * 6) * 1.5, top = y + 11 + b
      c.fillStyle = '#28324a'; rr(c, x + 2, y + 27, TILE - 4, 5, 2); c.strokeStyle = '#dbe5f2'; c.lineWidth = 2.4; c.beginPath(); for (let k = 0; k <= 12; k++) c.lineTo(x + 16 + (k % 2 ? 7 : -7), y + 27 - ((27 - (top - y) - 5) * k) / 12); c.stroke()
      const g = c.createLinearGradient(0, top, 0, top + 6); g.addColorStop(0, '#ffc27a'); g.addColorStop(1, '#ea580c'); c.fillStyle = g; rr(c, x + 1, top, TILE - 2, 6, 3); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(x + 5, top + 1, TILE - 10, 1.2)
      for (let k = 0; k < 2; k++) { const q = ((t * 1.3 + k * 0.5) % 1); c.globalAlpha = (1 - q) * 0.8; c.strokeStyle = '#ffd7a3'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x + 10, top - 3 - q * 16); c.lineTo(x + 16, top - 8 - q * 16); c.lineTo(x + 22, top - 3 - q * 16); c.stroke() } c.globalAlpha = 1
    } else if (ch === 'k') {
      const on = cp === tx, wv = (k: number) => Math.sin(t * 5 + k) * 1.8
      if (on) { const g = c.createRadialGradient(x + 24, y - 12, 2, x + 24, y - 12, 34); g.addColorStop(0, 'rgba(74,222,128,0.35)'); g.addColorStop(1, 'rgba(74,222,128,0)'); c.fillStyle = g; c.fillRect(x - 12, y - 48, 72, 72) }
      c.fillStyle = '#28324a'; rr(c, x + 8, y + 28, 15, 4, 2); c.fillStyle = '#cbd5e1'; c.fillRect(x + 14, y - 24, 3, 54); c.fillStyle = '#fff'; c.fillRect(x + 14, y - 24, 1, 54); c.fillStyle = on ? '#fde047' : '#94a3b8'; c.beginPath(); c.arc(x + 15.5, y - 25, 3, 0, 7); c.fill()
      c.fillStyle = on ? '#22c55e' : '#64748b'; c.beginPath(); c.moveTo(x + 17, y - 22); c.quadraticCurveTo(x + 26, y - 24 + wv(0), x + 38, y - 19 + wv(1)); c.lineTo(x + 38, y - 5 + wv(1.4)); c.quadraticCurveTo(x + 26, y - 9 + wv(0.4), x + 17, y - 6); c.fill(); c.fillStyle = 'rgba(255,255,255,0.28)'; c.beginPath(); c.moveTo(x + 17, y - 22); c.quadraticCurveTo(x + 26, y - 24 + wv(0), x + 38, y - 19 + wv(1)); c.lineTo(x + 38, y - 15 + wv(1)); c.quadraticCurveTo(x + 26, y - 19 + wv(0.2), x + 17, y - 17); c.fill()
      if (on && this.lastCp !== tx) { this.lastCp = tx; this.burst(x + 24, y - 12, '#86efac', 22, 150) }
    }
  }
  /** Ausgang: sich drehendes Portal mit Rahmen */
  exit(c: C2, e: Level['exit'], t: number): void {
    const x = e.x * TILE, y = e.y * TILE, w = e.w * TILE, h = e.h * TILE, mx = x + w / 2, my = y + h / 2
    const g = c.createRadialGradient(mx, my, 6, mx, my, Math.max(w, h) * 0.95); g.addColorStop(0, 'rgba(255,240,190,0.55)'); g.addColorStop(0.5, 'rgba(251,191,36,0.24)'); g.addColorStop(1, 'rgba(168,85,247,0)'); c.fillStyle = g; c.fillRect(x - 40, y - 40, w + 80, h + 80)
    c.save(); c.beginPath(); c.ellipse(mx, my, w / 2 - 3, h / 2 - 2, 0, 0, 7); c.clip()
    const f = c.createRadialGradient(mx, my, 2, mx, my, Math.max(w, h) / 2); f.addColorStop(0, '#fffbe6'); f.addColorStop(0.3, '#fcd34d'); f.addColorStop(0.7, '#a855f7'); f.addColorStop(1, '#3b0764'); c.fillStyle = f; c.fillRect(x, y, w, h)
    c.translate(mx, my); c.scale(1, h / w); c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 2.4; for (let a = 0; a < 3; a++) { c.beginPath(); for (let k = 0; k < 22; k++) { const r = (k / 22) * w * 0.52, q = a * 2.094 - t * 2.2 + k * 0.24; c.lineTo(Math.cos(q) * r, Math.sin(q) * r) } c.stroke() } c.restore()
    c.strokeStyle = '#fde68a'; c.lineWidth = 3.5; c.beginPath(); c.ellipse(mx, my, w / 2 - 2, h / 2 - 1, 0, 0, 7); c.stroke(); c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(mx, my, w / 2 - 4, h / 2 - 3, 0, 0, 7); c.stroke()
    for (let k = 0; k < 7; k++) { const q = (t * 0.5 + k / 7) % 1, a = k * 2.4 + t; c.globalAlpha = Math.sin(q * Math.PI); c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(mx + Math.cos(a) * (w / 2 + 14) * (1 - q), my + Math.sin(a) * (h / 2 + 14) * (1 - q), 1.8, 0, 7); c.fill() } c.globalAlpha = 1
  }
  /** Bewegung einer Figur merken: liefert die Haltung und streut Staub und Funken */
  pose(id: string, x: number, y: number, t: number, dead: boolean, color: string, dust: string): Motion {
    const m = stepMotion(this.moves.get(id), x, y, t, dead); this.moves.set(id, m)
    if (m.landed > 0) for (let k = 0; k < 4 + m.landed * 8; k++) this.bits.push({ x: x + PW / 2 + (hash(t * 91 + k) - 0.5) * PW, y: y + PH, vx: (hash(t * 37 + k) - 0.5) * 130, vy: -20 - hash(k + t * 7) * 40, g: 90, life: 0, max: 0.35 + hash(k) * 0.25, size: 2.6, color: dust })
    if (m.died) this.burst(x + PW / 2, y + PH / 2, color, 20, 210)
    return m
  }
  burst(x: number, y: number, color: string, n: number, v: number): void { for (let k = 0; k < n; k++) { const a = (k / n) * 6.283 + hash(k + x), s = v * (0.4 + hash(k * 3 + y) * 0.7); this.bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, g: 420, life: 0, max: 0.5 + hash(k + 8) * 0.35, size: 3.2, color }) } }
  bitsDraw(c: C2, dt: number): void {
    if (this.bits.length > 160) this.bits.splice(0, this.bits.length - 160)
    for (let i = this.bits.length - 1; i >= 0; i--) { const b = this.bits[i]; b.life += dt; if (b.life >= b.max) { this.bits.splice(i, 1); continue } b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; const k = 1 - b.life / b.max; c.globalAlpha = k * 0.85; c.fillStyle = b.color; c.beginPath(); c.arc(b.x, b.y, b.size * (0.4 + k * 0.6), 0, 7); c.fill() } c.globalAlpha = 1
  }
  /** Spielfigur: Körper mit Licht und Schatten, Augen, Arme und laufende Beine. `skin` malt ein Muster auf den Körper. */
  figure(c: C2, x: number, y: number, face: 1 | -1, color: string, m: Motion, t: number, o: { self: boolean; dead: boolean; skin?: (x: number, y: number, w: number, h: number) => void }): void {
    const run = Math.min(1, Math.abs(m.vx) / 120), sw = m.air ? 0.7 : Math.sin(m.ph) * run, q = m.squash - (m.air ? Math.min(0.12, Math.abs(m.vy) / 3600) : 0) + (run < 0.1 && !m.air ? Math.sin(t * 3 + x * 0.01) * 0.012 : 0)
    if (!m.air && !o.dead) { c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.ellipse(x + PW / 2, y + PH, PW * 0.55, 2.6, 0, 0, 7); c.fill() }
    c.save(); c.translate(x + PW / 2, y + PH); c.scale(1 + q, 1 - q); c.rotate(Math.max(-0.12, Math.min(0.12, m.vx / 2600)))
    // Beine und hinterer Arm in dunklerem Ton
    const limb = (ax: number, ay: number, bx: number, by: number, w: number, dark: number) => { c.lineCap = 'round'; c.lineWidth = w; c.strokeStyle = color; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.strokeStyle = `rgba(8,10,28,${dark})`; c.stroke() }
    limb(-4, -7, -4 - sw * 5, -2.4 - Math.max(0, -sw) * 3, 5, 0.5); limb(4, -7, 4 + sw * 5, -2.4 - Math.max(0, sw) * 3, 5, 0.34); limb(-face * 8, -15, -face * 11, -11 + sw * 4 - (m.air ? 8 : 0), 4, 0.42)
    if (o.self) { c.shadowColor = color; c.shadowBlur = 12 } c.fillStyle = color; c.beginPath(); c.roundRect(-PW / 2, -PH, PW, PH - 5, 8); c.fill(); c.shadowBlur = 0
    o.skin?.(-PW / 2, -PH, PW, PH - 5)
    const g = c.createLinearGradient(0, -PH, 0, -5); g.addColorStop(0, 'rgba(255,255,255,0.38)'); g.addColorStop(0.35, 'rgba(255,255,255,0.04)'); g.addColorStop(1, 'rgba(5,8,30,0.42)'); c.fillStyle = g; c.beginPath(); c.roundRect(-PW / 2, -PH, PW, PH - 5, 8); c.fill(); c.strokeStyle = 'rgba(5,8,30,0.5)'; c.lineWidth = 1.2; c.stroke()
    // Gesicht: zwei Augen in Blickrichtung, blinzeln ab und zu
    const blink = !o.dead && (t + color.charCodeAt(1) * 0.37 + color.charCodeAt(3) * 0.61) % 3.4 < 0.11, ly = m.air ? Math.max(-1.4, Math.min(1.4, m.vy / 260)) : 0
    for (const s of [0, 1]) { const ex = face * (s ? 6.6 : 0.6), ey = -18.6; if (o.dead) { c.strokeStyle = '#0f172a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(ex - 2, ey - 2); c.lineTo(ex + 2, ey + 2); c.moveTo(ex + 2, ey - 2); c.lineTo(ex - 2, ey + 2); c.stroke(); continue } c.fillStyle = '#fff'; c.beginPath(); c.ellipse(ex, ey, 2.9, blink ? 0.5 : 3.6, 0, 0, 7); c.fill(); if (!blink) { c.fillStyle = '#0f172a'; c.beginPath(); c.arc(ex + face * 1, ey + 0.4 + ly, 1.65, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(ex + face * 1 - 0.9, ey - 0.9 + ly, 0.9, 0.9) } }
    limb(face * 6, -14, face * 9 - sw * 3, -9.5 - sw * 2 - (m.air ? 8 : 0), 4, 0.16)
    c.restore()
  }
  /** Leiste oben hinter der Anzeige und dunkler Rand */
  frame(c: C2): void {
    let v = this.layers.get('rand'); if (!v) { v = this.canvas(VIEW_W, VIEW_H, (q) => { const g = q.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.55, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.62); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,12,0.38)'); q.fillStyle = g; q.fillRect(0, 0, VIEW_W, VIEW_H) }); this.layers.set('rand', v) }
    c.drawImage(v, 0, 0, VIEW_W, VIEW_H)
  }
}
const CH: Record<string, { c: string; rgb: string }> = { a: { c: '#22d3ee', rgb: '34,211,238' }, b: { c: '#e879f9', rgb: '232,121,249' }, c: { c: '#fbbf24', rgb: '251,191,36' } }
const rr = (c: C2, x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill() }

function sky(c: C2, w: World): void {
  const g = c.createLinearGradient(0, 0, 0, VIEW_H); g.addColorStop(0, w.sky[0]); g.addColorStop(0.55, w.sky[1]); g.addColorStop(1, w.sky[2]); c.fillStyle = g; c.fillRect(0, 0, VIEW_W, VIEW_H)
  const ball = (x: number, y: number, r: number, a: string, b: string, glow: string) => { const h = c.createRadialGradient(x, y, r * 0.6, x, y, r * 4); h.addColorStop(0, glow); h.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = h; c.fillRect(x - r * 4, y - r * 4, r * 8, r * 8); const q = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r); q.addColorStop(0, a); q.addColorStop(1, b); c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill() }
  if (w.scene === 'berge') { ball(560, 84, 30, '#fffbe8', '#cfd4f5', 'rgba(210,215,255,0.35)'); c.fillStyle = 'rgba(140,150,200,0.35)'; for (const [x, y, r] of [[550, 76, 6], [570, 92, 8], [566, 70, 4]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill() } }
  if (w.scene === 'stadt') ball(470, 236, 58, '#fff1c9', '#ff9d5c', 'rgba(255,170,100,0.5)')
  if (w.scene === 'wald') { ball(180, 100, 34, '#fffde0', '#f3ec9a', 'rgba(240,245,170,0.5)'); c.save(); c.globalAlpha = 0.09; c.fillStyle = '#fdffd0'; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(180, 100); c.lineTo(k * 130 - 60, VIEW_H); c.lineTo(k * 130 + 10, VIEW_H); c.fill() } c.restore() }
  if (w.scene === 'eis') ball(590, 70, 22, '#ffffff', '#dff2ff', 'rgba(230,245,255,0.5)')
  if (w.scene === 'vulkan') { const h = c.createRadialGradient(360, 200, 10, 360, 200, 330); h.addColorStop(0, 'rgba(255,120,40,0.55)'); h.addColorStop(1, 'rgba(255,60,20,0)'); c.fillStyle = h; c.fillRect(0, 0, VIEW_W, VIEW_H) }
  if (w.scene === 'weltraum') { for (const [x, y, r, col] of [[200, 120, 190, 'rgba(236,72,153,0.20)'], [520, 220, 220, 'rgba(56,189,248,0.16)']] as const) { const h = c.createRadialGradient(x, y, 0, x, y, r); h.addColorStop(0, col); h.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = h; c.fillRect(0, 0, VIEW_W, VIEW_H) } ball(545, 108, 44, '#ffd9a0', '#a63f8b', 'rgba(255,150,210,0.25)'); c.strokeStyle = 'rgba(255,225,190,0.75)'; c.lineWidth = 5; c.beginPath(); c.ellipse(545, 108, 76, 16, -0.3, 0.12, Math.PI - 0.12); c.stroke() }
  if (w.scene === 'stadt' || w.scene === 'eis' || w.scene === 'wald') for (let k = 0; k < 7; k++) { const x = hash(k + 70) * VIEW_W, y = 40 + hash(k + 80) * 120; c.fillStyle = `rgba(255,255,255,${w.scene === 'stadt' ? 0.1 : 0.16})`; for (let j = 0; j < 4; j++) { c.beginPath(); c.ellipse(x + j * 24 - 36, y - (j % 3) * 5, 34, 9 + (j % 2) * 4, 0, 0, 7); c.fill() } }
}
/** Eine Ebene des Hintergrunds, links und rechts nahtlos (alle Wellen passen ganzzahlig in LAYER_W) */
function scenery(c: C2, w: World, k: 'far' | 'mid' | 'near'): void {
  const n = k === 'far' ? 0 : k === 'mid' ? 1 : 2, W = LAYER_W, B = VIEW_H + 60, base = [236, 272, 312][n], col = [w.far, w.mid, w.near][n], P = (Math.PI * 2) / W
  const g = c.createLinearGradient(0, base - 120, 0, B); g.addColorStop(0, col); g.addColorStop(1, [w.mid, w.near, '#05060f'][n]); c.fillStyle = g
  const each = (cnt: number, f: (x: number, i: number) => void) => { for (let i = 0; i < cnt; i++) { const x = ((i + hash(i + n * 40) * 0.6) * W) / cnt; f(x, i); if (x > W - 170) f(x - W, i); if (x < 170) f(x + W, i) } }
  const ridge = (amp: number, freq: number[], sharp: boolean): number[] => { const pts: number[] = []; for (let x = 0; x <= W; x += 8) { let y = 0; freq.forEach((q, i) => { const s = Math.sin(x * P * q + i * 1.7 + n * 2.1); y += (sharp ? 1 - Math.abs(s) * 2 : s) / (i + 1) }); pts.push(base - y * amp) } c.beginPath(); c.moveTo(0, B); pts.forEach((y, i) => c.lineTo(i * 8, y)); c.lineTo(W, B); c.fill(); return pts }
  if (w.scene === 'berge' || w.scene === 'eis') {
    if (n < 2) { const pts = ridge([62, 44][n], n ? [4, 9, 17] : [3, 7, 13], true); c.fillStyle = w.scene === 'eis' ? 'rgba(255,255,255,0.75)' : 'rgba(205,214,255,0.28)'; for (let i = 2; i < pts.length - 2; i++) if (pts[i] < pts[i - 2] && pts[i] <= pts[i + 2]) { const x = i * 8, y = pts[i]; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 20, pts[Math.min(pts.length - 1, i + 2)] + 16); c.lineTo(x + 7, y + 20); c.lineTo(x - 3, y + 30); c.lineTo(x - 9, y + 17); c.lineTo(x - 20, pts[i - 2] + 14); c.fill() } } else { ridge(12, [5, 11], false); each(46, (x, i) => pine(c, x, base + 14 - hash(i) * 10, 34 + hash(i + 9) * 34, w.scene === 'eis' ? '#2c5784' : col, w.scene === 'eis')) }
  } else if (w.scene === 'stadt') {
    each([26, 20, 15][n], (x, i) => { const bw = [46, 62, 86][n] * (0.7 + hash(i + 5) * 0.6), h = [130, 118, 92][n] * (0.45 + hash(i + 11) * 0.9), y = base + 30 - h; c.fillStyle = g; c.fillRect(x, y, bw, B - y); if (hash(i + 3) > 0.6) c.fillRect(x + bw * 0.45, y - 22, 3, 22); if (hash(i + 4) > 0.55) c.fillRect(x + bw * 0.15, y - 9, bw * 0.4, 9); for (let a = 6; a < bw - 8; a += 11) for (let b = 10; b < h + 60; b += 14) { const q = hash(i * 31 + a * 7 + b); if (q > 0.5) { c.fillStyle = q > 0.82 ? 'rgba(255,224,140,0.85)' : 'rgba(255,200,150,0.16)'; c.fillRect(x + a, y + b, 5, 7) } } })
  } else if (w.scene === 'wald') {
    ridge([26, 18, 10][n], [3, 7], false); each([34, 26, 20][n], (x, i) => { const h = [80, 112, 150][n] * (0.7 + hash(i + 2) * 0.5), y = base + 12; c.fillStyle = g; c.fillRect(x - 3 - n * 1.5, y - h * 0.6, 6 + n * 3, h); for (let j = 0; j < 6; j++) { c.beginPath(); c.arc(x + (hash(i * 7 + j) - 0.5) * h * 0.55, y - h * (0.55 + hash(i * 5 + j) * 0.42), h * (0.15 + hash(i + j) * 0.09), 0, 7); c.fill() } })
  } else if (w.scene === 'vulkan') {
    if (n === 0) { ridge(24, [3, 8], true); each(3, (x) => { c.fillStyle = g; c.beginPath(); c.moveTo(x - 170, B); c.lineTo(x - 26, base - 128); c.lineTo(x + 26, base - 128); c.lineTo(x + 170, B); c.fill(); c.strokeStyle = '#ff7a2a'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - 24, base - 127); c.lineTo(x + 24, base - 127); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(x + 4, base - 127); c.lineTo(x + 12, base - 88); c.lineTo(x - 2, base - 52); c.lineTo(x + 16, base - 6); c.stroke(); c.fillStyle = 'rgba(70,30,38,0.45)'; for (let j = 0; j < 6; j++) { c.beginPath(); c.arc(x + j * 11, base - 142 - j * 17, 13 + j * 5, 0, 7); c.fill() } }) } else { ridge([0, 30, 22][n], [6, 13, 23], true); c.strokeStyle = 'rgba(255,110,40,0.35)'; c.lineWidth = 2; each(10, (x, i) => { c.beginPath(); c.moveTo(x, base + 20); c.lineTo(x + 9, base + 44 + hash(i) * 10); c.lineTo(x - 4, base + 76); c.stroke() }) }
  } else {
    if (n < 2) ridge([40, 26][n], n ? [5, 12, 21] : [4, 9], true); else ridge(8, [4, 9], false)
    if (n > 0) each(n === 1 ? 7 : 6, (x, i) => { const y = base + 10, h = 46 + hash(i) * 46; c.fillStyle = g; c.beginPath(); c.arc(x, y, 26 + n * 6, Math.PI, 0); c.fill(); c.fillRect(x + 40, y - h, 7, h + 20); c.fillStyle = 'rgba(34,211,238,0.55)'; for (let j = 0; j < 4; j++) c.fillRect(x - 16 + j * 9, y - 10, 5, 3); c.fillStyle = i % 2 ? '#f472b6' : '#22d3ee'; c.beginPath(); c.arc(x + 43.5, y - h - 3, 3, 0, 7); c.fill() })
  }
}
function pine(c: C2, x: number, y: number, h: number, col: string, snow: boolean): void { for (let j = 0; j < 3; j++) { const yy = y - h * 0.26 * j, w = h * (0.3 - j * 0.07); c.fillStyle = col; c.beginPath(); c.moveTo(x - w, yy); c.lineTo(x, yy - h * 0.48); c.lineTo(x + w, yy); c.fill(); if (snow) { c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.moveTo(x - w * 0.45, yy - h * 0.264); c.lineTo(x, yy - h * 0.48); c.lineTo(x + w * 0.45, yy - h * 0.264); c.lineTo(x, yy - h * 0.3); c.fill() } } }

/** Ein Block (32 × 32) für den Vorrat: `m` offene Seiten, `v` Spielart */
function block(c: C2, w: World, m: number, v: number): void {
  const [base, hi, lo] = w.block, T = TILE, R = (k: number) => hash(v * 17 + k + 3); c.fillStyle = base; c.fillRect(0, 0, T, T)
  if (w.style === 'rock' || w.style === 'basalt') { for (let k = 0; k < 5; k++) { const x = R(k) * 30, y = R(k + 9) * 30, r = 4 + R(k + 5) * 7; c.fillStyle = k % 2 ? hi : lo; c.globalAlpha = 0.32; c.beginPath(); c.moveTo(x - r, y); c.lineTo(x - r * 0.3, y - r * 0.8); c.lineTo(x + r * 0.9, y - r * 0.3); c.lineTo(x + r * 0.5, y + r * 0.7); c.fill() } c.globalAlpha = 1 }
  if (w.style === 'basalt' && v < 2) { c.strokeStyle = '#ff6a26'; c.lineWidth = 1.6; c.shadowColor = '#ff5a10'; c.shadowBlur = 6; c.beginPath(); c.moveTo(4 + v * 12, 8); c.lineTo(12 + v * 6, 15); c.lineTo(9 + v * 9, 22); c.lineTo(19 + v * 2, 29); c.stroke(); c.shadowBlur = 0 }
  if (w.style === 'brick') { for (let r = 0; r < 4; r++) for (let k = -1; k < 3; k++) { const x = k * 16 + (r % 2 ? 8 : 0); c.fillStyle = [base, hi, base, lo][Math.floor(hash(v * 5 + r * 3 + ((k + 2) % 2)) * 4)]; c.globalAlpha = 0.6; c.fillRect(x + 0.7, r * 8 + 0.7, 14.6, 6.6) } c.globalAlpha = 0.5; c.fillStyle = lo; for (let r = 0; r < 4; r++) { c.fillRect(0, r * 8 + 7.3, T, 1.2); for (let k = 0; k < 2; k++) c.fillRect(k * 16 + (r % 2 ? 8 : 0) - 0.6, r * 8, 1.2, 8) } c.globalAlpha = 1 }
  if (w.style === 'earth') { for (let k = 0; k < 9; k++) { c.fillStyle = k % 3 ? lo : hi; c.globalAlpha = 0.45; c.beginPath(); c.ellipse(R(k) * T, R(k + 12) * T, 1.5 + R(k + 4) * 3, 1.2 + R(k + 6) * 1.8, R(k), 0, 7); c.fill() } c.globalAlpha = 1 }
  if (w.style === 'ice') { const g = c.createLinearGradient(0, 0, T, T); g.addColorStop(0, 'rgba(255,255,255,0.32)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(20,60,120,0.25)'); c.fillStyle = g; c.fillRect(0, 0, T, T); c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(4 + v * 5, 6); c.lineTo(12 + v * 3, 14); c.lineTo(9 + v * 4, 24); c.moveTo(12 + v * 3, 14); c.lineTo(22, 12 + v * 2); c.stroke() }
  if (w.style === 'tech') { c.fillStyle = lo; c.fillRect(0, 0, T, 1.4); c.fillRect(0, 0, 1.4, T); c.fillStyle = 'rgba(255,255,255,0.07)'; c.beginPath(); c.roundRect(4, 4, 24, 24, 4); c.fill(); if (v === 1) { c.fillStyle = 'rgba(34,211,238,0.75)'; for (let k = 0; k < 3; k++) c.fillRect(9, 10 + k * 5, 14 - k * 4, 1.8) } if (v === 2) { c.strokeStyle = 'rgba(244,114,182,0.7)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(4, 16); c.lineTo(12, 16); c.lineTo(17, 21); c.lineTo(28, 21); c.stroke() } c.fillStyle = hi; for (const [x, y] of [[6, 6], [26, 6], [6, 26], [26, 26]]) { c.beginPath(); c.arc(x, y, 1.1, 0, 7); c.fill() } }
  // Kanten: Licht links, Schatten rechts und unten, Belag oben
  if (m & 8) { c.fillStyle = hi; c.globalAlpha = 0.75; c.fillRect(0, 0, 2.4, T) } if (m & 2) { c.fillStyle = lo; c.globalAlpha = 0.85; c.fillRect(T - 3, 0, 3, T) } if (m & 4) { c.fillStyle = lo; c.globalAlpha = 0.9; c.fillRect(0, T - 4, T, 4) } c.globalAlpha = 1
  if (m & 1) {
    const g = c.createLinearGradient(0, 5, 0, 17); g.addColorStop(0, 'rgba(0,0,0,0.38)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 5, T, 12); c.fillStyle = w.top[0]
    if (w.style === 'brick' || w.style === 'tech') { c.fillRect(0, 0, T, 6); c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(0, 5, T, 1.4) } else { c.beginPath(); c.moveTo(0, 0); c.lineTo(T, 0); c.lineTo(T, 7); for (let k = 4; k >= 0; k--) c.quadraticCurveTo(k * 6.4 + 3.2, 7 + (k % 2 ? 6 : 3.4) + R(k) * 2.4, k * 6.4, 7); c.fill() }
    c.fillStyle = w.top[1]; c.fillRect(0, 0, T, 2.2)
  }
}
/** Halme, Schneehäufchen, Kristalle und kleine Lichter auf der Oberkante */
function tuft(c: C2, w: World, tx: number, x: number, y: number, t: number): void {
  const q = hash(tx * 3.3 + 7); if (q < 0.45) return; const ox = x + 5 + hash(tx + 21) * 20
  if (w.style === 'rock' || w.style === 'earth') { c.strokeStyle = q > 0.75 ? w.top[1] : w.top[0]; c.lineWidth = 1.6; c.lineCap = 'round'; const s = Math.sin(t * 1.8 + tx) * 1.6; c.beginPath(); for (const d of [-3, 0, 3]) { c.moveTo(ox + d, y + 1); c.quadraticCurveTo(ox + d, y - 4, ox + d * 1.6 + s, y - 6 - (d ? 0 : 3)) } c.stroke(); if (q > 0.88) { c.fillStyle = w.style === 'earth' ? '#ffd34d' : '#f5a8ff'; c.beginPath(); c.arc(ox + s, y - 10, 2.2, 0, 7); c.fill() } }
  else if (w.style === 'ice') { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(ox, y + 1, 6, 3, 0, Math.PI, 0); c.fill() }
  else if (w.style === 'tech' && q > 0.7) { c.fillStyle = `rgba(207,250,254,${0.35 + 0.35 * Math.sin(t * 3 + tx)})`; c.fillRect(ox - 4, y + 2.6, 9, 1.6) }
}
