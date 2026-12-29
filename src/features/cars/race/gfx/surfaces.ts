import type * as T from 'three'

type THREE = typeof T

/** Oberflächen: kachelbare Graustufen-Muster (0,5 = neutral), die gleichzeitig Helligkeit und Relief liefern. Sie werden in Weltkoordinaten aufgetragen – es braucht keine UVs, und nichts ist verzerrt. */
export type Surface = 'plaster' | 'brick' | 'concrete' | 'grass' | 'asphalt' | 'rock' | 'wood' | 'bark'
const SIZE = 512
/** Kachelgröße in Metern */
const SCALE: Record<Surface, number> = { plaster: 5, brick: 2.4, concrete: 6, grass: 7, asphalt: 6, rock: 14, wood: 2.2, bark: 1.4 }
/** feine Streifen und Fugen: genaue Rechnung, sonst entstehen Punktmuster */
const GENAU: ReadonlySet<Surface> = new Set(['wood', 'bark', 'brick'])
const cache = new Map<Surface, T.CanvasTexture>()

function makeCanvas(kind: Surface): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = SIZE
  const g = c.getContext('2d')!, S = SIZE
  let s = 1234 + kind.length * 991
  const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  const gray = (v: number, a: number) => `rgba(${v},${v},${v},${a})`
  g.fillStyle = '#808080'; g.fillRect(0, 0, S, S)
  /** weiche Flecken, über den Rand gekachelt */
  const blobs = (n: number, r0: number, r1: number, a: number) => {
    for (let i = 0; i < n; i++) {
      const x = R() * S, y = R() * S, r = r0 + R() * (r1 - r0), v = R() < 0.5 ? 0 : 255
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        if (x + ox < -r || x + ox > S + r || y + oy < -r || y + oy > S + r) continue
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); gr.addColorStop(0, gray(v, a)); gr.addColorStop(1, gray(v, 0)); g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r)
      }
    }
  }
  /** feines Korn direkt in die Bildpunkte (statt zehntausender Rechtecke) */
  const grain = (n: number, a: number, w = 1, h = 1) => {
    const im = g.getImageData(0, 0, S, S), d = im.data
    for (let i = 0; i < n; i++) { const v = R() < 0.5 ? 0 : 255, q = a * R(), x0 = Math.floor(R() * S), y0 = Math.floor(R() * S); for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const k = ((y & (S - 1)) * S + (x & (S - 1))) * 4; for (let c = 0; c < 3; c++) d[k + c] += (v - d[k + c]) * q } }
    g.putImageData(im, 0, 0)
  }
  if (kind === 'brick') {
    const rows = 32, cols = 10, h = S / rows, w = S / cols
    g.fillStyle = '#a6a6a6'; g.fillRect(0, 0, S, S)
    for (let y = 0; y < rows; y++) for (let x = -1; x < cols; x++) {
      const v = 84 + R() * 62, ox = (y % 2) * w * 0.5
      g.fillStyle = gray(v, 1); g.fillRect(x * w + ox + 1.5, y * h + 1.5, w - 3, h - 3)
      if (x === -1 || (x === cols - 1 && ox)) { g.fillRect((x === -1 ? cols - 1 : -1) * w + ox + 1.5, y * h + 1.5, w - 3, h - 3) }
    }
    blobs(30, 30, 110, 0.12); grain(30000, 0.16)
  } else if (kind === 'plaster') { blobs(50, 30, 150, 0.1); grain(60000, 0.2, 2, 2); grain(20000, 0.18) }
  else if (kind === 'concrete') {
    blobs(60, 30, 160, 0.14); grain(50000, 0.14)
    for (let i = 0; i < 26; i++) { const x = R() * S, y = R() * S, l = 40 + R() * 160; const gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, gray(0, 0.14)); gr.addColorStop(1, gray(0, 0)); g.fillStyle = gr; g.fillRect(x, y, 2 + R() * 10, l) }
    g.strokeStyle = gray(30, 0.75); g.lineWidth = 3; g.strokeRect(0, 0, S, S); g.beginPath(); g.moveTo(0, S / 2); g.lineTo(S, S / 2); g.stroke()
    for (const [x, y] of [[40, 40], [S - 40, 40], [40, S - 40], [S - 40, S - 40], [40, S / 2 - 40], [S - 40, S / 2 - 40], [40, S / 2 + 40], [S - 40, S / 2 + 40]]) { g.fillStyle = gray(40, 0.7); g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill() }
  } else if (kind === 'grass') {
    blobs(70, 20, 120, 0.13)
    for (let i = 0; i < 26000; i++) { const v = 40 + R() * 190, x = R() * S, y = R() * S, a = R() * 6.28, l = 4 + R() * 9; g.strokeStyle = gray(v, 0.34); g.lineWidth = 0.8 + R(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke() }
  } else if (kind === 'asphalt') {
    blobs(40, 40, 140, 0.12); grain(70000, 0.4); grain(9000, 0.45, 2, 2)
    g.lineCap = 'round'
    for (let i = 0; i < 4; i++) { let x = R() * S, y = R() * S, a = R() * 6.28; g.strokeStyle = gray(10, 0.6); g.lineWidth = 1 + R(); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 12; k++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * 12; y += Math.sin(a) * 12; g.lineTo(x, y) } g.stroke() }
  } else if (kind === 'rock') {
    // Fels: kachelbares Grat-Rauschen in mehreren Größen, leicht geschichtet
    const T0 = 64, tab = new Float32Array(T0 * T0).map(() => R()), n2 = (x: number, y: number, per: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v), at = (a: number, b: number) => tab[(((b % per) + per) % per) * T0 + (((a % per) + per) % per)]; return (at(i, j) * (1 - su) + at(i + 1, j) * su) * (1 - sv) + (at(i, j + 1) * (1 - su) + at(i + 1, j + 1) * su) * sv }
    const im = g.createImageData(S, S)
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const a = x / S, b = y / S, w = n2(a * 5, b * 5, 5) * 0.16; let v = 0, am = 0.42
      for (const p of [6, 13, 27, 55]) { v += am * (1 - Math.abs(2 * n2((a + w) * p, (b + w * 0.6) * p, p) - 1)); am *= 0.56 }
      const k = (y * S + x) * 4, q = Math.max(0, Math.min(255, (v - 0.12) * 285 + (R() - 0.5) * 16)); im.data[k] = im.data[k + 1] = im.data[k + 2] = q; im.data[k + 3] = 255
    }
    g.putImageData(im, 0, 0)
  }
  else { for (let x = 0; x < S; x += 2) { g.fillStyle = gray(R() < 0.5 ? 0 : 255, 0.12 + R() * (kind === 'bark' ? 0.3 : 0.12)); g.fillRect(x, 0, 1 + R() * 3, S) } blobs(20, 20, 90, 0.12); if (kind === 'wood') for (let x = 0; x < S; x += S / 8) { g.fillStyle = gray(10, 0.6); g.fillRect(x, 0, 2, S) } }
  return c
}
export function surfaceTex(THREE: THREE, kind: Surface): T.CanvasTexture {
  let t = cache.get(kind)
  if (!t) { t = new THREE.CanvasTexture(makeCanvas(kind)); t.userData.live = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = kind === 'wood' ? 8 : 4; cache.set(kind, t) }
  return t
}

/** Gemeinsame Schnee-Stärke (0–1) aller Gelände- und Baumflächen */
export const snowAmount = { value: 0 }
/** Nässe (0–1) auf Straßen und offenem Boden, Farbe des Himmels, die sich darin spiegelt */
export const nassAmount = { value: 0 }, nassHimmel: { value: T.Color | null } = { value: null }

export interface SurfaceOpts { /** drittes Muster nur zart (Schnee) */ soft?: boolean; /** zweites/drittes Muster, Auswahl je Ecke über das Attribut `kind` (0, 1, 2) */ more?: [Surface, Surface]; /** Stärke der Helligkeit (0–1) */ tint?: number; /** Reliefhöhe */ bump?: number; /** Schnee bleibt auf flachen Stellen liegen */ snow?: boolean; /** großflächige Farbschwankung */ macro?: number; scale?: number; /** matt: Spiegelung der Umgebung aus dem schon berechneten weichen Licht (wird selbst gesetzt) */ rau?: boolean }
/** Legt ein Oberflächenmuster in Weltkoordinaten (von der jeweils passenden Seite) auf ein Standardmaterial. */
export function withSurface<M extends T.MeshStandardMaterial>(THREE: THREE, mat: M, kind: Surface, o0: SurfaceOpts = {}): M {
  const o: SurfaceOpts = mat.roughness >= 0.85 && mat.metalness < 0.1 ? { ...o0, rau: true } : o0
  const tex = surfaceTex(THREE, kind), t1 = o.more ? surfaceTex(THREE, o.more[0]) : null, t2 = o.more ? surfaceTex(THREE, o.more[1]) : null
  mat.userData.shared = true
  // nur draußen: Asphalt und alles, worauf auch Schnee liegen bleibt
  const nass = kind === 'asphalt' || !!o.snow
  const prev = mat.onBeforeCompile
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r)
    sh.uniforms.sfA = { value: tex }; if (t1) { sh.uniforms.sfB = { value: t1 }; sh.uniforms.sfC = { value: t2 } }
    sh.uniforms.sfSnow = snowAmount; if (nass) { nassHimmel.value ??= new THREE.Color(0.6, 0.7, 0.8); sh.uniforms.sfNass = nassAmount; sh.uniforms.sfHim = nassHimmel }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vSfP; varying vec3 vSfN;${o.more ? '\nattribute float kind; varying float vSfK;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 sfw = vec4(transformed, 1.0); vec3 sfn = normal;
        #ifdef USE_INSTANCING
          sfw = instanceMatrix * sfw; sfn = mat3(instanceMatrix) * sfn;
        #endif
        vSfP = (modelMatrix * sfw).xyz; vSfN = mat3(modelMatrix) * sfn;${o.more ? ' vSfK = kind;' : ''}`)
    const s = (o.scale ?? SCALE[kind]).toFixed(2), sB = o.more ? SCALE[o.more[0]].toFixed(2) : '1.0', sC = o.more ? SCALE[o.more[1]].toFixed(2) : '1.0'
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSfP; varying vec3 vSfN; uniform sampler2D sfA; uniform float sfSnow;${nass ? ' uniform float sfNass; uniform vec3 sfHim; float sfPf;' : ''}${o.more ? ' uniform sampler2D sfB; uniform sampler2D sfC; varying float vSfK;' : ''}
      vec2 sfUv(){ vec3 a = abs(normalize(vSfN)); return a.y > 0.6 ? vSfP.xz : (a.x > a.z ? vSfP.zy : vSfP.xy); }
      float sfH(vec2 p){ ${o.more ? `if (vSfK > 1.5) return ${o.soft ? `mix(0.55, texture2D(sfC, p / ${sC}).r, 0.22)` : `texture2D(sfC, p / ${sC}).r`}; if (vSfK > 0.5) return texture2D(sfB, p / ${sB}).r;` : ''} return texture2D(sfA, p / ${s}).r; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 sfp = sfUv(); float sfh = sfH(sfp); float sfd = clamp(1.0 - length(vViewPosition) / 260.0, 0.0, 1.0);
        float sfm = sfH(sfp * 0.137 + 3.1) ;
        diffuseColor.rgb *= mix(1.0, 0.35 + 1.3 * sfh, ${(o.tint ?? 0.55).toFixed(2)} * (0.35 + 0.65 * sfd)) * mix(1.0, 0.5 + sfm, ${(o.macro ?? 0.35).toFixed(2)});
        ${nass ? 'float sfNo = smoothstep(0.75, 0.95, normalize(vSfN).y); vec2 sfq = vSfP.xz; float sfw = sin(sfq.x * 0.71 + 2.3 * sin(sfq.y * 0.37 + 0.6)) * sin(sfq.y * 0.53 + 2.6 * sin(sfq.x * 0.29)) + 0.45 * sin(sfq.x * 1.9 + sfq.y * 1.1) * sin(sfq.y * 1.63 - sfq.x * 0.7); sfPf = sfNass * sfNo * smoothstep(0.7, 0.86, sfw + (sfm - 0.5) * 0.25); diffuseColor.rgb *= 1.0 - sfNass * (0.14 + 0.3 * sfNo + 0.2 * sfPf);' : ''}
        ${o.snow ? 'float sfs = sfSnow * smoothstep(0.55, 0.85, normalize(vSfN).y + (sfm - 0.5) * 0.3); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.98), sfs);' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifndef VT_SPAR
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          ${GENAU.has(kind) ? 'float hx = sfH(sfp + dFdx(sfp)) - sfh, hy = sfH(sfp + dFdy(sfp)) - sfh;' : /* Steigung aus den Nachbarpunkten: spart zwei Texturzugriffe je Bildpunkt */ 'float hx = clamp(dFdx(sfh), -0.3, 0.3), hy = clamp(dFdy(sfh), -0.3, 0.3);'}
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1);
          vec3 gr = sign(dt) * (hx * r1 + hy * r2) * ${(o.bump ?? 0.03).toFixed(3)} * sfd;
          if (abs(dt) > 1e-9) normal = normalize(abs(dt) * normal - gr); }
        #endif`)
    // Pfützen spiegeln den Himmel, flach gesehen am stärksten
    if (nass) sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `{ float sfr = pow(1.0 - clamp(dot(normalize(vViewPosition), normalize(vNormal)), 0.0, 1.0), 3.0); outgoingLight = mix(outgoingLight, sfHim * 0.8, clamp(sfNass * 0.12 * sfr * sfr + sfPf * (0.08 + 0.5 * sfr), 0.0, 0.6)); }\n#include <opaque_fragment>`)
    if (o.rau) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace('radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', 'radiance += iblIrradiance * RECIPROCAL_PI;'))
  }
  mat.customProgramCacheKey = () => `sf|${kind}|${JSON.stringify(o)}`
  return mat
}
