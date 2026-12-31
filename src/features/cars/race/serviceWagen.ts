import type * as T from 'three'
import { lkwZug } from './sattel'
type THREE = typeof T
/** Gelber Servicewagen der Autowerkstatt mit Anhänger. Fährt wie ein Pick-up, der Anhänger folgt am Gelenk. */
export const SERVICE_ART = 'servicewagen', SERVICE_FARBE = '#f2c10f'
/** Kupplung hinter der Wagenmitte, Abstand Kupplung–Achse, größter Knick */
export const SW = { hitch: -2.85, achse: 2.15, knick: 0.85 }
/** Macht aus einem Pick-up den Servicewagen */
export function baueServicewagen(THREE: THREE, w: T.Group): T.Group {
  const S = (c: number, r: number, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), dunkel = S(0x24282c, 0.6), stahl = S(0x9aa2a8, 0.4, 0.6), kasten = S(0xc4662a, 0.8), plane = S(0xd9dbdc, 0.9), rot = new THREE.MeshBasicMaterial({ color: 0xff2a20 }), gelb = [0, 1].map(() => new THREE.MeshBasicMaterial({ color: 0xff8a1c, toneMapped: false }))
  const box = (g: T.Object3D, m: T.Material, b: number, h: number, l: number, x: number, y: number, z: number) => { const q = new THREE.Mesh(new THREE.BoxGeometry(b, h, l), m); q.position.set(x, y, z); q.castShadow = true; q.receiveShadow = true; g.add(q) }
  // Höhe des Dachs an der Kabine, ohne Namensschild
  let dach = 0; w.updateMatrixWorld(true); const v = new THREE.Vector3(); w.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 2) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (Math.abs(v.x) < 0.45 && v.z > 0.1 && v.z < 0.8) dach = Math.max(dach, v.y) } })
  box(w, dunkel, 1.3, 0.08, 0.3, 0, dach + 0.04, 0.45); gelb.forEach((m, i) => box(w, m, 0.42, 0.16, 0.26, i ? 0.42 : -0.42, dach + 0.15, 0.45)); box(w, stahl, 0.1, 0.1, 0.35, 0, 0.45, SW.hitch + 0.14)
  const gel = new THREE.Group(); gel.position.z = SW.hitch
  const M = -SW.achse; box(gel, kasten, 1.7, 0.95, 2.3, 0, 0.98, M); box(gel, stahl, 1.8, 0.1, 2.4, 0, 0.48, M); box(gel, stahl, 0.08, 0.08, 1.05, 0, 0.47, M + 1.66); box(gel, plane, 1.76, 0.06, 2.36, 0, 1.48, M); box(gel, stahl, 0.05, 0.4, 0.05, 0.14, 0.24, M + 1.45)
  for (const s of [-1, 1]) { box(gel, rot, 0.2, 0.1, 0.03, s * 0.74, 0.62, M - 1.17); box(gel, dunkel, 0.26, 0.05, 0.8, s * 0.98, 0.72, M); for (const [m, r, b] of [[dunkel, 0.32, 0.2], [stahl, 0.17, 0.215]] as const) { const q = new THREE.Mesh(new THREE.CylinderGeometry(r, r, b, 18).rotateZ(Math.PI / 2), m); q.position.set(s * 0.98, 0.32, M); q.castShadow = true; gel.add(q) } }
  w.add(gel); Object.assign(w.userData, { swGelenk: gel, swLicht: gelb }); return w
}
/** Anhänger nachziehen und Rundumleuchten blinken lassen, solange jemand fährt */
export function tickServicewagen(m: T.Object3D, x: number, z: number, h: number, now: number, an: boolean): void {
  const u = m.userData, g = u.swGelenk as T.Group | undefined; if (!g) return
  g.rotation.y = lkwZug(u, x, z, h, SW.hitch, SW.achse, SW.knick)
  ;(u.swLicht as T.MeshBasicMaterial[]).forEach((q, i) => q.color.setHex(!an ? 0xb4600f : Math.floor(now / 260) % 2 === i ? 0xffc04a : 0x7a3c06))
}
