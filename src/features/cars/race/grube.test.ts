import { beforeEach, describe, expect, it } from 'vitest'
import { AIR, ERZE, FEST, GR, N, art, dauer, ecke, entpacke, erzeuge, fels, gStand, grabbar, grubeBoden, grubeDecke, grubeSchritt, naechstes, packe, zelle, zi, zielZelle } from './grube'
import { hillH } from './mountains'
import { groundAt, newWalker, stepWalker, type Walker } from './foot'
const lauf = (w: Walker, n: number, fwd = true, look = 0) => { for (let i = 0; i < n; i++) w = stepWalker(w, { fwd, back: false, left: false, right: false, look }, 1 / 60); return w }
const grab = (i: number, j: number, k: number) => { const n = zi(i, j, k); gStand.weg.add(n); if (gStand.g) gStand.g[n] = AIR }
describe('Erzgrube', () => {
  beforeEach(() => { gStand.feld = 1; gStand.g = null; gStand.weg = new Set() })
  it('jedes Feld hat Gold, aber der Fels überwiegt; nichts bricht zum Himmel durch', () => {
    for (const f of [1, 2, 3]) { const g = erzeuge(f), z = new Map<number, number>(); for (const t of g) z.set(t, (z.get(t) ?? 0) + 1); expect(z.get(14)!).toBeGreaterThan(60); expect(z.get(14)! / N).toBeLessThan(0.03); for (const e of ERZE) expect(z.get(e.t) ?? 0, e.name).toBeGreaterThan(1)
      for (let n = 0; n < N; n++) if (g[n] !== FEST && g[n] !== AIR) { const i = n % GR.nx, r = Math.floor(n / GR.nx), e = ecke(i, r % GR.ny, Math.floor(r / GR.ny)); expect(hillH(e.x + 1.2, e.z + 1.2)).toBeGreaterThan(e.y + GR.c) } }
  })
  it('man läuft von draußen in den Vorraum und bis an die Felswand', () => {
    let w = newWalker(238, GR.z, Math.PI / 2, 0); w = lauf(w, 60 * 12); expect(w.lvl).toBe(-4); expect(w.x).toBeGreaterThan(GR.x0 + 8); expect(w.x).toBeLessThan(GR.x0 + 4 * GR.c); expect(w.y).toBeCloseTo(0); w = lauf({ ...w, h: -Math.PI / 2 }, 60 * 14); expect(w.lvl ?? 0).toBe(0); expect(w.x).toBeLessThan(GR.e0)
  })
  it('graben: geradeaus durch, nach unten fallen, wieder hochklettern', () => {
    const b = GR.b0, m = 10; grab(4, b, m); grab(5, b, m); grab(5, b - 1, m); grab(6, b - 1, m); const y = ecke(0, b - 1, 0).y
    let w: Walker = { ...newWalker(GR.x0 + 8, GR.z, Math.PI / 2, 0), lvl: -4 }; w = lauf(w, 60 * 5); expect(w.y).toBeCloseTo(y, 1); expect(w.x).toBeGreaterThan(GR.x0 + 6 * GR.c)
    w = lauf({ ...w, h: -Math.PI / 2 }, 60 * 5); expect(w.y).toBeCloseTo(0, 1); expect(w.x).toBeLessThan(GR.x0 + 5 * GR.c)
    expect(grubeDecke(GR.x0 + 5, GR.z, 0)).toBeCloseTo(2 * GR.c); expect(grubeBoden(GR.x0 + 5.5 * GR.c, GR.z, 0)).toBeCloseTo(y); expect(groundAt(GR.x0 + 5.5 * GR.c, GR.z, 0, -4)).toBeCloseTo(y)
  })
  it('im engen Schacht klettert man mit Springen und rutscht sonst langsam', () => {
    const b = GR.b0, m = 10; for (const j of [0, 1, 2, 3]) { grab(5, b + j, m) } grab(4, b, m); const x = GR.x0 + 5.5 * GR.c; let w: Walker = { ...newWalker(x, GR.z, Math.PI / 2, 0), lvl: -4 }
    for (let i = 0; i < 60 * 4; i++) w = stepWalker(w, { fwd: false, back: false, left: false, right: false, jump: true }, 1 / 60); expect(w.y).toBeGreaterThan(6); const h = w.y; w = lauf(w, 60, false); expect(h - w.y).toBeLessThan(2); w = lauf(w, 60 * 6, false); expect(w.y).toBeCloseTo(0, 1)
  })
  it('Kopf stößt an die Decke, seitlich gleitet man an der Wand', () => {
    let w: Walker = { ...newWalker(GR.x0 + 5, GR.z, Math.PI / 2, 0), lvl: -4 }, top = 0; for (let i = 0; i < 90; i++) { w = stepWalker(w, { fwd: false, back: false, left: false, right: false, jump: i === 0 }, 1 / 60); top = Math.max(top, w.y) } expect(top).toBeLessThan(2 * GR.c - 1.7); expect(top).toBeGreaterThan(0.5)
    const s = grubeSchritt(GR.x0 + 5, GR.z + 3, GR.x0 + 5.1, GR.z + 3.4, 0); expect(s.wand).toBe(true); expect(s.x).toBeCloseTo(GR.x0 + 5.1)
  })
  it('der Blick wählt die Zelle: vorn, oben, unten', () => {
    const x = GR.x0 + 4 * GR.c - 0.8, z = GR.z; expect(zielZelle(x, 1.45, z, Math.PI / 2, 0)).toMatchObject({ i: 4, j: GR.b0, k: 10 }); expect(zielZelle(x, 1.45, z, Math.PI / 2, -1.3)?.j).toBe(GR.b0 - 1); expect(zielZelle(x, 1.45, z, Math.PI / 2, 1.5, 5)?.j).toBe(GR.b0 + 2); expect(grabbar(FEST)).toBe(false); expect(dauer(3)).toBeGreaterThan(dauer(1)); expect(fels(x, 1, z)).toBe(false); expect(zelle(x, 1, z)).toEqual([3, GR.b0, 10]); expect(art(-1, 0, 0)).toBe(-1)
  })
  it('Spürgerät und Speichern', () => { const g = naechstes(GR.x0 + 8, 0, GR.z, 14)!; expect(g.d).toBeLessThan(14); const s = new Set([0, 7, 8, 999, N - 1]); expect(entpacke(packe(s))).toEqual(s); expect(entpacke('###').size).toBe(0) })
})
