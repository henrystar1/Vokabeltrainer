import type * as T from 'three'

/** Große InstancedMeshes (zehntausende Fenster, Zäune, Büsche) in Kacheln zeichnen: nur was im Bild und in Reichweite liegt, kostet Rechenzeit.
 *  Das ursprüngliche Mesh bleibt als unsichtbarer Datenspeicher; wer dort Matrizen ändert (`needsUpdate`), sieht die Änderung auch in den Kacheln. */
interface Tile { m: T.InstancedMesh; idx: Int32Array; x: number; z: number }
interface Set1 { cell: number; src: T.InstancedMesh; tiles: Tile[]; far: number; cast: boolean; v: number; vc: number }
export interface Tiler { add: (src: T.InstancedMesh, far?: number, cast?: boolean) => void; tick: (x: number, z: number, near?: number) => void }

export function makeTiler(THREE: typeof T, scene: T.Object3D, cell0 = 240): Tiler {
  const root = new THREE.Group(); root.name = 'Kacheln'; scene.add(root)
  const sets: Set1[] = []
  const copy = (s: Set1) => {
    const a = s.src.instanceMatrix.array as Float32Array, c = s.src.instanceColor?.array as Float32Array | undefined
    for (const t of s.tiles) {
      const b = t.m.instanceMatrix.array as Float32Array, d = t.m.instanceColor?.array as Float32Array | undefined
      t.idx.forEach((i, k) => { for (let q = 0; q < 16; q++) b[k * 16 + q] = a[i * 16 + q]; if (c && d) for (let q = 0; q < 3; q++) d[k * 3 + q] = c[i * 3 + q] })
      t.m.instanceMatrix.needsUpdate = true; if (t.m.instanceColor) t.m.instanceColor.needsUpdate = true
    }
    s.v = s.src.instanceMatrix.version; s.vc = s.src.instanceColor?.version ?? 0
  }
  return {
    add(src, far = 1500, cast = true) {
      const a = src.instanceMatrix.array as Float32Array; let by = new Map<string, number[]>(), cell = cell0
      // kleine Kacheln nur, wo viel steht: sonst kostet jede Handvoll Teile einen eigenen Zeichenbefehl
      for (;;) { by = new Map(); for (let i = 0; i < src.count; i++) { const k = `${Math.floor(a[i * 16 + 12] / cell)}|${Math.floor(a[i * 16 + 14] / cell)}`, l = by.get(k); if (l) l.push(i); else by.set(k, [i]) } if (src.count / by.size > 110 || cell >= cell0 * 3) break; cell += cell0 }
      // nur was deutlich kleiner als ein Bildpunkt wäre, fällt weg (auf Straßenhöhe gilt noch der Faktor 0,6)
      if (!src.geometry.boundingSphere) src.geometry.computeBoundingSphere(); let gr = 0; for (let i = 0; i < src.count; i += Math.max(1, src.count >> 7)) for (const k of [0, 4, 8]) gr = Math.max(gr, Math.hypot(a[i * 16 + k], a[i * 16 + k + 1], a[i * 16 + k + 2])); far = Math.min(far, Math.max(500, (gr * src.geometry.boundingSphere!.radius) / 0.0003))
      const s: Set1 = { cell, src, tiles: [], far, cast, v: 0, vc: 0 }
      for (const [k, l] of by) {
        const m = new THREE.InstancedMesh(src.geometry, src.material, l.length), [gx, gz] = k.split('|').map(Number)
        if (src.instanceColor) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(l.length * 3), 3)
        m.receiveShadow = src.receiveShadow; m.renderOrder = src.renderOrder; root.add(m)
        s.tiles.push({ m, idx: Int32Array.from(l), x: (gx + 0.5) * cell, z: (gz + 0.5) * cell })
      }
      copy(s); for (const t of s.tiles) t.m.computeBoundingSphere()
      src.visible = false; src.castShadow = false; sets.push(s)
    },
    tick(x, z, near = 1) {
      for (const s of sets) {
        if (s.v !== s.src.instanceMatrix.version || s.vc !== (s.src.instanceColor?.version ?? 0)) copy(s)
        for (const t of s.tiles) { const d = Math.hypot(t.x - x, t.z - z) - s.cell * 0.71; t.m.visible = d < s.far * near; t.m.castShadow = s.cast && d < 90 }
      }
    },
  }
}
