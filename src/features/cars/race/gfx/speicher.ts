import type * as T from 'three'

/** Speicherpflege fürs iPad. Safari hat für Grafik nur wenig Platz: Ist er voll, werden Formen einfach nicht mehr geladen – man läuft gegen Unsichtbares.
 *  Deshalb bleibt auf der Grafikkarte nur, was zuletzt zu sehen war. Alles andere wird freigegeben und beim nächsten Blick darauf von selbst neu geladen. */
export interface Eintrag { bytes: number; seen: number; frei: () => void }
/** Führt Buch über Geladenes und gibt das am längsten nicht Gesehene frei, sobald das Budget überschritten ist (rein, testbar) */
export class Vorrat<K extends object> {
  private m = new Map<K, Eintrag>()
  bytes = 0
  constructor(public budget: number, /** so lange (s) nach dem letzten Blick bleibt alles liegen */ private ruhe = 5) {}
  get anzahl(): number { return this.m.size }
  sieh(k: K, t: number, neu: () => { bytes: number; frei: () => void }): void { const e = this.m.get(k); if (e) { e.seen = t; return } const n = neu(); this.m.set(k, { ...n, seen: t }); this.bytes += n.bytes }
  /** liefert, wie viele Einträge freigegeben wurden */
  raeum(t: number, alles = false): number {
    if (!alles && this.bytes <= this.budget) return 0
    const l = [...this.m].filter(([, e]) => alles || t - e.seen > this.ruhe).sort((a, b) => a[1].seen - b[1].seen); let n = 0
    for (const [k, e] of l) { if (!alles && this.bytes <= this.budget * 0.8) break; e.frei(); this.bytes -= e.bytes; this.m.delete(k); n++ }
    return n
  }
}

const TEX = ['map', 'emissiveMap', 'alphaMap', 'normalMap', 'roughnessMap'] as const, MB = 1e6
const geoBytes = (g: T.BufferGeometry): number => { let b = g.index?.array.byteLength ?? 0; for (const a of Object.values(g.attributes)) b += ((a as T.BufferAttribute).array as Float32Array).byteLength; return b }

export interface Speicher {
  /** nach jedem Bild: was wurde gezeichnet? */
  tick: (sec: number) => void
  /** alles freigeben und neu laden lassen (nach einer Speichermeldung), danach mit kleinerem Budget weiter */
  notfall: (sec: number) => void
  stand: () => { geo: number; tex: number; n: number; frei: number }
}
export function makeSpeicher(scene: T.Scene, renderer: T.WebGLRenderer): Speicher {
  const geo = new Vorrat<T.BufferGeometry | T.InstancedMesh>(80 * MB), tex = new Vorrat<T.Texture>(70 * MB); let n = 0, frei = 0
  return {
    tick(sec) {
      if (++n % 15) return
      const L = renderer.renderLists.get(scene, 0) as unknown as Record<'opaque' | 'transmissive' | 'transparent', Array<{ object: T.Object3D; geometry: T.BufferGeometry; material: T.Material }>>
      const mats = new Set<T.Material>()
      for (const l of [L.opaque, L.transmissive, L.transparent]) for (const it of l) {
        const g = it.geometry, o = it.object as T.InstancedMesh; mats.add(it.material)
        geo.sieh(g, sec, () => ({ bytes: geoBytes(g), frei: () => g.dispose() }))
        if (o.isInstancedMesh) geo.sieh(o, sec, () => ({ bytes: o.instanceMatrix.array.byteLength + (o.instanceColor?.array.byteLength ?? 0), frei: () => { o.dispatchEvent({ type: 'dispose' } as never) } }))
      }
      for (const m of mats) for (const k of TEX) { const x = (m as unknown as Record<string, T.Texture | null | undefined>)[k]; if (!x?.isTexture) continue; const im = x.image as { width?: number; height?: number } | null; if (im?.width) tex.sieh(x, sec, () => ({ bytes: (im.width ?? 0) * (im.height ?? 0) * 4 * (x.generateMipmaps ? 1.33 : 1), frei: () => x.dispose() })) }
      frei += geo.raeum(sec) + tex.raeum(sec)
    },
    notfall(sec) { geo.budget = Math.max(30 * MB, geo.budget * 0.7); tex.budget = Math.max(25 * MB, tex.budget * 0.7); frei += geo.raeum(sec, true) + tex.raeum(sec, true) },
    stand: () => ({ geo: Math.round(geo.bytes / MB), tex: Math.round(tex.bytes / MB), n: geo.anzahl, frei }),
  }
}

/** Gerät mit wenig Speicher: auch unterwegs gebaute Formen (Bündel, Fernbilder) gleich schlank anlegen */
export const knapp = { an: false }
/** Senkrechte (normal) als vier Bytes statt drei Kommazahlen: ein Drittel des Platzes, im Arbeitsspeicher und auf der Grafikkarte. Zu sehen ist davon nichts. */
export function schlankGeo(THREE: { BufferAttribute: typeof T.BufferAttribute }, g: T.BufferGeometry): boolean {
  const a = g.attributes.normal as T.BufferAttribute | undefined; if (!a || !(a as { isBufferAttribute?: boolean }).isBufferAttribute || a.itemSize !== 3 || !(a.array instanceof Float32Array) || a.usage !== 35044 || g.userData.live) return false
  const s = a.array, n = a.count, o = new Int8Array(n * 4)
  for (let i = 0; i < n; i++) { const x = s[i * 3], y = s[i * 3 + 1], z = s[i * 3 + 2], l = Math.hypot(x, y, z) || 1; o[i * 4] = Math.round((x / l) * 127); o[i * 4 + 1] = Math.round((y / l) * 127); o[i * 4 + 2] = Math.round((z / l) * 127) }
  g.dispose(); g.setAttribute('normal', new THREE.BufferAttribute(o, 4, true)); return true
}
/** Ganze Weltteile schlank machen. Fahrzeuge und Figuren bleiben, wie sie sind (sie werden verbeult und umgebaut). */
export function schlankWelt(THREE: { BufferAttribute: typeof T.BufferAttribute }, objs: ReadonlyArray<T.Object3D>, fertig: WeakSet<object>): number {
  let n = 0
  const geh = (o: T.Object3D) => { const u = o.userData, m = o as T.Mesh; if (u.wheels || u.body || u.legs || (m as unknown as T.SkinnedMesh).isSkinnedMesh) return; if (m.isMesh && !fertig.has(m.geometry)) { fertig.add(m.geometry); if (schlankGeo(THREE, m.geometry)) n++ } for (const c of o.children) geh(c) }
  for (const o of objs) geh(o); return n
}

/** Zielgröße einer Schrift- oder Bildtafel auf dem Tablet: große Tafeln halb so breit und hoch (ein Viertel des Speichers) */
export const tafelMass = (w: number, h: number): [number, number] => { const k = Math.max(w, h) >= 1024 ? 0.5 : w * h >= 256 * 192 ? 0.6 : 1; return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))] }
/** Zeichenflächen zählen in Safari extra (Obergrenze für die ganze Seite!). Fertige Tafeln werden verkleinert und die großen Vorlagen freigegeben.
 *  Tafeln, die später noch bemalt werden, tragen `userData.live`. */
export function schrumpfTafeln(objs: ReadonlyArray<T.Object3D>, fertig: WeakSet<object>): number {
  let n = 0
  for (const r of objs) r.traverse((o) => {
    const m = (o as T.Mesh).material; if (!m) return
    for (const q of Array.isArray(m) ? m : [m]) for (const k of TEX) {
      const x = (q as unknown as Record<string, T.Texture | null | undefined>)[k]; if (!x?.isTexture || x.userData.live || fertig.has(x.source)) continue
      fertig.add(x.source); const c = x.source.data as HTMLCanvasElement | null; if (!c || c.tagName !== 'CANVAS' || !c.width) continue
      const [w, h] = tafelMass(c.width, c.height); if (w === c.width) continue
      const s = document.createElement('canvas'); s.width = w; s.height = h; const g = s.getContext('2d'); if (!g) continue
      g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h); x.dispose(); x.source.data = s; x.needsUpdate = true; c.width = c.height = 0; n++
    }
  })
  return n
}
