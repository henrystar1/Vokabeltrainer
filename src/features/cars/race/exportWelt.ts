/** Dev-Seite export-welt.html: baut die Stadtwelt und schreibt sie als GLB-Teile (für Blender). Wird nur lokal per `npm run export:welt` benutzt, nicht ins Spiel gebaut. */
import * as THREE from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { TRACKS, buildTrack } from './track'
import { buildScene } from './scene'
import { SCHOOL_BUILDINGS } from './school'
import { classrooms, schoolOf } from './schoolRooms'
import { AIRPORT, AIRPORT_SOLIDS } from './airport'
import { FARM_SOLIDS } from './farm'

const out = document.getElementById('out')!
const w = window as unknown as { __files: Record<string, string>; __done: boolean }
w.__files = {}

const refMat = new THREE.MeshBasicMaterial({ color: 0xff3b30, wireframe: true })
function hitBox(name: string, x0: number, x1: number, z0: number, z1: number, h: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, z1 - z0), refMat)
  m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); m.name = name; return m
}

/** Schule für Blender ordnen: Gebäude einzeln, Boden/Wege, Außenanlagen; dazu lern_-Plätze je Klassenraum. */
function organizeSchool(root: THREE.Object3D): void {
  const kids = [...root.children].filter((c) => !c.name.startsWith('hit_'))
  const mk = (n: string) => { const g = new THREE.Group(); g.name = n; root.add(g); return g }
  const gb = new Map(SCHOOL_BUILDINGS.map((b) => [b.id, mk(`Gebaeude_${b.name.replace(/\s+/g, '_')}`)]))
  const boden = mk('Boden_Wege_Hof'), aussen = mk('Aussenanlagen'), inst = mk('Instanzen')
  const cnt: Record<string, number> = {}
  const name = (o: THREE.Object3D, p: string) => { cnt[p] = (cnt[p] ?? 0) + 1; o.name = `${p}_${String(cnt[p]).padStart(3, '0')}` }
  for (const c of kids) {
    const m = c as THREE.Mesh
    const type = m.geometry?.type ?? c.type
    const b = SCHOOL_BUILDINGS.find((sb) => c.position.x > sb.rect.x0 - 3 && c.position.x < sb.rect.x1 + 3 && c.position.z > sb.rect.z0 - 3 && c.position.z < sb.rect.z1 + 3 && c.position.y > 0.4)
    let target: THREE.Object3D, p: string
    if ((c as THREE.InstancedMesh).isInstancedMesh) { target = inst; p = 'instanz' }
    else if (b) { target = gb.get(b.id)!; p = 'teil' }
    else if (type === 'CircleGeometry' || type === 'ShapeGeometry' || (type === 'BoxGeometry' && (m.geometry as THREE.BoxGeometry).parameters.height <= 0.1)) { target = boden; p = 'flaeche' }
    else { target = aussen; p = 'objekt' }
    target.add(c); if (!c.name) name(c, p)
  }
  for (const r of classrooms()) { const e = new THREE.Object3D(); e.name = `lern_${(schoolOf(r.b)?.name ?? 'Raum').replace(/\s+/g, '_')}_E${r.floor}_${r.name.slice(r.name.indexOf('.') + 1)}`; e.position.set(r.x, r.y + 0.1, r.z); root.add(e) }
}
async function glb(obj: THREE.Object3D): Promise<string> {
  const buf = (await new GLTFExporter().parseAsync(obj, { binary: true, onlyVisible: false, maxTextureSize: 1024 })) as ArrayBuffer
  let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000))
  return btoa(s)
}
/** Beispielteil: große Villa + Hügel mit Schloss (zeigt hit_, boden_ und Farben). Lokaler Ursprung = Platzierungspunkt. */
function beispiel(): THREE.Group {
  const g = new THREE.Group(); g.name = 'Beispiel'
  const mat = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })
  const box = (name: string, c: number, w: number, h: number, d: number, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.name = name; m.position.set(x, y + h / 2, z); g.add(m); return m }
  // Villa (links, 44 × 14 × 30) mit Dach, Säulen, Tür
  box('villa_haus', 0xf3e9d2, 44, 14, 30, 0, 0, 0)
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 24, 8, 4, 1), mat(0x7f1d1d)); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.72); roof.position.set(0, 18, 0); roof.name = 'villa_dach'; g.add(roof)
  for (let i = 0; i < 6; i++) box(`villa_saeule${i}`, 0xffffff, 1.4, 12, 1.4, -17 + i * 6.8, 0, -17)
  box('villa_vordach', 0xe5e7eb, 44, 1, 5, 0, 12, -16)
  box('villa_tuer', 0x78350f, 4, 7, 0.5, 0, 0, -15.2)
  box('hit_villa', 0xff0000, 44, 14, 30, 0, 0, 0)
  // Hügel (rechts) als Höhenfeld: begehbar und befahrbar (Name boden_…)
  const N = 48, R = 80, H = 42, hx = 150
  const pos: number[] = [], idx: number[] = [], col: number[] = []
  const hAt = (x: number, z: number) => { const r = Math.hypot(x, z) / R; return r >= 1 ? 0 : H * Math.pow(Math.cos(r * Math.PI / 2), 1.6) * (r < 0.28 ? 1 : 1) }
  const flat = (x: number, z: number) => Math.min(hAt(x, z), 38)
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = (i / N - 0.5) * 2 * R, z = (j / N - 0.5) * 2 * R; const y = Math.max(0.02, flat(x, z)); pos.push(x + hx, y, z); const gr = y > 36 ? 0.6 : 0.35 + 0.2 * (y / 40); col.push(0.25 * gr + 0.15, gr + 0.2, 0.2 * gr) }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b, b, c, d) }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals()
  const hill = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); hill.name = 'boden_huegel'; g.add(hill)
  // Schloss oben (Plateau ~38 m)
  const ty = 38, cx = hx
  const wall = (n: string, w: number, d: number, x: number, z: number) => { box(n, 0xcbd5e1, w, 9, d, cx + x, ty, z); box('hit_' + n, 0xff0000, w, 9, d, cx + x, ty, z) }
  wall('mauer_s', 40, 2.5, 0, -20); wall('mauer_n', 40, 2.5, 0, 20); wall('mauer_w', 2.5, 40, -20, 0); wall('mauer_o', 2.5, 40, 20, 0)
  for (const [sx, sz] of [[-20, -20], [20, -20], [-20, 20], [20, 20]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.8, 20, 16), mat(0xe2e8f0)); t.position.set(cx + sx, ty + 10, sz); t.name = 'turm'; g.add(t)
    const k = new THREE.Mesh(new THREE.ConeGeometry(6, 8, 16), mat(0x1d4ed8)); k.position.set(cx + sx, ty + 24, sz); k.name = 'turmdach'; g.add(k)
    const h = new THREE.Mesh(new THREE.BoxGeometry(9, 20, 9), refMat); h.name = 'hit_turm'; h.position.set(cx + sx, ty + 10, sz); g.add(h)
  }
  box('bergfried', 0xf1f5f9, 14, 24, 14, cx, ty, 0); box('hit_bergfried', 0xff0000, 14, 24, 14, cx, ty, 0)
  return g
}
try {
  w.__files['beispiele/beispiel-villa-schloss.glb'] = await glb(beispiel())
  const rs = buildScene(THREE as never, buildTrack(TRACKS.find((d) => d.mode === 'city')!))
  const sc = rs.scene
  const parts: Record<string, THREE.Object3D | undefined> = { Schule: sc.getObjectByName('Schule') ?? undefined, Bauernhof: sc.getObjectByName('Bauernhof') ?? undefined, Flughafen: sc.getObjectByName('Flughafen') ?? undefined }
  SCHOOL_BUILDINGS.forEach((b) => parts.Schule!.add(hitBox(`hit_schule_${b.id}`, b.rect.x0, b.rect.x1, b.rect.z0, b.rect.z1, b.h)))
  AIRPORT_SOLIDS.forEach((r, i) => parts.Flughafen!.add(hitBox(`hit_flughafen_${i}`, r.x0, r.x1, r.z0, r.z1, 9)))
  parts.Flughafen!.add(hitBox('hit_flughafen_terminal', AIRPORT.terminal.x0, AIRPORT.terminal.x1, AIRPORT.terminal.z0, AIRPORT.terminal.z1, 9))
  FARM_SOLIDS.forEach((r, i) => parts.Bauernhof!.add(hitBox(`hit_bauernhof_${i}`, r.x0, r.x1, r.z0, r.z1, 4)))
  organizeSchool(parts.Schule!)
  const names: Record<string, string> = { Schule: 'schule.glb', Bauernhof: 'bauernhof.glb', Flughafen: 'flughafen.glb' }
  for (const [k, o] of Object.entries(parts)) if (o) w.__files[names[k]] = await glb(o)
  // Rest: Stadt, Straßen, Berge … (ohne Licht, Himmel, riesige Bodenplatte und die schon exportierten Teile). GitHub-Upload im Browser blockt Dateien > 25 MB: in Pakete < 18 MB aufteilen.
  const skip = new Set<THREE.Object3D>([rs.follow as THREE.Object3D, ...(Object.values(parts) as THREE.Object3D[])])
  const items: Array<{ o: THREE.Object3D; mb: number }> = []
  for (const c of [...sc.children]) {
    if (skip.has(c) || (c as THREE.Light).isLight) continue
    const g = (c as THREE.Mesh).geometry as THREE.PlaneGeometry | undefined
    if (g?.type === 'PlaneGeometry' && g.parameters.width >= 5000) continue
    const one = new THREE.Scene(); one.add(c.clone())
    items.push({ o: c, mb: (await glb(one)).length * 0.75 / 1e6 })
  }
  const packs: Array<{ list: THREE.Object3D[]; mb: number }> = []
  for (const it of items.sort((a, b) => b.mb - a.mb)) {
    const pk = packs.find((q) => q.mb + it.mb < 17)
    if (pk) { pk.list.push(it.o); pk.mb += it.mb } else packs.push({ list: [it.o], mb: it.mb })
  }
  for (let i = 0; i < packs.length; i++) { const sceneP = new THREE.Scene(); sceneP.name = `Welt${i + 1}`; for (const o of packs[i].list) sceneP.add(o.clone()); w.__files[`welt-rest-${i + 1}.glb`] = await glb(sceneP) }
  out.textContent = 'fertig'
} catch (e) { out.textContent = 'FEHLER ' + String(e) + (e as Error).stack }
w.__done = true
