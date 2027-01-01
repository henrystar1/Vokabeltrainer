import type * as T from 'three'

/** Je Oberfläche und Bauart ein Vertreter. Dasselbe Material hängt oft an Hunderten Formen, übersetzt werden muss es nur einmal. */
export function vertreter(scene: T.Object3D): T.Object3D[] {
  const da = new Set<string>(), l: T.Object3D[] = []
  scene.traverse((o) => {
    const m = o as T.InstancedMesh & T.SkinnedMesh; if (!m.material) return
    const a = (m.geometry as T.BufferGeometry | undefined)?.attributes, art = `${o.type}${m.isInstancedMesh ? 'i' : ''}${m.instanceColor ? 'f' : ''}${m.isSkinnedMesh ? 's' : ''}${m.receiveShadow ? 'r' : ''}${a?.color ? `c${a.color.itemSize}` : ''}${a?.tangent ? 't' : ''}${a?.uv1 ? 'u' : ''}`
    let neu = false; for (const q of (Array.isArray(m.material) ? m.material : [m.material]) as T.Material[]) { const k = `${q.uuid}${art}`; if (!da.has(k)) { da.add(k); neu = true } } if (neu) l.push(o)
  })
  return l
}
/** Alle Oberflächen vorab übersetzen, in kleinen Stapeln mit Pausen dazwischen: Am Stück steht das Bild auf dem iPad sekundenlang. */
export async function bereiteVor(renderer: Pick<T.WebGLRenderer, 'compileAsync'>, scene: T.Scene, camera: T.Camera, tot: () => boolean, stapel = 50, pause: () => Promise<void> = () => new Promise((ok) => { window.setTimeout(ok, 0) })): Promise<void> {
  const l = vertreter(scene), fertig: Array<Promise<unknown>> = []
  for (let i = 0; i < l.length; i += stapel) {
    if (tot()) return; const teil = l.slice(i, i + stapel)
    // compile() braucht vom ersten Argument nur das Durchlaufen; die Lichter kommen aus der echten Szene
    const schein = { traverse: (f: (o: T.Object3D) => void) => teil.forEach(f), traverseVisible: () => undefined } as unknown as T.Object3D
    fertig.push(renderer.compileAsync(schein, camera, scene).catch(() => undefined)); await pause()
  }
  await Promise.all(fertig)
}
