import type * as T from 'three'
import { menschDaten, type P3 } from './menschDaten'
import { Bau, bartNetz, frisur, grob, kleidung, vereine, type Netz, type Stoff, type Wahl } from './menschForm'
import { augenTex, flicken, gesichtMat, gesichtTex, haarMat, hautMat, schuhMat, stoffMat } from './menschStoff'
import type { Koerper } from './outfit'
type THREE = typeof T
/** Baut aus den Körpermodellen eine Spielfigur mit Skelett. Die Gelenkgruppen (armL, elbowL, legL, kneeL …) heißen wie bei der einfachen Figur, die Knochen hängen daran:
 *  Alles, was bisher Arme und Beine bewegt hat, bewegt damit auch das Skelett. */
export interface Aussehen { k: Koerper; kleid: Wahl; top: string; pants: string; shoes: string; /** eigene Figur, Mitspieler, Laden: feineres Gesicht */ fein?: boolean; /** trägt etwas auf dem Kopf */ hut?: boolean; tarn?: T.Texture | null }
const bauten = new Map<string, Bau>(), geos = new Map<string, T.BufferGeometry>(), knochenNr = new Map<string, number>()
const bau = (k: Koerper): Bau => { const f = k.form * 3 + k.gesicht, s = `${f}|${k.kopf}`; let b = bauten.get(s); if (!b) bauten.set(s, (b = new Bau(menschDaten()!, f, k.kopf))); return b }
function zuGeo(THREE: THREE, m: Netz, schichten = 0): T.BufferGeometry {
  const g = schichten ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(), A = (n: string, a: ArrayLike<number> & (Float32Array | Uint8Array), k: number, norm = false) => g.setAttribute(n, new THREE.BufferAttribute(a, k, norm))
  A('position', m.pos, 3); A('normal', m.nor, 3); A('uv', m.uv, 2); g.setIndex(new THREE.BufferAttribute(m.n < 65536 ? new Uint16Array(m.idx) : m.idx, 1)); if (m.si) { A('skinIndex', m.si, 4); A('skinWeight', m.sw!, 4, true) }
  if (schichten) { A('aDens', m.dens!, 1); A('aLen', m.len!, 1); A('aComb', m.comb!, 3); const t = new Float32Array(schichten).map((_, i) => i / Math.max(1, schichten - 1)); g.setAttribute('aShell', new THREE.InstancedBufferAttribute(t, 1)); (g as T.InstancedBufferGeometry).instanceCount = schichten } else if (m.mask) A('aMask', m.mask, 1)
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, schichten ? 1.6 : 0.9, 0), schichten ? 0.6 : 2); g.userData.shared = true; return g
}
/** drei Feinheiten je Teil: nah, mittel, fern */
const FEIN = [0, 0.0115, 0.034], KOPF_FEIN = [0, 0.0085, 0.024], SCHICHT = [13, 6, 3]
function stufe(THREE: THREE, key: string, n: 0 | 1 | 2, mach: () => Netz, kopf = false, haar = false): T.BufferGeometry {
  const s = `${key}#${n}`; let g = geos.get(s); if (g) return g; const m = netze.get(key) ?? mach(); netze.set(key, m); if (netze.size > 220) netze.delete(netze.keys().next().value!)
  g = zuGeo(THREE, n ? grob(m, haar ? [0, 0.012, 0.024][n] : (kopf ? KOPF_FEIN : FEIN)[n], haar ? 0 : kopf ? 22 : n === 1 ? 9 : 0, kopf && !haar) : m, haar ? SCHICHT[n] : 0); geos.set(s, g); return g
}
const netze = new Map<string, Netz>()
interface TeilMesh { o: T.Mesh; key: string; mach: () => Netz; kopf: boolean; haar: boolean }
interface Rig { teile: TeilMesh[]; stufe: 0 | 1 | 2; fein: T.Object3D[]; B: Bau; J: Record<string, P3>; bones: T.Bone[] }
const alle = new Set<WeakRef<T.Group>>()
/** so weit sinkt das Schlüsselbein bei hängenden Armen (Winkel) */
const SENK = 0.13
const KN = ['pelvis', 'spine1', 'spine2', 'chest', 'neck', 'head'] as const

export function bauMensch(THREE: THREE, a: Aussehen, pivot?: T.Group): T.Group {
  const D = menschDaten()!, B = bau(a.k), k = a.k, V = (p: P3) => new THREE.Vector3(...p), J: Record<string, P3> = {}; for (const n of [...D.meta.bones, 'tipL', 'tipR']) J[n] = B.J(n); if (!knochenNr.size) D.meta.bones.forEach((n, i) => knochenNr.set(n, i))
  // Grundstellung der Modelle: Arme schräg. Hängen sie herunter, sinkt auch das Schlüsselbein
  const ruhe: Record<string, P3> = { ...J }; for (const [s, sd] of [['L', 1], ['R', -1]] as const) { const c = J[`clav${s}`], v = V(J[`uarm${s}`]).sub(V(c)).applyQuaternion(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -sd * SENK)); J[`uarm${s}`] = [c[0] + v.x - sd * 0.006, c[1] + v.y, c[2] + v.z] }
  DQ ??= new THREE.Quaternion(); const p = pivot ?? new THREE.Group(), alt = p.children[0] as T.Group | undefined, g = pivot ? alt! : new THREE.Group(); if (!pivot) p.add(g)
  const u = p.userData as Record<string, unknown>, vorher = u.rig as Rig | undefined
  // Umziehen: alte Körperteile weg, Gelenkgruppen mit allem, was daran hängt, bleiben
  if (vorher) { for (const t of vorher.teile) t.o.parent?.remove(t.o); for (const o of vorher.fein) o.parent?.remove(o); for (const b of vorher.bones) b.parent?.remove(b) }
  const gruppe = (n: string, in_: T.Object3D, pos: [number, number, number]): T.Group => { const q = (u[n] as T.Group | undefined) ?? new THREE.Group(); q.position.set(...pos); if (q.parent !== in_) in_.add(q); u[n] = q; return q }
  const bones = D.meta.bones.map((n) => { const b = new THREE.Bone(); b.name = n; return b }), kn = (n: string) => bones[knochenNr.get(n)!], ab = (x: string, y: string) => V(ruhe[y]).sub(V(ruhe[x])), runter = new THREE.Vector3(0, -1, 0), dreh = (v: T.Vector3) => new THREE.Quaternion().setFromUnitVectors(v.clone().normalize(), runter)
  const st = [{ q: [0.86, 0.92], b: 0.87 }, { q: [0.92, 0.97], b: 0.93 }, { q: [1.02, 1.14], b: 1.03 }][k.statur]; for (const s of ['L', 'R']) for (const n of ['clav', 'uarm', 'thigh']) { const q = J[n + s]; J[n + s] = [q[0] * st.q[0], q[1], q[2]] }
  for (const n of KN) { const b = kn(n); b.position.set(...J[n]); g.add(b); if (n !== 'neck' && n !== 'head') b.scale.set(st.q[0], 1, st.q[1]) }
  const masse: Record<string, number> = {}
  for (const s of ['L', 'R'] as const) {
    const sd = s === 'L' ? 1 : -1, l1 = ab(`uarm${s}`, `farm${s}`), l2 = ab(`farm${s}`, `hand${s}`), hd = ab(`hand${s}`, `f1${s}`), q1 = dreh(l1), q2 = dreh(l2), qh = dreh(hd), ab2 = (1 + st.b) / 2
    const arm = gruppe(`arm${s}`, g, J[`uarm${s}`]), el = gruppe(`elbow${s}`, arm, [0, -l1.length(), 0]), ha = gruppe(`hand${s}`, el, [0, -l2.length(), 0]); arm.rotation.z ||= sd * 0.07; masse.up = l1.length(); masse.fore = l2.length() + 0.062; arm.userData.up = masse.up; arm.userData.fore = masse.fore
    kn(`clav${s}`).position.set(...J[`clav${s}`]); kn(`sh${s}`).position.copy(arm.position); g.add(kn(`clav${s}`), kn(`sh${s}`)); kn(`uarm${s}`).quaternion.copy(q1); for (const n of ['uarm', 'farm', 'sh']) kn(n + s).scale.setScalar(ab2); arm.add(kn(`uarm${s}`)); const f = kn(`farm${s}`), f2 = kn(`farm2${s}`); f.quaternion.copy(q2); f2.quaternion.copy(q2); f2.position.copy(ab(`farm${s}`, `farm2${s}`).applyQuaternion(q2)); el.add(f, f2)
    const h = kn(`hand${s}`); h.quaternion.copy(qh); ha.add(h); const kind = (n: string, in_: T.Bone, von: string) => { const b = kn(`${n}${s}`); b.position.copy(ab(`${von}${s}`, `${n}${s}`)); in_.add(b); return b }, F1 = kind('f1', h, 'hand'), F2 = kind('f2', F1, 'f1'), T1 = kind('th1', h, 'hand'), T2 = kind('th2', T1, 'th1')
    // Fingerachse: quer zur Hand, so dass die Finger zur Handfläche beugen
    const d = hd.clone().normalize(), seit = V(J[`i1${s}`] ?? B.J(`i1${s}`)).sub(V(B.J(`p1${s}`))), nn = seit.cross(d).normalize(); if (nn.dot(ab(`hand${s}`, `tip${s}`)) < 0) nn.negate(); const ax = d.clone().cross(nn).normalize(); (u.finger as Record<string, unknown> | undefined) ?? (u.finger = {}); (u.finger as Record<string, unknown>)[s] = { F1, F2, T1, T2, ax, tx: ab(`th1${s}`, `th2${s}`).cross(d).normalize() }
    const t1 = ab(`thigh${s}`, `shin${s}`), t2 = ab(`shin${s}`, `foot${s}`), leg = gruppe(`leg${s}`, g, [J[`thigh${s}`][0], J[`thigh${s}`][1], J[`thigh${s}`][2]]), knee = gruppe(`knee${s}`, leg, [0, -t1.length(), 0]), fuss = gruppe(`fuss${s}`, knee, [0, -t2.length(), 0]); masse.l1 = t1.length(); masse.l2 = t2.length(); masse.kn = J[`foot${s}`][1]
    const th = kn(`thigh${s}`), sh = kn(`shin${s}`); th.quaternion.copy(dreh(t1)); th.scale.set(st.b, 1, st.b); sh.quaternion.copy(dreh(t2)); sh.scale.set((1 + st.b) / 2, 1, (1 + st.b) / 2); leg.add(th); knee.add(sh); fuss.add(kn(`foot${s}`)); const toe = kn(`toe${s}`); toe.position.copy(ab(`foot${s}`, `toe${s}`)); kn(`foot${s}`).add(toe); u[`zeh${s}`] = toe
  }
  u.masse = masse
  // Skelett: Schulter und Rumpf werden vor dem Zeichnen aus den Gelenken abgeleitet
  const skel = new THREE.Skeleton(bones, D.meta.bones.map((n) => new THREE.Matrix4().makeTranslation(-ruhe[n][0], -ruhe[n][1], -ruhe[n][2]))), I = new THREE.Quaternion(), upd = skel.update.bind(skel)
  skel.update = () => { for (const s of ['L', 'R']) { const arm = u[`arm${s}`] as T.Group, b = kn(`sh${s}`); b.position.copy(arm.position); b.quaternion.copy(arm.quaternion).multiply(kn(`uarm${s}`).quaternion).slerp(I, 0.5); b.updateMatrixWorld(true) } upd() }
  // Aussehen
  const fein = !!a.fein, haarF = k.haarC, mats = {
    skin: hautMat(THREE, k.haut), face: gesichtMat(THREE, k.haut), hair: haarMat(THREE, haarF, 0.7), top: stoffMat(THREE, a.top, a.kleid.cut === 2 ? 0.36 : 0.86, 0, a.kleid.cut === 2 ? 0.7 : 1), pants: stoffMat(THREE, a.pants), shoe: schuhMat(THREE, a.shoes, a.kleid.schuh ? '#1a1b1e' : '#e9e9e6', a.kleid.schuh ? a.shoes : a.top, a.kleid.schuh === 2 ? a.shoes : hell(THREE, a.shoes) > 0.6 ? '#b9bdc6' : '#f4f4f4'),
    innen: stoffMat(THREE, a.kleid.cut === 9 && hell(THREE, a.top) > 0.7 ? '#2b3442' : '#eceef0'), besatz: stoffMat(THREE, a.kleid.cut === 3 ? '#8e1f2b' : hell(THREE, a.top) > 0.6 ? '#15171b' : '#f1f3f5'), metall: new THREE.MeshStandardMaterial({ color: 0xc5ccd4, roughness: 0.28, metalness: 0.9, side: THREE.DoubleSide }), sock: stoffMat(THREE, '#f0f0f0', 0.95), dunkel: new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.5 }),
  }
  if (a.tarn) for (const m of [mats.top, mats.pants]) { m.map = a.tarn; m.color.set(0xffffff) }
  u.mats = mats; u.human = true; u.neu = true
  if (D.maske) gesichtSpaeter(() => { mats.face.map = gesichtTex(THREE, D, { haut: k.haut, haar: haarF, braue: (k.kopf + k.gesicht) % 3, bart: k.bart === 0 ? (k.form === 1 ? 0 : 0.08) : k.bart === 1 ? 0.44 : 0.34, mann: [1, 0, 0.45][k.form], ansatz: k.haar === 0 ? 0.06 : 0.5, n: fein ? 1024 : 512 }); mats.face.color.set(0xffffff); mats.face.needsUpdate = true }, fein)
  const teile: TeilMesh[] = [], id = `${k.form * 3 + k.gesicht}|`, HM: Record<Stoff, T.Material> = { top: mats.top, innen: mats.innen, besatz: mats.besatz, metall: mats.metall, dunkel: mats.dunkel, pants: mats.pants, sock: mats.sock, haut: mats.skin, schuh: mats.shoe }, start: 0 | 1 = fein ? 0 : 1
  const haut = (key: string, mat: T.Material, mach: () => Netz, kopf = false) => { const o = new THREE.SkinnedMesh(stufe(THREE, key, start, mach, kopf), mat); o.bind(skel, new THREE.Matrix4()); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.5); o.castShadow = o.receiveShadow = true; o.userData.kopf = kopf; g.add(o); teile.push({ o, key, mach, kopf, haar: false }) }
  haut(`${id}${k.kopf}|kopf`, mats.face, () => B.teil('head'), true)
  { const kl = `${id}${a.kleid.cut}.${a.kleid.hose}.${a.kleid.schuh}`; let l: Map<Stoff, Netz[]> | null = null; const hol = (s: Stoff) => { if (!l) { l = new Map(); for (const [q, m] of kleidung(B, a.kleid)) l.set(q, [...(l.get(q) ?? []), m]) } return l.get(s) }; const da = kleidDa.get(kl) ?? (() => { hol('top'); const v = [...l!.keys()]; kleidDa.set(kl, v); return v })(); for (const s of da) haut(`${kl}|${s}`, HM[s], () => vereine(hol(s)!)) }
  // Kopf: Augen, Haare, Bart, Brille hängen starr am Kopf
  const kopf = gruppe('kopf', g, J.head), nebst: T.Object3D[] = []; kopf.userData.kopf = true; const dran = (o: T.Object3D) => { o.position.sub(V(J.head)); o.userData.kopf = true; kopf.add(o); return o }
  const augM = augMat(THREE, k.auge), eg = (augeGeo ??= (() => { const e = new THREE.SphereGeometry(1, 18, 12), q = e.attributes.position, uv = e.attributes.uv; for (let i = 0; i < q.count; i++) { const f = q.getZ(i) > 0; uv.setXY(i, f ? 0.5 + q.getX(i) * 0.5 : 0.02, f ? 0.5 + q.getY(i) * 0.5 : 0.02) } return e })())
  for (const i of [0, 1]) { const e = B.auge(i), m = new THREE.Mesh(eg, augM); m.position.set(...e.p); m.scale.setScalar(e.r); nebst.push(dran(m)) }
  const hm = (key: string, mach: () => Netz, mat: T.Material, haar = true) => { const o = new THREE.Mesh(stufe(THREE, key, start, mach, true, haar), mat); if (!haar) o.castShadow = true; dran(o); teile.push({ o, key, mach, kopf: true, haar }) }
  { const hk = `${id}${k.kopf}|h${k.haar}${a.hut ? 'm' : ''}`; let f = frisuren.get(hk); if (!f) frisuren.set(hk, (f = frisur(B, k.haar, !!a.hut))); if (f.netz) { mats.hair = haarMat(THREE, haarF, f.flach, f.dichte); hm(hk, () => f!.netz!, mats.hair) } if (f.stoff) hm(`${hk}s`, () => f!.stoff!, stoffMat(THREE, haarF, 0.9), false) }
  if (k.bart > 1) { const bk = `${id}${k.kopf}|b${k.bart}`; let b = baerte.get(bk); if (b === undefined) baerte.set(bk, (b = bartNetz(B, k.bart))); if (b) hm(bk, () => b!, haarMat(THREE, haarF, k.bart === 5 ? 0.75 : 0.45, 5)) }
  if (k.brille && !a.hut) nebst.push(dran(brille(THREE, k.brille, B)))
  u.rig = { teile, stufe: start, fein: nebst, B, J, bones } satisfies Rig; g.userData = u; if (!vorher) alle.add(new WeakRef(p)); u.haarWeg = () => { for (const t of teile) if (t.haar || t.key.endsWith('s')) t.o.visible = false; for (const o of nebst.slice(2)) { o.visible = false; o.userData.weg = true } }
  haltungNeu(p); return p
}
const kleidDa = new Map<string, Stoff[]>(), frisuren = new Map<string, ReturnType<typeof frisur>>(), baerte = new Map<string, Netz | null>(), augMats = new Map<string, T.MeshStandardMaterial>()
let augeGeo: T.BufferGeometry | null = null
const augMat = (THREE: THREE, c: string) => { let m = augMats.get(c); if (!m) augMats.set(c, (m = flicken(new THREE.MeshStandardMaterial({ map: augenTex(THREE, c), roughness: 0.08 }), 'm-auge', (s) => s, (s) => s))); return m }
const hell = (THREE: THREE, c: string) => new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 }).l
/** Gesichter von Passanten nacheinander malen, damit nichts ruckelt */
const warte: Array<() => void> = []; let malt = false
function gesichtSpaeter(f: () => void, sofort: boolean): void { if (sofort) { f(); return } warte.push(f); if (malt) return; malt = true; const los = () => { warte.shift()?.(); if (warte.length) setTimeout(los, 40); else malt = false }; setTimeout(los, 40) }

function brille(THREE: THREE, art: number, B: Bau): T.Object3D {
  const g = new THREE.Group(), e = B.auge(0), x = Math.abs(e.p[0]), y = e.p[1] - 0.003, z = e.p[2] + e.r + 0.019, r = new THREE.MeshStandardMaterial({ color: art === 4 ? 0xc9a24a : 0x17181b, roughness: 0.3, metalness: art === 4 ? 0.9 : 0.2 }), dunkel = art > 2, glas = new THREE.MeshStandardMaterial({ color: dunkel ? 0x0b0e12 : 0xdfeaf2, roughness: 0.04, metalness: 0.4, transparent: true, opacity: dunkel ? 0.88 : 0.14 })
  const form = new THREE.Shape(), w = art === 1 ? 0.0215 : 0.0265, h = art === 1 ? 0.0215 : art === 4 ? 0.0235 : 0.0175; for (let i = 0; i <= 28; i++) { const a = (i / 28) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), n = art === 1 ? 1 : art === 4 ? 0.8 : 0.55, px = Math.sign(c) * Math.abs(c) ** n * w, py = Math.sign(s) * Math.abs(s) ** n * h * (art === 4 && s < 0 ? 1.15 : 1); if (i) form.lineTo(px, py); else form.moveTo(px, py) }
  const pts = form.getPoints().map((q) => new THREE.Vector3(q.x, q.y, 0)), rand = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 40, art === 2 || art === 3 ? 0.0021 : 0.0012, 6, true), gl = new THREE.ShapeGeometry(form)
  for (const s of [-1, 1]) { const q = new THREE.Group(); q.add(new THREE.Mesh(rand, r), new THREE.Mesh(gl, glas)); q.position.set(s * (x + 0.001), y, z - 0.004); q.rotation.y = s * 0.14; g.add(q); const b = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.0035, 0.105), r); b.position.set(s * (x + w + 0.0145), y + 0.006, z - 0.057); b.rotation.y = -s * 0.1; g.add(b) }
  const st = new THREE.Mesh(new THREE.BoxGeometry(2 * (x - w) + 0.006, 0.0028, 0.0028), r); st.position.set(0, y + 0.004, z); g.add(st); return g
}

// ── Haltung ──
let DQ: T.Quaternion
/** Finger beugen: 0 gestreckt … 1 Faust */
export function finger(m: T.Object3D, s: 'L' | 'R', c: number): void { const f = (m.userData.finger as Record<string, { F1: T.Bone; F2: T.Bone; T1: T.Bone; T2: T.Bone; ax: T.Vector3; tx: T.Vector3; c?: number }> | undefined)?.[s]; if (!f || f.c === c) return; f.c = c; f.F1.quaternion.setFromAxisAngle(f.ax, c * 0.95); f.F2.quaternion.setFromAxisAngle(f.ax, c * 1.5); f.T1.quaternion.setFromAxisAngle(f.tx, 0.42).multiply(DQ.setFromAxisAngle(f.ax, c * 0.3)); f.T2.quaternion.setFromAxisAngle(f.ax, c * 0.5) }
interface Huelle { q1: T.Quaternion; q2: T.Quaternion; q: T.Quaternion; e: T.Euler; a: T.Vector3; b: T.Vector3 }
let hh: Huelle | null = null
/** Becken und Brust gegeneinander drehen (Winkel x, y, z); Arme, Beine, Hals und Kopf wandern mit */
export function rumpf(m: T.Group, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, px = 0, py = 0): void {
  const u = m.userData, R = u.rig as Rig | undefined; if (!R) return; const g = m.children[0]
  const h = (hh ??= { q1: g.quaternion.clone(), q2: g.quaternion.clone(), q: g.quaternion.clone(), e: g.rotation.clone(), a: g.position.clone(), b: g.position.clone() }), J = R.J, bn = (n: string) => R.bones[knochenNr.get(n)!]
  h.q1.setFromEuler(h.e.set(bx, by, bz, 'YXZ')); h.q2.setFromEuler(h.e.set(cx, cy, cz, 'YXZ'))
  h.a.set(J.pelvis[0] + px, J.pelvis[1] + py, J.pelvis[2]); let von = 'pelvis', q = h.q1; bn('pelvis').position.copy(h.a); bn('pelvis').quaternion.copy(h.q1)
  for (const s of ['L', 'R']) { const l = u[`leg${s}`] as T.Group, t = J[`thigh${s}`]; l.position.set(t[0] - J.pelvis[0], t[1] - J.pelvis[1], t[2] - J.pelvis[2]).applyQuaternion(h.q1).add(h.a) }
  for (const [n, k] of [['spine1', 0.34], ['spine2', 0.68], ['chest', 1]] as const) { h.a.add(h.b.set(J[n][0] - J[von][0], J[n][1] - J[von][1], J[n][2] - J[von][2]).applyQuaternion(q)); h.q.copy(h.q1).slerp(h.q2, k); const b = bn(n); b.position.copy(h.a); b.quaternion.copy(h.q); q = b.quaternion; von = n }
  const an = (n: string, o: T.Object3D, von2 = 'chest') => o.position.set(J[n][0] - J[von2][0], J[n][1] - J[von2][1], J[n][2] - J[von2][2]).applyQuaternion(h.q2).add(h.a)
  for (const s of ['L', 'R']) { an(`uarm${s}`, u[`arm${s}`] as T.Object3D); const c = bn(`clav${s}`); an(`clav${s}`, c); c.quaternion.copy(h.q2).multiply(h.q.setFromAxisAngle(h.b.set(0, 0, 1), s === 'L' ? -SENK : SENK)) }
  // Der Kopf bleibt ruhig: Er gleicht die Drehung der Brust aus
  const nk = bn('neck'); an('neck', nk); nk.quaternion.copy(h.q2).slerp(h.q.identity(), 0.5); const kp = u.kopf as T.Group, hd = bn('head'); kp.position.set(J.head[0] - J.neck[0], J.head[1] - J.neck[1], J.head[2] - J.neck[2]).applyQuaternion(nk.quaternion).add(nk.position); hd.position.copy(kp.position); hd.quaternion.copy(kp.quaternion)
}
/** Grundhaltung */
export function haltungNeu(m: T.Group): void { rumpf(m, 0, 0, 0, 0, 0, 0); for (const s of ['L', 'R'] as const) finger(m, s, 0.32) }

/** Feinheit nach Entfernung: nahe Figuren voll, ferne stark vereinfacht. Ein paar Mal je Sekunde aufrufen. */
export function tickMenschen(THREE: THREE, cam: T.Vector3, sparsam: boolean): void {
  const v = new THREE.Vector3(), nah: Array<[number, T.Group]> = []
  for (const w of alle) { const m = w.deref(); if (!m) { alle.delete(w); continue } let o: T.Object3D = m, sicht = true; while (o.parent) { if (!o.visible) sicht = false; o = o.parent } if (!sicht || !(o as T.Scene).isScene) continue; m.getWorldPosition(v); nah.push([v.distanceTo(cam), m]) }
  nah.sort((a, b) => a[0] - b[0]); const [d0, d1, n0, n1] = sparsam ? [7, 26, 2, 11] : [13, 50, 6, 28]
  nah.forEach(([d, m], i) => { const r = m.userData.rig as Rig, s: 0 | 1 | 2 = d < d0 && i < n0 ? 0 : d < d1 && i < n1 ? 1 : 2; if (s === r.stufe) return; r.stufe = s; for (const t of r.teile) { t.o.geometry = stufe(THREE, t.key, s, t.mach, t.kopf, t.haar); if (!t.haar) t.o.castShadow = s < 2 || !t.kopf } for (const o of r.fein) if (o.userData.weg !== true) o.visible = s < 2 })
}
/** Fest eingebaute Figur (Personal in Gebäuden): Haltung in die Punkte rechnen */
export function backen(THREE: THREE, m: T.SkinnedMesh): T.BufferGeometry {
  m.skeleton.update(); const g = m.geometry.clone(), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { m.getVertexPosition(i, v); p.setXYZ(i, v.x, v.y, v.z) } for (const a of ['skinIndex', 'skinWeight']) g.deleteAttribute(a); g.computeVertexNormals(); g.boundingSphere = null; return g
}
