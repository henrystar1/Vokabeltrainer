import type * as T from 'three'
import { Batch, setShadow } from './gfx/meshKit'
import { withSurface } from './gfx/surfaces'
import { baueHammer } from './mineMesh'
import { reach } from './gunMesh'
import { LADEN, zeug, type ZeugId } from './werkzeug'
type THREE = typeof T
type G = T.Group
/** Werkzeuge in der Hand (Hammer und Meißel, Spitzhacke, drei Bohrer) und der Bergladen. */
const S = (THREE: THREE) => (c: number, r = 0.5, m = 0.2, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e })
/** Hammer: Griff unten im Ursprung, Kopf oben */
const hammer = (THREE: THREE): G => { const g = new THREE.Group(), b = new Batch(THREE), s = S(THREE), holz = s(0x8a5a32, 0.8, 0), stahl = s(0x7d868e, 0.3, 0.85); b.geo(new THREE.CylinderGeometry(0.014, 0.018, 0.34, 10), holz, 0, 0.1, 0).box(stahl, 0.055, 0.055, 0.15, 0, 0.28, 0).cyl(stahl, 0.034, 0.034, 0.02, 0, 0.28, 0.08, 14, Math.PI / 2).cyl(stahl, 0.034, 0.034, 0.02, 0, 0.28, -0.08, 14, Math.PI / 2); b.build(g); return g }
/** Meißel: zeigt nach +z, Schlagfläche hinten */
const meissel = (THREE: THREE): G => { const g = new THREE.Group(), b = new Batch(THREE), s = S(THREE), stahl = s(0x9aa3ab, 0.28, 0.9); b.cyl(stahl, 0.014, 0.014, 0.26, 0, 0, 0, 8, Math.PI / 2).cyl(stahl, 0.02, 0.02, 0.02, 0, 0, -0.13, 12, Math.PI / 2).geo(new THREE.ConeGeometry(0.016, 0.07, 4).rotateX(Math.PI / 2), stahl, 0, 0, 0.16).geo(new THREE.TorusGeometry(0.034, 0.009, 8, 18), s(0xd0471e, 0.7, 0), 0, 0, -0.085); b.build(g); return g }
/** Spitzhacke: Griff entlang y, unteres Ende im Ursprung */
const hacke = (THREE: THREE): G => { const g = new THREE.Group(), b = new Batch(THREE), s = S(THREE), stahl = s(0x6f7880, 0.32, 0.85); b.geo(new THREE.CylinderGeometry(0.017, 0.022, 0.86, 10), s(0x8a5a32, 0.8, 0), 0, 0.4, 0).box(stahl, 0.05, 0.07, 0.09, 0, 0.8, 0); for (const v of [-1, 1]) { b.geo(new THREE.CylinderGeometry(0.012, 0.028, 0.2, 7).rotateX(v * (Math.PI / 2 + 0.12)), stahl, 0, 0.79, v * 0.13).geo(new THREE.ConeGeometry(0.0125, 0.15, 7).rotateX(v * (Math.PI / 2 + 0.32)), stahl, 0, 0.752, v * 0.295) } b.build(g); return g }
const bohrer = (THREE: THREE, art: ZeugId): { g: G; meissel: T.Object3D } => { const h = baueHammer(THREE); if (art === 'bohrer') return h; const ton = art === 'pressluft' ? 0xc8281e : 0x1d74c9, g = h.g; g.traverse((o) => { const m = (o as T.Mesh).material as T.MeshStandardMaterial | undefined; if (m?.color?.getHex() === 0xf2a900) m.color.setHex(ton) }); if (art === 'pressluft') g.scale.set(1.18, 1.18, 1.06); else { const b = new Batch(THREE), s = S(THREE), dia = s(0x9fe8ff, 0.05, 0.1, 0x1b6a86), q = new THREE.Group(); b.geo(new THREE.ConeGeometry(0.06, 0.15, 8).rotateX(Math.PI / 2), s(0x59636c, 0.3, 0.9), 0, 0, 0.42); for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.055 * (1 - i / 16); b.geo(new THREE.OctahedronGeometry(0.014), dia, Math.sin(a) * r, Math.cos(a) * r, 0.36 + i * 0.0095) } b.build(q); h.meissel.add(q); g.scale.setScalar(1.08) } return h }
export interface HandZeug { /** weglegen */ aus: () => void; /** Haltung: `an` = arbeitet gerade, `neig` = Winkel nach oben (rad); liefert true beim Aufschlag */ halte: (m: T.Group, an: boolean, neig: number) => boolean }
export function makeHandZeug(THREE: THREE): HandZeug {
  const da = new Map<ZeugId, { g: G; meissel: T.Object3D }>(), v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), hebel = new THREE.Vector3(0, 1, 0); let schlagN = -1
  const hol = (id: ZeugId) => { let w = da.get(id); if (!w) { if (id === 'meissel') { const g = new THREE.Group(), m = meissel(THREE), h = hammer(THREE); g.add(m, h); w = { g, meissel: m } } else if (id === 'hacke') { const g = new THREE.Group(), h = hacke(THREE); g.add(h); w = { g, meissel: h } } else w = bohrer(THREE, id); w.g.visible = false; da.set(id, w) } return w }
  const aus = () => { for (const w of da.values()) w.g.visible = false }
  return { aus, halte: (m, an, neig) => {
    aus(); const inner = (m.children[0] as T.Group | undefined) ?? m, u = m.userData as { armL?: T.Object3D; armR?: T.Object3D; elbowL?: T.Object3D; elbowR?: T.Object3D; ik?: boolean }; if (!u.armL || !u.armR) return false
    const id = zeug().id, w = hol(id), g = w.g, t = performance.now() / 1000; if (g.parent !== inner) inner.add(g); g.visible = true; let R: T.Vector3, L: T.Vector3, treffer = false
    if (id === 'meissel' || id === 'hacke') {
      // Ausholen langsam, Schlag schnell
      const T0 = id === 'meissel' ? 0.52 : 0.78, ph = (t / T0) % 1, k = an ? (ph < 0.62 ? 1 - Math.cos((ph / 0.62) * Math.PI * 0.5) : Math.max(0, 1 - ((ph - 0.62) / 0.16) ** 2)) : 0, n = Math.floor(t / T0 + 0.22); treffer = an && n !== schlagN; schlagN = n; g.position.set(0, 0, 0); g.rotation.set(0, 0, 0)
      if (id === 'meissel') {
        const ham = g.children[1]; if (an) { const M = v3(0.03, 1.27 + neig * 0.28, 0.5); w.meissel.position.copy(M); w.meissel.rotation.set(-neig, -0.06, 0, 'YXZ'); w.meissel.position.z += treffer ? 0.012 : 0; L = M.clone().add(v3(0.02, -0.02, -0.03)); const ziel = M.clone().add(v3(0, 0, -0.16)), a = 0.35 + k * 1.5, r = 0.28; ham.position.set(ziel.x - 0.16, ziel.y - Math.cos(1.45 - a) * r * 0.55 + k * 0.1, ziel.z - 0.09 - k * 0.12); ham.quaternion.setFromUnitVectors(hebel, v3(0.42, Math.cos(1.2 - k * 1.1), Math.sin(1.2 - k * 1.5)).normalize()); R = ham.position.clone() }
        else { w.meissel.position.set(0.22, 0.86, 0.12); w.meissel.rotation.set(0.9, 0, 0); ham.position.set(-0.24, 0.84, 0.12); ham.quaternion.setFromUnitVectors(hebel, v3(-0.1, -0.35, 0.9).normalize()); L = w.meissel.position.clone(); R = ham.position.clone() }
      } else { const p = g.children[0]; if (an) { const q = 1 - k; p.position.set(-0.06, 1.02 + k * 0.16 + neig * 0.2, 0.3 - k * 0.06); p.quaternion.setFromUnitVectors(hebel, v3(0.05, Math.sin(0.25 + neig * 0.6 + k * 1.75), Math.cos(0.25 + neig * 0.6 + k * 1.75)).normalize()); void q } else { p.position.set(-0.2, 0.9, 0.2); p.quaternion.setFromUnitVectors(hebel, v3(0.5, 0.75, 0.25).normalize()) } R = v3(0, 0.08, 0).applyQuaternion(p.quaternion).add(p.position); L = v3(0, 0.46, 0).applyQuaternion(p.quaternion).add(p.position) }
    } else {
      const r = an ? Math.sin(t * 95) * 0.012 : 0; g.position.set(-0.1, an ? 1.16 + r * 0.5 + neig * 0.12 : 0.98, an ? 0.34 + r : 0.26); g.rotation.set(an ? -neig : 0.55, an ? 0.04 : 0.5, 0, 'YXZ'); w.meissel.position.z = 0.76 + (an ? 0.035 * Math.sin(t * 120) : 0); w.meissel.rotation.z = an ? t * 30 : 0
      const P = (x: number, y: number, z: number) => v3(x, y, z).multiply(g.scale).applyEuler(g.rotation).add(g.position); R = P(0, 0, -0.03); L = P(0.15, 0.045, 0.56)
    }
    reach(u.armR, u.elbowR, R, -1); reach(u.armL, u.elbowL, L, 1); u.ik = true; return treffer
  } }
}
/** Bergladen: Holzbude mit Theke nach Westen, Werkzeugwand, Lampen und Schild */
export function baueLaden(THREE: THREE, scene: T.Scene): { g: G; dispose: () => void } {
  const g = new THREE.Group(), b = new Batch(THREE), s = S(THREE), holz = withSurface(THREE, s(0x8a6240, 0.88, 0), 'wood', { bump: 0.03 }), dunkel = withSurface(THREE, s(0x4c3320, 0.9, 0), 'wood', { bump: 0.03 }), dach = withSurface(THREE, s(0x5a4636, 0.95, 0), 'wood', { bump: 0.05 }), stahl = s(0x8d969e, 0.35, 0.8), licht = new THREE.MeshBasicMaterial({ color: 0xffd48a, toneMapped: false }), rot = s(0xb3261e, 0.6, 0), gelb = s(0xf0b000, 0.5, 0)
  const X0 = LADEN.x0, X1 = LADEN.x1, Z0 = LADEN.z0, Z1 = LADEN.z1, mz = LADEN.z, lx = X1 - X0, lz = Z1 - Z0; g.name = 'Bergladen'; g.userData.fern = [LADEN.x, LADEN.z, 420]
  b.box(dunkel, lx + 0.3, 0.14, lz + 0.3, (X0 + X1) / 2, 0.05, mz); for (const x of [X0, X1]) for (const z of [Z0, Z1]) b.box(dunkel, 0.22, 3.1, 0.22, x, 1.55, z); b.box(holz, 0.12, 2.9, lz, X1, 1.5, mz); for (const z of [Z0, Z1]) b.box(holz, lx, 2.9, 0.12, (X0 + X1) / 2, 1.5, z)
  // Theke vorn, Werkzeugwand hinten, Regale
  b.box(holz, 0.5, 0.92, lz - 0.2, X0 + 0.1, 0.52, mz).box(dunkel, 0.72, 0.07, lz, X0 + 0.06, 1.01, mz); for (let i = 0; i < 7; i++) b.box(dunkel, 0.03, 0.8, 0.05, X0 - 0.16, 0.52, Z0 + 0.4 + i * 0.77); for (const y of [0.9, 1.7]) for (const z of [Z0 + 0.35, Z1 - 0.35]) b.box(dunkel, lx - 1.4, 0.05, 0.4, X1 - (lx - 1.4) / 2 - 0.1, y, z)
  for (let i = 0; i < 5; i++) { b.geo(new THREE.SphereGeometry(0.15, 16, 9, 0, 6.3, 0, 1.6), [gelb, rot, gelb, stahl, gelb][i], X1 - 0.5 - i * 0.55, 1.73, Z0 + 0.35); b.cyl([gelb, rot, gelb, stahl, gelb][i], 0.19, 0.19, 0.02, X1 - 0.5 - i * 0.55, 1.735, Z0 + 0.35, 18); b.box(i % 2 ? rot : dunkel, 0.34, 0.42, 0.26, X1 - 0.5 - i * 0.55, 1.12, Z1 - 0.35); b.cyl(stahl, 0.07, 0.08, 0.2, X1 - 0.5 - i * 0.55, 1.83, Z1 - 0.35, 12); b.geo(new THREE.SphereGeometry(0.05, 10, 8), licht, X1 - 0.5 - i * 0.55, 1.84, Z1 - 0.35) }
  // Satteldach mit Überstand
  for (const v of [-1, 1]) b.geo(new THREE.BoxGeometry(lx + 1.5, 0.12, lz / 2 + 0.85), dach, (X0 + X1) / 2 - 0.3, 3.55, mz + v * (lz / 4 + 0.12), 0, v * 0.36); for (const x of [X0 - 0.3, X1]) { const f = new THREE.Shape(); f.moveTo(-lz / 2, 0); f.lineTo(lz / 2, 0); f.lineTo(0, 1.05); f.closePath(); b.geo(new THREE.ExtrudeGeometry(f, { depth: 0.1, bevelEnabled: false }).rotateY(Math.PI / 2), holz, x - 0.05, 2.98, mz) }
  for (const z of [Z0 + 0.5, Z1 - 0.5]) { b.box(stahl, 0.04, 0.35, 0.04, X0 - 0.35, 2.85, z); b.geo(new THREE.SphereGeometry(0.12, 14, 10), licht, X0 - 0.35, 2.6, z); b.geo(new THREE.ConeGeometry(0.2, 0.14, 16, 1, true), dunkel, X0 - 0.35, 2.72, z) }
  b.box(dunkel, 1.1, 0.7, 0.8, X0 - 0.9, 0.38, Z1 + 0.7).box(holz, 0.9, 0.55, 0.7, X0 - 0.2, 0.3, Z1 + 0.9); b.build(g); setShadow(g)
  // Werkzeuge an der Rückwand
  const haeng = (o: T.Object3D, z: number, y: number, rx: number, k = 1.35) => { o.position.set(X1 - 0.16, y, z); o.rotation.set(rx, 0, 0); o.scale.multiplyScalar(k); g.add(o) }; haeng(hammer(THREE), mz - 1.9, 1.75, 0); { const m = meissel(THREE); haeng(m, mz - 1.5, 1.95, Math.PI / 2) } haeng(hacke(THREE), mz - 0.8, 1.45, 0, 1.2); (['bohrer', 'pressluft', 'diamant'] as const).forEach((a, i) => haeng(bohrer(THREE, a).g, mz - 0.2 + (i % 3) * 0.05, 2.45 - i * 0.55, 0, 1.15))
  const c = document.createElement('canvas'); c.width = 768; c.height = 160; const x = c.getContext('2d')!; x.fillStyle = '#4a2f1b'; x.fillRect(0, 0, 768, 160); x.strokeStyle = '#2c1a0e'; x.lineWidth = 6; for (const y of [53, 107]) { x.beginPath(); x.moveTo(0, y); x.lineTo(768, y + 3); x.stroke() } x.fillStyle = '#ffd05a'; x.font = '900 96px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BERGLADEN', 384, 84); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.83), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.15 })); m.position.set(X0 - 0.42, 3.42, mz); m.rotation.y = -Math.PI / 2; g.add(m)
  scene.add(g); return { g, dispose: () => { scene.remove(g); t.dispose() } }
}
