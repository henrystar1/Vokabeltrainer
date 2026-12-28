import type * as T from 'three'
type THREE = typeof T
/** Einschusslöcher an Fahrzeugen: genau dort, wo die Kugel das Blech oder die Scheibe trifft. Sie hängen am Wagen und fahren mit. */
type Loch = [x: number, y: number, z: number, nx: number, ny: number, nz: number, glas: number, dreh: number]
const MAX = 48
let form: { geo: T.PlaneGeometry; blech: T.Material; glas: T.Material } | null = null
function stoff(THREE: THREE) {
  if (form) return form
  const mal = (f: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; g.translate(64, 64); f(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.live = true; return t }
  const M = (t: T.Texture) => new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, roughness: 0.6, metalness: 0.2 })
  // Blech: abgeplatzter Lack mit blankem Metall, eingedrückter Rand, dunkles Loch
  const blech = mal((g) => {
    g.fillStyle = 'rgba(150,154,160,.95)'; g.beginPath(); for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283, r = 25 + ((i * 7) % 5) * 3.2; if (i) g.lineTo(Math.cos(a) * r, Math.sin(a) * r); else g.moveTo(Math.cos(a) * r, Math.sin(a) * r) } g.closePath(); g.fill()
    const q = g.createRadialGradient(0, 0, 10, 0, 0, 27); q.addColorStop(0, 'rgba(20,20,22,.95)'); q.addColorStop(0.55, 'rgba(70,72,76,.8)'); q.addColorStop(1, 'rgba(225,228,232,.55)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 27, 0, 7); g.fill()
    const s = g.createRadialGradient(0, 0, 24, 0, 0, 62); s.addColorStop(0, 'rgba(0,0,0,.42)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.beginPath(); g.arc(0, 0, 62, 0, 7); g.fill(); g.fillStyle = '#020203'; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill()
  })
  // Glas: kleines Loch mit Sprüngen wie ein Spinnennetz
  const glas = mal((g) => {
    g.strokeStyle = 'rgba(235,245,250,.9)'; g.lineCap = 'round'; const st = 13, R = (i: number, k: number) => k * (1 + (((i * 5 + k) % 7) - 3) * 0.05); for (let i = 0; i < st; i++) { const a = (i / st) * 6.283 + ((i * 3) % 5) * 0.05; g.lineWidth = 1.6; g.beginPath(); g.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); g.lineTo(Math.cos(a + 0.04) * 32, Math.sin(a + 0.04) * 32); g.lineTo(Math.cos(a) * (46 + ((i * 11) % 16)), Math.sin(a) * (46 + ((i * 11) % 16))); g.stroke() }
    g.lineWidth = 1.1; for (const k of [18, 29, 42]) { g.beginPath(); for (let i = 0; i <= st; i++) { const a = (i / st) * 6.283, r = R(i % st, k); if (i) g.lineTo(Math.cos(a) * r, Math.sin(a) * r); else g.moveTo(Math.cos(a) * r, Math.sin(a) * r) } g.stroke() }
    g.fillStyle = 'rgba(240,248,252,.75)'; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); g.fillStyle = '#04070a'; g.beginPath(); g.arc(0, 0, 7.5, 0, 7); g.fill()
  })
  return (form = { geo: new THREE.PlaneGeometry(1, 1), blech: M(blech), glas: M(glas) })
}
const liste = (m: T.Object3D): Loch[] => (m.userData.loecher ??= []) as Loch[]
function zeichne(THREE: THREE, m: T.Object3D): void {
  const l = liste(m), F = stoff(THREE), o = new THREE.Object3D(), z = new THREE.Vector3(0, 0, 1), n = new THREE.Vector3()
  for (const art of [0, 1]) {
    const q = l.filter((x) => x[6] === art), name = art ? 'locherG' : 'locherB'; let i = m.userData[name] as T.InstancedMesh | undefined; if (!q.length) { if (i) { i.count = 0; i.visible = false } continue }
    if (!i) { i = new THREE.InstancedMesh(F.geo, art ? F.glas : F.blech, MAX); i.userData.noDent = i.userData.einzeln = true; i.renderOrder = 3; i.frustumCulled = false; i.receiveShadow = true; i.raycast = () => undefined; m.userData[name] = i; m.add(i) }
    q.forEach((x, k) => { n.set(x[3], x[4], x[5]); o.position.set(x[0], x[1], x[2]).addScaledVector(n, 0.006); o.quaternion.setFromUnitVectors(z, n); o.rotateZ(x[7]); o.scale.setScalar(art ? 0.34 : 0.115); o.updateMatrix(); i.setMatrixAt(k, o.matrix) }); i.count = q.length; i.visible = true; i.instanceMatrix.needsUpdate = true
  }
}
/** Kugel gegen ein Fahrzeug: Strecke in Weltmaßen ohne Straßenwellen. Liefert die Trefferstelle oder null. */
export function einschuss(THREE: THREE, m: T.Object3D, ax: number, ay: number, az: number, dx: number, dy: number, dz: number): { x: number; y: number; z: number } | null {
  const E = m.matrixWorld.elements, sx = E[12] - m.position.x, sy = E[13] - m.position.y, sz = E[14] - m.position.z, rc = new THREE.Raycaster(new THREE.Vector3(ax + sx, ay + sy, az + sz), new THREE.Vector3(dx, dy, dz).normalize()), l: T.Object3D[] = []
  const geh = (o: T.Object3D) => { if (!o.visible) return; const q = o as T.Mesh & { isSkinnedMesh?: boolean; isInstancedMesh?: boolean }; if (q.isMesh && !q.isSkinnedMesh && !q.isInstancedMesh && o.layers.mask & 1 && q.geometry.attributes.position && !(q.material as T.Material & { isMeshBasicMaterial?: boolean }).isMeshBasicMaterial) l.push(o); for (const c of o.children) geh(c) }; geh(m)
  const h = rc.intersectObjects(l, false)[0]; if (!h?.face) return null
  const inv = new THREE.Matrix4().copy(m.matrixWorld).invert(), p = h.point.clone().applyMatrix4(inv), n = h.face.normal.clone().transformDirection(h.object.matrixWorld); if (n.dot(rc.ray.direction) > 0) n.negate(); n.transformDirection(inv)
  const mt = (h.object as T.Mesh).material as T.MeshStandardMaterial, glas = !Array.isArray(mt) && (mt.transparent || (!!mt.color && mt.roughness < 0.13 && mt.color.r + mt.color.g + mt.color.b < 0.45)) ? 1 : 0
  const q = liste(m); q.push([p.x, p.y, p.z, n.x, n.y, n.z, glas, Math.random() * 6.28]); if (q.length > MAX) q.shift(); zeichne(THREE, m); return { x: h.point.x - sx, y: h.point.y - sy, z: h.point.z - sz }
}
/** Löcher auf ein neues Modell desselben Autos übertragen */
export function kopierLoecher(THREE: THREE, von: T.Object3D, nach: T.Object3D): void { const l = von.userData.loecher as Loch[] | undefined; if (!l?.length || von === nach) return; nach.userData.loecher = l.map((q) => [...q] as Loch); zeichne(THREE, nach) }
export function ohneLoecher(m: T.Object3D): void { if (!m.userData.loecher) return; m.userData.loecher = []; for (const k of ['locherB', 'locherG']) { const i = m.userData[k] as T.InstancedMesh | undefined; if (i) { i.count = 0; i.visible = false } } }
