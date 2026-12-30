import { BURG, BRETT, HALTE, LIFT, SCHAETZE, THRON, TURM, T_BETTEN, T_POOL, WINDE, bwStrahl, burgFrei, burgStand, liftStand } from './bauwerk'
import { POSTEN, durch, wegZiel, zone } from './burgSys'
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
describe('Schloss auf dem Felsen', () => {
  const X = BURG.x, Z = BURG.z, Y = BURG.y, O = Y + BURG.o, halt = (w: Walker, zu: Array<[number, number]>, sek = 25) => geh(w, zu.map(([u, v]) => [X + u, Z + v]), sek), an = (w: Walker, u: number, v: number) => da(w, X + u, Z + v), neu = (u: number, v: number, y = Y) => newWalker(X + u, Z + v, 0, y)
  const auf = (tor: number, tuer: number) => { burgStand.tor = tor; burgStand.tuer = tuer }
  it('steht oben auf dem Felsen: eben, trocken, ohne Bäume; ringsum geht es steil hinunter, die Auffahrt ist sanft', () => { let schlecht = 0; for (let x = X - 73; x <= X + 90; x += 6) for (let z = Z - 27; z <= Z + 27; z += 6) if (Math.abs(hillH(x, z) - Y) > 0.02 || inWater(x, z) || cityPush(x, z)) schlecht++; expect(schlecht).toBe(0); expect(trees().some((t) => burgFrei(t.x, t.z))).toBe(false); expect(hillH(X, Z - 80)).toBeLessThan(4); expect(hillH(X, Z + 85)).toBeLessThan(5); for (let x = X + 92; x < -900; x += 4) expect(Math.abs(hillH(x + 4, Z) - hillH(x, Z))).toBeLessThan(1.2); expect(hillH(-900, Z)).toBeLessThan(0.5) })
  it('alle Posten sind frei und stehen auf ihrer Höhe', () => { for (const p of POSTEN) { expect([p.typ, p.x - X, p.z - Z, pushAt(p.x, p.z, p.x, p.z, p.y)]).toEqual([p.typ, p.x - X, p.z - Z, null]); expect(groundAt(p.x, p.z, p.y, 0)).toBeCloseTo(p.y) } })
  it('das Fallgitter hält, offen führt der Weg über beide Höfe in den Thronsaal und in die Schatzkammer', () => {
    auf(0, 0); expect(halt(neu(80, 0), [[56, 0]], 6).x).toBeGreaterThan(X + 64); auf(1, 0); const w = halt(neu(80, 0), [[56, 0], [20, 0], [0, 0], [-29, 0], [-52, 10]]); expect(an(w, -52, 10)).toBeLessThan(1); expect(w.y).toBeCloseTo(O); expect(halt(w, [[-60, 10]], 4).x).toBeGreaterThan(X - 54.6)
    auf(1, 1); const k = halt(w, [[-60, 10]], 6); expect(an(k, -60, 10)).toBeLessThan(1); for (const q of SCHAETZE) { const u = q.x - X, v = q.z - Z, n = halt(k, [[-61, 5], [-61, v + (u > -61 ? 0 : 0.1)], [u + (u < -61 ? 0.9 : -0.7), v]], 6); expect([q.name, Math.round(da(n, q.x, q.z) * 10) / 10 < 1.9]).toEqual([q.name, true]) } auf(0, 0)
  })
  it('zu Fuß kommt man sonst nirgends hinein, die Treppe zur Winde geht', () => { auf(0, 0); for (let a = 0; a < 6.28; a += 0.2) { let w = neu(Math.cos(a) * 100, Math.sin(a) * 50, hillH(X + Math.cos(a) * 100, Z + Math.sin(a) * 50)); w = halt(w, [[Math.cos(a) * 25, Math.sin(a) * 6]], 16); expect(zone(w.x, w.z) === 0 || Math.abs(w.z - Z) > 13.5).toBe(true) } const t = halt(neu(47.5, 9), [[47.4, 14.3], [23.6, 14.3], [23.5, 18.4], [45, 20]]); expect(t.y).toBeCloseTo(Y + 10); expect(da(t, WINDE.x, WINDE.z)).toBeLessThan(2.6) })
  it('Ritter finden den Weg: in die Kammer, vor das Tor, auf die Terrasse und wieder herunter', () => {
    auf(1, 1); const lauf = (a: [number, number, number], u: number, v: number, y: number) => { const q = { x: X + u, y, z: Z + v }; let w = neu(...a); for (let i = 0; i < 30 * 70 && Math.hypot(q.x - w.x, q.z - w.z, q.y - w.y) > 2; i++) { const g = wegZiel(w, q); w = stepWalker({ ...w, h: Math.atan2(g.x - w.x, g.z - w.z) }, { fwd: true, back: false, left: false, right: false }, 1 / 30) } return Math.hypot(q.x - w.x, q.z - w.z, q.y - w.y) }
    expect(lauf([72, -5, Y], -62, 10, O)).toBeLessThan(2.1); expect(lauf([-46, 0, O], 76, 2, Y)).toBeLessThan(2.1); expect(lauf([18, -8, Y], 40, 20, Y + 10)).toBeLessThan(2.1); expect(lauf([-10, 0, O], 40, 20, Y + 10)).toBeLessThan(2.1); expect(lauf([45, 18, Y + 10], 20, -10, Y)).toBeLessThan(2.1); expect(zone(THRON.x, THRON.z)).toBe(3); auf(0, 0)
  })
  it('Mauern halten Kugeln auf, Glas im Hotel nicht; von den Türmen sieht man auf die Auffahrt', () => { expect(bwStrahl(X + 30, Y + 2, Z - 40, X + 30, Y + 2, Z)).not.toBeNull(); expect(bwStrahl(TURM.x + 14, 2, TURM.z + 40, TURM.x + 14, 2, TURM.z + 28)).toBeNull(); const t = POSTEN.find((p) => p.typ === 'armbrust')!; expect(bwStrahl(t.x + 0.6, t.y + 1.5, t.z, X + 100, Y, Z)).toBeNull() })
  it('Schilde helfen von vorn, nicht von hinten, beim Schlagen oder gegen Explosionen', () => { expect(durch('wache', true, false, 'waffe')).toBeLessThan(0.5); expect(durch('wache', false, false, 'waffe')).toBe(1); expect(durch('wache', true, true, 'waffe')).toBe(1); expect(durch('wache', true, false, 'knall')).toBe(1); expect(durch('axt', true, false, 'waffe')).toBe(1) })
})
describe('Update 248: Lkw und Container', () => {
  it('Zollhof: Lkw, Kalle und die Türen der Container stehen frei', () => { for (const q of ZOLLHOF.lkw) for (let k = 3; k > -13; k -= 1) { const x = q.x + Math.sin(q.h) * k, z = q.z + Math.cos(q.h) * k; expect(portPush(x, z, 0)).toBeNull(); expect(cityPush(x, z)).toBeNull(); for (let t = 0; t < 300; t += 3) if (portBotPush(x, z, 1, t)) throw new Error('Lkw im Weg') } for (const q of ZOLLHOF.kisten) { expect(portPush(q.x, q.z - 7, 0)).toBeNull(); expect(portPush(q.x, q.z, 0)).not.toBeNull() } expect(portPush(ZOLLHOF.kalle.x, ZOLLHOF.kalle.z, 0)).toBeNull() })
  it('der Auflieger folgt der Zugmaschine und richtet sich geradeaus wieder aus', () => { const u = {}; let x = 0, z = 0, h = 0, a = 0; lkwZug(u, x, z, h); for (let i = 0; i < 120; i++) { h += 0.012; x += Math.sin(h) * 0.25; z += Math.cos(h) * 0.25; a = lkwZug(u, x, z, h) } expect(a).toBeLessThan(-0.25); for (let i = 0; i < 300; i++) { x += Math.sin(h) * 0.25; z += Math.cos(h) * 0.25; a = lkwZug(u, x, z, h) } expect(Math.abs(a)).toBeLessThan(0.02); expect(Math.hypot(lkwTuer(0, 0, 0, 0).x, lkwTuer(0, 0, 0, 0).z + 12.95)).toBeLessThan(0.1) })
  it('Inhalt ist für alle gleich und gültig', () => { for (const id of ['zoll0', '#1f5fae']) { expect(inhalt(id, 5)).toEqual(inhalt(id, 5)); for (const i of inhalt(id, 5)) expect(WARE[i]).toBeTruthy() } })
})
