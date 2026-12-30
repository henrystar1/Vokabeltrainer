import type * as T from 'three'
import { menschDaten, type P3 } from './menschDaten'
import { Bau, type Netz, type Stoff, type Wahl } from './menschForm'
import { formSofort, holeForm } from './menschLager'
import { STOFFE, bartKey, blickKey, haarKey, kleidKey, kopfKey, type Blick, type Ergebnis, type Fakten, type Stufe } from './menschRechner'
import { augenTex, farbMat, flicken, gesichtMat, gesichtSpar, gesichtTex, haarMat, hautMat, schuhMat, stoffMat } from './menschStoff'
import type { Koerper } from './outfit'
type THREE = typeof T
/** Baut aus den Körpermodellen eine Spielfigur mit Skelett. Die Gelenkgruppen (armL, elbowL, legL, kneeL …) heißen wie bei der einfachen Figur, die Knochen hängen daran:
 *  Alles, was bisher Arme und Beine bewegt hat, bewegt damit auch das Skelett. */
export interface Aussehen { k: Koerper; kleid: Wahl; top: string; pants: string; shoes: string; /** eigene Figur, Mitspieler, Laden: feineres Gesicht */ fein?: boolean; /** trägt etwas auf dem Kopf */ hut?: boolean; tarn?: T.Texture | null; /** nur die Arme (Ich-Ansicht) mit den Stoffen dieser Figur */ arme?: Record<string, T.MeshStandardMaterial> }
const bauten = new Map<string, Bau>(), geos = new Map<string, T.BufferGeometry>(), knochenNr = new Map<string, number>()
const bau = (k: Koerper): Bau => { const f = k.form * 3 + k.gesicht, s = `${f}|${k.kopf}`; let b = bauten.get(s); if (!b) bauten.set(s, (b = new Bau(menschDaten()!, f, k.kopf))); return b }
function zuGeo(THREE: THREE, m: Netz, schichten = 0): T.BufferGeometry {
  const g = schichten ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(), A = (n: string, a: ArrayLike<number> & (Float32Array | Uint8Array), k: number, norm = false) => g.setAttribute(n, new THREE.BufferAttribute(a, k, norm))
  A('position', m.pos, 3); A('normal', m.nor, 3); A('uv', m.uv, 2); g.setIndex(new THREE.BufferAttribute(m.n < 65536 ? new Uint16Array(m.idx) : m.idx, 1)); if (m.si) { A('skinIndex', m.si, 4); A('skinWeight', m.sw!, 4, true) }
  if (schichten) { A('aDens', m.dens!, 1); A('aLen', m.len!, 1); A('aComb', m.comb!, 3); const t = new Float32Array(schichten).map((_, i) => i / Math.max(1, schichten - 1)); g.setAttribute('aShell', new THREE.InstancedBufferAttribute(t, 1)); (g as T.InstancedBufferGeometry).instanceCount = schichten } else if (m.mask) A('aMask', m.mask, 1)
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, schichten ? 1.6 : 0.9, 0), schichten ? 0.6 : 2); g.userData.shared = true; return g
}
const fakten = new Map<string, Fakten>(), fertig = new Set<string>()
/** Ergebnis aus dem Hintergrund einsortieren */
function ablegen(THREE: THREE, b: Blick, stufen: Stufe[], e: Ergebnis): void {
  for (const s of e.stuecke) { if (geos.has(s.key)) continue; const g = zuGeo(THREE, s.netz, s.schichten); geos.set(s.key, g); if (!s.fach) continue; g.setAttribute('aFach', new THREE.BufferAttribute(s.fach, 1)); if (s.kopfAb !== undefined) for (const [n, z] of [['-haar', s.haarAb!], ['-kopf', s.kopfAb]] as const) { const q = new THREE.BufferGeometry(); q.attributes = g.attributes; q.index = g.index; q.boundingSphere = g.boundingSphere; q.userData.shared = true; q.setDrawRange(0, z); geos.set(s.key + n, q) } }
  const k = blickKey(b); fakten.set(k, e.fakten); for (const n of stufen) fertig.add(`${k}#${n}`)
}
/** Vorrat: Formen schon vorher rechnen lassen, damit neue Passanten sofort da sind */
export function waermeMenschen(THREE: THREE, l: Blick[]): void { for (const b of l) if (!fertig.has(`${blickKey(b)}#2`)) holeForm(b, [2, 1], false, (e) => ablegen(THREE, b, [2, 1], e)) }
interface Rig { blick: Blick; von: Partial<Record<Stufe, T.Object3D[]>>; stufe: Stufe | -1; /** Teile der alten Kleidung, bis die neue fertig ist */ alt: T.Object3D[]; warte: Set<Stufe>; fein: T.Object3D[]; bones: T.Bone[]; J: Record<string, P3>; ohneHaar: boolean; ohneKopf: boolean; start: Stufe; mach: (n: Stufe) => void }
const alle = new Set<WeakRef<T.Group>>()
/** so weit sinkt das Schlüsselbein bei hängenden Armen (Winkel) */
const SENK = 0.13
const KN = ['pelvis', 'spine1', 'spine2', 'chest', 'neck', 'head'] as const

export function bauMensch(THREE: THREE, a: Aussehen, pivot?: T.Group): T.Group {
  const D = menschDaten()!, B = bau(a.k), blick: Blick = { form: a.k.form * 3 + a.k.gesicht, kopf: a.k.kopf, haar: a.k.haar, bart: a.k.bart, hut: !!a.hut, kleid: a.kleid }, k = a.k, V = (p: P3) => new THREE.Vector3(...p), J: Record<string, P3> = {}; for (const n of [...D.meta.bones, 'tipL', 'tipR']) J[n] = B.J(n); if (!knochenNr.size) D.meta.bones.forEach((n, i) => knochenNr.set(n, i))
  // Grundstellung der Modelle: Arme schräg. Hängen sie herunter, sinkt auch das Schlüsselbein
  const ruhe: Record<string, P3> = { ...J }; for (const [s, sd] of [['L', 1], ['R', -1]] as const) { const c = J[`clav${s}`], v = V(J[`uarm${s}`]).sub(V(c)).applyQuaternion(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -sd * SENK)); J[`uarm${s}`] = [c[0] + v.x - sd * 0.006, c[1] + v.y, c[2] + v.z] }
  DQ ??= new THREE.Quaternion(); const p = pivot ?? new THREE.Group(), alt = p.children[0] as T.Group | undefined, g = pivot ? alt! : new THREE.Group(); if (!pivot) p.add(g)
  const u = p.userData as Record<string, unknown>, vorher = u.rig as Rig | undefined
  // Umziehen: alte Körperteile weg, Gelenkgruppen mit allem, was daran hängt, bleiben
  const altTeile: T.Object3D[] = []; if (vorher) { for (const o of vorher.alt) o.parent?.remove(o); for (const l of Object.values(vorher.von)) for (const o of l) if (o.visible) altTeile.push(o); else o.parent?.remove(o); for (const o of vorher.fein) o.parent?.remove(o); for (const b of vorher.bones) b.parent?.remove(b) }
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
    const d = hd.clone().normalize(), seit = V(J[`i1${s}`] ?? B.J(`i1${s}`)).sub(V(B.J(`p1${s}`))), nn = seit.cross(d).normalize(); if (nn.dot(ab(`hand${s}`, `tip${s}`)) < 0) nn.negate(); const ax = d.clone().cross(nn).normalize(); (u.finger as Record<string, unknown> | undefined) ?? (u.finger = {}); (u.finger as Record<string, unknown>)[s] = { F1, F2, T1, T2, ax, nn, d, qh, len: hd.length(), tx: ab(`th1${s}`, `th2${s}`).cross(d).normalize() }
    const t1 = ab(`thigh${s}`, `shin${s}`), t2 = ab(`shin${s}`, `foot${s}`), leg = gruppe(`leg${s}`, g, [J[`thigh${s}`][0], J[`thigh${s}`][1], J[`thigh${s}`][2]]), knee = gruppe(`knee${s}`, leg, [0, -t1.length(), 0]), fuss = gruppe(`fuss${s}`, knee, [0, -t2.length(), 0]); masse.l1 = t1.length(); masse.l2 = t2.length(); masse.kn = J[`foot${s}`][1]
    const th = kn(`thigh${s}`), sh = kn(`shin${s}`); th.quaternion.copy(dreh(t1)); th.scale.set(st.b, 1, st.b); sh.quaternion.copy(dreh(t2)); sh.scale.set((1 + st.b) / 2, 1, (1 + st.b) / 2); leg.add(th); knee.add(sh); fuss.add(kn(`foot${s}`)); const toe = kn(`toe${s}`); toe.position.copy(ab(`foot${s}`, `toe${s}`)); kn(`foot${s}`).add(toe); u[`zeh${s}`] = toe
  }
  u.masse = masse
  // Skelett: Schulter und Rumpf werden vor dem Zeichnen aus den Gelenken abgeleitet
  const skel = new THREE.Skeleton(bones, D.meta.bones.map((n) => new THREE.Matrix4().makeTranslation(-ruhe[n][0], -ruhe[n][1], -ruhe[n][2]))), I = new THREE.Quaternion(), upd = skel.update.bind(skel)
  skel.update = () => { for (const s of ['L', 'R']) { const arm = u[`arm${s}`] as T.Group, b = kn(`sh${s}`); b.position.copy(arm.position); b.quaternion.copy(arm.quaternion).multiply(kn(`uarm${s}`).quaternion).slerp(I, 0.5); b.updateMatrixWorld(true) } upd() }
  // Aussehen
  const fein = !!a.fein, haarF = k.haarC, tl = hell(THREE, a.top), sl = hell(THREE, a.shoes), M = <X extends T.Material>(key: string, f: () => X): X => { if (fein) return f(); let m = matten.get(key) as X | undefined; if (!m) { matten.set(key, (m = f())); m.userData.shared = true } return m }
  const innenC = a.kleid.cut === 9 && tl > 0.7 ? '#2b3442' : '#eceef0', besatzC = a.kleid.cut === 3 ? '#8e1f2b' : tl > 0.6 ? '#15171b' : '#f1f3f5', leder = a.kleid.cut === 2, sch = [a.shoes, a.kleid.schuh ? '#1a1b1e' : '#e9e9e6', a.kleid.schuh ? a.shoes : a.top, a.kleid.schuh === 2 ? a.shoes : sl > 0.6 ? '#b9bdc6' : '#f4f4f4'] as const, tarn = a.tarn ?? null, stoff = (c: string) => M(`s${c}${tarn ? 't' : ''}`, () => { const m = stoffMat(THREE, tarn ? '#ffffff' : c); if (tarn) m.map = tarn; return m })
  const gK = `g${k.haut}${haarF}${k.kopf}.${k.gesicht}.${k.bart}.${k.form}.${k.haar === 0 ? 0 : 1}`
  const mats: Record<string, T.MeshStandardMaterial> = {
    skin: M(`h${k.haut}`, () => hautMat(THREE, k.haut)), face: M(gK, () => gesichtMat(THREE, k.haut)), hair: M(`f${haarF}0.7|4`, () => haarMat(THREE, haarF, 0.7)), top: leder && !tarn ? M(`l${a.top}`, () => stoffMat(THREE, a.top, 0.36, 0, 0.7)) : stoff(a.top), pants: stoff(a.pants), shoe: M(`b${sch.join('')}`, () => schuhMat(THREE, ...sch)),
    innen: M(`i${innenC}`, () => stoffMat(THREE, innenC)), besatz: M(`i${besatzC}`, () => stoffMat(THREE, besatzC)), metall: M('metall', () => new THREE.MeshStandardMaterial({ color: 0xc5ccd4, roughness: 0.28, metalness: 0.9, side: THREE.DoubleSide })), sock: M('sock', () => stoffMat(THREE, '#f0f0f0', 0.95)), dunkel: M('dunkel', () => new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.5 })),
  }
  // Farbkasten der zusammengefassten Formen, in der Reihenfolge von STOFFE, dann Kopf und Haar
  const tk = tarn ? '#5a5c40' : null, kasten = [tk ?? a.top, innenC, besatzC, '#c5ccd4', '#15171b', tk ?? a.pants, '#f0f0f0', k.haut, a.shoes, k.haut, haarF], farben = M(`k${kasten.join('')}`, () => { const c = kasten.map((x) => new THREE.Color(x)); c[9].multiplyScalar(0.94); c[10].multiplyScalar(0.8); return farbMat(THREE, c) })
  if (a.arme) Object.assign(mats, a.arme); else u.aussehen = a
  u.mats = mats; u.human = true; u.neu = true; let gemalt = false
  const malen = () => { if (gemalt || !D.maske) return; gemalt = true; if (mats.face.map) return; gesichtTex(THREE, { haut: k.haut, haar: haarF, braue: (k.kopf + k.gesicht) % 3, bart: k.bart === 0 ? (k.form === 1 ? 0 : 0.08) : k.bart === 1 ? 0.44 : 0.34, mann: [1, 0, 0.45][k.form], ansatz: k.haar === 0 ? 0.06 : 0.5, n: (fein ? 1024 : 512) / (gesichtSpar.an ? 2 : 1) }, (t) => { mats.face.map = t; mats.face.color.set(0xffffff); mats.face.needsUpdate = true }) }
  const HM: Record<Stoff, T.Material> = { top: mats.top, innen: mats.innen, besatz: mats.besatz, metall: mats.metall, dunkel: mats.dunkel, pants: mats.pants, sock: mats.sock, haut: mats.skin, schuh: mats.shoe }, start: Stufe = fein ? 0 : 1, I4 = new THREE.Matrix4(), kugel = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.5)
  for (const o of altTeile) if ((o as T.SkinnedMesh).isSkinnedMesh) (o as T.SkinnedMesh).bind(skel, I4)
  /** Teile einer Feinheit anlegen (die Formen sind da) */
  const mach = (n: Stufe) => {
    const R = u.rig as Rig, l: T.Object3D[] = (R.von[n] = []), F = fakten.get(blickKey(blick))!, m1 = n === 3 ? 1 : n, unter = u.unter as T.Material | undefined
    const haut = (key: string, mat: T.Material, kopf = false) => { const o = new THREE.SkinnedMesh(a.arme ? nurArme(THREE, key, D.meta.bones) : geos.get(key)!, unter && !kopf ? unter : mat); o.bind(skel, I4); o.boundingSphere = kugel; o.castShadow = o.receiveShadow = true; o.userData.kopf = kopf; if (kopf && R.ohneKopf) o.userData.weg = true; o.visible = false; g.add(o); l.push(o); return o }
    if (n === 2) { const o = haut(`${blickKey(blick)}|alles#2`, farben); o.userData.basis = `${blickKey(blick)}|alles#2`; if (R.ohneKopf || R.ohneHaar) o.geometry = geos.get(`${o.userData.basis as string}${R.ohneKopf ? '-kopf' : '-haar'}`)!; return }
    if (a.arme) { for (const s of STOFFE) if (F.stoffe.includes(s) && s !== 'pants' && s !== 'schuh' && s !== 'sock') haut(`${kleidKey(blick)}|${s}#0`, HM[s]); return }
    malen(); haut(`${kopfKey(blick)}#${m1}`, mats.face, true); if (n === 1) haut(`${kleidKey(blick)}|alles#1`, farben); else for (const s of STOFFE) if (F.stoffe.includes(s)) haut(`${kleidKey(blick)}|${s}#${m1}`, HM[s])
    const hm = (key: string, mat: T.Material, fest = false) => { const o = new THREE.Mesh(geos.get(key)!, mat); if (fest) o.castShadow = true; o.position.set(-J.head[0], -J.head[1], -J.head[2]); o.userData.kopf = o.userData.haar = true; if (R.ohneHaar || R.ohneKopf) o.userData.weg = true; o.visible = false; kopf.add(o); l.push(o) }
    if (F.haar) { mats.hair = M(`f${haarF}${F.flach}|${F.dichte}`, () => haarMat(THREE, haarF, F.flach, F.dichte)); hm(`${haarKey(blick)}#${m1}`, mats.hair) } if (F.tuch) hm(`${haarKey(blick)}s#${m1}`, M(`t${haarF}`, () => stoffMat(THREE, haarF, 0.9)), true); if (F.bart) { const w = k.bart === 5 ? 0.75 : 0.45; hm(`${bartKey(blick)}#${m1}`, M(`f${haarF}${w}|5`, () => haarMat(THREE, haarF, w, 5))) }
  }
  // Kopf: Augen, Haare, Bart, Brille hängen starr am Kopf; Ausrüstung an den Haltern (halter.ts)
  const kopf = gruppe('kopf', g, J.head); gruppe('kopfHalt', kopf, [-J.head[0], -J.head[1], -J.head[2]]); gruppe('brustHalt', g, [0, 0, 0]); const nebst: T.Object3D[] = []; kopf.userData.kopf = true; const dran = (o: T.Object3D) => { o.position.sub(V(J.head)); o.userData.kopf = true; kopf.add(o); return o }
  const augM = augMat(THREE, k.auge), eg = (augeGeo ??= (() => { const e = new THREE.SphereGeometry(1, 18, 12), q = e.attributes.position, uv = e.attributes.uv; for (let i = 0; i < q.count; i++) { const f = q.getZ(i) > 0; uv.setXY(i, f ? 0.5 + q.getX(i) * 0.5 : 0.02, f ? 0.5 + q.getY(i) * 0.5 : 0.02) } return e })())
  for (const i of [0, 1]) { const e = B.auge(i), m = new THREE.Mesh(eg, augM); m.position.set(...e.p); m.scale.setScalar(e.r); nebst.push(dran(m)) }
  if (k.brille && !a.hut) nebst.push(dran(brille(THREE, k.brille, B)))
  const R: Rig = { blick, von: {}, stufe: -1, alt: altTeile, warte: new Set(), fein: nebst, J, bones, ohneHaar: false, ohneKopf: false, start, mach }; u.rig = R; g.userData = u; u.unter = undefined; if (!vorher && !a.arme) alle.add(new WeakRef(p))
  const wegDamit = (kopfAuch: boolean) => { if (kopfAuch) R.ohneKopf = true; R.ohneHaar = true; for (const l of [...Object.values(R.von), R.alt]) for (const o of l) { if (o.userData.haar || (kopfAuch && o.userData.kopf)) { o.visible = false; o.userData.weg = true } if (o.userData.basis) (o as T.Mesh).geometry = geos.get(`${o.userData.basis as string}${R.ohneKopf ? '-kopf' : '-haar'}`)! } for (const o of nebst.slice(kopfAuch ? 0 : 2)) { o.visible = false; o.userData.weg = true } }
  u.haarWeg = () => wegDamit(false); u.kopfWeg = () => wegDamit(true)
  if (!vorher) g.visible = false; zeige(THREE, p, start)
  haltungNeu(p); return p
}
/** Nur die Dreiecke, die zu Unterarm, Oberarm und Hand gehören */
function nurArme(THREE: THREE, key: string, bones: string[]): T.BufferGeometry {
  const k = `${key}|arme`, da = geos.get(k); if (da) return da
  const g = geos.get(key)!, w = new Set(bones.flatMap((n, i) => (/^(uarm|farm|farm2|hand|f1|f2|th1|th2)[LR]$/.test(n) ? [i] : []))), si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ix = g.index!, an = new Uint8Array(g.attributes.position.count), out: number[] = []
  for (let i = 0; i < an.length; i++) { let q = 0; for (let j = 0; j < 4; j++) if (w.has(si.getComponent(i, j))) q += sw.getComponent(i, j); an[i] = q > 0.55 ? 1 : 0 }
  for (let i = 0; i < ix.count; i += 3) { const x = ix.getX(i), y = ix.getX(i + 1), z = ix.getX(i + 2); if (an[x] && an[y] && an[z]) out.push(x, y, z) }
  const q = new THREE.BufferGeometry(); q.attributes = g.attributes; q.setIndex(out); q.boundingSphere = g.boundingSphere; q.userData.shared = true; geos.set(k, q); return q
}
/** Feinheit wechseln. Fehlt die Form noch, wird sie im Hintergrund gerechnet und so lange bleibt, was zu sehen ist. */
function zeige(THREE: THREE, m: T.Group, n: Stufe): boolean {
  const R = m.userData.rig as Rig, k = `${blickKey(R.blick)}#${n}`; if (R.stufe === n) return true
  if (!fertig.has(k)) { if (!R.warte.has(n)) { R.warte.add(n); holeForm(R.blick, [n], true, (e) => { if (!fertig.has(k)) ablegen(THREE, R.blick, [n], e); R.warte.delete(n); if (m.userData.rig === R && R.stufe === -1) zeige(THREE, m, n) }) } return R.stufe === (n as number) }
  if (!R.von[n]) R.mach(n); for (const [s, l] of Object.entries(R.von)) for (const o of l) o.visible = +s === n && o.userData.weg !== true
  for (const o of R.alt) o.parent?.remove(o); R.alt = []; for (const o of R.fein) if (o.userData.weg !== true) o.visible = n !== 2; R.stufe = n; m.children[0].visible = true; return true
}
/** Für fest eingebaute Figuren: jetzt gleich fertig machen, nach Stoffen getrennt */
export function festSofort(THREE: THREE, m: T.Object3D): void { const R = m.userData.rig as Rig | undefined; if (!R) return; if (!fertig.has(`${blickKey(R.blick)}#3`)) ablegen(THREE, R.blick, [3], formSofort(R.blick, [3])); zeige(THREE, m as T.Group, 3) }
/** Alle Feinheiten samt Gesicht anlegen (zum Vorbereiten der Shader) */
export function alleStufen(THREE: THREE, m: T.Object3D): Promise<void> { const R = m.userData.rig as Rig | undefined; if (!R) return Promise.resolve(); return Promise.all(([0, 1, 2] as const).map((n) => new Promise<void>((ok) => { const da = () => { if (!R.von[n]) R.mach(n); ok() }; if (fertig.has(`${blickKey(R.blick)}#${n}`)) da(); else holeForm(R.blick, [n], false, (e) => { ablegen(THREE, R.blick, [n], e); da() }) }))).then(() => new Promise((ok) => { let n = 0; const s = () => { const f = (m.userData.mats as { face: T.MeshStandardMaterial }).face; if (f.map || ++n > 40) ok(); else setTimeout(s, 150) }; s() })) }
/** Material aller Körperteile außer dem Kopf ersetzen (Unteranzug) */
export function unterAnzug(m: T.Object3D, mat: T.Material): void { m.userData.unter = mat; m.traverse((o) => { const q = o as T.Mesh; if (q.isMesh && !q.userData.kopf) q.material = mat }) }
const matten = new Map<string, T.Material>(), augMats = new Map<string, T.MeshStandardMaterial>()
let augeGeo: T.BufferGeometry | null = null
const augMat = (THREE: THREE, c: string) => { let m = augMats.get(c); if (!m) augMats.set(c, (m = flicken(new THREE.MeshStandardMaterial({ map: augenTex(THREE, c), roughness: 0.08 }), 'm-auge', (s) => s, (s) => s))); return m }
const hell = (THREE: THREE, c: string) => new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 }).l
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
  { const bh = u.brustHalt as T.Group | undefined; if (bh) { bh.quaternion.copy(h.q2); bh.position.set(-J.chest[0], -J.chest[1], -J.chest[2]).applyQuaternion(h.q2).add(h.a) } }
  const an = (n: string, o: T.Object3D, von2 = 'chest') => o.position.set(J[n][0] - J[von2][0], J[n][1] - J[von2][1], J[n][2] - J[von2][2]).applyQuaternion(h.q2).add(h.a)
  for (const s of ['L', 'R']) { an(`uarm${s}`, u[`arm${s}`] as T.Object3D); const c = bn(`clav${s}`); an(`clav${s}`, c); c.quaternion.copy(h.q2).multiply(h.q.setFromAxisAngle(h.b.set(0, 0, 1), s === 'L' ? -SENK : SENK)) }
  // Der Kopf bleibt ruhig: Er gleicht die Drehung der Brust aus
  const nk = bn('neck'); an('neck', nk); nk.quaternion.copy(h.q2).slerp(h.q.identity(), 0.5); const kp = u.kopf as T.Group, hd = bn('head'); kp.position.set(J.head[0] - J.neck[0], J.head[1] - J.neck[1], J.head[2] - J.neck[2]).applyQuaternion(nk.quaternion).add(nk.position); hd.position.copy(kp.position); hd.quaternion.copy(kp.quaternion)
}
/** Grundhaltung */
export function haltungNeu(m: T.Group): void { rumpf(m, 0, 0, 0, 0, 0, 0); for (const s of ['L', 'R'] as const) finger(m, s, 0.32) }

/** Feinheit nach Entfernung: nahe Figuren voll, ferne stark vereinfacht. Ein paar Mal je Sekunde aufrufen. */
export function tickMenschen(THREE: THREE, cam: T.Vector3, sparsam: boolean, /** Zielfernrohr: so viel näher wirkt alles (1 = normal) */ nah0 = 1): void {
  const v = new THREE.Vector3(), nah: Array<[number, T.Group]> = []
  for (const w of alle) { const m = w.deref(); if (!m?.userData.rig) { alle.delete(w); continue } let o: T.Object3D = m, sicht = true; while (o.parent) { if (!o.visible) sicht = false; o = o.parent } if (!sicht || !(o as T.Scene).isScene) continue; m.getWorldPosition(v); nah.push([v.distanceTo(cam) * nah0, m]) }
  nah.sort((a, b) => a[0] - b[0]); const [d0, d1, n0, n1] = sparsam ? [7, 26, 2, 11] : [13, 50, 6, 28]
  nah.forEach(([d, m], i) => { const r = m.userData.rig as Rig, s: Stufe = d < d0 && i < n0 ? 0 : d < d1 && i < n1 ? 1 : 2; if (s !== r.stufe && r.stufe !== 3) zeige(THREE, m, s) })
}
/** Fest eingebaute Figur (Personal in Gebäuden): Haltung in die Punkte rechnen */
export function backen(THREE: THREE, m: T.SkinnedMesh): T.BufferGeometry {
  m.skeleton.update(); const g = m.geometry.clone(), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { m.getVertexPosition(i, v); p.setXYZ(i, v.x, v.y, v.z) } for (const a of ['skinIndex', 'skinWeight']) g.deleteAttribute(a); g.computeVertexNormals(); g.boundingSphere = null; return g
}
