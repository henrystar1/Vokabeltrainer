import type * as T from 'three'
import { AIRPORT } from './airport'
import { makeAircraft } from './aircraftMesh'
type THREE = typeof T

/** Flughafen: Asphaltbahn mit Mittelstreifen und Randfeuern, Vorfeld, zwei Hangars, Tower, Terminal, Windsack und vier geparkte Kampfjets. */
export function buildAirport(THREE: THREE, scene: T.Scene): { dispose: () => void } {
  const root = new THREE.Group(); scene.add(root)
  const mat = (c: number, o: Partial<T.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o })
  const flat = (c: number, x0: number, x1: number, z0: number, z1: number, y: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat(c)); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; root.add(m); return m
  }
  const box = (c: number | T.Material, w: number, h: number, d: number, x: number, y: number, z: number, o: T.Object3D = root) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'number' ? mat(c) : c); m.position.set(x, y, z); m.castShadow = true; o.add(m); return m }
  const a = AIRPORT.area, r = AIRPORT.runway
  flat(0x5f9c47, a.x0, a.x1, a.z0, a.z1, 0.04)
  flat(0x3b3f46, r.x0, r.x1, r.z - r.w / 2, r.z + r.w / 2, 0.08)
  for (let x = r.x0 + 10; x < r.x1 - 20; x += 30) flat(0xf8fafc, x, x + 16, r.z - 0.6, r.z + 0.6, 0.1)
  for (let i = 0; i < 6; i++) flat(0xf8fafc, r.x0 + 4, r.x0 + 22, r.z - r.w / 2 + 3 + i * 6, r.z - r.w / 2 + 4.6 + i * 6, 0.1) // Schwellenbalken
  for (const sz of [-1, 1]) flat(0xf8fafc, r.x0, r.x1, r.z + sz * (r.w / 2 - 0.8) - 0.25, r.z + sz * (r.w / 2 - 0.8) + 0.25, 0.1)
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfde047 })
  for (let x = r.x0; x <= r.x1; x += 20) for (const sz of [-1, 1]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 4), lamp); m.position.set(x, 0.4, r.z + sz * (r.w / 2 + 1)); root.add(m) }
  const ap = AIRPORT.apron
  flat(0x4b5058, ap.x0, ap.x1, ap.z0, ap.z1, 0.09); flat(0x4b5058, 470, 500, r.z + r.w / 2, ap.z0, 0.09)
  // Hangars: Halbtonne mit großem Tor
  for (const h of AIRPORT.hangars) {
    const w = h.x1 - h.x0, d = h.z1 - h.z0, cx = (h.x0 + h.x1) / 2, cz = (h.z0 + h.z1) / 2
    const ag = new THREE.CylinderGeometry(w / 2, w / 2, d, 24, 1, false, -Math.PI / 2, Math.PI); ag.rotateX(-Math.PI / 2)
    const arch = new THREE.Mesh(ag, mat(0x94a3b8, { metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide })); arch.scale.set(1, 0.32, 1); arch.position.set(cx, 3, cz); root.add(arch)
    box(0x94a3b8, w, 3, d, cx, 1.5, cz)
    box(0x1e293b, w * 0.7, 7.5, 0.4, cx, 3.8, h.z0 - 0.15)
    box(0xdc2626, w * 0.7, 0.8, 0.5, cx, 7.9, h.z0 - 0.2)
  }
  // Tower
  const t = AIRPORT.tower, tx = (t.x0 + t.x1) / 2, tz = (t.z0 + t.z1) / 2
  box(0xe5e7eb, 6, 24, 6, tx, 12, tz); box(0x38bdf8, 11, 4, 11, tx, 26, tz); box(0x475569, 12.5, 0.8, 12.5, tx, 28.4, tz); box(0xdc2626, 1.2, 6, 1.2, tx, 31.4, tz)
  for (let i = 0; i < 4; i++) box(0xf8fafc, 6.2, 1, 6.2, tx, 4 + i * 6, tz)
  // Terminal
  const tm = AIRPORT.terminal, mx = (tm.x0 + tm.x1) / 2, mz = (tm.z0 + tm.z1) / 2
  box(0xf1f5f9, tm.x1 - tm.x0, 9, tm.z1 - tm.z0, mx, 4.5, mz)
  box(mat(0x7dd3fc, { transparent: true, opacity: 0.6, roughness: 0.1 }), tm.x1 - tm.x0 - 4, 5, 0.3, mx, 4.2, tm.z0 - 0.2)
  box(0x1d4ed8, tm.x1 - tm.x0 + 2, 1.2, tm.z1 - tm.z0 + 3, mx, 9.4, mz)
  // Windsack
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 10, 6), mat(0xe5e7eb)); pole.position.set(560, 5, 1900); root.add(pole)
  const sock = new THREE.Mesh(new THREE.ConeGeometry(0.8, 4, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide })); sock.rotation.z = -Math.PI / 2; sock.position.set(562.4, 9.5, 1900); root.add(sock)
  // geparkte Kampfjets (Nase zur Bahn)
  for (const s of AIRPORT.jetSlots) { const j = makeAircraft(THREE, 'jet'); j.position.set(s.x, 1.2, s.z); j.rotation.y = Math.PI; root.add(j) }
  return { dispose: () => { scene.remove(root) } }
}
