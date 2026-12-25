import type * as T from 'three'
import { buildCarParts, carMaterials, section, type CarShape } from './carMesh'
import { Batch } from './gfx/meshKit'
import { SWAT_GUN, type GunRig } from './swatGun'

type THREE = typeof T
/** Streifenwagen: kräftige Limousine mit blau-gelbem Muster, Rammschutz, Suchscheinwerfer und Lichtbalken (eigener Entwurf). */
const CRUISER: CarShape = { len: 4.75, wid: 1.92, floor: 0.24, belt: 0.92, cabLen: 2.75, cabH: 0.54, cabZ: -0.3, rakeF: 0.85, rakeR: 0.6, nose: 0.8, tail: 0.95, wheelR: 0.38, wheelW: 0.28, axF: 1.5, axR: -1.42, rim: 'classic' }
let mats: { blue: T.Material; yel: T.Material; white: T.Material; off: T.Material; lens: T.Material; glow: T.Material; steel: T.Material } | null = null
const M = (THREE: THREE) => (mats ??= {
  blue: new THREE.MeshStandardMaterial({ color: 0x1746b8, roughness: 0.35, metalness: 0.25, emissive: 0x0a2468, emissiveIntensity: 0.35 }), yel: new THREE.MeshStandardMaterial({ color: 0xd8ee2a, roughness: 0.4, emissive: 0x5a6600, emissiveIntensity: 0.5 }), white: new THREE.MeshStandardMaterial({ color: 0xf2f5f8, roughness: 0.35 }),
  off: new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: 0.4, metalness: 0.4 }), lens: new THREE.MeshPhysicalMaterial({ color: 0x9fc2ff, transparent: true, opacity: 0.28, roughness: 0.05, clearcoat: 1, depthWrite: false }), glow: new THREE.MeshBasicMaterial({ color: 0xf4f8ff }), steel: new THREE.MeshStandardMaterial({ color: 0x8d949d, roughness: 0.3, metalness: 0.9 }),
})
const labels = new Map<string, T.Material>()
export function label(THREE: THREE, txt: string, w: number, h: number, fg = '#f8fafc', bg = ''): T.Mesh {
  const key = `${txt}|${fg}|${bg}|${(w / h).toFixed(2)}`; let m = labels.get(key)
  if (!m) {
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.round((512 * h) / w); const g = c.getContext('2d')
    if (g) { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height) } g.fillStyle = fg; let s = c.height * 0.86; g.font = `900 ${s}px "Arial Black", Arial, sans-serif`; s *= Math.min(1, 480 / Math.max(1, g.measureText(txt).width)); g.font = `900 ${s}px "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 256, c.height * 0.54) }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
    m = new THREE.MeshBasicMaterial({ map: t, transparent: !bg, depthWrite: !!bg, polygonOffset: true, polygonOffsetFactor: -2 }); m.userData.shared = true; labels.set(key, m)
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m)
}
/** Lichtbalken: Sockel, Linsen und je zwei Blitzgruppen, die abwechselnd leuchten (red/blue werden in scene.ts geschaltet) */
export function lightBar(THREE: THREE, g: T.Group, w: number, y: number, z: number): { red: T.Mesh; blue: T.Mesh } {
  const m = M(THREE), b = new Batch(THREE), one = (col: number, s: number) => {
    const q = new Batch(THREE), mat = new THREE.MeshBasicMaterial({ color: col }), tmp = new THREE.Group()
    for (let i = 0; i < 3; i++) q.box(mat, w * 0.12, 0.075, 0.2, s * w * (0.12 + i * 0.145), y + 0.085, z)
    q.box(mat, 0.09, 0.05, 0.02, s * w * 0.3, y - 0.5, z + 0.001); const o = q.build(tmp)[0]; g.add(o); return o
  }
  b.box(m.off, w, 0.05, 0.34, 0, y + 0.02, z); for (const s of [-1, 1]) b.box(m.steel, 0.05, 0.06, 0.24, s * w * 0.36, y - 0.02, z); b.box(m.glow, 0.13, 0.05, 0.02, 0, y + 0.085, z + 0.15); b.box(m.lens, w * 0.98, 0.12, 0.3, 0, y + 0.09, z); b.build(g)
  return { red: one(0x2f6bff, -1), blue: one(0x5fd0ff, 1) }
}
/** Ersetzt das Aussehen eines Autos durch den Streifenwagen (Fahrwerte, Name und Flugdüsen bleiben) */
export function dressCruiser(THREE: THREE, g: T.Group): { red: T.Mesh; blue: T.Mesh } {
  const keep = g.children.filter((c) => (c as T.Sprite).isSprite || c === g.userData.jets), s = CRUISER, m = M(THREE), dark = carMaterials(THREE).dark
  for (const c of [...g.children]) if (!keep.includes(c)) g.remove(c)
  const p = buildCarParts(THREE, 'streife', s, '#eef2f6'); g.add(...p.group.children)
  Object.assign(g.userData, { wheels: p.wheels, paint: p.paint, paint0: new THREE.Color('#eef2f6'), body: p.body, door: p.door, len: s.len, wid: s.wid, wheelR: s.wheelR, win: { x: s.wid * 0.45, y: s.belt, z: s.cabZ + 0.35 } })
  const b = new Batch(THREE), roofY = s.belt + s.cabH, h = s.len / 2
  // Zwei Reihen Schachbrett in Blau und Neongelb entlang der Seite, darüber eine Zierlinie; folgt der Rundung der Karosserie
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 16; i++) { const z = -h + 0.42 + i * 0.262, q = section(s, z); if (Math.abs(z - s.axF) < 0.5 || Math.abs(z - s.axR) < 0.5) continue; for (const r of [0, 1]) b.box((i + r) % 2 ? m.blue : m.yel, 0.012, 0.15, 0.255, sx * (q.w * 0.995 + 0.004), q.bot + 0.31 + r * 0.15, z) }
    for (const z of [s.axF, s.axR]) for (let i = 0; i < 4; i++) { const zz = z - 0.39 + i * 0.262, q = section(s, zz); b.box(i % 2 ? m.blue : m.yel, 0.012, 0.06, 0.255, sx * (q.w * 0.99 + 0.004), q.top - 0.09, zz) }
    const t = label(THREE, 'POLIZEI', 1.25, 0.22, '#123a9c'); t.rotation.y = (sx * Math.PI) / 2; t.position.set(sx * (section(s, -0.15).w + 0.014), s.belt - 0.09, -0.15); g.add(t)
    b.cyl(m.off, 0.07, 0.085, 0.12, sx * 0.9, s.belt + 0.2, 0.72, 14, Math.PI / 2); b.cyl(m.glow, 0.066, 0.066, 0.01, sx * 0.9, s.belt + 0.2, 0.785, 14, Math.PI / 2) // Suchscheinwerfer
    b.cyl(m.off, 0.028, 0.028, 0.62, sx * 0.42, 0.52, h + 0.13, 10); b.box(m.glow, 0.16, 0.035, 0.02, sx * 0.24, 0.62, h + 0.055)
  }
  for (const y of [0.34, 0.56, 0.78]) b.cyl(m.off, 0.026, 0.026, y === 0.78 ? 0.9 : 1.28, 0, y, h + 0.14, 10, 0, Math.PI / 2) // Rammschutz
  b.box(dark, 1.5, 0.06, 0.16, 0, 0.27, h + 0.04); b.box(m.blue, 1.25, 0.012, 0.34, 0, section(s, h * 0.55).top + 0.045, h * 0.55, 0, 0.1)
  for (let i = 0; i < 8; i++) b.box(i % 2 ? m.yel : m.blue, 0.17, 0.12, 0.012, -0.6 + i * 0.171, 0.5, -h - 0.028) // Heckstreifen
  for (const [x, l] of [[-0.35, 0.55], [0.32, 0.36]] as const) b.cyl(m.off, 0.006, 0.01, l, x, roofY + l / 2, -1.12, 6, -0.15); b.box(m.off, 0.12, 0.05, 0.2, 0, roofY + 0.03, -1.05)
  b.build(g)
  const hood = label(THREE, 'POLIZEI', 1.15, 0.24, '#f4f8ff'); hood.rotation.set(-Math.PI / 2 + 0.1, 0, Math.PI); hood.position.set(0, section(s, h * 0.55).top + 0.056, h * 0.55); g.add(hood)
  const roof = label(THREE, '110', 0.9, 0.5, '#123a9c'); roof.rotation.set(-Math.PI / 2, 0, Math.PI); roof.position.set(0, roofY + 0.045, -0.72); g.add(roof)
  const back = label(THREE, 'POLIZEI', 0.8, 0.13, '#123a9c'); back.rotation.y = Math.PI; back.position.set(0, 0.8, -h - 0.02); g.add(back)
  const lb = lightBar(THREE, g, 1.28, roofY + 0.04, -0.2)
  // die kleinen Blitzer im Kühlergrill sitzen vorn statt unter dem Balken
  return lb
}
/** SWAT-Panzerwagen: kantige Panzerung mit Schießscharten, Geschützkuppel mit Schild, Ramme, Leitern und Arbeitslicht. Maße: Karosserie 6,4 × 2,5 m */
export function swatParts(THREE: THREE, g: T.Group, b0: { len: number; wid: number; hgt: number; cabLen: number; cabH: number; cabZ: number }, clr: number): { red: T.Mesh; blue: T.Mesh } {
  const b = new Batch(THREE), m = M(THREE), st = (c: number, r = 0.55, me = 0.45) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me })
  const arm = st(0x222a35, 0.5, 0.5), arm2 = st(0x2f3948, 0.45, 0.55), black = st(0x0b0d11, 0.7, 0.2), bolt = st(0x59636f, 0.35, 0.8), pane = new THREE.MeshStandardMaterial({ color: 0x0d2333, roughness: 0.03, metalness: 0.85 })
  const W = b0.wid / 2, L = b0.len / 2, belt = clr + b0.hgt, top = belt + b0.cabH, boxZ0 = -L + 0.05, boxZ1 = b0.cabZ + b0.cabLen / 2 - 0.55
  // Kastenaufbau mit abgeschrägter Oberkante bis zum Heck
  const zc = (boxZ0 + boxZ1) / 2, zl = boxZ1 - boxZ0; b.box(arm, b0.wid * 0.97, b0.cabH + 0.12, zl, 0, belt + b0.cabH / 2, zc); for (const s of [-1, 1]) b.box(arm2, 0.4, 0.07, zl, s * (W - 0.15), top + 0.05, zc, 0, 0, -s * 0.62); b.box(arm2, b0.wid * 0.72, 0.08, zl, 0, top + 0.15, zc)
  for (const s of [-1, 1]) {
    const x = s * (W + 0.02)
    // aufgeschraubte Panzerplatten mit Fugen und Bolzen
    for (const [z, l] of [[-2.05, 1.5], [-0.42, 1.55], [1.15, 1.35]] as const) { b.box(arm2, 0.09, 0.74, l, x, clr + 0.78, z); for (const dz of [-0.42, 0, 0.42]) for (const dy of [-0.3, 0.3]) b.cyl(bolt, 0.025, 0.025, 0.03, s * (W + 0.075), clr + 0.78 + dy, z + dz * l, 8, 0, Math.PI / 2) }
    // Panzerglas mit Rahmen und Schießscharten
    for (const [z, l] of [[-2.1, 0.62], [-1.05, 0.62], [0.05, 0.62], [1.32, 0.85]] as const) { b.box(black, 0.05, 0.42, l + 0.12, s * (W * 0.97 + 0.02), belt + 0.4, z); b.box(pane, 0.05, 0.31, l, s * (W * 0.97 + 0.04), belt + 0.4, z); if (z < 1) { b.cyl(bolt, 0.075, 0.075, 0.05, s * (W * 0.97 + 0.03), belt + 0.08, z, 14, 0, Math.PI / 2); b.cyl(black, 0.045, 0.045, 0.06, s * (W * 0.97 + 0.035), belt + 0.08, z, 12, 0, Math.PI / 2) } }
    b.box(black, 0.34, 0.07, 3.1, s * (W + 0.16), clr + 0.12, -0.05); for (let i = 0; i < 7; i++) b.box(bolt, 0.28, 0.012, 0.05, s * (W + 0.17), clr + 0.16, -1.4 + i * 0.45) // Trittbrett
    b.box(m.blue, 0.02, 0.1, 5.1, s * (W + 0.07), clr + 1.22, -0.35); b.box(m.yel, 0.02, 0.035, 5.1, s * (W + 0.07), clr + 1.31, -0.35)
    b.cyl(bolt, 0.022, 0.022, 3.5, s * (W - 0.18), top + 0.36, -0.9, 8, Math.PI / 2); for (const z of [-2.5, -1.4, -0.3, 0.7]) b.cyl(bolt, 0.02, 0.02, 0.2, s * (W - 0.18), top + 0.27, z, 8) // Haltestangen
    b.box(black, 0.2, 0.26, 0.1, s * (W + 0.24), belt + 0.34, 1.95); b.box(bolt, 0.16, 0.03, 0.04, s * (W + 0.1), belt + 0.34, 1.95); b.box(m.glow, 0.24, 0.12, 0.05, s * 0.82, clr + 0.92, L + 0.02)
    const t = label(THREE, 'SWAT', 1.7, 0.5, '#f4f7fb'); t.rotation.y = (s * Math.PI) / 2; t.position.set(s * (W + 0.072), clr + 0.79, -0.42); g.add(t)
    const e = label(THREE, 'POLIZEI', 1.05, 0.19, '#9fc0ff'); e.rotation.y = (s * Math.PI) / 2; e.position.set(s * (W + 0.072), clr + 0.79, 1.15); g.add(e)
  }
  // Ramme vorn: Keil aus Stahlrohr mit Gitter, Winde und Abschlepphaken
  b.box(arm2, b0.wid * 0.98, 0.3, 0.3, 0, clr + 0.3, L + 0.16); for (const y of [0.42, 0.68, 0.94]) b.cyl(black, 0.05, 0.05, b0.wid * 0.86, 0, clr + y, L + 0.4, 12, 0, Math.PI / 2); for (const x of [-1, -0.5, 0, 0.5, 1]) b.cyl(black, 0.045, 0.045, 0.78, x, clr + 0.62, L + 0.42, 10); b.cyl(bolt, 0.11, 0.11, 0.5, 0, clr + 0.3, L + 0.33, 16, 0, Math.PI / 2); for (const x of [-0.85, 0.85]) b.geo(new THREE.TorusGeometry(0.07, 0.022, 8, 16), new THREE.MeshStandardMaterial({ color: 0xd23a2a, roughness: 0.5 }), x, clr + 0.26, L + 0.36)
  b.box(black, 1.5, 0.03, 0.7, 0, belt + 0.03, L - 0.75); for (let i = 0; i < 6; i++) b.box(bolt, 1.3, 0.02, 0.03, 0, belt + 0.055, L - 1.02 + i * 0.11)
  // Heck: zweiflüglige Panzertür, Ersatzrad, Leiter
  b.box(arm2, 1.9, 1.35, 0.08, 0, clr + 1.12, -L - 0.03); b.box(black, 0.03, 1.35, 0.1, 0, clr + 1.12, -L - 0.035); for (const s of [-1, 1]) { b.box(pane, 0.42, 0.24, 0.05, s * 0.5, clr + 1.5, -L - 0.07); b.box(bolt, 0.05, 0.4, 0.05, s * 0.12, clr + 1.05, -L - 0.09); for (const y of [0.7, 1.5]) b.cyl(bolt, 0.04, 0.04, 0.16, s * 0.95, clr + y, -L - 0.07, 10) } b.box(black, 1.7, 0.08, 0.35, 0, clr + 0.12, -L - 0.16)
  // Drehbare Kuppel: Drehkranz fest auf dem Dach, darauf Turm mit Schutzschild, Munitionskästen, Scheinwerfer und Zwillingsgeschütz (Winkel in swatGun.ts)
  const tz = SWAT_GUN.z, ty = top + 0.2; b.cyl(bolt, 0.74, 0.78, 0.07, 0, ty, tz, 30); b.cyl(black, 0.68, 0.7, 0.05, 0, ty + 0.05, tz, 30)
  const tower = new THREE.Group(), gun = new THREE.Group(), slide = new THREE.Group(), q = new Batch(THREE), k = new Batch(THREE); tower.position.set(0, ty, tz); gun.position.set(0, SWAT_GUN.y - ty, 0); tower.add(gun); gun.add(slide); g.add(tower)
  q.cyl(arm2, 0.6, 0.66, 0.16, 0, 0.14, 0, 28); q.cyl(black, 0.34, 0.34, 0.05, 0, 0.23, -0.12, 22); for (let i = 0; i < 12; i++) { const a = i * 0.5236; q.cyl(bolt, 0.022, 0.022, 0.03, Math.sin(a) * 0.55, 0.23, Math.cos(a) * 0.55, 8) }
  for (const s of [-1, 1]) { q.box(arm, 0.42, 0.56, 0.05, s * 0.4, 0.47, 0.42, s * 0.25, -0.1); q.box(arm, 0.05, 0.5, 0.62, s * 0.62, 0.44, 0.1, 0, 0, -s * 0.1); q.box(pane, 0.24, 0.13, 0.02, s * 0.4, 0.6, 0.445, s * 0.25, -0.1); q.box(arm2, 0.09, 0.34, 0.16, s * 0.15, 0.36, 0, 0, 0); q.box(m.yel, 0.05, 0.05, 0.52, s * 0.655, 0.24, 0.1) }
  q.box(arm2, 0.3, 0.3, 0.42, 0.36, 0.36, -0.22); q.box(bolt, 0.26, 0.03, 0.38, 0.36, 0.52, -0.22); q.cyl(black, 0.1, 0.12, 0.16, -0.5, 0.82, 0.3, 18, Math.PI / 2); q.cyl(m.glow, 0.085, 0.085, 0.01, -0.5, 0.82, 0.385, 18, Math.PI / 2); q.build(tower)
  k.box(black, 0.24, 0.2, 0.72, 0, 0, 0.12); k.box(arm2, 0.28, 0.08, 0.5, 0, 0.13, 0.08); k.box(bolt, 0.1, 0.05, 0.34, 0.17, 0.02, 0)
  for (const x of [-0.075, 0.075]) { k.cyl(black, 0.034, 0.034, 1.2, x, 0, 1.08, 14, Math.PI / 2); k.cyl(arm2, 0.05, 0.05, 0.6, x, 0, 0.8, 14, Math.PI / 2); for (let i = 0; i < 5; i++) k.cyl(black, 0.054, 0.054, 0.03, x, 0, 0.58 + i * 0.11, 14, Math.PI / 2); k.cyl(bolt, 0.05, 0.044, 0.18, x, 0, 1.74, 14, Math.PI / 2) } k.build(slide)
  const muzzle = new THREE.Object3D(); muzzle.position.z = SWAT_GUN.muzzle; gun.add(muzzle)
  g.userData.swatRig = { muzzle, aim: (y, p, r = 0) => { tower.rotation.y = y; gun.rotation.x = -p; slide.position.z = -0.09 * r } } satisfies GunRig
  b.box(black, 1.7, 0.09, 0.12, 0, top + 0.13, b0.cabZ + b0.cabLen / 2 - 0.42); for (let i = 0; i < 8; i++) b.box(m.glow, 0.16, 0.055, 0.02, -0.72 + i * 0.205, top + 0.13, b0.cabZ + b0.cabLen / 2 - 0.35)
  b.cyl(black, 0.012, 0.018, 1.3, -W + 0.35, top + 0.75, -L + 0.6, 6, -0.08); b.box(arm2, 0.8, 0.22, 0.7, 0.25, top + 0.28, -L + 0.75); b.build(g)
  for (const [txt, w, h, x, y, z, ry] of [['SWAT', 1.1, 0.3, 0, clr + 0.78, -L - 0.075, Math.PI], ['SWAT', 0.95, 0.24, 0, clr + 0.93, L + 0.03, 0]] as const) { const t = label(THREE, txt, w, h); t.rotation.y = ry; t.position.set(x, y, z); g.add(t) }
  const roof = label(THREE, 'SWAT 7', 1.5, 0.7, '#ffd23f'); roof.rotation.set(-Math.PI / 2, 0, Math.PI); roof.position.set(0, top + 0.2, -L + 1.75); g.add(roof)
  return lightBar(THREE, g, 1.7, top + 0.22, b0.cabZ + b0.cabLen / 2 - 0.72)
}
