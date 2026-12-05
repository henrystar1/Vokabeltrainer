import type * as T from 'three'

/** Einfache Vergleichsfigur (1,75 m) für Bau-Editor und Auto-Editor. Füße bei y = 0, Blick nach +z. */
export const PLAYER_H = 1.75
export function buildPlayer(THREE: typeof T): T.Group {
  const g = new THREE.Group(); g.name = 'vergleichsspieler'
  const skin = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.7 }), shirt = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.7 }), pants = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.8 })
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: T.Material) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b) }
  box(0.17, 0.85, 0.2, -0.1, 0.425, 0, pants); box(0.17, 0.85, 0.2, 0.1, 0.425, 0, pants)
  box(0.46, 0.6, 0.24, 0, 1.15, 0, shirt)
  box(0.12, 0.6, 0.14, -0.3, 1.15, 0, shirt); box(0.12, 0.6, 0.14, 0.3, 1.15, 0, shirt)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), skin); head.position.set(0, 1.64, 0); g.add(head)
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.05), skin); nose.position.set(0, 1.63, 0.12); g.add(nose)
  return g
}
