import { istHausJob } from './hausauftrag'
import { describe, expect, it } from 'vitest'
import { BRUECKEN, FLUSS, FLUSS_Z, aufBruecke, brueckenSchritt, imFluss, kanalBoot, kanalPush } from './fluss'
import { groundAt, newWalker, pushAt } from './foot'
import { SEA_Y, inSea, inWater, waterBed, waterLevel } from './lake'
import { LIEGE, MINEN, BASIS, GOLD, T_JETS, aufTraeger, deckHoch, deckPush, raumVon, LIFT, FB, TB, PATROUILLE, PIERS, PLAN, PROBEN, RAUCHER, ROV_SPEC, SCHIFFE, TREPPEN, TRUHEN, UBOOT_SPEC, deckTop, insSchiff, rumpfStoss, tauchSchritt, vomSchiff, type Tauch } from './meer'
import { hullPush } from './port'
import { QUESTS, startQuest, targetOf, tickQuest } from './quests'

const zu = () => { for (const b of BRUECKEN) { b.auf = 0; b.zu = false; b.t = 0 } }
describe('Kanal und Klappbrücken', () => {
  it('ein Boot kommt vom See ins Meer, die Brücken gehen dafür auf und wieder zu', () => {
    zu(); let x = 660, vor = { x, z: FLUSS_Z }, v = 0, offen = 0
    for (let t = 0; t < 90 && x < 880; t += 1 / 30) { v = Math.min(9, v + 0.2); const nx = x + v / 30, k = kanalBoot(nx, FLUSS_Z, vor); if (k?.hit) v = 0; x = k ? k.x : nx; vor = { x, z: FLUSS_Z }; brueckenSchritt(1 / 30, [vor], () => false); offen = Math.max(offen, BRUECKEN[0].auf + BRUECKEN[1].auf); for (const b of BRUECKEN) if (x > b.x0 - 2 && x < b.x1 + 2) expect(b.auf).toBeGreaterThan(0.75) }
    expect(x).toBeGreaterThan(879); expect(offen).toBeGreaterThan(1)
    for (let t = 0; t < 20; t += 1 / 30) brueckenSchritt(1 / 30, [], () => false); expect(BRUECKEN.every((b) => b.auf === 0 && !b.zu)).toBe(true)
  })
  it('die Brücke wartet, bis niemand mehr darauf ist, die Schranke hält auf', () => {
    zu(); for (let t = 0; t < 8; t += 0.1) brueckenSchritt(0.1, [{ x: 700, z: FLUSS_Z }], () => true); expect(BRUECKEN[0].auf).toBe(0); expect(BRUECKEN[0].zu).toBe(true); expect(kanalPush(720, FLUSS.z1 + 1.6)).not.toBeNull(); zu(); expect(kanalPush(720, FLUSS.z1 + 1.6)).toBeNull()
  })
  it('geschlossene Brücke trägt, daneben ist Wasser', () => { zu(); expect(aufBruecke(720, FLUSS_Z)).toBe(true); expect(inWater(720, FLUSS_Z)).toBe(false); expect(imFluss(760, FLUSS_Z)).toBe(true); expect(inWater(760, FLUSS_Z)).toBe(true); expect(waterLevel(760, FLUSS_Z)).toBeLessThan(-0.22); expect(waterBed(760, FLUSS_Z)).toBeLessThan(-3) })
})
describe('Militärhafen', () => {
  it('Schiffe liegen frei im Wasser und stoßen nicht zusammen', () => {
    const l = Object.values(LIEGE); for (const q of l) { for (const s of [-1, 0, 1]) for (const f of [-0.5, 0, 0.5]) { const w = vomSchiff(q, (s * PLAN[q.art].W) / 2, f * PLAN[q.art].L); expect(inSea(w.x, w.z)).toBe(true); expect(hullPush(w.x, w.z, 1)).toBeNull(); for (const o of l) if (o !== q) expect(rumpfStoss(o, w.x, w.z, 1)).toBeNull(); for (const p of PIERS) expect(w.x > p.x0 && w.x < p.x1 && w.z > p.z0 && w.z < p.z1).toBe(false) } }
  })
  it('über die Treppe kommt man an Deck', () => { for (const t of TREPPEN) { let y = 0; const z = (Math.max(t.z0, t.k === 'fregatte' ? t.z0 : t.z0) + t.z1) / 2; for (let x = t.x0 - 1; x < t.steg.x1 - 0.3; x += 0.2) y = groundAt(x, z, y, 0); expect(y).toBeCloseTo(t.y, 1); const q = SCHIFFE[t.k]; expect(deckTop(q.x - 10, q.z, t.y)).toBe(t.y) } })
  it('Pier trägt, Deck hat eine Reling, Gebäude sind fest', () => {
    expect(groundAt(900, -636, 0, 0)).toBe(0); expect(inWater(900, -636)).toBe(false); const w = vomSchiff(LIEGE.fregatte, 7.1, -45); expect(pushAt(w.x, w.z, w.x, w.z, PLAN.fregatte.deck)).not.toBeNull(); for (const b of BASIS.waende) expect(pushAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, 0, 0, Math.max(0, b.y0))).not.toBeNull(); expect(newWalker(0, 0, 0)).toBeTruthy()
  })
  it('Schiff und Welt rechnen hin und zurück', () => { const q = { art: 'fregatte' as const, x: 10, z: -4, h: 1.1, v: 0 }, w = vomSchiff(q, 3, 20), l = insSchiff(q, w.x, w.z); expect(l.s).toBeCloseTo(3); expect(l.f).toBeCloseTo(20) })
  it('Truhen, Proben, Minen und Kurs liegen im Meer', () => {
    for (const p of [...TRUHEN, ...PROBEN, ...MINEN, ...PATROUILLE, RAUCHER]) expect(inSea(p.x, p.z, 5)).toBe(true); for (const p of TRUHEN) { expect(-waterBed(p.x, p.z)).toBeGreaterThan(3); expect(-waterBed(p.x, p.z)).toBeLessThan(16) } expect(-waterBed(RAUCHER.x, RAUCHER.z)).toBeGreaterThan(20)
    for (const s of SCHIFFE.fregatte.art === 'fregatte' ? PATROUILLE : []) for (const m of MINEN) expect(Math.hypot(s.x - m.x, s.z - m.z)).toBeGreaterThan(70)
  })
})
describe('Tauchfahrt', () => {
  const welt = { grund: (x: number, z: number) => SEA_Y + waterBed(x, z), spiegel: SEA_Y, stoss: () => null, wasser: (x: number, z: number) => inSea(x, z) }
  it('das U-Boot taucht ab, bleibt über Grund und taucht wieder auf', () => {
    let q: Tauch = { x: 1000, y: -2.1, z: -300, h: 1.4, p: 0, r: 0, v: 0, vy: 0, w: 0 }; for (let t = 0; t < 30; t += 1 / 60) { q = tauchSchritt(q, { gas: 1, dreh: 0, tief: -1 }, UBOOT_SPEC, 1 / 60, welt).q; expect(q.y).toBeGreaterThan(SEA_Y + waterBed(q.x, q.z)) } expect(q.y).toBeLessThan(-15); expect(q.x).toBeGreaterThan(1300)
    for (let t = 0; t < 15; t += 1 / 60) q = tauchSchritt(q, { gas: 0, dreh: 0, tief: 1 }, UBOOT_SPEC, 1 / 60, welt).q; expect(q.y).toBeCloseTo(SEA_Y - UBOOT_SPEC.oben, 1)
  })
  it('der Tauchroboter erreicht alle Proben', () => { for (const p of PROBEN) { let q: Tauch = { x: p.x, y: -3, z: p.z, h: 0, p: 0, r: 0, v: 0, vy: 0, w: 0 }; for (let t = 0; t < 20; t += 1 / 60) q = tauchSchritt(q, { gas: 0, dreh: 0, tief: -1 }, ROV_SPEC, 1 / 60, welt).q; expect(q.y - (SEA_Y + waterBed(p.x, p.z))).toBeLessThan(3) } })
})
it('Aufträge auf See führen zum Militärhafen und enden mit dem Erfolg', () => {
  const l = QUESTS.filter((q) => q.steps.some((s) => s.t === 'meer' && !istHausJob(s.on))); expect(l.length).toBe(20)
  for (const q of l) { const r = { ...startQuest(q.id), i: 1 }, s = q.steps[1]; expect(targetOf(s)).toEqual({ place: ['insel', 'schatz', 'floss'].includes(q.id) ? 'stadthafen' : ['lotse', 'schmuggel'].includes(q.id) ? 'frachthafen' : ({ uboot: 'museumshafen', stille: 'fischerhafen', goldrausch: 'grube', grossbrand: 'feuerwache', flugzeug: 'flughafenwache', spreizer: 'feuerwache', organ: 'krankenhaus', busunfall: 'krankenhaus', mondmission: 'rampe' } as Record<string, string>)[q.id] ?? 'marine' }); const c = { x: 0, z: 0, place: () => ({ x: 0, z: 0 }), hot: false, robbed: new Set<never>(), loot: { bank: 0, jewel: 0 }, need: { bank: 1, jewel: 1 }, hunted: false, stars: 0, busted: false, ko: false, ski: null }; expect(tickQuest(r, c, 0.1).ev).toBeNull(); expect(tickQuest(r, { ...c, meer: new Set([s.t === 'meer' ? s.on : '']) }, 0.1).ev?.ev).toBe('done') }
})
describe('Update 222', () => {
  it('alles Gold liegt im Meer und ist tief genug', () => { for (const p of GOLD) { expect(inSea(p.x, p.z, 5)).toBe(true); expect(-waterBed(p.x, p.z)).toBeGreaterThan(3) } })
  it('Jets stehen auf dem Flugdeck, der Aufzug erreicht es', () => {
    const T = SCHIFFE.traeger; for (const j of T_JETS) { const w = vomSchiff(T, j.s, j.f); expect(aufTraeger(w.x, w.z)).toBe(true); expect(deckHoch(w.x, w.z)).toBe(TB.deck) }
    const l = vomSchiff(T, 40, -51); LIFT.y = LIFT.unten; expect(deckTop(l.x, l.z, 0.2)).toBeCloseTo(LIFT.unten); LIFT.y = TB.deck; expect(deckTop(l.x, l.z, TB.deck)).toBeCloseTo(TB.deck); LIFT.y = LIFT.unten
  })
  it('über die Außentreppe kommt man auf die Brücke der Fregatte', () => {
    const F = SCHIFFE.fregatte; let y = PLAN.fregatte.deck, w = vomSchiff(F, -5.85, -13); for (let f = -13; f < 0; f += 0.2) { w = vomSchiff(F, -5.85, f); expect(deckPush(w.x, w.z, y, 0.3)).toBeNull(); y = deckTop(w.x, w.z, y) } expect(y).toBeCloseTo(FB.y)
    for (const [s, f] of [[-4.4, 0], [0, 0.4], [0, 3], [2.8, 15]]) { w = vomSchiff(F, s, f); expect(deckPush(w.x, w.z, y, 0.3)).toBeNull(); expect(deckTop(w.x, w.z, y)).toBeCloseTo(FB.y) } expect(raumVon(w.x, y, w.z)).not.toBeNull()
  })
})
