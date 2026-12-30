import type * as T from 'three'
type THREE = typeof T
/** Wingsuit: Wer von weit oben springt, gleitet. Nach vorn drücken heißt stürzen und schneller werden, zurück heißt abfangen. Kurz über dem Boden geht der Fallschirm auf. */
export interface Wing { /** Tempo (m/s) */ v: number; /** Bahnwinkel (rad, negativ = abwärts) */ g: number; roll: number; t: number }
export const newWing = (sp = 0): Wing => ({ v: Math.max(14, sp), g: -0.95, roll: 0, t: 0 })
export const WING = { schirm: 34, gleit: -0.33, sturz: -1.15, fang: 0.22 }
/** `nase`: −1 = stürzen … 1 = abfangen, `dreh`: −1 rechts … 1 links */
export function wingStep(s: Wing, h: number, i: { nase: number; dreh: number }, dt: number): { s: Wing; h: number; dx: number; dy: number; dz: number } {
  const ziel = i.nase < 0 ? WING.gleit + (WING.sturz - WING.gleit) * -i.nase : WING.gleit + (WING.fang - WING.gleit) * i.nase * Math.max(0, Math.min(1, (s.v - 22) / 14)) // hochziehen geht nur mit Schwung
  let g = s.g + (ziel - s.g) * Math.min(1, dt * 2), v = s.v; const roll = s.roll + (i.dreh * 0.85 - s.roll) * Math.min(1, dt * 4.5)
  // zu langsam: Der Anzug trägt nicht mehr, die Nase fällt
  if (v < 21) g -= (21 - v) * 0.13 * dt
  g = Math.max(-1.35, Math.min(0.45, g)); v = Math.max(8, v + (-15 * Math.sin(g) - 0.0032 * v * v - Math.abs(roll) * 1.4) * dt)
  h += roll * 1.25 * dt; const c = Math.cos(g) * v * dt; return { s: { v, g, roll, t: s.t + dt }, h, dx: Math.sin(h) * c, dy: Math.sin(g) * v * dt, dz: Math.cos(h) * c }
}
/** Stoffbahnen zwischen Armen, Körper und Beinen; liegen am Körper an, solange man steht */
export function wingStoff(THREE: THREE, farbe = 0xf97316): T.Group {
  const g = new THREE.Group(); g.name = 'Wingsuit'; const m = new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.7, side: THREE.DoubleSide }), d = new THREE.MeshStandardMaterial({ color: 0x14181f, roughness: 0.75, side: THREE.DoubleSide })
  const flaeche = (mat: T.Material, p: number[][]) => { const q: number[] = []; for (let k = 1; k < p.length - 1; k++) for (const v of [p[0], p[k], p[k + 1]]) q.push(...v); const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); b.computeVertexNormals(); const o = new THREE.Mesh(b, mat); o.castShadow = true; g.add(o) }
  for (const s of [1, -1]) { flaeche(m, [[s * 0.2, 1.42, -0.04], [s * 0.86, 1.2, -0.02], [s * 0.7, 1.0, -0.09], [s * 0.42, 0.72, -0.1], [s * 0.17, 0.78, -0.04]]); flaeche(d, [[s * 0.86, 1.2, -0.015], [s * 0.7, 1.0, -0.085], [s * 0.42, 0.72, -0.095], [s * 0.46, 0.8, -0.09], [s * 0.7, 1.08, -0.08]]) }
  flaeche(m, [[0, 0.86, -0.05], [0.12, 0.8, -0.04], [0.4, 0.12, -0.02], [0, 0.2, -0.12], [-0.4, 0.12, -0.02], [-0.12, 0.8, -0.04]]); const p = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.14), d); p.position.set(0, 1.24, -0.2); g.add(p)
  return g
}
/** Haltung: liegend, Arme und Beine gespreizt */
export function wingPose(m: T.Object3D, s: { g: number; roll: number }, sek: number): void {
  const u = m.userData as Record<string, T.Object3D | undefined>, w = Math.sin(sek * 9) * 0.02
  m.rotation.order = 'YXZ'; m.rotation.x = Math.PI / 2 - s.g * 0.9 - 0.12; m.rotation.z = -s.roll * 0.9
  for (const [n, a] of [['L', 1], ['R', -1]] as const) { const arm = u[`arm${n}`], bein = u[`leg${n}`], el = u[`elbow${n}`], kn = u[`knee${n}`]; arm?.rotation.set(0.05, 0, a * (1.22 + w)); el?.rotation.set(-0.06, 0, 0); bein?.rotation.set(0.04, 0, a * (0.34 + w)); if (kn) kn.rotation.x = 0.05 }
}
/** Stoff an- oder ablegen; `auf` = ausgebreitet */
export function wingAn(THREE: THREE, m: T.Object3D, an: boolean, auf: boolean): void {
  let q = m.userData.wing as T.Group | undefined; if (!an) { if (q) { q.removeFromParent(); m.userData.wing = undefined } return }
  if (!q) { q = wingStoff(THREE); m.add(q); m.userData.wing = q } q.scale.x += ((auf ? 1 : 0.34) - q.scale.x) * 0.25
}
