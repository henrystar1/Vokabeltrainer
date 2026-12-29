import { expect, it } from 'vitest'
import { FARBEN, anzahl, huetteVon, liesGang, neueGang, welleVon } from './gang'
import { H, HUETTEN, PLATZ, SAECKE, bodenY, drinnen, huetteIn, huettePush, huetteStrahl, huetteTop, tuerVon } from './huette'
import { groundAt, newWalker, stepWalker, type Walker } from './foot'
import { treePush } from './forest'
import { hillH } from './mountains'
import { shotBlocked } from './shoot'
it('Gang gründen und prüfen', () => {
  const g = neueGang('  Die   Füchse ', FARBEN[1].f, 'u1')!; expect(g.name).toBe('Die Füchse'); expect(liesGang(JSON.parse(JSON.stringify(g)))).toEqual(g); expect(neueGang('A', FARBEN[0].f, 'u')).toBeNull(); expect(liesGang({ ...g, farbe: 'red;x' })).toBeNull(); expect(liesGang({ ...g, id: 'x' })).toBeNull(); expect(huetteVon(g.id)).toBeLessThan(HUETTEN.length); expect(huetteVon(g.id)).toBe(huetteVon(g.id))
})
it('mehr Leute online = mehr Gegner, spätere Wellen sind größer', () => {
  for (let w = 1; w < 12; w++) { expect(anzahl(w + 1, 1)).toBeGreaterThan(anzahl(w, 1)); for (let n = 1; n < 4; n++) expect(anzahl(w, n + 1)).toBeGreaterThan(anzahl(w, n) + 1) }
  expect(anzahl(1, 1)).toBeLessThan(7); expect(welleVon(5, 1)).toContain('boss'); expect(welleVon(4, 2)).not.toContain('boss')
})
const lauf = (w: Walker, h: number, s: number) => { for (let t = 0; t < s; t += 1 / 60) w = stepWalker({ ...w, h }, { fwd: true, back: false, left: false, right: false }, 1 / 60); return w }
it('Hütten: Lichtung ohne Bäume, durch die Tür hinein, Wände halten, durch Fenster kann man schießen', () => {
  HUETTEN.forEach((h, i) => {
    for (let a = 0; a < 6.28; a += 0.4) for (const r of [3, 10, 18, 24]) expect(treePush(h.x + Math.sin(a) * r, h.z + Math.cos(a) * r), h.name).toBeNull()
    const b = bodenY(i), w = lauf(newWalker(h.x, h.z - 14, 0), 0, 2.9); expect(drinnen(i, w.x, w.z, w.y), `${h.name} ${w.z - h.z} ${w.y - b}`).toBe(true); expect(w.y).toBeCloseTo(b, 1)
    const v = lauf(newWalker(h.x - 5.8, h.z - 11.5, 0), 0, 2.5); expect(v.z).toBeLessThan(h.z - H.hz + 0.1) // läuft gegen die Wand
    expect(huettePush(h.x + H.hx, h.z + 3, b)).not.toBeNull(); expect(huetteTop(h.x + 3, h.z, b)).toBeCloseTo(b); expect(huetteIn(h.x, b + 3.25, h.z)).toBe(true)
    // Fenster vorn links ist offen, die Wand daneben nicht
    expect(huetteStrahl(h.x - 4.2, b + 1.5, h.z - 12, h.x - 4.2, b + 1.5, h.z - 3)).toBeNull(); expect(huetteStrahl(h.x - 2, b + 1.5, h.z - 12, h.x - 2, b + 1.5, h.z - 3)?.t).toBeCloseTo((12 - H.hz - H.dick / 2) / 9, 2)
    // hinter dem Sandsack: stehend sichtbar, geduckt verdeckt
    const s = SAECKE[0], sx = h.x + s.x, g = hillH(sx, h.z + s.z); expect(shotBlocked(sx, g + 1.4, h.z + s.z - 16, sx, g + 1.35, h.z + s.z + 1)).toBe(false); expect(shotBlocked(sx, g + 1.4, h.z + s.z - 16, sx, g + 0.65, h.z + s.z + 1)).toBe(true)
    const t = tuerVon(i, h.x + 3, h.z - 30); expect(t.aussen.z).toBeLessThan(h.z); expect(huettePush(t.aussen.x, t.aussen.z, b)).toBeNull(); expect(huettePush(t.innen.x, t.innen.z, b)).toBeNull(); expect(groundAt(h.x + PLATZ.kiste.x - 1, h.z + 3, b)).toBeCloseTo(b)
  })
})
