/** Regeln der Paintball- und Lasertag-Halle: Feld, Hindernisse, Bewegung, Treffer, Bots. Ohne three.js und ohne React (Tests in arena.test.ts). */
export type Mode = 'paintball' | 'lasertag'
export type Team = 0 | 1
export type Level = 'leicht' | 'mittel' | 'schwer'
/** Halbe Feldgröße (m) */
export const HX = 24, HZ = 15
export const R = 0.4, EYE = 1.62, EYE_LOW = 1.05
export type ObKind = 'box' | 'zyl' | 'kegel' | 'wurst' | 'wand' | 'saeule' | 'tor'
/** Hindernis: w (x), d (z), h; runde Formen haben w = Durchmesser */
export interface Ob { k: ObKind; x: number; z: number; w: number; d: number; h: number; c: 0 | 1 | 2 }
const mirror = (l: Array<Omit<Ob, 'c'> & { c?: 2 }>): Ob[] => l.flatMap((o): Ob[] => (o.x === 0 && o.z === 0 ? [{ ...o, c: 2 }] : [{ ...o, c: o.c ?? (o.x < 0 ? 0 : 1) }, { ...o, x: -o.x, z: -o.z, c: o.c ?? (o.x < 0 ? 1 : 0) }]))
/** Beide Seiten sind genau gleich (um die Mitte gedreht) */
export const MAPS: Record<Mode, readonly Ob[]> = {
  paintball: mirror([
    { k: 'zyl', x: 0, z: 0, w: 2.6, d: 2.6, h: 3.4 }, { k: 'wurst', x: -5.4, z: -5.2, w: 5, d: 1.1, h: 1.15 }, { k: 'box', x: -5.2, z: 3.4, w: 1.6, d: 2.4, h: 1.9 }, { k: 'kegel', x: -9.6, z: -1.2, w: 2, d: 2, h: 2.3 }, { k: 'zyl', x: -10.4, z: 7.6, w: 1.7, d: 1.7, h: 2 }, { k: 'box', x: -11, z: -8.8, w: 2.6, d: 1.4, h: 1.7 }, { k: 'wurst', x: -14.4, z: 2.6, w: 1.1, d: 4.4, h: 1.15 }, { k: 'kegel', x: -15, z: -4.8, w: 1.7, d: 1.7, h: 2 }, { k: 'zyl', x: -2.2, z: 10.6, w: 1.6, d: 1.6, h: 2 }, { k: 'box', x: -17.6, z: 9.8, w: 1.4, d: 2.6, h: 1.8 }, { k: 'wurst', x: -4.6, z: -11.4, w: 3.4, d: 1.1, h: 1.15 },
  ]),
  lasertag: mirror([
    { k: 'saeule', x: 0, z: 0, w: 2.2, d: 2.2, h: 5 }, { k: 'wand', x: -4.4, z: -3.8, w: 0.5, d: 5.4, h: 2.8 }, { k: 'wand', x: -7.2, z: 3.2, w: 5.4, d: 0.5, h: 2.8 }, { k: 'box', x: -1.8, z: 6.6, w: 2.4, d: 1.4, h: 1.3 }, { k: 'wand', x: -10.6, z: -5.4, w: 0.5, d: 6.2, h: 2.8 }, { k: 'box', x: -8, z: -11, w: 1.6, d: 1.6, h: 1.5 }, { k: 'wand', x: -13.4, z: 7.4, w: 0.5, d: 5.6, h: 2.8 }, { k: 'saeule', x: -8.4, z: 9.6, w: 1.4, d: 1.4, h: 5 }, { k: 'box', x: -14.6, z: 0.4, w: 1.5, d: 2.8, h: 1.3 }, { k: 'wand', x: -17, z: -8.6, w: 3.8, d: 0.5, h: 2.8 }, { k: 'wand', x: -2.6, z: 11.6, w: 0.5, d: 4.2, h: 2.8 },
  ]),
}
const round = (o: Ob) => o.k === 'zyl' || o.k === 'kegel' || o.k === 'saeule'
/** Startplätze: Team 0 links, Team 1 rechts */
export const spawnAt = (t: Team, i: number): { x: number; z: number; h: number } => { const z = [0, -4, 4, -8, 8, -11, 11][((i % 7) + 7) % 7]; return t ? { x: HX - 1.6, z: -z, h: -Math.PI / 2 } : { x: -HX + 1.6, z, h: Math.PI / 2 } }

/** Kreis gegen Hindernisse und Bande schieben; auf einem Hindernis (Füße `y` über der Kante) steht man frei */
export function push(map: readonly Ob[], x: number, z: number, y = 0, r = R): { x: number; z: number } {
  for (let it = 0; it < 3; it++) for (const o of map) {
    if (y >= o.h - 0.05) continue
    if (round(o)) { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), m = o.w / 2 + r; if (d < m) { const k = d > 1e-4 ? m / d : 1; x = o.x + (d > 1e-4 ? dx * k : m); z = o.z + dz * k } }
    else { const px = Math.abs(x - o.x) - o.w / 2 - r, pz = Math.abs(z - o.z) - o.d / 2 - r; if (px < 0 && pz < 0) { if (px > pz) x -= px * Math.sign(x - o.x || 1); else z -= pz * Math.sign(z - o.z || 1) } }
  }
  return { x: Math.max(-HX + r, Math.min(HX - r, x)), z: Math.max(-HZ + r, Math.min(HZ - r, z)) }
}
/** Höhe unter den Füßen (niedrige Hindernisse kann man bespringen) */
export function floorY(map: readonly Ob[], x: number, z: number, y: number): number { let g = 0; for (const o of map) if (o.k !== 'kegel' && y >= o.h - 0.08 && (round(o) ? Math.hypot(x - o.x, z - o.z) < o.w / 2 + 0.15 : Math.abs(x - o.x) < o.w / 2 + 0.15 && Math.abs(z - o.z) < o.d / 2 + 0.15)) g = Math.max(g, o.h); return g }

export interface Hit { t: number; nx: number; ny: number; nz: number }
/** Strahl gegen Feld und Hindernisse (Richtung normiert): nächster Treffer oder null */
export function ray(map: readonly Ob[], x: number, y: number, z: number, dx: number, dy: number, dz: number, max: number): Hit | null {
  let best: Hit | null = null
  const put = (t: number, nx: number, ny: number, nz: number) => { if (t > 1e-3 && t <= (best?.t ?? max)) best = { t, nx, ny, nz } }
  if (dy < 0) put(-y / dy, 0, 1, 0)
  if (dx) put(((dx > 0 ? HX : -HX) - x) / dx, -Math.sign(dx), 0, 0); if (dz) put(((dz > 0 ? HZ : -HZ) - z) / dz, 0, 0, -Math.sign(dz))
  for (const o of map) {
    if (round(o)) {
      // Kegel: Radius nimmt nach oben ab; Zylinder: k = 0
      const r0 = o.w / 2, k = o.k === 'kegel' ? (r0 * 0.75) / o.h : 0, ox = x - o.x, oz = z - o.z, ry = r0 - k * y, a = dx * dx + dz * dz - k * k * dy * dy, b = ox * dx + oz * dz + ry * k * dy, c = ox * ox + oz * oz - ry * ry
      if (Math.abs(a) > 1e-9) { const q = b * b - a * c; if (q >= 0) { const t = (-b - Math.sqrt(q)) / a, h = y + dy * t; if (t > 0 && h >= 0 && h <= o.h) { const nx = ox + dx * t, nz = oz + dz * t, l = Math.hypot(nx, nz) || 1; put(t, nx / l, k, nz / l) } } }
      if (dy < 0 && y > o.h) { const t = (o.h - y) / dy, rt = r0 - k * o.h; if (Math.hypot(ox + dx * t, oz + dz * t) < rt) put(t, 0, 1, 0) }
    } else {
      let t0 = 0, t1 = max, ax = 0, sg = 0; const p = [x - o.x, y - o.h / 2, z - o.z], d = [dx, dy, dz], e = [o.w / 2, o.h / 2, o.d / 2]; let ok = true
      for (let i = 0; i < 3 && ok; i++) { if (Math.abs(d[i]) < 1e-9) { if (Math.abs(p[i]) > e[i]) ok = false; continue } let a = (-e[i] - p[i]) / d[i], b = (e[i] - p[i]) / d[i], s = -1; if (a > b) { const q = a; a = b; b = q; s = 1 } if (a > t0) { t0 = a; ax = i; sg = s } if (b < t1) t1 = b; if (t0 > t1) ok = false }
      if (ok && t0 > 0) put(t0, ax === 0 ? sg : 0, ax === 1 ? sg : 0, ax === 2 ? sg : 0)
    }
  }
  return best
}
/** Trifft der Strahl eine Figur (Zylinder)? Entfernung oder −1 */
export function rayBody(x: number, y: number, z: number, dx: number, dy: number, dz: number, bx: number, by: number, bz: number, low: boolean, r = 0.42): number {
  const ox = x - bx, oz = z - bz, a = dx * dx + dz * dz, b = ox * dx + oz * dz, c = ox * ox + oz * oz - r * r, q = b * b - a * c; if (a < 1e-9 || q < 0) return -1
  const t = (-b - Math.sqrt(q)) / a, h = y + dy * t - by; return t > 0 && h > 0 && h < (low ? 1.25 : 1.82) ? t : -1
}
export const sees = (map: readonly Ob[], ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean => { const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz); return l < 0.01 || !ray(map, ax, ay, az, dx / l, dy / l, dz / l, l - 0.05) }

/** Ausrüstung der Halle: Marker (Farbkugeln fliegen im Bogen) und Laser-Phaser (sofort, dafür Hitze) */
export const GEAR = {
  paintball: { name: 'Marker', cd: 0.13, mag: 40, reload: 1.5, speed: 62, grav: 7, lives: 1, out: 4, spread: 0.012 },
  lasertag: { name: 'Phaser', cd: 0.2, mag: 24, reload: 1.1, speed: 0, grav: 0, lives: 3, out: 4, spread: 0.002 },
} as const
export const GOAL = 25, TIME = 300, WALK = 5, RUN = 7.2, JUMP = 5.4, G = 15

export interface Unit { id: string; name: string; team: Team; bot: boolean; x: number; y: number; z: number; h: number; p: number; v: number; low: boolean; /** Leben; 0 = draußen */ life: number; /** Zeit bis zur Rückkehr */ out: number; /** kurz unverwundbar nach der Rückkehr */ safe: number; tags: number; outs: number }
export const newUnit = (id: string, name: string, team: Team, bot: boolean, i: number, mode: Mode): Unit => { const s = spawnAt(team, i); return { id, name, team, bot, x: s.x, y: 0, z: s.z, h: s.h, p: 0, v: 0, low: false, life: GEAR[mode].lives, out: 0, safe: 2, tags: 0, outs: 0 } }
/** Treffer verbuchen; true, wenn der Getroffene ausscheidet */
export function tag(by: Unit | undefined, to: Unit, mode: Mode): boolean {
  if (to.life <= 0 || to.safe > 0 || by?.team === to.team) return false
  to.life--; if (to.life > 0) return false
  to.out = GEAR[mode].out; to.outs++; if (by) by.tags++; return true
}
/** Ausgeschiedene kommen nach ein paar Sekunden an ihrer Basis zurück; true in dem Moment */
export function revive(u: Unit, dt: number, i: number, mode: Mode): boolean {
  if (u.safe > 0) u.safe -= dt
  if (u.life > 0) return false
  u.out -= dt; if (u.out > 0) return false
  const s = spawnAt(u.team, i); Object.assign(u, { x: s.x, y: 0, z: s.z, h: s.h, p: 0, v: 0, low: false, life: GEAR[mode].lives, out: 0, safe: 2 }); return true
}
export const scoreOf = (l: Iterable<Unit>): [number, number] => { const s: [number, number] = [0, 0]; for (const u of l) s[u.team] += u.tags; return s }

// ── Wegfindung: Raster von einem Meter ──
const GW = HX * 2, GH = HZ * 2, cell = (x: number, z: number) => Math.max(0, Math.min(GW - 1, Math.floor(x + HX))) + Math.max(0, Math.min(GH - 1, Math.floor(z + HZ))) * GW
const grids = new Map<Mode, Uint8Array>()
export const gridOf = (mode: Mode): Uint8Array => { let g = grids.get(mode); if (!g) { g = new Uint8Array(GW * GH); for (let i = 0; i < g.length; i++) { const x = (i % GW) - HX + 0.5, z = Math.floor(i / GW) - HZ + 0.5, q = push(MAPS[mode], x, z, 0, 0.5); g[i] = Math.hypot(q.x - x, q.z - z) > 0.02 ? 1 : 0 } grids.set(mode, g) } return g }
/** Nächster Wegpunkt zum Ziel (Breitensuche vom Ziel aus) */
export function path(mode: Mode, ax: number, az: number, bx: number, bz: number): Array<{ x: number; z: number }> {
  const g = gridOf(mode), s = cell(ax, az), e = cell(bx, bz), prev = new Int32Array(GW * GH).fill(-1), q = [e]; prev[e] = e
  for (let i = 0; i < q.length && prev[s] < 0; i++) { const c = q[i], x = c % GW, y = Math.floor(c / GW); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue; const n = ny * GW + nx; if (prev[n] >= 0 || (g[n] && n !== s) || (dx && dy && (g[y * GW + nx] || g[ny * GW + x]))) continue; prev[n] = c; q.push(n) } }
  const out: Array<{ x: number; z: number }> = []; if (prev[s] < 0) return [{ x: bx, z: bz }]
  for (let c = s, n = 0; c !== e && n < 400; n++) { c = prev[c]; out.push({ x: (c % GW) - HX + 0.5, z: Math.floor(c / GW) - HZ + 0.5 }) }
  out.push({ x: bx, z: bz }); return out
}

export interface Brain { goal: { x: number; z: number } | null; way: Array<{ x: number; z: number }>; think: number; aim: number; cd: number; burst: number; foe: string; side: number; ammo: number; load: number }
export const newBrain = (): Brain => ({ goal: null, way: [], think: 0, aim: 0, cd: 1, burst: 0, foe: '', side: 1, ammo: 30, load: 0 })
export const SKILL: Record<Level, { react: number; err: number; speed: number; burst: number; pause: number }> = { leicht: { react: 0.95, err: 0.085, speed: 3.4, burst: 2, pause: 1.5 }, mittel: { react: 0.55, err: 0.045, speed: 4.3, burst: 3, pause: 0.95 }, schwer: { react: 0.28, err: 0.022, speed: 5.2, burst: 5, pause: 0.55 } }
const wrap = (a: number) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }
/** Ein Schritt für einen Bot: sucht Deckung nahe am Gegner, schießt kurze Salven, weicht seitlich aus. Gibt die Schussrichtung zurück, wenn er schießt. */
export function stepBot(u: Unit, b: Brain, all: readonly Unit[], mode: Mode, lv: Level, dt: number, rnd: () => number = Math.random): { dx: number; dy: number; dz: number } | null {
  if (u.life <= 0) { b.goal = null; b.foe = ''; b.aim = 0; b.ammo = GEAR[mode].mag; return null }
  const map = MAPS[mode], S = SKILL[lv], eye = u.y + (u.low ? EYE_LOW : EYE)
  let foe: Unit | null = null, fd = 1e9
  for (const o of all) { if (o.team === u.team || o.life <= 0) continue; const d = Math.hypot(o.x - u.x, o.z - u.z); if (d < fd && (d < 5 || Math.abs(wrap(Math.atan2(o.x - u.x, o.z - u.z) - u.h)) < 1.25) && sees(map, u.x, eye, u.z, o.x, o.y + (o.low ? 0.8 : 1.2), o.z)) { foe = o; fd = d } }
  if (foe && foe.id === b.foe) b.aim += dt; else { b.aim = 0; b.foe = foe?.id ?? '' }
  b.think -= dt; if (b.load > 0) { b.load -= dt; if (b.load <= 0) b.ammo = GEAR[mode].mag }
  if (b.think <= 0 || !b.goal) {
    b.think = 1.6 + rnd() * 2.2; b.side = rnd() < 0.5 ? -1 : 1
    const near = all.filter((o) => o.team !== u.team && o.life > 0).sort((p, q) => Math.hypot(p.x - u.x, p.z - u.z) - Math.hypot(q.x - u.x, q.z - u.z))[0], f = u.team ? -1 : 1
    // Deckung hinter einem Hindernis (vom Gegner aus gesehen), das ein Stück weiter vorn liegt
    const list = map.map((o) => { const tx = near?.x ?? HX * f, tz = near?.z ?? 0, a = Math.atan2(o.x - tx, o.z - tz), r = Math.max(o.w, o.d) / 2 + 0.8, x = o.x + Math.sin(a) * r, z = o.z + Math.cos(a) * r; return { x, z, s: Math.abs(Math.hypot(x - tx, z - tz) - 9) + Math.hypot(x - u.x, z - u.z) * 0.45 + rnd() * 6 } }).sort((p, q) => p.s - q.s), g = list[0]
    b.goal = push(map, g.x, g.z, 0, 0.5); b.way = path(mode, u.x, u.z, b.goal.x, b.goal.z)
  }
  // Laufen: zum Ziel, im Gefecht seitlich pendeln
  let mx = 0, mz = 0; while (b.way.length && Math.hypot(b.way[0].x - u.x, b.way[0].z - u.z) < 0.55) b.way.shift()
  if (b.way.length) { const w = b.way[0], l = Math.hypot(w.x - u.x, w.z - u.z) || 1; mx = (w.x - u.x) / l; mz = (w.z - u.z) / l }
  if (foe && fd < 16) { const a = Math.atan2(foe.x - u.x, foe.z - u.z) + (Math.PI / 2) * b.side, k = b.way.length ? 0.45 : 0.8; mx = mx * (1 - k) + Math.sin(a) * k; mz = mz * (1 - k) + Math.cos(a) * k }
  for (const o of all) if (o !== u && o.life > 0) { const d = Math.hypot(o.x - u.x, o.z - u.z); if (d < 1.1 && d > 0.01) { mx += ((u.x - o.x) / d) * 0.8; mz += ((u.z - o.z) / d) * 0.8 } }
  const ml = Math.hypot(mx, mz), sp = ml > 0.15 ? S.speed * (foe ? 0.7 : 1) : 0; u.low = !!foe && !b.way.length && fd > 6
  if (sp) { const q = push(map, u.x + (mx / ml) * sp * (u.low ? 0.5 : 1) * dt, u.z + (mz / ml) * sp * (u.low ? 0.5 : 1) * dt, u.y); if (Math.hypot(q.x - u.x, q.z - u.z) < sp * dt * 0.2) b.side = -b.side; u.x = q.x; u.z = q.z } u.v = sp
  const want = foe ? Math.atan2(foe.x - u.x, foe.z - u.z) : sp ? Math.atan2(mx, mz) : u.h, tp = foe ? Math.atan2(foe.y + (foe.low ? 0.7 : 1.15) - eye + (mode === 'paintball' ? (GEAR.paintball.grav * (fd / GEAR.paintball.speed) ** 2) / 2 : 0), fd) : 0
  u.h = wrap(u.h + Math.max(-7 * dt, Math.min(7 * dt, wrap(want - u.h)))); u.p += (tp - u.p) * Math.min(1, dt * 9)
  b.cd -= dt
  if (!foe || b.aim < S.react || b.cd > 0 || b.load > 0 || Math.abs(wrap(want - u.h)) > 0.2) return null
  if (--b.ammo <= 0) b.load = GEAR[mode].reload
  b.burst++; if (b.burst >= S.burst) { b.burst = 0; b.cd = S.pause * (0.7 + rnd() * 0.7) } else b.cd = GEAR[mode].cd * 1.25
  const e = S.err * (1 + foe.v * 0.09), h = want + (rnd() + rnd() - 1) * e, p = tp + (rnd() + rnd() - 1) * e * 0.7
  return { dx: Math.sin(h) * Math.cos(p), dy: Math.sin(p), dz: Math.cos(h) * Math.cos(p) }
}
export const BOT_NAMES = ['Klecks', 'Blitz', 'Pixel', 'Turbo', 'Fussel', 'Zisch', 'Kiwi', 'Rakete', 'Nano', 'Wirbel']
/** Teams auffüllen: Menschen gleichmäßig verteilen, dann Bots bis zur Teamgröße */
export function teamsFor(humans: ReadonlyArray<{ id: string; name: string }>, size: number, mode: Mode): Unit[] {
  const out: Unit[] = [], n = [0, 0]
  for (const h of [...humans].sort((a, b) => (a.id < b.id ? -1 : 1)).slice(0, size * 2)) { const t: Team = n[0] <= n[1] ? 0 : 1; out.push(newUnit(h.id, h.name, t, false, n[t]++, mode)) }
  let k = 0; for (const t of [0, 1] as const) while (n[t] < size) out.push(newUnit(`b${k}`, BOT_NAMES[k++ % BOT_NAMES.length], t, true, n[t]++, mode))
  return out
}
