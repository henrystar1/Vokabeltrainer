import { knapp, schlankGeo } from './speicher'
import type * as T from 'three'
import { FERNBILD, GEBUENDELT, aus, ebene } from './ebene'
import { mergeLean, needsUv } from './merge'
import { withSurface, type Surface, type SurfaceOpts } from './surfaces'

/** Bündelt unbewegte Teile von selbst: Häuser, Einrichtung und Autos bestehen aus vielen kleinen Formen, und jede kostet einen eigenen Zeichenbefehl. Hier wird beobachtet, was sich nicht rührt,
 *  und zu wenigen großen Formen zusammengefasst. Die Einzelteile bleiben im Baum (auf einer Ebene, die keine Kamera zeichnet) und gehören weiter ihren Besitzern:
 *  Bewegt jemand ein Teil, blendet es aus, färbt oder verbeult es, wird es sofort aus dem Bündel gelöst und wieder einzeln gezeichnet.
 *  Nebenbei fällt das Neurechnen der Positionen weg, solange nichts passiert. */
const ZELLE = 60, REIFE = 45, MAX_ECKEN = 60000
type Mesh = T.Mesh<T.BufferGeometry, T.Material | T.Material[]>
interface Buendel { o: Mesh; /** Original → Bereich im Index */ von: Map<Mesh, [number, number]>; mats: Array<{ m: T.MeshStandardMaterial; s: string }> }
interface Knoten { o: T.Object3D; x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number; sx: number; sy: number; sz: number; v: boolean; kids: number; mat: unknown; geo: unknown; gv: number }
/** ein in sich starres Stück: alles darunter bewegt sich nur gemeinsam mit `wurzel` */
interface Starr { wurzel: T.Object3D; knoten: Knoten[]; kinder: Starr[]; buendel: Buendel[]; alt: number; /** lose Teile: es kamen neue dazu */ mehr?: boolean; liste?: boolean; fertig: boolean; /** wartet in der Schlange */ dran: boolean; w: Knoten }
export interface Einheit { s: Starr; naechste: number; n: number }

const TEX = ['map', 'alphaMap', 'aoMap', 'bumpMap', 'normalMap', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'lightMap', 'displacementMap', 'envMap'] as const
const geoV = (g: T.BufferGeometry | undefined): number => (g ? ((g.attributes.position as T.BufferAttribute | undefined)?.version ?? 0) + (g.index?.version ?? 0) * 7 + (g.drawRange.count === Infinity ? 0 : g.drawRange.count * 13 + 1) : 0)
const kidsum = (o: T.Object3D): number => { let s = 0; for (const c of o.children) if (!c.userData.buendel) s += c.id * 3 + 1; return s }
const merk = (k: Knoten): void => { const o = k.o, p = o.position, q = o.quaternion, s = o.scale; k.x = p.x; k.y = p.y; k.z = p.z; k.qx = q.x; k.qy = q.y; k.qz = q.z; k.qw = q.w; k.sx = s.x; k.sy = s.y; k.sz = s.z; k.v = o.visible; k.kids = kidsum(o); k.mat = (o as Mesh).material; k.geo = (o as Mesh).geometry; k.gv = geoV((o as Mesh).geometry) }
const neuK = (o: T.Object3D): Knoten => { const k = { o } as Knoten; merk(k); return k }
/** Lage unverändert? */
const ruhig = (k: Knoten): boolean => { const o = k.o, p = o.position, q = o.quaternion, s = o.scale; return p.x === k.x && p.y === k.y && p.z === k.z && q.x === k.qx && q.y === k.qy && q.z === k.qz && q.w === k.qw && s.x === k.sx && s.y === k.sy && s.z === k.sz }
const wert = (m: T.MeshStandardMaterial): string => `${m.color?.getHex()}|${m.opacity}|${m.emissive?.getHex()}|${m.emissiveIntensity}|${m.visible}|${m.transparent}|${m.map?.id ?? 0}|${m.roughness}|${m.metalness}`
/** Darf die Farbe dieses Materials in die Ecken wandern? Liefert die gemeinsame Sorte */
export function sorte(m: T.Material): string | null {
  const s = m as T.MeshStandardMaterial; if ((m.type !== 'MeshStandardMaterial' && m.type !== 'MeshBasicMaterial') || m.transparent || m.opacity < 1 || m.alphaTest || m.vertexColors || s.wireframe || !m.depthWrite || !m.depthTest || m.blending !== 1 || m.polygonOffset || s.flatShading || (m as T.MeshStandardMaterial).fog === false || !m.toneMapped) return null
  const q = m as unknown as Record<string, unknown>; if (TEX.some((k) => !!q[k])) return null; let sf = ''
  if (Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile')) { sf = m.customProgramCacheKey(); if (!sf.startsWith('sf|') || sf.includes('"more"')) return null }
  if (m.type === 'MeshBasicMaterial') return sf ? null : `b|${m.side}`
  if (s.emissive && s.emissiveIntensity > 0 && s.emissive.getHex() !== 0) return null
  return `s|${m.side}|${Math.round(s.roughness * 8)}|${Math.round(s.metalness * 5)}|${sf}`
}
const taugt = (o: Mesh): boolean => { const g = o.geometry, x = o as unknown as { isInstancedMesh?: boolean; isSkinnedMesh?: boolean }; return !!o.isMesh && !x.isInstancedMesh && !x.isSkinnedMesh && !Array.isArray(o.material) && !(g as T.InstancedBufferGeometry).isInstancedBufferGeometry && !(o.material as T.Material).transparent && (o.material as T.Material).visible && o.frustumCulled && !o.renderOrder && !Object.keys(g.morphAttributes).length && g.drawRange.count === Infinity && !!g.attributes.position && g.attributes.position.count < 24000 && !(g.attributes.position as unknown as { isInterleavedBufferAttribute?: boolean }).isInterleavedBufferAttribute && !Object.prototype.hasOwnProperty.call(o, 'onBeforeRender') && !o.userData.einzeln && o.matrixAutoUpdate }

interface Fern { o: T.Mesh; key: string; an: boolean; rest: T.Object3D[]; /** Figuren mit Skelett: ihre Knochen müssen auch in der Ferne mitfahren */ figuren: T.Object3D[]; weg: T.Object3D[] }
export interface Buendler {
  /** Fahrzeug weit weg: alles Undurchsichtige als eine einzige Form zeigen. Liefert true, solange das gilt (dann ist die Position schon gesetzt) */
  fernbild: (o: T.Object3D, fern: boolean) => boolean
  /** lose Einzelteile derselben Gruppe (etwa direkt in der Szene) gemeinsam bündeln */
  neuListe: (wurzel: T.Object3D, teile: T.Object3D[]) => Einheit
  dazu: (e: Einheit, teile: T.Object3D[]) => void
  /** ein Schritt für lose Teile: prüft reihum einen Teil davon */
  pflegeListe: (e: Einheit) => void
  /** Einheit anlegen (Gruppe oder Einzelteil, dessen Wurzel sich bewegen darf) */
  neu: (o: T.Object3D) => Einheit
  /** jedes Bild für alles Sichtbare: Positionen nachführen, Änderungen bemerken. `nah` = genau hinsehen */
  pflege: (e: Einheit, frame: number, nah: boolean) => void
  weg: (e: Einheit) => void
  /** höchstens etwa `ms` lang bündeln; true, wenn noch Arbeit wartet */
  arbeite: (ms: number) => boolean
  stand: () => { buendel: number; teile: number; wartet: number }
}

export function makeBuendler(THREE: typeof T): Buendler {
  const schlange: Array<() => void> = [], mats = new Map<string, T.Material>(); let nB = 0, nT = 0, versatz = 0
  const inv = new THREE.Matrix4(), mm = new THREE.Matrix4()
  const loese = (b: Buendel, o: Mesh) => {
    const r = b.von.get(o); if (!r) return; b.von.delete(o); nT--; aus(o, GEBUENDELT, false); delete o.userData.gb; o.updateWorldMatrix(true, false)
    if (!b.von.size) { b.o.parent?.remove(b.o); b.o.geometry.dispose(); nB--; return }
    const ix = b.o.geometry.index!, a = ix.array as Uint32Array; a.fill(a[0], r[0], r[0] + r[1]); ix.addUpdateRange(r[0], r[1]); ix.needsUpdate = true
  }
  const alleLoesen = (s: Starr) => { for (const b of s.buendel) for (const o of [...b.von.keys()]) loese(b, o); s.buendel = []; s.fertig = false; s.alt = 0 }
  const sammle = (o: T.Object3D, k: Knoten[], ohne?: ReadonlySet<T.Object3D>) => { for (const c of o.children) { if (c.userData.buendel || ohne?.has(c)) continue; k.push(neuK(c)); if (!(c as T.Bone).isBone) sammle(c, k, ohne) } }
  const starr = (o: T.Object3D): Starr => { const k: Knoten[] = []; sammle(o, k); return { wurzel: o, knoten: k, kinder: [], buendel: [], alt: 0, fertig: false, dran: false, w: neuK(o) } }
  const unter = (o: T.Object3D, w: T.Object3D): boolean => { for (let p: T.Object3D | null = o; p; p = p.parent) if (p === w) return true; return false }
  /** Teilbaum aus einem starren Stück herauslösen */
  const heraus = (s: Starr, o: T.Object3D): Knoten[] => { const drin = new Set<T.Object3D>(); o.traverse((c) => drin.add(c)); for (const b of s.buendel) for (const m of [...b.von.keys()]) if (drin.has(m)) loese(b, m); s.buendel = s.buendel.filter((b) => b.von.size); const weg = s.knoten.filter((k) => drin.has(k.o)); s.knoten = s.knoten.filter((k) => !drin.has(k.o)); return weg }
  const abspalten = (s: Starr, o: T.Object3D) => { heraus(s, o); const n = starr(o), mit = s.kinder.filter((k) => unter(k.wurzel, o)); if (mit.length) { s.kinder = s.kinder.filter((k) => !mit.includes(k)); n.kinder = mit; const drin = new Set<T.Object3D>(); for (const k of mit) k.wurzel.traverse((c) => drin.add(c)); n.knoten = n.knoten.filter((k) => !drin.has(k.o)) } s.kinder.push(n) }
  /** Positionen eines Stücks nachrechnen; gebündelte Einzelteile werden nie gezeichnet und brauchen keine */
  const welle = (o: T.Object3D) => { for (const c of o.children) { if (c.userData.gb && !c.children.length) continue; if (c.matrixAutoUpdate) c.updateMatrix(); c.matrixWorld.multiplyMatrices(o.matrixWorld, c.matrix); if (c.children.length) welle(c); if ((c as T.SkinnedMesh).isSkinnedMesh) c.updateMatrixWorld(true) } }
  const setz = (o: T.Object3D) => { if (o.matrixAutoUpdate) o.updateMatrix(); if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix); if ((o as T.SkinnedMesh).isSkinnedMesh) o.updateMatrixWorld(true); else welle(o) }
  /** Hat sich in diesem Stück etwas getan? */
  const pruef = (s: Starr): boolean => {
    let neu = false
    if (kidsum(s.wurzel) !== s.w.kids) neu = kinderNeu(s, s.wurzel, s.w) || neu
    for (let i = 0; i < s.knoten.length; i++) {
      const k = s.knoten[i], o = k.o, m = o as Mesh
      if (!ruhig(k) || o.visible !== k.v) { const sicht = o.visible !== k.v; abspalten(s, o); setz(o); neu = true; if (sicht) s.kinder[s.kinder.length - 1].alt = -400; i = -1; continue }
      if (m.isMesh && (m.material !== k.mat || m.geometry !== k.geo || geoV(m.geometry) !== k.gv)) { k.mat = m.material; k.geo = m.geometry; k.gv = geoV(m.geometry); m.userData.einzeln = true; for (const b of s.buendel) loese(b, m); neu = true }
      if (o.children.length || k.kids) if (kidsum(o) !== k.kids && !(o as T.Bone).isBone) { neu = kinderNeu(s, o, k) || neu; i = -1; continue }
    }
    for (const b of s.buendel) for (const q of b.mats) if (wert(q.m) !== q.s) { q.m.userData.wechselt = true; for (const o of [...b.von.keys()]) if (o.material === q.m) loese(b, o); q.s = wert(q.m); neu = true }
    if (neu) s.buendel = s.buendel.filter((b) => b.von.size)
    return neu
  }
  /** Kinder kamen dazu oder verschwanden: Neues beobachtet man erst einzeln */
  const kinderNeu = (s: Starr, o: T.Object3D, k: Knoten): boolean => {
    k.kids = kidsum(o); const bekannt = new Set<T.Object3D>(s.knoten.map((q) => q.o)); for (const q of s.kinder) bekannt.add(q.wurzel)
    for (const q of s.knoten) if (!unter(q.o, s.wurzel)) { for (const b of s.buendel) if (b.von.has(q.o as Mesh)) loese(b, q.o as Mesh) } s.knoten = s.knoten.filter((q) => unter(q.o, s.wurzel)); s.kinder = s.kinder.filter((q) => { const da = unter(q.wurzel, s.wurzel); if (!da) alleLoesen(q); return da })
    for (const c of [...o.children]) if (!c.userData.buendel && !bekannt.has(c)) { const n = starr(c); s.kinder.push(n); setz(c) } return true
  }
  const einreihen = (s: Starr, liste0 = false) => {
    s.dran = true; s.fertig = true
    schlange.push(() => {
      s.dran = false; if (!s.fertig || (s.buendel.length && !liste0)) return; const w = s.wurzel, Z = s.liste ? 110 : ZELLE, gr = new Map<string, Mesh[]>(); w.updateWorldMatrix(true, false); inv.copy(w.matrixWorld).invert()
      const zu = new Set<T.Object3D>(); for (const k of s.knoten) if (!k.v || (k.o.parent && zu.has(k.o.parent))) zu.add(k.o)
      const liste = s.knoten.filter((k) => !zu.has(k.o)).map((k) => k.o as Mesh); if ((w as Mesh).isMesh && w.children.length) liste.push(w as Mesh)
      for (const o of liste) {
        if (o === (w as Mesh) || !taugt(o) || o.userData.gb || ebene(o) !== 1) continue; const mt = o.material as T.Material, so = mt.userData.wechselt ? null : sorte(mt); if (mt.type === 'ShaderMaterial') continue
        o.updateWorldMatrix(true, false); mm.multiplyMatrices(inv, o.matrixWorld); const e = mm.elements, key = `${so ?? `x${mt.uuid}`}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}|${Math.floor(e[12] / Z)}|${Math.floor(e[14] / Z)}|${Math.floor((e[13] + 200) / 40)}${so ? '' : '|x'}`, l = gr.get(key); if (l) l.push(o); else gr.set(key, [o])
      }
      for (const [key, l] of gr) if (l.length > 1) { let t: Mesh[] = [], n = 0; for (const o of l) { const c = o.geometry.attributes.position.count; if (n + c > MAX_ECKEN && t.length) { const u = t; schlange.unshift(() => baue(s, key, u)); t = []; n = 0 } t.push(o); n += c } if (t.length > 1) { const u = t; schlange.unshift(() => baue(s, key, u)) } }
    })
  }
  const baue = (s: Starr, key: string, l: Mesh[]) => {
    if (!s.fertig && !s.liste) return; const w = s.wurzel; l = l.filter((o) => !o.userData.gb && !o.userData.einzeln && unter(o, w)); if (l.length < 2) return; w.updateWorldMatrix(true, false); inv.copy(w.matrixWorld).invert()
    const m0 = l[0].material as T.Material, so = key.endsWith('|x') ? null : sorte(m0), uv = !so && needsUv(m0), geos: T.BufferGeometry[] = [], von = new Map<Mesh, [number, number]>(), farben: number[] = []; if (!so && l.some((o) => o.geometry.attributes.color || Object.keys(o.geometry.attributes).some((k) => !['position', 'normal', 'uv'].includes(k)))) return
    for (const o of l) { const g = o.geometry.clone(); for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'uv') g.deleteAttribute(a); if (!g.attributes.normal) g.computeVertexNormals(); o.updateWorldMatrix(true, false); mm.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(mm); if (mm.determinant() < 0) { const n = g.index ? g.index.count : g.attributes.position.count, ix = new Uint32Array(n); for (let i = 0; i < n; i++) ix[i] = g.index ? g.index.getX(i) : i; for (let i = 0; i < n; i += 3) { const a = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = a } g.setIndex(new THREE.BufferAttribute(ix, 1)) } geos.push(g) }
    let i0 = 0; const teile: number[] = []; for (const [i, g] of geos.entries()) { const n = g.index ? g.index.count : g.attributes.position.count; von.set(l[i], [i0, n]); i0 += n }
    const g = mergeLean(THREE, geos, uv, teile); if (!g) return
    let mat = m0; const merkM: Buendel['mats'] = []
    if (so) {
      const nV = g.attributes.position.count, c = new Float32Array(nV * 3); let v = 0; for (let i = 0; i < l.length; i++) { const f = (l[i].material as T.MeshStandardMaterial).color; for (let k = 0; k < teile[i]; k++) { farben.length = 0; c[v * 3] = f.r; c[v * 3 + 1] = f.g; c[v * 3 + 2] = f.b; v++ } } g.setAttribute('color', new THREE.BufferAttribute(c, 3))
      let q = mats.get(so); if (!q) { const s0 = m0 as T.MeshStandardMaterial; if (so.startsWith('b')) q = new THREE.MeshBasicMaterial({ vertexColors: true, side: s0.side }); else { const p = so.split('|'), st = new THREE.MeshStandardMaterial({ vertexColors: true, side: s0.side, roughness: Number(p[2]) / 8, metalness: Number(p[3]) / 5 }); q = p[4] === 'sf' ? withSurface(THREE, st, p[5] as Surface, JSON.parse(p.slice(6).join('|')) as SurfaceOpts) : st } q.userData.shared = q.userData.dressed = true; mats.set(so, q) } mat = q
      for (const m of new Set(l.map((o) => o.material as T.MeshStandardMaterial))) merkM.push({ m, s: wert(m) })
    }
    for (const q of geos) q.dispose(); g.computeBoundingSphere(); if (knapp.an) schlankGeo(THREE, g)
    const o = new THREE.Mesh(g, mat); o.name = 'Bündel'; o.userData.buendel = true; o.castShadow = l[0].castShadow; o.receiveShadow = l[0].receiveShadow; w.add(o); o.updateMatrix(); o.matrixWorld.multiplyMatrices(w.matrixWorld, o.matrix)
    for (const q of l) { aus(q, GEBUENDELT, true); q.userData.gb = true } s.buendel.push({ o: o as Mesh, von, mats: merkM }); nB++; nT += l.length
  }
  const lauf = (s: Starr, genau: boolean, hoch: boolean) => {
    // hoch = darüber hat sich etwas bewegt: Positionen neu
    for (const k of s.kinder) if (!ruhig(k.w)) { merk(k.w); if (!hoch) { setz(k.wurzel); k.w.gv = -1 } }
    if (genau) { if (pruef(s)) s.alt = Math.min(s.alt, 0); else if (!s.fertig && ++s.alt >= REIFE / 3 && !s.dran && s.knoten.length > 1) einreihen(s) }
    for (const k of s.kinder) { const auch = hoch || k.w.gv === -1; k.w.gv = 0; lauf(k, genau, auch) }
  }
  const fernM = new WeakMap<T.Object3D, Fern>(), fernW = new WeakSet<T.Object3D>(); let fernMat: T.MeshStandardMaterial | null = null
  const fernKey = (o: T.Object3D): string => { let s = ''; o.traverse((c) => { const m = c as Mesh; if (m.isMesh && !c.userData.buendel) s += `${m.visible ? 1 : 0}${geoV(m.geometry)}${Array.isArray(m.material) ? '' : ((m.material as T.MeshStandardMaterial).color?.getHex() ?? '')}` }); return s }
  /** Einzelteile gegen das Fernbild tauschen. Gemerkt wird genau, was ausgeblendet wurde – auch wenn es inzwischen woanders hängt, kommt es wieder */
  const fernSchalt = (o: T.Object3D, f: Fern, an: boolean) => { f.an = an; f.o.visible = an; for (const c of f.weg) aus(c, FERNBILD, false); f.weg = []; if (an) o.traverse((c) => { if (c !== f.o && ((c as Mesh).isMesh || c.userData.buendel) && !f.rest.includes(c)) { f.weg.push(c); aus(c, FERNBILD, true) } }) }
  const fernBau = (o: T.Object3D) => {
    fernW.delete(o); if (!o.parent) return; o.updateMatrixWorld(true); inv.copy(o.matrixWorld).invert(); const geos: T.BufferGeometry[] = [], farbe: T.Color[] = [], ecken: Array<Float32Array | null> = [], rest: T.Object3D[] = []
    const geh = (c: T.Object3D) => {
      if (!c.visible || c.userData.buendel || c.userData.fernbild) return; const m = c as Mesh, mt = m.material as T.MeshStandardMaterial
      if ((c as T.Sprite).isSprite || (m.isMesh && (Array.isArray(mt) || mt.type === 'MeshBasicMaterial' || (mt.emissive && mt.emissiveIntensity > 0 && mt.emissive.getHex() !== 0) || (c as T.SkinnedMesh).isSkinnedMesh || (c as T.InstancedMesh).isInstancedMesh))) { rest.push(c); if (!m.isMesh) return }
      else if (m.isMesh && m.geometry.attributes.position && !(mt.transparent && mt.opacity < 0.12)) { const g = ((m.userData.klein as ((g: T.BufferGeometry) => T.BufferGeometry | null) | undefined)?.(m.geometry) ?? m.geometry).clone(); for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal' && !(a === 'color' && mt.vertexColors)) g.deleteAttribute(a); const ec = g.attributes.color as T.BufferAttribute | undefined; if (ec) { ecken.push(Float32Array.from({ length: ec.count * 3 }, (_, i) => ec.getComponent(Math.floor(i / 3), i % 3))); g.deleteAttribute('color') } else ecken.push(null); if (!g.attributes.normal) g.computeVertexNormals(); mm.multiplyMatrices(inv, m.matrixWorld); g.applyMatrix4(mm); geos.push(g); farbe.push(mt.transparent ? new THREE.Color(0x11161c) : mt.map ? new THREE.Color(0x6b7075) : mt.color) }
      for (const k of c.children) geh(k)
    }; for (const c of o.children) geh(c); const zahl: number[] = [], g = geos.length ? mergeLean(THREE, geos, false, zahl) : null; for (const q of geos) q.dispose(); if (!g) return
    const n = g.attributes.position.count, c = new Float32Array(n * 3); let v = 0; zahl.forEach((z, i) => { const e = ecken[i]; for (let k = 0; k < z; k++) { c[v * 3] = farbe[i].r * (e ? e[k * 3] : 1); c[v * 3 + 1] = farbe[i].g * (e ? e[k * 3 + 1] : 1); c[v * 3 + 2] = farbe[i].b * (e ? e[k * 3 + 2] : 1); v++ } }); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeBoundingSphere(); if (knapp.an) schlankGeo(THREE, g)
    fernMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.25, side: THREE.DoubleSide }); const q = new THREE.Mesh(g, fernMat); q.userData.buendel = q.userData.fernbild = true; q.castShadow = q.receiveShadow = true; q.visible = false; { const a = fernM.get(o); if (a) { fernSchalt(o, a, false); a.o.removeFromParent(); a.o.geometry.dispose() } } o.add(q); fernM.set(o, { o: q, key: fernKey(o), an: false, rest, figuren: [...new Set(rest.filter((r) => (r as T.SkinnedMesh).isSkinnedMesh && r.parent).map((r) => r.parent!))], weg: [] })
  }
  let lauf0 = 0
  return {
    fernbild(o, fern) {
      const f = fernM.get(o); if (!fern) { if (f?.an) fernSchalt(o, f, false); return false }
      if (!f?.an) { if (!f || f.key !== fernKey(o)) { if (!fernW.has(o)) { fernW.add(o); schlange.push(() => fernBau(o)) } return false } fernSchalt(o, f, true) }
      if (o.matrixAutoUpdate) o.updateMatrix(); if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); f!.o.matrixWorld.copy(o.matrixWorld); for (const r of f!.rest) if (r.visible && !(r as T.SkinnedMesh).isSkinnedMesh) r.updateWorldMatrix(true, false); for (const r of f!.figuren) { r.updateWorldMatrix(true, false); r.updateMatrixWorld(true) } return true
    },
    neuListe: (wurzel, teile) => ({ s: { wurzel, knoten: teile.map(neuK), kinder: [], buendel: [], alt: 0, fertig: false, liste: true, mehr: true, dran: false, w: neuK(wurzel) }, naechste: 0, n: 0 }),
    dazu(e, teile) { e.s.knoten.push(...teile.map(neuK)); e.s.mehr = true },
    pflegeListe(e) {
      const s = e.s, l = s.knoten, n = Math.min(l.length, Math.ceil(l.length / 8)); if (!l.length) return
      for (let i = 0; i < n; i++) {
        lauf0 = (lauf0 + 1) % l.length; const k = l[lauf0], o = k.o as Mesh
        if (!ruhig(k) || o.visible !== k.v || o.parent !== s.wurzel || o.material !== k.mat || o.geometry !== k.geo || geoV(o.geometry) !== k.gv || o.children.length) { for (const b of s.buendel) loese(b, o); o.userData.einzeln = true; l.splice(lauf0, 1); if (!l.length) return; lauf0 %= l.length; if (o.parent) setz(o) }
      }
      if (lauf0 % 4 === 0) { for (const b of s.buendel) for (const q of b.mats) if (wert(q.m) !== q.s) { q.m.userData.wechselt = true; for (const o of [...b.von.keys()]) if (o.material === q.m) loese(b, o); q.s = wert(q.m) } s.buendel = s.buendel.filter((b) => b.von.size) }
      if (s.mehr && !s.dran && !schlange.length && ++s.alt > REIFE) { s.alt = 0; s.mehr = false; einreihen(s, true) }
    },
    neu: (o) => ({ s: starr(o), naechste: 0, n: versatz++ }),
    pflege(e, frame, nah) {
      const s = e.s, frisch = !e.naechste; let hoch = false
      if (frisch || !ruhig(s.w) || !s.wurzel.matrixAutoUpdate) { const v = s.w.v, k = s.w.kids; merk(s.w); s.w.v = v; s.w.kids = k; setz(s.wurzel); hoch = true }
      const genau = frame >= e.naechste; if (genau) e.naechste = frame + (nah ? 1 : 6 + (e.n % 5)); lauf(s, genau, hoch)
    },
    weg(e) { const f = (s: Starr) => { alleLoesen(s); s.kinder.forEach(f) }; f(e.s) },
    arbeite(ms) { const t = performance.now(); while (schlange.length) { schlange.shift()!(); if (performance.now() - t >= ms) break } return schlange.length > 0 },
    stand: () => ({ buendel: nB, teile: nT, wartet: schlange.length }),
  }
}
