import type * as T from 'three'
import type { Boom } from './boom'
import { FLIGHT, PAD, ROCKET, rocketPose, type Target } from './space'
type THREE = typeof import('three')

/** Drei Antriebsstufen der Rakete: Sie lösen sich im Steigflug, drehen um, bremsen mit Triebwerk und kommen zurück.
 *  Zwei landen auf Beinen, die dritte fängt der Turm mit seinen Armen. Alles hängt nur von der Flugzeit ab. */
export const STUFE = { h: 30, r: 1.45, ab: [9.8, 9.8, 11.2], dauer: [13, 13.8, 15] } as const
export const PLATZ = [{ x: PAD.x - 46, z: PAD.z - 42 }, { x: PAD.x - 46, z: PAD.z + 42 }, { x: PAD.x - 82, z: PAD.z }] as const
/** Fangarme halten die dritte Stufe in dieser Höhe */
export const FANG = 9
const AN = [{ x: 0, z: -(ROCKET.r + 1.6) }, { x: 0, z: ROCKET.r + 1.6 }, { x: -(ROCKET.r + 1.6), z: 0 }] as const
const sm = (k: number) => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t) }
export interface StufenPose { x: number; y: number; z: number; /** Kippwinkel zur Rakete hin */ tilt: number; h: number; feuer: number; beine: number; phase: 'dran' | 'fliegt' | 'steht' }
/** Stelle der Stufe `i` zur Flugzeit `t` (s seit Beginn des Countdowns) */
export function stufe(i: number, t: number, tg: Target): StufenPose {
  const los = FLIGHT.countdown + STUFE.ab[i] - 2, at = (q: number) => { const p = rocketPose(q, tg), s = Math.sin(p.tilt), c = Math.cos(p.tilt), a = AN[i], sh = Math.sin(p.heading), ch = Math.cos(p.heading), lz = a.z * c; return { x: p.x + a.x * ch + lz * sh, y: p.y + 2 - a.z * s, z: p.z - a.x * sh + lz * ch, tilt: p.tilt, h: p.heading, fire: p.fire } }
  if (t < los) { const p = at(t); return { ...p, feuer: p.fire, beine: 0, phase: 'dran' } }
  const a = at(los), v = at(los - 0.1), D = STUFE.dauer[i], u = (t - los) / D, P = PLATZ[i], boden = i === 2 ? FANG : 1.2, vy = (a.y - v.y) / 0.1
  if (u >= 1) return { x: P.x, y: boden, z: P.z, tilt: 0, h: a.h, feuer: 0, beine: i === 2 ? 0 : 1, phase: 'steht' }
  // Höhe: fliegt mit Schwung weiter, fällt, und wird am Ende sanft auf null gebremst (Hermite)
  const s = u * u * (3 - 2 * u), m = u * (1 - u) ** 2 * D * vy, k = sm(Math.min(1, u * 1.12))
  return { x: a.x + (P.x - a.x) * k, y: a.y + (boden - a.y) * s + m, z: a.z + (P.z - a.z) * k, tilt: a.tilt * (1 - sm(u * 3)) + Math.sin(Math.min(1, u * 2.2) * Math.PI) * 0.75 * (i === 1 ? -1 : 1), h: a.h, feuer: u > 0.7 ? 1 : u > 0.1 && u < 0.24 ? 0.6 : 0, beine: i === 2 ? 0 : sm((u - 0.88) / 0.1), phase: 'fliegt' }
}
/** Ende der letzten Landung in Flugzeit */
export const FERTIG = Math.max(...STUFE.ab.map((a, i) => FLIGHT.countdown + a - 2 + STUFE.dauer[i]))

export function makeBoosters(THREE: THREE, scene: T.Scene, boom: Boom) {
  const root = new THREE.Group(); scene.add(root)
  const std = (color: number, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }), weiss = std(0xf1f3f4, 0.4), dunkel = std(0x20242a, 0.7, 0.3), ruß = std(0x5d5a57, 0.85), stahl = std(0x8d959c, 0.4, 0.8), gelb = std(0xe8b21c, 0.6), beton = std(0x8b8d8c, 0.95)
  const flM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.5, 0.7), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }), flG = new THREE.ConeGeometry(1, 13, 14, 1, true).rotateX(Math.PI).translate(0, -6.5, 0)
  const zyl = (g: T.Object3D, m: T.Material, r0: number, r1: number, h: number, y: number, x = 0, z = 0) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 24), m); q.position.set(x, y, z); q.castShadow = true; g.add(q); return q }
  const kasten = (g: T.Object3D, m: T.Material, w: number, h: number, d: number, x: number, y: number, z: number) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = true; g.add(q); return q }
  const teile = [0, 1, 2].map((i) => {
    const g = new THREE.Group(), R = STUFE.r, H = STUFE.h; g.rotation.order = 'YXZ'
    zyl(g, weiss, R, R, H * 0.66, H * 0.62); zyl(g, ruß, R * 1.005, R * 1.005, H * 0.25, H * 0.165); zyl(g, dunkel, R, R, 1.1, H * 0.9); const n = new THREE.Mesh(new THREE.ConeGeometry(R, 3.4, 24), i === 2 ? dunkel : weiss); n.position.y = H * 0.95 + 1.7; g.add(n)
    for (let k = 0; k < 5; k++) { const a = (k / 4) * Math.PI * 2, r = k === 4 ? 0 : R * 0.55; zyl(g, dunkel, 0.48, 0.28, 0.9, 0.3, Math.cos(a) * r, Math.sin(a) * r) }
    // Gitterflossen oben, Beine unten (klappen zur Landung aus)
    const beine: T.Group[] = []; for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2 + Math.PI / 4; const f = new THREE.Group(); f.position.set(Math.cos(a) * R, H * 0.86, Math.sin(a) * R); f.rotation.y = -a; for (let q = 0; q < 4; q++) { kasten(f, stahl, 1.5, 0.35, 0.06, 0.8, 0, -0.55 + q * 0.37); kasten(f, stahl, 0.06, 0.35, 1.2, 0.2 + q * 0.4, 0, 0) } g.add(f)
      if (i < 2) { const b = new THREE.Group(); b.position.set(Math.cos(a) * R, 1.6, Math.sin(a) * R); b.rotation.y = -a; const s = kasten(b, dunkel, 0.34, 6, 0.6, 0.18, 3, 0); s.castShadow = true; kasten(b, stahl, 0.8, 0.14, 0.8, 0.18, 6, 0); g.add(b); beine.push(b) } }
    const fl = new THREE.Mesh(flG, flM); fl.visible = false; g.add(fl); root.add(g); return { g, fl, beine }
  })
  // Landeplätze und Fangturm
  for (const [i, p] of PLATZ.entries()) { const b = new THREE.Mesh(new THREE.CylinderGeometry(11, 11.6, 0.5, 48), beton); b.position.set(p.x, 0.25, p.z); b.receiveShadow = true; root.add(b); const r = new THREE.Mesh(new THREE.RingGeometry(6.4, 7.2, 48).rotateX(-Math.PI / 2), gelb); r.position.set(p.x, 0.52, p.z); root.add(r); if (i < 2) for (const e of [0, Math.PI / 2]) { const k = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.9).rotateX(-Math.PI / 2), gelb); k.rotation.y = e + Math.PI / 4; k.position.set(p.x, 0.53, p.z); root.add(k) } }
  const F = PLATZ[2], turm = new THREE.Group(); turm.position.set(F.x - 8.5, 0, F.z); root.add(turm)
  for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) kasten(turm, stahl, 0.45, 46, 0.45, x, 23, z)
  for (let y = 2; y < 46; y += 4) { for (const z of [-1.6, 1.6]) { kasten(turm, stahl, 3.4, 0.22, 0.22, 0, y, z); const d = kasten(turm, stahl, 5, 0.16, 0.16, 0, y + 2, z); d.rotation.z = (y / 4) % 2 ? 0.88 : -0.88 } for (const x of [-1.6, 1.6]) kasten(turm, stahl, 0.22, 0.22, 3.4, x, y, 0) }
  kasten(turm, dunkel, 4.4, 1.4, 4.4, 0, 46.5, 0); const arme = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(1.8, FANG + STUFE.h * 0.8, s * 1.2); kasten(a, stahl, 11.5, 1.3, 0.6, 5.7, 0, 0); kasten(a, gelb, 5, 0.35, 0.9, 7.6, 0.8, 0); turm.add(a); return { a, s } })
  const quer = new THREE.Vector3(), ziel = new THREE.Vector3(); 
  const setze = (i: number, p: StufenPose) => { const q = teile[i]; q.g.position.set(p.x, p.y, p.z); q.g.rotation.set(p.tilt, p.h, 0); for (const b of q.beine) b.rotation.z = -p.beine * 2.05; q.fl.visible = p.feuer > 0.02; if (q.fl.visible) q.fl.scale.set(1.1, 0.7 + p.feuer * 0.5 + Math.random() * 0.2, 1.1) }
  const arm = (k: number) => { for (const { a, s } of arme) a.rotation.y = -s * (0.5 * (1 - k)) }
  return {
    root,
    /** `t` = Flugzeit eines Starts von der Erde, sonst null: dann stehen die Stufen an der Rakete oder auf ihren Plätzen */
    tick: (t: number | null, tg: Target | null, dt: number, anRakete: boolean) => {
      if (t === null || !tg) { for (let i = 0; i < 3; i++) { if (anRakete) { const a = AN[i]; setze(i, { x: ROCKET.x + a.x, y: 2.6, z: ROCKET.z + a.z, tilt: 0, h: 0, feuer: 0, beine: 0, phase: 'dran' }) } else setze(i, { x: PLATZ[i].x, y: i === 2 ? FANG : 1.2, z: PLATZ[i].z, tilt: 0, h: 0, feuer: 0, beine: i === 2 ? 0 : 1, phase: 'steht' }) } arm(anRakete ? 0 : 1); return }
      for (let i = 0; i < 3; i++) {
        const p = stufe(i, t, tg); setze(i, p); const los = FLIGHT.countdown + STUFE.ab[i] - 2; if (t >= los && t - dt < los) { boom.sparks(p.x, p.y + 20, p.z, 0, 4, 0, 24); boom.smoke(p.x, p.y + 22, p.z, 3, 1) }
        if (p.feuer && p.y < 45 && p.phase === 'fliegt') for (let k = 0; k < 2; k++) { const a = Math.random() * 6.28; boom.smoke(p.x + Math.cos(a) * 3, 1 + Math.random() * 1.5, p.z + Math.sin(a) * 3, 2.6, 0.9) }
      }
      if (t < FLIGHT.countdown + 3) { if (t > FLIGHT.countdown - 1.6) for (let k = 0; k < 4; k++) { const a = Math.random() * 6.28, r = 3 + Math.random() * 6; boom.smoke(ROCKET.x + Math.cos(a) * r, 1 + Math.random() * 3, ROCKET.z + Math.sin(a) * r, 3.4, 1) } }
      const e = FLIGHT.countdown + STUFE.ab[2] - 2 + STUFE.dauer[2]; arm(sm((t - e + 1.2) / 1.2))
    },
    /** Live-Bild vom Landeplatz, solange die Stufen landen (sonst null) */
    kamera: (t: number, tg: Target): { pos: T.Vector3; ziel: T.Vector3 } | null => {
      const a = FLIGHT.countdown + STUFE.ab[0] - 2 + STUFE.dauer[0]; if (t < a - 4.5 || t > FERTIG + 1.6) return null
      const fang = t > a + 1.1, p = stufe(fang ? 2 : 0, t, tg), q = PLATZ[fang ? 2 : 0]; return { pos: quer.set(q.x + (fang ? 34 : 48), fang ? 15 : 9, q.z + (fang ? 40 : 34)), ziel: ziel.set(p.x, Math.max(10, p.y + 14), p.z + (fang ? 0 : 20)) }
    },
    dispose: () => { scene.remove(root); root.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) m.geometry.dispose() }); for (const m of [weiss, dunkel, ruß, stahl, gelb, beton, flM]) m.dispose() },
  }
}
