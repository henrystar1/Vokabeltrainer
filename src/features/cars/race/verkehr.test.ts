import { describe, expect, it } from 'vitest'
import { TRAFFIC, step, type TNode, type TDir } from './traffic'
import { Verkehr, kreuzung, lage, neueFahrt, ort, punkt, type Fahrt, type Hindernis } from './verkehr'

const P = 120, K = 3, ok = (_a: TNode, b: TNode) => Math.abs(b.i) <= K && Math.abs(b.j) <= K
const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647
/** überlappen sich zwei Autos (Rechtecke)? liefert die Tiefe */
const tief = (a: Hindernis, b: Hindernis) => { let m = 1e9; for (const q of [a, b]) for (const h of [q.h, q.h + Math.PI / 2]) { const ux = Math.sin(h), uz = Math.cos(h), e = (o: Hindernis) => (Math.abs(Math.sin(o.h) * ux + Math.cos(o.h) * uz) * o.len + Math.abs(Math.cos(o.h) * ux - Math.sin(o.h) * uz) * o.wid) / 2; m = Math.min(m, e(a) + e(b) - Math.abs((b.x - a.x) * ux + (b.z - a.z) * uz)) } return m }
function lauf(n: number, sek: number, extra: Hindernis[] = [], seed = 5) {
  const R = rng(seed), V = new Verkehr(P), l: Fahrt[] = [], h: Hindernis[] = [], weg = new Map<Fahrt, number>()
  while (l.length < n) { const n0 = { i: Math.floor(R() * 5) - 2, j: Math.floor(R() * 5) - 2 }, d = Math.floor(R() * 4) as TDir; if (!ok(n0, step(n0, d))) continue; const f = neueFahrt(n0, d, [7.4, 7.4, 3.4][l.length % 3], P, l.length % 9 ? 4.6 : 11, l.length % 9 ? 1.95 : 2.5, 6, R() * 70), p = ort(f); if (l.some((q) => Math.hypot(ort(q).x - p.x, ort(q).z - p.z) < 16)) continue; l.push(f); h.push({ ...p, v: 6, len: f.len, wid: f.wid, o: f }); weg.set(f, 0) }
  let max = 0, dreh = 0, lang = 0; const dt = 1 / 30, alt = h.map((q) => q.h)
  for (let t = 0; t < sek; t += dt) {
    V.uhr(dt); l.forEach((f, i) => { V.tick(f, dt, [...h, ...extra], ok, { v0: f.lane < 5 ? 20 : 12, ich: f, pick: R }); const p = ort(f); weg.set(f, weg.get(f)! + f.v * dt); let d = p.h - alt[i]; d = Math.atan2(Math.sin(d), Math.cos(d)); dreh = Math.max(dreh, Math.abs(d) / dt); alt[i] = p.h; Object.assign(h[i], p, { v: f.v }); lang = Math.max(lang, f.wartet) })
    if (t > 3) for (let i = 0; i < h.length; i++) { for (let j = i + 1; j < h.length; j++) if (Math.abs(h[i].x - h[j].x) < 14 && Math.abs(h[i].z - h[j].z) < 14) max = Math.max(max, tief(h[i], h[j])); for (const e of extra) max = Math.max(max, tief(h[i], e)) }
  }
  return { max, dreh, lang, schnitt: [...weg.values()].reduce((a, b) => a + b, 0) / n / sek, min: Math.min(...weg.values()) }
}
describe('Update 221: Verkehrsmodell', () => {
  it('Bögen schließen glatt an die Spuren an', () => {
    for (const d of [0, 1, 2, 3] as TDir[]) for (const t of [0, 1, 3]) { const e = ((d + t) % 4) as TDir, st = kreuzung({ i: 1, j: -1 }, d, e, 7.4, P), p = punkt(st, st.len), a = kreuzung({ i: 1, j: -1 }, e, e, 7.4, P), q = lage(a, p.x, p.z); expect(Math.abs(q.q)).toBeLessThan(0.01); expect(Math.cos(p.h - a.h)).toBeCloseTo(1); const m = punkt(st, st.len * 0.4), g = lage(st, m.x, m.z); expect(g.a).toBeCloseTo(st.len * 0.4); expect(g.q).toBeCloseTo(0) }
    expect(TRAFFIC.lane).toBe(6)
  })
  it('36 Autos fahren 6 Minuten, ohne ineinander zu fahren, ruckartig zu lenken oder festzustecken', () => {
    for (const s of [5, 77]) { const r = lauf(36, 360, [], s); expect(r.max).toBeLessThan(0.15); expect(r.dreh).toBeLessThan(1.3); expect(r.schnitt).toBeGreaterThan(4); expect(r.lang).toBeLessThan(60); expect(r.min).toBeGreaterThan(300) }
  }, 60000)
  it('fährt um ein parkendes Auto herum', () => {
    const V = new Verkehr(P), f = neueFahrt({ i: 0, j: 0 }, 0, 7.4, P, 4.6, 1.95), auto: Hindernis = { x: -7.4, z: 60, h: 0, v: 0, len: 4.6, wid: 2, fest: true }; let t = 0
    for (; t < 40 && ort(f).z < 85; t += 1 / 30) { V.uhr(1 / 30); V.tick(f, 1 / 30, [auto], ok, { v0: 12, ich: f }); expect(tief({ ...ort(f), v: 0, len: 4.6, wid: 1.95 }, auto)).toBeLessThan(0.05) } expect(t).toBeLessThan(25)
  })
  it('bremst für Fußgänger und Gegenverkehr in der eigenen Spur', () => {
    const V = new Verkehr(P), f = neueFahrt({ i: 0, j: 0 }, 0, 7.4, P, 4.6, 1.95, 12), m: Hindernis = { x: -7.4, z: 50, h: 1, v: 0, len: 0.8, wid: 0.8 }; for (let t = 0; t < 12; t += 1 / 30) { V.uhr(1 / 30); V.tick(f, 1 / 30, [m], ok, { v0: 14, ich: f }) } expect(ort(f).z).toBeLessThan(47.5); expect(f.v).toBeLessThan(0.2)
  })
})
