import type * as T from 'three'
import { Batch } from './gfx/meshKit'
import { GUNS, type GunKind } from './guns'
export type { GunKind } from './guns'

type THREE = typeof T
interface GunInfo { kind: GunKind; /** Mündung (vor dem Griff, Höhe) */ muz: [number, number]; /** Vorderschaft für die linke Hand */ fore: [number, number]; port: [number, number] }
const INFO: Record<GunKind, Omit<GunInfo, 'kind'>> = {
  pistol: { muz: [0.2, 0.075], fore: [-0.005, -0.02], port: [0.06, 0.09] }, revolver: { muz: [0.27, 0.085], fore: [-0.005, -0.02], port: [0.05, 0.08] },
  smg: { muz: [0.36, 0.06], fore: [0.2, 0.01], port: [0.09, 0.08] }, shotgun: { muz: [0.74, 0.075], fore: [0.27, 0.03], port: [0.08, 0.07] },
  rifle: { muz: [0.66, 0.065], fore: [0.27, 0.03], port: [0.08, 0.08] }, sniper: { muz: [0.95, 0.07], fore: [0.27, 0.02], port: [0.06, 0.08] },
  rocket: { muz: [0.72, 0.11], fore: [0.2, 0.0], port: [0.02, 0.1] },
}
const cache = new Map<GunKind, T.Mesh[]>()

/** Waffenmodell: Griff im Ursprung, Lauf entlang +z, oben = +y (Meter). Geometrie und Material sind geteilt. */
export function makeGunModel(THREE: THREE, kind: GunKind): T.Group {
  const g = new THREE.Group()
  let parts = cache.get(kind)
  if (!parts) {
    const b = new Batch(THREE), tmp = new THREE.Group()
    const M = (c: number, r: number, m: number) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })
    const dark = M(0x16181c, 0.42, 0.65), steel = M(0x5c636d, 0.28, 0.9), poly = M(0x23262b, 0.8, 0.1), wood = M(0x5b3318, 0.55, 0.05), olive = M(0x3d4430, 0.8, 0.1), red = new THREE.MeshBasicMaterial({ color: 0xff3b30 }), glass = M(0x3d8fc4, 0.05, 0.6)
    const tube = (m: T.Material, r: number, l: number, z: number, y: number, x = 0, seg = 14) => b.geo(new THREE.CylinderGeometry(r, r, l, seg), m, x, y, z, 0, Math.PI / 2)
    const guard = (z: number, y: number) => b.geo(new THREE.TorusGeometry(0.026, 0.004, 6, 14), dark, 0, y, z, Math.PI / 2)
    if (kind === 'pistol') {
      b.box(dark, 0.028, 0.036, 0.19, 0, 0.078, 0.095); b.box(poly, 0.026, 0.024, 0.16, 0, 0.048, 0.09); b.box(poly, 0.029, 0.11, 0.05, 0, -0.012, -0.004, 0, 0.22); tube(steel, 0.0075, 0.02, 0.197, 0.082)
      for (let i = 0; i < 6; i++) b.box(steel, 0.0295, 0.026, 0.003, 0, 0.08, 0.012 + i * 0.007); b.box(dark, 0.004, 0.008, 0.006, 0, 0.1, 0.178); b.box(dark, 0.018, 0.009, 0.008, 0, 0.1, 0.008); guard(0.05, 0.022); b.box(dark, 0.006, 0.022, 0.006, 0, 0.026, 0.042, 0, 0.3)
    } else if (kind === 'revolver') {
      tube(steel, 0.011, 0.19, 0.175, 0.088); b.box(steel, 0.012, 0.026, 0.17, 0, 0.068, 0.17); b.geo(new THREE.CylinderGeometry(0.027, 0.027, 0.056, 18), steel, 0, 0.07, 0.055, 0, Math.PI / 2)
      for (let i = 0; i < 6; i++) { const a = i * 1.047; tube(dark, 0.006, 0.058, 0.055, 0.07 + Math.sin(a) * 0.018, Math.cos(a) * 0.018, 8) }
      b.box(steel, 0.016, 0.066, 0.1, 0, 0.066, 0.035); b.box(steel, 0.008, 0.03, 0.014, 0, 0.108, -0.012, 0, -0.5); b.box(wood, 0.031, 0.115, 0.046, 0, -0.012, -0.012, 0, 0.35); b.box(dark, 0.004, 0.012, 0.014, 0, 0.105, 0.262); guard(0.045, 0.02)
    } else if (kind === 'smg') {
      b.box(dark, 0.042, 0.062, 0.26, 0, 0.066, 0.09); b.box(poly, 0.032, 0.1, 0.045, 0, -0.012, 0, 0, 0.2); b.box(dark, 0.026, 0.17, 0.036, 0, -0.03, 0.115, 0, -0.08); tube(dark, 0.016, 0.12, 0.27, 0.066); tube(steel, 0.008, 0.05, 0.345, 0.066)
      b.box(poly, 0.036, 0.04, 0.1, 0, 0.045, 0.2); b.box(steel, 0.008, 0.012, 0.19, 0.016, 0.075, -0.13); b.box(steel, 0.008, 0.012, 0.19, -0.016, 0.075, -0.13); b.box(poly, 0.044, 0.09, 0.016, 0, 0.05, -0.225); b.box(dark, 0.022, 0.012, 0.16, 0, 0.102, 0.09); b.box(dark, 0.03, 0.032, 0.04, 0, 0.122, 0.07); b.box(red, 0.006, 0.006, 0.002, 0, 0.124, 0.049); guard(0.045, 0.02)
    } else if (kind === 'shotgun') {
      tube(dark, 0.0135, 0.6, 0.43, 0.082); tube(dark, 0.0125, 0.46, 0.36, 0.05); b.box(steel, 0.04, 0.066, 0.19, 0, 0.062, 0.05); b.geo(new THREE.CylinderGeometry(0.026, 0.026, 0.17, 14), wood, 0, 0.05, 0.27, 0, Math.PI / 2)
      for (let i = 0; i < 6; i++) b.geo(new THREE.TorusGeometry(0.0262, 0.0022, 5, 16), dark, 0, 0.05, 0.205 + i * 0.026)
      b.box(wood, 0.034, 0.055, 0.12, 0, 0.022, -0.07, 0, 0.3); b.box(wood, 0.038, 0.105, 0.2, 0, -0.012, -0.21, 0, 0.12); b.box(dark, 0.04, 0.115, 0.016, 0, -0.024, -0.315, 0, 0.12); b.geo(new THREE.SphereGeometry(0.005, 8, 6), steel, 0, 0.1, 0.72); guard(0.02, 0.012)
      for (let i = 0; i < 4; i++) b.cyl(M(0xb3261e, 0.6, 0), 0.01, 0.01, 0.05, 0.027, 0.06, -0.01 + i * 0.023, 10)
    } else if (kind === 'rifle') {
      b.box(dark, 0.042, 0.066, 0.24, 0, 0.062, 0.07); b.box(poly, 0.032, 0.105, 0.045, 0, -0.012, -0.004, 0, 0.3); for (let i = 0; i < 4; i++) b.box(dark, 0.025, 0.05, 0.055, 0, -0.005 - i * 0.042, 0.115 + i * i * 0.0045, 0, -0.1 * i)
      b.box(poly, 0.044, 0.052, 0.25, 0, 0.062, 0.31); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.box(steel, 0.002, 0.014, 0.036, s * 0.0225, 0.066, 0.225 + i * 0.056); tube(steel, 0.009, 0.2, 0.52, 0.066); tube(dark, 0.0135, 0.05, 0.635, 0.066); b.box(dark, 0.006, 0.045, 0.012, 0, 0.095, 0.46)
      tube(dark, 0.015, 0.13, -0.1, 0.066); b.box(poly, 0.036, 0.1, 0.13, 0, 0.042, -0.205); b.box(dark, 0.04, 0.115, 0.014, 0, 0.038, -0.275); b.box(dark, 0.022, 0.011, 0.36, 0, 0.1, 0.17); b.geo(new THREE.CylinderGeometry(0.02, 0.02, 0.07, 16), dark, 0, 0.128, 0.08, 0, Math.PI / 2); b.geo(new THREE.CylinderGeometry(0.0165, 0.0165, 0.072, 16), glass, 0, 0.128, 0.08, 0, Math.PI / 2); guard(0.05, 0.018)
    } else if (kind === 'rocket') {
      // Schulterrohr mit Trichter, Holz-Hitzeschutz, zwei Griffen, Visier und Gefechtskopf
      tube(olive, 0.046, 1.15, 0.12, 0.11, 0, 20); tube(dark, 0.05, 0.05, 0.68, 0.11, 0, 20); tube(dark, 0.05, 0.03, 0.42, 0.11, 0, 20); b.geo(new THREE.CylinderGeometry(0.052, 0.085, 0.2, 20, 1, true), olive, 0, 0.11, -0.53, 0, Math.PI / 2); tube(wood, 0.057, 0.3, 0.02, 0.11, 0, 18); tube(wood, 0.057, 0.12, 0.27, 0.11, 0, 18)
      b.box(poly, 0.03, 0.12, 0.042, 0, -0.005, 0, 0, 0.18); b.box(poly, 0.028, 0.11, 0.036, 0, 0.0, 0.2, 0, 0.05); b.box(dark, 0.03, 0.03, 0.1, 0, 0.05, 0.03); guard(0.045, 0.022)
      b.box(dark, 0.02, 0.07, 0.02, -0.055, 0.165, 0.1); b.box(dark, 0.034, 0.05, 0.12, -0.075, 0.2, 0.1); b.geo(new THREE.CylinderGeometry(0.014, 0.014, 0.004, 12), glass, -0.075, 0.2, 0.162, 0, Math.PI / 2); b.box(dark, 0.004, 0.05, 0.01, 0, 0.18, 0.62)
      b.geo(new THREE.ConeGeometry(0.044, 0.18, 20), M(0x5a6b3a, 0.5, 0.2), 0, 0.11, 0.86, 0, Math.PI / 2); tube(M(0xd1a32a, 0.4, 0.4), 0.045, 0.03, 0.76, 0.11, 0, 20); tube(steel, 0.012, 0.03, 0.96, 0.11)
    } else {
      tube(steel, 0.0105, 0.6, 0.6, 0.072); tube(dark, 0.019, 0.07, 0.915, 0.072); b.box(olive, 0.05, 0.06, 0.5, 0, 0.036, 0.16); b.box(dark, 0.034, 0.036, 0.22, 0, 0.076, 0.06); b.box(olive, 0.034, 0.105, 0.05, 0, -0.022, -0.01, 0, 0.3); b.box(olive, 0.044, 0.09, 0.24, 0, 0.018, -0.19); b.box(olive, 0.036, 0.03, 0.12, 0, 0.078, -0.18); b.box(dark, 0.046, 0.115, 0.018, 0, 0.012, -0.315)
      b.box(dark, 0.03, 0.06, 0.07, 0, -0.012, 0.12); tube(dark, 0.0165, 0.24, 0.08, 0.135); b.geo(new THREE.CylinderGeometry(0.027, 0.018, 0.07, 18), dark, 0, 0.135, 0.225, 0, Math.PI / 2); b.geo(new THREE.CylinderGeometry(0.022, 0.018, 0.05, 18), dark, 0, 0.135, -0.055, 0, -Math.PI / 2); tube(glass, 0.0245, 0.004, 0.2605, 0.135); b.cyl(dark, 0.01, 0.01, 0.026, 0, 0.158, 0.08, 10)
      for (const z of [0.02, 0.14]) b.box(dark, 0.026, 0.03, 0.016, 0, 0.108, z); b.box(steel, 0.05, 0.009, 0.009, -0.03, 0.08, 0.0); b.geo(new THREE.SphereGeometry(0.0095, 8, 8), steel, -0.058, 0.076, 0); for (const s of [-1, 1]) b.box(dark, 0.009, 0.009, 0.2, s * 0.022, 0.005, 0.43, 0, 0.06); guard(0.05, 0.005)
    }
    parts = b.build(tmp); cache.set(kind, parts)
  }
  for (const p of parts) { const m = new THREE.Mesh(p.geometry, p.material); m.castShadow = true; g.add(m) }
  g.userData.info = { kind, ...INFO[kind] } satisfies GunInfo
  return g
}

/** Mündungsfeuer am Lauf (kurz sichtbar) */
const flashMat = new WeakMap<THREE, T.MeshBasicMaterial>()
function flashOf(THREE: THREE, gun: T.Group): T.Group {
  let f = gun.userData.flash as T.Group | undefined; if (f) return f
  let mt = flashMat.get(THREE)
  if (!mt) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')
    if (x) { const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, '#fff0b0'); gr.addColorStop(0.55, 'rgba(255,150,30,.65)'); gr.addColorStop(1, 'rgba(255,90,0,0)'); x.fillStyle = gr; x.beginPath(); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, r = i % 2 ? 13 : 32; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r) } x.fill() }
    mt = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); flashMat.set(THREE, mt)
  }
  f = new THREE.Group(); const [z, y] = (gun.userData.info as GunInfo).muz
  const star = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), mt); f.add(star)
  for (const r of [0, Math.PI / 2]) { const j = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.2), mt); j.rotation.set(0, -Math.PI / 2, 0); j.rotateX(r); j.position.z = 0.16; f.add(j) }
  f.position.set(0, y, z + 0.03); f.visible = false; gun.add(f); gun.userData.flash = f; return f
}

/** Waffe an die Figur hängen bzw. wegnehmen (null) */
export function holdGun(THREE: THREE, m: T.Group, kind: GunKind | null): void {
  const old = m.userData.gunMesh as T.Group | undefined
  if ((old?.userData.info as GunInfo | undefined)?.kind === kind) return
  old?.parent?.remove(old); m.userData.gunMesh = undefined; m.userData.gunned = !!kind
  if (!kind) return
  const g = makeGunModel(THREE, kind); ((m.children[0] as T.Group | undefined) ?? m).add(g); m.userData.gunMesh = g; m.userData.gunThree = THREE
}
/** Schuss zeigen: Rückstoß und Mündungsfeuer */
export function kickGun(m: T.Group, now: number): void { const g = m.userData.gunMesh as T.Group | undefined; if (!g) return; m.userData.kickAt = now; const f = flashOf(m.userData.gunThree as THREE, g); f.visible = true; f.rotation.z = (now * 7.13) % 6.28; f.scale.setScalar(0.75 + ((now * 0.37) % 1) * 0.6) }
/** Mündung in Weltkoordinaten (nach dem Setzen der Haltung) */
export function muzzleOf(m: T.Group, out: T.Vector3): T.Vector3 | null { const g = m.userData.gunMesh as T.Group | undefined; if (!g) return null; const i = g.userData.info as GunInfo; g.updateWorldMatrix(true, false); return out.set(0, i.muz[1], i.muz[0]).applyMatrix4(g.matrixWorld) }
export function portOf(m: T.Group, out: T.Vector3): T.Vector3 | null { const g = m.userData.gunMesh as T.Group | undefined; if (!g) return null; const i = g.userData.info as GunInfo; g.updateWorldMatrix(true, false); return out.set(-0.03, i.port[1], i.port[0]).applyMatrix4(g.matrixWorld) }

const UP = 0.29, FORE = 0.3
interface Tmp { a: T.Vector3; b: T.Vector3; c: T.Vector3; d: T.Vector3; e: T.Vector3; m1: T.Matrix4; m2: T.Matrix4; q: T.Quaternion; eu: T.Euler }
let tmp: Tmp | null = null
/** Hilfsgrößen aus den Klassen eines vorhandenen Objekts (three wird nur bei Bedarf geladen) */
const tools = (o: T.Object3D): Tmp => {
  if (tmp) return tmp
  const V = o.position.constructor as new () => T.Vector3, M4 = o.matrix.constructor as new () => T.Matrix4, Q = o.quaternion.constructor as new () => T.Quaternion, E = o.rotation.constructor as new (x: number, y: number, z: number, k: string) => T.Euler
  return (tmp = { a: new V(), b: new V(), c: new V(), d: new V(), e: new V(), m1: new M4(), m2: new M4(), q: new Q(), eu: new E(0, 0, 0, 'YXZ') })
}
/** Hand eines Arms an den Punkt `t` (Körper-Koordinaten) führen; der Ellbogen zeigt nach unten-außen */
export function reach(arm: T.Object3D, elbow: T.Object3D | undefined, t: T.Vector3, side: number): void {
  const k = tools(arm), dir = k.a.copy(t).sub(arm.position); let d = dir.length() || 1e-6; dir.divideScalar(d)
  if (!elbow) { arm.quaternion.setFromUnitVectors(k.b.set(0, -1, 0), dir); return }
  d = Math.min(UP + FORE - 0.002, Math.max(0.12, d))
  const bend = Math.PI - Math.acos(Math.max(-1, Math.min(1, (UP * UP + FORE * FORE - d * d) / (2 * UP * FORE))))
  elbow.rotation.set(-bend, 0, 0)
  // lokale Achsen: Richtung Schulter→Hand, Ellbogenseite, Normale
  const l1 = k.b.set(0, -UP - FORE * Math.cos(bend), FORE * Math.sin(bend)).normalize(), l2 = k.c.set(0, -1, 0).addScaledVector(l1, l1.y).normalize()
  if (l2.lengthSq() < 0.5) l2.set(0, 0, -1)
  k.m1.makeBasis(l1, l2, k.d.crossVectors(l1, l2))
  const w2 = k.e.set(side * 0.55, -1, -0.15); w2.addScaledVector(dir, -w2.dot(dir)).normalize()
  k.m2.makeBasis(dir, w2, k.d.crossVectors(dir, w2)); k.m2.multiply(k.m1.transpose()); arm.quaternion.setFromRotationMatrix(k.m2)
}

/** Waffe anlegen: nach `poseWalker` aufrufen. `userData.aim` (0 = locker gesenkt, 1 = im Anschlag, ohne Angabe 1), `userData.aimP` = Neigung nach oben, `userData.load` = Nachladen 0–1. */
export function armUp(m: T.Group): void {
  const u = m.userData as Record<string, unknown>, armR = u.armR as T.Group | undefined, armL = u.armL as T.Group | undefined
  if (!u.gunned || !u.gunMesh || !armR || !armL) {
    if (u.ik) { u.ik = false; armR?.rotation.set(armR.rotation.x, 0, -0.07); armL?.rotation.set(armL.rotation.x, 0, 0.07) }
    return
  }
  const tmp = tools(armR)
  u.ik = true
  const gun = u.gunMesh as T.Group, info = gun.userData.info as GunInfo, two = GUNS[info.kind].two, now = performance.now()
  const aim = Math.max(0, Math.min(1, (u.aim as number | undefined) ?? 1)), s = aim * aim * (3 - 2 * aim), age = (now - ((u.kickAt as number | undefined) ?? -1e9)) / 1000
  const kick = age < 0.35 ? Math.exp(-age * 13) * GUNS[info.kind].kick : 0, pitch = ((u.aimP as number | undefined) ?? 0) * s
  const fl = gun.userData.flash as T.Group | undefined; if (fl && age > 0.045) fl.visible = false
  const mix = (a: number, b: number) => a + (b - a) * s, load = u.load as number | null | undefined, ld = load != null ? Math.sin(Math.min(1, load) * Math.PI) : 0
  // Griffpunkt und Richtung im Körper-System: im Anschlag vor dem Auge bzw. an der Schulter, sonst locker vor dem Bauch
  const big = info.kind === 'rocket' ? s * 0.1 : 0 // Raketenwerfer liegt höher auf der Schulter
  const gx = mix(two ? -0.13 : -0.2, two ? -0.135 : -0.045) - big * 0.45, gy = big * 0.85 + mix(two ? 1.07 : 0.98, two ? 1.36 : 1.44) + pitch * (two ? 0.18 : 0.36) - ld * 0.1, gz = mix(two ? 0.22 : 0.27, two ? 0.19 : 0.47) - kick * 0.065 - ld * 0.05
  gun.position.set(gx, gy, gz)
  gun.quaternion.setFromEuler(tmp.eu.set(-(mix(two ? -0.62 : -0.85, 0) + pitch + kick * (two ? 0.1 : 0.32)) - ld * 0.25, mix(two ? 0.65 : 0, two ? 0.05 : 0), ld * (two ? 0.35 : 0.5)))
  const el = u.elbowR as T.Group | undefined, ell = u.elbowL as T.Group | undefined
  reach(armR, el, tmp.e.set(0, -0.012, -0.01).applyQuaternion(gun.quaternion).add(gun.position).clone(), -1)
  if (two || s > 0.25 || ld > 0) {
    // linke Hand: Vorderschaft bzw. stützt den Griff; beim Nachladen holt sie das Magazin von der Hüfte
    const h = tmp.e.set(two ? 0 : 0.028, info.fore[1] - (two ? 0.02 : 0.012), info.fore[0] + (two ? 0 : 0.012)).applyQuaternion(gun.quaternion).add(gun.position).clone()
    if (ld > 0) h.lerp(tmp.d.set(0.2, 0.98, 0.12), Math.min(1, ld * 1.2)); else if (!two) h.lerp(tmp.d.set(0.24, 0.92, 0.06), 1 - Math.min(1, (s - 0.25) / 0.6))
    reach(armL, ell, h, 1)
  } else armL.rotation.set(armL.rotation.x, 0, 0.07)
}

/** Nahkampf: 0 linke Gerade, 1 rechte Gerade, 2 Aufwärtshaken, 3 Tritt, 4 Schlagstock von oben. `p` läuft von 0 bis 1. */
export const STRIKE_MS = 430
export function strike(m: T.Group, p: number, kind: number): void {
  const u = m.userData as Record<string, T.Group | undefined>, inner = m.children[0] as T.Group, { armL, armR, elbowL, elbowR, legL, legR, kneeL, kneeR } = u
  if (!armL || !armR || !legL || !legR) return
  const t = tools(armR), ease = (a: number, b: number) => { const q = Math.max(0, Math.min(1, (p - a) / (b - a))); return q * q * (3 - 2 * q) }
  // Ausholen – schnell zustoßen – zurück in die Deckung
  const wind = ease(0, 0.2) * (1 - ease(0.2, 0.34)), hit = ease(0.2, 0.38) * (1 - ease(0.52, 1)), fade = ease(0, 0.12) * (1 - ease(0.82, 1))
  const hand = (side: 1 | -1, x: number, y: number, z: number) => { const a = side > 0 ? armL : armR, e = side > 0 ? elbowL : elbowR; const rest = t.e.set(side * 0.24, 0.9, 0.08), g = t.d.set(side * 0.11, 1.4, 0.24).clone(); const v = rest.clone().lerp(g, fade); v.x += (x - g.x) * fade; v.y += (y - g.y) * fade; v.z += (z - g.z) * fade; reach(a, e, v, side) }
  const S = kind === 0 ? 1 : -1 // +1 links, −1 rechts
  if (kind === 3) {
    legR.rotation.x = 0.35 * wind - 1.5 * hit; if (kneeR) kneeR.rotation.x = 1.5 * wind + 0.12 * hit; legL.rotation.x = 0.12 * hit; if (kneeL) kneeL.rotation.x = 0.18 * hit
    inner.rotation.x = -0.32 * hit; inner.rotation.y = 0.25 * hit; hand(1, 0.16, 1.32, 0.24); hand(-1, -0.2, 1.2, 0.1)
  } else if (kind === 4) {
    inner.rotation.y = -0.45 * wind + 0.4 * hit; inner.rotation.x = 0.18 * hit
    hand(1, 0.16, 1.3, 0.24); hand(-1, -0.2 + 0.18 * hit, 1.4 + 0.42 * wind - 0.28 * hit, 0.24 - 0.2 * wind + 0.3 * hit); if (elbowR && hit > wind) elbowR.rotation.x *= 0.6
    legL.rotation.x = -0.4 * hit; legR.rotation.x = 0.32 * hit
  } else {
    const up = kind === 2
    inner.rotation.y = S * (0.28 * wind - 0.62 * hit); inner.rotation.x = 0.1 * hit
    hand(S as 1 | -1, S * (0.13 - 0.13 * hit), up ? 1.2 - 0.25 * wind + 0.42 * hit : 1.4 + 0.05 * hit, 0.24 - 0.14 * wind + (up ? 0.22 : 0.4) * hit); hand(-S as 1 | -1, -S * 0.09, 1.42, 0.2)
    legL.rotation.x = -0.42 * hit; if (kneeL) kneeL.rotation.x = 0.35 * hit; legR.rotation.x = 0.34 * hit
  }
  inner.position.z = 0.2 * hit * (kind === 3 ? 0.4 : 1)
  u.striking = inner
}
/** Haltung nach dem Schlag aufräumen */
export function strikeEnd(m: T.Group): void {
  const u = m.userData as Record<string, T.Group | undefined>; if (!u.striking) return
  u.striking = undefined; (m.children[0] as T.Group).position.z = 0
  if (u.armL) u.armL.rotation.set(u.armL.rotation.x, 0, 0.07); if (u.armR) u.armR.rotation.set(u.armR.rotation.x, 0, -0.07)
}
