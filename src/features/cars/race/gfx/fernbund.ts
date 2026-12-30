import { knapp, schlankGeo } from './speicher'
import type * as T from 'three'
import { sorte } from './buendel'
type Mesh = T.Mesh<T.BufferGeometry, T.Material>
/** Weit entfernte Stadtviertel: Was dort fest steht, wird je Viertel und Oberfläche ein zweites Mal als EINE Form abgelegt. Steht man weit genug weg, zeigt das Spiel nur diese.
 *  Aus der Nähe ändert sich nichts; wird ein Teil verändert (Haus gesprengt, Tor auf), fällt es sofort aus dem Bund heraus. */
const Z = 360, AB = 420, MAX = 60000
interface Glied { o: Mesh; g: T.BufferGeometry; m: T.Material; v: number }
interface Bund { o: T.Object3D; ecken: number; /** Sichtbarkeit hängt an diesen Teilen (Einzelteil oder ganze Gruppe) */ einheit: T.Object3D[]; lage: number[]; /** Gruppen haben viele Teile: nur ab und zu prüfen */ gruppe: boolean; x: number; z: number; r: number; glieder: Glied[] }
const stand = (g: T.BufferGeometry): number => { let s = (g.index as T.BufferAttribute | null)?.version ?? 0; for (const k in g.attributes) s += (g.attributes[k] as T.BufferAttribute).version ?? 0; return s + (g.drawRange.count === Infinity ? 0 : g.drawRange.count + 7) }
/** Lage als eine Zahl: ändert sich, sobald sich das Teil bewegt oder dreht */
const lage = (o: T.Object3D): number => { const p = o.position, q = o.quaternion; return p.x + p.y * 3.7 + p.z * 1.3 + q.x * 11 + q.y * 17 + q.z * 23 + o.scale.x * 5 + o.scale.y * 7 }
export interface Fernbund { /** Kandidaten melden (feste Einzelteile, Mittelpunkt) */ plane: (l: ReadonlyArray<{ o: T.Object3D; x: number; z: number; r: number; fixed: boolean }>, grenze: number) => void; /** nach dem Ausblenden aufrufen: ersetzt sichtbare Einzelteile ferner Viertel */ zeige: (x: number, z: number, y: number, hide: (o: T.Object3D) => void, /** Zielfernrohr: Entfernung mal zk */ zk?: number) => void; /** eine Form bauen; true = es bleibt etwas zu tun */ baue: () => boolean; wurzel: T.Group; zahl: () => { bunde: number; glieder: number; ecken: number } }
export function makeFernbund(THREE: typeof T, scene: T.Object3D): Fernbund {
  const wurzel = new THREE.Group(); wurzel.name = 'Ferne'; wurzel.matrixAutoUpdate = false; scene.add(wurzel); let bunde: Bund[] = [], plan: Array<{ l: Glied[]; key: string; gruppen?: T.Object3D[]; teile?: Array<[string, Glied[]]> }> = [], uhr = 0, ecken = 0, max = 0; const dabei = new WeakSet<T.Object3D>(), vorhin = new WeakMap<T.Object3D, number>(), matt = new Map<string, T.Material>()
  const bunt = (a: T.Material) => { const k = `${a.side}${a.type}`; let m = matt.get(k); if (!m) matt.set(k, (m = a.type === 'MeshBasicMaterial' ? new THREE.MeshBasicMaterial({ vertexColors: true, side: a.side }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: a.side }))); return m }
  const taugt = (o: Mesh): boolean => { const g = o.geometry, m = o.material, lod = o.userData.lod as number[] | undefined; return !!o.isMesh && !(o as unknown as T.InstancedMesh).isInstancedMesh && !(o as unknown as T.SkinnedMesh).isSkinnedMesh && !Array.isArray(m) && !m.transparent && (m.type === 'MeshStandardMaterial' || m.type === 'MeshBasicMaterial') && !o.children.length && !o.renderOrder && o.frustumCulled && !o.userData.buendel && (!lod || (lod[0] <= AB && lod[1] > 3000)) && !o.userData.wenn && !o.userData.einzeln && !o.userData.kachel && !Object.keys(g.morphAttributes).length && !(g as T.InstancedBufferGeometry).isInstancedBufferGeometry && g.drawRange.count === Infinity && !!g.attributes.normal && Object.values(g.attributes).every((a) => (a as T.BufferAttribute).isBufferAttribute) && g.attributes.position.count < 30000 && !Object.prototype.hasOwnProperty.call(o, 'onBeforeRender') }
  /** Fensterscheiben: aus der Ferne reicht eine dunkle, feste Fläche */
  const glas = (o: Mesh): boolean => { const m = o.material as T.MeshStandardMaterial; return !Array.isArray(m) && m.transparent && !m.map && m.opacity > 0.12 && (m.type === 'MeshStandardMaterial' || m.type === 'MeshPhysicalMaterial') && !(o as unknown as T.InstancedMesh).isInstancedMesh && !!o.geometry.attributes.normal && o.geometry.attributes.position.count < 4000 }, scheibe = new THREE.Color(0x33424e); let glasM: T.Material | null = null
  const form = (key: string, l: Glied[], erst = 2): { o: Mesh; jetzt: Glied[]; V: number } | null => {
    const jetzt = l.filter((q) => q.o.parent && q.o.geometry === q.g && q.o.material === q.m && stand(q.g) === q.v); if (jetzt.length < erst) return null; const einfarbig = key.includes('|bunt'), namen = einfarbig ? ['position', 'normal'] : Object.keys(jetzt[0].g.attributes)
    let V = 0, I = 0; for (const q of jetzt) { V += q.g.attributes.position.count; I += q.g.index?.count ?? q.g.attributes.position.count } if (ecken + V > max) return null; const g = new THREE.BufferGeometry(), X = V > 65535 ? new Uint32Array(I) : new Uint16Array(I), nm = new THREE.Matrix3(), v = new THREE.Vector3()
    for (const n of namen) { const a0 = jetzt[0].g.attributes[n] as T.BufferAttribute, k = n === 'normal' ? 3 : a0.itemSize, ziel = new (n === 'position' || n === 'normal' ? Float32Array : (a0.array.constructor as Float32ArrayConstructor))(V * k); let p = 0
      for (const q of jetzt) { const a = q.g.attributes[n] as T.BufferAttribute; if (n === 'position' || n === 'normal') { if (n === 'normal') nm.getNormalMatrix(q.o.matrixWorld); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); if (n === 'position') v.applyMatrix4(q.o.matrixWorld); else v.applyMatrix3(nm).normalize(); ziel[p++] = v.x; ziel[p++] = v.y; ziel[p++] = v.z } } else { ziel.set(a.array as Float32Array, p); p += a.count * k } }
      g.setAttribute(n, new THREE.BufferAttribute(ziel, k, a0.normalized && n !== 'position' && n !== 'normal')) }
    if (einfarbig) { const c = new Uint8Array(V * 3); let p = 0; for (const q of jetzt) { const f = q.m.transparent ? scheibe : (q.m as T.MeshStandardMaterial).color; for (let i = 0; i < q.g.attributes.position.count; i++) { c[p++] = f.r * 255; c[p++] = f.g * 255; c[p++] = f.b * 255 } } g.setAttribute('color', new THREE.BufferAttribute(c, 3, true)) }
    let e = 0, i = 0; for (const q of jetzt) { const n = q.g.attributes.position.count, x = q.g.index; if (x) for (let k = 0; k < x.count; k++) X[i++] = x.getX(k) + e; else for (let k = 0; k < n; k++) X[i++] = k + e; e += n } g.setIndex(new THREE.BufferAttribute(X, 1)); g.computeBoundingSphere(); if (knapp.an) schlankGeo(THREE, g)
    const o = new THREE.Mesh(g, key === '|buntglas' ? (glasM ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.3, side: THREE.DoubleSide })) : einfarbig ? bunt(jetzt[0].m) : jetzt[0].m) as unknown as Mesh; o.receiveShadow = false; o.castShadow = false; o.matrixAutoUpdate = false; o.visible = false; o.userData.buendel = o.userData.ferne = true; ecken += V; return { o, jetzt, V }
  }
  const bau = (p: (typeof plan)[number]) => {
    if (p.gruppen) {
      const g = new THREE.Group(), kugel = new THREE.Sphere(), glieder: Glied[] = []; let V = 0; g.matrixAutoUpdate = false
      for (const [k, l] of p.teile!) { const f = form(k, l, 1); if (!f) { ecken -= V; g.traverse((c) => (c as Mesh).geometry?.dispose()); return } f.o.visible = true; g.add(f.o); V += f.V; glieder.push(...f.jetzt); if (g.children.length === 1) kugel.copy(f.o.geometry.boundingSphere!); else kugel.union(f.o.geometry.boundingSphere!) }
      if (!g.children.length) return; g.visible = false; wurzel.add(g); bunde.push({ o: g, ecken: V, einheit: p.gruppen, lage: p.gruppen.map(lage), gruppe: true, x: kugel.center.x, z: kugel.center.z, r: kugel.radius, glieder }); return
    }
    const f = form(p.key, p.l); if (!f) return; const s = f.o.geometry.boundingSphere!; wurzel.add(f.o); bunde.push({ o: f.o, ecken: f.V, einheit: f.jetzt.map((q) => q.o), lage: f.jetzt.map((q) => lage(q.o)), gruppe: false, x: s.center.x, z: s.center.z, r: s.radius, glieder: f.jetzt })
  }
  const loese = (b: Bund) => { b.o.removeFromParent(); ecken -= b.ecken; b.o.traverse((c) => (c as Mesh).geometry?.dispose()); bunde = bunde.filter((q) => q !== b); for (const o of b.einheit) dabei.delete(o) }
  return {
    wurzel, zahl: () => ({ bunde: bunde.length, glieder: bunde.reduce((a, b) => a + b.einheit.length, 0), ecken }),
    plane(l, grenze) {
      max = grenze; if (plan.length) return; const gr = new Map<string, Glied[]>(), n = new Map<string, number>()
      const schluessel = (o: Mesh): string => { const so = o.material.userData.wechselt ? null : sorte(o.material), art = so && !so.includes('snow') /* Schnee malt der Shader des Originals */ ? `|bunt${o.material.side}${o.material.type}` : `|${o.material.uuid}|${Object.entries(o.geometry.attributes).map(([k, a]) => `${k}${a.itemSize}${(a as T.BufferAttribute).normalized ? 'n' : ''}${a.array.constructor.name}`).sort().join()}`; return art }, zellen = new Map<string, { g: T.Object3D[]; t: Map<string, Glied[]>; n: number }>()
      for (const u of l) {
        const o = u.o as Mesh; if (u.r > 230 || dabei.has(o) || !o.visible) continue; if (!u.fixed) { const j = lage(o), da = vorhin.get(o); vorhin.set(o, j); if (da !== j) continue } // nur, was seit dem letzten Mal stillsteht
        const ux = u.fixed ? u.x : o.position.x, uz = u.fixed ? u.z : o.position.z, zelle = `${Math.floor(ux / Z)}|${Math.floor(uz / Z)}`
        if (!o.isMesh) {
          // ganze Gruppen (Läden, Brücken …): Kleinkram, der aus der Ferne nicht zu erkennen ist, fällt weg
          if (!o.children.length || o.userData.lod || o.userData.wenn || o.userData.wheels || o.userData.body || o.userData.neu) continue; const teile: Mesh[] = [], scheiben: Mesh[] = []; let ok = true; o.updateWorldMatrix(true, true)
          const geh = (c: T.Object3D) => { if (!ok || !c.visible || c.userData.buendel) return; const m = c as Mesh; if ((c as T.Light).isLight || c.userData.neu || c.userData.wenn || c.userData.lod) { ok = false; return } if (m.isMesh) { if (taugt(m) || (m.children.length && taugt(Object.assign(Object.create(m) as Mesh, { children: [] })))) teile.push(m); else if (glas(m)) scheiben.push(m); else { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); if (m.geometry.boundingSphere!.radius * m.matrixWorld.getMaxScaleOnAxis() > 4.5 || (m as unknown as T.InstancedMesh).isInstancedMesh) { ok = false; return } } } for (const k of c.children) geh(k) }
          for (const c of o.children) geh(c); if (!ok || !teile.length) continue; let z = zellen.get(zelle); if (!z || z.n > MAX) zellen.set(zelle + (z ? `#${zellen.size}` : ''), (z = { g: [], t: new Map(), n: 0 })); z.g.push(o)
          for (const m of [...teile, ...scheiben]) { const k = m.material.transparent ? '|buntglas' : schluessel(m), q: Glied = { o: m, g: m.geometry, m: m.material, v: stand(m.geometry) }, d = z.t.get(k); if (d) d.push(q); else z.t.set(k, [q]); z.n += m.geometry.attributes.position.count } continue
        }
        if (o.userData.gb || !taugt(o)) continue; const art = schluessel(o)
        const basis = `${zelle}${art}`, k0 = n.get(basis) ?? 0, key = `${basis}#${Math.floor(k0 / MAX)}`; n.set(basis, k0 + o.geometry.attributes.position.count); const q: Glied = { o, g: o.geometry, m: o.material, v: stand(o.geometry) }, da = gr.get(key); if (da) da.push(q); else gr.set(key, [q])
      }
      for (const z of zellen.values()) if (z.g.length > 1 || z.t.size > 2) { for (const o of z.g) dabei.add(o); plan.push({ key: '', l: [], gruppen: z.g, teile: [...z.t] }) }
      for (const [key, m] of gr) if (m.length > 1) { for (const q of m) dabei.add(q.o); plan.push({ key, l: m }) } const last = (p: (typeof plan)[number]) => { const t = p.teile ? p.teile.flatMap((q) => q[1]) : p.l; return t.reduce((z, q) => z + q.g.attributes.position.count, 0) / t.length }, w = new Map(plan.map((p) => [p, last(p)])); plan.sort((x, y) => w.get(y)! - w.get(x)!) // zuletzt = zuerst dran: viele Befehle mit wenig Ecken
    },
    zeige(x, z, y, hide, zk = 1) {
      uhr++; let nr = 0
      for (const b of [...bunde]) {
        nr++
        b.o.visible = false; if (Math.hypot(b.x - x, b.z - z, y) - b.r < AB / zk) continue; let da = 0, alt = false
        for (let i = 0; i < b.einheit.length; i++) { const o = b.einheit[i]; if (!o.parent || lage(o) !== b.lage[i]) { alt = true; break } if (o.visible) da++ }
        if (!alt && (!b.gruppe || (uhr + nr) % 40 === 0)) for (const { o, g, m, v } of b.glieder) if (!o.parent || (!b.gruppe && o.userData.gb) || o.geometry !== g || o.material !== m || stand(g) !== v) { alt = true; break } if (alt) { loese(b); continue }
        // lohnt sich nur, wenn wirklich mehrere Teile zu sehen wären
        if (da < (b.gruppe ? 1 : 2) || (da < 3 && da < b.einheit.length * 0.2)) continue; b.o.visible = true; for (const o of b.einheit) hide(o)
      }
    },
    baue() { const p = plan.pop(); if (p) bau(p); return plan.length > 0 },
  }
}
