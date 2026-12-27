import type * as T from 'three'
import { PARK, PARK_TOP, PARK_TUNNEL } from './parkhaus'
import { withSurface } from './gfx/surfaces'
type THREE = typeof T
/** Parkhaus: Betondecken mit Trägern, farbige Ebenen, Parkbuchten, Lichtröhren und eine Fassade aus Metall-Lamellen. Maße und Wände stehen in parkhaus.ts. */
/** Leitfarbe je Ebene (−2 … Dach) */
export const EBENEN: ReadonlyArray<readonly [string, string]> = [['U2', '#7c3aed'], ['U1', '#2563eb'], ['E', '#0d9488'], ['1', '#65a30d'], ['2', '#eab308'], ['3', '#ea580c'], ['4', '#dc2626']]
/** Parkbuchten einer Ebene als [x, z, Richtung in die Bucht (0 = Norden, 1 = Süden, 2 = Osten)] */
export function buchten(): Array<[number, number, 0 | 1 | 2]> {
  const { x0, x1, z0, z1, ramp, up, dn, east } = PARK, o: Array<[number, number, 0 | 1 | 2]> = [], xm = x0 + up + dn, xe = x1 - east, mitte = z0 + ramp + 16
  for (let x = x0 + 3; x < x1 - 7; x += 2.8) o.push([x, z1 - 0.8, 0])
  for (let z = z0 + ramp + 8; z < z1 - 9; z += 2.8) o.push([x1 - 0.8, z, 2])
  for (let x = xm + 5; x < xe - 5; x += 2.8) o.push([x, mitte, 0], [x, mitte, 1])
  return o
}
const tafel = (THREE: THREE, w: number, h: number, f: (g: CanvasRenderingContext2D) => void): T.CanvasTexture => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }

/** Wird in einem `baked`-Block gebaut: gleiche Materialien werden zusammengefasst */
export function buildParkhaus(THREE: THREE, scene: T.Object3D, night: boolean): void {
  const { x0, x1, z0, z1, laneW, ramp, floorH, floors, under, up: upW, dn: dnW, east: eastW } = PARK, xm = x0 + upW + dnW, xe = x1 - eastW, W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
  const S = (c: number, r: number, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), licht = (c: T.ColorRepresentation) => new THREE.MeshBasicMaterial({ color: c })
  const beton = withSurface(THREE, S(night ? 0x7d8288 : 0xb4b5b1, 0.88), 'concrete', { bump: 0.03 }), boden = withSurface(THREE, S(night ? 0x5c6167 : 0x85898c, 0.55), 'concrete', { bump: 0.012 }), dunkel = withSurface(THREE, S(night ? 0x4a4e55 : 0x74787c, 0.9), 'concrete', { bump: 0.03 })
  const DK = 0.5, stahl = S(0x2b3138, 0.45, 0.6), rohr = S(0xb91c1c, 0.4, 0.3), kanal = S(0xaab1b8, 0.35, 0.8), weiss = S(0xf2f3ef, 0.7), gelb = S(0xf5b70a, 0.6), roehre = licht(0xfff9ea), schwarz = S(0x15181c, 0.7)
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: T.Material = beton) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); scene.add(b); return b }
  // Unterseiten bekommen etwas Eigenlicht von den Lichtröhren, sonst wären die Decken schwarz
  const decke = withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0xb9bab6, roughness: 0.95, emissive: 0x8d8f8c, emissiveIntensity: night ? 0.42 : 0.55 }), 'concrete', { bump: 0.02 })
  const platte = (w: number, d: number, x: number, y: number, z: number, unten: boolean) => { box(w, DK, d, x, y - DK / 2, z, boden); if (unten) box(w - 0.04, 0.04, d - 0.04, x, y - DK - 0.01, z, decke) }
  const farben = EBENEN.map(([, c]) => S(new THREE.Color(c).getHex(), 0.6))
  // Flächen dicht über dem Boden (Markierungen) sammeln: je Material ein Netz
  const flach = (m: T.Material) => { const p: number[] = [], n: number[] = [], id: number[] = []; return { q: (a: number, b: number, c: number, d: number, y: number) => { const o = p.length / 3; p.push(a, y, c, a, y, d, b, y, d, b, y, c); for (let i = 0; i < 4; i++) n.push(0, 1, 0); id.push(o, o + 1, o + 2, o, o + 2, o + 3) }, tri: (l: Array<[number, number]>, y: number) => { const o = p.length / 3; for (const [x, z] of l) { p.push(x, y, z); n.push(0, 1, 0) } id.push(o, o + 1, o + 2) }, fertig: () => { if (!id.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2)); g.setIndex(id); const o = new THREE.Mesh(g, m); o.receiveShadow = true; scene.add(o) } } }
  const linie = flach(weiss), farbig = farben.map((m) => flach(m)), bu = buchten(), pfeil = (x: number, z: number, d: number, y: number) => { linie.q(x - 0.13, x + 0.13, Math.min(z, z - d * 2.2), Math.max(z, z - d * 2.2), y); linie.tri(d > 0 ? [[x - 0.6, z], [x, z + 1.5], [x + 0.6, z]] : [[x + 0.6, z], [x, z - 1.5], [x - 0.6, z]], y) }
  for (let k = -under; k <= floors; k++) {
    const y = floorH * k, fi = k + under, dach = k === floors
    // Decken (Oberkante genau auf der Fahrhöhe)
    const u0 = k > -under; platte(xm - x0, D - ramp, (x0 + xm) / 2, y, z0 + ramp + (D - ramp) / 2, u0)
    if (k === -under) platte(xm - x0, ramp, (x0 + xm) / 2, y, z0 + ramp / 2, false); else if (k >= 1) platte(dnW, ramp, x0 + upW + dnW / 2, y, z0 + ramp / 2, true)
    if (k === -1) { platte(xe - xm, D, (xm + xe) / 2, y, cz, true); platte(eastW, D - ramp, (xe + x1) / 2, y, z0 + ramp + (D - ramp) / 2, true) } else platte(x1 - xm, D, (xm + x1) / 2, y, cz, u0)
    // Buchten, Pfeile, farbiger Gehstreifen
    const m = y + 0.02, F = farbig[fi]
    for (const [x, z, r] of bu) { if (r === 2) { linie.q(x - 5, x, z - 0.06, z + 0.06, m); linie.q(x - 5, x, z + 2.74, z + 2.86, m) } else { const a = r ? z : z - 5, b = r ? z + 5 : z; linie.q(x - 0.06, x + 0.06, a, b, m); linie.q(x + 2.74, x + 2.86, a, b, m) } }
    { const q = bu.filter((b) => b[2] === 1); if (q.length) linie.q(q[0][0], q[q.length - 1][0] + 2.8, q[0][1] - 0.06, q[0][1] + 0.06, m) }
    F.q(xm + 0.6, xm + 1.9, z0 + ramp + 2, z1 - 7, m); F.q(xm + 1.9, xe - 2, z1 - 7.2, z1 - 6.2, m)
    for (let i = 0; i < 9; i++) linie.q(xm + 3 + i * 1.1, xm + 3.55 + i * 1.1, z0 + ramp + 3, z0 + ramp + 6, m)
    pfeil((xm + xe) / 2, z0 + 14, 1, m); pfeil(xe - 4, z1 - 14, -1, m); if (k >= 0 && k < floors) pfeil(x0 + upW / 2, z0 + ramp + 6, -1, m)
    if (k > -under) {
      // Unterseite: Längsträger, Lichtröhren, Rohre
      const u = y - DK
      for (let z = z0 + D / 8; z < z1; z += D / 8) if (z > z0 + ramp + 1) box(W - 1, 0.32, 0.42, cx, u - 0.16, z, decke); else box((k === 0 || k === -1 ? xe : x1) - xm - 0.6, 0.32, 0.42, (xm + (k === 0 || k === -1 ? xe : x1)) / 2, u - 0.16, z, decke)
      for (let z = z0 + D / 16; z < z1; z += D / 8) for (let x = xm + 4; x < xe; x += 9.5) { box(2.4, 0.06, 0.2, x, u - 0.24, z, stahl); box(2.3, 0.05, 0.12, x, u - 0.29, z, roehre) }
      for (let z = z0 + ramp + 4; z < z1; z += 11) { box(2.4, 0.06, 0.2, x0 + 9, u - 0.24, z, stahl); box(2.3, 0.05, 0.12, x0 + 9, u - 0.29, z, roehre); box(2.4, 0.06, 0.2, xe + 5, u - 0.24, z, stahl); box(2.3, 0.05, 0.12, xe + 5, u - 0.29, z, roehre) }
      box(0.12, 0.12, D - 2, xm + 2.4, u - 0.42, cz, rohr); box(0.7, 0.34, D - ramp - 3, xm + 4.2, u - 0.5, z0 + ramp + (D - ramp) / 2, kanal)
    }
    if (k <= 0) continue
    // Brüstung: Betonband, Handlauf, farbige Kante außen
    for (const [w, d, x, z] of [[W, 0.4, cx, z1], [0.4, D, x0, cz], [0.4, D, x1, cz], [W, 0.4, cx, z0]] as const) { box(w + (d < 1 ? 0.4 : 0), 1.35, d + (w < 1 ? 0.4 : 0), x, y + 0.1, z, beton); box(w + 0.1, 0.07, d + 0.1, x, y + 0.81, z, stahl); if (!dach) box(w + (d < 1 ? 0.5 : 0.06), 0.16, d + (w < 1 ? 0.5 : 0.06), x, y - 0.44, z, farben[fi]) }
    if (dach) for (const [w, d, x, z] of [[W, 0.08, cx, z1], [0.08, D, x0, cz], [0.08, D, x1, cz], [W, 0.08, cx, z0]] as const) box(w, 0.08, d, x, y + 1.05, z, kanal)
  }
  // Rampen: Platten, Randsteine, Rillen, damit sie griffig aussehen
  const ang = Math.atan2(floorH, ramp), rl = Math.hypot(floorH, ramp), rampe = (w: number, x: number, ym: number, dir: 1 | -1) => {
    const r = box(w, DK, rl, x, ym - (DK / 2) / Math.cos(ang), z0 + ramp / 2, dunkel); r.rotation.x = -ang * dir
    for (const s of [-1, 1]) { const q = box(0.3, 0.24, rl, x + s * (w / 2 - 0.15), ym + 0.1, z0 + ramp / 2, gelb); q.rotation.x = -ang * dir }
    for (let i = 0; i < 24; i++) { const t = (i + 0.5) / 24, q = box(w - 0.9, 0.02, 0.1, x, ym + dir * (t - 0.5) * floorH + 0.012, z0 + t * ramp, beton); q.rotation.x = -ang * dir }
  }
  for (let k = 0; k < floors; k++) { rampe(upW, x0 + upW / 2, floorH * (k + 0.5), 1); box(0.4, 1.1, rl, x0, floorH * (k + 0.5) + 0.5, z0 + ramp / 2, beton).rotation.x = -ang }
  rampe(dnW, x0 + upW + dnW / 2, -floorH / 2, -1); rampe(eastW, x1 - eastW / 2, -1.5 * floorH, 1)
  for (const x of [x0 + upW, xm]) for (let i = 0; i < 18; i++) box(0.5, 0.35, ramp / 18, x, 0.18, z0 + (i + 0.5) * (ramp / 18), i % 2 ? schwarz : gelb)
  // Stützen: rund mit Farbband der Ebene und Rammschutz
  const rund = new THREE.CylinderGeometry(0.5, 0.5, 1, 18), saeule = (h: number, r: number, x: number, y: number, z: number, m: T.Material) => { const c = new THREE.Mesh(rund.clone(), m); c.scale.set(r * 2, h, r * 2); c.position.set(x, y, z); scene.add(c) }
  const nr = farben.map((_m, i) => new THREE.MeshStandardMaterial({ map: tafel(THREE, 128, 128, (g) => { g.fillStyle = EBENEN[i][1]; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; g.font = 'bold 84px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(EBENEN[i][0], 64, 70) }), roughness: 0.6 }))
  for (let x = x0; x <= x1 + 0.1; x += W / 4) for (let z = z0; z <= z1 + 0.1; z += D / 4) {
    if (x < xm + 0.5 && z < z0 + ramp + 2) continue; const px = Math.max(x0 + 0.55, Math.min(x1 - 0.55, x)), pz = Math.max(z0 + 0.55, Math.min(z1 - 0.55, z)); saeule(floorH * (floors + under), 0.5, px, (floorH * (floors - under)) / 2, pz, beton)
    for (let k = -under; k < floors; k++) { const y = floorH * k; saeule(0.5, 0.515, px, y + 2.1, pz, farben[k + under]); saeule(0.8, 0.515, px, y + 0.4, pz, gelb); saeule(0.14, 0.52, px, y + 0.3, pz, schwarz); saeule(0.14, 0.52, px, y + 0.62, pz, schwarz); if (x > x0 + 1 && x < x1 - 1 && z > z0 + 1 && z < z1 - 1) for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), nr[k + under]); t.position.set(px, y + 3, pz + s * 0.53); if (s < 0) t.rotation.y = Math.PI; scene.add(t) } }
  }
  // Tiefgarage: Betonwände mit farbigem Sockel, Süden über dem Boden offen
  const dep = floorH * under
  for (const [w, d, x, z] of [[0.6, D, x0, cz], [W, 0.6, cx, z1], [W, 0.6, cx, z0]] as const) { box(w, dep, d, x, -dep / 2, z, beton); for (let k = -under; k < 0; k++) box(w + (w < 1 ? 0.06 : 0), 0.5, d + (d < 1 ? 0.06 : 0), x, floorH * k + 1.25, z, farben[k + under]) }
  { const oz = PARK_TUNNEL.z, ow = 12, ze = oz - ow / 2, zs2 = oz + ow / 2, gruen = licht(0x16a34a)
    box(0.6, dep, ze - z0, x1, -dep / 2, (z0 + ze) / 2); box(0.6, dep, z1 - zs2, x1, -dep / 2, (zs2 + z1) / 2); box(0.6, dep - floorH, ow, x1, -dep + (dep - floorH) / 2, oz); box(0.6, 0.6, ow, x1, -0.3, oz)
    const t = new THREE.Mesh(new THREE.PlaneGeometry(ow * 0.6, 0.9), new THREE.MeshBasicMaterial({ map: tafel(THREE, 512, 64, (g) => { g.fillStyle = '#15803d'; g.fillRect(0, 0, 512, 64); g.fillStyle = '#fff'; g.font = 'bold 46px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TUNNEL  ➜', 256, 34) }) })); t.position.set(x1 - 1.9, -floorH + 3.6, oz); t.rotation.y = -Math.PI / 2; scene.add(t); for (const s of [-1, 1]) box(0.12, 3.4, 0.12, x1 - 0.4, -floorH + 1.7, oz + s * (ow / 2 - 0.1), gruen) }
  // Erdgeschoss: Betonwand mit Fugen und Lüftungsgittern
  for (const [w, d, x, z] of [[0.5, D, x0, cz], [0.5, D, x1, cz], [W, 0.5, cx, z1]] as const) { box(w, floorH, d, x, floorH / 2, z, beton); const n = Math.round((w > 1 ? w : d) / 5.5), l = (w > 1 ? w : d) / n; for (let i = 0; i < n; i++) { const o = -(w > 1 ? w : d) / 2 + (i + 0.5) * l; if (w > 1) { box(0.06, floorH, 0.54, x + o - l / 2, floorH / 2, z, stahl); box(l * 0.62, 0.9, 0.56, x + o, 3.35, z, schwarz) } else { box(0.54, floorH, 0.06, x, floorH / 2, z + o - l / 2, stahl); box(0.56, 0.9, l * 0.62, x, 3.35, z + o, schwarz) } } }
  // Einfahrt: Band mit Schrift, Höhenbalken, Anzeige der freien Plätze, großes P
  const band = new THREE.Mesh(new THREE.PlaneGeometry(26, 2.2), new THREE.MeshBasicMaterial({ map: tafel(THREE, 1024, 88, (g) => { g.fillStyle = '#1d4ed8'; g.fillRect(0, 0, 1024, 88); g.fillStyle = '#fff'; g.font = 'bold 60px sans-serif'; g.textBaseline = 'middle'; g.fillText('P  PARKHAUS', 30, 47); g.fillStyle = '#0b1220'; g.fillRect(660, 12, 340, 64); g.fillStyle = '#4ade80'; g.font = 'bold 48px monospace'; g.fillText('FREI 214', 690, 47) }) })); band.position.set(x0 + upW + 18, floorH + 0.2, z0 - 0.34); band.rotation.y = Math.PI; scene.add(band)
  for (const x of [x0 + upW / 2, x0 + upW + dnW / 2, (xm + xe) / 2]) { for (let i = 0; i < 10; i++) box(0.9, 0.16, 0.16, x - 4.05 + i * 0.9, 3.75, z0 - 0.4, i % 2 ? weiss : rohr) ; for (const s of [-1, 1]) box(0.03, 0.6, 0.03, x + s * 3.4, 4.05, z0 - 0.4, stahl) }
  const p = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: tafel(THREE, 256, 256, (g) => { g.fillStyle = '#1d4ed8'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(12, 12, 232, 232); g.fillStyle = '#fff'; g.font = 'bold 190px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 128, 140) }) })); p.position.set(x0 + laneW / 2, PARK_TOP + 5, z0 - 0.3); p.rotation.y = Math.PI; scene.add(p); box(0.35, 9, 0.35, x0 + laneW / 2, PARK_TOP + 3.6, z0 + 0.1, stahl)
  // Fassade: senkrechte Lamellen, leicht gedreht und in der Höhe geschwungen
  const orte: Array<[number, number, number]> = [], AB = 1.15; for (let x = x0; x <= x1; x += AB) orte.push([x, z0 - 0.42, 0], [x, z1 + 0.42, 0]); for (let z = z0; z <= z1; z += AB) orte.push([x0 - 0.42, z, 1], [x1 + 0.42, z, 1])
  const lam = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 1, 0.42), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.45 }), orte.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color(), Y0 = floorH + 0.55
  orte.forEach(([x, z, r], i) => { const w = Math.sin((x + z) * 0.11) * 0.5 + 0.5, h = PARK_TOP + 0.15 + w * 2.4 - Y0 - (1 - w) * 0.6; Q.setFromEuler(E.set(0, r * Math.PI / 2 + Math.sin((x - z) * 0.16) * 0.55, 0)); lam.setMatrixAt(i, M.compose(new THREE.Vector3(x, Y0 + h / 2, z), Q, new THREE.Vector3(1, h, 1))); lam.setColorAt(i, C.set(i % 11 === 0 ? 0x2dd4bf : i % 7 === 0 ? 0x64748b : 0xd6dbe0).multiplyScalar(night ? 0.6 : 1)) }); lam.castShadow = true; lam.receiveShadow = true; lam.computeBoundingSphere(); scene.add(lam)
  for (let k = 1; k <= floors; k++) for (const [w, d, x, z] of [[W + 1, 0.09, cx, z1 + 0.42], [W + 1, 0.09, cx, z0 - 0.42], [0.09, D + 1, x0 - 0.42, cz], [0.09, D + 1, x1 + 0.42, cz]] as const) box(w, 0.09, d, x, floorH * k + 0.7, z, stahl)
  // Dach: Laternen am Rand
  const yD = floorH * floors; for (const [x, z] of [[x0 + 0.3, cz], [x1 - 0.3, cz], [cx, z1 - 0.3], [x1 - 0.3, z1 - 0.3], [x0 + 0.3, z1 - 0.3], [x1 - 0.3, z0 + 0.3]]) { box(0.14, 5, 0.14, x, yD + 2.5, z, stahl); const a = Math.atan2(cx - x, cz - z), q = box(0.3, 0.08, 1.6, x + Math.sin(a) * 0.75, yD + 5, z + Math.cos(a) * 0.75, stahl); q.rotation.y = a; const l = box(0.22, 0.04, 0.9, x + Math.sin(a) * 1, yD + 4.94, z + Math.cos(a) * 1, roehre); l.rotation.y = a }
  linie.fertig(); for (const f of farbig) f.fertig()
}
