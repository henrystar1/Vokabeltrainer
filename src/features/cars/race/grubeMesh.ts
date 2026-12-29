import type * as T from 'three'
import { AIR, FEST, GR, GRANIT, LEHM, art, ecke, erzVon, gStand, halteFest, imVorraum, rausch } from './grube'
import { aufFels, gesteinAn, halteKerben, haut, kerben } from './grubeFels'
import { hillH } from './mountains'
import { Batch, setShadow } from './gfx/meshKit'
import { withSurface } from './gfx/surfaces'
import { stanze } from './marineMesh'
type THREE = typeof T
type G = T.Group
const CH = 6, C = GR.c
export interface GrubeBau { root: G; /** Zellen geändert: betroffene Stücke neu bauen */ neu: (l: ReadonlyArray<{ i: number; j: number; k: number }>) => void; alles: () => void; lampe: (x: number, y: number, z: number, dx: number, dy: number, dz: number, an: number) => void; /** angepeilte Stelle leuchtet auf (null = keine) */ ziel: (c: { x: number; y: number; z: number } | null, farbe: number, staerke: number) => void; /** Stücke rund um einen Punkt neu, verteilt auf mehrere Bilder */ rund: (x: number, y: number, z: number, r: number) => void; /** Brocken fallen aus der Wand */ brocken: (x: number, y: number, z: number, n: number, boden: number, farbe?: number) => void; tick: (dt: number) => void; waage: { x: number; z: number }; zeige: (innen: boolean) => void; dispose: () => void }
/** Fels der Erzgrube: nur die Flächen, die man sieht, mit rauer Oberfläche, Erzklumpen, Holzausbau und Laternen. Das Licht kommt aus Stirnlampe und Laternen und steckt im Shader (keine echten Lichter). */
export function baueGrube(THREE: THREE, scene: T.Scene): GrubeBau {
  const cw = GR.hw + 0.35; stanze(THREE, scene, { x0: GR.e0, x1: GR.x0, z0: GR.z - cw, z1: GR.z + cw }, -1, 30)
  const root = new THREE.Group(), innen = new THREE.Group(); root.name = 'Erzgrube'; root.userData.fern = [GR.x0, GR.z, 700]; innen.userData.neu = true; root.add(innen); scene.add(root)
  const uni = { uP: { value: new THREE.Vector3() }, uD: { value: new THREE.Vector3(1, 0, 0) }, uA: { value: 1 }, uT: { value: 0 }, /** Hallenlicht: je mehr ausgehöhlt ist, desto heller */ uH: { value: 0 }, uZ: { value: new THREE.Vector4(0, -999, 0, 0) }, uZc: { value: new THREE.Color(1, 0.8, 0.3) } }
  const mat = new THREE.ShaderMaterial({ uniforms: uni, side: THREE.DoubleSide, fog: false,
    vertexShader: `attribute vec3 farbe; attribute float hell; attribute float glanz; varying vec3 vF; varying vec3 vW; varying vec3 vN; varying float vH; varying float vG;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){ vF = farbe; vH = hell; vG = glanz; vN = normal; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
#include <logdepthbuf_vertex>
}`,
    fragmentShader: `uniform float uH; uniform vec3 uP; uniform vec3 uD; uniform float uA; uniform float uT; uniform vec4 uZ; uniform vec3 uZc; varying vec3 vF; varying vec3 vW; varying vec3 vN; varying float vH; varying float vG;
#include <common>
#include <logdepthbuf_pars_fragment>
float h3(vec3 p){ p = fract(p * vec3(.1031, .11369, .13787)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
// kantige Bruchstücke: Abstand zur Fuge und Nummer des Brockens
vec3 h33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
vec2 stein(vec3 p){ vec3 b = floor(p - .5); float f1 = 9., f2 = 9., id = 0.; for (int i = 0; i < 8; i++) { vec3 c = b + vec3(mod(float(i), 2.), mod(floor(float(i) * .5), 2.), floor(float(i) * .25)), q = h33(c), e = c + .2 + .6 * q - p; float d = dot(e, e); if (d < f1) { f2 = f1; f1 = d; id = q.x; } else if (d < f2) f2 = d; } return vec2(sqrt(f2) - sqrt(f1), id); }
void main(){
#include <logdepthbuf_fragment>
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); vec3 v = cameraPosition - vW; if (dot(n, v) < 0.) n = -n; vec3 gn = normalize(vN); if (vG < .01) n = normalize(mix(n, gn, .62));
  float a = n3(vW * 2.1), b = n3(vW * 7.3 + 9.), c = n3(vW * 23.); float korn = .62 + .42 * a + .3 * (b - .5) + .22 * (c - .5);
  // Schichten, Risse und Bruchkanten
  float sch = vW.y * 2.6 + a * 2.4 + n3(vW * .6) * 3., band = abs(fract(sch) - .5) * 2.; korn *= .86 + .2 * smoothstep(.1, .5, band);
  vec3 wp = vW * vec3(1., 1.35, 1.) + (vec3(a, b, n3(vW * 2.1 + 40.)) - .5) * .5; vec2 s1 = stein(wp * .95), s2 = stein(wp * 2.7 + 7.); float riss = smoothstep(.0, .07, s1.x) * (.55 + .45 * smoothstep(.0, .1, s2.x)); korn *= mix(1., (.72 + .28 * riss) * (.78 + .32 * s1.y + .18 * s2.y), 1. - vG); n = normalize(n + (h33(vec3(s1.y, s2.y, .5) * 91.) - .5) * .42 * (1. - vG));
  n = normalize(n + (vec3(b, n3(vW * 7.3 + 31.), c) - .5) * .55 * (1. - vG * .5));
  vec3 L = uP - vW; float l = length(L); L /= l; float kegel = smoothstep(.62, .93, dot(-L, uD)), dif = max(dot(n, L), 0.) * .85 + .15;
  float li = .035 + vH + uH * (.72 + .4 * n.y + .22 * n.x) + uA * dif * (.3 + 1.5 * kegel) / (1. + l * l * .022);
  float sp = pow(max(dot(n, normalize(L + normalize(v))), 0.), 18.) * vG * (uA * (.35 + kegel) + vH) * 1.6, fun = vG * step(.965, h3(floor(vW * 55.) + floor(uT * 3. + h3(floor(vW * 55.)) * 7.))) * (li + .1) * 2.2;
  vec3 zd = abs(vW - uZ.xyz); float zm = uZ.w * (1. - smoothstep(.75, 1.75, length(zd))) * (.55 + .45 * sin(uT * 5.)) * (1. - .75 * riss + .25);
  gl_FragColor = vec4(uZc * zm * .5 + vF * mix(korn, 1., vG * .7) * li * vec3(1.06, 1., .9) + vF * sp + (vF * .5 + .5) * fun, 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })
  /** was als Nächstes drankommt, während ein Schwung in Arbeit ist */ let naechste = new Set<string>()
  let offen = new Set<string>(); const bereit = new Map<string, T.BufferGeometry | null>(), stueck = new Map<string, T.Mesh>(), col = new THREE.Color(), farb = (c: number): [number, number, number] => { col.setHex(c); return [col.r, col.g, col.b] }
  const F: Record<number, [number, number, number]> = { [LEHM]: farb(0x84644a), 2: farb(0x6e7078), [GRANIT]: farb(0x8a6f6c), [FEST]: farb(0x3c3a3e) }
  /** Laternen: in jeder dritten freien Zelle mit Wand; ihr Schein steckt in den Ecken */
  const laternen: Array<{ x: number; y: number; z: number; nx: number; nz: number }> = []
  const lat = (i: number, j: number, k: number): { x: number; y: number; z: number; nx: number; nz: number } | null => { if (art(i, j, k) !== AIR || i < 0) return null; const v = imVorraum(i, j, k); if (v ? j !== GR.b0 + 1 || i % 2 || k === (GR.nz - 1) / 2 : (i * 2 + k * 3 + j * 5) % 7) return null; for (const [a, b] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const t = art(i + a, j, k + b); if (t !== AIR && t !== -1) { const e = ecke(i, j, k); return { ...((y: number) => { const q = aufFels(e.x + C / 2 + (a * C) / 2, y, e.z + C / 2 + (b * C) / 2, a, 0, b); return { x: q[0] - a * 0.24, y, z: q[2] - b * 0.24 } })(e.y + (v ? 0.9 : 1.75)), nx: -a, nz: -b } } } return null }
  const tausche = (key: string, geo: T.BufferGeometry | null) => { const alt = stueck.get(key); if (alt) { innen.remove(alt); alt.geometry.dispose(); stueck.delete(key) } if (!geo) return; const m = new THREE.Mesh(geo, mat); m.userData.neu = m.userData.noCast = true; m.frustumCulled = false; innen.add(m); stueck.set(key, m) }
  const rechne = (a: number, b: number, c: number): T.BufferGeometry | null => {
    const q = haut(a, b, c, CH); if (!q) return null; const nV = q.p.length / 3, p = q.p, no = q.n, f: number[] = [], h: number[] = [], g: number[] = new Array<number>(nV).fill(0), ix = q.ix
    const nahL = laternen.filter((l) => l.x > GR.x0 + a * CH * C - 7 && l.x < GR.x0 + (a + 1) * CH * C + 7 && Math.abs(l.z - (GR.z - (GR.nz * C) / 2 + (c + 0.5) * CH * C)) < CH * C * 0.5 + 7)
    const schein = (x: number, y: number, z: number, nx: number, ny: number, nz: number): number => { let s = Math.max(0, 1 - (x - GR.x0) / 9) * 0.45; for (const l of nahL) { const dx = l.x - x, dy = l.y - y, dz = l.z - z, w = dx * dx + dy * dy + dz * dz; if (w < 45) s += (0.75 / (1 + w * 0.5)) * (0.35 + 0.65 * Math.max(0, (dx * nx + dy * ny + dz * nz) / Math.sqrt(w + 0.01))) } return s }
    for (let v = 0; v < nV; v++) { const x = p[v * 3], y = p[v * 3 + 1], z = p[v * 3 + 2], nx = no[v * 3], ny = no[v * 3 + 1], nz = no[v * 3 + 2], t = gesteinAn(x, y, z, nx, ny, nz), erz = erzVon(t), F0 = erz ? F[2] : F[t] ?? F[2], m = erz ? 0.12 + 0.5 * Math.max(0, rausch(x * 1.7, y * 1.7, z * 1.7) - 0.35) : 0, fe = erz ? farb(erz.farbe) : F0; f.push(F0[0] + (fe[0] - F0[0]) * m, F0[1] + (fe[1] - F0[1]) * m, F0[2] + (fe[2] - F0[2]) * m); h.push(schein(x, y, z, nx, ny, nz)) }
    // Erzklumpen stecken in der Felsfläche
    const O = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const
    for (let k = c * CH; k < Math.min(GR.nz, (c + 1) * CH); k++) for (let j = b * CH; j < Math.min(GR.ny, (b + 1) * CH); j++) for (let i = a * CH; i < Math.min(GR.nx, (a + 1) * CH); i++) {
      if (art(i, j, k) !== AIR) continue; const e = ecke(i, j, k)
      for (const [nx, ny, nz] of O) {
        const erz = erzVon(art(i + nx, j + ny, k + nz)); if (!erz) continue; const ox = e.x + (nx > 0 ? C : 0), oy = e.y + (ny > 0 ? C : 0), oz = e.z + (nz > 0 ? C : 0), ux = nx ? 0 : 1, uy = nx ? 1 : 0, wz = nz ? 0 : 1, wy = nz ? 1 : 0, fe = farb(erz.farbe), gl = erz.t === 10 ? 0.35 : erz.t === 11 ? 0.45 : 1, spitz = erz.t >= 15
        for (let n = 0; n < (spitz ? 9 : 17); n++) {
          const r1 = rausch(i * 9.7 + n * 3.1, j * 7.3 + nx, k * 5.1 + ny * 3), r2 = rausch(i * 3.3 + 50, j * 9.1 + n * 2.7 + nz, k * 7.7 + nx * 2), r3 = rausch(n * 5.3 + 20, i + k * 3.1, j * 2.2 + ny + nz * 2), u = 0.12 + 0.76 * Math.min(1, Math.max(0, r1 * 1.6 - 0.3)), w = 0.12 + 0.76 * Math.min(1, Math.max(0, r2 * 1.6 - 0.3)), m = aufFels(ox + ux * u * C, oy + (uy * u + wy * w) * C, oz + wz * w * C, nx, ny, nz), R = (spitz ? 0.08 : 0.07) + r3 * 0.13, li = schein(m[0], m[1], m[2], -nx, -ny, -nz), v0 = p.length / 3
          O.forEach(([x, y, z], q2) => { const s = R * (0.75 + 0.5 * ((r1 * 7 + q2 * 0.37) % 1)) * (spitz && x === -nx && y === -ny && z === -nz ? 2.4 : 1); p.push(m[0] + (x + (r2 - 0.5) * 0.5) * s, m[1] + (y + (r3 - 0.5) * 0.5) * s, m[2] + z * s); no.push(x, y, z); f.push(...fe); h.push(li); g.push(gl) })
          for (const t of [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]]) ix.push(v0 + t[0], v0 + t[1], v0 + t[2])
        }
      }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); geo.setAttribute('farbe', new THREE.Float32BufferAttribute(f, 3)); geo.setAttribute('hell', new THREE.Float32BufferAttribute(h, 1)); geo.setAttribute('glanz', new THREE.Float32BufferAttribute(g, 1)); geo.setIndex(ix); return geo
  }
  // ── Holzausbau, Laternen: Instanzen, bei jeder Änderung neu gezählt ──
  const S = (c: number, r = 0.7, m = 0, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e }), holzI = S(0x7a5636, 0.9, 0, 0x120c06), eisen = S(0x8d949b, 0.4, 0.7, 0x0c0d0e), glut = new THREE.MeshBasicMaterial({ color: 0xffc56a, toneMapped: false })
  const vorlage = (bau: (b: Batch) => void): T.InstancedMesh[] => { const g = new THREE.Group(), b = new Batch(THREE); bau(b); return b.build(g).map((o) => { const m = new THREE.InstancedMesh(o.geometry, o.material, 500); m.count = 0; m.frustumCulled = false; m.userData.neu = true; innen.add(m); return m }) }
  const ausbau = vorlage((b) => { for (const s of [-1, 1]) b.box(holzI, 0.2, C - 0.1, 0.2, s * 0.98, C / 2, 0); b.box(holzI, 2.3, 0.22, 0.24, 0, C - 0.16, 0); for (const s of [-1, 1]) b.box(holzI, 0.12, 0.5, 0.12, s * 0.8, C - 0.42, 0, 0, 0, s * 0.8) })
  const lampen = vorlage((b) => { b.box(eisen, 0.05, 0.05, 0.3, 0, 0.32, -0.1).cyl(eisen, 0.09, 0.11, 0.05, 0, 0.18, 0.02, 10).cyl(eisen, 0.1, 0.1, 0.04, 0, -0.13, 0.02, 10).geo(new THREE.SphereGeometry(0.085, 12, 9).scale(1, 1.3, 1), glut, 0, 0.02, 0.02); for (let i = 0; i < 4; i++) b.cyl(eisen, 0.008, 0.008, 0.3, Math.sin(i * 1.571 + 0.78) * 0.095, 0.02, 0.02 + Math.cos(i * 1.571 + 0.78) * 0.095, 5) })
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), hoch = new THREE.Vector3(0, 1, 0), eins = new THREE.Vector3(1, 1, 1), setz = (l: T.InstancedMesh[], n: number, x: number, y: number, z: number, h: number) => { if (n >= 500) return; m4.compose(new THREE.Vector3(x, y, z), q4.setFromAxisAngle(hoch, h), eins); for (const m of l) m.setMatrixAt(n, m4) }
  const einbauten = () => {
    { const q = Math.max(0, Math.min(1, (gStand.weg.size - 500) / 4500)); uni.uH.value = 1.6 * q * (2 - q) } laternen.length = 0; let na = 0
    for (let k = 0; k < GR.nz; k++) for (let j = 0; j < GR.ny; j++) for (let i = 0; i < GR.nx; i++) {
      if (art(i, j, k) !== AIR) continue; const e = ecke(i, j, k), x = e.x + C / 2, z = e.z + C / 2, l = lat(i, j, k); if (l) laternen.push(l); if (imVorraum(i, j, k)) continue
      // Holzausbau quer zum Gang
      if ((i + j + k) % 2 === 0 && art(i, j - 1, k) > 0 && art(i, j + 1, k) > 0) { if (art(i, j, k - 1) > 0 && art(i, j, k + 1) > 0) setz(ausbau, na++, x, e.y, z, Math.PI / 2); else if (art(i - 1, j, k) > 0 && art(i + 1, j, k) > 0) setz(ausbau, na++, x, e.y, z, 0) }
    }
    laternen.forEach((l, n) => setz(lampen, n, l.x, l.y, l.z, Math.atan2(l.nx, l.nz)))
    for (const [l, n] of [[ausbau, na], [lampen, laternen.length]] as const) for (const m of l) { m.count = Math.min(500, n); m.instanceMatrix.needsUpdate = true }
  }
  const alles = () => { einbauten(); halteFest(); halteKerben(); naechste.clear(); for (let c = 0; c * CH < GR.nz; c++) for (let b = 0; b * CH < GR.ny; b++) for (let a = 0; a * CH < GR.nx; a++) tausche(`${a},${b},${c}`, rechne(a, b, c)); offen.clear(); for (const g of bereit.values()) g?.dispose(); bereit.clear() }
  /** Neu zu bauende Stücke, auf mehrere Bilder verteilt. Getauscht wird erst, wenn alle fertig sind: So entsteht zwischendurch nie ein Loch in der Wand. */
  const merk = (i: number, j: number, k: number, r: number) => { for (const a of [-r, 0, r]) for (const b of [-r, 0, r]) for (const c of [-r, 0, r]) { const x = Math.floor((i + a) / CH), y = Math.floor((j + b) / CH), z = Math.floor((k + c) / CH); if (x >= 0 && y >= 0 && z >= 0 && x * CH < GR.nx && y * CH < GR.ny && z * CH < GR.nz) naechste.add(`${x},${y},${z}`) } }
  const neu = (l: ReadonlyArray<{ i: number; j: number; k: number }>) => { const vor = laternen.length; einbauten(); const r = laternen.length !== vor ? 3 : 1; for (const q of l) merk(q.i, q.j, q.k, r) }
  const rund = (x: number, y: number, z: number, r: number) => { for (const a of [-r, r]) for (const b of [-r, r]) for (const c of [-r, r]) merk(Math.floor((x + a - GR.x0) / C), Math.floor((y + b) / C) + GR.b0, Math.floor((z + c - GR.z) / C + GR.nz / 2), 0) }
  // Brocken, die aus der Wand brechen
  const NB = 40, brM = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.16), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true, emissive: 0x15130f }), NB), br: Array<{ x: number; y: number; z: number; vx: number; vy: number; vz: number; s: number; t: number; b: number; w: number } | null> = Array.from({ length: NB }, () => null), bE = new THREE.Euler(), bQ = new THREE.Quaternion(), bV = new THREE.Vector3(), bS = new THREE.Vector3(); let brN = 0; brM.frustumCulled = false; brM.userData.neu = true; brM.visible = false; for (let i = 0; i < NB; i++) { brM.setMatrixAt(i, m4.makeScale(0, 0, 0)); brM.setColorAt(i, col.setHex(0x6e7078)) } innen.add(brM)
  const brocken = (x: number, y: number, z: number, n: number, b: number, farbe = 0x7a746c) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 0.6 + Math.random() * 1.8; br[brN] = { x: x + (Math.random() - 0.5) * 0.9, y: y + (Math.random() - 0.5) * 0.9, z: z + (Math.random() - 0.5) * 0.9, vx: Math.cos(a) * v, vy: Math.random() * 2, vz: Math.sin(a) * v, s: (n < 4 ? 0.15 : 0.35) + Math.random() * (n < 4 ? 0.3 : 0.75), t: 0, b, w: Math.random() * 9 }; brM.setColorAt(brN, col.setHex(farbe).multiplyScalar(0.8 + Math.random() * 0.4)); brN = (brN + 1) % NB } if (brM.instanceColor) brM.instanceColor.needsUpdate = true; brM.visible = true }
  const tick = (dt: number) => { if (!offen.size && naechste.size) { offen = naechste; naechste = new Set(); halteFest(); halteKerben() } const t0 = performance.now(); while (offen.size) { const t = offen.values().next().value!; offen.delete(t); const [x, y, z] = t.split(',').map(Number); bereit.get(t)?.dispose(); bereit.set(t, rechne(x, y, z)); if (performance.now() - t0 > 7) break } if (!offen.size && bereit.size) { for (const [k, g] of bereit) tausche(k, g); bereit.clear() } if (!brM.visible) return; let da = false; for (let i = 0; i < NB; i++) { const q = br[i]; if (!q) continue; da = true; q.t += dt; q.vy -= 11 * dt; q.x += q.vx * dt; q.z += q.vz * dt; q.y += q.vy * dt; if (q.y < q.b + 0.07 * q.s) { q.y = q.b + 0.07 * q.s; q.vy = q.vy < -1.5 ? -q.vy * 0.25 : 0; q.vx *= 0.6; q.vz *= 0.6 } const k = q.s * Math.min(1, Math.max(0, 4.5 - q.t)); brM.setMatrixAt(i, m4.compose(bV.set(q.x, q.y, q.z), bQ.setFromEuler(bE.set(q.w + q.x * 3, q.w * 2 + q.z * 3, 0)), bS.setScalar(k))); if (q.t > 4.5) br[i] = null } brM.instanceMatrix.needsUpdate = true; if (!da) brM.visible = false }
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
    { const c2 = document.createElement('canvas'); c2.width = 512; c2.height = 320; const y = c2.getContext('2d')!; y.fillStyle = '#f0b000'; y.fillRect(0, 0, 512, 320); y.fillStyle = '#1b1e22'; y.fillRect(14, 14, 484, 292); y.textAlign = 'center'; y.fillStyle = '#ffd05a'; y.font = '900 62px Arial'; y.fillText('NEUES FELD', 256, 96); y.fillStyle = '#fff'; y.font = '700 38px Arial'; y.fillText('Hier setzt du die', 256, 168); y.fillText('Grube zurück.', 256, 214); y.fillText('Werkzeug bleibt.', 256, 268); const t2 = new THREE.CanvasTexture(c2); t2.colorSpace = THREE.SRGBColorSpace; const m2 = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.06), new THREE.MeshStandardMaterial({ map: t2, roughness: 0.7, emissive: 0xffffff, emissiveMap: t2, emissiveIntensity: 0.3 })); m2.position.set(GR.x0 - 3, 1.75, GR.z - GR.hw + 0.06); root.add(m2) }
  }
  alles()
  return { root, neu, alles, rund, brocken, tick, ziel: (c, farbe, st) => { if (c) { uni.uZ.value.set(c.x, c.y, c.z, st); uni.uZc.value.setHex(farbe) } else uni.uZ.value.w = 0 }, waage, lampe: (x, y, z, dx, dy, dz, an) => { uni.uP.value.set(x, y, z); uni.uD.value.set(dx, dy, dz); uni.uA.value = an; uni.uT.value = (performance.now() / 1000) % 1000 }, zeige: (an) => { innen.visible = an }, dispose: () => { kerben.clear(); scene.remove(root); mat.dispose() } }
}
