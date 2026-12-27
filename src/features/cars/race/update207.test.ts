import { describe, expect, it } from 'vitest'
import { MODE, city, update207, update211, update218 } from './city'
import { COP_GAP, stopDist } from './cops'
import { goldCoins } from './goldCoins'
import { MASKS, START_FIT, packFit, readFit } from './outfit'
import { pois } from './poi'
import { Recorder, runTime, script, type Actor } from './replay'
import { WOBBLE, shake } from './shoot'
import { SNIPE, sniperHit, stepSniper } from './sniperHeli'

const inside = (q: { x0: number; x1: number; z0: number; z1: number }, s: { x: number; z: number }) => s.x > q.x0 && s.x < q.x1 && s.z > q.z0 && s.z < q.z1
describe('Update 207', () => {
  it('Klamottenladen: letztes Haus, kein Park, keine Münze darin, Stellen frei', () => {
    const l = city().buildings; expect(l[l.length - 1 - (update211().length + update218().length)]).toMatchObject({ x: MODE.x, z: MODE.z, kind: 'clothes' }); expect(update207()).toHaveLength(1); expect(city().parks.some((p) => p.x === MODE.cx && p.z === MODE.cz)).toBe(false)
    for (const c of goldCoins()) if (c.on !== 'dach') expect(Math.abs(c.x - MODE.x) < MODE.w / 2 + 0.5 && Math.abs(c.z - MODE.z) < MODE.d / 2 + 0.5).toBe(false)
  })
  it('Krankenhaus, Feuerwache und Klamottenladen: Türen und Bedienstellen sind frei', () => {
    for (const p of pois().filter((q) => ['hospital', 'fire', 'clothes'].includes(q.kind))) {
      const solid = (y: number) => p.solids.filter((q) => !q.deco && q.h > 0.6 && Math.abs((q.y0 ?? 0) - y) < 1)
      expect(p.spots.length).toBeGreaterThan(0); for (const s of p.spots) expect(solid(s.fl ? 5 : 0).filter((q) => inside(q, s)), `${p.kind} ${s.label}`).toEqual([])
      for (const k of [1, 2, 3]) expect(solid(0).some((q) => inside(q, { x: p.x - p.nx * k, z: p.z - p.nz * k })), p.kind).toBe(false); for (const b of p.beds ?? []) expect(solid(0).some((q) => inside(q, b))).toBe(false)
    }
  })
  it('Kleidung: packen, lesen, Müll ablehnen', () => {
    const f = { ...START_FIT, cut: 3, helmet: 2, mask: MASKS.length - 1, maskC: '#aabbcc' }; expect(readFit(packFit(f))).toEqual(f); expect(packFit(null)).toBe(''); for (const x of [null, 5, '', 'x'.repeat(40), `${packFit(f)}9`, packFit(f).replace('-3-', '-x-')]) expect(readFit(x)).toBeNull()
  })
  it('Scharfschütze: erst zielen, dann schießen; Deckung bricht ab, Tempo hilft', () => {
    const s = { aim: 0, cd: 0, lock: 0 }; let t = 0; while (!stepSniper(s, true, 0.05)) t += 0.05; expect(t).toBeGreaterThan(SNIPE.aimS); expect(t).toBeLessThan(SNIPE.aimS + 0.6); expect(s.cd).toBe(SNIPE.cd)
    const c = { aim: 0.9, cd: 0, lock: 0 }; for (let i = 0; i < 60; i++) expect(stepSniper(c, false, 0.05)).toBeNull(); expect(c.aim).toBe(0)
    expect(sniperHit(0, true)).toBeGreaterThan(sniperHit(7, true)); expect(sniperHit(30, false)).toBeLessThan(sniperHit(5, false)); expect(SNIPE.foot).toBe(150)
  })
  it('Wiederholung: nimmt die letzten Sekunden auf, findet den tödlichen Schuss, mischt Bilder', () => {
    const r = new Recorder(), a = (x: number): Actor => ({ id: 'h', k: 'heli', kind: 'heli', color: '#fff', x, y: 40, z: 0, h: 0, v: 5 }); expect(r.tape()).toBeNull()
    for (let i = 0; i <= 200; i++) r.tick(i * 0.05, () => ({ me: { x: i * 0.1, y: 0, z: 0, h: 0, v: 2, foot: true, ph: i, gun: '' }, acts: [a(i)] }))
    r.shot({ by: 'h', sniper: true, x: 0, y: 40, z: 0, tx: 20, ty: 1, tz: 0, t: 9.5, hit: true }); const t = r.tape()!; expect(t.t1 - t.t0).toBeLessThanOrEqual(7.06); expect(t.sniper()?.by).toBe('h'); const m = t.at(8.025); expect(m.me.x).toBeCloseTo(16.05, 1); expect(m.acts[0].x).toBeCloseTo(160.5, 0)
    expect(script({ how: 'schuss', jail: true }).map((s) => s.part)).toEqual(['schuetze', 'kugel', 'treffer', 'fest']); expect(script({ how: 'sonst', jail: true })[0].part).toBe('lauf'); expect(runTime(3.6, 3.6, 10)).toBeCloseTo(10); expect(runTime(0, 3.6, 10)).toBeLessThan(8); r.clear(); expect(r.tape()).toBeNull()
  })
  it('Polizei bremst rechtzeitig, Waffe wackelt beim Laufen und Springen', () => {
    for (const v of [8, 20, 35]) expect(stopDist(v) - (v * v) / 24).toBeGreaterThan(COP_GAP + 3); expect(shake({ sp: 0 })).toBe(0); expect(shake({ sp: 3 })).toBeGreaterThan(0); expect(shake({ sp: 7 })).toBeGreaterThan(shake({ sp: 3 })); expect(shake({ sp: 0, vy: 4 })).toBe(1); expect(WOBBLE).toBeGreaterThan(0.05)
  })
})
