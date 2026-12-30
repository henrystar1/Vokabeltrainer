import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { BURG, TORBAU, burgStand } from './bauwerk'
import { POSTEN, SCHWARZ, VOGT, makeBurg } from './burgSys'

/** Zwei Spieler im selben Schloss, verbunden wie über das Netz */
function zwei() {
  const X = BURG.x, Z = BURG.z, Y = BURG.y, ort = { a: { x: X + 110, y: Y, z: Z }, b: { x: X + 110, y: Y, z: Z + 4 } } as Record<string, { x: number; y: number; z: number }>, hp = { a: 0, b: 0 } as Record<string, number>, lohn = { a: 0, b: 0 } as Record<string, number>, post: Array<[string, Record<string, unknown>]> = []
  const mach = (id: 'a' | 'b') => { const o = id === 'a' ? 'b' : 'a'; return makeBurg({ THREE, scene: new THREE.Scene(), id, stuecke: [], ich: () => ({ ...ort[id], sp: 0, fuss: true, ok: true, ko: false, du: false }), leute: () => [{ id: o, name: o, ...ort[o], sp: 0, fuss: true }], figur: () => new THREE.Group(), pose: () => undefined, sicht: () => true, treffer: (n) => { hp[id] += n }, hieb: (n) => { hp[id] += n }, say: () => undefined, ton: () => undefined, funken: () => undefined, lohn: (c) => { lohn[id] += c }, senden: (p) => { post.push([o, JSON.parse(JSON.stringify(p)) as Record<string, unknown>]) } }) }
  const S = { a: mach('a'), b: mach('b') } as Record<string, ReturnType<typeof makeBurg>>, lauf = (sek: number) => { for (let i = 0; i < sek * 20; i++) { for (const id of ['a', 'b']) S[id].tick(0.05); for (const [zu, p] of post.splice(0)) S[zu].empfang(p, zu === 'a' ? 'b' : 'a') } }
  const setz = (id: string, x: number, z: number, y = Y) => { ort[id] = { x, y, z } }
  return { S, setz, hp, lohn, lauf, X, Z, Y, O: Y + BURG.o }
}
describe('Schloss zu zweit', () => {
  it('Gitter, Alarm, Nachschub, zwei Schlüssel, Diebesalarm und Schatz sind bei beiden gleich', () => {
    const { S, setz, hp, lohn, lauf, X, Z, Y, O } = zwei(); lauf(1); expect(S.b.dev().host).toBe('a'); expect(S.a.dev().runde).toBe(S.b.dev().runde); expect(S.a.dev().ritter.length).toBe(POSTEN.length)
    // vor dem Tor: Wachen und Schützen treffen beide
    setz('a', X + 76, Z); setz('b', X + 75, Z + 3); lauf(8); expect(hp.a).toBeGreaterThan(0); expect(hp.b).toBeGreaterThan(0)
    // der Gast stemmt das Gitter
    setz('b', TORBAU.gitter + 1.2, Z); expect(S.b.hinweis()).toContain('hochstemmen'); S.b.taste(); lauf(10); expect(burgStand.tor).toBe(1); expect(S.a.dev().alarm).toBe(true); expect(S.b.dev().alarm).toBe(true)
    // der Gast besiegt alle bis auf den Burgvogt: Nachschub kommt
    for (const r of S.b.dev().ritter) if (r.i !== VOGT && r.i !== SCHWARZ) for (let k = 0; k < 5; k++) S.b.empfang({}, 'a'); for (let k = 0; k < 8; k++) { S.b.druck(X, Y, Z, 400); lauf(0.2) }
    lauf(1); for (const r of S.a.dev().ritter) if (r.i !== VOGT) S.a.dev().trifft(r, 9999, ''); lauf(4); expect(S.a.dev().liegt.some((q) => q.n === 2)).toBe(true)
    const v = S.a.dev().ritter[VOGT]; if (v.tot > 0) expect(S.a.dev().nach).toBe(0); else { const n = S.a.dev().nach; lauf(22); expect(S.a.dev().nach).toBeLessThan(n); S.a.dev().trifft(S.a.dev().ritter[VOGT], 9999, ''); expect(S.a.dev().nach).toBe(0) } lauf(1)
    // beide Schlüssel, je einer
    for (const [id, n] of [['a', 1], ['b', 2]] as const) { const k = S[id].dev().liegt.find((q) => q.n === n)!; expect(k).toBeTruthy(); setz(id, k.x, k.z, k.y); expect(S[id].taste()).toBe(true); lauf(0.5) } expect(S.a.dev().hab).toBe(3); expect(S.b.dev().hab).toBe(3); expect(S.b.dev().liegt.length).toBe(0)
    setz('b', X - 53, Z + 10, O); expect(S.b.hinweis()).toContain('aufschließen'); S.b.taste(); expect(burgStand.tuer).toBe(1); setz('b', X - 62.2, Z - 1, O); expect(S.b.hinweis()).toContain('Königskrone'); S.b.taste(); lauf(1)
    expect(burgStand.tor).toBe(0); expect(S.a.dev().diebe).toBe(true); expect(S.a.dev().ritter.filter((r) => r.tot <= 0).length).toBeGreaterThanOrEqual(6); expect(S.a.dev().taken).toBe(S.b.dev().taken); expect(S.b.dev().taken).toBeGreaterThan(0)
    setz('b', X + 135, Z); lauf(1); expect(lohn.b).toBe(260); expect(lohn.a).toBe(0); S.a.dispose(); S.b.dispose()
  })
})
