import * as THREE from 'three'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { istWeg, loadCarry, saveCarry, setzWeg, toggleCarry, type Carry } from './carry'
import { FAHR, FRIST, W_MAX, auspacken, einpacken, liesInhalt, makeKoffer, type KofferAuto, type KofferUi, type Stueck } from './kofferraum'
import { ARTEN, PACK_MAX, WARE, dazu, type Vorrat } from './silvester'

const speicher = new Map<string, string>()
beforeEach(() => { speicher.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, v: string) => void speicher.set(k, v), removeItem: (k: string) => void speicher.delete(k) }) })
type Lage = { K: ReturnType<typeof makeKoffer>; w: Stueck[]; f: Vorrat; frist: Record<string, number>; ui: KofferUi | null; p: { x: number; y: number; z: number; h: number; lvl: number; fuss: boolean; ok: boolean; faehrt: boolean }; auto: boolean; brand: Vorrat[]; steht: boolean }
/** Zwei Spieler, a hat das Auto pk1 geparkt; beide stehen am Heck */
function zwei() {
  const post: Array<[string, Record<string, unknown>]> = [], ids = ['anna', 'bert'], S: Record<string, Lage> = {}
  const mach = (id: string) => {
    const s: Lage = (S[id] = { K: null as never, w: [], f: {}, frist: {}, ui: null, p: { x: 0, y: 0, z: 0, h: 0, lvl: 0, fuss: true, ok: true, faehrt: false }, auto: true, brand: [], steht: true })
    s.K = makeKoffer({ THREE, scene: new THREE.Scene(), id, ich: () => s.p, auto: (): KofferAuto | null => (s.auto ? { key: 'pk1', von: id === 'anna' ? '' : 'anna', x: 0, y: 0, z: 0, h: 0 } : null), steht: (k) => k === 'pk1' && id === 'anna' && s.steht, boden: () => 0, wasser: (x) => (x > 500 ? 0.4 : null), waffen: () => s.w, ablegen: (k, b) => { s.w = s.w.filter((q) => q.k !== k); s.frist[k] = b }, nehmen: (q) => { if (s.w.some((o) => o.k === q.k)) return 'doppelt'; if (s.w.length >= 3) return 'voll'; s.w = [...s.w, q]; delete s.frist[q.k]; return null }, frist: (k, b) => { s.frist[k] = b }, imAuto: () => [],
      feuer: { da: () => s.f, geben: (a) => { const v = a ? { [a]: s.f[a] } : s.f; s.f = a ? Object.fromEntries(Object.entries(s.f).filter(([k]) => k !== a)) : {}; return v }, nehmen: (v) => { const r: Vorrat = {}; for (const k of ARTEN) if (v[k]) { const alt = s.f[k] ?? 0; s.f = dazu(s.f, k, v[k]!); const n = v[k]! - (s.f[k]! - alt); if (n) r[k] = n } return r }, kiste: () => true, alles: () => { const v = s.f; s.f = {}; return v }, brand: (_x, _y, _z, v) => { s.brand.push(v) }, alt: () => null },
      beute: { geben: () => ({}), nehmen: () => undefined }, modell: () => new THREE.Group(), say: () => undefined, ton: () => undefined, senden: (p) => { for (const o of ids) if (o !== id) post.push([o, JSON.parse(JSON.stringify({ ...p, u: id }))]) }, zeig: (u) => { s.ui = u } })
  }
  ids.forEach(mach)
  const netz = () => { while (post.length) for (const [zu, p] of post.splice(0)) if (S[zu]) { if (p.k === 'kn') S[zu].K.bekommt(p); else S[zu].K.empfang(p, p.u as string) } }, lauf = (n = 1) => { for (let i = 0; i < n * 10; i++) { for (const id of ids) S[id].K.tick(0.1); netz() } }
  return { S, a: S.anna, b: S.bert, netz, lauf, post }
}
const anzahl = (l: Stueck[]) => l.map((q) => q.k).sort()
describe('Kofferraum und Tasche', () => {
  it('Waffen und Feuerwerk einladen, mitfahren und wieder herausnehmen', () => {
    const { a, lauf } = zwei(); a.w = [{ k: 'pistol', o: 'anna' }, { k: 'rifle', o: '' }]; a.f = { boeller: 20, rgold: 3 }
    expect(a.K.hinweis()).toContain('Kofferraum'); a.K.taste(); a.K.rein('alles'); expect(a.w).toEqual([]); expect(a.f).toEqual({}); expect(a.frist.pistol).toBe(0); expect(a.ui?.drin?.w).toHaveLength(2)
    a.K.zu(); a.K.um('pk1', FAHR); a.p.fuss = false; a.p.faehrt = true; lauf(12); a.p.fuss = true; a.p.faehrt = false; a.K.um(FAHR, 'pk1'); a.K.taste(); a.K.raus('rgold'); expect(a.f).toEqual({ rgold: 3 }); a.K.raus('pistol'); expect(anzahl(a.w)).toEqual(['pistol']); a.K.raus('alles'); expect(anzahl(a.w)).toEqual(['pistol', 'rifle']); expect(a.f.boeller).toBe(20); expect(a.K.dev().mein.size).toBe(0); expect(speicher.size).toBe(0)
  })
  it('ein Freund lädt in mein Auto und nimmt etwas heraus, nichts verdoppelt sich', () => {
    const { a, b, netz } = zwei(); b.w = [{ k: 'smg', o: 'bert' }]; b.f = { kerze: 5 }; b.K.taste(); netz(); b.K.rein('alles'); netz(); expect(b.w).toEqual([]); expect(b.frist.smg).toBeGreaterThan(Date.now()); expect(b.ui?.drin?.w).toHaveLength(1)
    a.K.taste(); a.K.raus('smg'); expect(anzahl(a.w)).toEqual(['smg']); b.K.raus('smg'); netz(); expect(b.w).toEqual([]); b.K.raus('kerze'); netz(); expect(b.f).toEqual({ kerze: 5 }); expect(a.K.dev().mein.size).toBe(0)
  })
  it('antwortet niemand, kommt alles zurück', () => { const { b, post, S } = zwei(); b.w = [{ k: 'smg', o: 'bert' }]; b.K.taste(); b.K.rein('alles'); expect(b.w).toEqual([]); post.length = 0; for (let i = 0; i < 90; i++) S.bert.K.tick(0.1); expect(anzahl(b.w)).toEqual(['smg']) })
  it('nach dem Tod bleibt alles liegen; wer es aufhebt, hat es, und nur einer', () => {
    const { a, b, netz, lauf } = zwei(); a.w = [{ k: 'pistol', o: 'anna' }, { k: 'rocket', o: '' }]; a.f = { bat49: 2 }; expect(a.K.tod(40, 0, 5, 0, true)).toBe(true); netz(); expect(a.w).toEqual([]); expect(a.f).toEqual({}); expect(a.frist.pistol).toBeGreaterThan(Date.now() + FRIST - 5000); expect(b.K.dev().taschen.size).toBe(1); expect(a.K.meine()).toEqual([{ x: 40, z: 5 }])
    b.w = [{ k: 'smg', o: '' }, { k: 'rifle', o: '' }]; b.p.x = 40; b.p.z = 5; expect(b.K.hinweis()).toContain('aufheben'); b.K.taste(); netz(); expect(anzahl(b.w)).toEqual(['pistol', 'rifle', 'smg']); expect(b.f).toEqual({ bat49: 2 }); expect(a.K.dev().taschen.size).toBe(1)
    a.p.x = 40; a.p.z = 5; expect(a.K.hinweis()).toBe('Deine Sachen aufheben (G)'); a.K.taste(); netz(); expect(anzahl(a.w)).toEqual(['rocket']); expect(b.K.dev().taschen.size).toBe(0); lauf(25); expect(a.K.dev().taschen.size + b.K.dev().taschen.size).toBe(0); expect(a.K.tod(0, 0, 0, 0, false)).toBe(false)
  })
  it('Auto explodiert: Feuerwerk brennt, Waffen liegen daneben. Auto weg: Inhalt kommt ins nächste', () => {
    const { a, lauf } = zwei(); a.w = [{ k: 'pistol', o: 'anna' }]; a.f = { boeller: 10 }; a.K.taste(); a.K.rein('alles'); a.K.knall('pk1', 0, 0, 0); expect(a.brand).toEqual([{ boeller: 10 }]); expect(a.K.dev().taschen.size).toBe(1); expect(a.frist.pistol).toBeGreaterThan(Date.now())
    a.p.x = [...a.K.dev().taschen.values()][0].x; a.p.z = [...a.K.dev().taschen.values()][0].z; a.K.taste(); a.K.taste(); a.K.rein('alles'); a.K.zu(); a.steht = false; lauf(12); expect(a.K.dev().mein.size).toBe(0); expect(a.K.dev().rest().w).toHaveLength(1); a.p.fuss = false; a.p.faehrt = true; lauf(2); expect(a.K.dev().mein.get(FAHR)?.w).toHaveLength(1)
  })
  it('Neuladen verliert nichts, und wer mein Auto nimmt, hat auch den Kofferraum', () => {
    const { a, b, netz, lauf } = zwei(); a.w = [{ k: 'pistol', o: 'anna' }]; a.f = { kerze: 4 }; a.K.taste(); a.K.rein('alles'); a.K.zu(); const neu = zwei(); expect(neu.a.K.dev().rest()).toEqual({ w: [{ k: 'pistol', o: 'anna' }], f: { kerze: 4 } })
    b.K.uebernimm({ key: 'pk1', von: 'anna' }); a.steht = false; b.p.fuss = false; b.p.faehrt = true; netz(); lauf(1); expect(b.K.dev().mein.get(FAHR)?.w).toHaveLength(1); expect(a.K.dev().mein.size).toBe(0); expect(a.frist.pistol).toBeGreaterThan(Date.now())
  })
  it('Grenzen und ungültige Daten', () => {
    const viele = Array.from({ length: 15 }, () => ({ k: 'smg' as const, o: '' })), r = einpacken({ w: [], f: { kerze: 1 } }, { w: viele, f: { kerze: 9999 } }); expect(r.drin.w).toHaveLength(W_MAX); expect(r.rest.w).toHaveLength(3); expect(r.drin.f.kerze).toBe(WARE.kerze.pack * PACK_MAX); expect(r.drin.f.kerze! + r.rest.f.kerze!).toBe(10000)
    expect(auspacken({ w: [], f: { kerze: 2 } }, { w: viele, f: { kerze: 5 } })).toEqual({ drin: { w: [], f: {} }, da: { w: [], f: { kerze: 2 } } }); expect(liesInhalt({ w: [['bombe', 'x'], ['smg', 5], 3], f: { kerze: -4 }, s: ['a', 2, 99] })).toEqual({ w: [{ k: 'smg', o: '' }], f: {}, s: [2] }); expect(liesInhalt(null)).toEqual({ w: [], f: {} })
  })
  it('Waffe unterwegs liegt nicht gleichzeitig unter dem Bett', () => {
    let c: Carry = { on: ['pistol', 'smg'], known: ['pistol', 'smg'] }; c = setzWeg(c, 'pistol', 0); expect(c.on).toEqual(['smg']); expect(istWeg(c, 'pistol')).toBe(true); expect(toggleCarry(c, 'pistol')).toBeNull(); saveCarry('x', c); expect(istWeg(loadCarry('x'), 'pistol')).toBe(true); c = setzWeg(c, 'pistol', null); expect(c.weg).toBeUndefined(); expect(toggleCarry(c, 'pistol')?.on).toContain('pistol')
  })
})
