import type * as T from 'three'
type THREE = typeof T

/** Möbel mit mehreren Teilen und Oberflächen (Holzmaserung, Stoff, Metall, Teppichmuster, Bücher …). Ursprung = Mitte am Boden, Vorderseite +z. */
export interface FurnKit { build: (kind: string, w: number, d: number, h: number) => T.Group; dispose: () => void }

export function makeFurnKit(THREE: THREE): FurnKit {
  const geo = new THREE.BoxGeometry(1, 1, 1)
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 14)
  const sph = new THREE.IcosahedronGeometry(1, 1)
  const texs: T.Texture[] = []
  const mats = new Map<string, T.Material>()
  let seed = 99
  const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = 1): T.CanvasTexture => {
    const c = document.createElement('canvas'); c.width = w; c.height = h
    draw(c.getContext('2d')!)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 4
    texs.push(t); return t
  }
  const hex = (n: number) => '#' + n.toString(16).padStart(6, '0')
  const wood = (base: number) => canvas(128, 128, (g) => {
    g.fillStyle = hex(base); g.fillRect(0, 0, 128, 128)
    for (let i = 0; i < 38; i++) { const y = R() * 128; g.strokeStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${0.05 + R() * 0.12})`; g.lineWidth = 0.6 + R() * 1.6; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(40, y + (R() - 0.5) * 8, 90, y + (R() - 0.5) * 8, 128, y + (R() - 0.5) * 4); g.stroke() }
    for (let i = 0; i < 3; i++) { const x = R() * 128, y = R() * 128; g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, 5 + R() * 4, 2 + R() * 2, 0, 0, 7); g.stroke() }
  })
  const fabric = (base: number) => canvas(64, 64, (g) => {
    g.fillStyle = hex(base); g.fillRect(0, 0, 64, 64)
    for (let y = 0; y < 64; y += 2) { g.fillStyle = `rgba(0,0,0,${0.06 + R() * 0.05})`; g.fillRect(0, y, 64, 1) }
    for (let x = 0; x < 64; x += 2) { g.fillStyle = `rgba(255,255,255,${0.04 + R() * 0.05})`; g.fillRect(x, 0, 1, 64) }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},0.06)`; g.fillRect(R() * 64, R() * 64, 1, 1) }
  }, 1.5)
  const metal = (base: number) => canvas(64, 128, (g) => {
    const gr = g.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, hex(base)); gr.addColorStop(0.5, '#ffffff'); gr.addColorStop(1, hex(base)); g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, 0, 64, 128)
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.06})`; g.fillRect(R() * 64, 0, 1, 128) }
  })
  const rug = canvas(128, 96, (g) => {
    g.fillStyle = '#9f1d1d'; g.fillRect(0, 0, 128, 96)
    g.strokeStyle = '#f5e6c8'; g.lineWidth = 4; g.strokeRect(6, 6, 116, 84)
    g.strokeStyle = '#1e3a5f'; g.lineWidth = 3; g.strokeRect(14, 14, 100, 68)
    g.fillStyle = '#e2b659'
    for (let i = 0; i < 5; i++) { const cx = 24 + i * 20, cy = 48; g.beginPath(); g.moveTo(cx, cy - 14); g.lineTo(cx + 9, cy); g.lineTo(cx, cy + 14); g.lineTo(cx - 9, cy); g.closePath(); g.fill() }
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},0.07)`; g.fillRect(R() * 128, R() * 96, 1, 1) }
  })
  const screen = canvas(128, 72, (g) => {
    const gr = g.createLinearGradient(0, 0, 128, 72); gr.addColorStop(0, '#1d4ed8'); gr.addColorStop(0.5, '#7c3aed'); gr.addColorStop(1, '#0ea5e9'); g.fillStyle = gr; g.fillRect(0, 0, 128, 72)
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(60, 0); g.lineTo(0, 36); g.closePath(); g.fill()
  })
  const std = (key: string, make: () => T.Material): T.Material => { let m = mats.get(key); if (!m) { m = make(); mats.set(key, m) } return m }
  const m = (c: number, rough = 0.8, metalness = 0) => std(`c${c}:${rough}:${metalness}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness }))
  const woodM = (c: number) => std(`w${c}`, () => new THREE.MeshStandardMaterial({ map: wood(c), roughness: 0.65 }))
  const fabM = (c: number) => std(`f${c}`, () => new THREE.MeshStandardMaterial({ map: fabric(c), roughness: 0.95 }))
  const metM = (c: number) => std(`m${c}`, () => new THREE.MeshStandardMaterial({ map: metal(c), roughness: 0.35, metalness: 0.5 }))
  const rugM = () => std('rug', () => new THREE.MeshStandardMaterial({ map: rug, roughness: 1 }))
  const screenM = () => std('scr', () => new THREE.MeshBasicMaterial({ map: screen }))
  const lampM = () => std('lamp', () => new THREE.MeshStandardMaterial({ color: 0xfff1b8, emissive: 0xffd36b, emissiveIntensity: 0.9, roughness: 0.8 }))

  const box = (g: T.Group, mat: T.Material, w: number, h: number, d: number, x: number, y: number, z: number) => { const o = new THREE.Mesh(geo, mat); o.scale.set(w, h, d); o.position.set(x, y + h / 2, z); g.add(o); return o }
  const cylinder = (g: T.Group, mat: T.Material, rt: number, h: number, x: number, y: number, z: number) => { const o = new THREE.Mesh(cyl, mat); o.scale.set(rt, h, rt); o.position.set(x, y + h / 2, z); g.add(o); return o }

  const build = (kind: string, w: number, d: number, h: number): T.Group => {
    const g = new THREE.Group()
    const hw = w / 2, hd = d / 2
    switch (kind) {
      case 'bed': {
        const fr = woodM(0x6b4423)
        box(g, fr, w, 0.28, d, 0, 0, 0)
        box(g, fabM(0xdbeafe), w - 0.12, 0.2, d - 0.12, 0, 0.28, 0.02)
        box(g, fabM(0x60a5fa), w - 0.12, 0.08, d * 0.55, 0, 0.46, hd * 0.2)
        box(g, fr, w, 0.95, 0.1, 0, 0, -hd + 0.05)
        for (const sx of [-1, 1]) box(g, fabM(0xffffff), w * 0.38, 0.12, 0.38, sx * w * 0.24, 0.46, -hd + 0.38)
        break
      }
      case 'sofa': {
        const f = fabM(0xb45309)
        box(g, woodM(0x3b2412), w, 0.14, d, 0, 0, 0)
        box(g, f, w, 0.34, d, 0, 0.14, 0.02)
        box(g, f, w, 0.5, 0.26, 0, 0.14, -hd + 0.13)
        for (const sx of [-1, 1]) box(g, f, 0.22, 0.52, d, sx * (hw - 0.11), 0.14, 0)
        for (let i = 0; i < 3; i++) box(g, fabM(0xc2610f), (w - 0.5) / 3 - 0.03, 0.14, d - 0.42, -(w - 0.5) / 3 + i * (w - 0.5) / 3, 0.48, 0.1)
        break
      }
      case 'table': {
        const t = woodM(0x92400e)
        box(g, t, w, 0.07, d, 0, h - 0.07, 0)
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, woodM(0x6b3410), 0.08, h - 0.07, 0.08, sx * (hw - 0.1), 0, sz * (hd - 0.1))
        break
      }
      case 'chair': {
        const t = woodM(0x78350f)
        box(g, fabM(0x9a3412), w, 0.06, d, 0, 0.42, 0)
        box(g, t, w, 0.46, 0.05, 0, 0.45, -hd + 0.03)
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, t, 0.05, 0.42, 0.05, sx * (hw - 0.04), 0, sz * (hd - 0.04))
        break
      }
      case 'shelf': {
        const t = woodM(0x7c2d12)
        for (const sx of [-1, 1]) box(g, t, 0.05, h, d, sx * (hw - 0.025), 0, 0)
        box(g, woodM(0x5b2410), w, h, 0.03, 0, 0, -hd + 0.015)
        const levels = 5
        for (let i = 0; i <= levels; i++) box(g, t, w, 0.04, d, 0, i * ((h - 0.04) / levels), 0)
        const cols = [0xdc2626, 0x2563eb, 0x16a34a, 0xf59e0b, 0x7c3aed, 0x0891b2, 0xe5e7eb]
        for (let i = 0; i < levels - 1; i++) {
          let x = -hw + 0.1
          while (x < hw - 0.15) { const bw = 0.04 + R() * 0.05, bh = 0.2 + R() * 0.14; box(g, m(cols[Math.floor(R() * cols.length)], 0.8), bw, bh, d * 0.7, x + bw / 2, i * ((h - 0.04) / levels) + 0.04, 0); x += bw + 0.01 }
        }
        break
      }
      case 'tv': {
        box(g, m(0x0b0f17, 0.4), w, h * 0.78, 0.06, 0, h * 0.2, 0)
        const s = new THREE.Mesh(geo, screenM()); s.scale.set(w - 0.1, h * 0.78 - 0.1, 0.01); s.position.set(0, h * 0.2 + (h * 0.78) / 2, 0.035); g.add(s)
        box(g, metM(0x6b7280), 0.5, 0.03, 0.22, 0, 0, 0)
        box(g, metM(0x6b7280), 0.08, h * 0.2, 0.06, 0, 0.03, 0)
        break
      }
      case 'fridge': {
        const body = metM(0xd1d5db)
        box(g, body, w, h, d, 0, 0, 0)
        box(g, m(0x6b7280, 0.5, 0.4), w - 0.04, 0.015, 0.012, 0, h * 0.62, hd)
        box(g, m(0x374151, 0.4, 0.6), 0.03, h * 0.22, 0.04, hw - 0.1, h * 0.7, hd + 0.02)
        box(g, m(0x374151, 0.4, 0.6), 0.03, h * 0.3, 0.04, hw - 0.1, h * 0.2, hd + 0.02)
        break
      }
      case 'plant': {
        const r = Math.min(w, d) / 2
        cylinder(g, m(0xb45309, 0.9), r * 0.72, 0.36, 0, 0, 0)
        cylinder(g, m(0x3f2a14, 1), r * 0.62, 0.02, 0, 0.35, 0)
        for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, rr = r * 0.4; const o = new THREE.Mesh(sph, m(i % 2 ? 0x15803d : 0x22a34a, 0.9)); const sc = 0.2 + R() * 0.1; o.scale.set(sc, sc * 1.2, sc); o.position.set(Math.cos(a) * rr, 0.55 + R() * (h - 0.8), Math.sin(a) * rr); g.add(o) }
        const top = new THREE.Mesh(sph, m(0x16a34a, 0.9)); top.scale.set(0.28, 0.3, 0.28); top.position.set(0, h - 0.22, 0); g.add(top)
        break
      }
      case 'rug': {
        const o = new THREE.Mesh(geo, rugM()); o.scale.set(w, 0.03, d); o.position.y = 0.015; g.add(o)
        break
      }
      case 'lamp': {
        cylinder(g, metM(0x4b5563), 0.17, 0.04, 0, 0, 0)
        cylinder(g, metM(0x9ca3af), 0.025, h - 0.35, 0, 0.04, 0)
        const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 0.32, 16, 1, true), lampM()); sh.position.y = h - 0.18; (sh.material as T.MeshStandardMaterial).side = THREE.DoubleSide; g.add(sh)
        break
      }
      default: box(g, m(0x9ca3af), w, h, d, 0, 0, 0)
    }
    return g
  }
  return {
    build,
    dispose() { geo.dispose(); cyl.dispose(); sph.dispose(); texs.forEach((t) => t.dispose()); mats.forEach((x) => x.dispose()) },
  }
}
