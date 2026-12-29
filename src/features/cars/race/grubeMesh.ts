import type * as T from 'three'
import { AIR, FEST, GR, GRANIT, LEHM, art, ecke, erzVon, imVorraum, rausch } from './grube'
import { hillH } from './mountains'
import { Batch, setShadow } from './gfx/meshKit'
import { withSurface } from './gfx/surfaces'
import { stanze } from './marineMesh'
type THREE = typeof T
type G = T.Group
const CH = 6, C = GR.c
export interface GrubeBau { root: G; /** Zelle geändert: betroffene Stücke neu bauen */ neu: (i: number, j: number, k: number) => void; alles: () => void; lampe: (x: number, y: number, z: number, dx: number, dy: number, dz: number, an: number) => void; rahmen: T.LineSegments; risse: T.Mesh; waage: { x: number; z: number }; zeige: (innen: boolean) => void; dispose: () => void }
/** Fels der Erzgrube: nur die Flächen, die man sieht, mit rauer Oberfläche, Erzklumpen, Leitern, Holzausbau und Laternen. Das Licht kommt aus Stirnlampe und Laternen und steckt im Shader (keine echten Lichter). */
export function baueGrube(THREE: THREE, scene: T.Scene): GrubeBau {
  const cw = GR.hw + 0.35; stanze(THREE, scene, { x0: GR.e0, x1: GR.x0, z0: GR.z - cw, z1: GR.z + cw }, -1, 30)
  const root = new THREE.Group(), innen = new THREE.Group(); root.name = 'Erzgrube'; root.userData.fern = [GR.x0, GR.z, 700]; innen.userData.neu = true; root.add(innen); scene.add(root)
  const uni = { uP: { value: new THREE.Vector3() }, uD: { value: new THREE.Vector3(1, 0, 0) }, uA: { value: 1 }, uT: { value: 0 } }
  const mat = new THREE.ShaderMaterial({ uniforms: uni, side: THREE.DoubleSide, fog: false,
    vertexShader: `attribute vec3 farbe; attribute float hell; attribute float glanz; varying vec3 vF; varying vec3 vW; varying float vH; varying float vG;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){ vF = farbe; vH = hell; vG = glanz; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
#include <logdepthbuf_vertex>
}`,
    fragmentShader: `uniform vec3 uP; uniform vec3 uD; uniform float uA; uniform float uT; varying vec3 vF; varying vec3 vW; varying float vH; varying float vG;
#include <common>
#include <logdepthbuf_pars_fragment>
float h3(vec3 p){ p = fract(p * vec3(.1031, .11369, .13787)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
#include <logdepthbuf_fragment>
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); vec3 v = cameraPosition - vW; if (dot(n, v) < 0.) n = -n;
  float a = n3(vW * 2.1), b = n3(vW * 7.3 + 9.), c = n3(vW * 23.); float korn = .62 + .42 * a + .3 * (b - .5) + .22 * (c - .5);
  n = normalize(n + (vec3(b, n3(vW * 7.3 + 31.), c) - .5) * .55 * (1. - vG * .5));
  vec3 L = uP - vW; float l = length(L); L /= l; float kegel = smoothstep(.62, .93, dot(-L, uD)), dif = max(dot(n, L), 0.) * .85 + .15;
  float li = .035 + vH + uA * dif * (.3 + 1.5 * kegel) / (1. + l * l * .022);
  float sp = pow(max(dot(n, normalize(L + normalize(v))), 0.), 18.) * vG * (uA * (.35 + kegel) + vH) * 1.6, fun = vG * step(.965, h3(floor(vW * 55.) + floor(uT * 3. + h3(floor(vW * 55.)) * 7.))) * (li + .1) * 2.2;
  gl_FragColor = vec4(vF * mix(korn, 1., vG * .7) * li * vec3(1.06, 1., .9) + vF * sp + (vF * .5 + .5) * fun, 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })
  const stueck = new Map<string, T.Mesh>(), col = new THREE.Color(), farb = (c: number): [number, number, number] => { col.setHex(c); return [col.r, col.g, col.b] }
  const F: Record<number, [number, number, number]> = { [LEHM]: farb(0x84644a), 2: farb(0x6e7078), [GRANIT]: farb(0x8a6f6c), [FEST]: farb(0x3c3a3e) }
  /** Laternen: in jeder dritten freien Zelle mit Wand; ihr Schein steckt in den Ecken */
  const laternen: Array<{ x: number; y: number; z: number; nx: number; nz: number }> = []
  const lat = (i: number, j: number, k: number): { x: number; y: number; z: number; nx: number; nz: number } | null => { if (art(i, j, k) !== AIR || i < 0) return null; const v = imVorraum(i, j, k); if (v ? j !== GR.b0 + 1 || i % 2 || k === (GR.nz - 1) / 2 : (i * 2 + k * 3 + j * 5) % 7) return null; for (const [a, b] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const t = art(i + a, j, k + b); if (t !== AIR && t !== -1) { const e = ecke(i, j, k); return { x: e.x + C / 2 + a * (C / 2 - 0.3), y: e.y + (v ? 0.9 : 1.75), z: e.z + C / 2 + b * (C / 2 - 0.3), nx: -a, nz: -b } } } return null }
  const schub = (x: number, y: number, z: number): [number, number, number] => { const m = Math.min(1, Math.max(0, (x - GR.x0) / 1.2)); return [x + (rausch(x * 0.95 + 3, y * 0.95, z * 0.95) - 0.5) * 0.66 * m, y + (rausch(x * 0.95, y * 0.95 + 40, z * 0.95) - 0.5) * 0.16 * m, z + (rausch(x * 0.95, y * 0.95, z * 0.95 + 80) - 0.5) * 0.66 * m] }
  const SEITEN = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const, U = 4
  const baueStueck = (a: number, b: number, c: number) => {
    const key = `${a},${b},${c}`, alt = stueck.get(key); if (alt) { innen.remove(alt); alt.geometry.dispose(); stueck.delete(key) }
    const p: number[] = [], f: number[] = [], h: number[] = [], g: number[] = [], nahL = laternen.filter((l) => l.x > GR.x0 + a * CH * C - 7 && l.x < GR.x0 + (a + 1) * CH * C + 7 && Math.abs(l.z - (GR.z - (GR.nz * C) / 2 + (c + 0.5) * CH * C)) < CH * C * 0.5 + 7)
    const schein = (x: number, y: number, z: number, nx: number, ny: number, nz: number): number => { let s = Math.max(0, 1 - (x - GR.x0) / 9) * 0.45; for (const l of nahL) { const dx = l.x - x, dy = l.y - y, dz = l.z - z, q = dx * dx + dy * dy + dz * dz; if (q < 45) s += (0.75 / (1 + q * 0.5)) * (0.35 + 0.65 * Math.max(0, (dx * nx + dy * ny + dz * nz) / Math.sqrt(q + 0.01))) } return s }
    const ecke3 = (q: [number, number, number], fa: [number, number, number], hh: number, gg: number) => { p.push(...q); f.push(...fa); h.push(hh); g.push(gg) }
    for (let k = c * CH; k < Math.min(GR.nz, (c + 1) * CH); k++) for (let j = b * CH; j < Math.min(GR.ny, (b + 1) * CH); j++) for (let i = a * CH; i < Math.min(GR.nx, (a + 1) * CH); i++) {
      if (art(i, j, k) !== AIR) continue; const e = ecke(i, j, k)
      for (const [nx, ny, nz] of SEITEN) {
        const t = art(i + nx, j + ny, k + nz); if (t === AIR || t === -1) continue; const erz = erzVon(t), fa = erz ? F[2] : F[t] ?? F[2]
        const ox = e.x + (nx > 0 ? C : 0), oy = e.y + (ny > 0 ? C : 0), oz = e.z + (nz > 0 ? C : 0), ux = nx ? 0 : 1, uy = nx ? 1 : 0, wz = nz ? 0 : 1, wy = nz ? 1 : 0, at = (u: number, w: number): [number, number, number] => schub(ox + (ux * u * C) / U, oy + ((uy * u + wy * w) * C) / U, oz + (wz * w * C) / U)
        for (let u = 0; u < U; u++) for (let w = 0; w < U; w++) { const A = at(u, w), B = at(u + 1, w), D = at(u, w + 1), E = at(u + 1, w + 1), s = (q: [number, number, number]) => schein(q[0], q[1], q[2], -nx, -ny, -nz), l = [s(A), s(B), s(D), s(E)]; ecke3(A, fa, l[0], 0); ecke3(B, fa, l[1], 0); ecke3(E, fa, l[3], 0); ecke3(A, fa, l[0], 0); ecke3(E, fa, l[3], 0); ecke3(D, fa, l[2], 0) }
        // Erzklumpen ragen aus der Wand
        if (erz) { const fe = farb(erz.farbe), gl = erz.t === 10 ? 0.35 : erz.t === 11 ? 0.45 : 1, spitz = erz.t >= 15; for (let n = 0; n < (spitz ? 9 : 17); n++) { const r1 = rausch(i * 9.7 + n * 3.1, j * 7.3 + nx, k * 5.1 + ny * 3), r2 = rausch(i * 3.3 + 50, j * 9.1 + n * 2.7 + nz, k * 7.7 + nx * 2), r3 = rausch(n * 5.3 + 20, i + k * 3.1, j * 2.2 + ny + nz * 2), u = 0.12 + 0.76 * Math.min(1, Math.max(0, r1 * 1.6 - 0.3)), w = 0.12 + 0.76 * Math.min(1, Math.max(0, r2 * 1.6 - 0.3)), m = schub(ox + ux * u * C, oy + (uy * u + wy * w) * C, oz + wz * w * C), R = (spitz ? 0.08 : 0.07) + r3 * 0.13, li = schein(m[0], m[1], m[2], -nx, -ny, -nz)
          const O: Array<[number, number, number]> = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(([x, y, z], q) => { const s = R * (0.75 + 0.5 * ((r1 * 7 + q * 0.37) % 1)) * (spitz && x === -nx && y === -ny && z === -nz ? 2.4 : 1); return [m[0] + (x + (r2 - 0.5) * 0.5) * s, m[1] + (y + (r3 - 0.5) * 0.5) * s, m[2] + z * s] })
          for (const [x, y, z] of [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]]) for (const q of [x, y, z]) ecke3(O[q], fe, li, gl) } }
      }
    }
    if (!p.length) return; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('farbe', new THREE.Float32BufferAttribute(f, 3)); geo.setAttribute('hell', new THREE.Float32BufferAttribute(h, 1)); geo.setAttribute('glanz', new THREE.Float32BufferAttribute(g, 1)); const m = new THREE.Mesh(geo, mat); m.userData.neu = m.userData.noCast = true; innen.add(m); stueck.set(key, m)
  }
  // ── Leitern, Holzausbau, Laternen: Instanzen, bei jeder Änderung neu gezählt ──
  const S = (c: number, r = 0.7, m = 0, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e }), holzI = S(0x7a5636, 0.9, 0, 0x120c06), eisen = S(0x8d949b, 0.4, 0.7, 0x0c0d0e), glut = new THREE.MeshBasicMaterial({ color: 0xffc56a, toneMapped: false })
  const vorlage = (bau: (b: Batch) => void): T.InstancedMesh[] => { const g = new THREE.Group(), b = new Batch(THREE); bau(b); return b.build(g).map((o) => { const m = new THREE.InstancedMesh(o.geometry, o.material, 500); m.count = 0; m.frustumCulled = false; m.userData.neu = true; innen.add(m); return m }) }
  const leiter = vorlage((b) => { for (const s of [-1, 1]) b.box(holzI, 0.07, C, 0.07, s * 0.26, C / 2, 0); for (let i = 0; i < 7; i++) b.box(holzI, 0.52, 0.05, 0.05, 0, 0.2 + i * 0.34, 0) })
  const ausbau = vorlage((b) => { for (const s of [-1, 1]) b.box(holzI, 0.2, C - 0.1, 0.2, s * 0.98, C / 2, 0); b.box(holzI, 2.3, 0.22, 0.24, 0, C - 0.16, 0); for (const s of [-1, 1]) b.box(holzI, 0.12, 0.5, 0.12, s * 0.8, C - 0.42, 0, 0, 0, s * 0.8) })
  const lampen = vorlage((b) => { b.box(eisen, 0.05, 0.05, 0.3, 0, 0.32, -0.1).cyl(eisen, 0.09, 0.11, 0.05, 0, 0.18, 0.02, 10).cyl(eisen, 0.1, 0.1, 0.04, 0, -0.13, 0.02, 10).geo(new THREE.SphereGeometry(0.085, 12, 9).scale(1, 1.3, 1), glut, 0, 0.02, 0.02); for (let i = 0; i < 4; i++) b.cyl(eisen, 0.008, 0.008, 0.3, Math.sin(i * 1.571 + 0.78) * 0.095, 0.02, 0.02 + Math.cos(i * 1.571 + 0.78) * 0.095, 5) })
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), hoch = new THREE.Vector3(0, 1, 0), eins = new THREE.Vector3(1, 1, 1), setz = (l: T.InstancedMesh[], n: number, x: number, y: number, z: number, h: number) => { if (n >= 500) return; m4.compose(new THREE.Vector3(x, y, z), q4.setFromAxisAngle(hoch, h), eins); for (const m of l) m.setMatrixAt(n, m4) }
  const einbauten = () => {
    laternen.length = 0; let nl = 0, na = 0
    for (let k = 0; k < GR.nz; k++) for (let j = 0; j < GR.ny; j++) for (let i = 0; i < GR.nx; i++) {
      if (art(i, j, k) !== AIR) continue; const e = ecke(i, j, k), x = e.x + C / 2, z = e.z + C / 2, l = lat(i, j, k); if (l) laternen.push(l); if (imVorraum(i, j, k)) continue
      if (art(i, j + 1, k) === AIR && !imVorraum(i, j + 1, k)) for (const [a, b] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) if (art(i + a, j, k + b) > 0) { setz(leiter, nl++, x + a * (C / 2 - 0.28), e.y, z + b * (C / 2 - 0.28), a ? Math.PI / 2 : 0); break }
      // Holzausbau quer zum Gang
      if ((i + j + k) % 2 === 0 && art(i, j - 1, k) > 0 && art(i, j + 1, k) > 0) { if (art(i, j, k - 1) > 0 && art(i, j, k + 1) > 0) setz(ausbau, na++, x, e.y, z, Math.PI / 2); else if (art(i - 1, j, k) > 0 && art(i + 1, j, k) > 0) setz(ausbau, na++, x, e.y, z, 0) }
    }
    laternen.forEach((l, n) => setz(lampen, n, l.x, l.y, l.z, Math.atan2(l.nx, l.nz)))
    for (const [l, n] of [[leiter, nl], [ausbau, na], [lampen, laternen.length]] as const) for (const m of l) { m.count = Math.min(500, n); m.instanceMatrix.needsUpdate = true }
  }
  const alles = () => { einbauten(); for (let c = 0; c * CH < GR.nz; c++) for (let b = 0; b * CH < GR.ny; b++) for (let a = 0; a * CH < GR.nx; a++) baueStueck(a, b, c) }
  const neu = (i: number, j: number, k: number) => { const vor = laternen.length; einbauten(); const s = new Set<string>(), r = laternen.length !== vor ? 3 : 1; for (const a of [-r, 0, r]) for (const b of [-r, 0, r]) for (const c of [-r, 0, r]) { const x = Math.floor((i + a) / CH), y = Math.floor((j + b) / CH), z = Math.floor((k + c) / CH); if (x >= 0 && y >= 0 && z >= 0 && x * CH < GR.nx && y * CH < GR.ny && z * CH < GR.nz) s.add(`${x},${y},${z}`) } for (const t of s) { const [x, y, z] = t.split(',').map(Number); baueStueck(x, y, z) } }
  // ── Vorraum: Gleis, Lore mit Erz, Waage und Kasse ──
  const waage = { x: GR.x0 + 5.4, z: GR.z - 2.4 }
  { const b = new Batch(THREE), rot = S(0xb3261e, 0.55), dunkel = S(0x1f2328, 0.7, 0.3), gelb = S(0xf2b10c, 0.5), stahl = S(0x9aa3ab, 0.35, 0.8); const lx = GR.x0 + 7.4, lz = GR.z + 2.2
    for (const s of [-1, 1]) b.box(stahl, 32, 0.09, 0.07, GR.x0 - 7, 0.06, GR.z + 2.2 + s * 0.42); for (let i = 0; i < 27; i++) b.box(holzI, 0.18, 0.06, 1.3, GR.x0 - 22.4 + i * 1.2, 0.03, GR.z + 2.2)
    const lore = (x: number, z: number) => { b.box(dunkel, 1.5, 0.12, 0.8, x, 0.42, z); for (const s of [-1, 1]) { b.box(rot, 1.7, 0.75, 0.05, x, 0.9, z + s * 0.5, 0, s * 0.18); b.box(rot, 0.05, 0.75, 1, x + s * 0.82, 0.9, z, 0, 0, -s * 0.12); for (const t of [-0.5, 0.5]) b.geo(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 18), stahl, x + t, 0.24, z + s * 0.42, 0, Math.PI / 2) } }
    lore(lx, lz); lore(GR.x0 - 9, GR.z + 2.2); for (let i = 0; i < 26; i++) { const r = Math.abs(Math.sin(i * 91.7)) % 1, m = [S(0x6e6a66, 1), S(0xffc02e, 0.25, 0.85, 0x3a2600), S(0x2a2b2f, 0.8)][i % 3]; for (const [x, z] of [[lx, lz], [GR.x0 - 9, GR.z + 2.2]]) b.geo(new THREE.DodecahedronGeometry(0.13 + r * 0.08), m, x - 0.6 + (i % 6) * 0.24, 1.15 + (i % 3) * 0.06, z - 0.35 + Math.floor(i / 6) * 0.17, r * 6, r * 3) }
    b.box(dunkel, 1.5, 0.16, 1.1, waage.x, 0.08, waage.z).box(stahl, 1.3, 0.05, 0.95, waage.x, 0.19, waage.z).box(dunkel, 0.1, 1.3, 0.1, waage.x, 0.75, waage.z - 0.62).box(gelb, 0.8, 0.6, 0.14, waage.x, 1.55, waage.z - 0.62)
    // Mundloch: Türstock aus dicken Balken, Stützmauern, Schild
    const beton = withSurface(THREE, S(0x8d8a84, 0.95), 'rock', { scale: 2, bump: 0.08 }), kies = withSurface(THREE, S(0x857a69, 1), 'rock', { scale: 2 }), holz = withSurface(THREE, S(0x6f4d30, 0.9), 'wood', { bump: 0.03 })
    { const f = new THREE.Shape(); f.moveTo(-7, -0.3); f.lineTo(7, -0.3); f.lineTo(7, 7.4); f.lineTo(-7, 7.4); f.closePath(); const h = new THREE.Path(); h.moveTo(-3.6, 0); h.lineTo(-3.6, 4.8); h.lineTo(3.6, 4.8); h.lineTo(3.6, 0); h.closePath(); f.holes.push(h); b.geo(new THREE.ExtrudeGeometry(f, { depth: 0.7, bevelEnabled: false }).rotateY(Math.PI / 2), beton, GR.x0 - 0.7, 0, GR.z) }
    for (const x of [-0.9, 1.4]) { for (const s of [-1, 1]) b.box(holz, 0.42, 4.9, 0.42, GR.x0 + x, 2.4, GR.z + s * 3.35); b.box(holz, 0.46, 0.46, 7.6, GR.x0 + x, 4.72, GR.z); for (const s of [-1, 1]) b.box(holz, 0.26, 1.5, 0.26, GR.x0 + x, 4.1, GR.z + s * 2.8, 0, s * 0.8) }
    for (const s of [-1, 1]) { const n = 9; for (let i = 0; i < n; i++) { const xa = GR.e0 + ((GR.x0 - GR.e0) * (i + 0.5)) / n, hh = Math.max(0.5, hillH(xa, GR.z + s * 4.2) + 0.7); b.box(beton, (GR.x0 - GR.e0) / n + 0.02, hh + 0.4, 0.6, xa, hh / 2 - 0.2, GR.z + s * (GR.hw + 0.55)) } for (const x of [GR.x0 - 6, GR.x0 - 14]) { b.box(dunkel, 0.1, 2.6, 0.1, x, 1.3, GR.z + s * (GR.hw - 0.05)); b.geo(new THREE.SphereGeometry(0.16, 12, 9), glut, x, 2.7, GR.z + s * (GR.hw - 0.05)) } }
    b.box(kies, GR.x0 - GR.e0 + 12, 0.1, GR.hw * 2 + 0.5, (GR.x0 + GR.e0) / 2 - 5, -0.03, GR.z)
    // Förderturm neben dem Eingang
    const tx = GR.x0 - 26, tz = GR.z + 9, ty = hillH(tx, tz); for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { b.box(rot, 0.3, 14, 0.3, tx + sx * 1.6, ty + 7, tz + sz * 1.6, 0, sz * 0.05, -sx * 0.05) } for (let i = 1; i < 6; i++) { const w = 3.9 - i * 0.24; for (const s of [-1, 1]) { b.box(rot, w, 0.16, 0.16, tx, ty + i * 2.4, tz + (s * w) / 2); b.box(rot, 0.16, 0.16, w, tx + (s * w) / 2, ty + i * 2.4, tz) } }
    b.box(dunkel, 3.2, 0.2, 3.2, tx, ty + 13.9, tz); for (const s of [-1, 1]) { b.geo(new THREE.TorusGeometry(1.25, 0.12, 10, 36), dunkel, tx + s * 0.6, ty + 15.4, tz, Math.PI / 2); for (let i = 0; i < 6; i++) b.geo(new THREE.CylinderGeometry(0.045, 0.045, 2.4, 6), stahl, tx + s * 0.6, ty + 15.4, tz, 0, (i / 6) * Math.PI) } b.box(S(0x5b6470, 0.7), 5, 3.2, 5, tx, ty + 1.6, tz).box(dunkel, 5.4, 0.2, 5.4, tx, ty + 3.3, tz)
    b.build(root); setShadow(root)
    const c = document.createElement('canvas'); c.width = 1024; c.height = 200; const x = c.getContext('2d')!; x.fillStyle = '#5a3d25'; x.fillRect(0, 0, 1024, 200); x.strokeStyle = '#2f2013'; x.lineWidth = 10; for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(0, i * 50); x.lineTo(1024, i * 50 + 4); x.stroke() } x.fillStyle = '#ffc63a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 104px Georgia, serif'; x.fillText('ERZGRUBE', 512, 74); x.font = '700 58px Georgia, serif'; x.fillText('Goldader', 512, 156); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sm = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.25), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12 })); sm.position.set(GR.x0 - 1.22, 6, GR.z); sm.rotation.y = -Math.PI / 2; root.add(sm)
  }
  const rahmen = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(C * 0.985, C * 0.985, C * 0.985)), new THREE.LineBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.8 })); rahmen.visible = false; rahmen.userData.neu = true; innen.add(rahmen)
  const risse = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!; x.strokeStyle = 'rgba(0,0,0,.85)'; x.lineWidth = 5; for (let a = 0; a < 9; a++) { let w = (a / 9) * 6.283, px = 128, py = 128; x.beginPath(); x.moveTo(px, py); for (let i = 0; i < 6; i++) { w += Math.sin(a * 7.3 + i * 2.9) * 0.6; px += Math.cos(w) * 20; py += Math.sin(w) * 20; x.lineTo(px, py) } x.stroke() } const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); m.visible = false; m.renderOrder = 4; m.userData.neu = true; innen.add(m); return m })()
  alles()
  return { root, neu, alles, rahmen, risse, waage, lampe: (x, y, z, dx, dy, dz, an) => { uni.uP.value.set(x, y, z); uni.uD.value.set(dx, dy, dz); uni.uA.value = an; uni.uT.value = (performance.now() / 1000) % 1000 }, zeige: (an) => { innen.visible = an }, dispose: () => { scene.remove(root); mat.dispose() } }
}
