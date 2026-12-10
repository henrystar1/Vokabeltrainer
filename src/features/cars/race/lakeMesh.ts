import type * as T from 'three'
import { isLakeFrozen, LAKE, LAKE_R, LAKE_CX, LAKE_CZ, WATER_Y, DOCKS, dockRoot, PIER_W, PLATFORM, type Dock } from './lake'

type THREE = typeof T

function waterTex(THREE: THREE): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256)
  // weiche Wellenbänder (kachelbar): Sinus-Linien in leicht hellerem/dunklerem Ton
  for (let i = 0; i < 46; i++) {
    const y0 = (i * 37) % 256, a = 2 + (i % 5), ph = i * 1.7
    g.strokeStyle = i % 2 ? 'rgba(200,225,255,0.55)' : 'rgba(150,185,225,0.45)'; g.lineWidth = 1 + (i % 3) * 0.6
    g.beginPath()
    for (let x = 0; x <= 256; x += 8) { const y = y0 + Math.sin((x / 256) * Math.PI * 2 * (1 + (i % 2)) + ph) * a; if (x === 0) g.moveTo(x, y); else g.lineTo(x, y) }
    g.stroke()
  }
  for (let i = 0; i < 70; i++) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect((i * 97) % 256, (i * 61) % 256, 2 + (i % 3), 1) }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace
  t.repeat.set((LAKE.x1 - LAKE.x0) / 22, (LAKE.z1 - LAKE.z0) / 22)
  return t
}

/** See: Wasserfläche (halbtransparent, bewegte Textur), Ufermauer, Stege, Hafengebäude. Liefert Tag/Nacht- und Zeit-Hook. */
export function buildLake(THREE: THREE, scene: T.Scene, night: boolean): { tick: (ms: number) => void; setNight: (n: number) => void } {
  const g = new THREE.Group(); scene.add(g)
  const tex = waterTex(THREE)
  const wm = new THREE.MeshStandardMaterial({ color: night ? 0x1d4f7a : 0x2f9fd8, map: tex, roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.88, emissive: 0x0a3a5e, emissiveIntensity: 0.25 })
  const water = new THREE.Mesh(new THREE.CircleGeometry(LAKE_R, 96), wm)
  water.rotation.x = -Math.PI / 2; water.position.set(LAKE_CX, WATER_Y, LAKE_CZ); water.renderOrder = 2; g.add(water)
  // Seegrund: dunkler, damit die Mitte tiefer wirkt
  const bed = new THREE.Mesh(new THREE.CircleGeometry(LAKE_R, 96), new THREE.MeshBasicMaterial({ color: 0x0b3b5c })); bed.rotation.x = -Math.PI / 2; bed.position.set(LAKE_CX, 0.02, LAKE_CZ); g.add(bed)
  // Ufermauer (Beton) rundum, mit Poller-Streifen
  const concrete = new THREE.MeshStandardMaterial({ color: night ? 0x59606b : 0x9aa3af, roughness: 0.95 })
  // Rundes Ufer: Mauerstücke im Kreis
  const SEG = 96, segLen = (2 * Math.PI * (LAKE_R + 0.5)) / SEG + 0.3
  const segG = new THREE.BoxGeometry(segLen, 0.5, 1)
  for (let i = 0; i < SEG; i++) {
    const a = (i / SEG) * Math.PI * 2, m = new THREE.Mesh(segG, concrete)
    m.position.set(LAKE_CX + Math.cos(a) * (LAKE_R + 0.5), 0.2, LAKE_CZ + Math.sin(a) * (LAKE_R + 0.5)); m.rotation.y = -a - Math.PI / 2; g.add(m)
  }
  // Gras in den Ecken: Rechteck des Seegeländes mit rundem Loch
  const grassShape = new THREE.Shape([new THREE.Vector2(LAKE.x0 - 12, -LAKE.z0 + 12), new THREE.Vector2(LAKE.x1 + 12, -LAKE.z0 + 12), new THREE.Vector2(LAKE.x1 + 12, -LAKE.z1 - 12), new THREE.Vector2(LAKE.x0 - 12, -LAKE.z1 - 12)])
  const hole = new THREE.Path(); hole.absarc(LAKE_CX, -LAKE_CZ, LAKE_R + 1, 0, Math.PI * 2, true); grassShape.holes.push(hole)
  const grass = new THREE.Mesh(new THREE.ShapeGeometry(grassShape, 48), new THREE.MeshStandardMaterial({ color: night ? 0x1f4d2a : 0x4a9d3f, roughness: 1 }))
  grass.rotation.x = -Math.PI / 2; grass.position.y = 0.03; g.add(grass) // Shape-y = -Welt-z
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
  for (const d of DOCKS) buildDock(d)
  function buildDock(d: Dock) {
    const r = dockRoot(d)
    const dk = new THREE.Group(); dk.position.set(r.x, 0, r.z); dk.rotation.y = Math.atan2(r.dx, r.dz); g.add(dk) // lokal: +z = ins Wasser, +x = rechts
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
  const ice = new THREE.Mesh(new THREE.CircleGeometry(LAKE_R, 96), iceM); ice.rotation.x = -Math.PI / 2; ice.position.set(LAKE_CX, 0.05, LAKE_CZ); ice.renderOrder = 3; ice.visible = false; g.add(ice)
  let wasIce = false
  const tick = (ms: number) => {
    const f = isLakeFrozen()
    if (f !== wasIce) { wasIce = f; ice.visible = f; water.visible = !f; bed.visible = !f }
    tex.offset.set((ms / 1000) * 0.006, (ms / 1000) * 0.004)
    for (const b of buoys) b.position.y = WATER_Y + 0.05 + Math.sin(ms / 600 + (b.userData.p as number)) * 0.12
  }
  const setNight = (n: number) => { wm.color.setHex(n > 0.5 ? 0x1d4f7a : 0x2f9fd8); wm.emissiveIntensity = 0.25 * (1 - 0.6 * n) }
  return { tick, setNight }
}
