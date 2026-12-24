import type * as T from 'three'
import type { Vent } from './poi'
import { Batch, setShadow } from './gfx/meshKit'
type THREE = typeof T

/** Heimlicher Weg in den Tresor: Loch in der Tunnelwand, Lüftungsschacht unter der Bank hindurch und durch das Gitter in den Tresorraum. */
export const VENT = { y0: -4.7, y1: 1.45, size: 1.3, speed: 7 }
/** Wegpunkte (Augenhöhe im Schacht) vom Tunnel in den Tresorraum */
export const ventPath = (v: Vent): Array<[number, number, number]> => [[v.stand.x, VENT.y0, v.stand.z], [v.duct.x, VENT.y0, v.wall], [v.duct.x, VENT.y0, v.duct.z], [v.duct.x, VENT.y1, v.duct.z], [v.out.x, VENT.y1, v.out.z]]
export const ventLen = (v: Vent): number => { const p = ventPath(v); let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]); return l }
/** Ort nach s Metern im Schacht */
export function ventAt(v: Vent, s: number): [number, number, number] {
  const p = ventPath(v)
  for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (s <= l) { const k = Math.max(0, s) / l; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k] } s -= l }
  return p[p.length - 1]
}

export interface VentFx { group: T.Group; /** Bohrgestell am Tunnel zeigen */ rig: (on: boolean, now: number) => void; /** Loch offen, Gitter weg */ open: (on: boolean) => void }
export function buildVent(THREE: THREE, v: Vent): VentFx {
  const group = new THREE.Group(), S = VENT.size, metal = new THREE.MeshStandardMaterial({ color: 0x9aa3aa, roughness: 0.42, metalness: 0.75, emissive: 0x39414a, emissiveIntensity: 0.55 }), rib = new THREE.MeshStandardMaterial({ color: 0x6d757c, roughness: 0.5, metalness: 0.7, emissive: 0x262c32, emissiveIntensity: 0.6 }), dark = new THREE.MeshBasicMaterial({ color: 0x050608 }), rock = new THREE.MeshStandardMaterial({ color: 0x5d6068, roughness: 1 }), warn = new THREE.MeshStandardMaterial({ color: 0xe2a01c, roughness: 0.5 })
  const x = v.duct.x, zA = v.wall, zB = v.duct.z, y0 = VENT.y0, b = new Batch(THREE), h = S / 2, sg = Math.sign(zB - zA), L = Math.abs(zB - zA) + h
  const zm = (zA + zB) / 2 + (sg * h) / 2
  // waagerechter Schacht: vier Bleche mit Rippen, eine Lampe je 6 m
  b.box(metal, S, 0.04, L, x, y0 - h, zm); b.box(metal, S, 0.04, L - S, x, y0 + h, zm - (sg * S) / 2); for (const s of [-1, 1]) b.box(metal, 0.04, S, L, x + s * h, y0, zm); b.box(metal, S, S, 0.04, x, y0, zB + sg * h)
  for (let d = 0.8; d < L - S; d += 1.5) for (const s of [-1, 1]) { b.box(rib, 0.05, S, 0.06, x + s * (h - 0.03), y0, zA + sg * d); b.box(rib, S, 0.05, 0.06, x, y0 + s * (h - 0.03), zA + sg * d) }
  const lamp = new THREE.MeshBasicMaterial({ color: 0xffe2a8 }); for (let d = 3; d < L - 1; d += 6) b.box(lamp, 0.3, 0.03, 0.12, x, y0 + h - 0.06, zA + sg * d)
  // senkrechter Schacht mit Sprossen; oben steht er als Blechkasten in der Ecke des Tresorraums
  const top = 2.5, H = top - (y0 + h), out = Math.sign(v.out.x - x) || 1
  for (const s of [-1, 1]) b.box(metal, S, H, 0.04, x, y0 + h + H / 2, zB + s * h); b.box(metal, 0.04, H, S, x - out * h, y0 + h + H / 2, zB); b.box(metal, 0.04, 0.55 - (y0 + h), S, x + out * h, (0.55 + y0 + h) / 2, zB); b.box(metal, 0.04, top - 1.95, S, x + out * h, (top + 1.95) / 2, zB); b.box(metal, S, 0.05, S, x, top, zB)
  for (let y = y0 + 0.9; y < 0.6; y += 0.42) b.cyl(rib, 0.02, 0.02, 0.7, x - out * (h - 0.12), y, zB, 8, Math.PI / 2)
  b.build(group)
  // Lüftungsgitter vor der Öffnung im Tresorraum
  const grate = new THREE.Group(), gb = new Batch(THREE); for (let i = 0; i < 9; i++) gb.box(rib, 0.03, 0.05, S - 0.1, 0, -0.6 + i * 0.15, 0); for (const s of [-1, 1]) { gb.box(metal, 0.05, 1.4, 0.07, 0, 0, s * (h - 0.05)); gb.box(metal, 0.05, 0.07, S, 0, s * 0.68, 0) } gb.build(grate); grate.position.set(x + out * (h + 0.03), 1.25, zB); group.add(grate)
  // Tunnelseite: Markierung, Loch mit Bruchkante, Bohrgestell
  const mark = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.72, 28), new THREE.MeshBasicMaterial({ color: 0xffc83a, side: THREE.DoubleSide })); mark.position.set(x, y0, zA - sg * 0.05); mark.rotation.y = sg > 0 ? Math.PI : 0; group.add(mark)
  const hole = new THREE.Group(), hb = new Batch(THREE); hb.geo(new THREE.CircleGeometry(0.66, 20), dark, x, y0, zA - sg * 0.03, sg > 0 ? Math.PI : 0); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, q = 0.16 + ((i * 7) % 5) * 0.035; hb.box(rock, q, q * 1.2, 0.16, x + Math.cos(a) * 0.7, y0 + Math.sin(a) * 0.7, zA - sg * 0.06, a, i) } for (let i = 0; i < 9; i++) { const q = 0.12 + ((i * 5) % 4) * 0.05; hb.box(rock, q, q, q, x - 1 + ((i * 13) % 20) / 10, -6 + q / 2, zA - sg * (0.4 + ((i * 7) % 9) / 10), i, i) } hb.build(hole); group.add(hole)
  const rig = new THREE.Group(), rb = new Batch(THREE); for (const [dx, dz] of [[-0.45, 0.5], [0.45, 0.5], [0, -0.3]]) rb.box(rib, 0.06, 1.3, 0.06, dx * 0.7, 0.62, dz * 0.7, 0, dz * 0.4, dx * 0.4); rb.box(warn, 0.36, 0.38, 0.75, 0, 1.3, 0); rb.box(dark, 0.38, 0.08, 0.3, 0, 1.4, 0.1); rb.build(rig)
  const bit = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.7, 10), metal); bit.rotation.x = sg > 0 ? Math.PI / 2 : -Math.PI / 2; bit.position.set(0, 1.3, sg * 0.65); rig.add(bit); rig.position.set(x + 0.2, -6, zA - sg * 1.05); rig.visible = false; group.add(rig)
  hole.visible = false; setShadow(group, false, true)
  return { group, rig: (on, now) => { rig.visible = on; if (on) { bit.rotation.y = now * 0.04; rig.rotation.z = Math.sin(now * 0.09) * 0.008 } }, open: (on) => { hole.visible = on; mark.visible = !on; grate.visible = !on } }
}
