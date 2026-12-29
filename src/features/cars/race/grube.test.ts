import { beforeEach, describe, expect, it } from 'vitest'
import { AIR, ERZE, FEST, GR, N, art, dauer, ecke, entpacke, erzeuge, fels, gStand, grabbar, grubeBoden, grubeDecke, grubeSchritt, leiterAn, naechstes, packe, zelle, zi, zielZelle } from './grube'
import { haut } from './grubeFels'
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
describe('Klettern und Fels', () => {
  beforeEach(() => { gStand.feld = 1; gStand.g = null; gStand.weg = new Set() })
  it('Hüpfen im Einschnitt gegen die Mauer friert das Spiel nicht ein, und man kommt immer hinaus', () => {
    let s = 7; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }, t0 = performance.now()
    for (let run = 0; run < 40; run++) { let w: Walker = { ...newWalker(GR.x0 - 2 - R() * 18, GR.z + (R() - 0.5) * 5, -Math.PI / 2 + (R() - 0.5) * 2, 0), lvl: -4 }; for (let i = 0; i < 200; i++) w = stepWalker(w, { fwd: true, back: false, left: false, right: false, jump: R() < 0.3 }, R() < 0.1 ? 0.05 : 1 / 40); for (let i = 0; i < 500 && (w.lvl ?? 0) !== 0; i++) w = stepWalker({ ...w, h: -Math.PI / 2 }, { fwd: true, back: false, left: false, right: false, jump: i % 9 === 0 }, 1 / 40); expect(w.lvl ?? 0).toBe(0); expect(w.x).toBeLessThan(GR.e0 + 0.5) }
    expect(performance.now() - t0).toBeLessThan(4000)
  })
  it('jede Leiter führt nach oben, egal wohin man schaut, und oben kommt man zu jeder Seite hinaus', () => {
    const b = GR.b0, m = 10, d: Array<[number, number, number]> = [[1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2], [0, 1, 0], [0, -1, Math.PI]]
    for (const hoch of [1, 2, 4]) for (const [a, c, h] of d) for (const wie of ['wand', 'springen'] as const) {
      gStand.weg = new Set(); gStand.g = null; for (let j = 0; j <= hoch; j++) grab(8, b + j, m); for (const n of [1, 2]) { grab(8 + a * n, b + hoch, m + c * n) } if (art(8 + a, b + hoch, m + c) !== AIR) continue
      const x = GR.x0 + 8.5 * GR.c, z = GR.z; let w: Walker = { ...newWalker(x, z, h, 0), lvl: -4 }; const ziel = ecke(0, b + hoch, 0).y
      for (let i = 0; i < 60 * 9 && w.y < ziel + 0.05; i++) w = stepWalker(w, { fwd: wie === 'wand', back: false, left: false, right: false, jump: wie === 'springen' }, 1 / 60); expect(w.y, `${hoch}/${a}/${c}/${wie} hoch`).toBeGreaterThan(ziel - 0.3)
      for (let i = 0; i < 60 * 2; i++) w = stepWalker(w, { fwd: true, back: false, left: false, right: false }, 1 / 60); expect(Math.hypot(w.x - x, w.z - z), `${hoch}/${a}/${c}/${wie} raus`).toBeGreaterThan(1.5); expect(w.y).toBeCloseTo(ziel, 0)
    }
    // auf der Leiter loslassen = festhalten, zurück = runter
    gStand.weg = new Set(); gStand.g = null; for (let j = 0; j < 4; j++) grab(8, b + j, m); let w: Walker = { ...newWalker(GR.x0 + 8.5 * GR.c, GR.z, 0, 0), lvl: -4 }; for (let i = 0; i < 90; i++) w = stepWalker(w, { fwd: true, back: false, left: false, right: false }, 1 / 60); const y = w.y; expect(y).toBeGreaterThan(1.5); w = lauf(w, 60, false); expect(w.y).toBeCloseTo(y, 1); for (let i = 0; i < 120; i++) w = stepWalker(w, { fwd: false, back: true, left: false, right: false }, 1 / 60); expect(w.y).toBeLessThan(0.2)
  })
  it('der sichtbare Fels ragt nie in den begehbaren Raum, der Boden bleibt flach', () => {
    for (const [i, j, k] of [[4, GR.b0, 10], [5, GR.b0, 10], [5, GR.b0, 11], [5, GR.b0 - 1, 11], [6, GR.b0 + 1, 10], [6, GR.b0, 10]] as const) grab(i, j, k); let n = 0, t = 0
    for (const a of [0, 1]) for (const b of [0, 1]) for (const c of [1, 2]) { const t0 = performance.now(), q = haut(a, b, c, 6); t = Math.max(t, performance.now() - t0); if (!q) continue; for (let v = 0; v < q.p.length; v += 3) { n++; const [x, y, z] = [q.p[v], q.p[v + 1], q.p[v + 2]], nx = q.n[v], ny = q.n[v + 1], nz = q.n[v + 2]; if (x < GR.x0) continue; expect(art(...zelle(x - nx * 0.4, y - ny * 0.4, z - nz * 0.4)), `${x},${y},${z}`).not.toBe(AIR) } expect(Math.max(...q.ix)).toBeLessThan(q.p.length / 3) }
    expect(n).toBeGreaterThan(800); expect(t).toBeLessThan(400); expect(leiterAn(5, GR.b0 - 1, 11)).not.toBeNull(); expect(leiterAn(1, GR.b0, 10)).toBeNull()
  })
})
