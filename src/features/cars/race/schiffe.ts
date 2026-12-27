import type * as T from 'three'
import { Batch } from './gfx/meshKit'
import { PLAN, halbBreite, type SchiffArt } from './meer'
type THREE = typeof T
type G = T.Group

/** Schiffsmodelle: Rümpfe aus Spanten (Wulstbug, Steven, Spiegelheck) mit Unterwasseranstrich und Wasserpass, dazu Aufbauten. Bug +z, Wasserlinie y = 0. */
export interface RumpfForm { L: number; W: number; /** Deckshöhe an der Stelle t (0 = Heck, 1 = Bug) */ deck: (t: number) => number; tief: number; /** Völligkeit der Wasserlinie: ab hier läuft der Bug zu */ bugAb: number; /** Überhang des Stevens (m) */ steven: number; wulst?: number; /** halbe Decksbreite */ hb: (z: number) => number; schanz?: number }
const kl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a: number, b: number, k: number) => a + (b - a) * k

export function rumpfTeile(THREE: THREE, f: RumpfForm, m: { bord: T.Material; unten: T.Material; pass: T.Material; deck: T.Material }, b: Batch): void {
  const N = 44, ts = Array.from({ length: N + 1 }, (_, i) => { const u = i / N; return u < 0.5 ? u * 1.06 : 0.53 + (u - 0.5) * 0.94 })
  /** halbe Breite in Höhe y (über/unter Wasser) und z-Lage */
  const wl = (t: number) => (f.W / 2) * (t < 0.14 ? lerp(0.62, 1, Math.sin((t / 0.14) * 1.57)) : t < f.bugAb ? 1 : Math.max(0, 1 - ((t - f.bugAb) / (0.985 - f.bugAb)) ** 1.9))
  const pt = (t: number, y: number, s: number): [number, number, number] => {
    const z = (t - 0.5) * f.L, D = f.deck(t), dk = f.hb(z), w0 = Math.min(wl(t), dk + 0.3), heck = kl(1 - t / 0.2), kiel = -f.tief * (1 - heck ** 1.6 * 0.82)
    let w: number; if (y >= 0) w = lerp(w0, dk, kl(y / D) ** (t > 0.6 ? 1.5 : 0.7)); else { const u = kl((y - kiel) / -kiel); w = w0 * (t < f.bugAb && t > 0.2 ? Math.pow(u, 0.16) : Math.pow(u, 0.16 + 0.5 * Math.max(heck, kl((t - f.bugAb) / (1 - f.bugAb))))) }
    // Steven neigt sich nach vorn, Wulst unter Wasser
    const nah = kl((t - 0.86) / 0.14), zz = z + nah * nah * (y >= 0 ? -f.steven * (1 - kl(y / D)) : -f.steven * 1.0 + (f.wulst ? 0 : (y / f.tief) * f.steven * 0.5))
    return [s * Math.max(0, w), Math.max(y, kiel), zz]
  }
  const haut = (mat: T.Material, ys: ReadonlyArray<(t: number) => number>) => {
    for (const s of [-1, 1]) { const p: number[] = [], ix: number[] = []; for (const y of ys) for (const t of ts) p.push(...pt(t, y(t), s)); const M = N + 1; for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * M + i, c = a + M; if (s > 0) ix.push(a, a + 1, c, a + 1, c + 1, c); else ix.push(a, c, a + 1, a + 1, c, c + 1) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); b.geo(g.toNonIndexed(), mat) }
  }
  const pass = Math.min(0.55, f.tief * 0.12)
  haut(m.unten, [() => -f.tief, () => -f.tief * 0.93, () => -f.tief * 0.75, () => -f.tief * 0.4, () => 0]); haut(m.pass, [() => 0, () => pass]); haut(m.bord, [() => pass, (t) => lerp(pass, f.deck(t), 0.3), (t) => lerp(pass, f.deck(t), 0.65), (t) => f.deck(t) + (f.schanz ?? 0)])
  // Heckspiegel
  { const ys = [-f.tief * 0.18, 0, pass, f.deck(0) * 0.5, f.deck(0) + (f.schanz ?? 0)]; for (let j = 0; j < ys.length - 1; j++) { const a = pt(0, ys[j], 1), c = pt(0, ys[j + 1], 1), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-a[0], a[1], a[2], -c[0], c[1], c[2], a[0], a[1], a[2], a[0], a[1], a[2], -c[0], c[1], c[2], c[0], c[1], c[2]], 3)); g.computeVertexNormals(); b.geo(g, j ? m.bord : m.unten) } }
  // Deck
  { const p: number[] = [], ix: number[] = []; ts.forEach((t, i) => { const a = pt(t, f.deck(t), 1); p.push(-a[0], a[1], a[2], a[0], a[1], a[2]); if (i) { const k = i * 2; ix.push(k - 2, k, k - 1, k - 1, k, k + 1) } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); b.geo(g.toNonIndexed(), m.deck) }
  if (f.wulst) { const g = new THREE.SphereGeometry(1, 20, 14); g.scale(f.W * 0.1, f.tief * 0.3, f.wulst); b.geo(g, m.unten, 0, -f.tief * 0.62, f.L / 2 - f.steven - f.wulst * 0.15) }
  // Ruder und Schraube
  b.box(m.unten, f.W * 0.03 + 0.1, f.tief * 0.8, f.L * 0.028 + 0.3, 0, -f.tief * 0.52, -f.L / 2 + f.L * 0.018)
}
/** Reling: Stützen und Durchzüge entlang der Decksrundung */
export function reling(b: Batch, m: T.Material, hb: (z: number) => number, y: (z: number) => number, z0: number, z1: number, schritt: number, h = 1.05, luecke?: [number, number, 1 | -1]): void {
  const n = Math.max(1, Math.round((z1 - z0) / schritt))
  for (const s of [-1, 1] as const) for (let i = 0; i <= n; i++) {
    const z = z0 + ((z1 - z0) * i) / n, x = s * (hb(z) - 0.12), Y = y(z); if (luecke && s === luecke[2] && z > luecke[0] - 0.2 && z < luecke[1] + 0.2) continue
    b.box(m, 0.05, h, 0.05, x, Y + h / 2, z); if (i === n) continue
    const q = z + (z1 - z0) / n, x2 = s * (hb(q) - 0.12), Y2 = y(q), L = Math.hypot(q - z, x2 - x), zm = (z + q) / 2; if (luecke && s === luecke[2] && zm > luecke[0] && zm < luecke[1]) continue
    for (const k of [1, 0.62, 0.3]) b.box(m, 0.035, 0.035, L + 0.03, (x + x2) / 2, (Y + Y2) / 2 + h * k, zm, Math.atan2(x2 - x, q - z), -Math.atan2(Y2 - Y, L))
  }
}

export function schiffBau(THREE: THREE) {
  const S = (c: number, r = 0.6, me = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me, side: THREE.DoubleSide }), E = (c: number, r = 0.6, me = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me })
  const rot = S(0x7a2c22, 0.85, 0), schwarz = S(0x16181b, 0.7), grau = S(0x7f8a92, 0.62, 0.15), hell = E(0x95a0a8, 0.6, 0.15), deckG = S(0x4d555b, 0.92, 0), weiss = S(0xeef1f2, 0.45), dunkel = E(0x23282d, 0.6, 0.3), glas = E(0x14202a, 0.08, 0.5), gelb = E(0xe8b21c, 0.5), orange = E(0xe8641c, 0.55), stahl = E(0xaab2b8, 0.35, 0.8), gruenD = S(0x3f6d58, 0.9, 0), licht = new THREE.MeshBasicMaterial({ color: 0xfff1c9 })
  const nahm = (b: Batch, g: G): G => { for (const o of b.build(g)) { o.castShadow = o.receiveShadow = true } return g }
  const text = (t: string, w: number, h: number, farbe = '#eef2f5'): T.Mesh => { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round((512 * h) / w); const x = c.getContext('2d')!; x.fillStyle = farbe; x.font = `bold ${Math.round(c.height * 0.8)}px Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 256, c.height * 0.54, 500); const q = new THREE.CanvasTexture(c); q.colorSpace = THREE.SRGBColorSpace; q.anisotropy = 4; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: q, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 })) }
  /** Name beidseitig am Bug */
  const amBug = (g: G, t: string, w: number, h: number, x: number, y: number, z: number, ry: number, farbe?: string) => { for (const s of [-1, 1]) { const m = text(t, w, h, farbe); m.position.set(s * x, y, z); m.rotation.y = s * (Math.PI / 2 - ry); g.add(m) } }
  /** Fensterband */
  const band = (b: Batch, w: number, h: number, d: number, x: number, y: number, z: number, teil = 1.5) => { b.box(glas, w, h, d, x, y, z); const n = Math.max(1, Math.round(w / teil)), k = Math.max(1, Math.round(d / teil)); for (let i = 0; i <= n; i++) b.box(hell, 0.09, h + 0.02, d + 0.06, x - w / 2 + (w * i) / n, y, z); for (let i = 0; i <= k; i++) b.box(hell, w + 0.06, h + 0.02, 0.09, x, y, z - d / 2 + (d * i) / k) }
  const boot = (b: Batch, x: number, y: number, z: number, L = 5.5) => { const g = new THREE.SphereGeometry(1, 16, 10); g.scale(1.05, 0.95, L / 2); b.geo(g, orange, x, y, z); b.box(glas, 1.2, 0.35, 0.8, x, y + 0.72, z + L * 0.18); for (const s of [-1, 1]) { b.box(dunkel, 0.12, 2.2, 0.12, x, y + 0.7, z + s * L * 0.33); b.box(dunkel, 1.2, 0.12, 0.12, x, y + 1.8, z + s * L * 0.33) } }
  const mast = (b: Batch, x: number, y: number, z: number, h: number, r = 0.18) => { b.cyl(hell, r, r * 0.5, h, x, y + h / 2, z, 10); for (const k of [0.45, 0.65, 0.85]) b.box(hell, 3.4 * (1.2 - k), 0.07, 0.07, x, y + h * k, z) }

  const fregatte = (): G => {
    const g = new THREE.Group(), b = new Batch(THREE), P = PLAN.fregatte, hb = (z: number) => halbBreite(P, z), D = P.deck + 0.9 // Wasserlinie liegt bei −0,9
    rumpfTeile(THREE, { L: P.L, W: P.W, tief: P.tief, deck: (t) => D + kl((t - 0.8) / 0.2) ** 2 * 1.5, bugAb: 0.5, steven: 7, hb, wulst: 3 }, { bord: grau, unten: rot, pass: schwarz, deck: deckG }, b)
    // Hubschrauberdeck mit Kreis, Hangar
    b.geo(new THREE.RingGeometry(3.9, 4.25, 40), weiss, 0, D + 0.03, -46.5, 0, -Math.PI / 2); for (const [w, d, x, z] of [[0.35, 3.4, -1.1, -46.5], [0.35, 3.4, 1.1, -46.5], [2.2, 0.35, 0, -46.5], [0.2, 20, 0, -46]]) b.box(weiss, w, 0.02, d, x, D + 0.03, z)
    const turm = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, schraeg = 0.12, m: T.Material = hell) => { const h = y1 - y0, s = h * schraeg, sh = [[z0, 0], [z1, 0], [z1 - s, h], [z0 + s * 0.4, h]].map(([u, v]) => new THREE.Vector2(u, v)), w = x1 - x0, e = new THREE.ExtrudeGeometry(new THREE.Shape(sh), { depth: w, bevelEnabled: false }); e.translate(0, 0, -w / 2); const pa = e.attributes.position; for (let i = 0; i < pa.count; i++) pa.setZ(i, pa.getZ(i) * (1 - (pa.getY(i) / h) * ((2 * s) / w))); e.computeVertexNormals(); b.geo(e, m, (x0 + x1) / 2, y0, 0, -Math.PI / 2) }
    turm(-5, 5, D, D + 6.2, -35, -19, 0.06); b.box(dunkel, 7, 4.6, 0.1, 0, D + 2.4, -35.02); for (let k = 0; k < 9; k++) b.box(grau, 7, 0.05, 0.08, 0, D + 0.4 + k * 0.5, -35.07)
    turm(-5, 5, D, D + 5, -19.5, 21, 0.05); turm(-4.6, 4.6, D + 5, D + 8.2, 2, 19.6, 0.16); turm(-3.4, 3.4, D + 8.2, D + 10.4, 5, 15, 0.2)
    band(b, 8.7, 0.95, 0.4, 0, D + 7.1, 19.0, 0.9); for (const s of [-1, 1]) { b.box(glas, 0.16, 0.95, 7, s * 4.28, D + 7.1, 14.6); for (let k = 0; k < 7; k++) b.box(hell, 0.24, 1, 0.1, s * 4.28, D + 7.1, 11.4 + k * 1.1); b.box(hell, 2.2, 0.12, 3, s * 5.3, D + 5.1, 16.5); b.box(hell, 0.08, 1.1, 3, s * 6.35, D + 5.7, 16.5) }
    // Integrierter Mast mit Radarflächen, drehende Antenne kommt extra
    turm(-2.2, 2.2, D + 10.4, D + 18, 7, 13, 0.14); for (const s of [-1, 1]) { b.box(dunkel, 0.1, 2.2, 2.2, s * 1.88, D + 14.4, 10, 0, 0, s * 0.14); } b.box(dunkel, 2.2, 2.2, 0.1, 0, D + 14.4, 12.35, 0, -0.14); mast(b, 0, D + 18, 10, 6)
    // Schornstein, hinterer Mast, Raketenwerfer, Kuppeln
    turm(-2.6, 2.6, D + 5, D + 10, -14, -5, 0.14); for (const x of [-1.1, 1.1]) b.cyl(schwarz, 0.75, 0.75, 1.2, x, D + 10.3, -9.4, 16); for (let k = 0; k < 6; k++) b.box(dunkel, 5.1, 0.16, 0.1, 0, D + 6.2 + k * 0.4, -4.75 - k * 0.07); mast(b, 0, D + 6.2, -24, 8, 0.24); b.geo(new THREE.SphereGeometry(1.5, 22, 16), weiss, 0, D + 7.4, -29); b.cyl(hell, 1, 1.2, 0.6, 0, D + 6.4, -29, 18); for (const s of [-1, 1]) b.geo(new THREE.SphereGeometry(0.75, 16, 12), weiss, s * 3.2, D + 9.4, 4)
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) b.cyl(grau, 0.34, 0.34, 4.4, s * (1 + (k % 2) * 0.8), D + 6.3 + Math.floor(k / 2) * 0.8, -1.4, 14, Math.PI / 2 - 0.25, 0)
    b.box(hell, 4.6, 0.5, 6.4, 0, D + 0.25, 26); for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) b.box(grau, 0.92, 0.06, 0.86, -1.6 + i * 1.07, D + 0.53, 23.6 + k * 0.98)
    // Fahrstand am Aufbau, Beiboote, Poller, Ankerspill, Bullaugen
    b.box(hell, 1.5, 1.05, 0.55, 3.2, D + 0.52, 21.7); b.geo(new THREE.TorusGeometry(0.3, 0.035, 8, 24), dunkel, 3.2, D + 1.2, 22.05, 0, -0.5); b.box(licht, 0.9, 0.26, 0.03, 3.2, D + 1.15, 21.72, 0, -0.4)
    for (const s of [-1, 1]) { boot(b, s * 5.2, D + 6.1, -15.5, 5); for (const z of [-52, -30, 28, 44]) { b.cyl(dunkel, 0.2, 0.2, 0.5, s * (hb(z) - 0.75), D + 0.25, z, 12); b.cyl(dunkel, 0.2, 0.2, 0.5, s * (hb(z) - 0.75), D + 0.25, z + 0.8, 12) } for (let z = -30; z < 18; z += 3.4) b.cyl(glas, 0.16, 0.16, 0.06, s * 4.86, D + 2.9, z, 12, 0, Math.PI / 2) }
    b.cyl(dunkel, 0.6, 0.6, 0.8, 0, D + 0.5, 47, 18); reling(b, hell, hb, (z) => D + kl((z / P.L + 0.5 - 0.8) / 0.2) ** 2 * 1.5, -57, 51, 2.4, 1.05, [-20.6, -15.4, -1])
    amBug(g, 'F 221', 9, 2.4, 7.24, 3.7, 12, 0)
    nahm(b, g)
    const rad = new THREE.Group(), rb = new Batch(THREE); rb.box(dunkel, 4.6, 0.9, 0.3, 0, 0, 0.2, 0, -0.15); rb.box(hell, 0.3, 0.7, 0.3, 0, -0.5, 0); rb.build(rad); rad.position.set(0, D + 11.4, 13.2); g.add(rad); g.userData.radar = rad
    // Geschützturm
    const tu = new THREE.Group(), rohr = new THREE.Group(), tb = new Batch(THREE), ob = new Batch(THREE), sh = [[-1.7, 0], [1.9, 0], [1.2, 1.7], [0.5, 2.1], [-1.4, 2.1], [-1.9, 1.2]].map(([u, v]) => new THREE.Vector2(u, v)), te = new THREE.ExtrudeGeometry(new THREE.Shape(sh), { depth: 2.7, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.12, bevelSegments: 2 }); te.translate(0, 0, -1.35); tb.geo(te, hell, 0, 0.35, 0, -Math.PI / 2); tb.cyl(grau, 1.75, 1.75, 0.4, 0, 0.2, 0, 28); tb.build(tu); ob.cyl(grau, 0.2, 0.12, 4.6, 0, 0, 2.5, 16, Math.PI / 2); ob.cyl(dunkel, 0.16, 0.16, 0.5, 0, 0, 4.9, 16, Math.PI / 2); ob.build(rohr); rohr.position.set(0, 1.5, 1.0); tu.add(rohr); tu.position.set(0, D, 34.6); g.add(tu); g.userData.turm = tu; g.userData.rohr = rohr
    return g
  }

  const uboot = (): G => {
    const g = new THREE.Group(), b = new Batch(THREE), L = 66, R = 3.75, haut = E(0x1d2226, 0.62, 0.25), prof: T.Vector2[] = []
    for (let k = 0; k <= 60; k++) { const t = k / 60, r = t < 0.3 ? R * Math.pow(Math.sin((t / 0.3) * 1.5708), 0.62) * 0.98 + 0.02 : t < 0.78 ? R : R * Math.pow(Math.max(0, 1 - ((t - 0.78) / 0.22) ** 2), 0.5); prof.push(new THREE.Vector2(Math.max(0.01, r), (t - 0.5) * L)) }
    const kp = new THREE.LatheGeometry(prof, 40); kp.rotateX(Math.PI / 2); b.geo(kp, haut, 0, 0, 0)
    b.box(haut, 3.1, 0.5, 46, 0, R - 0.12, 1); for (let z = -18; z < 24; z += 2.2) for (const s of [-1, 1]) b.box(schwarz, 0.4, 0.05, 1.1, s * 1.35, R + 0.13, z) // Oberdeck mit Fluten
    // Turm mit Masten, Tiefenruder, Heckruder
    { const sh = new THREE.Shape(); sh.moveTo(-3.6, 0); sh.lineTo(4.4, 0); sh.quadraticCurveTo(5.2, 0.1, 4.6, 1.6); sh.lineTo(3.7, 4.7); sh.lineTo(-3.2, 4.7); sh.closePath(); const e = new THREE.ExtrudeGeometry(sh, { depth: 1.5, bevelEnabled: true, bevelSize: 0.45, bevelThickness: 0.42, bevelSegments: 6, curveSegments: 10 }); e.translate(0, 0, -0.75); b.geo(e, haut, 0, R - 0.1, 6, -Math.PI / 2) } b.box(glas, 1.5, 0.45, 0.2, 0, R + 4.0, 10.3); b.cyl(stahl, 0.12, 0.1, 3.4, 0.2, R + 6.1, 7.6, 12); b.box(dunkel, 0.3, 0.4, 0.34, 0.2, R + 7.9, 7.65); b.cyl(hell, 0.16, 0.14, 2.4, -0.25, R + 5.7, 6, 12); b.box(hell, 1.6, 0.26, 0.2, -0.25, R + 6.9, 6); b.cyl(dunkel, 0.2, 0.2, 1.6, 0, R + 5.3, 4, 12)
    for (const s of [-1, 1]) { b.box(haut, 3.4, 0.24, 1.5, s * 2.6, R + 2.5, 6.2); b.box(haut, 4.6, 0.3, 2.3, s * 2.9, 0, -28.6); for (const y of [0.6, -0.9]) b.cyl(schwarz, 0.4, 0.4, 0.4, s * 1.25, y, 32.0 - Math.abs(y) * 0.2, 18, Math.PI / 2); b.box(weiss, 0.03, 0.9, 0.1, s * 3.5, 0.6, 28) } for (const s of [-1, 1]) b.box(haut, 0.3, 4.2, 2.3, 0, s * 2.6, -28.6); amBug(g, 'U 21', 3.6, 1.2, 1.26, R + 3.2, 6.1, 0)
    nahm(b, g); const sch = new THREE.Group(), sb = new Batch(THREE), br = E(0x9a7a3a, 0.35, 0.8); for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; sb.box(br, 0.55, 1.9, 0.08, Math.sin(a) * 1.05, Math.cos(a) * 1.05, 0, 0.5, 0, -a) } sb.cyl(br, 0.35, 0.15, 1, 0, 0, -0.1, 14, -Math.PI / 2); sb.build(sch); sch.position.set(0, 0, -33.3); g.add(sch); g.userData.schraube = sch; return g
  }

  const forschung = (): G => {
    const g = new THREE.Group(), b = new Batch(THREE), P = PLAN.forschung, hb = (z: number) => halbBreite(P, z), D = P.deck + 0.9, blau = S(0x1f4e79, 0.5), dk = (z: number) => D + (z > 17 ? kl((z - 17) / 14) ** 1.5 * 1.6 : 0)
    rumpfTeile(THREE, { L: P.L, W: P.W, tief: P.tief, deck: (t) => dk((t - 0.5) * P.L), bugAb: 0.55, steven: 4, hb, wulst: 2 }, { bord: blau, unten: rot, pass: weiss, deck: gruenD }, b)
    const stock = (w: number, z0: number, z1: number, y0: number, h: number) => { b.box(weiss, w, h, z1 - z0, 0, y0 + h / 2, (z0 + z1) / 2); b.box(hell, w + 0.5, 0.14, z1 - z0 + 0.5, 0, y0 + h, (z0 + z1) / 2) }
    stock(9.2, -6, 17, D, 2.9); stock(8.6, -2, 15.6, D + 3, 2.7); stock(8.2, 6, 15, D + 5.8, 2.6); band(b, 8.3, 1.1, 9.1, 0, D + 7.3, 10.5, 1.1); for (const s of [-1, 1]) { for (let z = -4; z < 16; z += 2.3) { b.cyl(glas, 0.24, 0.24, 0.1, s * 4.6, D + 1.75, z, 16, 0, Math.PI / 2); b.geo(new THREE.TorusGeometry(0.26, 0.035, 6, 18), stahl, s * 4.65, D + 1.75, z, Math.PI / 2) } for (let z = 0; z < 14; z += 2.3) b.box(glas, 0.06, 0.7, 1.1, s * 4.32, D + 4.5, z); boot(b, s * 5.0, D + 4.4, 1.5, 4.6); b.box(dunkel, 0.8, 1.9, 0.08, s * 2.4, D + 1.05, -6.05) }
    b.box(weiss, 2.4, 3.4, 3, 0, D + 7.5, 1); b.box(blau, 2.45, 0.8, 3.05, 0, D + 8.3, 1); for (const x of [-0.5, 0.5]) b.cyl(schwarz, 0.28, 0.28, 0.9, x, D + 9.5, 1, 12); mast(b, 0, D + 8.5, 11, 7, 0.22); b.geo(new THREE.SphereGeometry(0.95, 18, 14), weiss, 2.4, D + 9.6, 8); b.geo(new THREE.SphereGeometry(0.6, 16, 12), weiss, -2.6, D + 9.2, 8.4); b.box(licht, 0.5, 0.2, 0.2, 0, D + 9, 15)
    // Arbeitsdeck: Holzbelag, Winden, Container, Kran; A-Rahmen am Heck kommt beweglich dazu
    b.box(E(0x8a6b45, 0.9, 0), 9.4, 0.06, 20.5, 0, D + 0.04, -17.4); for (let k = 0; k < 3; k++) { b.cyl(gelb, 0.55, 0.55, 1.5, -3.6, D + 0.8, -9 - k * 2.1, 18, 0, Math.PI / 2); for (const s of [-0.8, 0.8]) b.cyl(dunkel, 0.75, 0.75, 0.1, -3.6 + s, D + 0.8, -9 - k * 2.1, 18, 0, Math.PI / 2) } b.box(E(0x2f7d8c, 0.6), 2.4, 2.5, 4.4, 4.35, D + 1.3, -10.75); b.cyl(gelb, 0.45, 0.45, 2.4, 4.6, D + 1.2, -17, 14); b.box(gelb, 0.4, 0.5, 6, 4.6, D + 2.6, -19, 0, 0.35)
    reling(b, weiss, hb, dk, -29.5, 27, 2, 1.05, [-15.8, -12.2, -1]); amBug(g, 'MEERESSTERN', 9, 1.1, 6.36, 2.3, 2, 0)
    for (const s of [-1, 1]) for (const z of [-27, 20]) b.cyl(dunkel, 0.16, 0.16, 0.4, s * (hb(z) - 0.6), dk(z) + 0.2, z, 10)
    nahm(b, g); const a = new THREE.Group(), ab = new Batch(THREE); for (const s of [-1, 1]) { ab.box(gelb, 0.42, 6.4, 0.5, s * 3.4, 3.2, 0); ab.cyl(stahl, 0.1, 0.1, 3.2, s * 3.4, 1.8, 1.0, 10, -0.6) } ab.box(gelb, 7.2, 0.5, 0.6, 0, 6.4, 0); ab.cyl(dunkel, 0.3, 0.3, 0.4, 0, 6, 0, 16, 0, Math.PI / 2); nahm(ab, a); a.position.set(0, D, -28); g.add(a); g.userData.rahmen = a
    return g
  }

  /** Frachter der Banditen: rostig, mit Ladebäumen */
  const frachter = (n = 0): G => {
    const g = new THREE.Group(), b = new Batch(THREE), P = PLAN.frachter, hb = (z: number) => halbBreite(P, z), D = P.deck, rost = S([0x3b2f2a, 0x26343c, 0x4a2a22][n % 3], 0.85), deck = S(0x5c4436, 0.95, 0), creme = S(0xb9ad95, 0.8), dk = (z: number) => D + (z > 30 ? 2 : z < -22 ? 1.2 : 0)
    rumpfTeile(THREE, { L: P.L, W: P.W, tief: P.tief, deck: (t) => { const z = (t - 0.5) * P.L; return D + kl((z - 27) / 5) * 2 + kl((-19 - z) / 4) * 1.2 }, bugAb: 0.62, steven: 4, hb, schanz: 0.6 }, { bord: rost, unten: rot, pass: rost, deck }, b)
    b.box(creme, 11, 3, 11, 0, D + 2.7, -29); b.box(creme, 10, 2.8, 9, 0, D + 5.6, -28.5); b.box(creme, 10.6, 2.5, 5.5, 0, D + 8.2, -26.6); band(b, 10.7, 0.9, 5.6, 0, D + 8.6, -26.6, 1.3); b.cyl(rost, 1.2, 1.1, 5, 0, D + 9, -32.5, 18); b.cyl(schwarz, 1.15, 1.15, 0.8, 0, D + 11.6, -32.5, 18)
    for (const z of [-10, 6, 21]) { b.box(E(0x6b4c36, 0.9), 8, 1.1, 11, 0, D + 0.55, z); for (let k = 0; k < 6; k++) b.box(dunkel, 8.05, 0.06, 0.12, 0, D + 1.13, z - 4.6 + k * 1.85) } for (const z of [-2, 14]) { b.cyl(creme, 0.35, 0.25, 11, 0, D + 5.5, z, 12); for (const s of [-1, 1]) for (const v of [-1, 1]) b.cyl(creme, 0.13, 0.1, 9, s * 2.1, D + 5.4, z + v * 2.6, 8, v * 0.62, -s * 0.5) }
    for (let k = 0; k < 7; k++) b.box([gelb, orange, rost, dunkel][k % 4], 1.6, 1.4, 1.6, -3 + (k % 4) * 2, D + 1.9, 2 + Math.floor(k / 4) * 6); reling(b, creme, hb, dk, -40, 40, 3.2); nahm(b, g); return g
  }
  /** Schnellboot der Banditen mit zwei Mann */
  const schnellboot = (n = 0): G => {
    const g = new THREE.Group(), b = new Batch(THREE), P = PLAN.schnellboot, hb = (z: number) => halbBreite(P, z)
    rumpfTeile(THREE, { L: P.L, W: P.W, tief: P.tief, deck: (t) => 0.95 + t * t * 0.55, bugAb: 0.45, steven: 1.1, hb }, { bord: E([0x15171a, 0x5a1a1a, 0x2b3a2b][n % 3], 0.35, 0.3), unten: schwarz, pass: E(0xb8231c, 0.5), deck: S(0x33373b, 0.8) }, b)
    b.box(dunkel, 2.2, 0.8, 2.4, 0, 1.55, 0.2); b.geo(new THREE.BoxGeometry(2.1, 0.6, 0.05), glas, 0, 2.15, 1.25, 0, -0.55); for (const x of [-0.6, 0.6]) { b.box(schwarz, 0.55, 0.9, 0.7, x, 1.2, -5.2); b.box(dunkel, 0.7, 0.5, 0.7, x, 1.5, -1.6) } b.cyl(dunkel, 0.05, 0.05, 0.9, 0, 1.8, 3, 8); b.cyl(schwarz, 0.05, 0.04, 1.5, 0, 2.25, 3.5, 8, Math.PI / 2 - 0.05)
    const haut = E(0xb98a67, 0.8), stoff = E(0x26282c, 0.95); for (const [x, z] of [[0, -0.6], [0, 2.3]]) { b.box(stoff, 0.5, 0.7, 0.32, x, 2.05, z); b.geo(new THREE.SphereGeometry(0.16, 12, 10), stoff, x, 2.58, z); b.box(haut, 0.2, 0.07, 0.05, x, 2.6, z + 0.14); for (const s of [-1, 1]) b.box(stoff, 0.14, 0.14, 0.6, x + s * 0.28, 2.15, z + 0.3) } nahm(b, g); return g
  }
  /** Ferngesteuerter Tauchroboter */
  const rov = (): G => {
    const g = new THREE.Group(), b = new Batch(THREE), auf = E(0xf0b51e, 0.45); b.box(auf, 1.5, 0.55, 2.2, 0, 0.5, 0); b.box(dunkel, 1.52, 0.1, 2.22, 0, 0.35, 0); for (const s of [-1, 1]) { for (const z of [-1, 1]) b.box(dunkel, 0.08, 1, 0.08, s * 0.68, -0.2, z); b.box(dunkel, 0.1, 0.1, 2.3, s * 0.68, -0.68, 0); b.cyl(dunkel, 0.22, 0.22, 0.3, s * 0.45, -0.1, -0.95, 18, Math.PI / 2); b.cyl(licht, 0.12, 0.12, 0.06, s * 0.5, 0.1, 1.14, 16, Math.PI / 2); b.cyl(stahl, 0.15, 0.13, 0.12, s * 0.5, 0.1, 1.1, 16, Math.PI / 2) } b.geo(new THREE.SphereGeometry(0.24, 18, 12), glas, 0, 0.05, 1.0); b.box(stahl, 1.1, 0.5, 1.2, 0, -0.35, -0.1); nahm(b, g)
    const arm = new THREE.Group(), ab = new Batch(THREE); ab.cyl(stahl, 0.05, 0.05, 0.9, 0, 0, 0.45, 10, Math.PI / 2); for (const s of [-1, 1]) ab.box(dunkel, 0.05, 0.08, 0.3, s * 0.07, 0, 1.0, s * 0.25); ab.build(arm); arm.position.set(0.42, -0.5, 0.95); g.add(arm); g.userData.arm = arm
    const kegel = new THREE.Mesh(new THREE.ConeGeometry(4.2, 14, 26, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 7.4), new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.03, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); kegel.position.set(0, 0.1, 1); g.add(kegel); g.userData.kegel = kegel; return g
  }
  const mine = (): G => { const g = new THREE.Group(), b = new Batch(THREE), m = E(0x3a3229, 0.7, 0.45); b.geo(new THREE.SphereGeometry(0.85, 24, 18), m, 0, 0, 0); b.geo(new THREE.TorusGeometry(0.86, 0.05, 6, 30), dunkel, 0, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 13; i++) { const y = 1 - (i / 12) * 1.55, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4, v = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), c = new THREE.CylinderGeometry(0.05, 0.09, 0.32, 10); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v)); b.geo(c, stahl, v.x * 0.97, v.y * 0.97, v.z * 0.97) } b.cyl(dunkel, 0.03, 0.03, 9, 0, -5.3, 0, 6); nahm(b, g); return g }
  const torpedo = (): G => { const g = new THREE.Group(), b = new Batch(THREE); b.cyl(gruenD, 0.27, 0.27, 5, 0, 0, 0, 18, Math.PI / 2); b.geo(new THREE.SphereGeometry(0.27, 16, 10), orange, 0, 0, 2.5); for (const r of [0, Math.PI / 2]) b.box(dunkel, 0.05, 1, 0.5, 0, 0, -2.4, 0, 0, r); b.build(g); return g }
  const mach = (a: SchiffArt, n = 0): G => (a === 'fregatte' ? fregatte() : a === 'uboot' ? uboot() : a === 'forschung' ? forschung() : a === 'frachter' ? frachter(n) : schnellboot(n))
  return { mach, rov, mine, torpedo, text, mat: { grau, hell, dunkel, weiss, glas, stahl, gelb, orange, schwarz, licht, deckG, rot }, S, E, band, boot, mast, amBug }
}
