import type * as T from 'three'
import type { MenschDaten } from './menschDaten'
type THREE = typeof T
/** Oberflächen der Figuren: Haut, Gesicht, Augen, Stoff, Schuhe, Haarsträhnen. Alles gerechnet, geteilt von allen Figuren. */
const zufall = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647
const cv = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })!] }
const rgb = (h: string): [number, number, number] => { const v = parseInt(h.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255] }
const kl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
/** Bereiche im Kleidungsbild (Vorderseite, Rücken, Ärmel, Hose), 1024 × 1024 */
const FELD: Record<string, [number, number, number, number]> = { front: [0, 0, 384, 512], back: [384, 0, 384, 512], armL: [768, 0, 256, 256], armR: [768, 256, 256, 256], pantsF: [0, 512, 384, 256], pantsB: [384, 512, 384, 256], legL: [768, 512, 256, 256], legR: [768, 768, 256, 256] }
interface Geteilt { straehnen: T.DataTexture; bump: T.CanvasTexture; poren: T.CanvasTexture; schuh: T.DataTexture }
let geteilt: Geteilt | null = null
export function stoffe(THREE: THREE): Geteilt {
  if (geteilt) return geteilt; const r = zufall(5)
  // Haarsträhnen: R = Höhe der Strähne, G = Helligkeit, B = Büschel (nächster Punkt im Raster)
  const N = 256, C = 20, d = new Uint8Array(N * N * 4), p = Array.from({ length: C * C }, () => [r(), r(), r()]), q = N / C
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const cx = Math.floor(x / q), cy = Math.floor(y / q); let bd = 1e9, bv = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const c = p[((cy + b + C) % C) * C + ((cx + a + C) % C)], dx = (cx + a + c[0]) * q - x, dy = (cy + b + c[1]) * q - y, e = dx * dx + dy * dy; if (e < bd) { bd = e; bv = c[2] } } const i = (y * N + x) * 4; d[i] = r() * 255; d[i + 1] = r() * 255; d[i + 2] = kl(1 - Math.sqrt(bd) / 13 + bv * 0.35) * 255; d[i + 3] = 255 }
  const straehnen = new THREE.DataTexture(d, N, N); straehnen.wrapS = straehnen.wrapT = THREE.RepeatWrapping; straehnen.magFilter = THREE.LinearFilter; straehnen.minFilter = THREE.LinearMipmapLinearFilter; straehnen.generateMipmaps = true; straehnen.needsUpdate = true
  // Stoff: Gewebe, Falten, Nähte als Höhenbild
  const [bc, b] = cv(1024, 1024); b.fillStyle = '#808080'; b.fillRect(0, 0, 1024, 1024)
  const falte = (x0: number, y0: number, x1: number, y1: number, bend: number, w: number, a: number) => { for (const [k, o] of [[255, 0], [0, w * 0.8]] as const) { b.strokeStyle = `rgba(${k},${k},${k},${a / 5})`; for (let j = 5; j > 0; j--) { b.lineWidth = (w * j) / 3; b.beginPath(); b.moveTo(x0, y0 + o); b.quadraticCurveTo((x0 + x1) / 2 + bend, (y0 + y1) / 2 + bend + o, x1, y1 + o); b.stroke() } } }
  for (const [k, [x, y, w, h]] of Object.entries(FELD)) {
    b.save(); b.beginPath(); b.rect(x, y, w, h); b.clip(); const rumpf = k === 'front' || k === 'back'
    for (let i = 0; i < (rumpf ? 17 : 8); i++) { const yy = y + h * (rumpf ? 0.35 + r() * 0.62 : 0.15 + r() * 0.8), xx = x + r() * w, l = w * (0.18 + r() * 0.3); falte(xx - l / 2, yy, xx + l / 2, yy + (r() - 0.5) * h * 0.2, (r() - 0.5) * 50, 12 + r() * 16, 0.2 + r() * 0.22) }
    if (rumpf) for (const s of [0.13, 0.87]) for (let i = 0; i < 5; i++) falte(x + w * s, y + h * (0.22 + i * 0.035), x + w * (s + (s < 0.5 ? 0.2 : -0.2) * (0.6 + r() * 0.6)), y + h * (0.27 + i * 0.07), 10, 6, 0.4)
    b.fillStyle = 'rgba(0,0,0,.6)'; if (k.startsWith('pants')) for (let i = 0; i < w; i += 5) b.fillRect(x + i, y, 2, h * 0.16); else b.fillRect(x, y + h * 0.945, w, 3); b.restore()
  }
  const id = b.getImageData(0, 0, 1024, 1024), px = id.data; for (let i = 0; i < px.length; i += 4) { const w = (r() - 0.5) * 3; px[i] = px[i + 1] = px[i + 2] = px[i] + w } b.putImageData(id, 0, 0)
  const bump = new THREE.CanvasTexture(bc); bump.anisotropy = 4; bump.wrapS = bump.wrapT = THREE.RepeatWrapping
  // Schuh: R Streifen, G Schnürsenkel, B Sohle, A Nähte (x = Ferse → Spitze, y = rund herum)
  const S = 256, bild = (f: (g: CanvasRenderingContext2D) => void) => { const [, g] = cv(S, S); g.fillStyle = '#000'; g.fillRect(0, 0, S, S); f(g); return g.getImageData(0, 0, S, S).data }, beide = (g: CanvasRenderingContext2D, f: () => void) => { f(); g.save(); g.translate(0, S); g.scale(1, -1); f(); g.restore() }
  const sR = bild((g) => beide(g, () => { g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(S * 0.18, S * 0.4); g.quadraticCurveTo(S * 0.34, S * 0.17, S * 0.66, S * 0.335); g.stroke() })), sG = bild((g) => { g.fillStyle = '#777'; g.beginPath(); g.ellipse(S * 0.52, S * 0.5, S * 0.2, S * 0.062, 0, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; for (let i = 0; i < 6; i++) { const q = S * (0.37 + i * 0.056); g.beginPath(); g.moveTo(q, S * 0.415); g.lineTo(q + 5, S * 0.585); g.moveTo(q, S * 0.585); g.lineTo(q + 5, S * 0.415); g.stroke() } })
  const sB = bild((g) => beide(g, () => { g.fillStyle = '#fff'; g.fillRect(0, 0, S, S * 0.232) })), sA = bild((g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); beide(g, () => { g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, S * 0.234); g.lineTo(S, S * 0.234); g.stroke(); g.fillStyle = 'rgba(0,0,0,.16)'; for (let i = 0; i < 40; i++) g.fillRect((i * S) / 40, S * 0.13, 2, S * 0.06); g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.ellipse(S * 0.21, S * 0.5, S * 0.12, S * 0.05, 0, 0, 7); g.fill() }) })
  const sd = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { sd[i * 4] = sR[i * 4]; sd[i * 4 + 1] = sG[i * 4]; sd[i * 4 + 2] = sB[i * 4]; sd[i * 4 + 3] = sA[i * 4] } const schuh = new THREE.DataTexture(sd, S, S); schuh.magFilter = THREE.LinearFilter; schuh.minFilter = THREE.LinearMipmapLinearFilter; schuh.generateMipmaps = true; schuh.needsUpdate = true
  const [pc, pg] = cv(256, 256); pg.fillStyle = '#808080'; pg.fillRect(0, 0, 256, 256); for (let i = 0; i < 5200; i++) { const v = (r() * 255) | 0; pg.fillStyle = `rgba(${v},${v},${v},.16)`; pg.beginPath(); pg.arc(r() * 256, r() * 256, 0.6 + r() * 1.3, 0, 7); pg.fill() } const poren = new THREE.CanvasTexture(pc); poren.wrapS = poren.wrapT = THREE.RepeatWrapping; poren.repeat.set(9, 9)
  return (geteilt = { straehnen, bump, poren, schuh })
}
type Sh = { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }
export function flicken<M extends T.Material>(m: M, key: string, vs: (s: string) => string, fs: (s: string) => string, un: Record<string, unknown> = {}): M { m.onBeforeCompile = (s) => { const q = s as unknown as Sh; Object.assign(q.uniforms, un); q.vertexShader = vs(q.vertexShader); q.fragmentShader = fs(q.fragmentShader) }; m.customProgramCacheKey = () => key; return m }
const nix = (s: string) => s
/** Licht scheint an den Rändern der Haut leicht rötlich durch */
const hautFS = (s: string) => s.replace('#include <opaque_fragment>', 'float rimS = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0); outgoingLight += diffuseColor.rgb * vec3(0.12, 0.05, 0.03) * rimS;\n#include <opaque_fragment>')
export const gesichtMat = (THREE: THREE, c: string): T.MeshStandardMaterial => flicken(new THREE.MeshStandardMaterial({ color: c, roughness: 0.56, bumpMap: stoffe(THREE).poren, bumpScale: 0.35 }), 'm-gesicht', nix, hautFS)
export const hautMat = (THREE: THREE, c: string): T.MeshStandardMaterial => flicken(new THREE.MeshStandardMaterial({ color: c, roughness: 0.58 }), 'm-haut', (s) => s.replace('#include <common>', '#include <common>\nattribute float aMask; varying float vMask;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMask = aMask;'), (s) => hautFS(s).replace('#include <common>', '#include <common>\nvarying float vMask;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(1.0), vec3(1.0, 0.80, 0.77), vMask);'))
export const stoffMat = (THREE: THREE, c: T.ColorRepresentation, r = 0.84, m = 0, bump = 1): T.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, bumpMap: stoffe(THREE).bump, bumpScale: bump, side: THREE.DoubleSide })
export function schuhMat(THREE: THREE, c: T.ColorRepresentation, sohle: string, streif: string, senkel: string): T.MeshStandardMaterial {
  const C = (x: string) => ({ value: new THREE.Color(x) })
  return flicken(new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }), 'm-schuh', (s) => s.replace('#include <common>', '#include <common>\nvarying vec2 vSu;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSu = uv;'), (s) => s.replace('#include <common>', '#include <common>\nvarying vec2 vSu; uniform vec3 uSole, uStripe, uLace; uniform sampler2D tShoe;').replace('#include <color_fragment>', '#include <color_fragment>\nvec4 sm = texture2D(tShoe, vSu); diffuseColor.rgb = mix(mix(mix(diffuseColor.rgb, uStripe, sm.r), uLace, sm.g), uSole, sm.b) * sm.a;'), { tShoe: { value: stoffe(THREE).schuh }, uSole: C(sohle), uStripe: C(streif), uLace: C(senkel) })
}
/** Haar aus Schichten derselben Fläche: jede Strähne endet in anderer Höhe. `flach` 1 = angelegt, 0 = steht ab */
export const haarMat = (THREE: THREE, c: string, flach: number, dichte = 4): T.MeshStandardMaterial => flicken(new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, side: THREE.DoubleSide }), 'm-haar',
  (s) => s.replace('#include <common>', '#include <common>\nattribute float aShell, aDens, aLen; attribute vec3 aComb; uniform float uFlat; varying float vSh, vDn; varying vec2 vHu;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(objectNormal + aComb * 0.35 * aShell);').replace('#include <begin_vertex>', 'float hl = aLen; vec3 transformed = position + normal * (0.0012 + hl * aShell * (1.0 - uFlat) + 0.004 * aShell * uFlat) + aComb * hl * uFlat * aShell; vSh = aShell; vDn = aDens; vHu = uv;'),
  (s) => s.replace('#include <common>', '#include <common>\nuniform sampler2D tStr; uniform float uRep; varying float vSh, vDn; varying vec2 vHu;').replace('#include <color_fragment>', '#include <color_fragment>\nvec4 st = texture2D(tStr, vHu * uRep); vec4 cl = texture2D(tStr, vHu * uRep * 0.31); float hh = (0.45 + 0.55 * st.r) * (0.55 + 0.45 * cl.b) * smoothstep(0.05, 0.95, vDn * 1.25 + (st.g - 0.75) * 0.9); if (vSh > hh) discard; diffuseColor.rgb *= (0.45 + 0.85 * vSh) * (0.5 + 0.95 * st.g) * (0.88 + 0.2 * cl.b);'),
  { uFlat: { value: flach }, tStr: { value: stoffe(THREE).straehnen }, uRep: { value: dichte } })

export interface Gesicht { haut: string; haar: string; /** 0–2 */ braue: number; /** Bartschatten 0–1 */ bart: number; mann: number; /** Haaransatz abgedunkelt (0 = Glatze) */ ansatz: number; n: 512 | 1024 }
const gesichter = new Map<string, T.CanvasTexture>(), augen = new Map<string, T.CanvasTexture>()
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export function gesichtTex(THREE: THREE, D: MenschDaten, L: Gesicht): T.CanvasTexture {
  const key = Object.values(L).join(), da = gesichter.get(key); if (da) return da
  const M = D.maske!, N = L.n, f = 1024 / N, [c, g] = cv(N, N), id = g.createImageData(N, N), o = id.data, off = 1024 * 1024 * 4, S = rgb(L.haut), H = rgb(L.haar), hell = (S[0] + S[1] + S[2]) / 765, w = 1 - L.mann
  const lippe = [S[0] * (0.8 + 0.05 * w), S[1] * (0.6 - 0.04 * w), S[2] * 0.6], braue = [0.5, 0.68, 0.85][L.braue] * (1 - 0.2 * w); let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, z = new Float32Array(129 * 129).map(() => R() - 0.5)
  const rausch = (x: number, y: number) => { const a = x | 0, b = y | 0, fx = x - a, fy = y - b, k = b * 129 + a; return lerp(lerp(z[k], z[k + 1], fx), lerp(z[k + 129], z[k + 130], fx), fy) }
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) {
    const X = x * f, Y = y * f, k = (Y * 1024 + X) * 4, n = rausch(X / 8, Y / 8) * 0.05 + rausch(X / 40, Y / 40) * 0.07 + (R() - 0.5) * 0.035, rot = (M[k + 2] / 255) * (0.8 + 0.15 * w), tief = M[off + k + 1] / 255, lp = (M[k] / 255) * 0.85, bw = (M[k + 1] / 255) * braue, be = (M[off + k] / 255) * L.bart, hl = (M[off + k + 2] / 255) * L.ansatz
    for (let q = 0; q < 3; q++) { let v = S[q] * (1 + n) * (1 - tief * (q ? 0.52 : 0.38)) * (1 - rot * [0.02, 0.17, 0.15][q]); v = lerp(v, lippe[q] * (1 + n), lp); v = lerp(v, H[q] * 0.55 + 10 * hell, be); v = lerp(v, H[q] * 0.75, Math.max(bw, hl)); if (tief > 0.78) v *= 1 - (tief - 0.78) * 3.2; o[i + q] = v } o[i + 3] = 255
  }
  g.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = N > 512 ? 8 : 2; t.wrapS = THREE.RepeatWrapping; gesichter.set(key, t)
  // Vorschau im Laden probiert vieles durch: große Bilder nicht unbegrenzt behalten
  if (N > 512) { const alt = [...gesichter.keys()].filter((q) => q.endsWith(',1024')); if (alt.length > 14) { gesichter.get(alt[0])?.dispose(); gesichter.delete(alt[0]) } }
  return t
}
export function augenTex(THREE: THREE, col: string): T.CanvasTexture {
  const da = augen.get(col); if (da) return da; const [c, g] = cv(256, 256), C = new THREE.Color(col), r = zufall(3)
  g.fillStyle = '#e9e4dc'; g.fillRect(0, 0, 256, 256); const q = g.createRadialGradient(128, 128, 40, 128, 128, 128); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(190,110,95,.55)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256)
  const R = 47; g.fillStyle = `#${C.clone().multiplyScalar(0.55).getHexString()}`; g.beginPath(); g.arc(128, 128, R, 0, 7); g.fill()
  for (let i = 0; i < 230; i++) { const a = r() * 6.283; g.strokeStyle = `#${C.clone().multiplyScalar(0.6 + r() * 1.1).getHexString()}`; g.globalAlpha = 0.6; g.lineWidth = 1 + r(); g.beginPath(); g.moveTo(128 + Math.cos(a) * 16, 128 + Math.sin(a) * 16); g.lineTo(128 + Math.cos(a + 0.05) * (R - 5 - r() * 8), 128 + Math.sin(a + 0.05) * (R - 5 - r() * 8)); g.stroke() }
  g.globalAlpha = 1; g.strokeStyle = 'rgba(15,12,10,.75)'; g.lineWidth = 5; g.beginPath(); g.arc(128, 128, R - 1, 0, 7); g.stroke(); g.fillStyle = '#060505'; g.beginPath(); g.arc(128, 128, 18, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(141, 114, 6, 0, 7); g.fill()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; augen.set(col, t); return t
}
