import type * as T from 'three'
import { waterMaterial } from './gfx/water'
import { withSurface } from './gfx/surfaces'
import { bakeStatic } from './gfx/meshKit'
import { isLakeFrozen, LAKE, lakeR, LAKE_CX, LAKE_CZ, WATER_Y, DOCKS, dockRoot, PIER_W, PLATFORM, type Dock } from './lake'

type THREE = typeof T

/** Fläche aus Ringen parallel zur Uferlinie: off = Abstand vom Ufer (+ = im Wasser), dazu die Höhe und eine Kennzahl je Ring; innen bis zur Mitte geschlossen */
function shoreRings(THREE: THREE, rings: ReadonlyArray<readonly [off: number, y: number, v: number]>, mid: readonly [number, number], attr: string, colorOf?: (v: number, a: number) => [number, number, number]): T.BufferGeometry {
  const N = 160, pos: number[] = [], val: number[] = [], col: number[] = [], idx: number[] = []
  for (const [off, y, v] of rings) for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, r = Math.max(2, lakeR(a) - off)
    pos.push(LAKE_CX + Math.cos(a) * r, y, LAKE_CZ + Math.sin(a) * r); val.push(v); if (colorOf) col.push(...colorOf(v, a))
  }
  const c = pos.length / 3; pos.push(LAKE_CX, mid[0], LAKE_CZ); val.push(mid[1]); if (colorOf) col.push(...colorOf(mid[1], 0))
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < N; i++) { const a = k * N + i, b = k * N + ((i + 1) % N); idx.push(a, b, a + N, b, b + N, a + N) }
  for (let i = 0; i < N; i++) idx.push((rings.length - 1) * N + i, (rings.length - 1) * N + ((i + 1) % N), c)
  // Umlauf so, dass die Oberseite nach oben zeigt
  for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute(attr, new THREE.Float32BufferAttribute(val, 1)); if (colorOf) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}

/** See: Wasserfläche (halbtransparent, bewegte Textur), Ufermauer, Stege, Hafengebäude. Liefert den Zeit-Hook. */
export function buildLake(THREE: THREE, scene: T.Scene, night: boolean): { tick: (ms: number) => void } {
  const g = new THREE.Group(); scene.add(g)
  const wat = waterMaterial(THREE, { deep: 0x0a2b33, shallow: 0x4f8f86, wave: 0.16 })
  const water = new THREE.Mesh(shoreRings(THREE, [[-0.5, WATER_Y, 1], [2, WATER_Y, 0.9], [6, WATER_Y, 0.6], [14, WATER_Y, 0.3], [30, WATER_Y, 0.06], [60, WATER_Y, 0]], [WATER_Y, 0], 'shore'), wat.mat)
  water.renderOrder = 2; g.add(water)
  // Ufer und Seegrund: Sand, der sanft ins Wasser abfällt
  const bed = new THREE.Mesh(shoreRings(THREE, [[-7, 0.035, 0], [-3, 0.04, 0.4], [0, 0.0, 1], [1.6, -0.3, 1], [7, -1.5, 0.7], [20, -3, 0.2]], [-4, 0], 'depthK', (v) => [0.1 + 0.42 * v, 0.14 + 0.32 * v, 0.05 + 0.2 * v]), withSurface(THREE, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'plaster', { bump: 0.04, macro: 0.5, snow: true }))
  bed.receiveShadow = true; g.add(bed)
  // Wiese um den See: Rechteck des Seegeländes mit Loch in Uferform
  // (Der Kanal zum Meer schneidet Wiese und Ufer später auf: marineMesh.ts)
  const grassShape = new THREE.Shape([new THREE.Vector2(LAKE.x0 - 12, -LAKE.z0 + 12), new THREE.Vector2(LAKE.x1 + 12, -LAKE.z0 + 12), new THREE.Vector2(LAKE.x1 + 12, -LAKE.z1 - 12), new THREE.Vector2(LAKE.x0 - 12, -LAKE.z1 - 12)])
  grassShape.holes.push(new THREE.Path(Array.from({ length: 160 }, (_, i) => { const a = -(i / 160) * Math.PI * 2, r = lakeR(a) + 6.6; return new THREE.Vector2(LAKE_CX + Math.cos(a) * r, -(LAKE_CZ + Math.sin(a) * r)) })))
  const grass = new THREE.Mesh(new THREE.ShapeGeometry(grassShape), withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x4a5f2c, roughness: 1 }), 'grass', { bump: 0.05, macro: 0.6, tint: 0.75, snow: true }))
  grass.rotation.x = -Math.PI / 2; grass.position.y = 0.03; grass.receiveShadow = true; g.add(grass) // Shape-y = -Welt-z
  // Schilf und Steine am Ufer (nicht an den Stegen)
  {
    const reedG = new THREE.ConeGeometry(0.035, 1, 4).translate(0, 0.5, 0), stoneG = new THREE.IcosahedronGeometry(1, 1)
    const spots: Array<[number, number, number]> = []; const h = (k: number) => { const v = Math.sin(k * 91.7) * 43758.5; return v - Math.floor(v) }
    for (let i = 0; i < 1500; i++) { const a = Math.floor(h(i) * 34) / 34 * Math.PI * 2 + (h(i + 0.3) - 0.5) * 0.09, r = lakeR(a) - h(i + 0.6) * 2.6, x = LAKE_CX + Math.cos(a) * r, z = LAKE_CZ + Math.sin(a) * r; if (!DOCKS.some((d) => { const q = dockRoot(d); return Math.hypot(q.x - x, q.z - z) < 19 })) spots.push([x, z, h(i + 0.9)]) }
    const reed = new THREE.InstancedMesh(reedG, new THREE.MeshStandardMaterial({ color: 0x5f6b32, roughness: 0.9 }), spots.length), stones = new THREE.InstancedMesh(stoneG, withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x77736c, roughness: 0.95 }), 'rock', { scale: 3, bump: 0.05 }), 120), o = new THREE.Object3D()
    spots.forEach(([x, z, k], i) => { o.position.set(x, -0.4, z); o.rotation.set((k - 0.5) * 0.35, k * 6, (h(i) - 0.5) * 0.35); o.scale.set(1, 1.3 + k * 1.3, 1); o.updateMatrix(); reed.setMatrixAt(i, o.matrix) })
    for (let i = 0; i < 120; i++) { const a = h(i + 40) * 6.283, r = lakeR(a) + (h(i + 41) - 0.4) * 5, s2 = 0.2 + h(i + 42) * 0.6; o.position.set(LAKE_CX + Math.cos(a) * r, -0.05, LAKE_CZ + Math.sin(a) * r); o.rotation.set(h(i) * 3, h(i + 1) * 6, 0); o.scale.set(s2 * 1.3, s2 * 0.7, s2); o.updateMatrix(); stones.setMatrixAt(i, o.matrix) }
    reed.computeBoundingSphere(); stones.computeBoundingSphere(); g.add(reed, stones)
  }
  // Geländer-Pfosten + Schwimmer-Bojen an der Seegrenze (Schwimmbereich) – kleine Bojen in der Nähe der Seewache
  const buoyG = new THREE.SphereGeometry(0.45, 8, 6), buoyM = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 }), buoyW = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 })
  const rescue = dockRoot(DOCKS.find((d) => d.id === 'rescue')!)
  const buoys: T.Mesh[] = []
  for (let i = -6; i <= 6; i++) { const b = new THREE.Mesh(buoyG, i % 2 ? buoyM : buoyW); b.position.set(rescue.x + i * 5, WATER_Y, rescue.z - 38); b.userData.p = i; g.add(b); buoys.push(b) }
  // Stege und Häfen
  const plank = new THREE.MeshStandardMaterial({ color: night ? 0x5a4630 : 0xa07c4e, roughness: 0.95 })
  const postM = new THREE.MeshStandardMaterial({ color: night ? 0x2d2216 : 0x4a3520, roughness: 1 })
  const box = (par: T.Object3D, w: number, h: number, d: number, m: T.Material, x: number, y: number, z: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); par.add(b); return b }
  const label = (txt: string, color: string): T.Sprite => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64
    const x = c.getContext('2d')!; x.fillStyle = color; x.fillRect(0, 0, 256, 64); x.strokeStyle = '#fff'; x.lineWidth = 4; x.strokeRect(2, 2, 252, 60)
    x.fillStyle = '#fff'; x.font = 'bold 30px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 128, 34)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true })); s.scale.set(8, 2, 1); return s
  }
  const docks: T.Object3D[] = []
  for (const d of DOCKS) buildDock(d)
  function buildDock(d: Dock) {
    const r = dockRoot(d)
    const dk = new THREE.Group(); dk.position.set(r.x, 0, r.z); dk.rotation.y = Math.atan2(r.dx, r.dz); g.add(dk); docks.push(dk) // lokal: +z = ins Wasser, +x = rechts
    // Plattform am Ufer
    box(dk, PLATFORM, 0.3, PLATFORM + 1, plank, 0, 0.0, PLATFORM / 2 - 0.5).position.y = 0.0
    // Steg
    box(dk, PIER_W, 0.3, d.len, plank, 0, 0.0, d.len / 2)
    for (let z = 2; z < d.len; z += 4) for (const sx of [-1, 1]) { box(dk, 0.35, 1.4, 0.35, postM, sx * (PIER_W / 2 + 0.1), 0.35, z); box(dk, 0.2, 0.2, 0.2, new THREE.MeshBasicMaterial({ color: night ? 0xfef3c7 : 0xe5e7eb }), sx * (PIER_W / 2 + 0.1), 1.15, z) }
    // Bohlen-Linien
    for (let z = 0.5; z < d.len; z += 1.2) box(dk, PIER_W, 0.02, 0.06, postM, 0, 0.17, z)
    // Hafengebäude auf der Plattform (seitlich), Wand + Dach + Tür + Schild
    const hut = (sx: number, w: number, dd: number, h: number, roof: number) => {
      const wallM = new THREE.MeshStandardMaterial({ color: d.id === 'rescue' ? 0xf8fafc : d.color, roughness: 0.8 })
      box(dk, w, h, dd, wallM, sx, 0.15 + h / 2, 3.6)
      box(dk, w + 0.6, 0.3, dd + 0.6, new THREE.MeshStandardMaterial({ color: roof, roughness: 0.8 }), sx, 0.15 + h + 0.15, 3.6)
      box(dk, 1.2, 2.0, 0.08, new THREE.MeshStandardMaterial({ color: 0x374151 }), sx, 1.15, 3.6 + dd / 2 + 0.03) // Tür zur Seeseite? zur Plattform
      for (const s2 of [-1, 1]) box(dk, 0.08, 1.0, 1.4, new THREE.MeshStandardMaterial({ color: 0x9ed8ff, emissive: night ? 0xfde68a : 0x000000, emissiveIntensity: 0.5 }), sx + s2 * (w / 2 + 0.03), 1.8, 3.6)
      return wallM
    }
    if (d.id === 'rescue') {
      hut(-4.2, 5, 5, 3.4, 0xdc2626)
      // Rettungsturm: Stelzen + Kabine + Rotkreuz
      for (const [x, z] of [[4.4, 2], [6, 2], [4.4, 3.6], [6, 3.6]] as const) box(dk, 0.25, 3.6, 0.25, postM, x, 1.9, z)
      box(dk, 2.4, 1.6, 2.4, new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 }), 5.2, 4.5, 2.8)
      box(dk, 3.0, 0.25, 3.0, new THREE.MeshStandardMaterial({ color: 0xdc2626 }), 5.2, 5.45, 2.8)
      box(dk, 0.9, 0.25, 0.06, new THREE.MeshStandardMaterial({ color: 0xdc2626 }), 5.2, 4.6, 4.03); box(dk, 0.25, 0.9, 0.06, new THREE.MeshStandardMaterial({ color: 0xdc2626 }), 5.2, 4.6, 4.03)
      box(dk, 0.6, 0.6, 0.6, new THREE.MeshBasicMaterial({ color: 0xf97316 }), 5.2, 5.9, 2.8)
    } else if (d.id === 'marina') {
      hut(-4.2, 4.6, 4.4, 3.0, 0xe11d48)
      // Ruderboot-Stapel (Dekor)
      box(dk, 1.0, 0.5, 3.2, new THREE.MeshStandardMaterial({ color: 0xfacc15 }), 5.0, 0.4, 3.0)
    } else {
      hut(-4.2, 5.4, 5, 3.6, d.id === 'army' ? 0x39452b : 0x111827)
      // Antenne/Flagge
      box(dk, 0.12, 6, 0.12, postM, 4.5, 3.2, 2.4)
      box(dk, 1.6, 0.9, 0.05, new THREE.MeshStandardMaterial({ color: d.id === 'army' ? 0x4d5d3a : d.id === 'swat' ? 0x111827 : 0x1e3a8a }), 5.3, 5.7, 2.4)
    }
    const lb = label(d.name, '#' + d.color.toString(16).padStart(6, '0')); lb.position.set(0, 7.2, 2.5); dk.add(lb)
  }
  // Eisdecke (nur sichtbar, wenn der See zugefroren ist): milchig-blau, glatt, knapp über dem Seegrund (Figuren stehen darauf)
  const iceM = new THREE.MeshStandardMaterial({ color: 0xcfeaf7, roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.93 })
  const ice = new THREE.Mesh(shoreRings(THREE, [[-1, 0.05, 0]], [0.05, 0], 'shore'), iceM); ice.renderOrder = 3; ice.visible = false; g.add(ice)
  let wasIce = false
  const tick = (ms: number) => {
    const f = isLakeFrozen()
    if (f !== wasIce) { wasIce = f; ice.visible = f; water.visible = !f }
    wat.tick(ms / 1000)
    for (const b of buoys) b.position.y = WATER_Y + 0.05 + Math.sin(ms / 600 + (b.userData.p as number)) * 0.12
  }
  bakeStatic(THREE, docks, g)
  return { tick }
}
