import { beforeEach, describe, expect, it } from 'vitest'
import { AIR, ERZE, FEST, GR, N, art, dauer, ecke, entpacke, erzeuge, fels, gStand, grabbar, grubeBoden, grubeDecke, grubeFlug, grubeSchritt, naechstes, packe, passt, zelle, zi, zielZelle } from './grube'
import { BK, bkDazu, bkLeer, bkPush, bkTop } from './baukasten'
import { haut } from './grubeFels'
import { hillH } from './mountains'
import { groundAt, newWalker, stepWalker, type Walker } from './foot'
const lauf = (w: Walker, n: number, fwd = true, look = 0) => { for (let i = 0; i < n; i++) w = stepWalker(w, { fwd, back: false, left: false, right: false, look }, 1 / 60); return w }
const grab = (i: number, j: number, k: number) => { const n = zi(i, j, k); gStand.weg.add(n); if (gStand.g) gStand.g[n] = AIR }
describe('Erzgrube', () => {
  beforeEach(() => { gStand.feld = 1; gStand.g = null; gStand.bild = null; gStand.weg = new Set() })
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
    for (let i = 0; i < 60 * 5; i++) w = stepWalker({ ...w, h: -Math.PI / 2 }, { fwd: true, back: false, left: false, right: false, jump: i < 150, kletter: i < 150 ? 1 : 0 }, 1 / 60); expect(w.y).toBeCloseTo(0, 1); expect(w.x).toBeLessThan(GR.x0 + 5 * GR.c)
    expect(grubeDecke(GR.x0 + 5, GR.z, 0)).toBeCloseTo(2 * GR.c); expect(grubeBoden(GR.x0 + 5.5 * GR.c, GR.z, 0)).toBeCloseTo(y); expect(groundAt(GR.x0 + 5.5 * GR.c, GR.z, 0, -4)).toBeCloseTo(y)
  })
  it('im engen Schacht klettert man mit Springen', () => {
    const b = GR.b0, m = 10; for (const j of [0, 1, 2, 3]) { grab(5, b + j, m) } grab(4, b, m); const x = GR.x0 + 5.5 * GR.c; let w: Walker = { ...newWalker(x, GR.z, Math.PI / 2, 0), lvl: -4 }
    for (let i = 0; i < 60 * 4; i++) w = stepWalker(w, { fwd: false, back: false, left: false, right: false, jump: true, kletter: 1 }, 1 / 60); expect(w.y).toBeGreaterThan(6)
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
  const K = (w: Walker, n: number, kletter: number, fwd = false) => { for (let i = 0; i < n; i++) w = stepWalker(w, { fwd, back: false, left: false, right: false, jump: kletter > 0, kletter }, 1 / 60); return w }
  it('Springen halten klettert überall am Fels hoch, oben zieht man sich von selbst hinauf', () => {
    const b = GR.b0, m = 10, d: Array<[number, number, number]> = [[1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2], [0, 1, 0], [0, -1, Math.PI]]
    for (const hoch of [1, 2, 4]) for (const [a, c, h] of d) for (const dreh of [0, Math.PI]) {
      gStand.weg = new Set(); gStand.g = null; for (let j = 0; j <= hoch; j++) grab(8, b + j, m); for (const n of [1, 2]) grab(8 + a * n, b + hoch, m + c * n); const x = GR.x0 + 8.5 * GR.c, z = GR.z, ziel = ecke(0, b + hoch, 0).y
      let w: Walker = { ...newWalker(x, z, h + dreh, 0), lvl: -4 }; w = K(w, 60 * 7, 1); expect(w.y, `${hoch}/${a}/${c}/${dreh}`).toBeGreaterThan(ziel - 0.05); w = K(w, 60, 0); expect(w.y).toBeCloseTo(ziel, 0); expect(Math.hypot(w.x - x, w.z - z)).toBeGreaterThan(0.7)
    }
  })
  it('loslassen = festhalten, Umschalt = runter, kurzer Sprung bleibt ein Sprung', () => {
    const b = GR.b0, m = 10; for (let j = 0; j < 4; j++) grab(8, b + j, m); let w: Walker = { ...newWalker(GR.x0 + 8.5 * GR.c, GR.z, 0, 0), lvl: -4 }; w = K(w, 90, 1); const y = w.y; expect(y).toBeGreaterThan(1.8); w = K(w, 90, 0); expect(w.y).toBeCloseTo(y, 1); w = K(w, 150, -1); expect(w.y).toBeLessThan(0.1); w = K(w, 5, 1); w = K(w, 60, 0); expect(w.y).toBeCloseTo(0, 1)
  })
  it('man kann durch keine Wand schauen: jeder Blick durch Fels trifft die gezeichnete Fläche', () => {
    let s = 11; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    for (let lauf = 0; lauf < 6; lauf++) {
      gStand.feld = lauf + 1; gStand.g = null; gStand.weg = new Set(); for (let n = 0; n < 70; n++) { const i = 1 + Math.floor(R() * 9), j = 7 + Math.floor(R() * 4), k = 7 + Math.floor(R() * 4); if (art(i, j, k) > 0 && art(i, j, k) !== FEST) grab(i, j, k) }
      const D: number[][] = []; for (const a of [0, 1]) for (const b of [0, 1, 2]) for (const c of [0, 1, 2]) { const q = haut(a, b, c, 6); if (q) for (let t = 0; t < q.ix.length; t += 3) D.push([0, 1, 2].flatMap((u) => [0, 1, 2].map((v) => q.p[q.ix[t + u] * 3 + v]))) }
      const trifft = (o: number[], r: number[], l: number) => D.some((t) => { const e1 = [t[3] - t[0], t[4] - t[1], t[5] - t[2]], e2 = [t[6] - t[0], t[7] - t[1], t[8] - t[2]], X = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], P = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], p = X(r, e2), det = P(e1, p); if (Math.abs(det) < 1e-9) return false; const q = [o[0] - t[0], o[1] - t[1], o[2] - t[2]], u = P(q, p) / det; if (u < -1e-4 || u > 1.0001) return false; const w = X(q, e1), v = P(r, w) / det; if (v < -1e-4 || u + v > 1.0001) return false; const d = P(e2, w) / det; return d > 0 && d < l })
      // Um eine Ecke herum (höchstens fünf Schritte Umweg) darf man schauen, abgeschlagene Kanten sind erlaubt
      const nah = (a: number[], b: number[]): boolean => { let l = [a]; const da = new Set([a.join()]); for (let s2 = 0; s2 < 6; s2++) { const neu: number[][] = []; for (const q of l) { if (q.join() === b.join()) return true; if (s2 < 5) for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const t = [q[0] + x, q[1] + y, q[2] + z]; if (art(t[0], t[1], t[2]) === AIR && !da.has(t.join())) { da.add(t.join()); neu.push(t) } } } l = neu } return false }
      let n = 0; for (let v = 0; v < 900 && n < 260; v++) { const i = 1 + Math.floor(R() * 9), j = 7 + Math.floor(R() * 4), k = 7 + Math.floor(R() * 4); if (art(i, j, k) !== AIR) continue; const e = ecke(i, j, k), o = [e.x + 0.5 + R() * 1.4, e.y + 0.5 + R() * 1.4, e.z + 0.5 + R() * 1.4], w = R() * 6.283, h = R() * 2 - 1, q = Math.sqrt(1 - h * h), r = [Math.cos(w) * q, h, Math.sin(w) * q]; let l = 0, stein = 0, vor = [i, j, k]; for (let d = 0; d < 9; d += 0.03) { const c = zelle(o[0] + r[0] * d, o[1] + r[1] * d, o[2] + r[2] * d), t = art(...c); if (t !== AIR) stein++; else if (stein) { l = d; break } else vor = c } const E = [0, 1, 2].map((a) => o[a] + r[a] * l), [ei, ej, ek] = zelle(E[0], E[1], E[2]); if (!l || ei < 1 || ei > 10 || ej < 7 || ej > 10 || ek < 7 || ek > 10 || nah(vor, [ei, ej, ek])) continue; n++; expect(trifft(o, r, l + 1.2), `Feld ${lauf + 1}: ${o.map((a) => a.toFixed(2))} → ${E.map((a) => a.toFixed(2))} (${stein * 3} cm Fels, ${vor} → ${[ei, ej, ek]})`).toBe(true) }
      expect(n).toBeGreaterThan(8)
    }
  })
  it('der sichtbare Fels ragt nie in den begehbaren Raum, der Boden bleibt flach', () => {
    for (const [i, j, k] of [[4, GR.b0, 10], [5, GR.b0, 10], [5, GR.b0, 11], [5, GR.b0 - 1, 11], [6, GR.b0 + 1, 10], [6, GR.b0, 10]] as const) grab(i, j, k); let n = 0, t = 0
    for (const a of [0, 1]) for (const b of [0, 1]) for (const c of [1, 2]) { const t0 = performance.now(), q = haut(a, b, c, 6); t = Math.max(t, performance.now() - t0); if (!q) continue; for (let v = 0; v < q.p.length; v += 3) { n++; const [x, y, z] = [q.p[v], q.p[v + 1], q.p[v + 2]], nx = q.n[v], ny = q.n[v + 1], nz = q.n[v + 2]; if (x < GR.x0) continue; expect(art(...zelle(x - nx * 0.4, y - ny * 0.4, z - nz * 0.4)), `${x},${y},${z}`).not.toBe(AIR) } expect(Math.max(...q.ix)).toBeLessThan(q.p.length / 3) }
    expect(n).toBeGreaterThan(800); expect(t).toBeLessThan(400); 
  })
  it('die Felshaut ist dicht: außer am Mundloch gibt es nirgends einen offenen Rand, auch nicht vorn und nicht, wenn alles weg ist', () => {
    let s = 5; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    const dicht = (A: number, B: number[], C: number) => {
      const kanten = new Map<string, { n: number; p: number[] }>()
      for (let a = 0; a < A; a++) for (let b = B[0]; b < B[1]; b++) for (let c = 0; c < C; c++) { const q = haut(a, b, c, 6); if (!q) continue
        const K = (v: number) => [0, 1, 2].map((u) => Math.round(q.p[v * 3 + u] * 200)).join(), P = (v: number) => [q.p[v * 3], q.p[v * 3 + 1], q.p[v * 3 + 2]]
        for (let t = 0; t < q.ix.length; t += 3) for (let e = 0; e < 3; e++) { const u = q.ix[t + e], v = q.ix[t + ((e + 1) % 3)], x = K(u), y = K(v); if (x === y) continue; const vor = x < y, k = vor ? `${x}|${y}` : `${y}|${x}`, o = kanten.get(k); if (o) o.n += vor ? 1 : -1; else kanten.set(k, { n: vor ? 1 : -1, p: P(u) }) } }
      expect(kanten.size).toBeGreaterThan(500); return [...kanten.values()].filter((q) => q.n !== 0).map((q) => q.p)
    }
    const amMund = (p: number[]) => p[0] < GR.x0 + 0.7 && p[1] > -1.3 && p[1] < 6.1 && Math.abs(p[2] - GR.z) < 4.9
    // alles weggesprengt
    const g = erzeuge(1); for (let n = 0; n < N; n++) if (grabbar(g[n])) g[n] = AIR; gStand.g = g
    expect(dicht(Math.ceil(GR.nx / 6), [0, Math.ceil(GR.ny / 6)], Math.ceil(GR.nz / 6)).filter((p) => !amMund(p)).slice(0, 5)).toEqual([])
    // kreuz und quer direkt hinter der vorderen Wand
    for (let l = 0; l < 3; l++) { gStand.feld = l + 1; gStand.g = null; for (let n = 0; n < 90; n++) { const i = Math.floor(R() * 5), j = 5 + Math.floor(R() * 7), k = 5 + Math.floor(R() * 9); if (grabbar(art(i, j, k))) grab(i, j, k) } ; expect(dicht(2, [0, 3], 4).filter((p) => !amMund(p) && p[0] < GR.x0 + 10 * GR.c && p[1] > -19 && p[1] < 14).slice(0, 5)).toEqual([]) }
  })
  it('über dem Mundloch ist Mauer, im Mundloch nicht', () => { expect(fels(GR.x0 - 0.3, 6, GR.z)).toBe(true); expect(fels(GR.x0 - 0.3, 2, GR.z)).toBe(false) })
  it('Fluganzug: rein durchs Mundloch, steigen bis zur Decke, durch keine Wand und wieder hinaus', () => {
    const f = (w: { x: number; y: number; z: number; h: number }, i: { fwd: number; turn: number; lift: number }, n: number) => { let v = { vx: 0, vy: 0, vz: 0 }, raus = false; for (let q = 0; q < n && !raus; q++) { const r = grubeFlug(w, v, { ...i, fast: true }, 1 / 60); w = r.p; v = r.v; raus = r.raus; expect(passt(w.x, w.y, w.z) || w.x < GR.x0 + 0.5).toBe(true) } return { w, raus } }
    let a = f({ x: GR.x0 + 2, y: 1, z: GR.z, h: Math.PI / 2 }, { fwd: 1, turn: 0, lift: 0 }, 120); expect(a.raus).toBe(false); expect(a.w.x).toBeGreaterThan(GR.x0 + 3); a = f(a.w, { fwd: 0, turn: 0, lift: 1 }, 90); expect(a.w.y).toBeGreaterThan(1); expect(a.w.y).toBeLessThan(6)
    a = f({ ...a.w, y: 1, h: -Math.PI / 2 }, { fwd: 1, turn: 0, lift: 0 }, 200); expect(a.raus).toBe(true)
    const g = erzeuge(1); for (let n = 0; n < N; n++) if (grabbar(g[n])) g[n] = AIR; gStand.g = g
    for (const h of [0, 1.1, 2.2, 3.3, 5.5]) { const b = f({ x: GR.x0 + 20, y: 0, z: GR.z, h }, { fwd: 1, turn: 0.1, lift: h > 2 ? -0.4 : 0.3 }, 300); expect(b.raus).toBe(false) }
  })
  it('Bauen in der leeren Grube: Schräge hochlaufen, auf der Platte stehen, gegen die Wand laufen und fliegen', () => {
    const g = erzeuge(1); for (let n = 0; n < N; n++) if (grabbar(g[n])) g[n] = AIR; gStand.g = g; const y = grubeBoden(302.5, 1432.5, 0), t = (id: string, t: 0 | 1 | 2, i: number, Y: number, r: number) => bkDazu({ id, u: 'a', t, i, j: 286, y: Y, r, hp: BK.HP, g: true }); expect(y).toBeLessThan(-14)
    try {
      t('t-1', 1, 60, y, 1); t('t-2', 0, 61, y + BK.H, 0); const w = lauf({ ...newWalker(298, 1432.5, Math.PI / 2), y, lvl: -4 }, 110); expect(w.x).toBeGreaterThan(305); expect(w.y).toBeCloseTo(y + BK.H + BK.D, 1)
      t('t-3', 2, 61, y + BK.H, 1); expect(lauf(w, 200).x).toBeLessThan(310)
      let f = { x: 306, y: y + BK.H + 0.6, z: 1432.5, h: Math.PI / 2 }, v = { vx: 0, vy: 0, vz: 0 }; for (let q = 0; q < 120; q++) { const r = grubeFlug(f, v, { fwd: 1, turn: 0, lift: -0.2, fast: false, top: bkTop, push: bkPush }, 1 / 60); f = r.p; v = r.v } expect(f.x).toBeLessThan(310); expect(f.y).toBeGreaterThan(y + BK.H)
    } finally { bkLeer() }
  })
})
