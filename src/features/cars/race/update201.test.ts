import { afterEach, describe, expect, it, vi } from 'vitest'
import { CHIEF, GUARDS, HACKS, guardOn, innerWall, lookOf, mergeCasino, newCasino, notices, readCasino, vaultOpen, zoneOf } from './casino'
import { SPIN_MS, TABLES, dealMs, seatNear } from './casinoPlay'
import * as THREE from 'three'
import { CasinoGuards } from './casinoGuards'
import { CASINO_COPS, TUNER, city, update201, update202, update205, update207, update211, update218 } from './city'
import { COINS, goldCoins } from './goldCoins'
import { buildingAt } from './interior'
import { inLakeArea } from './lake'
import { pois } from './poi'
import { QUESTS, startQuest, stepOf, tickQuest, type QuestCtx, type QuestRun } from './quests'
import { shopPlan } from './shopPlan'
import { shotBlocked } from './shoot'
import { validGlow } from './underglow'
import { TURBO_S, newZwei, nextCoin, stepZwei } from './zweiCar'

const p = pois().find((q) => q.kind === 'casino')!
describe('Casino-Raub mit Wachen', () => {
  const now = 1e12, j = newCasino('a', ['b'], 'leise', now)
  it('Wachen stehen im richtigen Raum und nicht in Möbeln', () => {
    GUARDS.forEach((g, i) => { expect(zoneOf(g.u, g.v), String(i)).toBe(g.zone); if (g.zone !== 'hof') expect(p.solids.some((s) => !s.deco && (s.y0 ?? 0) < 1.5 && p.b.x + g.u > s.x0 - 0.25 && p.b.x + g.u < s.x1 + 0.25 && p.b.z + g.v > s.z0 - 0.25 && p.b.z + g.v < s.z1 + 0.25), String(i)).toBe(false) })
    expect(GUARDS[CHIEF].hp).toBeGreaterThan(12)
  })
  it('Verstärkung kommt erst beim Zeitschloss und beim Hubschrauber', () => {
    const on = (q: typeof j) => GUARDS.map((_, i) => guardOn(q, i)).filter(Boolean).length; expect(on(j)).toBe(5); expect(on({ ...j, open: 5 })).toBe(7); expect(on({ ...j, open: 5, heli: 9 })).toBe(10); expect(guardOn({ ...j, guards: 1 << CHIEF }, CHIEF)).toBe(false)
  })
  it('Tresor erst nach Stiften und Zeitschloss, Stand wächst nur', () => {
    expect(vaultOpen({ ...j, hack: HACKS }, now)).toBe(false); expect(vaultOpen({ ...j, hack: HACKS, open: now + 5 }, now)).toBe(false); expect(vaultOpen({ ...j, hack: HACKS, open: now }, now)).toBe(true)
    const x = { ...j, guards: 3, card: true, heli: now + 50, heliBy: 'b' }, y = { ...j, guards: 4, open: now + 9, heli: now + 40, heliBy: 'a' }; expect(mergeCasino(x, y)).toEqual(mergeCasino(y, x)); expect(mergeCasino(x, y)).toMatchObject({ guards: 7, card: true, open: now + 9, heli: now + 40, heliBy: 'a' })
    expect(readCasino({ ...x, open: 5, guards: 'x' } as unknown as Record<string, unknown>, now)).toMatchObject({ open: 0, guards: 0, heli: now + 50 })
  })
  it('Innenwände halten Kugeln auf, Türen nicht; vorn wird man gesehen, hinten nicht', () => {
    expect(innerWall(-10, 0, -10, 6)).toBe(true); expect(innerWall(-23.5, 0, -23.5, 6)).toBe(false); expect(innerWall(5, 6.7, 12, 6.7)).toBe(false); expect(innerWall(5, 4, 12, 4)).toBe(true)
    expect(shotBlocked(p.b.x - 10, 1.3, p.b.z, p.b.x - 10, 1.3, p.b.z + 6)).toBe(true); expect(shotBlocked(p.b.x - 23.5, 1.3, p.b.z, p.b.x - 23.5, 1.3, p.b.z + 6)).toBe(false)
    const g = { u: 0, v: 6, h: -Math.PI / 2 }; expect(notices(g, -8, 6)).toBe(true); expect(notices(g, 5, 6)).toBe(false); expect(notices(g, -15, 6)).toBe(false); expect(notices(g, 1, 6)).toBe(true)
  })
  it('Streifen starten auf der Straße, nah am Casino und mit Blick dorthin', () => { for (const q of CASINO_COPS) { expect(buildingAt(q.x, q.z)).toBeNull(); expect(Math.min(Math.abs(q.x % 120), 120 - Math.abs(q.x % 120), Math.abs(q.z % 120), 120 - Math.abs(q.z % 120)), JSON.stringify(q)).toBeLessThan(10); expect(inLakeArea(q.x, q.z, -2)).toBe(false); expect(Math.hypot(q.x - p.b.x, q.z - p.b.z)).toBeLessThan(200); expect(Math.sin(q.h) * (p.b.x - q.x) + Math.cos(q.h) * (p.b.z - q.z)).toBeGreaterThan(0) } })
})
describe('Verhalten der Wachen', () => {
  const mk = () => { const shots: number[] = [], g = new CasinoGuards(THREE, new THREE.Scene(), p.b, { make: () => new THREE.Group(), pose: () => undefined, shoot: (_x, _y, _z, d) => shots.push(d), say: () => undefined }); return { g, shots } }
  const job = newCasino('a', [], 'leise', Date.now())
  const t = (h: number) => { for (let n = 0; ; n += 100) if (Math.sign(lookOf(2, n)) === h) return n }, away = t(1), here = t(-1)
  afterEach(() => { vi.restoreAllMocks() })
  it('von hinten merkt sie nichts, von vorn schießt sie und schlägt nach ein paar Sekunden Alarm', () => {
    vi.spyOn(performance, 'now').mockReturnValue(away); const a = mk(); let al: string | null = null; for (let i = 0; i < 20; i++) al ??= a.g.tick(0.05, job, true, 0.3, { u: -13.6, v: 8.6, up: 0 }); expect(a.g.calm(2)).toBe(true); expect(a.shots).toHaveLength(0); expect(al).toBeNull()
    vi.spyOn(performance, 'now').mockReturnValue(here); const b = mk(); for (let i = 0; i < 160; i++) al ??= b.g.tick(0.05, job, true, 0.3, { u: -18, v: 8.4, up: 0 }); expect(b.g.calm(2)).toBe(false); expect(b.shots.length).toBeGreaterThan(3); expect(al).toBe('alarm')
    expect(b.g.targets(job, -18, 8.4).map((q) => q.i)).toEqual([2, 3, 4]); expect(b.g.hit(2, 6)).toBe(false); expect(b.g.hit(2, 6)).toBe(true)
    expect(a.g.targets(null, 0, 0)).toEqual([]); expect(a.g.men.filter(Boolean)).toHaveLength(5); a.g.tick(0.05, null, true, 0.3, null); expect(a.g.men.filter(Boolean)).toHaveLength(2); a.g.tick(0.05, null, false, 0.3, null); expect(a.g.men.filter(Boolean)).toHaveLength(0)
  })
})
describe('Spieltische', () => {
  it('jeder Tisch steht wie im Plan und hat einen freien Platz davor', () => {
    const fix = shopPlan('casino', 28, 20)!.fix; const K = { slots: 'slot', roulette: 'roulette', blackjack: 'cardtable' }
    for (const t of TABLES) { expect(fix.some((f) => f.k === K[t.game] && f.u === t.u && f.v === t.v && (f.t === 2) === !!t.back), JSON.stringify(t)).toBe(true); const s = t.back ? 1 : -1, q = seatNear(p.b, p.b.x + t.u, p.b.z + t.v + s * 1.4)!; expect(q.game).toBe(t.game); expect(buildingAt(q.px, q.pz)).toBe(p.b); expect(zoneOf(q.px - p.b.x, q.pz - p.b.z)).toBe('saal') }
    expect(seatNear(p.b, p.b.x + 24, p.b.z - 10)).toBeNull()
  })
  it('Ergebnis erst nach der Vorführung', () => { const s = { done: true, result: 'win' as const, bet: 1, payout: 2, balance: 1, player: [1, 2], player_total: 5, dealer: [3, 4, 5], dealer_total: 15, can_double: false }; expect(dealMs(s, true)).toBeGreaterThan(dealMs({ ...s, done: false }, true)); expect(SPIN_MS).toBeGreaterThan(3000) })
})
describe('Tuner-Box', () => {
  it('steht ganz hinten in der Liste, man kann hineinfahren, keine Münze steckt in der Wand', () => {
    const l = city().buildings, n = update201().length; expect(l.slice(-n - (update202().length + update205().length + update207().length + (update211().length + update218().length)), -(update202().length + update205().length + update207().length + (update211().length + update218().length))).map((b) => [b.x, b.z])).toEqual(update201().map((b) => [b.x, b.z])); expect(city().parks.some((q) => q.x === TUNER.cx && q.z === TUNER.cz)).toBe(false)
    const g = TUNER.garage; for (let z = g.z - 30; z < g.z + 6; z += 0.5) for (const x of [-2, 0, 2]) expect(buildingAt(g.x + x, z)).toBeNull(); expect(buildingAt(g.x, g.z + g.d / 2 - 0.4)).not.toBeNull()
    for (const c of goldCoins()) if (c.on === 'boden') expect(buildingAt(c.x, c.z)).toBeNull()
  })
  it('nur echte Farben als Licht', () => { expect([validGlow('#ff00aa'), validGlow('bunt'), validGlow('rot'), validGlow(5)]).toEqual([true, true, false, false]) })
})
describe('Jubiläums-Auto', () => {
  it('Turbo leert und lädt sich', () => { let z = newZwei(); for (let t = 0; t < TURBO_S + 0.2; t += 0.1) z = stepZwei(z, true, 0.1); expect(z.charge).toBeLessThan(0.05); expect(stepZwei(z, true, 0.1).on).toBe(false); for (let i = 0; i < 120; i++) z = stepZwei(z, false, 0.1); expect(z.charge).toBe(1) })
  it('Kompass: erst Straße, dann Dächer, springt nicht hin und her', () => {
    const l = goldCoins(), all = new Set(l.map((_, i) => i)); const a = nextCoin(l, new Set(), 0, 0, -1); expect(l[a].on).toBe('boden'); expect(nextCoin(l, new Set([a]), 0, 0, a)).not.toBe(a); expect(nextCoin(l, all, 0, 0, a)).toBe(-1)
    const roof = l.findIndex((c) => c.on === 'dach'); all.delete(roof); expect(nextCoin(l, all, 0, 0, -1)).toBe(roof); expect(l).toHaveLength(COINS)
    const two = [{ x: 100, z: 0, on: 'boden' }, { x: -90, z: 0, on: 'boden' }]; expect(nextCoin(two, new Set(), 0, 0, 0)).toBe(0); expect(nextCoin(two, new Set(), -85, 0, 0)).toBe(1)
  })
})
describe('Auftrag Casino-Raub', () => {
  const c = (o: Partial<QuestCtx>): QuestCtx => ({ x: 0, z: 0, place: () => ({ x: 500, z: 0 }), hot: false, robbed: new Set(), loot: { bank: 0, jewel: 0 }, need: { bank: 1, jewel: 1 }, hunted: false, stars: 0, busted: false, ko: false, ski: null, heist: { on: false, card: false, loot: 0, done: false }, ...o })
  it('läuft Schritt für Schritt und fängt nach einem Fehlschlag am Plantisch an', () => {
    expect(QUESTS[1].id).toBe('casino'); let r: QuestRun = startQuest('casino'); const go = (o: Partial<QuestCtx>) => { const q = tickQuest(r, c(o), 0.1); r = q.r; return q.ev?.ev }
    expect(go({ ko: true })).toBeUndefined(); expect(go({ x: 500 })).toBe('step'); expect(go({ heist: { on: true, card: false, loot: 0, done: false } })).toBe('step'); expect(go({ heist: { on: true, card: true, loot: 0, done: false } })).toBe('step'); expect(r.i).toBe(3)
    expect(go({})).toBe('step'); expect(stepOf(r)).toMatchObject({ t: 'heist', on: 'plan' }); for (const h of [{ on: true, card: true, loot: 0, done: false }, { on: true, card: true, loot: 0, done: false }, { on: true, card: true, loot: 3, done: false }]) go({ heist: h }); expect(r.i).toBe(4)
    expect(go({ heist: { on: false, card: false, loot: 0, done: true } })).toBe('done'); r = { ...startQuest('casino'), i: 3 }; expect(go({ busted: true })).toBe('step'); expect(r.i).toBe(0)
  })
})
