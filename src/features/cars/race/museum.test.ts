import { describe, expect, it } from 'vitest'
import { MUSEUM, city } from './city'
import { goldCoins } from './goldCoins'
import { interiorPush, layoutOf } from './interior'
import { MU, MU_MAX, RUNDE, RUNDEN, STROM_AUS, STUECKE, laserTreffer, laserV, leseStand, muMerge, neuStand, raumVon, sieht, wertVon } from './museum'
import { pois } from './poi'
import { QUESTS, startQuest, tickQuest } from './quests'

const p = () => pois().find((q) => q.kind === 'museum')!
describe('Update 218: Museum', () => {
  it('steht frei auf einem früheren Park und verdeckt keine Goldmünze', () => {
    const b = p().b; expect([b.x, b.z]).toEqual([MUSEUM.x, MUSEUM.z]); expect(city().parks.some((q) => q.x === MUSEUM.cx && q.z === MUSEUM.cz)).toBe(false)
    for (const o of city().buildings) if (o !== b && o.w > 1) expect(Math.abs(o.x - b.x) < (o.w + b.w) / 2 && Math.abs(o.z - b.z) < (o.d + b.d) / 2).toBe(false)
    for (const c of goldCoins()) if (c.on !== 'dach') expect(Math.abs(c.x - b.x) < b.w / 2 + 0.5 && Math.abs(c.z - b.z) < b.d / 2 + 0.5).toBe(false)
  })
  it('jedes Stück und der Kasten sind zu Fuß erreichbar, die Schatzkammer nur bei offenem Gitter', () => {
    const { b, gate } = p(), N = 0.5, key = (u: number, v: number) => `${Math.round(u / N)},${Math.round(v / N)}`, zu = gate!.h
    const flut = () => { const da = new Set<string>(), q: Array<[number, number]> = [[-22, -20]]; da.add(key(-22, -20)); while (q.length) { const [u, v] = q.pop()!; for (const [a, c] of [[N, 0], [-N, 0], [0, N], [0, -N]]) { const x = u + a, z = v + c, k = key(x, z); if (Math.abs(x) > MU.W || Math.abs(z) > MU.D || da.has(k)) continue; const frei = [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([i, j]) => !interiorPush(b, b.x + x + i, b.z + z + j, 0.3)); if (frei) { da.add(k); q.push([x, z]) } } } return da }
    const nah = (da: Set<string>, u: number, v: number, r: number) => [...da].some((k) => { const [a, c] = k.split(',').map(Number); return raumVon(a * N, c * N) === raumVon(u, v) && Math.hypot(a * N - u, c * N - v) < r })
    let da = flut(); expect(nah(da, MU.kasten.u, MU.kasten.v - 0.6, 1.8)).toBe(true); for (const s of STUECKE) expect(nah(da, s.u, s.v, 2), s.name).toBe(s.raum !== 'kammer')
    gate!.h = 0; da = flut(); gate!.h = zu; for (const s of STUECKE) expect(nah(da, s.u, s.v, 2), s.name).toBe(true)
    for (const R of RUNDEN) for (let i = 0; i < R.length; i++) { const a = R[i], c = R[(i + 1) % R.length]; for (let k = 0; k <= 20; k++) { const u = a[0] + ((c[0] - a[0]) * k) / 20, v = a[1] + ((c[1] - a[1]) * k) / 20; expect(interiorPush(b, b.x + u, b.z + v, 0.3), `${u},${v}`).toBeNull() } }
    expect(layoutOf(b).door.x).toBeCloseTo(b.x - MU.W + 10)
  })
  it('Laser treffen auch, wer schnell durchläuft', () => {
    const t = 5000, v = laserV(1, t); expect(laserTreffer(v - 0.8, v + 0.8, t, t + 16)).toBe(1); expect(laserTreffer(7, 7.1, t, t + 16)).toBe(-1)
  })
  it('Stand wächst nur und prüft fremde Meldungen', () => {
    const now = 1e12, a = { ...neuStand(now), weg: 5 }, b = { ...neuStand(now + 500), weg: 2, aus: now + 9000, auf: true, alarm: now + 1 }; expect(muMerge(a, b)).toEqual(muMerge(b, a)); expect(muMerge(a, b)).toMatchObject({ at: now, weg: 7, auf: true })
    expect(leseStand({ ...b }, now)).toEqual(b); expect(leseStand({ at: now - RUNDE - 1 }, now)).toBeNull(); expect(leseStand({ at: now, weg: 1e9, aus: now + STROM_AUS * 9, auf: 'ja', alarm: 'x' }, now)).toEqual(neuStand(now))
  })
  it('Wachen sehen nur nach vorn; die Beute ist gedeckelt', () => {
    const q = { u: 0, v: 0, h: 0 }; expect(sieht(q, 0, 6)).toBe(true); expect(sieht(q, 0, -6)).toBe(false); expect(sieht(q, 6, 2)).toBe(false); expect(sieht(q, 0, 12)).toBe(false)
    expect(wertVon(STUECKE.map((_, i) => i))).toBe(MU_MAX); expect(wertVon([0])).toBe(150)
  })
  it('Auftrag „Nachts im Museum“ läuft durch', () => {
    const q = QUESTS.find((x) => x.id === 'museum')!, ctx = (m: { auf: boolean; loot: number; fertig: boolean }) => ({ x: 0, z: 0, place: () => ({ x: 0, z: 0 }), hot: false, robbed: new Set<never>(), loot: { bank: 0, jewel: 0 }, need: { bank: 1, jewel: 1 }, hunted: false, stars: 0, busted: false, ko: false, ski: null, museum: m })
    let r = startQuest('museum'); r = tickQuest(r, ctx({ auf: true, loot: 0, fertig: false }), 0.1).r; expect(r.i).toBe(1); r = tickQuest(r, ctx({ auf: true, loot: 2, fertig: false }), 0.1).r; expect(r.i).toBe(2); expect(tickQuest(r, ctx({ auf: true, loot: 0, fertig: true }), 0.1).ev?.ev).toBe('done'); expect(q.steps).toHaveLength(3)
  })
})
