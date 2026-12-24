import type * as T from 'three'
import { city } from './city'
import { addGround, codeOff, resetCustom, setHits, setLern, setObbs, setSurfaces, type HitBox, type LernSpot } from './customData'
import { deriveBau, parseDoc, type Piece, type Surface } from './bau'
import { buildBauReal, furnish } from './bauMesh'

/** Eintrag in public/welt/welt.json */
export interface TeilCfg { /** GLB-Datei in public/welt/ (oder leer, wenn `bau` gesetzt ist) */ datei?: string; /** Editor-Datei (*.bau.json) in public/welt/ – Wände, Flächen, Treppen aus editor.html */ bau?: string; /** Name eines Code-Teils, der ausgeblendet wird: "Schule", "Flughafen", "Bauernhof" */ ersetzt?: string; /** Hitboxen des ersetzten Code-Teils abschalten (dann gelten nur noch die hit_-Boxen im Modell) */ codeHitboxenAus?: boolean; x?: number; y?: number; z?: number; /** Drehung um die senkrechte Achse in Grad */ drehung?: number; skala?: number }
export interface WeltCfg { teile: TeilCfg[] }

const KEY: Record<string, 'school' | 'airport' | 'farm'> = { Schule: 'school', Flughafen: 'airport', Bauernhof: 'farm' }

function switchOffCode(k: 'school' | 'airport' | 'farm'): void {
  codeOff[k] = true
  if (k === 'farm') return
  const kind = k === 'school' ? 'school' : 'airport'
  for (const b of city().buildings) if (b.kind === kind) { b.w = 0.1; b.d = 0.1; b.h = 0.1; b.hid = true }
}

/** Wertet ein geladenes Modell aus: Hitboxen, Boden, Lernplätze. Gibt die Daten zurück (testbar ohne Laden). */
export function scanModel(THREE: typeof T, root: T.Object3D): { hits: HitBox[]; tris: number[][]; lern: LernSpot[] } {
  root.updateMatrixWorld(true)
  const hits: HitBox[] = [], tris: number[][] = [], lern: LernSpot[] = []
  const v = new THREE.Vector3(), box = new THREE.Box3()
  const hide: T.Object3D[] = []
  root.traverse((o) => {
    const n = o.name || ''
    if (n.startsWith('hit_')) { box.setFromObject(o); if (!box.isEmpty()) hits.push({ x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z, y0: box.min.y, y1: box.max.y }); hide.push(o) }
    else if (n.startsWith('lern_')) { o.getWorldPosition(v); lern.push({ x: v.x, y: v.y, z: v.z, name: n.slice(5).replace(/_/g, ' ') || 'Klassenraum' }) }
    else if (n.startsWith('boden_')) {
      const m = o as T.Mesh
      if (!m.isMesh) return
      const pos = m.geometry.attributes.position, idx = m.geometry.index, out: number[] = []
      const push = (i: number) => { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); out.push(v.x, v.y, v.z) }
      if (idx) for (let i = 0; i < idx.count; i++) push(idx.getX(i)); else for (let i = 0; i < pos.count; i++) push(i)
      tris.push(out)
    }
  })
  for (const o of hide) o.visible = false
  return { hits, tris, lern }
}

/** Lädt public/welt/welt.json und die darin genannten Modelle in die Szene. Fehlt die Datei, passiert nichts. Gibt eine Aufräumfunktion zurück. */
export async function loadCustomWorld(THREE: typeof T, scene: T.Scene): Promise<() => void> {
  const base = (import.meta.env?.BASE_URL as string | undefined) ?? '/'
  let cfg: WeltCfg
  try {
    const r = await fetch(`${base}welt/welt.json`, { cache: 'no-cache' })
    if (!r.ok) return () => undefined
    cfg = (await r.json()) as WeltCfg
  } catch { return () => undefined }
  if (!cfg?.teile?.length) return () => undefined
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
  const loader = new GLTFLoader()
  const groups: T.Group[] = [], hitsAll: HitBox[] = [], lernAll: LernSpot[] = [], hidden: T.Object3D[] = [], obbAll: Piece[] = [], surfAll: Surface[] = []
  resetCustom()
  for (const t of cfg.teile) {
    try {
      const g = new THREE.Group()
      if (t.bau) {
        // Editor-Datei: Platzierung/Drehung/Skala gelten hier nicht (Koordinaten sind schon Weltkoordinaten)
        const r = await fetch(`${base}welt/${encodeURIComponent(t.bau)}`, { cache: 'no-cache' })
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        const doc = furnish(parseDoc(await r.json())), d = deriveBau(doc), real = buildBauReal(THREE, doc)
        g.add(real.group); obbAll.push(...d.obbs, ...real.solid); surfAll.push(...d.surfaces); lernAll.push(...d.lern)
      } else if (t.datei) {
        const gltf = await loader.loadAsync(`${base}welt/${encodeURIComponent(t.datei)}`)
        g.add(gltf.scene)
        g.position.set(t.x ?? 0, t.y ?? 0, t.z ?? 0); g.rotation.y = ((t.drehung ?? 0) * Math.PI) / 180; g.scale.setScalar(t.skala ?? 1)
        const sc = scanModel(THREE, g)
        hitsAll.push(...sc.hits); lernAll.push(...sc.lern); for (const tr of sc.tris) addGround(tr)
      } else continue
      g.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) { if (!t.bau) m.castShadow = false; m.receiveShadow = true; m.frustumCulled = true } })
      scene.add(g); groups.push(g)
      if (t.ersetzt) {
        const old = scene.getObjectByName(t.ersetzt)
        if (old) { old.visible = false; hidden.push(old) }
        const k = KEY[t.ersetzt]
        if (k && t.codeHitboxenAus) switchOffCode(k)
      }
    } catch (e) { console.warn('Welt-Teil nicht geladen:', t.datei ?? t.bau, e) }
  }
  setHits(hitsAll); setObbs(obbAll); setSurfaces(surfAll); setLern(lernAll)
  return () => { for (const g of groups) scene.remove(g); for (const o of hidden) o.visible = true; resetCustom() }
}
