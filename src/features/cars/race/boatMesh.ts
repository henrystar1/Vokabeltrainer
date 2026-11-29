import type * as T from 'three'

type THREE = typeof T
const mat = (THREE: THREE, color: number, o: { rough?: number; metal?: number } = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.6, metalness: o.metal ?? 0.1 })

/** Boote: Spitze zeigt nach +z (wie alle Fahrzeuge). Rumpf aus einem Keil mit Bug, Windschutz, Sitze, je Art Aufbauten. */
export function makeBoatModel(THREE: THREE, kind: string, color: string): T.Group {
  const g = new THREE.Group()
  const hull = mat(THREE, new THREE.Color(color).getHex(), { rough: 0.35, metal: 0.15 })
  const white = mat(THREE, 0xf1f5f9), dark = mat(THREE, 0x1f2937), glass = new THREE.MeshStandardMaterial({ color: 0x9ed8ff, roughness: 0.1, metalness: 0.4, transparent: true, opacity: 0.55 })
  const wood = mat(THREE, 0xb08650, { rough: 0.9 })
  const box = (w: number, h: number, d: number, m: T.Material, x: number, y: number, z: number, parent: T.Object3D = g) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); parent.add(b); return b }
  const big = kind === 'armyboat' || kind === 'rescueboat'
  const L = big ? 7.6 : 6, W = big ? 2.8 : 2.4
  // Rumpf: Prisma (Draufsicht Fünfeck mit spitzem Bug)
  const sh = new THREE.Shape()
  sh.moveTo(-W / 2, -L / 2); sh.lineTo(W / 2, -L / 2); sh.lineTo(W / 2, L / 2 - 2.2); sh.lineTo(0, L / 2); sh.lineTo(-W / 2, L / 2 - 2.2); sh.lineTo(-W / 2, -L / 2)
  const hg = new THREE.ExtrudeGeometry(sh, { depth: 0.9, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.08, bevelSegments: 2 })
  hg.rotateX(-Math.PI / 2); hg.translate(0, -0.35, 0)
  const hm = new THREE.Mesh(hg, hull); g.add(hm)
  // Deck und weißer Streifen
  const deck = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat(THREE, kind === 'boat' ? 0xe5e7eb : 0x374151, { rough: 0.9 })); deck.rotation.x = -Math.PI / 2; deck.position.y = 0.6; deck.scale.set(0.86, 0.9, 1); g.add(deck)
  box(W + 0.05, 0.12, L - 2.6, white, 0, 0.24, -0.5)
  // Außenborder hinten
  box(0.5, 0.9, 0.6, dark, 0, 0.55, -L / 2 - 0.2)
  const prop = box(0.08, 0.5, 0.08, dark, 0, -0.1, -L / 2 - 0.5)
  void prop
  // Windschutz + Sitze
  const ws = box(W - 0.5, 0.7, 0.08, glass, 0, 1.0, 0.6); ws.rotation.x = -0.35
  for (const z of [-0.3, -1.4]) { box(W - 0.7, 0.3, 0.7, kind === 'boat' ? white : dark, 0, 0.8, z); box(W - 0.7, 0.5, 0.15, kind === 'boat' ? white : dark, 0, 1.1, z - 0.35) }
  box(0.5, 0.5, 0.5, dark, 0, 0.9, 0.9) // Steuerpult
  if (kind === 'boat') {
    // Bootsverleih: Sonnendach mit Streifen
    for (const sx of [-1, 1]) for (const z of [-0.2, -1.6]) box(0.08, 1.4, 0.08, white, sx * (W / 2 - 0.3), 1.3, z)
    box(W - 0.2, 0.08, 1.9, mat(THREE, 0xfacc15), 0, 2.0, -0.9)
    box(W - 0.2, 0.09, 0.4, mat(THREE, 0xe11d48), 0, 2.0, -0.9)
  }
  if (kind === 'policeboat' || kind === 'swatboat') {
    // Kabine + Blaulichter
    box(W - 0.6, 1.1, 2.0, kind === 'policeboat' ? white : dark, 0, 1.2, -1.2)
    box(W - 0.75, 0.45, 0.06, glass, 0, 1.45, -0.18)
    const bar = box(1.3, 0.14, 0.3, dark, 0, 1.85, -1.2)
    const blue = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.28), new THREE.MeshBasicMaterial({ color: 0x2563eb })); blue.position.set(-0.4, 0.14, 0); bar.add(blue)
    const red = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.28), new THREE.MeshBasicMaterial({ color: 0xdc2626 })); red.position.set(0.4, 0.14, 0); bar.add(red)
    box(W + 0.1, 0.16, 0.5, kind === 'policeboat' ? mat(THREE, 0x1e3a8a) : mat(THREE, 0x6b7280), 0, 0.5, 2.0).scale.set(0.5, 1, 1)
  }
  if (kind === 'armyboat') {
    box(W - 0.8, 1.0, 2.2, mat(THREE, 0x39452b), 0, 1.2, -1.6)
    box(W - 0.95, 0.4, 0.06, glass, 0, 1.4, -0.48)
    const mg = box(0.12, 0.12, 1.4, dark, 0, 1.55, 1.6); mg.position.y = 1.55
    box(0.5, 0.4, 0.6, dark, 0, 1.1, 1.0)
  }
  if (kind === 'rescueboat') {
    // Seewache: rot/weiß, Kabine, Rettungsring, Kreuz, orangefarbener Blitz
    box(W - 0.8, 1.0, 2.2, white, 0, 1.2, -1.8)
    box(W - 0.95, 0.4, 0.06, glass, 0, 1.4, -0.68)
    box(0.9, 0.22, 0.05, mat(THREE, 0xdc2626), 0, 1.3, -2.93); box(0.22, 0.9, 0.05, mat(THREE, 0xdc2626), 0, 1.3, -2.93)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.1, 8, 16), mat(THREE, 0xf97316)); ring.position.set(W / 2 - 0.15, 1.2, -0.9); ring.rotation.y = Math.PI / 2; g.add(ring)
    box(1.1, 0.12, 0.25, dark, 0, 1.85, -1.8)
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.22), new THREE.MeshBasicMaterial({ color: 0xf97316 })); beacon.position.set(0, 0.14, 0); g.children[g.children.length - 1].add(beacon)
    box(W - 0.4, 0.06, 1.6, wood, 0, 0.62, 1.7) // Rettungsplattform vorn
  }
  // leichte Wasserlinie (Schaum) rund um den Rumpf
  const foam = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.1, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }))
  foam.visible = false; g.add(foam)
  g.userData.boat = true
  return g
}
