import type * as T from 'three'
import { KERN_H, baueRakete } from './auroraMesh'
import { baueErde, bauePlanet } from './erdeMesh'
import { baueIss, stationsStoffe } from './issMesh'
import { Batch, setShadow } from './gfx/meshKit'
import { HIMMEL, baueAussen, type Aussen } from './basenMesh'
import { istBasis, type BasisId } from './basen'
import { baueStartplatz, type Startplatz } from './startplatz'
import { targetById, PLANETS, RESEARCH, ROCKET, ROVER_HOME, SUIT_LOCKER, TARGETS, atmosphere, researchPos, type RocketPose, ISS_POS } from './space'
type THREE = typeof T

function tex(THREE: THREE, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const g = c.getContext('2d')!; draw(g)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}
const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 } })()

function labelTex(THREE: THREE, text: string): T.CanvasTexture {
  return tex(THREE, 512, 96, (g) => {
    g.fillStyle = '#0b1b3a'; g.fillRect(0, 0, 512, 96); g.fillStyle = '#38bdf8'; g.fillRect(0, 0, 512, 6); g.fillRect(0, 90, 512, 6)
    g.fillStyle = '#fff'; g.font = 'bold 48px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 50)
  })
}

/** Mondauto: offener Rahmen, zwei Sitze, Lenksäule, Drahtgeflecht-Räder mit Schutzblech, Antenne, Kamera, Probenkisten */
function makeRover(THREE: THREE): T.Group {
  const g = new THREE.Group(), b = new Batch(THREE), std = (color: number, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness, fog: false })
  const alu = std(0xc9cdd1, 0.35, 0.85), white = std(0xe8e9e6, 0.6), gold = std(0xc99a2e, 0.28, 0.9), dark = std(0x1d2024, 0.7), cloth = std(0x9a8f78, 0.95), orange = std(0xd96a1b, 0.6), glass = std(0x0c1522, 0.08, 0.6)
  // Rahmen und Bodenplatte
  for (const sx of [-0.78, 0.78]) b.geo(new THREE.CapsuleGeometry(0.055, 3.5, 4, 12), alu, sx, 0.72, 0, 0, Math.PI / 2)
  for (const z of [-1.7, -0.6, 0.55, 1.7]) b.geo(new THREE.CapsuleGeometry(0.045, 1.5, 4, 10), alu, 0, 0.72, z, 0, 0, Math.PI / 2)
  b.box(gold, 1.62, 0.05, 3.3, 0, 0.67, 0); b.box(dark, 1.5, 0.03, 1.5, 0, 0.77, 0.35)
  // Sitze mit Lehne und Kopfstütze
  for (const sx of [-0.4, 0.4]) { b.box(cloth, 0.56, 0.1, 0.55, sx, 1.08, -0.15); b.box(cloth, 0.56, 0.66, 0.08, sx, 1.44, -0.47, 0, -0.16); b.box(dark, 0.3, 0.16, 0.08, sx, 1.86, -0.56); for (const q of [-0.26, 0.26]) b.cyl(alu, 0.018, 0.018, 0.34, sx + q, 0.9, -0.36, 8) }
  // Armaturen, Lenkbügel, Überrollbügel
  b.box(dark, 0.66, 0.34, 0.16, 0, 1.26, 0.72, 0, -0.35); b.box(glass, 0.5, 0.2, 0.02, 0, 1.3, 0.635, 0, -0.35); b.cyl(alu, 0.03, 0.03, 0.6, 0, 1.0, 0.8, 10, 0.25)
  b.geo(new THREE.TorusGeometry(0.17, 0.02, 8, 24), dark, 0.4, 1.3, 0.42, 0, -0.6)
  b.geo(new THREE.TorusGeometry(0.8, 0.045, 10, 30, Math.PI), alu, 0, 1.45, -0.78); for (const sx of [-0.8, 0.8]) b.cyl(alu, 0.045, 0.045, 0.75, sx, 1.08, -0.78, 10)
  // Heck: Batterie, Kisten, Schirmantenne; Bug: Scheinwerfer, Kamera
  b.box(white, 1.3, 0.42, 0.62, 0, 1.0, -1.35); b.box(gold, 0.56, 0.3, 0.5, -0.34, 1.36, -1.38); b.box(orange, 0.5, 0.26, 0.46, 0.36, 1.34, -1.38)
  b.cyl(alu, 0.025, 0.025, 1.5, -0.62, 1.95, -1.2, 10); b.geo(new THREE.SphereGeometry(0.52, 28, 10, 0, Math.PI * 2, 0, Math.PI / 3.2), gold, -0.62, 3.1, -1.2, 0, Math.PI - 0.5)
  b.box(white, 1.24, 0.24, 0.5, 0, 0.92, 1.55, 0, 0.12); b.cyl(alu, 0.02, 0.02, 0.5, 0.5, 1.25, 1.5, 8); b.box(dark, 0.22, 0.16, 0.26, 0.5, 1.55, 1.52); b.cyl(glass, 0.06, 0.06, 0.05, 0.5, 1.55, 1.67, 16, Math.PI / 2)
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false }); for (const sx of [-0.45, 0.2]) { b.cyl(dark, 0.12, 0.1, 0.1, sx, 0.98, 1.84, 18, Math.PI / 2); b.cyl(lamp, 0.09, 0.09, 0.02, sx, 0.98, 1.9, 18, Math.PI / 2) }
  // Radaufhängung und Schutzbleche
  for (const sx of [-1, 1]) for (const z of [-1.4, 1.4]) { b.geo(new THREE.CapsuleGeometry(0.04, 0.5, 4, 8), alu, sx * 1.0, 0.66, z, 0, 0, Math.PI / 2 + sx * 0.18); b.geo(new THREE.CylinderGeometry(0.72, 0.72, 0.42, 24, 1, true, -Math.PI / 2.6, Math.PI / 1.3), orange, sx * 1.3, 0.62, z, 0, 0, Math.PI / 2) }
  b.build(g); orange.side = THREE.DoubleSide
  // Räder: Drahtgeflecht mit Stollen und Nabe, einzeln drehbar
  const wheels: T.Object3D[] = []
  for (const sx of [-1.3, 1.3]) for (const z of [-1.4, 1.4]) {
    const w = new THREE.Group(), wb = new Batch(THREE); w.position.set(sx, 0.62, z)
    wb.geo(new THREE.CylinderGeometry(0.56, 0.56, 0.36, 40, 1, true), std(0x5c6066, 0.55, 0.6), 0, 0, 0, 0, 0, Math.PI / 2); wb.geo(new THREE.TorusGeometry(0.55, 0.05, 10, 40), dark, 0.17, 0, 0, Math.PI / 2); wb.geo(new THREE.TorusGeometry(0.55, 0.05, 10, 40), dark, -0.17, 0, 0, Math.PI / 2)
    for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; wb.box(alu, 0.38, 0.03, 0.07, 0, Math.cos(a) * 0.585, Math.sin(a) * 0.585, 0, a, 0) }
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; wb.box(gold, 0.05, 0.46, 0.05, 0, Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0, a, 0) }
    wb.cyl(gold, 0.13, 0.13, 0.4, 0, 0, 0, 20, 0, Math.PI / 2); wb.build(w); g.add(w); wheels.push(w)
  }
  g.userData.wheels = wheels; setShadow(g)
  return g
}

export interface SpaceFx {
  rocket: T.Group
  /** Rakete auf eine Pose setzen (Flug) */
  setPose: (p: RocketPose, /** Start von der Erde: erst mit großer Startstufe */ vonErde: boolean, /** Sekunden seit dem Abtrennen */ t: number, dt: number) => void
  /** Rakete parken (Position der Plattform, senkrecht) */
  park: (x: number, y: number, z: number, loc: string) => void
  /** pro Bild: Himmel/Sterne/Erde je nach Kamerahöhe */
  tick: (cam: T.Vector3, t: number) => void
  /** true, solange der Himmel im Weltall schwarz gefärbt ist */
  dark: () => boolean
  /** Startplatz auf der Erde: Aufzug, Korb, Arm, Uhr */ anlage: Startplatz
  /** Mondauto (Mesh, Weltposition frei setzbar) */
  rovers: Record<string, T.Group>
  /** Forschungsprobe i auf Ziel tid als erforscht markieren (grün) bzw. zurücksetzen */
  setFound: (tid: string, i: number, found: boolean) => void
  /** Planetenplatte nur zeigen, wenn die Rakete dort gelandet ist (loc = Ziel-ID oder 'erde') */
  showPlate: (loc: string) => void
  /** Bauten des Planeten, auf dem man gerade steht */ aussen: () => Aussen | null
  dispose: () => void
}

export function buildSpace(THREE: THREE, scene: T.Scene, domeOf?: () => T.Object3D | null): SpaceFx {
  const root = new THREE.Group(); scene.add(root)
  const mat = (c: number, o: Partial<T.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.3, ...o })
  const box = (g: T.Object3D, c: T.Material | number, w: number, h: number, d: number, x: number, y: number, z: number): T.Mesh => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'number' ? mat(c) : c); m.position.set(x, y, z); g.add(m); return m }

  // ── Startrampe ──
  const anlage = baueStartplatz(THREE); root.add(anlage.g)

  // ── Rakete (Ursprung = Fuß, Nase bei +y; neigt sich bei Flug zur Richtung +z) ──
  // Spind mit Astronautenanzug
  box(root, 0x1e3a8a, 2.4, 3, 1.2, SUIT_LOCKER.x, 1.5, SUIT_LOCKER.z)
  box(root, 0xf8fafc, 1.2, 1.8, 0.1, SUIT_LOCKER.x, 1.8, SUIT_LOCKER.z - 0.65)
  const lockSign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.2), new THREE.MeshBasicMaterial({ map: labelTex(THREE, 'ASTRONAUTENANZUG'), side: THREE.DoubleSide })); lockSign.position.set(SUIT_LOCKER.x, 4.2, SUIT_LOCKER.z); root.add(lockSign)
  const rocket = new THREE.Group(), bau = baueRakete(THREE); rocket.rotation.order = 'YXZ'; rocket.add(bau.kern, bau.schiff); root.add(rocket)
  // Die Startstufe fällt nach dem Aufstieg ab; danach fliegt nur noch das Schiff
  const rest = new THREE.Group(); root.add(rest); let ab = -1, sek = 0
  const ganz = () => { ab = -1; rest.remove(bau.kern); rocket.add(bau.kern); bau.kern.position.set(0, 0, 0); bau.kern.visible = true; bau.schiff.position.y = KERN_H }
  const park = (x: number, y: number, z: number, loc: string) => {
    rocket.rotation.set(0, 0, 0); rocket.position.set(x, y, z); bau.feuer(0, true, 0); if (loc === 'erde') { ganz(); bau.beine(0); return }
    bau.kern.visible = false; ab = -1; bau.schiff.position.y = 0; if (loc === 'iss') { rocket.position.set(x, y + 0.6, z + 47); rocket.rotation.set(Math.PI / 2, Math.PI, 0); bau.beine(0) } else { rocket.position.y = y + 2.6; bau.beine(1) }
  }
  const setPose = (p: RocketPose, vonErde: boolean, t: number, dt: number) => {
    sek += dt; rocket.position.set(p.x, p.y, p.z); rocket.rotation.set(p.tilt, p.heading, 0); const auf = vonErde && (p.phase === 'count' || p.phase === 'lift')
    if (auf) { if (ab >= 0 || !bau.kern.visible || bau.kern.parent !== rocket) ganz(); bau.beine(0) } else {
      if (vonErde && ab < 0 && p.phase === 'cruise' && bau.kern.parent === rocket && bau.kern.visible) { ab = 0; rocket.updateMatrixWorld(true); rest.position.copy(rocket.position); rest.quaternion.copy(rocket.quaternion); rest.add(bau.kern) }
      if (ab >= 0) { ab += dt; rest.position.y -= (4 + ab * 9) * dt; rest.rotation.x += dt * 0.12; if (ab > 16) bau.kern.visible = false } bau.schiff.position.y = Math.max(0, KERN_H * (1 - Math.max(0, t) / 5)) * (vonErde ? 1 : 0); bau.beine(p.phase === 'land' ? Math.min(1, (1 - p.fire) * 3) : 0); if (p.phase === 'land' || p.phase === 'done') rocket.position.y += 2
    }
    bau.feuer(p.fire, auf, sek)
  }

  // ── Weltall: Sterne, Erde, Planeten und Stationen ──
  const sky = new THREE.Group(); scene.add(sky)
  const N = 2600, pos = new Float32Array(N * 3)
  for (let i = 0; i < N; i++) { const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u); pos[i * 3] = Math.cos(a) * s * 9000; pos[i * 3 + 1] = u * 9000; pos[i * 3 + 2] = Math.sin(a) * s * 9000 }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })
  const stars = new THREE.Points(sg, starMat); stars.frustumCulled = false; sky.add(stars)
  // Erde und ISS entstehen erst, wenn jemand hoch genug ist: Das spart beim Laden Zeit und Speicher
  let erde: ReturnType<typeof baueErde> | null = null, issDa = false; const earth = new THREE.Group(); earth.scale.setScalar(3000); earth.rotation.set(0.5, 1.9, 0.4); earth.visible = false; scene.add(earth)
  const world = new THREE.Group(); scene.add(world)
  const kugeln: T.Object3D[] = []
  for (const p of PLANETS) {
    const m = bauePlanet(THREE, p.id); m.scale.setScalar(p.r)
    m.position.set(p.x, p.y, p.z); world.add(m); kugeln.push(m)
    if (p.id === 'jupiter') { const rg = new THREE.Mesh(new THREE.RingGeometry(p.r * 1.3, p.r * 1.9, 64), new THREE.MeshBasicMaterial({ color: 0xcdb08a, side: THREE.DoubleSide, transparent: true, opacity: 0.5, fog: false })); rg.rotation.x = Math.PI / 2.4; rg.position.copy(m.position); world.add(rg); kugeln.push(rg) }
  }
  const m = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.3, fog: false })
  const crystals: Record<string, T.Mesh[]> = {}
  const rovers: Record<string, T.Group> = {}
  const plates: Record<string, T.Group[]> = {}
  for (const t of TARGETS) {
    if (t.id === 'iss') {
      continue
    }
    const st = new THREE.Group(); st.position.set(t.x, t.y, t.z); world.add(st)
    {
      // Planetenplatte: große flache Scheibe (Mesa), Proben zum Forschen und Rover – erst nach der Landung sichtbar
      const plate = new THREE.Group(); plate.visible = false; st.add(plate); (plates[t.id] ??= []).push(plate)
      RESEARCH.forEach((rs, i) => {
        const g = new THREE.Group(); g.position.set(rs.dx, 0, rs.dz); plate.add(g)
        const base = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2, 0.6, 12), m(0x475569)); base.position.y = 0.3; g.add(base)
        const cr = new THREE.Mesh(new THREE.OctahedronGeometry(1.1), new THREE.MeshBasicMaterial({ color: 0xf59e0b, fog: false })); cr.position.y = 2; cr.scale.set(0.8, 1.5, 0.8); g.add(cr); (crystals[t.id] ??= [])[i] = cr
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 14, 6), new THREE.MeshBasicMaterial({ color: 0xfcd34d, transparent: true, opacity: 0.35, fog: false, depthWrite: false })); beam.position.y = 8; g.add(beam)
        void researchPos
      })
      const rover = makeRover(THREE); rover.visible = false; world.add(rover); rovers[t.id] = rover
      rover.position.set(t.x + ROVER_HOME.dx, t.y, t.z + ROVER_HOME.dz); rover.rotation.y = 0.6
    }
  }
  /** Stationen entstehen erst beim ersten Besuch */
  const aussen: Partial<Record<BasisId, Aussen>> = {}; let hier: BasisId | null = null
  const showPlate = (loc: string) => { const neu = istBasis(loc) ? loc : null; if (neu === hier && (!neu || aussen[neu])) return; hier = neu; if (neu && !aussen[neu]) { const a = baueAussen(THREE, neu, targetById(neu)!.name); aussen[neu] = a; plates[neu][0].add(a.g) }
    for (const id of Object.keys(plates)) { const on = id === loc; for (const g of plates[id]) g.visible = on; const rv = rovers[id]; if (rv) rv.visible = on } }
  const setFound = (tid: string, i: number, found: boolean) => { const c = crystals[tid]?.[i]; if (c) (c.material as T.MeshBasicMaterial).color.set(found ? 0x22c55e : 0xf59e0b) }
  let dk = false
  const tick = (cam: T.Vector3, t: number) => {
    const a = atmosphere(cam.y)
    sky.position.copy(cam)
    starMat.opacity = Math.max(0, Math.min(1, (0.75 - a) * 2.5))
    earth.visible = cam.y > 560; world.visible = cam.y > 560 // vom Boden aus sieht man keine Planeten
    if (earth.visible && !erde) { erde = baueErde(THREE); earth.add(erde.g) }
    if (!issDa && cam.y > 1200) { issDa = true; const st = baueIss(THREE, stationsStoffe(THREE)); st.g.position.set(ISS_POS.x, ISS_POS.y, ISS_POS.z); st.antenne(false, 0); st.arm(2); st.sonne(0.05); world.add(st.g) }
    if (earth.visible && erde) { earth.position.set(cam.x, 300 - 3000, cam.z); erde.tick(t) }
    const dm = domeOf?.(); if (dm) dm.visible = a > 0.35
    // Im Weltall: schwarzer Hintergrund statt Himmelblau
    dk = a <= 0.35
    // Auf einem Planeten: eigener Himmel, Erde und Nachbarn zeichnet die Landschaft selbst
    const z = hier && targetById(hier), da = !!z && cam.y > z.y - 30 && cam.y < z.y + 150 && Math.hypot(cam.x - z.x, cam.z - z.z) < 420; for (const k of kugeln) k.visible = !da; if (da) { earth.visible = false; if (hier === 'mars1' || hier === 'venus1') starMat.opacity = 0 }
    if (dk) { const c = da ? HIMMEL[hier!] : 0; (scene.background as T.Color | null)?.setHex(c); scene.fog?.color.setHex(c) }
  }
  park(ROCKET.x, 0.6, ROCKET.z, 'erde') // von Anfang an auf der Rampe
  return {
    rocket, setPose, park, tick, dark: () => dk, anlage, rovers, setFound, showPlate, aussen: () => (hier ? aussen[hier] ?? null : null),
    dispose: () => { anlage.dispose(); scene.remove(root); scene.remove(sky); scene.remove(earth); scene.remove(world) },
  }
}
