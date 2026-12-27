import type * as T from 'three'
import type { Bld } from './city'
import { layoutOf } from './interior'
import { withSurface } from './gfx/surfaces'
import { makeFurnKit } from './furnMesh'
import { LOECHER_MAX, type Ruine } from './schaden'
type THREE = typeof T
/** Teile des echten Hauses (Wand, Dach, Fenster), aus denen die Ruine gebaut wird */
export interface HausTeil { geo: T.BufferGeometry; mat: T.Material; glas?: boolean; inst?: { m: Float32Array; c: Float32Array | null } }
export interface HausQuelle { teile: (b: Bld) => HausTeil[]; innen: (b: Bld) => T.Group; versteck: (b: Bld, an: boolean, schmuck: boolean) => void }
export interface RuinenBild { /** Löcher und Kappe neu übernehmen */ stand: (q: Ruine) => void; kappe: (y: number) => void; bau: (mauer: number, farbe: number[], ax: number, az: number) => void; weg: () => void }

/** Betonbrocken mit unregelmäßigem Rand, 0,3 m dick */
function plattenForm(THREE: THREE): T.BufferGeometry { const s = new THREE.Shape(), n = 11; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = 0.62 + 0.24 * Math.sin(i * 2.7) * Math.cos(i * 1.3); if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r) } return new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }).translate(0, 0, -0.14).rotateX(Math.PI / 2) }
/** Farbe der Stahlstäbe (linear), an der sie die Grafikkarte erkennt */
const STAHL = '0.1070, 0.0273, 0.0103'
/** Die Kopie eines Hauses, aus der die Grafikkarte Löcher ausspart: Ziegel für Ziegel gezackt, mit Bruchkante und Ruß. Rechenzeit kosten nur die wenigen kaputten Häuser. */
export function baueRuine(THREE: THREE, scene: T.Scene, quelle: HausQuelle, q: Ruine, moebliert: boolean): RuinenBild {
  const b = q.b, root = new THREE.Group(); root.name = 'Ruine'
  const U = { uL: { value: Array.from({ length: LOECHER_MAX }, () => new THREE.Vector4(0, -999, 0, 0)) }, uN: { value: 0 }, uK: { value: 999 }, uM: { value: 0 }, uF: { value: [0, 0, 0, 0, 0] }, uA: { value: new THREE.Vector2(1, 0) } }
  const cache = new Map<string, T.Material>()
  const bruch = (m0: T.Material, roh: boolean): T.Material => {
    const k = m0.uuid + roh; let m = cache.get(k); if (m) return m
    m = m0.clone(); m.side = THREE.DoubleSide; m.userData = { ...m0.userData, shared: true }; const vor = m0.onBeforeCompile, key = m0.customProgramCacheKey
    if (roh) { m.transparent = false; m.opacity = 1; m.depthWrite = true; }
    m.onBeforeCompile = (sh, r) => {
      vor?.call(m0, sh, r); Object.assign(sh.uniforms, U)
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRu;').replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 ruw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          ruw = instanceMatrix * ruw;
        #endif
        vRu = (modelMatrix * ruw).xyz; }`)
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vRu; uniform vec4 uL[${LOECHER_MAX}]; uniform int uN; uniform float uK, uM, uF[5]; uniform vec2 uA;
        float ruH(vec3 p){ return fract(sin(dot(p, vec3(12.98, 78.23, 37.71))) * 43758.5); }`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        // in Ziegeln rechnen: so entsteht eine gezackte Bruchkante
        float ruR = floor(vRu.y / 0.24); vec3 ruC = vec3((floor(vRu.x / 0.46 + 0.5 * mod(ruR, 2.0)) + 0.5) * 0.46, (ruR + 0.5) * 0.24, (floor(vRu.z / 0.46 + 0.5 * mod(ruR, 2.0)) + 0.5) * 0.46);
        float ruZ = ruH(ruC), ruRand = 0.0, ruNeu = 0.0, ruS = 1.0; vec3 ruN = abs(normalize(cross(dFdx(vRu), dFdy(vRu)))); vec3 ruT = ruC;
        #ifdef USE_COLOR
          // Bewehrung ragt aus der Bruchkante heraus
          if (distance(vColor.rgb, vec3(${STAHL})) < 0.02) { ruS = 0.7 + 0.16 * ruH(floor(vRu / 0.8)); ruT = vRu; ruZ = 0.5; }
        #endif
        for (int i = 0; i < ${LOECHER_MAX}; i++) { if (i >= uN) break; vec4 L = uL[i]; vec3 e = (ruT - L.xyz) * vec3(1.0, 1.095, 1.0); float d = length(e) + 0.55 * sin(e.x * 1.7 + L.x) * sin(e.y * 1.9 + e.z * 1.3 + L.z), g = L.w * (0.86 + 0.2 * ruZ) * ruS;
          if (d < g) { if (vRu.y > L.y - L.w + uM * L.w * 2.2) discard; float a = clamp((dot(ruC.xz - L.xz, uA) / L.w + 1.0) * 2.5, 0.0, 4.0), f = uF[int(a)]; ruNeu = max(ruNeu, vRu.y < L.y - L.w + f * L.w * 2.2 ? 0.0 : 1.0); }
          else ruRand = max(ruRand, 1.0 - (d - g) / (0.5 + 0.35 * L.w)); }
        if (ruC.y + ruZ * 1.5 + 0.7 * sin(ruC.x * 0.5 + 1.3) * sin(ruC.z * 0.6) > uK) discard;
        ruRand = max(ruRand, 1.0 - (uK - ruC.y) / 1.6) * (1.0 - uM);`)
      const farb = roh ? `vec3 zi = mix(vec3(0.33, 0.13, 0.08), vec3(0.42, 0.2, 0.13), ruZ); float fug = step(0.88, fract(vRu.y / 0.24)); zi = mix(zi, vec3(0.45, 0.43, 0.4), fug); if (ruN.y > 0.7) zi = vec3(0.4, 0.39, 0.37) * (0.7 + 0.5 * ruH(floor(vRu / 0.09))); if (ruS < 1.0) zi = diffuseColor.rgb;
        if (!gl_FrontFacing) diffuseColor.rgb = zi * 0.75;
        diffuseColor.rgb = mix(diffuseColor.rgb, zi, max(ruNeu, smoothstep(0.55, 0.9, ruRand))); diffuseColor.rgb *= 1.0 - 0.72 * smoothstep(0.05, 0.75, ruRand) * (0.55 + 0.45 * ruZ);` : 'diffuseColor.rgb *= 1.0 - 0.6 * max(0.0, ruRand);'
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{ ${farb} }`)
    }
    m.customProgramCacheKey = () => `${key ? key.call(m0) : ''}|ruine|${roh}`; cache.set(k, m); return m
  }
  const muell: T.BufferGeometry[] = []
  for (const t of quelle.teile(b)) {
    const m = bruch(t.mat, !t.glas); let o: T.Mesh; muell.push(t.geo)
    if (t.inst) { const n = t.inst.m.length / 16, im = new THREE.InstancedMesh(t.geo, m, n); (im.instanceMatrix.array as Float32Array).set(t.inst.m); if (t.inst.c) im.instanceColor = new THREE.InstancedBufferAttribute(t.inst.c, 3); im.computeBoundingSphere(); o = im; muell.pop() } else { t.geo.computeBoundingSphere(); o = new THREE.Mesh(t.geo, m) }
    o.castShadow = !t.glas && !t.inst; o.receiveShadow = true; root.add(o)
  }
  // Zimmer: Böden, Wände, Treppen und Möbel, zu wenigen Teilen zusammengefasst
  const innen = new THREE.Group(); innen.userData.fern = [b.x, b.z, 130 + Math.max(b.w, b.d) / 2]; {
    // alles in eine Form mit Eckfarben: ein einziger Zeichenaufruf für die ganze Einrichtung
    const g = quelle.innen(b), L = layoutOf(b), P: number[] = [], N: number[] = [], C: number[] = [], v = new THREE.Vector3(), nm = new THREE.Matrix3()
    const nimm = (o: T.Object3D) => { o.updateMatrixWorld(true); o.traverse((c) => { const m = c as T.Mesh; if (!m.isMesh || (m as unknown as T.InstancedMesh).isInstancedMesh || Array.isArray(m.material)) return; const w = m.material as T.MeshStandardMaterial, f = w.userData.farbe !== undefined ? new THREE.Color(w.userData.farbe as number) : w.color, a = m.geometry.attributes.position, n = m.geometry.attributes.normal, I = m.geometry.index, k = I ? I.count : a.count; if (!f || !n) return; nm.getNormalMatrix(m.matrixWorld); for (let i = 0; i < k; i++) { const q = I ? I.getX(i) : i; v.fromBufferAttribute(a, q).applyMatrix4(m.matrixWorld); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, q).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); C.push(f.r, f.g, f.b) } }) }
    // eine Handbreit hinter die Fassade gerückt, sonst flimmern beide Flächen
    g.scale.set(1 - 0.16 / b.w, 1, 1 - 0.16 / b.d); g.position.set((b.x * 0.16) / b.w, 0, (b.z * 0.16) / b.d); nimm(g)
    if (!moebliert) {
      const kit = makeFurnKit(THREE), H = (i: number) => { const s = Math.sin(b.x * 3.1 + b.z * 7.7 + i * 91.7) * 43758.5; return s - Math.floor(s) }, art: Array<[string, number, number, number]> = [['sofa', 2.2, 0.9, 0.8], ['kingbed', 2.2, 2.1, 1.1], ['table', 1.6, 0.9, 0.75], ['shelf', 1.6, 0.4, 2], ['wardrobe', 2, 0.6, 2.3], ['desk', 1.8, 0.8, 0.78], ['tv', 1.2, 0.35, 0.8], ['fridge', 0.7, 0.7, 1.8], ['lamp', 0.4, 0.4, 1.7], ['plant', 0.5, 0.5, 1.1]]
      let i = 0; for (let k = 0; k < Math.min(L.floors, 6); k++) for (const s of [-1, 1]) for (const [ox, oz, r] of [[0, s, s < 0 ? 0 : 2], [s, 0, s < 0 ? 1 : 3]] as const) for (const u of [-0.27, 0.05, 0.3]) { if (H(i++) < 0.2) continue; const [a, w, d, h] = art[Math.floor(H(i + 500) * art.length)], o = kit.build(a, w, d, h), x = b.x + (ox ? ox * (b.w / 2 - 0.75 - d / 2) : u * b.w), z = b.z + (oz ? oz * (b.d / 2 - 0.75 - d / 2) : u * b.d); if (L.flights.some((f) => x > f.lane.x0 - 1.4 && x < f.lane.x1 + 1.4 && z > f.lane.z0 - 1.4 && z < f.lane.z1 + 1.4) || Math.hypot(x - L.door.x, z - L.door.z) < 3) continue; o.position.set(x, k * L.fh + (k ? 0.01 : 0.29), z); o.rotation.y = (r * Math.PI) / 2; nimm(o) }
      // Mitte der Zimmer: Sitzgruppe oder Esstisch
      const zx = b.w / Math.max(1, Math.round(b.w / 16)), zz = b.d / Math.max(1, Math.round(b.d / 16))
      for (let k = 0; k < Math.min(L.floors, 6); k++) for (let x0 = b.x - b.w / 2 + zx / 2; x0 < b.x + b.w / 2; x0 += zx) for (let z0 = b.z - b.d / 2 + zz / 2; z0 < b.z + b.d / 2; z0 += zz) { const frei = ([[0, 0], [0, -3.8], [0, 3.8], [3.8, 0], [-3.8, 0]] as const).find(([u, w]) => !L.flights.some((f) => x0 + u > f.lane.x0 - 3 && x0 + u < f.lane.x1 + 3 && z0 + w > f.lane.z0 - 3 && z0 + w < f.lane.z1 + 3)); if (!frei) continue; const x = x0 + frei[0], z = z0 + frei[1], y = k * L.fh + (k ? 0.01 : 0.29), ess = H(i++) < 0.5; for (const [a, w, d, h, ox, oz, r] of ess ? [['rug', 4, 3, 0.04, 0, 0, 0], ['table', 2.2, 1, 0.75, 0, 0, 0], ['chair', 0.5, 0.5, 0.9, -0.6, -0.9, 0], ['chair', 0.5, 0.5, 0.9, 0.6, -0.9, 0], ['chair', 0.5, 0.5, 0.9, -0.6, 0.9, 2], ['chair', 0.5, 0.5, 0.9, 0.6, 0.9, 2]] as const : [['rug', 4.4, 3.4, 0.04, 0, 0, 0], ['lsofa', 3, 1.8, 0.85, 0, -1.6, 0], ['table', 1.3, 0.8, 0.42, 0, 0.3, 0], ['tv', 1.5, 0.35, 1, 0, 2.2, 2]] as const) { const o = kit.build(a, w, d, h); o.position.set(x + ox, y, z + oz); o.rotation.y = (r * Math.PI) / 2; nimm(o) } }
    }
    const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); e.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); e.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); e.computeBoundingSphere()
    const m0 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, color: 0xc2c2c2, emissive: 0x0c0b0a }), o = new THREE.Mesh(e, bruch(m0, true)); o.receiveShadow = true; innen.add(o); muell.push(e)
  } root.add(innen)
  // Schutt am Boden
  const ziegel = withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x8d5a45, roughness: 1 }), 'brick', { scale: 0.9 }), schutt = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.5, 0), ziegel, 340), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), qu = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), farbe = new THREE.Color(); schutt.castShadow = schutt.receiveShadow = true; schutt.frustumCulled = false; root.add(schutt)
  // Brocken der Geschossdecken: schräg liegende Betonplatten, aus denen Stahlstäbe ragen
  const PL = 34, plattenMat = withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0xa3a19b, roughness: 1 }), 'concrete', { bump: 0.05 }), stabMat = new THREE.MeshStandardMaterial({ color: 0x5c2e1a, roughness: 0.8 }), platten = new THREE.InstancedMesh(plattenForm(THREE), plattenMat, PL), stabG = new THREE.CylinderGeometry(0.014, 0.014, 1.5, 5).rotateZ(Math.PI / 2), staebe = new THREE.InstancedMesh(stabG, stabMat, PL * 4), m5 = new THREE.Matrix4(); for (const o of [platten, staebe]) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; root.add(o) }
  quelle.versteck(b, true, q.kappe !== null); scene.add(root)
  const stand = (z: Ruine) => {
    U.uN.value = z.l.length; z.l.forEach((l, i) => U.uL.value[i].set(l.x, l.y, l.z, l.r)); if (z.kappe !== null) quelle.versteck(b, true, true)
    let n = 0; const R = (i: number) => { const s = Math.sin(i * 127.1 + b.x) * 43758.5; return s - Math.floor(s) }, put = (x: number, y: number, zz: number, k: number) => { if (n >= 340) return; schutt.setMatrixAt(n, m4.compose(v.set(x, y, zz), qu.setFromEuler(e.set(n, n * 2.1, n * 0.7)), sc.set(k * (0.7 + R(n + 9)), k * 0.6, k * (0.6 + R(n + 5) * 0.8)))); schutt.setColorAt(n, farbe.setHex([0x9a5a42, 0xb4aea2, 0x7a4433, 0x8f8a82][n % 4])); n++ }
    for (const l of z.l) { const px = b.w / 2 - Math.abs(l.x - b.x), pz = b.d / 2 - Math.abs(l.z - b.z), nx = px < pz ? Math.sign(l.x - b.x) : 0, nz = px < pz ? 0 : Math.sign(l.z - b.z); for (let i = 0; i < Math.round(5 + l.r * 3); i++) { const a = (R(n) - 0.5) * l.r * 2.4, w = 0.3 + R(n + 3) ** 2 * (2 + l.r), k = 0.25 + R(n + 7) * 0.5; put((nx ? b.x + nx * (b.w / 2 + w) : l.x + a), k * 0.2, nz ? b.z + nz * (b.d / 2 + w) : l.z + a, k) } }
    if (z.kappe !== null) for (let i = 0; i < 170; i++) { const a = R(i + 40) * 6.283, k = 0.5 + R(i + 80) * 1.5, rr = Math.sqrt(R(i + 200)) * 1.12, x = b.x + Math.cos(a) * rr * b.w * 0.5, zz = b.z + Math.sin(a) * rr * b.d * 0.5; put(x, Math.max(0, 1 - rr) * 1.5 + k * 0.15, zz, k) }
    let pn = 0; const leg = (x: number, y: number, zz: number, k: number, kipp: number) => { if (pn >= PL) return; m4.compose(v.set(x, y, zz), qu.setFromEuler(e.set(kipp * (R(pn + 3) - 0.5) * 2, R(pn + 11) * 6.3, kipp * (R(pn + 17) - 0.5))), sc.set(k, 1, k * (0.6 + R(pn + 23) * 0.5))); platten.setMatrixAt(pn, m4); for (let i = 0; i < 4; i++) staebe.setMatrixAt(pn * 4 + i, m5.makeTranslation(0.55 + R(pn * 4 + i) * 0.25, 0.02, -0.5 + i * 0.33).premultiply(m4)); pn++ }
    for (const l of z.l) { if (l.r < 1.4) continue; const px = b.w / 2 - Math.abs(l.x - b.x), pz = b.d / 2 - Math.abs(l.z - b.z), nx = px < pz ? Math.sign(l.x - b.x) : 0, nz = px < pz ? 0 : Math.sign(l.z - b.z), n2 = l.r > 2.6 ? 3 : 2; for (let i = 0; i < n2; i++) { const a = (R(pn + 31) - 0.5) * l.r * 2, w = 0.7 + R(pn + 41) * (1 + l.r * 0.7); leg(nx ? b.x + nx * (b.w / 2 + w) : l.x + a, 0.3, nz ? b.z + nz * (b.d / 2 + w) : l.z + a, 0.8 + R(pn + 51) * 0.8, 0.5) } }
    if (z.kappe !== null) while (pn < PL) { const a = R(pn + 61) * 6.283, rr = Math.sqrt(R(pn + 71)) * 1.1; leg(b.x + Math.cos(a) * rr * b.w * 0.5, Math.max(0.3, (1.1 - rr) * 1.9), b.z + Math.sin(a) * rr * b.d * 0.5, 1.1 + R(pn + 81) * 1.6, 1) }
    platten.count = pn; staebe.count = pn * 4; platten.instanceMatrix.needsUpdate = staebe.instanceMatrix.needsUpdate = true
    schutt.count = n; schutt.instanceMatrix.needsUpdate = true; if (schutt.instanceColor) schutt.instanceColor.needsUpdate = true
  }
  stand(q); U.uK.value = q.kappe ?? 999
  return {
    stand, kappe: (y) => { U.uK.value = y }, bau: (mauer, f, ax, az) => { U.uM.value = mauer; U.uF.value = f; U.uA.value.set(ax, az); schutt.count = Math.min(schutt.count, Math.round(340 * (1 - mauer))); platten.count = Math.min(platten.count, Math.round(PL * (1 - mauer))); staebe.count = platten.count * 4 },
    weg: () => { scene.remove(root); for (const g of muell) g.dispose(); schutt.geometry.dispose(); schutt.dispose(); ziegel.dispose(); platten.geometry.dispose(); platten.dispose(); stabG.dispose(); staebe.dispose(); plattenMat.dispose(); stabMat.dispose(); for (const m of cache.values()) m.dispose(); quelle.versteck(b, false, false) },
  }
}

/** Fliegende Brocken: ein kleiner Vorrat für alle Explosionen */
export function makeBrocken(THREE: THREE, scene: T.Scene): { wurf: (x: number, y: number, z: number, n: number, kraft: number) => void; tick: (dt: number) => void; dispose: () => void } {
  const N = 90, im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.2, 0.24), new THREE.MeshStandardMaterial({ color: 0x95573f, roughness: 1 }), N), l = Array.from({ length: N }, () => ({ t: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, s: 1 })), o = new THREE.Object3D(); im.frustumCulled = false; im.count = 0; im.castShadow = true; scene.add(im); let nx = 0, an = false
  return {
    wurf: (x, y, z, n, kraft) => { an = true; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, w = Math.random() * kraft; Object.assign(l[nx = (nx + 1) % N], { t: 2.6 + Math.random(), x, y, z, vx: Math.cos(a) * w, vz: Math.sin(a) * w, vy: 2 + Math.random() * kraft * 0.9, r: Math.random() * 6, s: 0.5 + Math.random() * 1.6 }) } },
    tick: (dt) => { if (!an) return; let k = 0; an = false; for (const q of l) { if (q.t <= 0) continue; an = true; q.t -= dt; q.vy -= 14 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < 0.1) { q.y = 0.1; q.vy *= -0.25; q.vx *= 0.6; q.vz *= 0.6 } else q.r += dt * 7; o.position.set(q.x, q.y, q.z); o.rotation.set(q.r, q.r * 1.3, q.r * 0.6); o.scale.setScalar(q.s * Math.min(1, q.t * 3)); o.updateMatrix(); im.setMatrixAt(k++, o.matrix) } im.count = k; im.instanceMatrix.needsUpdate = true },
    dispose: () => { scene.remove(im); im.geometry.dispose(); im.dispose() },
  }
}
