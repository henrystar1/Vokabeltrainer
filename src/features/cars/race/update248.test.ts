import { BURG, BRETT, HALTE, LIFT, PALAS, SCHAETZE, THRON, TURM, T_BETTEN, T_POOL, B_TREPPEN, bwPush, bwStrahl, bwTop, burgFrei, burgStand, liftStand } from './bauwerk'
import { POSTEN, wegZiel, zone } from './burgSys'
import { city, cityPush, roofH } from './city'
import { trees } from './forest'
import { groundAt, newWalker, pushAt, stepWalker, type Walker } from './foot'
import { imKanal } from './fluss'
import { ZOLLHOF } from './hafen'
import { inWater } from './lake'
import { inhalt, WARE } from './lkwSys'
import { hillH } from './mountains'
import { portPush } from './port'
import { portBotPush } from './portBots'
import { lkwTuer, lkwZug } from './sattel'
import { newWing, wingStep } from './wingsuit'
import { describe, expect, it } from 'vitest'
import { SbPace } from './netPace'
import { RaceNet } from './raceNet'

describe('Update 248: Bremse für den Spiel-Server', () => {
  it('auch mit Schüssen und Polizei bleibt eine volle Lobby unter 100 Nachrichten je Sekunde, und nichts geht verloren', () => {
    for (const n of [2, 4, 6, 9]) {
      let t = 0; const spaeter: Array<{ t: number; f: () => void }> = [], je: number[] = [], an: number[] = Array(n).fill(0) as number[]
      const netze: RaceNet[] = Array.from({ length: n }, (_, i) => new RaceNet({ me: `u${i}`, bund: true, sbUp: () => true, now: () => t, later: (f, ms) => { spaeter.push({ t: t + ms, f }) }, change: () => undefined, makePeer: () => Promise.reject(new Error('x')), sendSb: (e, p) => { je.push(t); netze.forEach((q, k) => { if (k !== i) q.fromSb(e, p) }) }, deliver: (e) => { if (e === 'sd') an[i]++ } }))
      for (const q of netze) q.sendPos({ u: 'x' }, true)
      let raus = 0; for (let s = 0; s < 60; s++) for (let k = 0; k < 20; k++) { t += 50; for (const f of spaeter.splice(0)) if (f.t <= t) f.f(); else spaeter.push(f); netze.forEach((q, i) => { q.sendPos({ u: `u${i}` }, k % 4 === 0); if (k % 5 === 0 && s < 50) { q.send('sd', { to: 'x' }); if (i) raus++ } }) }
      let max = 0; for (let s = 5; s < 57; s++) max = Math.max(max, (je.filter((x) => x >= s * 1000 && x < (s + 3) * 1000).length * n) / 3)
      expect(max).toBeLessThanOrEqual(100); expect(an[0]).toBe(raus)
    }
  })
  it('nach einer Trennung wird halbiert und langsam wieder erhöht', () => { const p = new SbPace(); p.take(0, 3); const r = p.rate(3); p.limit(); expect(p.rate(3)).toBeCloseTo(r / 2); p.take(60000, 3); expect(p.rate(3)).toBeLessThan(r * 0.7); p.take(900000, 3); expect(p.rate(3)).toBeCloseTo(r) })
})

const geh = (w: Walker, zu: Array<[number, number]>, sek = 25): Walker => { for (const [x, z] of zu) for (let i = 0; i < sek * 30 && Math.hypot(x - w.x, z - w.z) > 0.6; i++) w = stepWalker({ ...w, h: Math.atan2(x - w.x, z - w.z) }, { fwd: true, back: false, left: false, right: false }, 1 / 30); return w }
const da = (w: Walker, x: number, z: number) => Math.hypot(w.x - x, w.z - z)
describe('Update 248: Hochhaus mit Hotel', () => {
  const X = TURM.x, Z = TURM.z
  it('der Block ist frei: kein Haus, kein Fluss, kein Park', () => { let voll = 0; for (let x = X - 40; x <= X + 40; x += 4) for (let z = Z - 36; z <= Z + 36; z += 4) if (cityPush(x, z) || imKanal(x, z, 2) || roofH(x, z)) voll++; expect(voll).toBe(0); expect(city().parks.some((p) => p.x === X && p.z === Z)).toBe(false) })
  it('durch die Tür in die Lobby, ins Hallenbad und ins Becken', () => { let w = geh(newWalker(X, Z + 40, Math.PI), [[X, Z + 30.8], [X - 6, Z + 16], [X - 28.5, Z + 1], [X - 28.5, Z - 8]]); expect(da(w, X - 28.5, Z - 8)).toBeLessThan(1); expect(inWater((T_POOL.x0 + T_POOL.x1) / 2, (T_POOL.z0 + T_POOL.z1) / 2)).toBe(true); w = geh(w, [[X - 20, Z - 14]]); expect(da(w, X - 20, Z - 14)).toBeLessThan(1); w = geh(w, [[X - 20, Z - 8]]); expect(w.z).toBeGreaterThan(T_POOL.z1); expect(geh(newWalker(X + 30, Z + 40, Math.PI), [[X + 30, Z + 20]], 5).z).toBeGreaterThan(Z + 33) })
  it('der Aufzug hält auf jeder Etage, und man kommt heraus', () => { for (const h of HALTE) { liftStand.y = h.y; const y0 = groundAt(LIFT.x0 + 1.6, Z, h.y, 0); expect(y0).toBeCloseTo(h.y); const w = geh({ ...newWalker(LIFT.x0 + 1.6, Z, 0, h.y) }, [[X + 18, Z]], 5); expect(da(w, X + 18, Z)).toBeLessThan(1); expect(w.y).toBeCloseTo(h.y, 0) } liftStand.y = 0 })
  it('alle Zimmer sind vom Flur aus erreichbar, durch Wände geht es nicht', () => { for (const b of T_BETTEN) { const s = Math.sign(b.z - Z), t = [-13.5, 0, 12.5].reduce((a, q) => (Math.abs(X + q - b.x) < Math.abs(X + a - b.x) ? q : a)), w = geh(newWalker(X + 17, Z, 0, TURM.zimmer), [[X + t, Z], [X + t, Z + s * 5], [X + t, Z + s * 7.4]]); expect(da(w, b.x, b.z)).toBeLessThan(5.5); expect(w.y).toBeCloseTo(TURM.zimmer) } expect(geh(newWalker(X, Z + 8, 0, TURM.zimmer), [[X, Z + 30]], 6).z).toBeLessThan(Z + 17.7) })
  it('vom Brett kann man springen, über die Brüstung nicht', () => { const w = geh(newWalker(X - 10, Z, 0, TURM.dach), [[BRETT.x0 - 3, Z]], 6); expect(w.y).toBeLessThan(TURM.dach - 1); expect(geh(newWalker(X, Z + 5, 0, TURM.dach), [[X, Z + 30]], 6).y).toBeCloseTo(TURM.dach) })
  it('Wingsuit: weiter Gleitflug, Stürzen wird schnell, Abfangen bremst', () => { const flug = (nase: number) => { let s = newWing(), y = TURM.dach, d = 0, v = 0, t = 0; while (y > 34 && t < 90) { const r = wingStep(s, 0, { nase, dreh: 0 }, 1 / 30); s = r.s; y += r.dy; d += r.dz; v = Math.max(v, s.v); t += 1 / 30 } return { d, v, t } }; const g = flug(0), st = flug(-1); expect(g.d).toBeGreaterThan(420); expect(g.d).toBeLessThan(900); expect(st.d).toBeLessThan(g.d * 0.5); expect(st.v).toBeGreaterThan(g.v + 5); expect(flug(1).t).toBeLessThan(60) })
})
describe('Update 248: Schloss', () => {
  const X = BURG.x, Z = BURG.z
  it('steht eben, ohne Bäume und Wasser', () => { let schlecht = 0; for (let x = X - 72; x <= X + 72; x += 8) for (let z = Z - 72; z <= Z + 72; z += 8) if (hillH(x, z) > 0.02 || inWater(x, z) || cityPush(x, z)) schlecht++; expect(schlecht).toBe(0); expect(trees().some((t) => burgFrei(t.x, t.z))).toBe(false) })
  it('alle Posten sind frei, und die Bogenschützen stehen oben', () => { for (const p of POSTEN) { expect(pushAt(p.x, p.z, p.x, p.z, p.y)).toBeNull(); expect(groundAt(p.x, p.z, p.y, 0)).toBeCloseTo(p.y) } })
  it('Weg zum Schatz: Tor, Thronsaal, verschlossene Tür, Kammer; über die Treppe auf die Mauer', () => {
    burgStand.tuer = 0; const z = (PALAS.tuer[0] + PALAS.tuer[1]) / 2, w = geh(newWalker(X + 80, Z, 0), [[X + 50, Z], [X + 24, Z + 5], [X - 5, Z], [X - 20, Z], [X - 28, z]]); expect(da(w, X - 28, z)).toBeLessThan(1); expect(geh(w, [[X - 40, z]], 4).x).toBeGreaterThan(PALAS.wand)
    burgStand.tuer = 1; const k = geh(w, [[X - 40, z]], 6); expect(da(k, X - 40, z)).toBeLessThan(1); for (const q of SCHAETZE) { const n = geh(k, [[X - 40.5, q.z], [q.x + (q.x < X - 40.5 ? 1.4 : -1.2), q.z]], 6); expect(da(n, q.x, q.z)).toBeLessThan(1.9) } burgStand.tuer = 0
    for (const t of B_TREPPEN) { const m = geh(newWalker(t.x0 - 1.5, (t.z0 + t.z1) / 2, 0), [[t.x1 + 1, (t.z0 + t.z1) / 2]], 10); expect(m.y).toBeCloseTo(BURG.mauer, 0) } expect(bwTop(X, Z + 60, 9)).toBe(9)
  })
  it('Ritter finden den Weg zu jemandem in der Kammer, im Hof, draußen und auf der Mauer', () => {
    burgStand.tuer = 1; const lauf = (a: [number, number], q: { x: number; y: number; z: number }, y = 0) => { let w = newWalker(a[0], a[1], 0, y); for (let i = 0; i < 30 * 60 && Math.hypot(q.x - w.x, q.z - w.z, q.y - w.y) > 2; i++) { const g = wegZiel(w, q); w = stepWalker({ ...w, h: Math.atan2(g.x - w.x, g.z - w.z) }, { fwd: true, back: false, left: false, right: false }, 1 / 30) } return Math.hypot(q.x - w.x, q.z - w.z, q.y - w.y) }
    expect(lauf([X + 65, Z - 6], { x: X - 41, y: 0, z: Z + 14 })).toBeLessThan(2.1); expect(lauf([X - 13, Z - 9], { x: X + 72, y: 0, z: Z + 3 })).toBeLessThan(2.1); expect(lauf([X + 4, Z + 30], { x: X - 5, y: 9, z: Z + 60 })).toBeLessThan(2.2); expect(zone(THRON.x, THRON.z)).toBe(2); burgStand.tuer = 0
  })
  it('Mauern halten Kugeln auf, Glas im Hotel nicht', () => { expect(bwStrahl(X + 70, 2, Z + 30, X + 50, 2, Z + 30)).not.toBeNull(); expect(bwStrahl(TURM.x + 14, 2, TURM.z + 40, TURM.x + 14, 2, TURM.z + 28)).toBeNull(); expect(bwPush(X + 60, Z + 30, 0)).not.toBeNull() })
})
describe('Update 248: Lkw und Container', () => {
  it('Zollhof: Lkw, Kalle und die Türen der Container stehen frei', () => { for (const q of ZOLLHOF.lkw) for (let k = 3; k > -13; k -= 1) { const x = q.x + Math.sin(q.h) * k, z = q.z + Math.cos(q.h) * k; expect(portPush(x, z, 0)).toBeNull(); expect(cityPush(x, z)).toBeNull(); for (let t = 0; t < 300; t += 3) if (portBotPush(x, z, 1, t)) throw new Error('Lkw im Weg') } for (const q of ZOLLHOF.kisten) { expect(portPush(q.x, q.z - 7, 0)).toBeNull(); expect(portPush(q.x, q.z, 0)).not.toBeNull() } expect(portPush(ZOLLHOF.kalle.x, ZOLLHOF.kalle.z, 0)).toBeNull() })
  it('der Auflieger folgt der Zugmaschine und richtet sich geradeaus wieder aus', () => { const u = {}; let x = 0, z = 0, h = 0, a = 0; lkwZug(u, x, z, h); for (let i = 0; i < 120; i++) { h += 0.012; x += Math.sin(h) * 0.25; z += Math.cos(h) * 0.25; a = lkwZug(u, x, z, h) } expect(a).toBeLessThan(-0.25); for (let i = 0; i < 300; i++) { x += Math.sin(h) * 0.25; z += Math.cos(h) * 0.25; a = lkwZug(u, x, z, h) } expect(Math.abs(a)).toBeLessThan(0.02); expect(Math.hypot(lkwTuer(0, 0, 0, 0).x, lkwTuer(0, 0, 0, 0).z + 12.95)).toBeLessThan(0.1) })
  it('Inhalt ist für alle gleich und gültig', () => { for (const id of ['zoll0', '#1f5fae']) { expect(inhalt(id, 5)).toEqual(inhalt(id, 5)); for (const i of inhalt(id, 5)) expect(WARE[i]).toBeTruthy() } })
})
