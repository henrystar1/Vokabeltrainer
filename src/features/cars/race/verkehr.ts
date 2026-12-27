/** Verkehrsmodell (Update 221): Autos fahren auf festen Linien aus Geraden und Kreisbögen, halten Abstand nach Bremsweg, reservieren Kreuzungen (Vorfahrt nach Ankunft) und fahren an stehenden Hindernissen in einem weichen Bogen vorbei. Reine Rechnung, ohne three. */
import { chooseDir, chooseToward, fwd, headingOf, right, step, type TDir, type TNode } from './traffic'

/** Hier beginnt/endet die Kreuzung (Abstand von der Mitte) */
export const ECK = 16
/** Stück der Linie: Gerade (k = 0) oder Bogen (k = Krümmung, + = links herum) */
export interface Stueck { x: number; z: number; h: number; len: number; k: number; /** Kreuzung, auf der das Stück liegt */ kreuz?: string; /** Richtung davor und danach */ von?: TDir; nach?: TDir; spur?: number }
export interface Hindernis { x: number; z: number; h: number; v: number; len: number; wid: number; /** eigenes Objekt, damit niemand vor sich selbst bremst */ o?: object; /** steht wohl länger: man darf vorbeifahren */ fest?: boolean }
export interface Fahrt {
  l: Stueck[]; s: number; v: number; lane: number; node: TNode; dir: TDir; len: number; wid: number
  /** seitlicher Versatz (+ = links) und sein Ziel */ lat: number; ziel: number
  /** Abweichung von der Linie nach einem Stoß, wird langsam ausgeglichen */ ex: number; ez: number; eh: number
  wartet: number; /** wartet an der Kreuzung seit */ seit: number; res: string; /** wie lange stört ein festes Hindernis schon */ blockT: number; lenk: number; frei: number
}
type Ok = (a: TNode, b: TNode) => boolean
const PI = Math.PI, wrap = (a: number) => { while (a > PI) a -= PI * 2; while (a < -PI) a += PI * 2; return a }
export const punkt = (q: Stueck, a: number): { x: number; z: number; h: number } => {
  if (!q.k) return { x: q.x + Math.sin(q.h) * a, z: q.z + Math.cos(q.h) * a, h: q.h }
  const h = q.h + q.k * a, r = 1 / q.k // Mittelpunkt links (+x bei h = 0) im Abstand r
  return { x: q.x + (Math.cos(q.h) - Math.cos(h)) * r, z: q.z + (Math.sin(h) - Math.sin(q.h)) * r, h }
}
/** Lage eines Punkts zur Linie: Strecke entlang a (kann außerhalb 0…len liegen) und seitlich q (+ = links) */
export function lage(st: Stueck, x: number, z: number): { a: number; q: number } {
  if (!st.k) { const dx = x - st.x, dz = z - st.z, s = Math.sin(st.h), c = Math.cos(st.h); return { a: dx * s + dz * c, q: dx * c - dz * s } }
  const r = 1 / st.k, cx = st.x + Math.cos(st.h) * r, cz = st.z - Math.sin(st.h) * r, dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), t = st.k > 0 ? Math.atan2(dz, -dx) : Math.atan2(-dz, dx)
  return { a: wrap(t - st.h) / st.k, q: st.k > 0 ? r - d : d + r }
}
const spurP = (n: TNode, d: TDir, along: number, lane: number, P: number) => { const f = fwd(d), r = right(d); return { x: n.i * P + f[0] * along + r[0] * lane, z: n.j * P + f[1] * along + r[1] * lane } }
/** Stück über die Kreuzung n von Richtung d nach e */
export function kreuzung(n: TNode, d: TDir, e: TDir, lane: number, P: number): Stueck {
  const p = spurP(n, d, -ECK, lane, P), h = headingOf(d), t = (e - d + 4) % 4, b = { ...p, h, kreuz: `${n.i},${n.j}`, von: d, nach: e, spur: lane }
  // Richtung 0 = +z, 1 = +x: +x liegt links, also ist t = 1 links herum
  if (t === 0) return { ...b, len: ECK * 2, k: 0 }
  if (t === 1) { const r = ECK + lane; return { ...b, len: (r * PI) / 2, k: 1 / r } }
  if (t === 3) { const r = ECK - lane; return { ...b, len: (r * PI) / 2, k: -1 / r } }
  return { ...b, len: lane * PI, k: 1 / lane } // Sackgasse: wenden
}
export const gerade = (n: TNode, d: TDir, lane: number, P: number, von = ECK): Stueck => ({ ...spurP(n, d, von, lane, P), h: headingOf(d), len: P - ECK - von, k: 0 })
export function neueFahrt(n0: TNode, dir: TDir, lane: number, P: number, len: number, wid: number, v = 6, s = 0): Fahrt {
  return { l: [gerade(n0, dir, lane, P)], s, v, lane, node: step(n0, dir), dir, len, wid, lat: 0, ziel: 0, ex: 0, ez: 0, eh: 0, wartet: 0, seit: 0, res: '', blockT: 0, lenk: 0, frei: 0 }
}
/** Ort des Autos auf der Welt */
export function ort(f: Fahrt): { x: number; z: number; h: number } {
  const p = punkt(f.l[0], f.s); return { x: p.x + Math.cos(p.h) * f.lat + f.ex, z: p.z - Math.sin(p.h) * f.lat + f.ez, h: p.h + f.lenk + f.eh }
}
const RESTE = new Map<string, boolean>()
/** Kommen sich zwei Wege über dieselbe Kreuzung zu nahe? */
export function stoert(a: Stueck, b: Stueck): boolean {
  const key = [a.von, a.nach, a.spur, b.von, b.nach, b.spur].join(), c = RESTE.get(key); if (c !== undefined) return c
  let r = false
  if (!(a.von === b.von && Math.hypot(a.x - b.x, a.z - b.z) < 0.5)) for (let i = 0; i <= 14 && !r; i++) { const p = punkt(a, (a.len * i) / 14); for (let j = 0; j <= 14; j++) { const q = punkt(b, (b.len * j) / 14); if (Math.hypot(p.x - q.x, p.z - q.z) < 3) { r = true; break } } }
  RESTE.set(key, r); return r
}
interface Res { f: Fahrt; st: Stueck }

export class Verkehr {
  private kreuz = new Map<string, Res[]>(); private warte = new Map<string, Res[]>(); private P: number; private zeit = 0
  constructor(pitch: number) { this.P = pitch }
  uhr(dt: number): void { this.zeit += dt }
  /** Auto verschwindet: Vorfahrt freigeben */
  weg(f: Fahrt): void { for (const m of [this.kreuz, this.warte]) for (const [k, l] of m) { const r = l.filter((q) => q.f !== f); if (r.length) m.set(k, r); else m.delete(k) } f.res = '' }
  private plane(f: Fahrt, ok: Ok, ziel: TNode | undefined, pick?: () => number): void {
    const e = ziel ? chooseToward(f.node, f.dir, ziel, ok, pick) : chooseDir(f.node, f.dir, ok, pick)
    f.l.push(kreuzung(f.node, f.dir, e, f.lane, this.P), gerade(f.node, e, f.lane, this.P)); f.node = step(f.node, e); f.dir = e
  }
  /** Darf f über die Kreuzung? Trägt die Reservierung ein. */
  private darf(f: Fahrt, st: Stueck, stehtDavor: boolean, ausfahrtFrei: boolean): boolean {
    const k = st.kreuz!; if (f.res === k) return true
    const w = this.warte.get(k) ?? []; if (!w.some((q) => q.f === f)) { w.push({ f, st }); this.warte.set(k, w); f.seit = this.zeit }
    if (!ausfahrtFrei && !(stehtDavor && this.zeit - f.seit > 25)) return false
    const l = this.kreuz.get(k) ?? []; if (l.some((q) => stoert(st, q.st))) return false
    // wer schon länger an der Linie steht und mir in die Quere käme, ist zuerst dran
    if (w.some((q) => q.f !== f && q.f.seit < f.seit && this.zeit - q.f.seit > 2.5 && q.f.v < 1.5 && q.f.frei > this.zeit - 0.3 && stoert(st, q.st))) return false
    l.push({ f, st }); this.kreuz.set(k, l); this.warte.set(k, w.filter((q) => q.f !== f)); f.res = k; return true
  }
  /** Ein Schritt. `v0` = Wunschtempo, `halt` = sofort stehen bleiben */
  tick(f: Fahrt, dt: number, alle: readonly Hindernis[], ok: Ok, opt: { v0: number; halt?: boolean; ziel?: TNode; ich: object; pick?: () => number; /** Beschleunigung */ a?: number }): void {
    while (f.l.length < 4) this.plane(f, ok, opt.ziel, opt.pick)
    // Sperre auf dem geplanten Weg: neu planen, solange man noch davor ist
    { const i = f.l.findIndex((q) => q.kreuz); if (i >= 0 && f.res !== f.l[i].kreuz && (i > 0)) { const c = f.l[i], [ni, nj] = c.kreuz!.split(',').map(Number), n = { i: ni, j: nj }; if (!ok(n, step(n, c.nach!)) && [0, 1, 3].some((t) => ok(n, step(n, ((c.von! + t) % 4) as TDir)))) { f.l = f.l.slice(0, i); f.node = n; f.dir = c.von!; while (f.l.length < 4) this.plane(f, ok, opt.ziel, opt.pick) } } }
    const L = f.len / 2, sicht = 30 + f.v * 2.2; let gap = 1e9, vv = 0, fest: { o: Hindernis; q: number; a: number } | null = null, kv = opt.v0
    // Hindernisse auf der eigenen Linie voraus
    let vor = -f.s; const near = alle.filter((o) => o.o !== opt.ich && Math.abs(o.x - f.l[0].x) < 190 && Math.abs(o.z - f.l[0].z) < 190), quer: Array<{ a: number; q: number; w: number; v: number; o: Hindernis }> = []
    for (let i = 0; i < Math.min(4, f.l.length) && vor < sicht; i++) {
      const st = f.l[i]; if (st.k) kv = Math.min(kv, Math.sqrt((3.4 / Math.abs(st.k)) + 2 * 3.2 * Math.max(0, vor - 1))) // Kurve: rechtzeitig langsamer
      for (const o of near) {
        const p = lage(st, o.x, o.z); if (p.a < (i ? 0 : f.s - L - 1) || p.a > st.len) continue
        const dh = o.h - (st.h + st.k * p.a), c = Math.cos(dh), s = Math.abs(Math.sin(dh)), el = (Math.abs(c) * o.len + s * o.wid) / 2, ew = (Math.abs(c) * o.wid + s * o.len) / 2, a = vor + p.a
        if (!st.k || i === 0) quer.push({ a, q: p.q, w: ew, v: o.v * c, o })
        if (a <= 0) continue
        if (Math.abs(p.q - (i === 0 ? f.lat : f.ziel)) > ew + f.wid / 2 + 0.3) continue
        const g = a - el - L; if (g < -Math.max(1.5, L)) continue; if (g < gap) { gap = g; vv = Math.max(0, o.v * c); fest = o.fest && Math.abs(o.v) < 1 ? { o, q: p.q, a } : null }
      }
      vor += st.len
    }
    const hindernis = gap
    // Kreuzung: Vorfahrt holen oder an der Linie halten
    { let d = -f.s; for (let i = 0; i < f.l.length; i++) { const st = f.l[i]; if (st.kreuz && i > 0) { const D = d - L, brems = (f.v * f.v) / 6 + 7; if (D < brems && f.res !== st.kreuz) { const aus = f.l[i + 1], eng = !!aus && near.some((o) => { const p = lage(aus, o.x, o.z); return p.a > -2 && p.a < f.len + o.len / 2 + 3 && Math.abs(p.q) < 1.8 && Math.abs(o.v) < 2 }); if (hindernis > D - 0.5) f.frei = this.zeit; if (hindernis < D - 0.5 || !this.darf(f, st, f.v < 0.5 && D < 4, !eng)) { const g = Math.max(0, D - 0.6); if (g < gap) { gap = g; vv = 0; fest = null } } } break } d += st.len } }
    // Vorbeifahren: steht etwas Festes im Weg, weicher Bogen zur freien Seite
    const st0 = f.l[0], rest = st0.len - f.s
    if (fest && gap < 12) f.blockT += dt; else if (!fest) f.blockT = 0
    const platz = (z: number, bis: number, gegen: number) => quer.every((o) => { const nah = o.a > -L - 3 && o.a < bis, w = o.w + f.wid / 2 + 0.35; if (Math.abs(o.q - z) > w) return true; return !(nah || (o.v < -1 && o.a > 0 && o.a < gegen)) })
    if (fest && f.blockT > 1.4 && !st0.k && f.v < 6) { const w = (fest.o.wid + f.wid) / 2 + 0.75, wahl = [fest.q + w, fest.q - w].filter((z) => z < f.lane + 8.4 && z > f.lane - 10.6 && platz(z, fest!.a + 9, z > f.lane - 1.2 ? 55 : 0)).sort((a, b) => Math.abs(a) - Math.abs(b)); if (wahl.length) { f.ziel = wahl[0]; f.blockT = 0 } }
    else if (f.ziel && f.v > 0.3 && platz(0, 8, 0) && Math.abs(f.lat - f.ziel) < 0.4) f.ziel = 0
    if (f.ziel && rest < 10 && !fest && platz(0, rest, 0)) f.ziel = 0
    // Tempo (Abstand wächst mit Tempo und Annäherung)
    const v0 = Math.max(0.1, Math.min(opt.v0, kv, f.ziel || Math.abs(f.lat) > 0.3 ? 7 : 99)), amax = opt.a ?? 2.6, soll = (fest && !f.ziel ? 6.8 : 1.9) + f.v * 1.1 + Math.max(0, (f.v * (f.v - vv)) / 6.4)
    let a = amax * (1 - (f.v / v0) ** 4); a = Math.max(a, -5); if (gap < 1e8) a = Math.min(a, amax * (1 - (f.v / v0) ** 4 - (soll / Math.max(0.15, gap)) ** 2)); if (opt.halt) a = -26
    if (f.ziel && Math.abs(f.lat - f.ziel) > 0.5 && gap > 0.6) a = Math.max(a, f.v < 2.4 ? 1.2 : 0) // im Bogen anfahren
    f.v = Math.max(0, f.v + Math.max(gap < 1 ? -26 : -10, a) * dt); if (gap <= 0.25) f.v = 0
    let weg = Math.min(f.v * dt, Math.max(0, gap))
    // zu dicht aufgefahren: ein Stück zurücksetzen, wenn hinten frei ist
    if (fest && gap < (f.ziel ? 1 : 4.5) && f.v < 0.3 && f.blockT > 2.5 && f.s > 2 && !opt.halt && quer.every((o) => o.a > 0 || o.a < -L - 7 || Math.abs(o.q - f.lat) > o.w + f.wid / 2 + 0.3)) { weg = -1.4 * dt; f.v = 0 }
    f.s += weg
    // seitlich weich: höchstens so schräg, wie ein Auto lenken kann
    { const d = f.ziel - f.lat, m = Math.abs(weg) * 0.5, dl = Math.max(-m, Math.min(m, d * Math.min(1, Math.abs(weg) * 0.5))); f.lat += dl; const w = weg > 1e-4 ? Math.atan2(dl, weg) : f.lenk; f.lenk += (w - f.lenk) * Math.min(1, Math.abs(weg) * 0.6) }
    const e = Math.hypot(f.ex, f.ez); if (e > 0.001 && weg > 0) { const k = Math.max(0, 1 - Math.min(1, (weg * 0.3) / e)); f.ex *= k; f.ez *= k } else if (e <= 0.001) f.ex = f.ez = 0
    f.eh *= Math.max(0, 1 - weg * 0.35)
    while (f.s >= f.l[0].len) { f.s -= f.l[0].len; f.l.shift(); while (f.l.length < 4) this.plane(f, ok, opt.ziel, opt.pick) }
    if (f.res && !f.l[0].kreuz && f.s > L + 1 && !f.l.slice(0, 1).some((q) => q.kreuz === f.res)) { const k = f.res, l = (this.kreuz.get(k) ?? []).filter((q) => q.f !== f), naechste = f.l.find((q) => q.kreuz)?.kreuz; if (naechste !== k) { f.res = ''; if (l.length) this.kreuz.set(k, l); else this.kreuz.delete(k) } }
    f.wartet = f.v < 0.3 ? f.wartet + dt : 0
  }
  /** Lenkeinschlag für die Vorderräder */
  static lenkung(f: Fahrt): number { return Math.max(-0.6, Math.min(0.6, Math.atan(2.8 * (f.l[0].k || 0)) * 1.15 + f.lenk * 1.4)) }
}
