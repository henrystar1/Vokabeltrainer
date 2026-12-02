import type * as T from 'three'
import type { Bld } from './city'
import { pois, type PoiKind } from './poi'
import { POI_WALL } from './poiWall'

type THREE = typeof import('three')

const ACCENT: Partial<Record<PoiKind, number>> = { shop: 0xfacc15, gym: 0xf472b6, bikes: 0xffffff, weapons: 0xf97316 }

function signTex(THREE: THREE, text: string, bg: string, fg: string): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96
  const g = c.getContext('2d')!
  g.fillStyle = bg; g.fillRect(0, 0, 512, 96); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(5, 5, 502, 86)
  g.fillStyle = fg; g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 52, 480)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}

function windowTex(THREE: THREE, frame: string): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = frame; g.fillRect(0, 0, 64, 64); g.fillStyle = '#9ecbe8'; g.fillRect(8, 10, 48, 40)
  g.fillStyle = '#d7ecf8'; g.fillRect(8, 10, 48, 12); g.fillStyle = frame; g.fillRect(30, 10, 4, 40)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t
}
/**
 * Eigene Außenansicht für Laden, Fitnessstudio, Fahrradlädle und Waffenladen: Schaufenster, Schild, Markise, runde Türme
 * und je ein großes Wahrzeichen auf dem Dach (Hantel, Fahrrad, Einkaufsschild, Geschützturm). Lokal: +z = Richtung Haustür.
 */
export function buildPoiFacades(THREE: THREE, scene: T.Scene): { hide: (b: Bld, on: boolean) => void } {
  const groups = new Map<Bld, T.Group>()
  const std = (color: number, o: T.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o })
  const glass = new THREE.MeshStandardMaterial({ color: 0x38608a, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.8, emissive: 0x16304d, emissiveIntensity: 0.5 })
  for (const p of pois()) {
    if (!POI_WALL[p.kind]) continue
    const b = p.b, acc = ACCENT[p.kind] as number, wall = POI_WALL[p.kind] as number
    const g = new THREE.Group(); g.position.set(b.x, 0, b.z); const th = Math.atan2(p.nx, p.nz); g.rotation.y = th
    const alongZ = Math.abs(p.nx) < 0.5
    const Wd = alongZ ? b.w : b.d, Dp = alongZ ? b.d : b.w, H = b.h, fz = Dp / 2
    const door = (p.x - b.x) * Math.cos(th) - (p.z - b.z) * Math.sin(th)
    const add = <M extends T.Mesh>(m: M, x: number, y: number, z: number) => { m.position.set(x, y, z); g.add(m); return m }
    const box = (w: number, h: number, d: number, c: number | T.Material, x: number, y: number, z: number) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'number' ? std(c) : c), x, y, z)
    const cyl = (r: number, h: number, c: number | T.Material, x: number, y: number, z: number, seg = 20) => add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), typeof c === 'number' ? std(c) : c), x, y, z)
    // Sockel, Dachkante in Akzentfarbe, Schaufenster links und rechts der Tür, Schild über der Tür
    box(Wd + 0.8, 0.5, Dp + 0.8, 0x2b2f36, 0, 0.25, 0)
    for (const [w, d, x, z] of [[Wd + 0.6, 0.7, 0, fz], [Wd + 0.6, 0.7, 0, -fz], [0.7, Dp, Wd / 2, 0], [0.7, Dp, -Wd / 2, 0]] as const) box(w, 1.1, d, acc, x, H + 0.55, z)
    const gh = Math.min(4.2, H * 0.4)
    for (const side of [-1, 1]) {
      const cx = door + side * (Wd * 0.2 + 3.2), w = Math.min(Wd * 0.3, 14)
      if (Math.abs(cx) + w / 2 < Wd / 2 - 1) { box(w, gh, 0.14, glass, cx, 0.7 + gh / 2, fz + 0.08); box(w + 0.4, 0.3, 0.3, acc, cx, 0.7 + gh + 0.1, fz + 0.12) }
    }
    const sw = Math.min(Wd * 0.6, 22), sx = Math.max(-(Wd / 2 - 3.4 - sw / 2), Math.min(Wd / 2 - 3.4 - sw / 2, door))
    const sign = add(new THREE.Mesh(new THREE.PlaneGeometry(sw, sw * 0.19), new THREE.MeshBasicMaterial({ map: signTex(THREE, p.name.toUpperCase(), '#' + wall.toString(16).padStart(6, '0'), '#' + acc.toString(16).padStart(6, '0')) })), sx, Math.min(H - 1.5, 6.4 + sw * 0.1), fz + 0.25)
    sign.renderOrder = 3
    // Fensterbänder auf allen vier Seiten (die normalen Hausfenster entfallen bei Läden)
    const frame = '#' + new THREE.Color(wall).offsetHSL(0, -0.1, 0.12).getHexString()
    for (const [w, x, z, ry] of [[Wd, 0, fz + 0.04, 0], [Wd, 0, -fz - 0.04, Math.PI], [Dp, Wd / 2 + 0.04, 0, Math.PI / 2], [Dp, -Wd / 2 - 0.04, 0, -Math.PI / 2]] as const) {
      const wh = H - 8.5; if (wh < 3) continue
      const tx = windowTex(THREE, frame); tx.repeat.set(Math.max(1, Math.round((w - 4) / 4)), Math.max(1, Math.round(wh / 3.4)))
      const pl = add(new THREE.Mesh(new THREE.PlaneGeometry(w - 4, wh), new THREE.MeshStandardMaterial({ map: tx, emissive: 0x6aa6c8, emissiveMap: tx, emissiveIntensity: 0.25, roughness: 0.4 })), x, 7.6 + wh / 2, z); pl.rotation.y = ry
    }
    // runde Ecktürme mit Kegeldach (keine reine Kastenform)
    for (const side of [-1, 1]) {
      const cx = side * (Wd / 2 - 0.2), tw = new THREE.MeshStandardMaterial({ color: new THREE.Color(wall).offsetHSL(0, 0, 0.08), roughness: 0.7 })
      cyl(2.3, H + 1.4, tw, cx, (H + 1.4) / 2, fz - 0.2)
      const cap = add(new THREE.Mesh(new THREE.ConeGeometry(2.9, 2.6, 20), std(acc, { roughness: 0.5 })), cx, H + 1.4 + 1.3, fz - 0.2); cap.castShadow = false
      cyl(2.45, 0.35, acc, cx, H * 0.6, fz - 0.2)
    }
    // Wahrzeichen: bei niedrigen Häusern auf dem Dach, bei hohen an der Fassade über dem Schild (sonst von der Straße unsichtbar)
    const hi = H > 14, top = hi ? 11.5 : H + 1.2, oz = hi ? fz + 1.8 : 0, ox = hi ? door : 0
    if (hi) box(Math.min(Wd * 0.7, 26), 0.5, 3.4, 0x2b2f36, ox, top - 0.3, oz - 0.6)
    if (p.kind === 'shop') {
      // gestreifte Markise über den Schaufenstern, Einkaufswagen und großes Preisschild
      const n = 14, aw = Math.min(Wd * 0.8, 32) / n
      for (let i = 0; i < n; i++) { const m = box(aw, 0.18, 2.6, i % 2 ? 0xffffff : 0xdc2626, door + (i - (n - 1) / 2) * aw, 5.3, fz + 1.2); m.rotation.x = 0.28 }
      for (let i = 0; i < 3; i++) { const c = box(1.1, 0.7, 0.8, 0x9ca3af, door + 6 + i * 1.6, 0.95, fz + 2.6); box(1.1, 0.06, 0.8, 0x374151, door + 6 + i * 1.6, 1.45, fz + 2.6); c.rotation.y = 0.15 * i }
      const tag = box(8, 4.6, 0.5, 0xfacc15, ox, top + 3.2, oz); tag.rotation.z = 0.1
      cyl(0.25, 2.8, 0x4b5563, ox - 2.4, top + 1.0, oz, 8); cyl(0.25, 2.8, 0x4b5563, ox + 2.4, top + 1.0, oz, 8)
      const px = add(new THREE.Mesh(new THREE.PlaneGeometry(7.4, 3.8), new THREE.MeshBasicMaterial({ map: signTex(THREE, '-50 %', '#facc15', '#b91c1c') })), ox, top + 3.2, oz + 0.3); px.rotation.z = 0.1
      cyl(2.2, 1.2, 0xdc2626, ox - 12, top + 0.6, oz, 16); cyl(2.2, 1.2, 0xffffff, ox - 12, top + 1.8, oz, 16); add(new THREE.Mesh(new THREE.SphereGeometry(2.2, 16, 10), std(0xdc2626)), ox - 12, top + 2.4, oz)
    } else if (p.kind === 'gym') {
      // Hantel, Neonstreifen, gewölbtes Eingangsdach
      const bw = Math.min(Wd * 0.5, 16), hy = top + 3.4
      const bar = cyl(0.5, bw, 0x9ca3af, ox, hy, oz, 12); bar.rotation.z = Math.PI / 2
      for (const sd of [-1, 1]) { for (const [r, t, o] of [[3.0, 1.1, 0], [2.3, 1.0, 1.2], [1.6, 0.9, 2.2]] as const) { const d = cyl(r, t, o % 2 ? 0xf472b6 : 0x1f2937, ox + sd * (bw / 2 - 0.7 - o * 0.95), hy, oz, 24); d.rotation.z = Math.PI / 2 } }
      for (const sd of [-1, 1]) cyl(0.4, 3.6, 0x374151, ox + sd * 2.6, top + 1.2, oz, 8)
      const neon = new THREE.MeshBasicMaterial({ color: 0xff4fa8 })
      box(Wd * 0.9, 0.22, 0.12, neon, 0, Math.min(H * 0.55, 9.6), fz + 0.1); box(Wd * 0.9, 0.22, 0.12, neon, 0, Math.min(H * 0.4, 7.6), fz + 0.1)
      const arch = add(new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 6, 24, 1, true, 0, Math.PI), std(0xf472b6, { side: THREE.DoubleSide })), door, 0.6, fz + 3.2); arch.rotation.set(0, Math.PI / 2, Math.PI / 2)
    } else if (p.kind === 'bikes') {
      // riesiges Fahrrad (zwei Räder, Rahmen, Lenker), Kurvendach am Eingang, Fahrradständer
      const r = Math.min(3.8, Wd * 0.12), cy = top + r + 0.6, sep = r * 2.7
      for (const sd of [-1, 1]) {
        add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.3, 10, 40), std(0x111827)), ox + sd * sep / 2, cy, oz)
        for (let i = 0; i < 12; i++) { const sp = box(0.06, r * 2 - 0.4, 0.06, 0xd1d5db, ox + sd * sep / 2, cy, oz); sp.rotation.z = (i / 12) * Math.PI }
        cyl(0.35, 0.5, acc, ox + sd * sep / 2, cy, oz, 10).rotation.x = Math.PI / 2
      }
      const tube = (x0: number, y0: number, x1: number, y1: number, rr = 0.2) => { const l = Math.hypot(x1 - x0, y1 - y0), m = cyl(rr, l, 0xa3e635, ox + (x0 + x1) / 2, (y0 + y1) / 2, oz, 8); m.rotation.z = Math.atan2(x1 - x0, -(y1 - y0)) + Math.PI; return m }
      const bb = [0, cy - r * 0.15], seat = [-sep * 0.2, cy + r * 1.0], head = [sep * 0.4, cy + r * 1.05]
      tube(-sep / 2, cy, bb[0], bb[1]); tube(bb[0], bb[1], seat[0], seat[1]); tube(seat[0], seat[1], head[0], head[1]); tube(bb[0], bb[1], head[0], head[1]); tube(head[0], head[1], sep / 2, cy); tube(-sep / 2, cy, seat[0], seat[1])
      box(1.6, 0.25, 0.7, 0x111827, ox + seat[0], seat[1] + 0.4, oz); box(0.2, 0.2, 2.2, 0x111827, ox + head[0], head[1] + 0.5, oz)
      const canopy = add(new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 14, 24, 1, true, 0, Math.PI), std(0xa3e635, { side: THREE.DoubleSide })), door, 0.7, fz + 3.6); canopy.rotation.set(0, Math.PI / 2, Math.PI / 2)
      for (let i = 0; i < 6; i++) { const x = door + 9 + i * 1.5; for (const dz of [0, 0.85]) { const t1 = add(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 16), std(0x111827)), x, 0.5, fz + 2.6 + dz); t1.rotation.y = Math.PI / 2 } box(0.06, 0.5, 0.9, 0xa3e635, x, 0.7, fz + 3.0) }
      box(10, 0.12, 0.12, 0x9ca3af, door + 11.4, 0.28, fz + 2.2)
    } else if (p.kind === 'weapons') {
      // Sandsackwall, Kisten, Gefahrenstreifen und Geschützturm
      for (const sd of [-1, 1]) for (let row = 0; row < 3; row++) for (let i = 0; i < 6 - row; i++) { const sb = box(1.5, 0.55, 0.8, 0xc2b280, door + sd * (4.6 + i * 1.5 + row * 0.7), 0.3 + row * 0.55, fz + 1.8); sb.rotation.y = (i % 2) * 0.05 }
      for (let i = 0; i < 4; i++) box(1.3, 1.3, 1.3, i % 2 ? 0x6b4a2a : 0x4d3a22, door - 13 + (i % 2) * 1.4, 0.65 + Math.floor(i / 2) * 1.3, fz + 2.4)
      const nS = 22, sw2 = (Wd * 0.9) / nS
      for (let i = 0; i < nS; i++) box(sw2, 0.7, 0.1, i % 2 ? 0x111827 : 0xfacc15, (i - (nS - 1) / 2) * sw2, 0.9, fz + 0.1)
      add(new THREE.Mesh(new THREE.SphereGeometry(2.6, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), std(0x374151, { metalness: 0.4 })), ox, top, oz)
      const barrel = cyl(0.26, 5, 0x1f2937, ox, top + 1.4, oz + 2.8, 10); barrel.rotation.x = Math.PI / 2 - 0.12
      box(6, 2.6, 0.8, 0xea580c, ox + 8, top + 1.3, oz); box(6, 0.4, 0.9, 0x111827, ox + 8, top + 2.7, oz)
    }
    scene.add(g); groups.set(b, g)
  }
  return { hide: (b, on) => { const g = groups.get(b); if (g) g.visible = !on } }
}
