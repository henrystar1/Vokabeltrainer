import { EYE, EYE_LOW, G, GEAR, GOAL, JUMP, MAPS, RUN, TIME, WALK, floorY, newBrain, newUnit, push, ray, rayBody, revive, scoreOf, stepBot, tag, type Brain, type Level, type Mode, type Team, type Unit } from './arena'

/** Eine laufende Runde: eigene Figur, Bots (nur beim Gastgeber gerechnet), Kugeln, Treffer und der Abgleich mit Mitspielern. Kein three.js; die Anzeige hängt an `fx`. */
export interface Ctl { f: number; s: number; run: boolean; jump: boolean; low: boolean; fire: boolean; load: boolean; h: number; p: number }
export interface Fx {
  shot: (u: Unit, x: number, y: number, z: number, dx: number, dy: number, dz: number, len: number) => void
  /** Fleck bzw. Funken an Wand oder Boden */ splat: (x: number, y: number, z: number, nx: number, ny: number, nz: number, t: Team) => void
  body: (u: Unit, x: number, y: number, z: number, t: Team) => void
  out: (u: Unit, by: Unit | undefined) => void; back: (u: Unit) => void; hurt: (u: Unit) => void; tagged: (u: Unit, out: boolean) => void; dry: () => void; load: () => void
}
export interface Ball { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: Team; by: string; mine: boolean; age: number }
export type Send = (event: string, payload: Record<string, unknown>) => void
type Seat = [string, string, Team, 0 | 1]
export interface Cfg { mode: Mode; lv: Level; seats: Seat[]; host: string }
export const cfgOf = (units: readonly Unit[], mode: Mode, lv: Level, host: string): Cfg => ({ mode, lv, host, seats: units.map((u) => [u.id, u.name, u.team, u.bot ? 1 : 0]) })
const r2 = (v: number) => Math.round(v * 100) / 100, num = (v: unknown, m = 1e4): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-m, Math.min(m, v)) : 0)
/** Empfangene Runde prüfen */
export function readCfg(p: unknown): Cfg | null {
  const c = p as Partial<Cfg> | null; if (!c || (c.mode !== 'paintball' && c.mode !== 'lasertag') || (c.lv !== 'leicht' && c.lv !== 'mittel' && c.lv !== 'schwer') || typeof c.host !== 'string' || !Array.isArray(c.seats) || c.seats.length > 16) return null
  const seats = c.seats.filter((s): s is Seat => Array.isArray(s) && typeof s[0] === 'string' && typeof s[1] === 'string' && (s[2] === 0 || s[2] === 1)).map((s): Seat => [s[0].slice(0, 60), s[1].slice(0, 24), s[2], s[3] ? 1 : 0]); return { mode: c.mode, lv: c.lv, host: c.host, seats }
}
export class Match {
  units: Unit[]; balls: Ball[] = []; time = TIME; over = false
  ammo: number; loading = 0; shots = 0; hits = 0
  readonly mode: Mode; readonly lv: Level; host: string
  private vy = 0; private cd = 0; private brains = new Map<string, Brain>(); private seen = new Map<string, number>(); private aim = new Map<string, { x: number; y: number; z: number; h: number }>()
  /** Treffer von Leuten, die gegangen sind: zählen weiter für ihr Team */ private kept: [number, number] = [0, 0]
  private t = 0; private tPos = 0; private tBot = 0; private tWorld = 0
  constructor(cfg: Cfg, readonly me: string, private fx: Fx, private net: Send | null, /** Meldungen je Sekunde */ public rate = 10) {
    this.mode = cfg.mode; this.lv = cfg.lv; this.host = cfg.host; this.ammo = GEAR[cfg.mode].mag; const n = [0, 0]
    this.units = cfg.seats.map(([id, name, t, b]) => newUnit(id, name, t, !!b, n[t]++, cfg.mode))
  }
  get hosting(): boolean { return this.host === this.me }
  unit(id: string): Unit | undefined { return this.units.find((u) => u.id === id) }
  get self(): Unit | undefined { return this.unit(this.me) }
  get score(): [number, number] { const s = scoreOf(this.units); return [s[0] + this.kept[0], s[1] + this.kept[1]] }
  /** Wer rechnet diese Figur? */ private owns(u: Unit): boolean { return u.id === this.me || (u.bot && this.hosting) }
  private slot(u: Unit): number { return this.units.filter((q) => q.team === u.team).indexOf(u) }

  step(dt: number, c: Ctl): void {
    dt = Math.min(0.05, dt); this.t += dt
    if (!this.over) { this.time = Math.max(0, this.time - dt); const s = this.score; if (this.time <= 0 || s[0] >= GOAL || s[1] >= GOAL) this.end() }
    const me = this.self; if (me) this.walk(me, c, dt)
    for (const u of this.units) {
      if (this.owns(u)) { if (revive(u, dt, this.slot(u), this.mode)) { if (u.id === this.me) { this.ammo = GEAR[this.mode].mag; this.loading = 0; this.vy = 0 } this.fx.back(u) } }
      else { if (u.safe > 0) u.safe -= dt; const a = this.aim.get(u.id); if (a) { const k = Math.min(1, dt * 12); if (Math.hypot(a.x - u.x, a.z - u.z) > 5) { u.x = a.x; u.z = a.z } u.x += (a.x - u.x) * k; u.y += (a.y - u.y) * k; u.z += (a.z - u.z) * k; u.h += Math.atan2(Math.sin(a.h - u.h), Math.cos(a.h - u.h)) * k } }
      if (u.bot && this.hosting && !this.over) { let b = this.brains.get(u.id); if (!b) this.brains.set(u.id, (b = newBrain())); const s = stepBot(u, b, this.units, this.mode, this.lv, dt); if (s) this.fire(u, s.dx, s.dy, s.dz) }
    }
    this.fly(dt); this.talk(dt)
  }
  private walk(u: Unit, c: Ctl, dt: number): void {
    const S = GEAR[this.mode]; u.h = c.h; u.p = c.p; this.cd -= dt
    if (this.loading > 0) { this.loading -= dt; if (this.loading <= 0) this.ammo = S.mag } else if (u.life > 0 && ((c.load && this.ammo < S.mag) || this.ammo <= 0)) { this.loading = S.reload; this.fx.load() }
    if (u.life <= 0) { u.v = 0; return }
    const l = Math.max(1, Math.hypot(c.f, c.s)), sp = (c.low ? 2.6 : c.run && c.f > 0 ? RUN : WALK), f = c.f / l, s = c.s / l, sn = Math.sin(c.h), cs = Math.cos(c.h), map = MAPS[this.mode]
    // rechts vom Blick (h = 0 schaut nach +z) ist −x
    const q = push(map, u.x + (sn * f - cs * s) * sp * dt, u.z + (cs * f + sn * s) * sp * dt, u.y); u.v = Math.min(sp, Math.hypot(q.x - u.x, q.z - u.z) / Math.max(1e-3, dt)); u.x = q.x; u.z = q.z; u.low = c.low
    const g = floorY(map, u.x, u.z, u.y); if (u.y <= g + 0.02 && this.vy <= 0) { u.y = g; this.vy = c.jump && !c.low ? JUMP : 0 } else this.vy -= G * dt; u.y = Math.max(g, u.y + this.vy * dt)
    if (c.fire && this.cd <= 0 && !this.over) { if (this.loading > 0 || this.ammo <= 0) { this.cd = 0.25; this.fx.dry(); return } this.cd = S.cd; this.ammo--; this.shots++; const e = S.spread * (u.v > 5.5 ? 2.2 : u.low ? 0.5 : 1), h = c.h + (Math.random() - 0.5) * 2 * e, p = c.p + (Math.random() - 0.5) * 2 * e; if (u.safe > 0) u.safe = 0; this.fire(u, Math.sin(h) * Math.cos(p), Math.sin(p), Math.cos(h) * Math.cos(p)) }
  }
  /** Schuss einer Figur, die hier gerechnet wird */
  private fire(u: Unit, dx: number, dy: number, dz: number): void { const y = u.y + (u.low ? EYE_LOW : EYE) - 0.04; this.net?.('s', { i: u.id, x: r2(u.x), y: r2(y), z: r2(u.z), a: Math.round(dx * 1e4) / 1e4, b: Math.round(dy * 1e4) / 1e4, c: Math.round(dz * 1e4) / 1e4 }); this.launch(u, u.x, y, u.z, dx, dy, dz, true) }
  private launch(u: Unit, x: number, y: number, z: number, dx: number, dy: number, dz: number, mine: boolean): void {
    const S = GEAR[this.mode]
    if (S.speed) { this.fx.shot(u, x, y, z, dx, dy, dz, 0); this.balls.push({ x, y, z, vx: dx * S.speed, vy: dy * S.speed, vz: dz * S.speed, t: u.team, by: u.id, mine, age: 0 }); return }
    const w = ray(MAPS[this.mode], x, y, z, dx, dy, dz, 90), b = this.first(x, y, z, dx, dy, dz, w?.t ?? 90, u.team); this.fx.shot(u, x, y, z, dx, dy, dz, b?.d ?? w?.t ?? 90)
    if (b) this.struck(b.u, u.id, x + dx * b.d, y + dy * b.d, z + dz * b.d, mine); else if (w) this.fx.splat(x + dx * w.t, y + dy * w.t, z + dz * w.t, w.nx, w.ny, w.nz, u.team)
  }
  private first(x: number, y: number, z: number, dx: number, dy: number, dz: number, max: number, t: Team): { u: Unit; d: number } | null { let o: { u: Unit; d: number } | null = null; for (const u of this.units) if (u.team !== t && u.life > 0) { const d = rayBody(x, y, z, dx, dy, dz, u.x, u.y, u.z, u.low); if (d > 0 && d < (o?.d ?? max)) o = { u, d } } return o }
  private fly(dt: number): void {
    const S = GEAR[this.mode]
    this.balls = this.balls.filter((b) => {
      b.age += dt; const l = Math.hypot(b.vx, b.vy, b.vz), dx = b.vx / l, dy = b.vy / l, dz = b.vz / l, L = l * dt, w = ray(MAPS[this.mode], b.x, b.y, b.z, dx, dy, dz, L), h = this.first(b.x, b.y, b.z, dx, dy, dz, w?.t ?? L, b.t)
      if (h) { this.struck(h.u, b.by, b.x + dx * h.d, b.y + dy * h.d, b.z + dz * h.d, b.mine); return false }
      if (w) { this.fx.splat(b.x + dx * w.t, b.y + dy * w.t, b.z + dz * w.t, w.nx, w.ny, w.nz, b.t); return false }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy -= S.grav * dt; return b.age < 3
    })
  }
  /** Getroffen: Der Schütze meldet es, entschieden wird beim Besitzer der getroffenen Figur */
  private struck(to: Unit, by: string, x: number, y: number, z: number, mine: boolean): void {
    const s = this.unit(by); this.fx.body(to, x, y, z, s?.team ?? (to.team ? 0 : 1)); if (!mine || this.over) return
    if (this.owns(to)) this.judge(to, by); else this.net?.('h', { to: to.id, by })
  }
  private judge(to: Unit, by: string): void { if (this.over) return; const was = to.life, s = this.unit(by), o = tag(s, to, this.mode); if (to.life === was) return; this.net?.('k', { to: to.id, by, l: to.life }); this.told(to, s, o) }
  private told(to: Unit, by: Unit | undefined, out: boolean): void { if (by?.id === this.me) { this.hits++; this.fx.tagged(to, out) } if (to.id === this.me) this.fx.hurt(to); if (out) this.fx.out(to, by) }
  private end(): void { this.over = true; this.balls = [] }

  // ── Netz ──
  private talk(dt: number): void {
    if (!this.net) return; const me = this.self; this.tPos += dt; this.tBot += dt; this.tWorld += dt
    if (me && this.tPos > 1 / this.rate) { this.tPos = 0; this.net('p', { i: me.id, x: r2(me.x), y: r2(me.y), z: r2(me.z), h: r2(me.h), p: r2(me.p), v: r2(me.v), w: me.low ? 1 : 0, l: me.life }) }
    if (this.hosting && this.tBot > 1 / Math.min(8, this.rate)) { this.tBot = 0; const b = this.units.filter((u) => u.bot).map((u) => [u.id, r2(u.x), r2(u.z), r2(u.h), r2(u.p), r2(u.v), u.low ? 1 : 0, u.life]); if (b.length) this.net('b', { b }) }
    if (this.hosting && this.tWorld > 2) { this.tWorld = 0; this.world() }
    if (!this.hosting) { // Gastgeber weg: der Mitspieler mit der kleinsten Kennung übernimmt
      const gone = (id: string) => this.t - (this.seen.get(id) ?? 0) > 6
      if (gone(this.host)) { const next = this.units.filter((u) => !u.bot && (u.id === this.me || !gone(u.id))).map((u) => u.id).sort()[0]; if (next === this.me) { const old = this.unit(this.host); if (old && !old.bot) this.drop(old); this.host = this.me; this.sub(0); this.sub(1); this.world() } }
    }
  }
  /** Stand der Runde an alle (auch für Nachzügler) */
  world(): void { this.net?.('w', { c: cfgOf(this.units, this.mode, this.lv, this.host), t: r2(this.time), o: this.over ? 1 : 0, s: this.units.map((u) => [u.id, u.tags, u.outs]), q: this.kept }) }
  private drop(u: Unit): void { this.kept[u.team] += u.tags; this.units.splice(this.units.indexOf(u), 1) }
  /** Für jemanden, der geht, springt ein Bot ein */
  private sub(t: Team): void { const n = [0, 1].map((k) => this.units.filter((u) => u.team === k).length); if (n[t] >= n[t ? 0 : 1]) return; const name = ['Ersatz', 'Joker', 'Reserve', 'Aushilfe'].find((q) => !this.units.some((u) => u.name === q)) ?? 'Ersatz'; this.units.push(newUnit(`e${Math.round(this.time * 10)}${t}`, name, t, true, n[t], this.mode)) }
  /** Jemand kommt dazu: nimmt den Platz eines Bots im schwächeren Team oder einen neuen */
  join(id: string, name: string): void {
    if (!this.hosting || this.unit(id) || this.units.length > 15) return
    const hum = [0, 1].map((t) => this.units.filter((u) => u.team === t && !u.bot).length), t = (hum[0] <= hum[1] ? 0 : 1) as Team, bot = this.units.find((u) => u.bot && u.team === t); if (bot) this.drop(bot)
    this.units.push(newUnit(id, name.slice(0, 24), t, false, this.units.filter((u) => u.team === t).length, this.mode)); this.seen.set(id, this.t); this.world()
  }
  leave(id: string): void { const u = this.unit(id); if (!u || u.bot || id === this.me) return; this.drop(u); if (id === this.host) this.seen.set(id, -99); else if (this.hosting) { this.sub(u.team); this.world() } }
  recv(e: string, p: Record<string, unknown>, from: string): void {
    this.seen.set(from, this.t); const u = this.unit(String(p.i ?? ''))
    if (e === 'p' && u && !u.bot && u.id === from && u.id !== this.me) this.place(u, num(p.x), num(p.y), num(p.z), num(p.h), num(p.p), num(p.v), !!p.w, num(p.l))
    else if (e === 'b' && from === this.host && !this.hosting && Array.isArray(p.b)) { for (const q of p.b as unknown[]) if (Array.isArray(q)) { const o = this.unit(String(q[0])); if (o?.bot) this.place(o, num(q[1]), 0, num(q[2]), num(q[3]), num(q[4]), num(q[5]), !!q[6], num(q[7])) } }
    else if (e === 's' && u && !this.owns(u) && u.life > 0) this.launch(u, num(p.x), num(p.y), num(p.z), num(p.a, 1), num(p.b, 1), num(p.c, 1), false)
    else if (e === 'h') { const o = this.unit(String(p.to)); if (o && this.owns(o)) this.judge(o, String(p.by)) }
    else if (e === 'k') { const o = this.unit(String(p.to)), by = this.unit(String(p.by)); if (o && !this.owns(o)) { const l = Math.max(0, num(p.l)), out = l === 0 && o.life > 0; o.life = l; if (out) { o.out = GEAR[this.mode].out; o.outs++; if (by) by.tags++ } this.told(o, by, out) } }
    else if (e === 'w') this.sync(p, from)
  }
  private place(u: Unit, x: number, y: number, z: number, h: number, p: number, v: number, low: boolean, life: number): void { if (u.life <= 0 && life > 0) { u.x = x; u.z = z; u.safe = 1.5; this.fx.back(u) } if (life > 0 || u.life <= 0) u.life = life; u.p = p; u.v = v; u.low = low; this.aim.set(u.id, { x, y, z, h }) }
  private sync(p: Record<string, unknown>, from: string): void {
    const c = readCfg(p.c); if (!c || c.host !== from || (this.hosting && from > this.me)) return; this.host = from
    this.units = c.seats.map(([id, name, t, b], i) => this.unit(id) ?? newUnit(id, name, t, !!b, i, this.mode))
    if (Array.isArray(p.s)) for (const q of p.s as unknown[]) if (Array.isArray(q)) { const u = this.unit(String(q[0])); if (u) { u.tags = num(q[1]); u.outs = num(q[2]) } }
    if (Array.isArray(p.q)) this.kept = [num(p.q[0]), num(p.q[1])]
    const t = num(p.t, TIME); if (Math.abs(t - this.time) > 1.2) this.time = t; if (p.o && !this.over) this.end()
  }
}
