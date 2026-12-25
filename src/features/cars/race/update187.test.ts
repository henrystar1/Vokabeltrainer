import { describe, expect, it } from 'vitest'
import sql from '../../../../supabase/migrations/0136_race_rocket.sql?raw'
import { buildingAt, interiorPush } from './interior'
import { update200, update201, update202, update205, update207, update211, ARMY_PROPS, city } from './city'
import { GEAR, gearFromList, gearMask } from './gear'
import { GUNS, GUN_ORDER, Magazine, falloff, gunOfMask } from './guns'
import { Occlusion } from './gfx/visible'
import { cityLift, feetY, liftSlope } from './gfx/lift'
import { DynRes } from './gfx/quality'
import { hallStep } from './hallNav'
import { pois } from './poi'
import { LOOT_MIN } from './shopPlan'
import { Wanted, hideNeed } from './wanted'

describe('Fahndung', () => {
  const run = (w: Wanted, s: number, x: number, seen: boolean, stars = 2, grab = false) => { const ev: string[] = []; for (let t = 0; t < s; t += 0.2) { const e = w.tick(0.2, x, 0, stars, seen, grab); if (e) { ev.push(e); if (e === 'escaped' || e === 'busted') break } } return ev }
  it('Zeit allein reicht nicht: solange man gesehen wird, entkommt man nie', () => { const w = new Wanted(); w.start(0, 0); expect(run(w, 900, 0, true, 5)).toEqual([]) })
  it('außer Sicht: erst Suche, dann entkommen; weit weg geht es schneller', () => {
    const a = new Wanted(); a.start(0, 0); expect(run(a, 200, 10, false)).toEqual(['lost', 'escaped'])
    const t = (x: number) => { const w = new Wanted(); w.start(0, 0); let s = 0; while (w.tick(0.2, x, 0, 3, false, false) !== 'escaped') s += 0.2; return s }
    expect(t(900)).toBeLessThan(t(10) * 0.6); expect(hideNeed(5)).toBeGreaterThan(hideNeed(1))
  })
  it('wieder entdeckt: Suche beginnt von vorn, nach langer Sicht kommt ein Stern dazu', () => { const w = new Wanted(); w.start(0, 0); run(w, 10, 0, false); expect(w.searching).toBe(true); expect(run(w, 0.3, 0, true)[0]).toBe('seen'); expect(w.progress(2)).toBe(0); expect(run(w, 60, 0, true)).toContain('star') })
  it('Festnahme nur, wenn ein Polizist länger direkt dran ist', () => { const w = new Wanted(); w.start(0, 0); expect(run(w, 1.5, 0, true, 2, true)).toEqual([]); run(w, 3, 0, true); expect(run(w, 5, 0, true, 2, true)).toContain('busted') })
})
describe('Waffen', () => {
  it('jede Waffe hat eigene Kennung, Vorteil und Nachteil, und der Server kennt den gleichen Preis', () => {
    expect(new Set(GUN_ORDER.map((k) => GUNS[k].bit)).size).toBe(GUN_ORDER.length)
    for (const g of GEAR) expect(sql).toMatch(new RegExp(`'${g.id}' then ${g.price}\\b`))
    for (const k of GUN_ORDER) { expect(GUNS[k].plus.length * GUNS[k].minus.length).toBeGreaterThan(0); expect(gunOfMask(gearMask(gearFromList([k])))).toBe(k) }
    expect(sql).toMatch(/revoke all on function public\.race_gear_buy\(text\) from public, anon/)
  })
  it('Vorteile stimmen: MP am schnellsten, Scharfschütze am weitesten, Schrot nah am stärksten', () => {
    const l = GUN_ORDER.map((k) => GUNS[k])
    expect(Math.min(...l.map((g) => g.cd))).toBe(GUNS.smg.cd); expect(Math.max(...l.map((g) => g.range))).toBe(GUNS.sniper.range)
    expect(GUNS.shotgun.man * GUNS.shotgun.pellets).toBeGreaterThan(GUNS.rifle.man * 5); expect(falloff(GUNS.shotgun, 30)).toBeLessThan(0.6); expect(falloff(GUNS.sniper, 300)).toBe(1)
  })
  it('Magazin: leer lädt es selbst nach', () => { const m = new Magazine(); let t = 0; for (let i = 0; i < 6; i++) expect(m.take('revolver', (t += 700))).toBe(true); expect(m.take('revolver', t + 100)).toBe(false); expect(m.loading('revolver', t + 100)).not.toBeNull(); expect(m.take('revolver', t + 2500)).toBe(true) })
})
describe('Läden, Tresor, Juwelier', () => {
  it('Läden sind flache Ladenbauten, der Juwelier hat genug Beute, Haus-Nummern bleiben gleich', () => {
    for (const p of pois()) if (['shop', 'gym', 'bikes', 'weapons', 'jewel'].includes(p.kind)) { expect(p.b.shop).toBe(true); expect(p.b.h).toBeLessThan(12); expect(p.fix!.length).toBeGreaterThan(8) }
    const j = pois().find((p) => p.kind === 'jewel')!, l = city().buildings; expect(j.loot!.length).toBeGreaterThan(LOOT_MIN.jewel * 2); expect(l[l.length - 3 - ARMY_PROPS.length - update200().length - update201().length - (update202().length + update205().length + update207().length + update211().length)]).toBe(j.b)
  })
  it('Bedienstellen und Beute sind erreichbar – der Tresor erst, wenn die Tür offen ist', () => {
    for (const p of pois()) {
      if (!p.fix) continue
      const reach = (x: number, z: number, r: number) => { let q = { x: p.x + p.nx * 2.4, z: p.z + p.nz * 2.4 }; for (let i = 0; i < 400; i++) { if (Math.hypot(q.x - x, q.z - z) < r) return true; const n = hallStep(p.b, q, { x, z }); if (!n) return false; const d = Math.hypot(n.x - q.x, n.z - q.z); if (d < 0.01) return false; q = { x: q.x + ((n.x - q.x) / d) * Math.min(d, 0.5), z: q.z + ((n.z - q.z) / d) * Math.min(d, 0.5) }; if (interiorPush(p.b, q.x, q.z, 0) && buildingAt(q.x, q.z) === p.b) { /* knapp an der Kante */ } } return false }
      for (const s of p.spots) if ((s.fl ?? 0) === 0 && buildingAt(s.x, s.z) === p.b) expect(reach(s.x, s.z, s.r), `${p.id} ${s.label}`).toBe(true)
      if (p.gate) { const l = p.loot![0], h = p.gate.h; expect(reach(l.x, l.z, 1.9)).toBe(false); p.gate.h = 0; const h2 = p.gate2?.h; if (p.gate2) p.gate2.h = 0; for (const q of p.loot!) expect(reach(q.x, q.z, 1.9), q.id).toBe(true); p.gate.h = h; if (p.gate2) p.gate2.h = h2! }
      else for (const q of p.loot ?? []) expect(reach(q.x, q.z, 1.9), q.id).toBe(true)
    }
  })
})
describe('Höhenlinien der Stadt und Sichtbarkeit', () => {
  it('Blöcke sind eben, Straßen sanft geneigt, außen und am See ist die Höhe 0', () => {
    let lo = 9, hi = -9, st = 0
    for (let i = -5; i < 5; i++) for (let j = -5; j < 5; j++) {
      for (const [dx, dz] of [[60, 60], [104, 104], [16, 70], [0, 0]]) expect(cityLift(i * 120 + dx, j * 120 + dz)).toBeCloseTo(0, 5)
      for (let k = 0; k <= 12; k++) { const h = cityLift(i * 120, j * 120 + k * 10); lo = Math.min(lo, h); hi = Math.max(hi, h); st = Math.max(st, Math.abs(liftSlope(i * 120, j * 120 + k * 10, 0))) }
    }
    // sanfte Mini-Hügel: ein Stück hoch, ein Stück runter, nie steil; quer zur Straße eben
    expect(hi).toBeGreaterThan(0.6); expect(hi).toBeLessThan(1.6); expect(lo).toBeLessThan(-0.3); expect(lo).toBeGreaterThan(-1); expect(st).toBeLessThan(0.13)
    expect(cityLift(6, 60)).toBeCloseTo(cityLift(-6, 60), 5)
    expect(cityLift(540, -540)).toBe(0); expect(cityLift(0, 900)).toBe(0); expect(feetY(60, 60, 0)).toBeGreaterThan(0.2); expect(feetY(0, 0, 0)).toBe(0)
  })
  it('ein Haus verdeckt, was dahinter liegt – aber nicht, was höher ist oder daneben', () => {
    const o = new Occlusion([{ x: 60, z: 60, w: 60, d: 20, h: 20 }]), l = cityLift(60, 60)
    expect(o.blocked(60, 2 + l, 0, 60, 2 + l, 200)).toBe(true); expect(o.blocked(60, 2 + l, 0, 60, 120 + l, 200)).toBe(false); expect(o.blocked(110, 2 + l, 0, 110, 2 + l, 200)).toBe(false)
  })
  it('dynamische Auflösung sinkt bei Ruckeln und kommt zurück', () => { const d = new DynRes(); for (let i = 0; i < 400; i++) d.frame(1 / 25); expect(d.scale).toBe(0.6); for (let i = 0; i < 6000; i++) d.frame(1 / 60); expect(d.scale).toBe(1) })
})
