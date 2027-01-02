import { describe, expect, it } from 'vitest'
import { AUFTRAG, BASEN, BASIS_BLOECKE, BASIS_FENSTER, BASIS_ORT, BASIS_TEILE, BASIS_TUER, CREW, GEFAHR, TAKT, basisPush, gefahrJetzt, geschuetzt } from './basen'
import { RESEARCH, spacePush, targetById } from './space'
import { ALL_ORT, allBoden, allClamp, allOrt, teilBei } from './weltraum'

describe('Stationen auf den Planeten', () => {
  it('eigener Platz auf der Weltall-Ebene, Schiff und ISS bleiben, wo sie waren', () => {
    for (const id of BASEN) { expect(allOrt(BASIS_ORT[id].x + 12)).toBe(id); expect(allOrt(BASIS_ORT[id].x - 12)).toBe(id) } expect(allOrt(ALL_ORT.schiff.x + 300)).toBe('schiff'); expect(allOrt(ALL_ORT.iss.x - 300)).toBe('iss')
  })
  it('alle Räume sind von der Schleuse aus zu Fuß erreichbar, Aufgaben und Leute stehen nicht in Möbeln', () => {
    for (const id of BASEN) {
      const o = BASIS_ORT[id], frei = (u: number, v: number) => { const q = allClamp(o.x + u, o.z + v, o.y); return Math.hypot(q.x - o.x - u, q.z - o.z - v) < 0.05 }, da = new Set<string>(), S = 0.3, offen: Array<[number, number]> = [[0, -10.2]]; da.add('0,-34')
      offen[0] = [0, -34]; while (offen.length) { const [i, k] = offen.pop()!; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = `${i + a},${k + b}`; if (!da.has(n) && frei((i + a) * S, (k + b) * S)) { da.add(n); offen.push([i + a, k + b]) } } }
      const nah = (u: number, v: number, r: number) => [...da].some((t) => { const [i, k] = t.split(',').map(Number); return Math.hypot(i * S - u, k * S - v) < r })
      for (const t of BASIS_TEILE[id]) expect(nah((t.u0 + t.u1) / 2, (t.v0 + t.v1) / 2, 2.9), `${id} ${t.id}`).toBe(true); for (const s of AUFTRAG[id].schritte) if (s.innen) expect(nah(s.a, s.b, 0.5), `${id} ${s.tun}`).toBe(true)
      for (const c of CREW[id]) { expect(teilBei(id, c.u, c.v, 0)).toBeTruthy(); expect(BASIS_BLOECKE[id].some((b) => c.u > b.u0 && c.u < b.u1 && c.v > b.v0 && c.v < b.v1)).toBe(false) } expect(allBoden(o.x, o.z, o.y)).toBe(o.y)
      for (const f of BASIS_FENSTER[id]) { const t = BASIS_TEILE[id].find((q) => q.id === f.t)!; const [a, b] = f.s[0] === 'u' ? [t.v0, t.v1] : [t.u0, t.u1]; expect(f.m - f.w / 2).toBeGreaterThan(a); expect(f.m + f.w / 2).toBeLessThan(b); expect(f.b).toBeLessThan(t.h) }
    }
  })
  it('draußen: Bauten sind fest, Tür, Aufgaben, Proben und Landeplatz sind frei', () => {
    for (const id of BASEN) {
      const t = targetById(id)!; expect(basisPush(id, BASIS_TUER.dx, BASIS_TUER.dz)).toBeNull(); expect(basisPush(id, 0, 0, 15)).toBeNull(); expect(basisPush(id, 35, -95)).not.toBeNull(); expect(spacePush(t.x + 35, t.z - 95, t.y)).not.toBeNull(); for (const r of RESEARCH) expect(basisPush(id, r.dx, r.dz, 3), `${id} ${r.id}`).toBeNull()
      for (const s of AUFTRAG[id].schritte) if (!s.innen) { let d = 99; for (let a = 0; a < 6.28; a += 0.1) for (let q = 0; q < 5; q += 0.25) if (!basisPush(id, s.a + Math.sin(a) * q, s.b + Math.cos(a) * q)) d = Math.min(d, q); expect(d, `${id} ${s.tun}`).toBeLessThan(5.2) }
    }
  })
  it('Gefahren: erst Warnung, dann Gefahr, dann Ruhe; vor der Tür ist man sicher', () => {
    for (const id of BASEN) { let da = 0, warn = 0; for (let t = 0; t < TAKT; t++) { const g = gefahrJetzt(id, 1e6 + t); if (g.phase === 'da') da++; if (g.phase === 'warnung') warn++; expect(g.k).toBeGreaterThanOrEqual(0); expect(g.k).toBeLessThanOrEqual(1) } expect(da).toBe(24); expect(warn).toBe(10); expect(GEFAHR[id].warn).toBeTruthy() }
    expect(geschuetzt(BASIS_TUER.dx, BASIS_TUER.dz + 3)).toBe(true); expect(geschuetzt(0, 0)).toBe(false)
  })
})
