import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { BURG, burgStand } from './bauwerk'
import { makeBurg } from './burgSys'

/** Zwei Spieler im selben Schloss, verbunden wie über das Netz */
function zwei() {
  const X = BURG.x, Z = BURG.z, ort = { a: { x: X + 90, z: Z }, b: { x: X + 90, z: Z + 4 } } as Record<string, { x: number; z: number }>, hp = { a: 0, b: 0 } as Record<string, number>, lohn = { a: 0, b: 0 } as Record<string, number>, post: Array<[string, Record<string, unknown>]> = []
  const mach = (id: 'a' | 'b') => { const o = id === 'a' ? 'b' : 'a'; return makeBurg({ THREE, scene: new THREE.Scene(), id, stuecke: [], ich: () => ({ ...ort[id], y: 0, sp: 0, fuss: true, ok: true, ko: false, du: false }), leute: () => [{ id: o, name: o, ...ort[o], y: 0, sp: 0, fuss: true }], figur: () => new THREE.Group(), pose: () => undefined, sicht: () => true, treffer: (n) => { hp[id] += n }, hieb: (n) => { hp[id] += n }, say: () => undefined, ton: () => undefined, lohn: (c) => { lohn[id] += c }, senden: (p) => { post.push([o, JSON.parse(JSON.stringify(p)) as Record<string, unknown>]) } }) }
  const S = { a: mach('a'), b: mach('b') } as Record<string, ReturnType<typeof makeBurg>>, lauf = (sek: number) => { for (let i = 0; i < sek * 20; i++) { for (const id of ['a', 'b']) S[id].tick(0.05); for (const [zu, p] of post.splice(0)) S[zu].empfang(p, zu === 'a' ? 'b' : 'a') } }
  return { S, ort, hp, lohn, lauf }
}
describe('Schloss zu zweit', () => {
  it('beide sehen dieselben Ritter, Treffer des Gasts zählen, Schlüssel, Tür und Schatz sind gemeinsam', () => {
    const { S, ort, hp, lohn, lauf } = zwei(), X = BURG.x, Z = BURG.z; lauf(2); expect(S.b.dev().host).toBe('a'); expect(S.a.dev().runde).toBe(S.b.dev().runde)
    // die Torwachen greifen an und treffen auch den Gast
    ort.a = { x: X + 72, z: Z }; ort.b = { x: X + 70, z: Z + 5 }; lauf(12); expect(hp.a + hp.b).toBeGreaterThan(20); expect(hp.b).toBeGreaterThan(0)
    const nah = S.a.dev().ritter.every((r, i) => Math.hypot(r.w.x - S.b.dev().ritter[i].w.x, r.w.z - S.b.dev().ritter[i].w.z) < 2); expect(nah).toBe(true)
    // der Gast besiegt alle
    for (const z of S.b.ziele()) z.hit(500); lauf(1); expect(S.a.dev().ritter.every((r) => r.tot > 0)).toBe(true); expect(S.b.dev().ritter.every((r) => r.tot > 0)).toBe(true); expect(S.b.dev().schluessel).not.toBeNull()
    const k = S.b.dev().schluessel!; ort.b = { x: k.x, z: k.z }; expect(S.b.taste()).toBe(true); lauf(1); expect(S.a.dev().schluessel).toBeNull(); expect(S.b.dev().schluessel).toBeNull()
    ort.b = { x: X - 32.4, z: Z + 15 }; expect(S.b.taste()).toBe(true); expect(burgStand.tuer).toBe(1); ort.b = { x: X - 40.7, z: Z - 1 }; expect(S.b.hinweis()).toContain('Königskrone'); S.b.taste(); lauf(1); expect(S.a.dev().taken).toBe(S.b.dev().taken); expect(S.b.dev().taken).toBeGreaterThan(0)
    ort.a = { x: X - 40.7, z: Z - 1 }; expect(S.a.hinweis() ?? '').not.toContain('Königskrone'); ort.b = { x: X + 100, z: Z }; lauf(1); expect(lohn.b).toBe(260); expect(lohn.a).toBe(0); S.a.dispose(); S.b.dispose()
  })
})
