import type * as T from 'three'
type THREE = typeof T

/** Kleiner grüner Alien: Kopf mit großen schwarzen Augen, Antennen, schlanker Körper */
export function makeAlienMesh(THREE: THREE): T.Group {
  const g = new THREE.Group()
  const skin = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.55 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x052e16, roughness: 0.3 })
  const add = (geo: T.BufferGeometry, m: T.Material, x: number, y: number, z: number): T.Mesh => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o }
  add(new THREE.CapsuleGeometry(0.28, 0.7, 4, 8), skin, 0, 0.95, 0)
  const head = add(new THREE.SphereGeometry(0.42, 14, 12), skin, 0, 1.77, 0); head.scale.set(1, 1.25, 1)
  for (const s of [-1, 1]) {
    const eye = add(new THREE.SphereGeometry(0.14, 10, 8), dark, s * 0.18, 1.8, 0.33); eye.scale.set(0.8, 1.3, 0.5); eye.rotation.z = s * 0.4
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 5), skin, s * 0.2, 2.45, 0).rotation.z = -s * 0.3
    add(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xf0abfc }), s * 0.31, 2.64, 0)
    add(new THREE.CylinderGeometry(0.07, 0.06, 0.8, 6), skin, s * 0.18, 0.4, 0)
    const arm = add(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 6), skin, s * 0.42, 1.05, 0.2); arm.rotation.x = -0.9
  }
  return g
}

/** UFO: silberne Scheibe mit Glaskuppel, bunten Lichtern und Lichtstrahl nach unten */
export function makeUfoMesh(THREE: THREE): T.Group {
  const g = new THREE.Group()
  const disc = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 10), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.3 })); disc.scale.set(5, 0.9, 5); g.add(disc)
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.8, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.65 })); dome.position.y = 0.5; g.add(dome)
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, l = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xfacc15 : 0xf472b6 })); l.position.set(Math.sin(a) * 4.5, 0, Math.cos(a) * 4.5); g.add(l) }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 3.2, 1, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xa7f3d0, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }))
  beam.name = 'beam'; g.add(beam)
  return g
}
