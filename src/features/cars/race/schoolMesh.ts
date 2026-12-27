import type * as T from 'three'
import { SCHOOL_AREA, SCHOOL_BUILDINGS, SCHOOL_CARS, SCHOOL_COURTS, SCHOOL_ROAD, SCHOOL_SAND, SCHOOL_TRACK, SCHOOL_YARD, type SRect } from './school'
import { classrooms, initSchool, schoolBld } from './schoolRooms'
import { layoutOf } from './interior'
import { crownGeometry, leafMaterial } from './gfx/foliage'
type THREE = typeof T

const hashN = (a: number, b: number) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s) }

function signTex(THREE: THREE, text: string, sub: string): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#14532d'; g.fillRect(0, 0, 1024, 256); g.fillStyle = '#fde68a'; g.fillRect(0, 0, 1024, 14); g.fillRect(0, 242, 1024, 14)
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = 'bold 120px sans-serif'; g.fillText(text, 512, 100)
  g.fillStyle = '#bbf7d0'; g.font = 'bold 56px sans-serif'; g.fillText(sub, 512, 196)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}

/** Schulanlage nach dem Luftbild: Flachdachbauten (Hauptgebäude mit Solarzellen und Glas-Oberlicht, begrünte Flügel, Quadratbau mit Vier-Felder-Oberlicht, weiße Turnhalle), Pausenhof mit Autos, Sandplätzen und Bäumen, Sportanlagen. */
export function buildSchool(THREE: THREE, scene: T.Scene, night: boolean): void {
  initSchool()
  const k = night ? 0.45 : 1
  const mats = new Map<string, T.MeshStandardMaterial>()
  const mat = (c: number, o: { rough?: number; metal?: number; em?: number; op?: number } = {}) => {
    const key = `${c}|${o.rough ?? 0.9}|${o.metal ?? 0}|${o.em ?? 0}|${o.op ?? 1}`
    let m = mats.get(key)
    if (!m) { m = new THREE.MeshStandardMaterial({ color: new THREE.Color(c).multiplyScalar(k), roughness: o.rough ?? 0.9, metalness: o.metal ?? 0, emissive: o.em ? c : 0x000000, emissiveIntensity: o.em ?? 0, transparent: o.op !== undefined, opacity: o.op ?? 1 }); mats.set(key, m) }
    return m
  }
  const root = new THREE.Group(); root.name = 'Schule'; root.userData.fern = [17, -1150, 1300]; scene.add(root)
  const bx = (w: number, h: number, d: number, m: T.Material, x: number, y: number, z: number, ry = 0, rx = 0) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.y = ry; o.rotation.x = rx; root.add(o); return o
  }
  const cyl = (r: number, h: number, m: T.Material, x: number, y: number, z: number, seg = 14) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); o.position.set(x, y, z); root.add(o); return o }
  const flat = (r: SRect, c: number, y: number, o: { rough?: number } = {}) => bx(r.x1 - r.x0, 0.06, r.z1 - r.z0, mat(c, o), (r.x0 + r.x1) / 2, y, (r.z0 + r.z1) / 2)
  const disc = (x: number, z: number, r: number, c: number, y: number) => { const o = new THREE.Mesh(new THREE.CircleGeometry(r, 28), mat(c)); o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); root.add(o); return o }

  // Wiese, Pausenhof, Zufahrt
  flat(SCHOOL_AREA, night ? 0x2c5a32 : 0x5f9a45, 0.03)
  flat(SCHOOL_YARD, 0x9aa0a6, 0.07)
  for (let i = 0; i < 26; i++) {
    const w = 8 + hashN(i, 1) * 22, d = 6 + hashN(i, 2) * 14
    const x = SCHOOL_YARD.x0 + w / 2 + hashN(i, 3) * (SCHOOL_YARD.x1 - SCHOOL_YARD.x0 - w), z = SCHOOL_YARD.z0 + d / 2 + hashN(i, 4) * (SCHOOL_YARD.z1 - SCHOOL_YARD.z0 - d)
    flat({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 }, hashN(i, 5) > 0.5 ? 0xa8aeb4 : 0x8b9096, 0.1)
  }
  flat(SCHOOL_ROAD, 0x3f4449, 0.08)
  for (let z = SCHOOL_ROAD.z0 + 6; z < SCHOOL_ROAD.z1; z += 12) bx(0.4, 0.04, 5, mat(0xf8fafc), 0, 0.11, z)
  // Wege vom Hof zu den Eingängen
  for (const sb of SCHOOL_BUILDINGS) {
    const r = sb.rect, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2
    if (sb.door === 2) flat({ x0: cx - 12, x1: cx - 6, z0: r.z1, z1: SCHOOL_YARD.z0 + 1 }, 0xc9c2b4, 0.1)
    if (sb.door === 1) flat({ x0: SCHOOL_YARD.x1 - 1, x1: r.x0, z0: cz - 3, z1: cz + 3 }, 0xc9c2b4, 0.1)
  }
  // Sandplätze (rund) mit Holzrand, Sandflecken
  for (const s of SCHOOL_SAND) {
    disc(s.x, s.z, s.r, 0xe6cf9a, 0.11)
    if (s.r > 5) { const ring = new THREE.Mesh(new THREE.TorusGeometry(s.r, 0.35, 6, 32), mat(0x7c5a35)); ring.rotation.x = Math.PI / 2; ring.position.set(s.x, 0.25, s.z); root.add(ring) }
  }
  // Rasenflächen im Pausenhof (hellgrün) und Picknickbereiche
  for (const g of [{ x: -20, z: -1200, w: 34, d: 18 }, { x: 95, z: -1262, w: 40, d: 24 }, { x: -150, z: -1262, w: 36, d: 22 }]) flat({ x0: g.x - g.w / 2, x1: g.x + g.w / 2, z0: g.z - g.d / 2, z1: g.z + g.d / 2 }, night ? 0x3a6f3a : 0x76b052, 0.1)
  for (let i = 0; i < 5; i++) {
    const x = -160 + i * 28, z = -1160, wood = mat(0x8b5e34)
    bx(2.6, 0.12, 0.9, wood, x, 0.8, z); bx(2.6, 0.1, 0.4, wood, x, 0.45, z - 0.9); bx(2.6, 0.1, 0.4, wood, x, 0.45, z + 0.9)
    for (const sx of [-1, 1]) bx(0.1, 0.8, 0.7, wood, x + sx * 1.1, 0.4, z)
  }
  // Autos auf dem Parkstreifen
  for (const c of SCHOOL_CARS) {
    const g = new THREE.Group(); g.position.set(c.x, 0, c.z); g.rotation.y = c.h
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(2, 0.7, 4.2), mat(c.c, { metal: 0.4, rough: 0.4 })); b1.position.y = 0.65; g.add(b1)
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.6, 2.2), mat(0x1e3a5f, { rough: 0.1, metal: 0.5 })); b2.position.set(0, 1.25, -0.2); g.add(b2)
    for (const [wx, wz] of [[-1, -1.4], [1, -1.4], [-1, 1.4], [1, 1.4]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 10), mat(0x111111)); w.rotation.z = Math.PI / 2; w.position.set(wx, 0.38, wz); g.add(w) }
    root.add(g)
  }
  // Bäume
  const trunk = mat(0x6b4a2b), crownG = crownGeometry(THREE, 28, 7), crown = [0x6c8234, 0x5d7a30, 0x7d8c3a].map((c) => { const m = leafMaterial(THREE, false); m.color.set(c); return m })
  const tree = (x: number, z: number, s: number, i: number) => { cyl(0.35 * s, 3.2 * s, trunk, x, 1.6 * s, z, 6); const c = new THREE.Mesh(crownG, crown[i % 3]); c.scale.setScalar(3.1 * s); c.rotation.y = i; c.position.set(x, 5 * s, z); root.add(c) }
  let ti = 0
  for (let i = 0; i < 45; i++) {
    const x = SCHOOL_AREA.x0 + 8 + hashN(i, 11) * (SCHOOL_AREA.x1 - SCHOOL_AREA.x0 - 16), z = SCHOOL_AREA.z0 + 8 + hashN(i, 12) * (SCHOOL_AREA.z1 - SCHOOL_AREA.z0 - 16)
    const inB = SCHOOL_BUILDINGS.some((b) => x > b.rect.x0 - 10 && x < b.rect.x1 + 10 && z > b.rect.z0 - 10 && z < b.rect.z1 + 10)
    const inT = Math.abs(x - SCHOOL_TRACK.cx) < SCHOOL_TRACK.hx + 14 && Math.abs(z - SCHOOL_TRACK.cz) < SCHOOL_TRACK.hz + 14
    const inC = x > -160 && x < -74 && z > -1100 && z < -1064
    const inR = Math.abs(x) < 16 && z > SCHOOL_AREA.z0
    const inY = x > SCHOOL_YARD.x0 - 2 && x < SCHOOL_YARD.x1 + 2 && z > SCHOOL_YARD.z0 - 2 && z < SCHOOL_YARD.z1 + 2
    if (inB || inT || inC || inR || (inY && hashN(i, 14) > 0.35)) continue
    tree(x, z, 0.8 + hashN(i, 15) * 0.6, ti++)
  }
  // Sportanlagen: rote Laufbahn (Stadionform) mit Rasen innen, Tennis-/Basketballfelder
  {
    const { cx, cz, hx, hz, lane } = SCHOOL_TRACK
    const stadium = (ax: number, az: number) => {
      const s = new THREE.Shape(), r = az, L = ax - az
      s.moveTo(-L, -r); s.lineTo(L, -r); s.absarc(L, 0, r, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-L, r); s.absarc(-L, 0, r, Math.PI / 2, Math.PI * 1.5, false)
      return s
    }
    const outer = stadium(hx, hz), inner = stadium(hx - lane, hz - lane)
    const place = (g: T.BufferGeometry, m: T.Material, y: number) => { const o = new THREE.Mesh(g, m); o.rotation.x = -Math.PI / 2; o.position.set(cx, y, cz); root.add(o) }
    place(new THREE.ShapeGeometry(outer, 24), mat(0xb4402f), 0.06)
    place(new THREE.ShapeGeometry(inner, 24), mat(night ? 0x3a6f3a : 0x6aa84f), 0.09)
    for (let i = 1; i < 4; i++) { const a = stadium(hx - (lane / 4) * i, hz - (lane / 4) * i); const pts = a.getPoints(48); const ln = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xf8fafc })); ln.rotation.x = -Math.PI / 2; ln.position.set(cx, 0.11, cz); root.add(ln) }
    for (const sx of [-1, 1]) { bx(0.2, 2.4, 0.2, mat(0xf8fafc), cx + sx * (hx - lane - 6), 1.2, cz - 1.8); bx(0.2, 2.4, 0.2, mat(0xf8fafc), cx + sx * (hx - lane - 6), 1.2, cz + 1.8); bx(0.2, 0.2, 3.8, mat(0xf8fafc), cx + sx * (hx - lane - 6), 2.4, cz) }
  }
  for (const [i, c] of SCHOOL_COURTS.entries()) {
    flat({ x0: c.x0 - 3, x1: c.x1 + 3, z0: c.z0 - 3, z1: c.z1 + 3 }, 0x8a9096, 0.07)
    flat(c, 0xc2412d, 0.1)
    const cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2, line = mat(0xf8fafc)
    bx(c.x1 - c.x0, 0.03, 0.12, line, cx, 0.14, c.z0); bx(c.x1 - c.x0, 0.03, 0.12, line, cx, 0.14, c.z1); bx(0.12, 0.03, c.z1 - c.z0, line, c.x0, 0.14, cz); bx(0.12, 0.03, c.z1 - c.z0, line, c.x1, 0.14, cz); bx(0.12, 0.03, c.z1 - c.z0, line, cx, 0.14, cz)
    if (i === 0) { bx(0.06, 1, c.z1 - c.z0 + 2, mat(0x111827), cx, 0.5, cz); for (const sz of [-1, 1]) cyl(0.07, 1.1, mat(0x4b5563), cx, 0.55, cz + sz * ((c.z1 - c.z0) / 2 + 1), 6) }
    else for (const sx of [-1, 1]) { cyl(0.08, 3.4, mat(0x4b5563), cx + sx * ((c.x1 - c.x0) / 2 - 1), 1.7, cz, 6); bx(1.4, 1, 0.08, mat(0xf8fafc), cx + sx * ((c.x1 - c.x0) / 2 - 1.6), 3.4, cz) }
    const fence = mat(0x1f2937, { op: 0.35 })
    bx(c.x1 - c.x0 + 6, 3, 0.05, fence, cx, 1.5, c.z0 - 3); bx(c.x1 - c.x0 + 6, 3, 0.05, fence, cx, 1.5, c.z1 + 3)
  }
  // Eingangstor an der Zufahrt
  {
    const z = -880
    for (const sx of [-1, 1]) bx(1.2, 6, 1.2, mat(0xd6d3cb), sx * 13, 3, z)
    bx(27, 0.8, 1.2, mat(0xd6d3cb), 0, 6.4, z)
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(22, 5.5), new THREE.MeshBasicMaterial({ map: signTex(THREE, 'SCHULE', 'MARTINSFELD') })); sg.position.set(0, 9.4, z); root.add(sg)
    const sg2 = sg.clone(); sg2.rotation.y = Math.PI; sg2.position.z = z - 0.05; root.add(sg2)
    bx(22.5, 5.7, 0.3, mat(0xd6d3cb), 0, 9.4, z - 0.2)
  }

  // Gebäude
  const glass = mat(0x274c6e, { rough: 0.1, metal: 0.6 }), frame = mat(0x4b5563, { metal: 0.5 }), frame0 = mat(0x374151, { metal: 0.5 })
  for (const sb of SCHOOL_BUILDINGS) {
    const r = sb.rect, w = r.x1 - r.x0, d = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, h = sb.h
    const lay = layoutOf(schoolBld(sb))
    if (sb.glass) {
      // Pavillon: Bodenplatte, Glasfronten rundum mit Pfosten, Dachplatte
      const pane = mat(0x9bd0ea, { rough: 0.05, metal: 0.3, op: 0.28 })
      bx(w, 0.25, d, mat(0xcfcabd), cx, 0.12, cz)
      bx(w + 0.6, 0.5, d + 0.6, mat(0xb8b2a4), cx, h + 0.25, cz)
      for (const sz of [-1, 1]) bx(w, h - 0.3, 0.08, pane, cx, h / 2 + 0.1, cz + sz * d / 2)
      for (const sx of [-1, 1]) bx(0.08, h - 0.3, d, pane, cx + sx * w / 2, h / 2 + 0.1, cz)
      const nm = Math.max(2, Math.round(w / 4)), nd = Math.max(2, Math.round(d / 4))
      for (let i = 0; i <= nm; i++) for (const sz of [-1, 1]) bx(0.16, h, 0.16, frame0, r.x0 + (w / nm) * i, h / 2, cz + sz * d / 2)
      for (let i = 1; i < nd; i++) for (const sx of [-1, 1]) bx(0.16, h, 0.16, frame0, cx + sx * w / 2, h / 2, r.z0 + (d / nd) * i)
      for (const sz of [-1, 1]) bx(w, 0.12, 0.2, frame0, cx, 1.1, cz + sz * d / 2)
    } else {
      bx(w, h, d, mat(sb.roof === 'white' ? 0xf1efe9 : 0xe8e4da), cx, h / 2, cz)
      bx(w + 0.6, 0.5, d + 0.6, mat(0xb8b2a4), cx, h + 0.25, cz)
    }
    // Fensterbänder je Etage
    const fl = sb.glass ? 0 : sb.hall ? 1 : lay.floors
    for (let f = 0; f < fl; f++) {
      const y = sb.hall ? h * 0.62 : f * lay.fh + 2.1, hh = sb.hall ? 2.6 : 1.7
      for (const sz of [-1, 1]) bx(w - 4, hh, 0.1, glass, cx, y, cz + sz * (d / 2 + 0.03))
      for (const sx of [-1, 1]) bx(0.1, hh, d - 4, glass, cx + sx * (w / 2 + 0.03), y, cz)
      for (let i = 1; i < Math.floor(w / 8); i++) for (const sz of [-1, 1]) bx(0.3, hh + 0.1, 0.16, frame, r.x0 + (w / Math.floor(w / 8)) * i, y, cz + sz * (d / 2 + 0.04))
    }
    // Dach
    const top = h + 0.5
    if (sb.roof === 'green') {
      bx(w - 0.4, 0.35, d - 0.4, mat(0x5d8f3a), cx, top + 0.1, cz)
      for (let i = 0; i < 10; i++) { const pw = 6 + hashN(i, cx) * 14, pd = 5 + hashN(i, cz) * 10; bx(pw, 0.05, pd, mat(hashN(i, w) > 0.5 ? 0x6c9f45 : 0x4e7d32), r.x0 + pw / 2 + hashN(i, 3 + cx) * (w - pw), top + 0.3, r.z0 + pd / 2 + hashN(i, 4 + cz) * (d - pd)) }
      if (sb.id === 'square') {
        const sx = cx, sz = cz, S = 20
        bx(S + 1, 0.5, S + 1, frame, sx, top + 0.35, sz)
        for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bx(S / 2 - 0.5, 0.2, S / 2 - 0.5, mat(0x9bd0ea, { rough: 0.05, metal: 0.3, op: 0.7 }), sx + ox * S / 4, top + 0.7, sz + oz * S / 4)
        bx(0.5, 0.35, S, frame, sx, top + 0.75, sz); bx(S, 0.35, 0.5, frame, sx, top + 0.75, sz)
      } else bx(14, 0.25, 8, mat(0x9bd0ea, { rough: 0.05, metal: 0.3, op: 0.7 }), cx, top + 0.45, cz)
    } else if (sb.roof === 'white') {
      bx(w - 0.4, 0.3, d - 0.4, mat(0xf8fafc), cx, top + 0.1, cz)
      for (let i = 0; i < 4; i++) bx(3, 1.4, 3, mat(0xcbd5e1, { metal: 0.4 }), r.x0 + 15 + i * 24, top + 1, cz)
      for (let i = 0; i < 5; i++) bx(1.2, 0.08, d - 10, mat(0xe2e8f0), r.x0 + 10 + i * 20, top + 0.3, cz)
    } else {
      bx(w - 0.4, 0.35, d - 0.4, mat(0x6b7280), cx, top + 0.1, cz)
      // Solarzellen in Reihen und langes Glas-Oberlicht
      for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) bx(w / 12, 0.1, 3.2, mat(0x1e3a8a, { rough: 0.2, metal: 0.6 }), r.x0 + 8 + i * (w / 11), top + 0.9, r.z0 + 7 + row * 6.5, 0, -0.45)
      bx(w * 0.35, 0.3, 7, mat(0x9bd0ea, { rough: 0.05, metal: 0.3, op: 0.7 }), r.x0 + w * 0.78, top + 0.5, cz)
      for (let i = 0; i < 6; i++) bx(0.25, 0.4, 7.2, frame, r.x0 + w * 0.6 + i * (w * 0.07), top + 0.55, cz)
    }
    // Eingang mit Vordach und Schild
    const dr = lay.door
    const nx = dr.nx, nz = dr.nz, ry = nx !== 0 ? Math.PI / 2 : 0
    bx(4, 3.2, 0.2, mat(0x1f2937), dr.x + nx * 0.1, 1.6, dr.z + nz * 0.1, ry)
    bx(7, 0.3, 4, mat(0x4b5563), dr.x + nx * 2, 3.7, dr.z + nz * 2, ry)
    const sgn = new THREE.Mesh(new THREE.PlaneGeometry(sb.glass ? 6 : 9, sb.glass ? 1.5 : 2.2), new THREE.MeshBasicMaterial({ map: signTex(THREE, sb.hall ? 'TURNHALLE' : sb.name.toUpperCase(), 'Schule Martinsfeld') }))
    sgn.position.set(dr.x + nx * 0.3, sb.glass ? h + 1.6 : h - 1.2, dr.z + nz * 0.3); sgn.rotation.y = nx === 1 ? Math.PI / 2 : nx === -1 ? -Math.PI / 2 : nz === -1 ? Math.PI : 0; root.add(sgn)
  }

  // Klassenzimmer-Einrichtung (Tafel, Lehrerpult, Tische, Stühle) – nur im Innenraum zu sehen, instanziert
  const rooms = classrooms()
  const desks: Array<[number, number, number, number, number, number]> = [] // x,y,z,sx,sy,sz
  const boards: Array<[number, number, number, number, number, number]> = []
  const seats: Array<[number, number, number, number, number, number]> = []
  for (const rm of rooms) {
    const swap = rm.rot % 2 === 1
    const dirv = (du: number, dv: number) => { // kanonisch → Welt (relativ)
      const p = rm.rot === 0 ? [du, dv] : rm.rot === 1 ? [dv, -du] : rm.rot === 2 ? [-du, -dv] : [-dv, du]
      return p
    }
    const put = (arr: typeof desks, du: number, dv: number, y: number, su: number, sy: number, sv: number) => {
      const [dx, dz] = dirv(du, dv)
      // Mittelpunkt der Zelle: Tafelmitte liegt bei v = +cd/2 - 0.35
      arr.push([rm.x + dx, rm.y + y, rm.z + dz, swap ? sv : su, sy, swap ? su : sv])
    }
    const half = rm.cd / 2
    put(boards, 0, half - 0.3, 1.7, Math.min(8, rm.cw - 3), 1.2, 0.1)
    put(desks, 0, half - 2.3, 0.4, 2.0, 0.8, 0.8) // Lehrerpult
    const cols = Math.max(2, Math.floor((rm.cw - 3) / 2)), rowsN = Math.max(2, Math.floor((rm.cd - 6) / 2.2))
    for (let j = 0; j < rowsN; j++) for (let i = 0; i < cols; i++) {
      const du = (i - (cols - 1) / 2) * 2.0, dv = -half + 2.4 + j * 2.2
      put(desks, du, dv, 0.38, 1.2, 0.76, 0.6)
      put(seats, du, dv - 0.65, 0.22, 0.45, 0.45, 0.45)
    }
  }
  const inst = (list: typeof desks, m: T.Material) => {
    if (!list.length) return
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m, list.length)
    const M = new THREE.Matrix4()
    list.forEach((e, i) => { M.makeScale(e[3], e[4], e[5]); M.setPosition(e[0], e[1], e[2]); im.setMatrixAt(i, M) })
    im.instanceMatrix.needsUpdate = true; root.add(im)
  }
  inst(desks, mat(0xc9a36b)); inst(boards, mat(0x1f4d37)); inst(seats, mat(0x2563eb))
  // Turnhalle: Linien, Körbe, Tribünenbank
  const gb = SCHOOL_BUILDINGS.find((b) => b.hall)!, gr = gb.rect, gcx = (gr.x0 + gr.x1) / 2, gcz = (gr.z0 + gr.z1) / 2
  bx(gr.x1 - gr.x0 - 6, 0.04, gr.z1 - gr.z0 - 6, mat(0xd8a860), gcx, 0.04, gcz)
  bx(gr.x1 - gr.x0 - 10, 0.05, 0.15, mat(0xf8fafc), gcx, 0.08, gcz)
  for (const sx of [-1, 1]) { bx(0.2, 3.2, 0.2, mat(0x4b5563), gcx + sx * 40, 1.6, gcz); bx(0.1, 1.1, 1.8, mat(0xf8fafc), gcx + sx * 40.3, 3.3, gcz) }
}
