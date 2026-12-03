import type * as T from 'three'
import { AIRPORT, AIRPORT_SW } from './airport'
import { makeAircraft } from './aircraftMesh'
type THREE = typeof T

function signTex(THREE: THREE, text: string, sub: string): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 192
  const g = c.getContext('2d')!
  g.fillStyle = '#0b3b8c'; g.fillRect(0, 0, 1024, 192); g.fillStyle = '#fbbf24'; g.fillRect(0, 0, 1024, 12); g.fillRect(0, 180, 1024, 12)
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = 'bold 84px sans-serif'; g.fillText(text, 512, 78)
  g.fillStyle = '#bfdbfe'; g.font = 'bold 40px sans-serif'; g.fillText(sub, 512, 146)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}
function numberTex(THREE: THREE, n: string): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256
  const g = c.getContext('2d')!; g.clearRect(0, 0, 128, 256); g.fillStyle = '#f8fafc'; g.font = 'bold 200px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 64, 136)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}

/** Passagierflugzeug (Nase bei +z) */
function airliner(THREE: THREE): T.Group {
  const g = new THREE.Group()
  const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }), blue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5 }), dark = new THREE.MeshStandardMaterial({ color: 0x334155 })
  const win = new THREE.MeshBasicMaterial({ color: 0x1e3a5f })
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 34, 16), white); body.rotation.x = Math.PI / 2; g.add(body)
  const nose = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), white); nose.rotation.x = Math.PI / 2; nose.position.z = 17; nose.scale.set(1, 1.5, 1); g.add(nose)
  const tail = new THREE.Mesh(new THREE.ConeGeometry(2.6, 9, 16), white); tail.rotation.x = -Math.PI / 2; tail.position.set(0, 0.6, -21); g.add(tail)
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(2.64, 2.64, 34, 16, 1, true), blue); stripe.rotation.x = Math.PI / 2; stripe.scale.set(1, 1, 0.12); stripe.position.y = -0.8; g.add(stripe)
  for (let i = 0; i < 14; i++) for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.7), win); w.position.set(sx * 2.6, 0.7, -12 + i * 2); g.add(w) }
  for (const sx of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(14, 0.35, 5), white); wing.position.set(sx * 8.5, -1.2, -1); wing.rotation.y = sx * -0.45; wing.rotation.z = sx * 0.05; g.add(wing)
    const eng = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.0, 4.2, 14), dark); eng.rotation.x = Math.PI / 2; eng.position.set(sx * 7, -2.5, 1.5); g.add(eng)
    const fin = new THREE.Mesh(new THREE.BoxGeometry(6, 0.25, 2.6), white); fin.position.set(sx * 3.6, 0.8, -20); fin.rotation.y = sx * -0.3; g.add(fin)
  }
  const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.3, 7, 4.5), blue); rudder.position.set(0, 5, -19.5); rudder.rotation.x = 0.35; g.add(rudder)
  for (const z of [-1, 9]) for (const sx of z === 9 ? [0] : [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2, 0.3), dark); st.position.set(sx * 1.6, -3.4, z); g.add(st); const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.5, 10), dark); wh.rotation.z = Math.PI / 2; wh.position.set(sx * 1.6, -4.4, z); g.add(wh) }
  return g
}

/** Flughafen "Martinsfeld": Bahn mit Nummern, Schwellenbalken und Anflugfeuern, Rollweg mit gelber Linie, zwei Vorfelder, Terminal mit Glasfassade, Dachkante, Fluggastbrücken und Passagierflugzeug, Tower mit Radar, Hangars (einer offen mit Jet), Tanklager, Feuerwehrwache, Bodenfahrzeuge, Container, Parkplatz, Zaun, Flutlichter und Schild. */
export function buildAirport(THREE: THREE, scene: T.Scene): { dispose: () => void } {
  const root = new THREE.Group(); root.name = 'Flughafen'; scene.add(root)
  const mat = (c: number, o: Partial<T.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o })
  const flat = (c: number | T.Material, x0: number, x1: number, z0: number, z1: number, y: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), typeof c === 'number' ? mat(c) : c); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; root.add(m); return m
  }
  const box = (c: number | T.Material, w: number, h: number, d: number, x: number, y: number, z: number, o: T.Object3D = root) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'number' ? mat(c) : c); m.position.set(x, y, z); m.castShadow = true; o.add(m); return m }
  const cyl = (c: number, r: number, h: number, x: number, y: number, z: number, seg = 16) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat(c)); m.position.set(x, y, z); m.castShadow = true; root.add(m); return m }
  const glass = mat(0x7dd3fc, { transparent: true, opacity: 0.55, roughness: 0.1, metalness: 0.2 }), steel = mat(0x475569, { metalness: 0.6, roughness: 0.4 })
  const a = AIRPORT.area, r = AIRPORT.runway
  flat(0x5f9c47, a.x0, a.x1, a.z0, a.z1, 0.04)
  // ── Bahn ──
  flat(0x34383f, r.x0, r.x1, r.z - r.w / 2, r.z + r.w / 2, 0.08)
  for (let x = r.x0 + 60; x < r.x1 - 40; x += 30) flat(0xf8fafc, x, x + 16, r.z - 0.6, r.z + 0.6, 0.1)
  for (const [x0, dir] of [[r.x0 + 4, 1], [r.x1 - 4, -1]] as const) for (let i = 0; i < 6; i++) flat(0xf8fafc, dir > 0 ? x0 : x0 - 18, dir > 0 ? x0 + 18 : x0, r.z - r.w / 2 + 3 + i * 5.2, r.z - r.w / 2 + 4.6 + i * 5.2, 0.1)
  for (const sz of [-1, 1]) flat(0xf8fafc, r.x0, r.x1, r.z + sz * (r.w / 2 - 0.8) - 0.25, r.z + sz * (r.w / 2 - 0.8) + 0.25, 0.1)
  for (const [x, rot, txt] of [[r.x0 + 34, -Math.PI / 2, '27'], [r.x1 - 34, Math.PI / 2, '09']] as const) { const m = flat(new THREE.MeshBasicMaterial({ map: numberTex(THREE, txt), transparent: true }), x - 4, x + 4, r.z - 8, r.z + 8, 0.11); m.rotation.z = rot }
  // Aufsetzzone: kurze Querbalken
  for (let k = 0; k < 3; k++) for (const sz of [-1, 1]) flat(0xf8fafc, r.x0 + 140 + k * 30, r.x0 + 152 + k * 30, r.z + sz * 6 - 1.2, r.z + sz * 6 + 1.2, 0.1)
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfde047 }), green = new THREE.MeshBasicMaterial({ color: 0x4ade80 }), red = new THREE.MeshBasicMaterial({ color: 0xef4444 })
  const lampGeo = new THREE.SphereGeometry(0.35, 6, 4)
  for (let x = r.x0; x <= r.x1; x += 20) for (const sz of [-1, 1]) { const m = new THREE.Mesh(lampGeo, x < r.x0 + 21 ? green : x > r.x1 - 21 ? red : lamp); m.position.set(x, 0.4, r.z + sz * (r.w / 2 + 1)); root.add(m) }
  // Anflugfeuer vor der Bahn (westlich): Mittellinie mit Querbalken
  for (let i = 1; i <= 9; i++) { const x = r.x0 - i * 4; if (x < a.x0) break; for (let j = -2; j <= 2; j++) { const m = new THREE.Mesh(lampGeo, i % 3 === 0 ? red : lamp); m.position.set(x, 0.4, r.z + j * 1.6); root.add(m) } }
  // PAPI-Lichter
  for (let j = 0; j < 4; j++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), j < 2 ? red : new THREE.MeshBasicMaterial({ color: 0xf8fafc })); m.position.set(r.x0 + 70, 0.6, r.z - r.w / 2 - 6 - j * 2.2); root.add(m) }
  // ── Rollweg und Vorfelder ──
  const taxi = mat(0x40454d)
  flat(taxi, 470, 500, r.z + r.w / 2, AIRPORT.apron.z0, 0.09); flat(taxi, 700, 720, r.z + r.w / 2, AIRPORT.apron2.z0, 0.09)
  flat(taxi, AIRPORT.apron.x0, AIRPORT.apron.x1, AIRPORT.apron.z0, AIRPORT.apron.z1, 0.09); flat(taxi, AIRPORT.apron2.x0, AIRPORT.apron2.x1, AIRPORT.apron2.z0, AIRPORT.apron2.z1, 0.09)
  flat(0xfacc15, 484, 485, r.z + r.w / 2, AIRPORT.apron.z0, 0.12); flat(0xfacc15, AIRPORT.apron.x0, AIRPORT.apron.x1, 1957, 1957.5, 0.12); flat(0xfacc15, AIRPORT.apron2.x0, AIRPORT.apron2.x1, 1957, 1957.5, 0.12)
  for (const s of AIRPORT.jetSlots) flat(0xfacc15, s.x - 7, s.x + 7, s.z - 9, s.z - 8.6, 0.12) // Parkpositionen
  flat(0xfacc15, 790 - 0.3, 790 + 0.3, 1957, 2000, 0.12) // Zielführungslinie zum Gate
  // Haltelinien vor der Bahn
  for (const x of [484, 710]) for (let i = 0; i < 2; i++) flat(0xfacc15, x - 9, x + 9, r.z + r.w / 2 + 1 + i * 0.9, r.z + r.w / 2 + 1.4 + i * 0.9, 0.12)
  // ── Terminal ──
  const tm = AIRPORT.terminal, mx = (tm.x0 + tm.x1) / 2, mz = (tm.z0 + tm.z1) / 2, tw = tm.x1 - tm.x0, td = tm.z1 - tm.z0
  // Hohle Halle (innen zeichnet der Innenraum-Betrachter die Wände): Außenhaut knapp außerhalb, Eingang bei x0+10
  const dX = tm.x0 + 10, wallM = mat(0xe2e8f0)
  box(wallM, 0.5, 9, td + 0.6, tm.x0 - 0.3, 4.5, mz); box(wallM, 0.5, 9, td + 0.6, tm.x1 + 0.3, 4.5, mz); box(wallM, tw + 1.1, 9, 0.5, mx, 4.5, tm.z1 + 0.3)
  box(wallM, dX - 1.6 - tm.x0 + 0.6, 9, 0.5, (tm.x0 - 0.6 + dX - 1.6) / 2, 4.5, tm.z0 - 0.3); box(wallM, tm.x1 + 0.6 - (dX + 1.6), 9, 0.5, (dX + 1.6 + tm.x1 + 0.6) / 2, 4.5, tm.z0 - 0.3)
  box(wallM, 3.2, 3.2, 0.5, dX, 7.4, tm.z0 - 0.3)
  box(0xcbd5e1, tw + 1.2, 0.5, td + 1.2, mx, 9.0, mz)
  box(glass, dX - 2 - (tm.x0 + 1.5), 7, 0.3, (tm.x0 + 1.5 + dX - 2) / 2, 4.4, tm.z0 - 0.6); box(glass, (tm.x1 - 1.5) - (dX + 2), 7, 0.3, (dX + 2 + tm.x1 - 1.5) / 2, 4.4, tm.z0 - 0.6)
  for (let x = tm.x0 + 2; x <= tm.x1 - 1; x += 4) box(steel, 0.35, 8, 0.5, x, 4.2, tm.z0 - 0.35)
  box(0x1d4ed8, tw + 4, 1.2, td + 8, mx, 9.6, mz - 2)                                     // Dachkante, nach vorn auskragend
  for (let x = tm.x0 + 4; x <= tm.x1 - 3; x += 12) box(steel, 0.8, 9, 0.8, x, 4.5, tm.z0 - 5.5) // Stützen unter dem Vordach
  box(mat(0xf8fafc), tw - 6, 0.5, 10, mx, 9.2, tm.z0 - 1)
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(26, 4.9), new THREE.MeshBasicMaterial({ map: signTex(THREE, 'FLUGHAFEN', 'MARTINSFELD') })); sg.position.set(mx, 12.6, tm.z0 - 0.6); sg.rotation.y = Math.PI; root.add(sg)
  box(steel, 0.5, 4, 0.5, mx - 10, 11, tm.z0 - 0.7); box(steel, 0.5, 4, 0.5, mx + 10, 11, tm.z0 - 0.7)
  // Fluggastbrücken zum Passagierflugzeug
  for (const dx of [-9, 9]) { const j = box(0x94a3b8, 3, 3, 16, mx + dx * 0.45, 4.2, tm.z0 - 9); j.rotation.y = 0; box(0x475569, 3.4, 3.4, 3, mx + dx * 0.45, 4.2, tm.z0 - 17.5) }
  const al = airliner(THREE); al.position.set(AIRPORT.airliner.x, 1.6, AIRPORT.airliner.z); al.rotation.y = Math.PI; root.add(al)
  // ── Tower mit Radar ──
  const t = AIRPORT.tower, tx = (t.x0 + t.x1) / 2, tz = (t.z0 + t.z1) / 2
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4, 26, 12), mat(0xe5e7eb)); shaft.position.set(tx, 13, tz); root.add(shaft)
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 5.2, 4.6, 12), glass); cab.position.set(tx, 28.3, tz); root.add(cab)
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 0.8, 12), steel); roof.position.set(tx, 31, tz); root.add(roof)
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 6, 6), steel); mast.position.set(tx, 34, tz); root.add(mast)
  const dish = new THREE.Mesh(new THREE.BoxGeometry(5, 0.3, 1.4), mat(0xe5e7eb)); dish.position.set(tx + 2, 37.2, tz); dish.rotation.x = 0.3; root.add(dish)
  cyl(0xdc2626, 0.5, 0.8, tx, 37.8, tz, 8)
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.TorusGeometry(3.6 + i * 0.05, 0.12, 6, 18), mat(0xdc2626)); b.rotation.x = Math.PI / 2; b.position.set(tx, 5 + i * 8, tz); root.add(b) }
  // ── Hangars: Halbtonne, Tor; der linke steht offen mit einem Jet ──
  AIRPORT.hangars.forEach((h, i) => {
    const w = h.x1 - h.x0, d = h.z1 - h.z0, cx = (h.x0 + h.x1) / 2, cz = (h.z0 + h.z1) / 2
    const ag = new THREE.CylinderGeometry(w / 2, w / 2, d, 24, 1, false, -Math.PI / 2, Math.PI); ag.rotateX(-Math.PI / 2)
    const arch = new THREE.Mesh(ag, mat(0x94a3b8, { metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide })); arch.scale.set(1, 0.32, 1); arch.position.set(cx, 3, cz); arch.castShadow = true; root.add(arch)
    box(0x94a3b8, w, 3, d, cx, 1.5, cz)
    for (let k = -4; k <= 4; k++) box(0x7b8794, 0.3, 0.3, d + 0.2, cx + k * (w / 9), 3 + w * 0.16 * Math.cos((k / 4.5) * Math.PI / 2), cz)
    if (i === 0) { box(0x0b1220, w * 0.7, 7.5, 0.4, cx, 3.8, h.z0 - 0.15); const j = makeAircraft(THREE, 'jet'); j.position.set(cx, 1.3, h.z0 + 8); j.rotation.y = Math.PI; root.add(j); box(0x475569, 5, 7.2, 0.4, cx - w * 0.35 - 2.5, 3.7, h.z0 - 0.6); box(0x475569, 5, 7.2, 0.4, cx + w * 0.35 + 2.5, 3.7, h.z0 - 0.6) }
    else { box(0x374151, w * 0.7, 7.5, 0.4, cx, 3.8, h.z0 - 0.15); for (let k = 0; k < 6; k++) box(0x1f2937, 0.2, 7.5, 0.5, cx - w * 0.35 + (k + 0.5) * (w * 0.7 / 6), 3.8, h.z0 - 0.4) }
    box(0xdc2626, w * 0.7, 0.8, 0.5, cx, 7.9, h.z0 - 0.2)
    box(0xfde047, 6, 2, 0.2, cx, 11, h.z0 - 0.1)
  })
  // ── Tanklager, Feuerwehrwache ──
  const f = AIRPORT.fuel, fx = (f.x0 + f.x1) / 2, fz = (f.z0 + f.z1) / 2
  for (const dx of [-8, 8]) { cyl(0xf1f5f9, 6.5, 8, fx + dx, 4, fz); cyl(0xdc2626, 6.55, 1, fx + dx, 6, fz); const lid = new THREE.Mesh(new THREE.SphereGeometry(6.5, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xcbd5e1)); lid.position.set(fx + dx, 8, fz); lid.scale.y = 0.3; root.add(lid) }
  box(0x64748b, 18, 0.6, 0.6, fx, 3, fz - 9)
  const fs = AIRPORT.fire, sx = (fs.x0 + fs.x1) / 2, sz = (fs.z0 + fs.z1) / 2
  box(0xdc2626, fs.x1 - fs.x0, 6, fs.z1 - fs.z0, sx, 3, sz); box(0xf8fafc, fs.x1 - fs.x0 + 0.4, 0.6, fs.z1 - fs.z0 + 0.4, sx, 6.2, sz)
  for (const k of [-1, 1]) box(0xf8fafc, 7, 4.5, 0.3, sx + k * 6, 2.5, fs.z0 - 0.2)
  const truck = (x: number, z: number, ry: number, c: number, w = 2.4, l = 7) => { const g = new THREE.Group(); box(c, w, 2, l, 0, 1.4, 0, g); box(0xf8fafc, w - 0.2, 1.2, 2, 0, 2.7, l / 2 - 1.5, g); for (const sx2 of [-1, 1]) for (const zz of [-1, 1]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 10), mat(0x111827)); wh.rotation.z = Math.PI / 2; wh.position.set(sx2 * (w / 2), 0.55, zz * (l / 2 - 1)); g.add(wh) } g.position.set(x, 0, z); g.rotation.y = ry; root.add(g) }
  truck(668 - 6, 2046, Math.PI, 0xdc2626, 2.6, 8); truck(668 + 5, 2046, Math.PI, 0xdc2626, 2.6, 8)
  // ── Bodenfahrzeuge, Gepäck, Container ──
  truck(745, 1998, 0.4, 0xfbbf24, 2, 4); truck(826, 1992, -0.3, 0xfbbf24, 2, 4); truck(800, 2003, 1.6, 0x38bdf8, 2.2, 5)
  for (const [x, z] of [[748, 2010], [834, 2010]] as const) { for (let i = 0; i < 6; i++) box(i % 2 ? 0x2563eb : 0xf59e0b, 2.2, 2.2, 2.2, x + (i % 3) * 2.4 - 2.4, 1.2 + Math.floor(i / 3) * 2.2, z + (i % 2) * 0.4) }
  for (let i = 0; i < 4; i++) { const w = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 4), mat(0x94a3b8)); w.position.set(716 + i * 4, 0.9, 2008); root.add(w) }
  // ── Parkplatz hinter dem Terminal ──
  flat(0x3b3f46, 735, 885, 2048, 2068, 0.07)
  for (let x = 740; x < 884; x += 4) flat(0xf8fafc, x, x + 0.2, 2050, 2058, 0.1)
  const carCols = [0xef4444, 0x3b82f6, 0xf8fafc, 0x111827, 0xfacc15, 0x22c55e]
  for (let i = 0; i < 18; i++) if (i % 4 !== 3) { const cx = 742 + i * 7.8; box(carCols[i % 6], 1.8, 0.9, 3.8, cx, 0.7, 2054); box(0x1e293b, 1.5, 0.6, 1.9, cx, 1.4, 2054) }
  // ── Zaun, Flutlichter, Windsack ──
  const fence = (x0: number, z0: number, x1: number, z1: number) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 6); box(0x9ca3af, 0.05, 1.8, L, (x0 + x1) / 2, 0.9, (z0 + z1) / 2).rotation.y = Math.atan2(x1 - x0, z1 - z0); for (let i = 0; i <= n; i++) box(0x6b7280, 0.2, 2.2, 0.2, x0 + ((x1 - x0) * i) / n, 1.1, z0 + ((z1 - z0) * i) / n) }
  fence(a.x0 + 4, a.z0 + 4, a.x1 - 4, a.z0 + 4); fence(a.x1 - 4, a.z0 + 4, a.x1 - 4, a.z1 - 4); fence(a.x0 + 4, a.z1 - 4, a.x1 - 4, a.z1 - 4)
  for (const [x, z] of [[480, 1962], [700, 1962], [880, 1962], [720, 2048], [880, 2012]] as const) { box(0x64748b, 0.4, 16, 0.4, x, 8, z); box(0xfef9c3, 3.2, 0.7, 1.2, x, 16.2, z) }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 10, 6), mat(0xe5e7eb)); pole.position.set(560, 5, 1900); root.add(pole)
  const sock = new THREE.Mesh(new THREE.ConeGeometry(0.8, 4, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide })); sock.rotation.z = -Math.PI / 2; sock.position.set(562.4, 9.5, 1900); root.add(sock)
  // ── geparkte Kampfjets (Nase zur Bahn) ──
  for (const s of AIRPORT.jetSlots) { const j = makeAircraft(THREE, 'jet'); j.position.set(s.x, 1.2, s.z); j.rotation.y = Math.PI; root.add(j) }
  for (const q of AIRPORT_SW) { const j = makeAircraft(THREE, q.kind); j.position.set(q.x, q.kind === 'tie' ? 3.2 : 1.6, q.z); j.rotation.y = Math.PI; root.add(j) }
  return { dispose: () => { scene.remove(root) } }
}
