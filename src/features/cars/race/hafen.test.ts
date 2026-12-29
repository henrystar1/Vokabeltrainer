import { describe, expect, it } from 'vitest'
import { HAFEN_FEST, MOLE, TURM, hafenStoss, hafenTop, FISCH, JETSKIS } from './hafen'
import { PLAETZE, rinne } from './frachter'
import { BLOECKE, SHIPS, portPush, warehouseOf, yardStacks } from './port'
import { MINEN, PATROUILLE, PLAN, SCHIFFE, bootStoss, traegerLage, vomSchiff, insSchiff } from './meer'
import { INSEL } from './insel'
import { inSea, inWater } from './lake'
describe('Hafen', () => {
  it('nichts steht ineinander', () => {
    const l = [...HAFEN_FEST.map((q, i) => ({ ...q, n: `fest${i}` })), ...SHIPS.map((s) => ({ ...warehouseOf(s), h: 9, n: `halle ${s.id}` }))]
    for (const s of yardStacks()) for (const q of l) if (q.x1 - q.x0 > 2) expect(s.x + 1.2 < q.x0 || s.x - 1.2 > q.x1 || s.z + 6 < q.z0 || s.z - 6 > q.z1, `${s.x},${s.z} in ${q.n}`).toBe(true)
    for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) { const a = l[i], b = l[k]; if (a.x1 - a.x0 < 1.6 || b.x1 - b.x0 < 1.6 || a.h < 1.4 || b.h < 1.4) continue; expect(a.x1 <= b.x0 || a.x0 >= b.x1 || a.z1 <= b.z0 || a.z0 >= b.z1, `${a.n} ${b.n}`).toBe(true) }
    expect(yardStacks().length).toBeGreaterThan(200); expect(BLOECKE.length).toBe(12)
  })
  it('die Rennstrecke am Kai bleibt frei', () => { for (let z = -540; z < 600; z += 2) for (const x of [790, 800, 810]) { const p = portPush(x, z, -99, 1); expect(p, `${x},${z}`).toBeNull() } })
  it('Mole und Stege halten Boote ab, tragen Menschen und liegen neben den Fahrrinnen', () => {
    expect(hafenStoss(900, 697, 2)).not.toBeNull(); expect(bootStoss(850, 636)).not.toBeNull(); expect(bootStoss(900, 640)).toBeNull(); expect(hafenTop(850, 636, 0)).toBeGreaterThan(0.2); expect(inWater(850, 636)).toBe(false); expect(inWater(850, 645)).toBe(true)
    for (const p of PLAETZE) for (const [x, z] of rinne(p.z).p) for (const [a, b] of MOLE) expect(Math.hypot(a - x, b - z)).toBeGreaterThan(100)
    for (const j of JETSKIS) { expect(inSea(j.x, j.z, 2)).toBe(true); expect(hafenStoss(j.x, j.z, 1.2)).toBeNull() } expect(TURM.x).toBe(1000); expect(FISCH.stege.length).toBe(2)
  })
  it('der Träger fährt weich im Kreis und kommt niemandem in den Weg', () => {
    // Abstände sammeln und einmal prüfen: Hunderttausende einzelne expect-Aufrufe dauern auf dem Bau-Rechner zu lange
    let a = traegerLage(0), mine = 1e9, weg = 1e9; const rinnen = PLAETZE.flatMap((p) => rinne(p.z).p)
    for (let t = 1; t < 460; t++) { const b = traegerLage(t); expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(7); expect(Math.abs(Math.atan2(Math.sin(b.h - a.h), Math.cos(b.h - a.h)))).toBeLessThan(0.03); const k = Math.atan2(b.x - a.x, b.z - a.z); expect(Math.cos(k - b.h)).toBeGreaterThan(0.99); a = b
      for (const s of [-33, 33]) for (const f of [-150, 0, 150]) { const w = vomSchiff(b, s, f); expect(inSea(w.x, w.z, 30)).toBe(true); expect(Math.hypot(w.x - INSEL.x, w.z - INSEL.z)).toBeGreaterThan(300); for (const m of [...MINEN, ...PATROUILLE]) mine = Math.min(mine, Math.hypot(w.x - m.x, w.z - m.z)); for (const [x, z] of rinnen) weg = Math.min(weg, Math.hypot(w.x - x, w.z - z)) } }
    expect(mine).toBeGreaterThan(200); expect(weg).toBeGreaterThan(120)
    const r = insSchiff(a, ...(Object.values(vomSchiff(a, 5, 60)) as [number, number])); expect(r.s).toBeCloseTo(5); expect(r.f).toBeCloseTo(60); expect(PLAN[SCHIFFE.traeger.art].L).toBe(300)
  })
})
