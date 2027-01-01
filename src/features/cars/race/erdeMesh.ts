import type * as T from 'three'
type THREE = typeof T
/** Umrisse der Kontinente (Länge, Breite), grob von Hand */
const LAND: ReadonlyArray<readonly number[]> = [
  [-17, 15, -17, 21, -10, 30, -6, 35, 10, 37, 20, 32, 32, 31, 35, 28, 43, 12, 51, 12, 42, -2, 40, -15, 35, -24, 28, -33, 18, -34, 12, -17, 9, -1, 9, 4, -8, 4, -13, 9],
  [-9, 37, -9, 43, -1, 44, -4, 48, 2, 51, 8, 54, 10, 57, 11, 54, 20, 54, 24, 59, 30, 60, 22, 61, 25, 65, 18, 62, 17, 57, 13, 55, 11, 59, 5, 59, 6, 62, 14, 68, 26, 71, 41, 67, 60, 69, 60, 50, 50, 45, 40, 47, 36, 45, 28, 41, 23, 37, 19, 42, 13, 45, 18, 40, 16, 38, 11, 43, 8, 44, 3, 42, 0, 38, -5, 36],
  [-5, 50, 1, 51, 0, 54, -3, 58, -6, 56, -3, 54], [-10, 52, -6, 52, -6, 55, -9, 55], [-24, 64, -14, 65, -16, 66, -23, 66],
  [26, 40, 36, 42, 42, 42, 50, 45, 60, 50, 60, 69, 75, 73, 105, 77, 140, 73, 178, 69, 178, 65, 163, 60, 156, 52, 155, 59, 140, 59, 136, 54, 140, 48, 129, 42, 127, 35, 125, 39, 121, 39, 122, 31, 117, 24, 108, 21, 109, 12, 103, 10, 104, 1, 100, 7, 98, 16, 90, 22, 80, 15, 78, 8, 73, 18, 67, 25, 57, 26, 50, 30, 56, 25, 60, 22, 52, 16, 43, 13, 35, 28, 36, 36, 27, 37],
  [131, 32, 137, 35, 141, 40, 145, 44, 141, 43, 139, 38, 133, 35], [114, -22, 114, -34, 124, -33, 135, -34, 141, -38, 150, -37, 153, -27, 146, -19, 142, -11, 140, -17, 136, -12, 130, -12, 122, -18],
  [-168, 66, -156, 71, -125, 70, -95, 72, -82, 68, -94, 60, -82, 54, -78, 62, -65, 59, -56, 52, -66, 45, -75, 38, -81, 31, -80, 25, -84, 30, -97, 27, -97, 20, -90, 21, -87, 16, -83, 10, -79, 8, -88, 13, -105, 20, -112, 28, -117, 33, -124, 41, -124, 48, -135, 58, -150, 60, -164, 55, -158, 60],
  [-79, 8, -72, 12, -60, 9, -50, 0, -35, -6, -39, -15, -48, -27, -58, -36, -65, -42, -69, -53, -74, -50, -73, -37, -70, -18, -76, -14, -81, -5], [-55, 60, -43, 60, -22, 70, -20, 81, -55, 82, -68, 77, -54, 70], [-85, 22, -75, 20, -78, 22], [-74, 18, -68, 18, -70, 20],
  [109, 1, 117, 6, 119, 1, 115, -4, 110, -3], [95, 5, 104, -3, 105, -6, 100, -1], [105, -6, 115, -8, 106, -7.6], [119, 1, 125, 1, 121, -5], [131, -1, 141, -3, 150, -10, 140, -8], [44, -16, 50, -15, 47, -25, 44, -23], [172, -35, 178, -38, 174, -41, 168, -46, 172, -42], [120, 18, 125, 12, 126, 7, 122, 10], [80, 9, 82, 7, 80, 6], [145, -41, 148, -41, 147, -43], [-90, 76, -62, 82, -80, 83, -95, 80], [-85, 73, -62, 66, -72, 64, -78, 70, -90, 71], [-120, 69, -102, 69, -105, 73, -120, 73],
]
/** Trockene Gegenden, Gebirge, Wald: [Länge, Breite, Halbachsen, Farbe] */
const FLECK: ReadonlyArray<readonly [number, number, number, number, string]> = [
  [5, 23, 24, 8, '#d9b67a'], [25, 24, 12, 7, '#dcb97f'], [47, 23, 11, 8, '#d6b078'], [62, 31, 10, 6, '#c2a06c'], [75, 40, 16, 5, '#bfa674'], [103, 42, 14, 5, '#c0a878'], [88, 33, 14, 4, '#a8977c'], [133, -25, 15, 7, '#c98d55'], [122, -27, 8, 6, '#c08a55'], [20, -24, 7, 6, '#c9a268'], [-112, 34, 8, 6, '#bd9a68'], [-104, 26, 5, 5, '#b99865'], [-69, -24, 3, 9, '#b8956a'], [-68, -42, 5, 8, '#a6966f'], [-71, -33, 2, 12, '#8f8571'],
  [-62, -5, 14, 9, '#1f6a34'], [22, 0, 10, 6, '#256f36'], [113, 1, 6, 4, '#226b35'], [100, 62, 42, 7, '#31573a'], [-100, 57, 24, 6, '#31593c'], [20, 62, 12, 5, '#35603f'], [-85, 37, 9, 7, '#4b7a41'], [12, 50, 14, 5, '#58833f'], [110, 28, 10, 6, '#4c7a3f'], [78, 22, 8, 8, '#8a8a4e'],
]
const W = 2048, HH = 1024, px = (lo: number) => ((lo + 180) / 360) * W, py = (la: number) => ((90 - la) / 180) * HH
const flaeche = (w: number, h: number, f: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!); return c }
const wuerfel = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
function erdKarte(): HTMLCanvasElement {
  return flaeche(W, HH, (g) => {
    const r = wuerfel(77), m = g.createLinearGradient(0, 0, 0, HH); for (const [k, c] of [[0, '#2c5a86'], [0.2, '#17497f'], [0.5, '#0f4f92'], [0.8, '#154579'], [1, '#2f5f88']] as const) m.addColorStop(k, c); g.fillStyle = m; g.fillRect(0, 0, W, HH)
    const weg = () => { g.beginPath(); for (const p of LAND) { for (let i = 0; i < p.length; i += 2) { const x = px(p[i]), y = py(p[i + 1]); if (i) g.lineTo(x, y); else g.moveTo(x, y) } g.closePath() } }
    // flaches Wasser an den Küsten, dann das Land mit unruhigem Rand
    g.lineJoin = 'round'; for (const [b, a] of [[26, 0.1], [14, 0.18], [6, 0.35]]) { weg(); g.strokeStyle = `rgba(70,175,190,${a})`; g.lineWidth = b; g.stroke() }
    weg(); g.fillStyle = '#4a7a3d'; g.fill(); g.strokeStyle = '#4a7a3d'; g.lineWidth = 4; g.stroke(); g.save(); weg(); g.clip()
    for (const [lo, la, a, b, c] of FLECK) for (let i = 0; i < 46; i++) { const w = r() * 6.283, e = Math.sqrt(r()); g.globalAlpha = 0.34; g.fillStyle = c; g.beginPath(); g.ellipse(px(lo + Math.cos(w) * e * a), py(la + Math.sin(w) * e * b), 8 + r() * 22, 5 + r() * 12, r() * 3, 0, 7); g.fill() }
    for (let i = 0; i < 2600; i++) { g.globalAlpha = 0.1; g.fillStyle = r() < 0.5 ? '#1d3b1d' : '#cdbb8c'; g.beginPath(); g.arc(r() * W, r() * HH, 1 + r() * 5, 0, 7); g.fill() }
    g.globalAlpha = 1; for (let x = 0; x < W; x += 6) { const n = py(69 + Math.sin(x * 0.021) * 3 + r() * 3); g.fillStyle = 'rgba(232,238,242,.75)'; g.fillRect(x, 0, 7, n) } g.fillStyle = '#eef3f6'; g.beginPath(); g.ellipse(px(-42), py(73), 60, 46, 0, 0, 7); g.fill(); g.restore()
    for (let x = 0; x < W; x += 3) { g.fillStyle = '#f1f5f8'; g.fillRect(x, py(-70 + Math.sin(x * 0.013) * 4 + Math.sin(x * 0.05) * 1.5), 4, HH); g.fillRect(x, 0, 4, py(82 + Math.sin(x * 0.02) * 2)) }
  })
}
/** Rauschen im Raum, mehrere Stufen übereinander (0 … 1) */
function rauschen(saat: number) {
  const h = (x: number, y: number, z: number): number => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ saat; n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }, w = (t: number) => t * t * (3 - 2 * t)
  const eins = (x: number, y: number, z: number, p: number): number => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = w(x - X), b = w(y - Y), c = w(z - Z), m = (q: number) => (p ? ((q % p) + p) % p : q), g = (i: number, k: number, l: number) => h(m(X + i), m(Y + k), Z + l), l = (u: number, v: number, t: number) => u + (v - u) * t; return l(l(l(g(0, 0, 0), g(1, 0, 0), a), l(g(0, 1, 0), g(1, 1, 0), a), b), l(l(g(0, 0, 1), g(1, 0, 1), a), l(g(0, 1, 1), g(1, 1, 1), a), b), c) }
  /** p = Kachelgröße (0 = ohne) */
  return (x: number, y: number, z: number, n: number, p = 0): number => { let s = 0, a = 0.5, q = 1, sum = 0; for (let i = 0; i < n; i++) { s += a * eins(x * q, y * q, z * q, p * q); sum += a; a *= 0.52; q *= 2 } return s / sum }
}
const weich = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Bild Punkt für Punkt rechnen: [r, g, b, a] */
const punkte = (w: number, h: number, f: (x: number, y: number) => readonly [number, number, number, number]): HTMLCanvasElement => flaeche(w, h, (g) => { const d = g.createImageData(w, h); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const c = f(x, y); d.data[i] = c[0]; d.data[i + 1] = c[1]; d.data[i + 2] = c[2]; d.data[i + 3] = c[3] } g.putImageData(d, 0, 0) })
function wolken(): HTMLCanvasElement {
  const n = rauschen(4711), w = 1024, h = 512
  return punkte(w, h, (x, y) => {
    const la = Math.PI / 2 - ((y + 0.5) / h) * Math.PI, lo = (x / w) * Math.PI * 2, c = Math.cos(la), X = Math.cos(lo) * c * 3.2, Y = Math.sin(la) * 4.6, Z = Math.sin(lo) * c * 3.2, v = n(X + 7, Y, Z, 3) * 1.6, d = n(X + v * 1.5 + 20, Y * 1.25 + v, Z + 20, 6)
    // viel am Äquator und in den gemäßigten Breiten, wenig über den Wüsten
    const g = Math.abs(la) * 57.3, band = 0.085 * Math.cos(g * 0.105) + 0.02, a = weich(0.49 - band, 0.6 - band, d); return [255, 255, 255, Math.round(245 * a)]
  })
}
const cache = new WeakMap<object, { erde: T.CanvasTexture; wolke: T.CanvasTexture }>(), fest = new Map<string, T.Texture>()
/** Teure Bilder nur einmal malen: Rakete, ISS und Weltall teilen sie sich */
const einmal = (k: string, f: () => T.Texture): T.Texture => { let t = fest.get(k); if (!t) { t = f(); t.userData.live = true; fest.set(k, t) } return t }
const texturen = (THREE: THREE) => { let q = cache.get(THREE); if (!q) { const t = (c: HTMLCanvasElement) => { const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.wrapS = THREE.RepeatWrapping; x.anisotropy = 4; x.userData.live = true; return x }; q = { erde: t(erdKarte()), wolke: t(wolken()) }; cache.set(THREE, q) } return q }
/** Dünner blauer Schein am Rand der Kugel */
export function lufthuelle(THREE: THREE, r: number, farbe: number, kraft = 1): T.Mesh {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { f: { value: new THREE.Color(farbe) }, k: { value: kraft } }, vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec3 n;varying vec3 e;void main(){n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;\n#include <logdepthbuf_vertex>\n}', fragmentShader: '#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform vec3 f;uniform float k;varying vec3 n;varying vec3 e;void main(){\n#include <logdepthbuf_fragment>\nfloat a=clamp(-dot(normalize(n),normalize(e)),0.,1.);a=pow(a,1.6)*k;gl_FragColor=vec4(f*min(a*3.,1.3),min(a*2.4,1.));}' })
  return new THREE.Mesh(new THREE.SphereGeometry(r, 64, 40), m)
}
/** Die Erde mit Kontinenten, Wolken und Lufthülle; Radius 1, Größe über scale */
export function baueErde(THREE: THREE): { g: T.Group; tick: (sek: number) => void } {
  const t = texturen(THREE), g = new THREE.Group(), e = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.MeshBasicMaterial({ map: t.erde, fog: false })), w = new THREE.Mesh(new THREE.SphereGeometry(1.0035, 96, 64), new THREE.MeshBasicMaterial({ map: t.wolke, transparent: true, depthWrite: false, fog: false, opacity: 0.95 }))
  // feine Schäfchenwolken und Geländestruktur, damit die Erde auch aus 400 km Höhe scharf aussieht
  const n = rauschen(99), fein = (q: HTMLCanvasElement, x: number, y: number) => { const t = new THREE.CanvasTexture(q); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.live = true; return t }
  const fw = einmal('fw', () => fein(punkte(512, 512, (x, y) => { const a = n(x / 64, y / 64, 1, 5, 8), m = n(x / 170.67, y / 170.67, 5, 2, 3); return [255, 255, 255, Math.round(235 * weich(0.5, 0.64, a) * weich(0.42, 0.58, m))] }), 14, 7)), fg = einmal('fg', () => fein(punkte(512, 512, (x, y) => { const a = n(x / 32, y / 32, 9, 5, 16) - 0.5; return a < 0 ? [8, 20, 26, Math.round(Math.min(1, -a * 2.2) * 150)] : [255, 250, 228, Math.round(Math.min(1, a * 2) * 62)] }), 20, 10))
  const huelle = (r: number, map: T.Texture, o: number) => { const q = new THREE.Mesh(new THREE.SphereGeometry(r, 96, 64), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: o, depthWrite: false, fog: false })); return q }, e2 = huelle(1.0006, fg, 1), w2 = huelle(1.0022, fw, 0.8); e.add(e2); w.add(w2)
  g.add(e, w, lufthuelle(THREE, 1.028, 0x5aa8ff, 0.9)); return { g, tick: (s) => { e.rotation.y = s * 0.0016; w.rotation.y = s * 0.0021 } }
}
/** Mond, Mars, Venus, Jupiter: Kugel mit Textur, Radius 1 */
export function bauePlanet(THREE: THREE, id: string): T.Mesh {
  const r = wuerfel(id.length * 977 + id.charCodeAt(0)), grund: Record<string, [string, string, string]> = { mond: ['#a9a9a6', '#73746f', '#d5d4cd'], mars: ['#b85a32', '#7b3519', '#dd9462'], venus: ['#dcb877', '#b58a46', '#f2dfb0'], jupiter: ['#cfa57c', '#9a6742', '#efdcc0'] }, [a, d, h] = grund[id] ?? grund.mond
  const t = einmal(`planet-${id}`, () => { const c = flaeche(1024, 512, (g) => {
    g.fillStyle = a; g.fillRect(0, 0, 1024, 512)
    if (id === 'jupiter') { for (let y = 0; y < 512; y += 2) { const q = Math.sin(y * 0.055) + Math.sin(y * 0.13) * 0.5; g.fillStyle = q > 0 ? h : d; g.globalAlpha = Math.abs(q) * 0.42; g.fillRect(0, y, 1024, 2) } for (let i = 0; i < 700; i++) { g.globalAlpha = 0.16; g.fillStyle = r() < 0.5 ? h : d; g.beginPath(); g.ellipse(r() * 1024, r() * 512, 20 + r() * 50, 2 + r() * 4, 0, 0, 7); g.fill() } g.globalAlpha = 0.9; g.fillStyle = '#b4502f'; g.beginPath(); g.ellipse(700, 330, 46, 24, 0, 0, 7); g.fill(); g.globalAlpha = 0.6; g.strokeStyle = h; g.lineWidth = 6; g.stroke() }
    else {
      const meere = id === 'mond' ? [[420, 190, 90, 60], [520, 160, 60, 46], [590, 200, 50, 44], [330, 250, 70, 70], [470, 270, 40, 26]] : [[300, 260, 130, 36], [640, 230, 110, 30], [820, 320, 90, 30]]
      for (const [x, y, w, b] of meere) for (let i = 0; i < 40; i++) { g.globalAlpha = 0.09; g.fillStyle = d; g.beginPath(); g.ellipse(x + (r() - 0.5) * w, y + (r() - 0.5) * b, w * (0.3 + r() * 0.5), b * (0.3 + r() * 0.5), r(), 0, 7); g.fill() }
      for (let i = 0; i < (id === 'venus' ? 90 : 620); i++) { const x = r() * 1024, y = r() * 512, q = 1.5 + r() ** 4 * 26, z = 1 / Math.max(0.3, Math.sin((y / 512) * Math.PI)); g.globalAlpha = 0.34; g.fillStyle = d; g.beginPath(); g.ellipse(x, y, q * z, q, 0, 0, 7); g.fill(); g.globalAlpha = 0.42; g.strokeStyle = h; g.lineWidth = Math.max(0.8, q * 0.16); g.beginPath(); g.ellipse(x - q * 0.08, y - q * 0.1, q * z, q, 0, 2.6, 5.4); g.stroke() }
      if (id === 'mars') { g.globalAlpha = 0.85; g.fillStyle = '#f4ede4'; g.fillRect(0, 0, 1024, 16); g.fillRect(0, 498, 1024, 14) } if (id === 'venus') for (let i = 0; i < 300; i++) { g.globalAlpha = 0.14; g.fillStyle = h; g.beginPath(); g.ellipse(r() * 1024, r() * 512, 60 + r() * 120, 4 + r() * 10, 0.1, 0, 7); g.fill() }
    }
  }), x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; return x })
  const k = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.MeshBasicMaterial({ map: t, fog: false })); if (id === 'venus' || id === 'mars') k.add(lufthuelle(THREE, 1.03, id === 'mars' ? 0xd98a5a : 0xf2dca0, 0.6)); return k
}
/** Sternenhimmel mit Milchstraße; folgt der Kamera */
export function baueSterne(THREE: THREE, weit = 5200): T.Group {
  const r = wuerfel(31337), g = new THREE.Group(), schicht = (n: number, gr: number, band: boolean) => {
    const p = new Float32Array(n * 3), c = new Float32Array(n * 3), f = new THREE.Color(); for (let i = 0; i < n; i++) { let u = r() * 2 - 1; if (band) u = (r() + r() + r() - 1.5) * 0.24; const a = r() * 6.283, s = Math.sqrt(1 - u * u); let x = Math.cos(a) * s, y = u, z = Math.sin(a) * s; if (band) { const k = 0.9, yy = y * Math.cos(k) - x * Math.sin(k); x = x * Math.cos(k) + y * Math.sin(k); y = yy } p.set([x * weit, y * weit, z * weit], i * 3); f.setHSL(r() < 0.3 ? 0.08 : 0.6, 0.45, (band ? 0.3 : 0.5) + r() * 0.45); c.set([f.r, f.g, f.b], i * 3) }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); q.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = new THREE.Points(q, new THREE.PointsMaterial({ size: gr, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false, transparent: true })); m.frustumCulled = false; m.renderOrder = -5; g.add(m) }
  schicht(2200, 1.5, false); schicht(260, 2.8, false); schicht(2600, 1.1, true); return g
}
