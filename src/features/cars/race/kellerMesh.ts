import type * as T from 'three'
import { GEHEIM, HAUS } from './villa'
import { KELLER as K, K_LASER, LUKE, kStand, laserAn } from './keller'
import { hillH } from './mountains'
import { baueKammer } from './kernKammer'
import { Batch } from './gfx/meshKit'
import { withSurface } from './gfx/surfaces'
import { makeFurnKit } from './furnMesh'
type THREE = typeof T
export interface KellerBau { tick: (dt: number, sec: number, s: { alarm: boolean; da: boolean; lift: number; liftUnten: number; fahrt: number; frei: boolean }) => void; kern: T.Group; dispose: () => void }
/** Aussehen des geheimen Bunkers: alles leuchtet selbst, es gibt keine zusätzlichen Lichtquellen */
export function baueKeller(THREE: THREE, scene: T.Scene): KellerBau {
  const oben = new THREE.Group(), root = new THREE.Group(), X = K.x, U = K.y; root.name = 'Keller'; oben.name = 'Geheimlift'; root.position.y = U; scene.add(root, oben)
  root.userData.wenn = (x: number, y: number) => x < -1000 && y < -1; oben.userData.fern = [-1100, 160, 260]
  const S = (c: number, r = 0.6, m = 0, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e }), L = (c: number) => new THREE.MeshBasicMaterial({ color: c })
  const beton = withSurface(THREE, S(0x5a6068, 0.9, 0, 0x1a1c20), 'concrete', { scale: 3, bump: 0.02 }), boden = withSurface(THREE, S(0x2b3037, 0.35, 0.3, 0x0c0e11), 'concrete', { scale: 2, bump: 0.01 }), stahl = S(0x7d868f, 0.35, 0.75, 0x15181b), dunkel = S(0x15181d, 0.5, 0.5, 0x050607), gelb = S(0xe5b012, 0.5, 0.1, 0x2a2004), kabel = S(0x0c0d10, 0.6, 0.2), weiss = L(0xdff3ff), streifen = L(0x35d6ff), rot = L(0xff2a1c), gruen = L(0x2dff86)
  const b = new Batch(THREE), wand = (x0: number, x1: number, z0: number, z1: number, h: number) => { b.box(boden, x1 - x0, 0.2, z1 - z0, (x0 + x1) / 2, -0.1, (z0 + z1) / 2); b.box(beton, x1 - x0, 0.2, z1 - z0, (x0 + x1) / 2, h + 0.1, (z0 + z1) / 2) }, mitte = (K.t + K.k1) / 2
  // Gang und Fluchttunnel
  for (const [z0, z1, w, h] of [[K.l1 + 0.1, K.t, 1.7, 3], [K.k1, K.f1, 1.4, 2.9]] as const) {
    wand(X - w, X + w, z0, z1, h); for (const s of [-1, 1]) { b.box(beton, 0.3, h, z1 - z0, X + s * (w + 0.15), h / 2, (z0 + z1) / 2); b.box(streifen, 0.03, 0.05, z1 - z0, X + s * (w - 0.02), 0.25, (z0 + z1) / 2); for (const y of [2.3, 2.45]) b.box(kabel, 0.07, 0.07, z1 - z0, X + s * (w - 0.06), y, (z0 + z1) / 2) }
    for (let z = z0 + 2.5; z < z1 - 0.5; z += 5) { b.box(stahl, 0.16, h, 0.35, X - w + 0.06, h / 2, z); b.box(stahl, 0.16, h, 0.35, X + w - 0.06, h / 2, z); b.box(stahl, w * 2, 0.16, 0.35, X, h - 0.07, z); b.box(weiss, 0.9, 0.04, 0.16, X, h - 0.03, z + 2.5) }
  }
  // Kammer
  wand(X - K.kw, X + K.kw, K.t, K.k1, K.kh); for (const s of [-1, 1]) { b.box(beton, 0.4, K.kh, K.k1 - K.t, X + s * (K.kw + 0.2), K.kh / 2, mitte); 
    for (const [z, w, h] of [[K.t, 1.25, 2.7], [K.k1, 0.95, 2.6]] as const) { const br = K.kw - w; b.box(beton, br, K.kh, 0.6, X + s * (w + br / 2), K.kh / 2, z); if (s > 0) b.box(beton, w * 2, K.kh - h, 0.6, X, h + (K.kh - h) / 2, z) }
  }
  // Leiter am Ende
  for (const s of [-1, 1]) b.box(stahl, 0.07, 3, 0.07, X + s * 0.3, 1.5, K.f1 - 0.25); for (let i = 0; i < 9; i++) b.box(stahl, 0.6, 0.05, 0.05, X, 0.3 + i * 0.32, K.f1 - 0.25); b.box(beton, 3, 3, 0.3, X, 1.5, K.f1 + 0.1); b.box(gruen, 0.9, 0.3, 0.04, X, 2.5, K.f1 - 0.3)
  for (const o of b.build(root)) o.receiveShadow = false
  // Lichtstreifen, die bei Alarm rot blinken
  // Lift: gleiche Kabine oben und unten, wandernde Lichter zeigen die Fahrt
  const cz = (H1() + GEHEIM.z1) / 2; function H1() { return HAUS.z1 }
  const kabine = (eltern: T.Object3D, y: number, vorn: 1 | -1) => {
    const g = new THREE.Group(), q = new Batch(THREE), W = GEHEIM.x1 - GEHEIM.x0 - 0.04, D = GEHEIM.z1 - HAUS.z1; g.position.set(X, y, cz); q.box(boden, W, 0.06, D, 0, 0.0, 0); q.box(stahl, W, 0.08, D, 0, 2.95, 0); q.box(weiss, W * 0.7, 0.03, D * 0.6, 0, 2.9, 0); for (const s of [-1, 1]) q.box(stahl, W / 2 - 0.01, 2.85, 0.07, (s * W) / 4, 1.46, -vorn * (D / 2 - 0.05)); for (const s of [-1, 1]) { q.box(stahl, 0.05, 2.9, D, s * (W / 2 - 0.03), 1.47, 0); q.box(dunkel, 0.06, 0.08, D - 0.4, s * (W / 2 - 0.1), 1, 0) } q.box(dunkel, 0.05, 0.5, 0.3, W / 2 - 0.08, 1.45, 0); q.box(gruen, 0.02, 0.08, 0.08, W / 2 - 0.12, 1.55, 0); q.box(streifen, 0.02, 0.08, 0.08, W / 2 - 0.12, 1.4, 0); q.build(g)
    const licht = [0, 1, 2].map(() => { const m = new THREE.Group(); for (const s of [-1, 1]) { const k = new THREE.Mesh(new THREE.BoxGeometry(W - 0.12, 0.1, 0.02), streifen); k.position.z = s * (D / 2 - 0.1); m.add(k) } m.visible = false; g.add(m); return m })
    const tuer = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(W / 2, 2.85, 0.07), stahl); m.position.set((s * W) / 4, 1.46, vorn * (D / 2 - 0.05)); g.add(m); return m }); eltern.add(g); return { licht, tuer, W }
  }
  const kO = kabine(oben, HAUS.y0 + 0.01, -1), /* Durchgangs-Lift: oben Tür zur Villa (−z), unten zum Gang (+z); beide Enden sehen gleich aus, damit man den Wechsel nicht merkt */ kU = kabine(root, 0.01, 1), ob = new Batch(THREE); ob.box(S(0xf1f0ec, 0.8), GEHEIM.x1 - GEHEIM.x0 + 1, 0.25, GEHEIM.z1 - HAUS.z1 + 0.7, X, 3.42, cz + 0.15)
  // Luke im Wald
  const ly = hillH(LUKE.x, LUKE.z); ob.cyl(beton, 1.3, 1.2, 0.9, LUKE.x, ly + 0.05, LUKE.z, 26); ob.build(oben); const luke = new THREE.Group(); { const q = new Batch(THREE); q.cyl(stahl, 1.05, 1.05, 0.12, 0, 0, 1, 26); q.geo(new THREE.TorusGeometry(0.3, 0.04, 8, 24), gelb, 0, 0.16, 1, 0, Math.PI / 2); q.build(luke) } luke.position.set(LUKE.x, ly + 0.56, LUKE.z - 1); oben.add(luke)
  // Weinregal als Geheimtür
  const regal = new THREE.Group(), kit = makeFurnKit(THREE); for (const s of [-1, 1]) { const w = kit.build('wine', 1.55, 0.55, 2.7); w.position.set(s * 0.8, 0, 0); w.rotation.y = Math.PI; regal.add(w) } regal.position.set(X, HAUS.y0 + 0.01, HAUS.z1 - 0.5); oben.add(regal)
  // Tresortür, Fluchttür
  const tresor = new THREE.Group(); { const q = new Batch(THREE); q.cyl(stahl, 1.45, 1.45, 0.4, 0, 0, 0, 48, Math.PI / 2); q.cyl(dunkel, 1.1, 1.1, 0.46, 0, 0, 0, 40, Math.PI / 2); for (let i = 0; i < 12; i++) q.cyl(stahl, 0.09, 0.09, 0.56, Math.cos(i * 0.5236) * 1.27, Math.sin(i * 0.5236) * 1.27, 0, 12, Math.PI / 2); q.geo(new THREE.TorusGeometry(0.5, 0.06, 10, 36), gelb, 0, 0, -0.32); for (let i = 0; i < 3; i++) q.box(gelb, 1, 0.07, 0.07, 0, 0, -0.32, 0, 0, i * 1.0472); q.geo(new THREE.TorusGeometry(0.9, 0.03, 8, 40), streifen, 0, 0, -0.24); q.build(tresor) } tresor.position.set(X, 1.35, K.t - 0.3); root.add(tresor)
  const flucht = new THREE.Mesh(new THREE.BoxGeometry(1.95, 2.6, 0.2), gelb); flucht.position.set(X, 1.3, K.k1 - 0.2); root.add(flucht)
  const kammer = baueKammer(THREE, root), kern = kammer.kern
  // Laserschranken: je vier Strahlen
  const las = K_LASER.map((l) => { const g = new THREE.Group(), q = new Batch(THREE); for (const y of [0.35, 0.85, 1.35, 1.85, 2.35]) q.cyl(rot, 0.018, 0.018, 3.4, X, y, l.z, 6, 0, Math.PI / 2); q.build(g); root.add(g); const r = new Batch(THREE); for (const s of [-1, 1]) r.box(dunkel, 0.14, 2.7, 0.2, X + s * 1.62, 1.35, l.z); r.build(root); return g })
  const blau = new THREE.Color(0x35d6ff), alarmF = new THREE.Color(0xff2412)
  return {
    kern, dispose: () => { scene.remove(root, oben); kStand.regal = kStand.tresor = kStand.flucht = 0 },
    tick(dt, sec, s) {
      void dt; regal.position.x = X - 3.3 * kStand.regal; for (const [k, v] of [[kO, s.lift], [kU, s.liftUnten]] as const) { k.tuer.forEach((t, i) => (t.position.x = (i ? 1 : -1) * k.W * (0.25 + 0.235 * v))); k.licht.forEach((m, i) => { m.visible = s.fahrt !== 0; m.position.y = ((((sec * 1.9 * s.fahrt + i / 3) % 1) + 1) % 1) * 2.8 + 0.05 }) }
      tresor.rotation.set(0, 0, 0); const t = kStand.tresor; tresor.position.x = X - Math.max(0, t * 1.6 - 0.6) * 3; tresor.rotation.z = t * 4; tresor.position.z = K.t - 0.3 - Math.min(0.35, t); tresor.visible = t < 0.98; flucht.position.y = 1.3 + 2.55 * kStand.flucht
      streifen.color.copy(s.alarm && Math.sin(sec * 9) > 0 ? alarmF : blau); las.forEach((g, i) => (g.visible = !s.frei && laserAn(i, sec))); luke.rotation.x = -1.5 * kStand.flucht
      kammer.tick(sec, s)
    },
  }
}
