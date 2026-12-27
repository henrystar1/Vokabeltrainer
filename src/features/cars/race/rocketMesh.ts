import type * as T from 'three'
type THREE = typeof import('three')

/** Form einer Lenkrakete (Spitze zeigt nach +y): Rumpf, orange Spitze, vier Flossen, dunkle Düse; Farben stecken in den Ecken, damit alle Raketen ein Material teilen */
export function rocketGeo(THREE: THREE): T.BufferGeometry {
  const parts: Array<[T.BufferGeometry, number]> = [[new THREE.CylinderGeometry(0.1, 0.1, 1.5, 10), 0xd7dde3], [new THREE.ConeGeometry(0.1, 0.36, 10).translate(0, 0.93, 0), 0xf97316], [new THREE.CylinderGeometry(0.075, 0.1, 0.14, 10).translate(0, -0.82, 0), 0x1c1f24], [new THREE.CylinderGeometry(0.103, 0.103, 0.09, 10).translate(0, 0.45, 0), 0x1f2937]]
  for (let i = 0; i < 4; i++) { parts.push([new THREE.BoxGeometry(0.34, 0.3, 0.018).translate(0.2, -0.6, 0).rotateY((i * Math.PI) / 2), 0x4b5563]); parts.push([new THREE.BoxGeometry(0.16, 0.14, 0.014).translate(0.14, 0.3, 0).rotateY((i * Math.PI) / 2), 0x4b5563]) }
  const pos: number[] = [], nor: number[] = [], col: number[] = [], c = new THREE.Color()
  for (const [g0, k] of parts) { const g = g0.toNonIndexed(), p = g.getAttribute('position'), n = g.getAttribute('normal'); c.setHex(k); for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b) } g.dispose(); g0.dispose() }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return out
}
/** Schleudersitz mit Rückenlehne, Kopfstütze und gelb-schwarzen Griffen */
export function makeSeat(THREE: THREE): T.Group {
  const g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: 0x23282f, roughness: 0.7 }), acc = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 }), steel = new THREE.MeshStandardMaterial({ color: 0x8f9499, roughness: 0.35, metalness: 0.8 })
  const box = (m: T.Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.rotation.x = rx; q.castShadow = true; g.add(q) }
  box(dark, 0.56, 0.14, 0.56, 0, 0.72, 0.08); box(dark, 0.56, 0.95, 0.14, 0, 1.2, -0.26, -0.1); box(dark, 0.36, 0.26, 0.14, 0, 1.76, -0.32); for (const s of [-1, 1]) { box(steel, 0.05, 1.35, 0.07, s * 0.3, 1.15, -0.36, -0.1); box(acc, 0.05, 0.05, 0.24, s * 0.25, 0.86, 0.22) } box(steel, 0.3, 0.34, 0.24, 0, 0.5, -0.12)
  return g
}
