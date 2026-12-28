import type * as T from 'three'
import { Batch } from './gfx/meshKit'
import { halter } from './halter'
import { menschDaten } from './menschDaten'
import { bauMensch } from './menschMesh'
import { mensch, type Fit } from './outfit'

type THREE = typeof T
/** Zieht einer Figur (makeHuman) die gewählte Kleidung an: Farben von Oberteil, Hose und Schuhen, Schnitt, Kopfbedeckung, Maske. `helm` = trägt schon einen Schutzhelm. */
export function dressFit(THREE: THREE, m: T.Group, f: Fit, helm = false): void {
  const u = m.userData as Record<string, unknown>, mats = u.mats as Record<string, T.MeshStandardMaterial> | undefined, inner = m.children[0] as T.Group | undefined; if (!mats || !inner) return
  if (u.neu && menschDaten()) { const hut = helm || f.helmet > 0 || f.mask === 1; bauMensch(THREE, { k: f.k ?? mensch([...(f.top + f.pants)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7)), kleid: { cut: f.cut, hose: f.hose ?? 0, schuh: f.schuh ?? 0 }, top: f.top, pants: f.pants, shoes: f.shoes, fein: true, hut }, m); kopfzeug(THREE, m, f, helm); return }
  mats.top.color.set(f.top); mats.pants.color.set(f.pants); mats.shoe.color.set(f.shoes)
  const S = (c: string | number, r = 0.85, me = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me }), b = new Batch(THREE), top = S(f.top, f.cut === 2 ? 0.38 : 0.9), dark = S(0x15171b, 0.6), white = S(0xf1f3f5, 0.8), steel = S(0xc5ccd4, 0.25, 0.9)
  const light = new THREE.Color(f.top).getHSL({ h: 0, s: 0, l: 0 }).l > 0.6, trim = light ? dark : white
  const coat = (r: number, bot: number, mat: T.Material, a0 = 0.32) => { const g = new THREE.LatheGeometry([[0.172, bot], [0.176, bot + 0.05], [0.16, 1.08], [0.174, 1.2], [0.199, 1.34], [0.186, 1.43], [0.11, 1.49]].map(([w, y]) => new THREE.Vector2(w * r, y)), 30, a0, Math.PI * 2 - a0 * 2); mat.side = THREE.DoubleSide; b.geo(g, mat, 0, 0, 0, 0, 0, 0, [1.13, 1, 0.76]) }
  if (f.cut === 1) { // Kapuze im Nacken, Bauchtasche, Bändel
    b.geo(new THREE.TorusGeometry(0.095, 0.035, 12, 26), top, 0, 1.485, -0.03, 0, Math.PI / 2 - 0.35, 0, [1.05, 1.1, 1.1]); b.geo(new THREE.SphereGeometry(1, 18, 12), top, 0, 1.44, -0.12, 0, 0, 0, [0.1, 0.1, 0.055]); b.geo(new THREE.CapsuleGeometry(0.055, 0.13, 6, 14), top, 0, 1.03, 0.11, 0, 0, Math.PI / 2, [1, 1, 0.45]); for (const s of [-1, 1]) { b.cyl(trim, 0.005, 0.005, 0.15, s * 0.04, 1.38, 0.137, 8, -0.1); b.cyl(steel, 0.006, 0.006, 0.02, s * 0.04, 1.3, 0.146, 8) }
    b.geo(new THREE.TorusGeometry(0.168, 0.016, 8, 28), top, 0, 0.95, 0, 0, Math.PI / 2, 0, [1.13, 0.8, 1.5])
  } else if (f.cut === 2) { // offene Lederjacke mit Kragen und Reißverschluss, darunter weißes Shirt
    mats.top.color.set('#e8e9ea'); coat(1.06, 0.9, top); for (const s of [-1, 1]) { b.box(top, 0.055, 0.16, 0.02, s * 0.075, 1.4, 0.128, s * 0.35, -0.12, s * 0.42); b.box(steel, 0.008, 0.42, 0.008, s * 0.066, 1.14, 0.139, s * 0.3); b.box(steel, 0.07, 0.007, 0.006, s * 0.13, 1.25, 0.122, s * 0.8, 0, s * 0.35); b.box(dark, 0.09, 0.012, 0.012, s * 0.125, 1.03, 0.118, s * 0.75, 0, s * -0.4) }
    for (const n of ['L', 'R']) sleeve(THREE, u[`arm${n}`] as T.Group, u[`elbow${n}`] as T.Group, top, steel)
  } else if (f.cut === 3) { // Anzug: Sakko, Hemd, Krawatte, Einstecktuch
    mats.top.color.set('#f4f5f6'); coat(1.05, 0.84, top, 0.2); b.box(S(0xa31f2a, 0.6), 0.036, 0.36, 0.008, 0, 1.26, 0.138, 0, -0.04); b.box(S(0xa31f2a, 0.6), 0.046, 0.04, 0.014, 0, 1.45, 0.112); for (const s of [-1, 1]) { b.box(top, 0.05, 0.3, 0.014, s * 0.062, 1.3, 0.14, s * 0.25, -0.05, s * 0.22); b.box(white, 0.05, 0.03, 0.03, s * 0.042, 1.485, 0.07, s * -0.4, 0, s * -0.35) } b.box(white, 0.05, 0.025, 0.008, 0.105, 1.31, 0.137, 0.5); for (const y of [1.08, 0.98]) b.cyl(dark, 0.009, 0.009, 0.008, 0.03, y, 0.143, 12, Math.PI / 2)
    for (const n of ['L', 'R']) sleeve(THREE, u[`arm${n}`] as T.Group, u[`elbow${n}`] as T.Group, top, white)
  } else if (f.cut === 4) { // Trainingsjacke: Stehkragen, Streifen an Ärmeln und Hose
    b.cyl(top, 0.066, 0.075, 0.06, 0, 1.5, -0.003, 22); b.box(trim, 0.01, 0.5, 0.008, 0, 1.22, 0.131); for (const n of ['L', 'R'] as const) { const s = n === 'L' ? 1 : -1; for (const [j, y, l, r] of [[`arm${n}`, -0.13, 0.27, 0.056], [`elbow${n}`, -0.1, 0.2, 0.045], [`leg${n}`, -0.2, 0.36, 0.084], [`knee${n}`, -0.17, 0.3, 0.06]] as const) for (const z of [-0.014, 0.014]) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.006, l, 0.013), trim); o.position.set(s * r, y, z); (u[j] as T.Group | undefined)?.add(o) } }
  }
  if (f.cut === 2 || f.cut === 3) for (const s of [-1, 1]) { b.geo(new THREE.SphereGeometry(1, 20, 14), top, s * 0.19, 1.42, 0, 0, 0, 0, [0.087, 0.084, 0.089]); b.geo(new THREE.SphereGeometry(1, 20, 14), top, s * 0.115, 1.447, -0.012, 0, 0, s * -0.3, [0.1, 0.048, 0.092]) }
  // Schuhe: helle Sohle und Schnürung
  for (const n of ['L', 'R']) { const k = u[`knee${n}`] as T.Group | undefined; if (!k) continue; const q = new Batch(THREE), sole = new THREE.Color(f.shoes).getHSL({ h: 0, s: 0, l: 0 }).l > 0.75 ? S(0x9aa3ad) : white; q.box(sole, 0.09, 0.02, 0.245, 0, -0.44, 0.045); for (let i = 0; i < 3; i++) q.box(sole, 0.045, 0.006, 0.009, 0, -0.37 - i * 0.007, 0.055 + i * 0.026, 0, 0.5); q.build(k) }
  kopfzeug(THREE, m, f, helm, b)
  b.build(inner)
}
/** Kopfbedeckung und Maske */
function kopfzeug(THREE: THREE, m: T.Group, f: Fit, helm: boolean, b0?: Batch): void {
  const b = b0 ?? new Batch(THREE), S = (c: string | number, r = 0.85, me = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me }), dark = S(0x15171b, 0.6), white = S(0xf1f3f5, 0.8), steel = S(0xc5ccd4, 0.25, 0.9), trim = new THREE.Color(f.top).getHSL({ h: 0, s: 0, l: 0 }).l > 0.6 ? dark : white
  const hc = S(f.helmetC, 0.3, 0.1), mc = S(f.maskC, 0.8), ball = (x = 22, y = 14) => new THREE.SphereGeometry(1, x, y), lens = new THREE.MeshPhysicalMaterial({ color: 0x10202c, roughness: 0.05, metalness: 0.7, clearcoat: 1 })
  if (!helm) {
    if (f.helmet === 1) { hc.roughness = 0.18; b.geo(ball(30, 22), hc, 0, 1.675, -0.004, 0, 0, 0, [0.128, 0.152, 0.15]); b.geo(new THREE.SphereGeometry(1, 28, 12, 0.35, Math.PI - 0.7, 1.12, 0.62), lens, 0, 1.678, 0.002, 0, 0, 0, [0.131, 0.155, 0.154]); b.box(hc, 0.15, 0.07, 0.07, 0, 1.575, 0.1, 0, 0.2); for (let i = 0; i < 3; i++) b.box(dark, 0.05, 0.007, 0.01, 0, 1.565 + i * 0.014, 0.139, 0, 0.2); b.box(trim, 0.03, 0.008, 0.2, 0, 1.827, -0.01); for (const s of [-1, 1]) b.cyl(dark, 0.022, 0.022, 0.012, s * 0.127, 1.69, 0.015, 16, 0, Math.PI / 2) }
    else if (f.helmet === 2) { b.geo(new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), hc, 0, 1.715, -0.012, 0, 0, 0, [0.112, 0.1, 0.145]); for (let i = -2; i <= 2; i++) b.geo(new THREE.CapsuleGeometry(0.008, 0.15, 4, 8), dark, i * 0.036, 1.812 - Math.abs(i) * 0.013, -0.015, 0, Math.PI / 2); for (const s of [-1, 1]) b.box(dark, 0.006, 0.13, 0.012, s * 0.083, 1.63, 0.02, 0, 0.35) }
    else if (f.helmet === 3) { b.geo(new THREE.SphereGeometry(1, 26, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), hc, 0, 1.706, -0.008, 0, 0, 0, [0.1, 0.105, 0.118]); b.geo(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 26, 1, false, -Math.PI / 2, Math.PI), hc, 0, 1.712, 0.075, 0, 0.12, 0, [0.88, 1, 1.05]); b.cyl(trim, 0.011, 0.011, 0.012, 0, 1.812, -0.008, 12) }
    else if (f.helmet === 4) { b.geo(new THREE.SphereGeometry(1, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hc, 0, 1.7, -0.012, 0, -0.15, 0, [0.1, 0.125, 0.116]); b.geo(new THREE.TorusGeometry(0.098, 0.017, 10, 30), hc, 0, 1.698, -0.008, 0, Math.PI / 2 - 0.12, 0, [1, 1.16, 1.4]); b.geo(ball(16, 12), trim, 0, 1.838, -0.03, 0, 0, 0, [0.03, 0.03, 0.03]) }
  }
  if (f.mask === 1) { b.geo(ball(26, 18), mc, 0, 1.662, -0.002, 0, 0, 0, [0.093, 0.124, 0.109]); b.geo(ball(), mc, 0, 1.59, 0.024, 0, 0, 0, [0.067, 0.065, 0.073]); b.cyl(mc, 0.066, 0.075, 0.09, 0, 1.52, -0.004, 18); for (const s of [-1, 1]) { b.geo(ball(14, 10), S(0xe0b592, 0.7), s * 0.032, 1.682, 0.09, 0, 0, 0, [0.024, 0.014, 0.02]); b.geo(ball(12, 8), white, s * 0.032, 1.682, 0.1, 0, 0, 0, [0.014, 0.009, 0.012]); b.geo(ball(10, 8), dark, s * 0.032, 1.682, 0.108, 0, 0, 0, [0.006, 0.007, 0.006]) } }
  else if (f.mask === 2) { b.geo(new THREE.SphereGeometry(1, 26, 14, 0, Math.PI, Math.PI * 0.46, Math.PI * 0.42), mc, 0, 1.668, 0.004, 0, 0, 0, [0.093, 0.13, 0.115]); b.geo(new THREE.ConeGeometry(0.085, 0.13, 4, 1, true), mc, 0, 1.525, 0.075, Math.PI / 4, Math.PI, 0, [1, 1, 0.6]); b.geo(new THREE.TorusGeometry(0.09, 0.01, 8, 26), mc, 0, 1.64, -0.004, 0, Math.PI / 2 + 0.15, 0, [1, 1.12, 1]); for (let i = 0; i < 7; i++) b.geo(ball(8, 6), trim, Math.sin(-1 + i * 0.33) * 0.091, 1.625 - (i % 2) * 0.03, 0.004 + Math.cos(-1 + i * 0.33) * 0.112, 0, 0, 0, [0.006, 0.006, 0.004]) }
  else if (f.mask === 3) { b.geo(new THREE.SphereGeometry(1, 26, 16, 0, Math.PI), mc, 0, 1.65, 0.012, 0, 0, 0, [0.093, 0.118, 0.112]); for (const s of [-1, 1]) { b.cyl(dark, 0.034, 0.034, 0.022, s * 0.04, 1.69, 0.102, 20, Math.PI / 2, 0); b.cyl(lens, 0.028, 0.028, 0.006, s * 0.04, 1.69, 0.115, 20, Math.PI / 2); b.cyl(dark, 0.035, 0.035, 0.05, s * 0.068, 1.585, 0.098, 20, Math.PI / 2, 0); b.cyl(steel, 0.028, 0.028, 0.006, s * 0.068, 1.585, 0.126, 20, Math.PI / 2) } b.cyl(dark, 0.026, 0.03, 0.04, 0, 1.6, 0.13, 18, Math.PI / 2); b.geo(new THREE.TorusGeometry(0.095, 0.007, 8, 28), dark, 0, 1.68, -0.004, 0, Math.PI / 2, 0, [1, 1.12, 1]) }
  else if (f.mask === 4) { b.geo(new THREE.SphereGeometry(1, 26, 16, 0, Math.PI), mc, 0, 1.665, 0.012, 0, 0, 0, [0.098, 0.124, 0.108]); b.geo(new THREE.ConeGeometry(0.045, 0.12, 20), mc, 0, 1.635, 0.15, 0, Math.PI / 2); b.geo(ball(12, 8), dark, 0, 1.637, 0.208, 0, 0, 0, [0.015, 0.012, 0.012]); for (const s of [-1, 1]) { b.geo(new THREE.ConeGeometry(0.038, 0.1, 4), mc, s * 0.066, 1.805, 0.035, Math.PI / 4, -0.1, -s * 0.25, [1, 1, 0.45]); b.geo(new THREE.ConeGeometry(0.02, 0.06, 4), dark, s * 0.066, 1.8, 0.049, Math.PI / 4, -0.1, -s * 0.25, [1, 1, 0.3]); b.geo(ball(14, 10), dark, s * 0.038, 1.69, 0.104, 0, 0, s * 0.35, [0.021, 0.011, 0.014]); b.geo(ball(16, 10), white, s * 0.04, 1.612, 0.092, 0, 0, 0, [0.038, 0.032, 0.03]) } }
  else if (f.mask === 5) { const bone = f.maskC === '#16181d' ? S(0xe9e4d6, 0.6) : mc; b.geo(new THREE.SphereGeometry(1, 28, 18, 0, Math.PI), bone, 0, 1.68, 0.012, 0, 0, 0, [0.096, 0.112, 0.108]); b.box(bone, 0.09, 0.07, 0.06, 0, 1.582, 0.075); for (const s of [-1, 1]) b.geo(ball(16, 12), dark, s * 0.036, 1.685, 0.1, 0, 0, s * 0.2, [0.025, 0.027, 0.018]); b.geo(new THREE.ConeGeometry(0.012, 0.03, 3), dark, 0, 1.643, 0.117, 0, 0, 0, [1, 1, 0.6]); for (let i = 0; i < 6; i++) b.box(dark, 0.004, 0.036, 0.006, -0.032 + i * 0.0128, 1.592, 0.106) }
  if (b0) return
  const u = m.userData, alt = u.kopfzeug as T.Group | undefined; alt?.parent?.remove(alt); const q = new THREE.Group(); q.userData.kopf = true; q.scale.set(1.07, 1.03, 1.08); q.position.set(0, -0.048, 0.01); u.kopfzeug = q; b.build(q); halter(m, 'kopf', m.children[0]).add(q)
}
/** Zweite Ärmellage über dem Shirt */
function sleeve(THREE: THREE, arm: T.Group | undefined, el: T.Group | undefined, m: T.Material, cuff: T.Material): void {
  if (!arm || !el) return
  const L = (p: Array<[number, number]>) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), 18), a = new Batch(THREE), e = new Batch(THREE)
  a.geo(L([[0.02, 0.055], [0.062, 0.025], [0.066, -0.06], [0.056, -0.2], [0.052, -0.3]]), m); a.build(arm); e.geo(L([[0.05, 0.02], [0.053, -0.06], [0.042, -0.215], [0.02, -0.22]]), m); e.geo(L([[0.041, -0.215], [0.041, -0.232], [0.02, -0.234]]), cuff); e.build(el)
}
