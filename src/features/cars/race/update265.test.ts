import { describe, expect, it } from 'vitest'
import { ANTENNE, ALL_LVL, ALL_ORT, BLOECKE, DOCK, ISS, MISSION, SCHIFF, STOERUNGEN, allClamp, allSicht, fliegSchritt, pannenPlan, teile, weiter, type AllOrt, type Flieger } from './weltraum'
import { groundAt } from './foot'
import { ALL_TARGETS, FLIGHT, flightTotal, reise, rocketPose, targetById } from './space'
/** Alle Räume, die man zu Fuß erreicht, wenn man nur so läuft wie im Spiel */
const erreicht = (o: AllOrt, u0: number, v0: number, y = 0) => {
  const c = ALL_ORT[o], S = 0.2, da = new Set<string>(), off = [[u0, v0]], t = new Set<string>()
  while (off.length) { const [u, v] = off.pop()!; for (const q of teile(o)) if (!q.tor && y >= q.y0 - 0.1 && y < q.y0 + q.h && u > q.u0 && u < q.u1 && v > q.v0 && v < q.v1) t.add(q.id); for (const [a, b] of [[S, 0], [-S, 0], [0, S], [0, -S]]) { const p = allClamp(c.x + u + a, c.z + v + b, c.y + y), nu = Math.round((p.x - c.x) * 50) / 50, nv = Math.round((p.z - c.z) * 50) / 50, k = `${Math.round(nu * 5)}|${Math.round(nv * 5)}`; if (Math.hypot(nu - u, nv - v) < 0.06 || da.has(k)) continue; da.add(k); off.push([nu, nv]) } }
  return t
}
describe('Raumschiff und ISS von innen', () => {
  it('im Schiff kommt man vom Einstieg in jeden Raum', () => expect([...erreicht('schiff', -3.3, 0)].sort()).toEqual(SCHIFF.filter((t) => !t.tor).map((t) => t.id).sort()))
  it('auf der ISS sind alle Module auf einer Ebene verbunden, Cupola und Nauka gehen über Leitern', () => { const t = erreicht('iss', 0, 17.2); expect([...t].sort()).toEqual(ISS.filter((q) => !q.tor && q.y0 === 0).map((q) => q.id).sort()); expect(erreicht('iss', 6, 0, -3.25).has('cupola')).toBe(true); expect(erreicht('iss', 0, -20.3, -70).has('nauka')).toBe(true) })
  it('der Boden stimmt auf jeder Ebene', () => { const c = ALL_ORT.iss; expect(groundAt(c.x, c.z, c.y, ALL_LVL)).toBe(c.y); expect(groundAt(c.x + 6, c.z, c.y - 3.25, ALL_LVL)).toBeCloseTo(c.y - 3.25) })
  it('die Kamera bleibt im Raum, und keine Panne steckt in einem Möbelstück', () => {
    const c = ALL_ORT.iss; expect(allSicht(c.x, c.y + 1.6, c.z, 1, 0, 0, 30)).toBeLessThan(12); expect(allSicht(c.x + 6, c.y + 1.6, c.z - 1, 0, 1, 0, 3)).toBeLessThan(1)
    for (const s of STOERUNGEN) { const p = ALL_ORT.schiff, t = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].some((i) => { const u = s.u + Math.sin(i * 0.52), v = s.v + Math.cos(i * 0.52), q = allClamp(p.x + u, p.z + v, p.y); return Math.hypot(q.x - p.x - s.u, q.z - p.z - s.v) < 1.3 && !BLOECKE.schiff.some((b) => q.x - p.x > b.u0 && q.x - p.x < b.u1 && q.z - p.z > b.v0 && q.z - p.z < b.v1) }); expect(t, s.id).toBe(true) }
  })
})
describe('Flug der Aurora', () => {
  it('Pannen sind für alle gleich, kommen nacheinander und lassen Zeit bis zur Landung', () => { for (let s = 1; s < 200; s++) { const d = 45 + (s % 90), a = pannenPlan(s * 7919, d); expect(a).toEqual(pannenPlan(s * 7919, d)); expect(new Set(a.map((q) => q.id)).size).toBe(a.length); a.forEach((q, i) => { expect(q.t).toBeGreaterThan(i ? a[i - 1].t : 5); expect(q.t).toBeLessThan(d - 10) }) } })
  it('die Mondmission zählt nur der Reihe nach', () => { let i = 0; expect(weiter(0, 'heim')).toBe(0); for (const m of MISSION) i = weiter(i, m.id); expect(i).toBe(MISSION.length) })
  it('die Rakete springt auf keiner Strecke', () => {
    for (const a of ALL_TARGETS) for (const b of ALL_TARGETS) { if (a.id === b.id) continue; const from = { x: a.x, y: a.id === 'erde' ? 0.6 : a.y + 0.6, z: a.z, id: a.id }, T = flightTotal(a.id, b.id); let p = rocketPose(0, b, from); const D = reise(a.id, b.id), weg = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); for (let t = 0.05; t <= T + 0.2; t += 0.05) { const q = rocketPose(t, b, from); expect(Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z), `${a.id} ${b.id} ${t}`).toBeLessThan(0.05 * Math.max(260, (weg / D) * 6 + 200)); p = q } expect(p.phase).toBe('done') }
    expect(reise('erde', 'mars1')).toBeGreaterThan(reise('erde', 'mond1')); expect(FLIGHT.countdown + FLIGHT.liftoff).toBeGreaterThan(10); expect(targetById('iss')?.walkR).toBeUndefined()
  })
})
describe('Hummel', () => {
  const ruhe = (p: Partial<Flieger>): Flieger => ({ u: 0, v: 0, y: 0, h: 0, vu: 0, vv: 0, vy: 0, nick: 0, roll: 0, ...p })
  it('fliegt nie durch die Station und bleibt in der Nähe', () => { let f = ruhe({ u: DOCK.u, v: DOCK.v, y: DOCK.y + 2.4 }), z = 7; for (let t = 0; t < 400; t += 0.05) { z = (z * 16807) % 2147483647; const k = Math.floor(t / 2); f = fliegSchritt(f, { gas: [1, 1, -1, 0][(k * 7) % 4], dreh: [-1, 0, 1][(k * 5) % 3], hub: [0, 1, -1, 0][(k * 3) % 4], schnell: k % 5 === 0 }, 0.05).f; expect(Math.hypot(f.u, f.v)).toBeLessThan(235); expect(Math.abs(f.u) < 2 && f.v > -30 && f.v < 18 && f.y > 0 && f.y < 2.5).toBe(false) } })
  it('kommt an die Antenne heran', () => { const f = fliegSchritt(ruhe({ u: ANTENNE.u, v: ANTENNE.v + 6, y: ANTENNE.y }), { gas: 0, dreh: 0, hub: 0 }, 0.05).f; expect(Math.hypot(f.u - ANTENNE.u, f.v - ANTENNE.v, f.y - ANTENNE.y)).toBeLessThan(9) })
})
