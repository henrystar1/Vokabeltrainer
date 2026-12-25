import type * as T from 'three'
import { cardIsRed, cardRank, cardSuit } from '../../gambling/cards'
import { WHEEL_ORDER, colorOf } from '../../gambling/roulette'
import type { BlackjackState } from '../../../services/play'

/** Spieltische und Automaten im Casino: echte Karten, drehendes Rad mit Kugel und laufende Walzen. Das Ergebnis kommt immer vom Server, hier wird es nur gezeigt. */
export type GameKind = 'blackjack' | 'roulette' | 'slots'
export interface Seat { game: GameKind; /** Mitte des Tischs oder Automaten (Welt) */ x: number; z: number; /** gedreht um 180° (Rückseite der Automaten) */ back: boolean; /** Platz des Spielers */ px: number; pz: number }
/** Grundfläche der Möbel im Saal (kanonisch u, v; Vorderseite −z) – wie in shopPlan.ts */
export const TABLES: Array<{ game: GameKind; u: number; v: number; back?: boolean }> = [
  ...[-9.5, -4.5].flatMap((v) => Array.from({ length: 6 }, (_, i) => [{ game: 'slots' as const, u: -25.4 + i * 1.15, v }, { game: 'slots' as const, u: -25.4 + i * 1.15, v: v + 0.95, back: true }]).flat()),
  { game: 'roulette', u: -9, v: -12 }, { game: 'roulette', u: -9, v: -5.4 }, { game: 'blackjack', u: 0, v: -12 }, { game: 'blackjack', u: 0, v: -5.4 }, { game: 'blackjack', u: 7, v: -12 }, { game: 'blackjack', u: 7, v: -5.4 },
]
/** Welcher Platz ist frei und in Reichweite? */
export function seatNear(b: { x: number; z: number }, x: number, z: number): Seat | null {
  let best: Seat | null = null, bd = 1.5
  for (const t of TABLES) {
    const s = t.back ? 1 : -1, off = t.game === 'slots' ? 0.95 : t.game === 'roulette' ? 1.5 : 1.35, px = b.x + t.u, pz = b.z + t.v + s * off, d = Math.hypot(px - x, pz - z)
    if (d < bd) { bd = d; best = { game: t.game, x: b.x + t.u, z: b.z + t.v, back: !!t.back, px, pz } }
  }
  return best
}
export const GAME_NAME: Record<GameKind, string> = { blackjack: 'Blackjack', roulette: 'Roulette', slots: 'Spielautomat' }
/** So lange läuft die Vorführung (ms), bis das Ergebnis gezeigt werden darf */
export const SPIN_MS = 5200
export const REEL_MS = [1100, 1650, 2300] as const
export const dealMs = (s: BlackjackState, start: boolean): number => (start ? 4 * 340 : 420) + (s.done ? 380 + Math.max(0, s.dealer.length - 2) * 420 : 0) + 260

const ease = (k: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3)
interface Card { o: T.Group; from: [number, number, number]; to: [number, number, number]; t0: number; flipAt: number; up: boolean; n: number | null; mine: boolean }

export class CasinoTable {
  readonly group: T.Group
  private cards: Card[] = []
  private chips: T.Group
  private wheel: T.Group | null = null
  private ball: T.Mesh | null = null
  private spinT = -1e9
  private pocket = 0
  private w0 = 0
  private reels: T.Texture[] = []
  private reelT = -1e9
  private reelTo: number[] | null = null
  private at = [0, 1, 2]
  private glow: T.PointLight
  private faces = new Map<number, T.Material>()
  private readonly face: T.PlaneGeometry
  private back: T.Material
  constructor(private THREE: typeof T, private scene: T.Scene, readonly seat: Seat, y: number) {
    const g = this.group = new THREE.Group(); g.position.set(seat.x, y, seat.z); if (seat.back) g.rotation.y = Math.PI
    this.face = new THREE.PlaneGeometry(0.17, 0.24); this.back = this.paint(null); this.chips = new THREE.Group(); g.add(this.chips)
    this.glow = new THREE.PointLight(0xfff0d0, seat.game === 'slots' ? 1.2 : 5, 6); this.glow.position.set(0, 2.5, seat.game === 'slots' ? -1 : -0.2); g.add(this.glow)
    if (seat.game === 'roulette') this.buildWheel(); else if (seat.game === 'slots') this.buildReels()
    scene.add(g)
  }
  drop(): void { this.scene.remove(this.group); this.group.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) { m.geometry.dispose(); for (const x of Array.isArray(m.material) ? m.material : [m.material]) { (x as T.MeshBasicMaterial).map?.dispose(); x.dispose() } } }) }
  /** Kamera: Auge und Blickpunkt in Weltkoordinaten; hochkant weiter weg */
  view(aspect: number): { eye: [number, number, number]; at: [number, number, number] } {
    const f = aspect < 1 ? 1.45 : 1, s = this.seat.back ? -1 : 1, y = this.group.position.y
    const L: Record<GameKind, [number[], number[]]> = { blackjack: [[0, 2.15 * (0.55 + 0.45 * f), -1.05 * f], [0, 0.8, 0.12]], roulette: [[-1.02, 2.75 * (0.5 + 0.5 * f), -0.85 * f], [-1.02, 0.62, -0.02]], slots: [[0, 1.3, -1.02 * f], [0, 1.0, 0]] }
    const [e, a] = L[this.seat.game]; return { eye: [this.seat.x + e[0] * s, y + e[1], this.seat.z + e[2] * s], at: [this.seat.x + a[0] * s, y + a[1], this.seat.z + a[2] * s] }
  }
  private canvas(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void): T.CanvasTexture { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); if (x) draw(x); const t = new this.THREE.CanvasTexture(c); t.colorSpace = this.THREE.SRGBColorSpace; t.anisotropy = 4; return t }
  /** Kartenbild (null = Rückseite) */
  private paint(n: number | null): T.Material {
    const old = n === null ? undefined : this.faces.get(n); if (old) return old
    const map = this.canvas(170, 240, (x) => {
      x.fillStyle = '#fff'; x.beginPath(); x.roundRect(1, 1, 168, 238, 16); x.fill(); x.strokeStyle = '#b9c0ca'; x.lineWidth = 2; x.stroke()
      if (n === null) { x.fillStyle = '#8f1230'; x.beginPath(); x.roundRect(11, 11, 148, 218, 10); x.fill(); x.strokeStyle = '#f0c65a'; x.lineWidth = 3; for (let i = -240; i < 240; i += 26) { x.save(); x.beginPath(); x.roundRect(16, 16, 138, 208, 8); x.clip(); x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 240, 240); x.moveTo(i + 240, 0); x.lineTo(i, 240); x.stroke(); x.restore() } return }
      x.fillStyle = cardIsRed(n) ? '#c81430' : '#14171c'; x.textAlign = 'center'; x.textBaseline = 'middle'
      const corner = () => { x.font = '900 50px Arial'; x.fillText(cardRank(n), 36, 38); x.font = '42px Arial'; x.fillText(cardSuit(n), 36, 82) }
      corner(); x.save(); x.translate(170, 240); x.rotate(Math.PI); corner(); x.restore(); x.font = '104px Arial'; x.fillText(cardSuit(n), 88, 126)
    })
    const m = new this.THREE.MeshBasicMaterial({ map, transparent: true }); if (n !== null) this.faces.set(n, m); return m
  }
  private addCard(n: number | null, mine: boolean, i: number, t0: number): void {
    const T3 = this.THREE, o = new T3.Group(), a = new T3.Mesh(this.face, n === null ? this.back : this.paint(n)), b = new T3.Mesh(this.face, this.back)
    a.rotation.x = -Math.PI / 2; a.rotation.z = Math.PI; b.rotation.x = Math.PI / 2; a.position.y = 0.002; b.position.y = -0.002; o.add(a, b); this.group.add(o)
    this.cards.push({ o, from: [-1.0, 1.02, 0.42], to: [-(-0.2 + i * 0.115), 0.93 + i * 0.004, mine ? -0.2 + i * 0.012 : 0.2], t0, flipAt: 0, up: n !== null, n, mine }); o.visible = false
  }
  /** Blackjack: neuen Stand zeigen (fehlende Karten austeilen, verdeckte Karte umdrehen) */
  blackjack(s: BlackjackState, start: boolean, now: number, fast = false): void {
    if (start) { for (const c of this.cards) this.group.remove(c.o); this.cards = []; this.stack(s.bet) } else if (s.bet) this.stack(s.bet)
    const step = fast ? 0 : 340, mine = this.cards.filter((c) => c.mine), deal = this.cards.filter((c) => !c.mine); let t = now
    if (start || !this.cards.length) {
      const order: Array<[number | null, boolean, number]> = [[s.player[0], true, 0], [s.dealer[0], false, 0], [s.player[1], true, 1], [s.done ? s.dealer[1] ?? null : null, false, 1]]
      for (const [n, m, i] of order) { this.addCard(n, m, i, t); t += step }
      for (let i = 2; i < s.player.length; i++) { this.addCard(s.player[i], true, i, t); t += step }
    } else for (let i = mine.length; i < s.player.length; i++) { this.addCard(s.player[i], true, i, t); t += step }
    if (s.done) {
      const hid = deal.find((c) => c.n === null); t += fast ? 0 : 120
      if (hid && s.dealer.length > 1) { hid.n = s.dealer[1]; hid.flipAt = t; (hid.o.children[0] as T.Mesh).material = this.paint(s.dealer[1]); t += fast ? 0 : 380 }
      for (let i = Math.max(2, this.cards.filter((c) => !c.mine).length); i < s.dealer.length; i++) { this.addCard(s.dealer[i], false, i, t); t += fast ? 0 : 420 }
    }
  }
  /** Chips des Einsatzes als kleine Türme */
  stack(n: number): void {
    const T3 = this.THREE; this.chips.clear(); const V: Array<[number, number]> = [[1000, 0x111827], [500, 0x7c3aed], [100, 0x1f2937], [25, 0x15803d], [10, 0x1d4ed8], [5, 0xb91c1c], [1, 0xe5e7eb]]; let left = Math.max(0, Math.floor(n)), k = 0
    const spot = this.seat.game === 'roulette' ? [0.35, 0.93, -0.55] : [0.62, 0.93, -0.12]
    for (const [v, c] of V) { const m = Math.min(12, Math.floor(left / v)); if (!m) continue; left -= Math.floor(left / v) * v; const mat = new T3.MeshBasicMaterial({ color: c }), rim = new T3.MeshBasicMaterial({ color: 0xf6e7b0 }); for (let i = 0; i < m; i++) { const q = new T3.Mesh(new T3.CylinderGeometry(0.04, 0.04, 0.011, 22), [mat, i % 2 ? rim : mat, mat]); q.position.set(spot[0] + (k % 3) * 0.095, spot[1] + i * 0.0125, spot[2] - Math.floor(k / 3) * 0.1); this.chips.add(q) } k++ }
  }
  private buildWheel(): void {
    const T3 = this.THREE, w = this.wheel = new T3.Group(), seg = (Math.PI * 2) / 37
    const map = this.canvas(1024, 1024, (x) => {
      x.translate(512, 512); x.fillStyle = '#3b2412'; x.beginPath(); x.arc(0, 0, 510, 0, 7); x.fill()
      WHEEL_ORDER.forEach((n, i) => { const a = i * seg - Math.PI / 2; x.fillStyle = { red: '#c01528', black: '#14161a', green: '#0f8a45' }[colorOf(n)]; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 486, a - seg / 2, a + seg / 2); x.fill(); x.strokeStyle = '#e8c25a'; x.lineWidth = 3; x.stroke(); x.save(); x.rotate(a + Math.PI / 2); x.fillStyle = '#fff'; x.font = '900 46px Arial'; x.textAlign = 'center'; x.fillText(String(n), 0, -424); x.restore() })
      x.fillStyle = '#2a180c'; x.beginPath(); x.arc(0, 0, 280, 0, 7); x.fill(); x.strokeStyle = '#e8c25a'; x.lineWidth = 8; x.stroke(); for (let i = 0; i < 4; i++) { x.rotate(Math.PI / 4); x.beginPath(); x.moveTo(-250, 0); x.lineTo(250, 0); x.stroke() }
    })
    const disc = new T3.Mesh(new T3.CircleGeometry(0.62, 72).rotateX(-Math.PI / 2), new T3.MeshBasicMaterial({ map })); disc.position.y = 0; w.add(disc)
    const hub = new T3.Mesh(new T3.ConeGeometry(0.12, 0.2, 28), new T3.MeshStandardMaterial({ color: 0xe0b040, metalness: 0.9, roughness: 0.25, emissive: 0x6b4a08 })); hub.position.y = 0.1; w.add(hub)
    const rim = new T3.Mesh(new T3.TorusGeometry(0.665, 0.05, 12, 64).rotateX(Math.PI / 2), new T3.MeshStandardMaterial({ color: 0x6b3b18, roughness: 0.35, emissive: 0x2a1408 })); rim.position.y = 0.03; w.add(rim)
    const bowl = new T3.Mesh(new T3.CylinderGeometry(0.71, 0.66, 0.16, 48, 1, true), new T3.MeshStandardMaterial({ color: 0x5c2a16, roughness: 0.35, emissive: 0x241008 })); bowl.position.y = -0.05; w.add(bowl)
    w.position.set(-1.08, 1.13, 0); this.group.add(w)
    this.ball = new T3.Mesh(new T3.SphereGeometry(0.027, 16, 12), new T3.MeshBasicMaterial({ color: 0xffffff })); this.group.add(this.ball)
  }
  /** Rad drehen: die Kugel fällt am Ende in das Fach mit der Zahl */
  roulette(n: number, now: number): void { this.pocket = Math.max(0, WHEEL_ORDER.indexOf(n)); this.w0 = this.wheel?.rotation.y ?? 0; this.spinT = now }
  private buildReels(): void {
    const T3 = this.THREE, SY = ['🍒', '🍋', '🔔', '⭐', '💎', '🍀', '7']
    for (let i = 0; i < 3; i++) {
      const t = this.canvas(128, 128 * 7, (x) => { const g = x.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, '#d9d2bd'); g.addColorStop(0.5, '#fffdf4'); g.addColorStop(1, '#d9d2bd'); x.fillStyle = g; x.fillRect(0, 0, 128, 896); x.textAlign = 'center'; x.textBaseline = 'middle'; SY.forEach((s, k) => { x.font = s === '7' ? '900 112px Arial' : '84px Arial'; x.fillStyle = '#c81430'; x.fillText(s, 64, k * 128 + 68); x.fillStyle = '#b8ab86'; x.fillRect(0, k * 128, 128, 2) }) })
      t.wrapT = T3.RepeatWrapping; t.repeat.set(1, 1.5 / 7); this.reels.push(t); const m = new T3.Mesh(new T3.PlaneGeometry(0.195, 0.33), new T3.MeshBasicMaterial({ map: t })); m.rotation.set(0.12, Math.PI, 0, 'YXZ'); m.position.set(-(i - 1) * 0.215, 1.08, -0.215); this.group.add(m)
    }
    this.show(this.at)
  }
  private show(v: number[]): void { this.reels.forEach((t, i) => { t.offset.y = 1 - (v[i] + 1.25) / 7 }) }
  spin(now: number): void { this.reelT = now; this.reelTo = null }
  /** Ergebnis der Walzen (0–6) */
  stop(v: number[], now: number, fast = false): void { this.reelTo = v; if (fast) { this.at = v; this.reelT = -1e9; this.show(v) } else this.reelT = Math.min(this.reelT, now) }
  tick(now: number, dt: number): void {
    for (const c of this.cards) {
      const k = ease((now - c.t0) / 330); c.o.visible = now >= c.t0; if (!c.o.visible) continue
      const [x0, y0, z0] = c.from, [x1, y1, z1] = c.to; let y = y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * 0.12, r = c.up ? (1 - k) * Math.PI : Math.PI
      if (c.flipAt) { const f = Math.max(0, Math.min(1, (now - c.flipAt) / 360)); r = Math.PI * (1 - f); y += Math.sin(f * Math.PI) * 0.12 }
      c.o.position.set(x0 + (x1 - x0) * k, y, z0 + (z1 - z0) * k); c.o.rotation.set(0, (1 - k) * 1.6, r)
    }
    if (this.wheel && this.ball) {
      const t = (now - this.spinT) / SPIN_MS, C = this.wheel.position, seg = (Math.PI * 2) / 37
      if (t >= 0 && t < 1) this.wheel.rotation.y = this.w0 + ease(t) * Math.PI * 5; else this.wheel.rotation.y += dt * (t >= 1 && this.spinT > 0 ? 0.12 : 0.25)
      // Winkel des Fachs in der Tischebene: Index 0 zeigt bei Drehung 0 nach −z
      const slot = this.wheel.rotation.y - this.pocket * seg, k = Math.max(0, Math.min(1, t)), a = t >= 0 && t < 1 ? slot + Math.pow(1 - k, 2) * Math.PI * 17 : slot, r = t >= 0 && t < 1 ? 0.52 + 0.12 * Math.min(1, Math.max(0, (0.8 - k) * 5)) : 0.46, hop = k > 0.78 && k < 1 ? Math.abs(Math.sin((k - 0.78) * 60)) * 0.05 * (1 - k) * 5 : 0
      const rr = k > 0.8 && k < 1 ? 0.52 - 0.06 * ((k - 0.8) / 0.2) : r
      this.ball.visible = this.spinT > 0; this.ball.position.set(C.x - Math.sin(a) * rr, C.y + 0.035 + hop, C.z - Math.cos(a) * rr)
    }
    if (this.reels.length && this.reelT > -1e8) {
      const el = now - this.reelT; let run = false
      this.reels.forEach((t, i) => { if (this.reelTo && el > REEL_MS[i]) { const q = 1 - (this.reelTo[i] + 1.25) / 7, b = Math.max(0, 1 - (el - REEL_MS[i]) / 260); t.offset.y = q + Math.sin(b * Math.PI) * 0.022; this.at[i] = this.reelTo[i]; if (b > 0) run = true } else { t.offset.y = (t.offset.y + dt * (2.6 + i * 0.3)) % 1; run = true } })
      if (!run) this.reelT = -1e9
    }
  }
}
