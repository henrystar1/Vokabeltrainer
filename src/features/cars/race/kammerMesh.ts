import type * as T from 'three'
import { Batch } from './gfx/meshKit'
import { withSurface } from './gfx/surfaces'
import { makeGunModel } from './gunMesh'
import { GUNS, GUN_ORDER, type GunKind } from './guns'
import { HAUS, KAMMER, SCHRANK } from './villa'
type THREE = typeof T
/** Waffenkammer der Admin-Villa: Lochwände mit Lichtleisten, alle Waffen auf Haltern mit Namensschild, Werkbank, Munitionskisten und eine Stahltür. */
export function baueKammer(THREE: THREE, root: T.Object3D): { zeige: (l: readonly (GunKind | 'baton')[], offen: boolean) => void; tick: (dt: number) => void } {
  const K = KAMMER, Y = HAUS.y0, W = K.x1 - K.x0, D = K.z1 - K.z0, cx = (K.x0 + K.x1) / 2, cz = (K.z0 + K.z1) / 2, S = (c: number, r = 0.6, m = 0, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: c, emissiveIntensity: e })
  const boden = withSurface(THREE, S(0x3a3d42, 0.45, 0, 0.1), 'concrete', { bump: 0.01 }), wand = S(0x4a505a, 0.75, 0.1, 0.3), platte = S(0x8b95a3, 0.5, 0.2, 0.32), stahl = S(0x9aa3ad, 0.3, 0.85), holz = withSurface(THREE, S(0x6e4a2f, 0.6, 0, 0.1), 'wood', { bump: 0.02 }), decke = S(0x202329, 0.9, 0, 0.3), schwarz = S(0x121417, 0.7), gruen = S(0x4c5a3a, 0.8, 0, 0.08), messing = S(0xc79a3f, 0.3, 0.9), licht = new THREE.MeshBasicMaterial({ color: 0xfff3dc }), blau = new THREE.MeshBasicMaterial({ color: 0x5fd0ff })
  const b = new Batch(THREE), g = new THREE.Group(); g.userData.lod = [0, 150, cx, cz]; root.add(g)
  b.box(boden, W, 0.3, D - 0.4, cx, Y - 0.145, cz + 0.2); b.box(decke, W, 0.1, D, cx, K.h - 0.05, cz); b.box(S(0xf1f0ec, 0.8), W + 0.6, 0.3, D + 0.45, cx, K.h + 0.15, cz + 0.2)
  // Innenwände dunkel verkleidet, davor Lochplatten
  b.box(wand, 0.04, K.h - Y, D - 0.2, K.x0 + 0.18, (K.h + Y) / 2, cz); b.box(wand, 0.04, K.h - Y, D - 0.2, K.x1 - 0.18, (K.h + Y) / 2, cz); b.box(wand, W - 0.3, K.h - Y, 0.04, cx, (K.h + Y) / 2, K.z1 - 0.18); for (const [a, c] of [[K.x0, K.t0], [K.t1, K.x1]]) b.box(wand, c - a - 0.2, K.h - Y, 0.04, (a + c) / 2, (K.h + Y) / 2, K.z0 + 0.18)
  const wandplatte = (x: number, z: number, l: number, laengs: boolean) => { b.box(platte, laengs ? 0.05 : l, 1.75, laengs ? l : 0.05, x, Y + 1.65, z); b.box(licht, laengs ? 0.05 : l - 0.2, 0.035, laengs ? l - 0.2 : 0.05, x, Y + 2.62, z); b.box(schwarz, laengs ? 0.3 : l, 0.06, laengs ? l : 0.3, x, Y + 2.68, z); b.box(blau, laengs ? 0.04 : l - 0.2, 0.02, laengs ? l - 0.2 : 0.04, x, Y + 0.74, z) }
  wandplatte(cx, K.z1 - 0.24, W - 1.6, false); wandplatte(K.x0 + 0.24, cz + 0.4, D - 1.8, true); wandplatte(K.x1 - 0.24, cz + 0.4, D - 1.8, true)
  // Unterschränke mit Schubladen
  const schrank = (x: number, z: number, l: number, laengs: boolean, sx: number, sz: number) => { b.box(schwarz, laengs ? 0.48 : l, 0.62, laengs ? l : 0.42, x, Y + 0.33, z); b.box(stahl, laengs ? 0.54 : l + 0.04, 0.04, laengs ? l + 0.04 : 0.48, x, Y + 0.66, z); const n = Math.round(l / 1.1); for (let i = 0; i < n; i++) for (const y of [0.18, 0.46]) { const u = -l / 2 + ((i + 0.5) * l) / n; b.box(platte, laengs ? 0.02 : l / n - 0.08, 0.24, laengs ? l / n - 0.08 : 0.02, x + sx * 0.25 + (laengs ? 0 : u), Y + y, z + sz * 0.22 + (laengs ? u : 0)); b.box(stahl, laengs ? 0.03 : 0.3, 0.025, laengs ? 0.3 : 0.03, x + sx * 0.27 + (laengs ? 0 : u), Y + y + 0.05, z + sz * 0.24 + (laengs ? u : 0)) } }
  schrank(cx, K.z1 - 0.42, W - 1.7, false, 0, -1); schrank(K.x0 + 0.42, cz + 0.4, D - 1.8, true, 1, 0); schrank(K.x1 - 0.42, cz + 0.4, D - 1.8, true, -1, 0)
  // Werkbank mit Matte, Lampe und Munition
  b.box(holz, 3.8, 0.09, 1.3, -1091.5, Y + 0.93, 149.35); for (const x of [-1.75, 1.75]) for (const z of [-0.5, 0.5]) b.box(stahl, 0.09, 0.9, 0.09, -1091.5 + x, Y + 0.45, 149.35 + z); b.box(stahl, 3.5, 0.04, 1, -1091.5, Y + 0.25, 149.35); b.box(schwarz, 1.7, 0.012, 0.8, -1091.9, Y + 0.982, 149.35); for (let i = 0; i < 3; i++) { b.box(gruen, 0.46, 0.28, 0.32, -1092.7 + i * 0.7, Y + 0.41, 149.35); b.box(messing, 0.12, 0.05, 0.02, -1092.7 + i * 0.7, Y + 0.45, 149.18) } for (let i = 0; i < 14; i++) b.cyl(messing, 0.012, 0.012, 0.07, -1090.3 + (i % 7) * 0.05, Y + 1.01, 149.1 + Math.floor(i / 7) * 0.07, 8)
  for (const z of [147, 149.4, 151.8]) for (const x of [-1095, -1091.5, -1088]) { b.box(stahl, 1.5, 0.05, 0.16, x, K.h - 0.13, z); b.box(licht, 1.4, 0.03, 0.1, x, K.h - 0.165, z) }
  // Türrahmen aus Stahl, Tür steht offen
  for (const x of [K.t0 - 0.06, K.t1 + 0.06]) b.box(stahl, 0.16, 3, 0.56, x, Y + 1.35, K.z0); b.box(stahl, K.t1 - K.t0 + 0.28, 0.2, 0.56, (K.t0 + K.t1) / 2, 2.95, K.z0); b.box(platte, 0.12, 2.55, 1.4, K.t0 + 0.02, Y + 1.28, K.z0 + 1); for (const y of [0.5, 1.28, 2.06]) b.cyl(stahl, 0.05, 0.05, 1.2, K.t0 + 0.11, Y + y, K.z0 + 1, 12, Math.PI / 2); b.geo(new THREE.TorusGeometry(0.2, 0.025, 8, 24).rotateY(Math.PI / 2), stahl, K.t0 + 0.17, Y + 1.28, K.z0 + 1)
  b.build(g)
  // Waffen an den Wänden: jede Sorte, dazu ein Schild
  const schild = (t: string): T.MeshBasicMaterial => { const c = document.createElement('canvas'); c.width = 256; c.height = 40; const x = c.getContext('2d')!; x.fillStyle = '#0d1117'; x.fillRect(0, 0, 256, 40); x.fillStyle = '#e8edf4'; x.font = '600 24px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 128, 21); const q = new THREE.CanvasTexture(c); q.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: q }) }
  const haeng = (k: (typeof GUN_ORDER)[number], x: number, y: number, z: number, ry: number, name: boolean) => {
    // auf 1,1 m begrenzen und mit der Mitte an den Halter hängen; der Lauf zeigt zur Seite
    const m = makeGunModel(THREE, k), bx = new THREE.Box3().setFromObject(m), s = bx.getSize(new THREE.Vector3()), c = bx.getCenter(new THREE.Vector3()), f = Math.min(1.9, 1.75 / Math.max(s.x, s.z)), h = new THREE.Group(); m.position.sub(c); h.add(m); m.rotation.y = 0; const q = new THREE.Group(); h.rotation.y = s.z > s.x ? Math.PI / 2 : 0; h.scale.setScalar(f); q.add(h); q.position.set(x, y, z); q.rotation.y = ry; g.add(q)
    if (name) { const t = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.17), schild(GUNS[k].name)); t.position.set(x - Math.sin(ry) * -0.04, y - 0.33, z - Math.cos(ry) * -0.04); t.rotation.y = ry; g.add(t) }
  }
  GUN_ORDER.forEach((k, i) => haeng(k, K.x0 + 1.9 + (i % 5) * 2.3 + (i > 4 ? 1.15 : 0), Y + (i < 5 ? 2.2 : 1.35), K.z1 - 0.32, Math.PI, true))
  for (const [s, ry] of [[-1, Math.PI / 2], [1, -Math.PI / 2]] as const) for (let i = 0; i < 6; i++) haeng((s < 0 ? (['rifle', 'smg', 'shotgun'] as const) : (['sniper', 'scout', 'pistol'] as const))[i % 3], s < 0 ? K.x0 + 0.33 : K.x1 - 0.33, Y + (i < 3 ? 2.15 : 1.4), 147.4 + (i % 3) * 2.1, ry, false)
  // ── Waffenschrank: Stahlkorpus mit Licht, Glastüren und zehn Fächern; es liegt nur drin, was man abgelegt hat ──
  const C = SCHRANK, k = new THREE.Group(), c = new Batch(THREE); k.position.set(C.x, C.y, C.z); g.add(k); const hw = C.w / 2, hd = C.d / 2
  c.box(schwarz, C.w, 0.12, C.d, 0, 0.06, 0); c.box(stahl, C.w, 0.06, C.d, 0, C.h - 0.03, 0); c.box(platte, C.w, C.h, 0.04, 0, C.h / 2, -hd + 0.02); for (const s of [-1, 0, 1]) c.box(s ? stahl : schwarz, 0.05, C.h, s ? C.d : C.d - 0.1, s * (hw - 0.025), C.h / 2, s ? 0 : -0.05)
  for (let i = 0; i < 5; i++) { const y = 0.14 + i * 0.435; c.box(platte, C.w - 0.1, 0.025, C.d - 0.12, 0, y, -0.04); c.box(licht, C.w - 0.2, 0.018, 0.03, 0, y + 0.4, hd - 0.12) } c.box(blau, C.w - 0.1, 0.02, 0.02, 0, C.h - 0.075, hd); c.build(k)
  const tafel = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.235), schild('WAFFENSCHRANK')); tafel.position.set(0, C.h + 0.16, -hd + 0.06); k.add(tafel)
  const glas = new THREE.MeshStandardMaterial({ color: 0x9fd0e6, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.2, depthWrite: false })
  const tueren = [-1, 1].map((s) => { const t = new THREE.Group(), q = new Batch(THREE), w = hw - 0.01; for (const y of [0.16, C.h - 0.1]) q.box(stahl, w, 0.07, 0.035, -s * w / 2, y, 0); for (const x of [0.03, w - 0.03]) q.box(stahl, 0.06, C.h - 0.2, 0.035, -s * x, C.h / 2 + 0.03, 0); q.box(messing, 0.03, 0.3, 0.05, -s * (w - 0.05), 1.15, 0.035); q.build(t); const m = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, C.h - 0.3), glas); m.position.set(-s * w / 2, C.h / 2 + 0.03, 0); t.add(m); t.position.set(s * hw, 0, hd + 0.02); k.add(t); return { t, s } })
  const fach = new Map<GunKind | 'baton', T.Object3D>(), platz = [...GUN_ORDER, 'baton' as const]
  const lege = (a: GunKind | 'baton', i: number) => {
    const o = new THREE.Group(); let m: T.Object3D
    if (a === 'baton') { m = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.6, 12).rotateZ(Math.PI / 2), schwarz) } else m = makeGunModel(THREE, a)
    const bx = new THREE.Box3().setFromObject(m), s = bx.getSize(new THREE.Vector3()), mi = bx.getCenter(new THREE.Vector3()), f = Math.min(1, (hw - 0.22) / Math.max(s.x, s.z), 0.33 / s.y); m.position.sub(mi); const h = new THREE.Group(); h.add(m); h.rotation.y = s.z > s.x ? Math.PI / 2 : 0; h.scale.setScalar(f); o.add(h); o.position.set((i % 2 ? 1 : -1) * hw / 2, 0.16 + (4 - Math.floor(i / 2)) * 0.435 + (s.y * f) / 2, 0); k.add(o); fach.set(a, o); return o
  }
  let auf = 0, soll = 0
  return {
    zeige: (l, offen) => { soll = offen ? 1 : 0; platz.forEach((a, i) => { const da = l.includes(a), o = fach.get(a) ?? (da ? lege(a, i) : null); if (o) o.visible = da }) },
    tick: (dt) => { if (auf === soll) return; auf = soll > auf ? Math.min(1, auf + dt * 2.6) : Math.max(0, auf - dt * 2.6); const e = auf * auf * (3 - 2 * auf); for (const { t, s } of tueren) t.rotation.y = s * e * 1.75 },
  }
}
