import type * as T from 'three'
import { BRUECKEN, FLUSS_TIEF, LAEUFE, brueckeBei, imKanal, laufY, type Bruecke } from './fluss'
import { Batch } from './gfx/meshKit'
import { withSurface } from './gfx/surfaces'
import { waterMaterial } from './gfx/water'
import { crownGeometry, leafMaterial } from './gfx/foliage'
import { stanze } from './marineMesh'
type THREE = typeof T

export interface FlussFx { tick: (dt: number, sec: number, x: number, z: number) => void }
const FLUESSE = LAEUFE.filter((l) => l.id !== 'kanal')
/** Löcher für die Flüsse in die Stadt schneiden. Jeder Lauf ist ein eigener Auftrag, sonst steht das Bild beim Laden sekundenlang. */
export const flussLoecher = (THREE: THREE, scene: T.Scene): Array<() => void> => FLUESSE.map((l) => () => void stanze(THREE, scene, l.axis === 'x' ? { x0: l.a0, x1: l.id === 'sued' ? l.a1 + 6 : l.a1, z0: l.c - l.hw, z1: l.c + l.hw } : { x0: l.c - l.hw, x1: l.c + l.hw, z0: l.a0, z1: l.a1 }))
/** Vorher `flussLoecher` abarbeiten. Die Stadtflüsse: Bett, Kaimauern, Wasser, Promenade mit Geländer, Laternen, Bänken und Bäumen, Klappbrücken, Stadthafen */
export function baueFluesse(THREE: THREE, scene: T.Scene): FlussFx {
  const root = new THREE.Group(); root.name = 'Flüsse'
  const S = (c: number, r = 0.7, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })
  const laeufe = FLUESSE
  scene.add(root)
  const stein = withSurface(THREE, S(0x8a857a, 0.95), 'brick', { scale: 1.6, bump: 0.05 }), kappe = withSurface(THREE, S(0xb0aca2, 0.9), 'concrete', { bump: 0.02 }), pflaster = withSurface(THREE, S(0x9a9184, 0.95), 'brick', { scale: 1.1, bump: 0.03 }), grund = withSurface(THREE, S(0x3d4438, 1), 'rock'), asph = withSurface(THREE, S(0x3c3e42, 0.95), 'asphalt'), geh = withSurface(THREE, S(0x8d8c88, 0.95), 'concrete', { scale: 3 })
  const eisen = S(0x20262a, 0.5, 0.6), stahl = S(0x7d878d, 0.45, 0.6), weiss = S(0xeef0f0, 0.6), rot = S(0xc8322a, 0.5), holz = withSurface(THREE, S(0x8a6440, 0.85), 'wood'), licht = new THREE.MeshBasicMaterial({ color: 0xffe9b8 }), warn = new THREE.MeshBasicMaterial({ color: 0xff2a1a }), gelb = S(0xf0b51d, 0.5)

  // ── Mauern stückweise (6 m): nur dort, wo auf der anderen Seite kein Wasser ist ──
  const lat: Array<{ x: number; z: number; h: number }> = [], bank: Array<{ x: number; z: number; h: number }> = [], baum: Array<{ x: number; z: number; s: number }> = []
  const seg = new Map<string, Batch>(), bei = (x: number, z: number): Batch => { const k = `${Math.floor(x / 240)},${Math.floor(z / 240)}`; let b = seg.get(k); if (!b) seg.set(k, (b = new Batch(THREE))); return b }
  laeufe.forEach((l) => {
    const X = l.axis === 'x', st = 4
    { const n = Math.ceil((l.a1 - l.a0) / 60); for (let k = 0; k < n; k++) { const a0 = l.a0 + ((l.a1 - l.a0) * k) / n, a1 = l.a0 + ((l.a1 - l.a0) * (k + 1)) / n, m = (a0 + a1) / 2; bei(X ? m : l.c, X ? l.c : m).box(grund, X ? a1 - a0 : 2 * l.hw, 0.4, X ? 2 * l.hw : a1 - a0, X ? m : l.c, -FLUSS_TIEF - 0.4, X ? l.c : m) } }
    for (const s of [-1, 1]) for (let a = l.a0; a < l.a1 - 0.01; a += st) {
      const e = Math.min(st, l.a1 - a), m = a + e / 2, p = l.c + s * (l.hw + 0.4), x = X ? m : p, z = X ? p : m; if (imKanal(x, z, -0.1) || (l.id === 'sued' && m > 398)) continue
      const b = bei(x, z), br = brueckeBei(X ? m : l.c, X ? l.c : m); b.box(stein, X ? e : 0.8, 4, X ? 0.8 : e, x, -2.06, z); b.box(kappe, X ? e : 0.95, 0.22, X ? 0.95 : e, x, 0.04, z); b.box(pflaster, X ? e : 3.4, 0.06, X ? 3.4 : e, X ? m : p + s * 2.1, 0.285, X ? p + s * 2.1 : m); if (br) continue
      // Geländer mit Lücken an den Anlegern
      const g = m / 60; if (Math.abs(g - Math.round(g)) * 60 > 5) { for (const y of [0.62, 1.12]) b.box(eisen, X ? e : 0.05, 0.05, X ? 0.05 : e, x, y, z); for (let k = 0; k < 4; k++) b.box(eisen, 0.04, 1.02, 0.04, X ? a + (k + 0.5) * (e / 4) : x, 0.62, X ? z : a + (k + 0.5) * (e / 4)) }
      else if (Math.abs(g - Math.round(g)) * 60 < 2.1 && l.id !== 'hafen') { // Anleger: Steg am Wasser mit Leiter
        const q = l.c + s * (l.hw - 0.9), y = laufY(X ? m : q, X ? q : m) + 0.22; b.box(holz, X ? 7 : 1.7, 0.12, X ? 1.7 : 7, X ? m : q, y, X ? q : m); for (const d of [-3, 0, 3]) b.cyl(holz, 0.13, 0.13, 3.6, X ? m + d : q - s * 0.8, y - 1.2, X ? q - s * 0.8 : m + d, 10); for (let k = 0; k < 4; k++) b.box(stahl, X ? 0.6 : 0.06, 0.05, X ? 0.06 : 0.6, X ? m : l.c + s * (l.hw - 0.05), y + 0.2 + k * 0.28, X ? l.c + s * (l.hw - 0.05) : m) }
      const n = Math.round(m / st), prom = l.c + s * (l.hw + 3.2), wx = X ? m : prom, wz = X ? prom : m; if (imKanal(wx, wz, -2.5)) continue
      if (n % 6 === 0) lat.push({ x: X ? m : l.c + s * (l.hw + 1.4), z: X ? l.c + s * (l.hw + 1.4) : m, h: X ? 0 : Math.PI / 2 }); if (n % 6 === 2) bank.push({ x: wx, z: wz, h: X ? (s > 0 ? Math.PI : 0) : s > 0 ? -Math.PI / 2 : Math.PI / 2 }); if (n % 3 === 1 && l.id !== 'hafen') baum.push({ x: X ? m : l.c + s * (l.hw + 4.7), z: X ? l.c + s * (l.hw + 4.7) : m, s: 0.75 + ((n * 7) % 5) * 0.07 })
    }
  })
  // Stadthafen: Stege, Bojen, Hafenmeisterei als Hausboot
  { const b = bei(660, 540); for (const z of [522, 558]) { b.box(holz, 34, 0.14, 2.2, 668, -0.62, z + (z < 540 ? -4 : 4)); for (let x = 654; x <= 684; x += 6) b.cyl(holz, 0.16, 0.16, 4, x, -1.4, z + (z < 540 ? -2.9 : 2.9), 10) } b.box(rot, 5, 0.8, 11, 640.5, -0.75, 524); b.box(weiss, 4.2, 2.4, 7, 640.5, 0.8, 523.4); b.box(eisen, 4.6, 0.16, 7.6, 640.5, 2.05, 523.4); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.box(licht, 0.05, 0.8, 1.2, 640.5 + s * 2.12, 1, 521.4 + i * 2.1) }
  for (const b of seg.values()) for (const o of b.build(root)) { o.castShadow = false; o.receiveShadow = true }

  // ── Möbel der Promenade als Instanzen ──
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), E1 = new THREE.Vector3(1, 1, 1)
  const inst = (bau: (b: Batch) => void, l: ReadonlyArray<{ x: number; z: number; h?: number; s?: number }>, y = 0) => { const g = new THREE.Group(), b = new Batch(THREE); bau(b); for (const o of b.build(g)) { const im = new THREE.InstancedMesh(o.geometry, o.material, l.length); l.forEach((q, i) => im.setMatrixAt(i, M4.compose(V.set(q.x, y, q.z), Q.setFromAxisAngle(UP, q.h ?? 0), E1.setScalar(q.s ?? 1)))); im.computeBoundingSphere(); im.castShadow = !(o.material as T.MeshBasicMaterial).isMeshBasicMaterial; im.receiveShadow = true; im.userData.kachel = true; im.userData.near = 420; root.add(im) } }
  inst((b) => { b.cyl(eisen, 0.16, 0.1, 0.5, 0, 0.25, 0, 12); b.cyl(eisen, 0.06, 0.045, 3.2, 0, 2, 0, 10); b.cyl(eisen, 0.05, 0.2, 0.2, 0, 3.65, 0, 12); b.cyl(licht, 0.12, 0.17, 0.42, 0, 3.95, 0, 12); b.cyl(eisen, 0.26, 0.03, 0.22, 0, 4.28, 0, 12) }, lat, 0.26)
  inst((b) => { for (let i = 0; i < 3; i++) b.box(holz, 2, 0.05, 0.13, 0, 0.46, -0.16 + i * 0.16); for (let i = 0; i < 3; i++) b.box(holz, 2, 0.12, 0.04, 0, 0.62 + i * 0.16, -0.27 - i * 0.04, 0, -0.2); for (const s of [-1, 1]) { b.box(eisen, 0.06, 0.46, 0.4, s * 0.85, 0.23, 0); b.box(eisen, 0.06, 0.55, 0.05, s * 0.85, 0.72, -0.3, 0, -0.2) } }, bank, 0.3)
  { const rinde = withSurface(THREE, S(0x5a4938, 1), 'bark'); inst((b) => { b.cyl(rinde, 0.2, 0.13, 3, 0, 1.5, 0, 10); b.box(eisen, 1.5, 0.04, 1.5, 0, 0.02, 0) }, baum, 0.3); const im = new THREE.InstancedMesh(crownGeometry(THREE, 20), leafMaterial(THREE, false), baum.length), c = new THREE.Color(); baum.forEach((q, i) => { im.setMatrixAt(i, M4.compose(V.set(q.x, 4.4 * q.s + 0.6, q.z), Q.setFromAxisAngle(UP, i * 1.7), E1.set(2.1 * q.s, 2.3 * q.s, 2.1 * q.s))); im.setColorAt(i, c.setRGB(0.2 + ((i * 5) % 7) * 0.012, 0.31 + ((i * 3) % 5) * 0.015, 0.08)) }); im.computeBoundingSphere(); im.castShadow = true; im.userData.kachel = true; im.userData.near = 700; root.add(im) }

  // ── Wasser ──
  const wat = waterMaterial(THREE, { deep: 0x174048, shallow: 0x4f8f86, wave: 0.12 })
  laeufe.forEach((l, i) => {
    const L = l.a1 - l.a0 + (l.id === 'sued' ? 4 : 0), g = new THREE.PlaneGeometry(l.axis === 'x' ? L : 2 * l.hw, l.axis === 'x' ? 2 * l.hw : L, l.axis === 'x' ? Math.ceil(L / 10) : 8, l.axis === 'x' ? 8 : Math.ceil(L / 10)); g.rotateX(-Math.PI / 2)
    const mx = l.axis === 'x' ? l.a0 + L / 2 : l.c, mz = l.axis === 'x' ? l.c : l.a0 + L / 2, p = g.attributes.position, sh: number[] = []; g.translate(mx, 0, mz)
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k), q = Math.abs((l.axis === 'x' ? z : x) - l.c) / l.hw, in2 = laeufe.some((o) => o !== l && Math.abs((o.axis === 'x' ? z : x) - o.c) <= o.hw + 0.1 && (o.axis === 'x' ? x : z) >= o.a0 && (o.axis === 'x' ? x : z) <= o.a1); p.setY(k, laufY(x, z) - 0.012 - i * 0.004); sh.push(in2 ? 0.12 : 0.12 + 0.62 * Math.max(0, q - 0.55)) }
    g.setAttribute('shore', new THREE.Float32BufferAttribute(sh, 1)); g.computeVertexNormals(); const m = new THREE.Mesh(g, wat.mat); m.renderOrder = 2; m.receiveShadow = true; root.add(m)
  })

  // ── Klappbrücken: ein Modell für alle, gedreht für den Westfluss ──
  const W = 34, HB = 8.6, vorlage = [-1, 1].map((s) => {
    const g = new THREE.Group(), k = new Batch(THREE), z = (-s * HB) / 2; k.box(asph, 20, 0.12, HB, 0, -0.05, z); for (const x of [-1, 1]) { k.box(geh, 6.6, 0.3, HB, x * 13.4, 0.12, z); k.box(eisen, 0.12, 0.1, HB, x * 16.6, 1.32, z); k.box(eisen, 0.08, 0.08, HB, x * 16.6, 0.8, z); for (let i = 0; i < 6; i++) k.box(eisen, 0.09, 1.1, 0.09, x * 16.6, 0.8, -s * (0.4 + i * 1.55)); k.box(weiss, 0.16, 0.02, HB - 0.6, x * 9.3, 0.02, z) }
    k.box(stahl, W - 0.4, 0.14, 0.3, 0, -0.03, -s * (HB - 0.15)); for (let i = 0; i < 6; i++) k.box(stahl, 0.35, 0.7, HB - 0.4, -W / 2 + 1.6 + i * 6.16, -0.45, z, 0, s * 0.03); for (let i = 0; i < 2; i++) k.box(weiss, 0.22, 0.02, 2.4, 0, 0.02, -s * (2.2 + i * 4)); for (let i = 0; i < 12; i++) k.box(i % 2 ? rot : weiss, W / 12 - 0.06, 0.2, 0.05, -W / 2 + (i + 0.5) * (W / 12), -0.22, -s * (HB + 0.01)); k.build(g); for (const o of g.children) (o as T.Mesh).receiveShadow = true; return g
  }), schrankeV = (() => { const g = new THREE.Group(), k = new Batch(THREE); for (let i = 0; i < 7; i++) k.box(i % 2 ? rot : weiss, 1.5, 0.16, 0.08, (i + 0.5) * 1.5, 0, 0); k.build(g); return g })(), lampeG = new THREE.SphereGeometry(0.16, 10, 6), pfosten = (() => { const g = new THREE.Group(), k = new Batch(THREE); k.box(gelb, 0.5, 1.3, 0.5, 0, 0.65, 0); k.box(eisen, 0.6, 0.1, 0.6, 0, 1.34, 0); k.build(g); return g })()
  const br = BRUECKEN.filter((q) => q.id === 'str').map((q: Bruecke) => {
    const g = new THREE.Group(); g.position.set((q.x0 + q.x1) / 2, q.y, (q.z0 + q.z1) / 2); if (q.axis === 'z') g.rotation.y = Math.PI / 2; root.add(g)
    const kl = [-1, 1].map((s, i) => { const k = vorlage[i].clone(); k.position.z = s * HB; g.add(k); return { k, s } }), extra = new THREE.Group(); g.add(extra)
    const schr = [-1, 1].flatMap((s) => [-1, 1].map((x) => { const h = new THREE.Group(), a = schrankeV.clone(), p = pfosten.clone(); if (x > 0) a.scale.x = -1; h.add(a); const la = new THREE.Mesh(lampeG, warn); la.position.set(-x * 5, 0.2, 0); h.add(la); h.position.set(x * 10.8, 1.05, s * (HB + 1.2)); p.position.set(x * 11.2, 0, s * (HB + 1.2)); extra.add(h, p); return { h, x, la } }))
    return { q, g, kl, schr, extra }
  })
  // Jedes Stück nur in seiner Gegend zeichnen
  root.updateMatrixWorld(true); root.traverse((o) => { const m = o as T.InstancedMesh; if (!m.isMesh || m.userData.fern) return; if (m.isInstancedMesh) m.computeBoundingSphere(); else m.geometry.computeBoundingSphere(); const k = (m.isInstancedMesh ? m.boundingSphere! : m.geometry.boundingSphere!).clone().applyMatrix4(m.matrixWorld); m.userData.fern = [k.center.x, k.center.z, k.radius + 700] })
  return {
    tick(dt, sec, x, z) {
      wat.tick(sec)
      for (const b of br) {
        const d = Math.hypot(b.g.position.x - x, b.g.position.z - z); b.g.visible = d < 1500; b.extra.visible = d < 260; if (d > 700) continue
        const u = b.q.auf, a = u * u * (3 - 2 * u) * (b.q.halb ? 0.42 : 1.25); for (const k of b.kl) k.k.rotation.x = k.s * a
        for (const s of b.schr) { const w = b.q.zu ? 0 : -1.35; s.h.rotation.z += (s.x * w - s.h.rotation.z) * Math.min(1, dt * 2.5); s.la.visible = b.q.zu && Math.floor(sec * 2.4) % 2 === 0 }
      }
    },
  }
}
