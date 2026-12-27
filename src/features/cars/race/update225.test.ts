import { afterEach, describe, expect, it } from 'vitest'
import { newWalker, stepWalker, type Walker } from './foot'
import { KELLER, KERN, kStand, kellerClamp, kellerSicht } from './keller'
import { neuer } from './kernSys'
import { HOEHLE, MINE, M_LANG, M_SPRENG, TBM_L, gestein, mStand, mineClamp, minePush } from './mine'
import { tbmSchritt } from './mineSys'
import { hillH } from './mountains'
import { trees } from './forest'
import { V_MOEBEL_R, GEHEIM } from './villa'
afterEach(() => { mStand.d = 0; mStand.tbm = mStand.fertig = false; kStand.regal = kStand.tresor = kStand.flucht = 0 })
const lauf = (w: Walker, zx: number, zz: number, s = 30): Walker => { for (let t = 0; t < s && Math.hypot(w.x - zx, w.z - zz) > 0.5; t += 1 / 30) w = stepWalker({ ...w, h: Math.atan2(zx - w.x, zz - w.z) }, { fwd: true, back: false, left: false, right: false, run: true }, 1 / 30); return w }
describe('Mine', () => {
  it('über dem Stollen liegt überall genug Berg', () => { for (let x = MINE.xs; x <= MINE.xe; x += 4) for (const z of [-4, 0, 4]) expect(hillH(x, MINE.z + z)).toBeGreaterThan(5.4); for (const z of [-13, 0, 13]) expect(hillH(HOEHLE.x, MINE.z + z)).toBeGreaterThan(HOEHLE.h + 10) })
  it('man läuft hinein, bis zum Fels und wieder hinaus', () => { let w = lauf(newWalker(228, 1400, 1.57, 0), 300, 1400, 14); expect(w.lvl).toBe(-3); expect(w.x).toBeLessThan(MINE.xs); mStand.d = 30; w = lauf(w, 300, 1400, 14); expect(w.x).toBeGreaterThan(MINE.xs + 28); expect(w.y).toBe(0); w = lauf(w, 228, 1400); expect(w.lvl).toBe(0); expect(w.x).toBeLessThan(229) })
  it('nach dem Durchbruch kommt man auf der anderen Seite heraus', () => { mStand.d = M_LANG; mStand.fertig = true; const w = lauf(newWalker(228, 1400, 1.57, 0), 716, 1400, 90); expect(w.x).toBeGreaterThan(715); expect(w.lvl).toBe(0); expect(Math.abs(w.y - hillH(w.x, w.z))).toBeLessThan(0.1) })
  it('Bohrmaschine versperrt den Weg, Autos bleiben draußen, keine Bäume im Weg', () => { mStand.d = 100; mStand.tbm = true; expect(mineClamp(355, 1400).x).toBeCloseTo(MINE.xs + 100 - TBM_L); expect(minePush(245, 1400, -99)).not.toBeNull(); expect(minePush(245, 1400, 0)).toBeNull(); for (const t of trees()) expect(t.x > 208 && t.x < 262 && Math.abs(t.z - 1400) < 17).toBe(false) })
  it('Granit macht den Bohrkopf heiß, Pause kühlt', () => { let s = { v: 0, hitze: 0 }; for (let i = 0; i < 600; i++) s = tbmSchritt(s, 1, 1.7, 1 / 30, false); expect(s.hitze).toBe(100); expect(s.v).toBeCloseTo(2, 1); for (let i = 0; i < 240; i++) s = tbmSchritt(s, 0, 1.7, 1 / 30, false); expect(s.hitze).toBe(0); expect(gestein(HOEHLE.x - MINE.xs).name).toBe('Hohlraum'); expect(M_SPRENG).toBeLessThan(HOEHLE.x - HOEHLE.a - MINE.xs) })
})
describe('Bunker unter der Villa', () => {
  const unten = (z: number) => ({ ...newWalker(KELLER.x, z, 0, KELLER.y), lvl: -3 })
  it('Tresortür und Fluchttür halten auf, offen kommt man durch', () => { let w = lauf(unten(150), KERN.x, 186, 12); expect(w.z).toBeLessThan(KELLER.t); kStand.tresor = 1; w = lauf(w, KERN.x, 188, 12); expect(w.z).toBeGreaterThan(187); expect(w.y).toBe(KELLER.y); w = lauf(w, KELLER.x + 4, 191); w = lauf(w, KELLER.x, 200); expect(lauf(w, KELLER.x, 230, 8).z).toBeLessThan(KELLER.k1); kStand.flucht = 1; expect(lauf(w, KELLER.x, 274, 30).z).toBeGreaterThan(273) })
  it('Wände halten, der Sockel gibt Deckung', () => { expect(kellerClamp(KELLER.x + 40, 190).x).toBeLessThan(KELLER.x + KELLER.kw); expect(kellerSicht({ x: KERN.x, z: 185 }, { x: KERN.x, z: 197 })).toBe(false); expect(kellerSicht({ x: KERN.x + 4, z: 185 }, { x: KERN.x + 4, z: 197 })).toBe(true) })
  it('die jüngere Beute gewinnt; vor dem Weinregal steht nichts', () => { expect(neuer(null, { t: 1 })).toBe(true); expect(neuer({ t: 5 }, { t: 4 })).toBe(false); expect(neuer({ t: 5 }, { t: 6 })).toBe(true); for (const m of V_MOEBEL_R) if (m.y0 < 4) expect(m.x1 > GEHEIM.x0 && m.x0 < GEHEIM.x1 && m.z1 > 141.5).toBe(false) })
})
