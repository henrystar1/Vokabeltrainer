import type * as T from 'three'
import { CITY, cityPush, tunnelAt } from './city'
import { inLakeArea } from './lake'
type THREE = typeof T

/** Straßennamen: NS = Straßen in Nord-Süd-Richtung (x = i · 120), OW = in Ost-West-Richtung (z = k · 120), jeweils von −6 bis 6 */
export const NS = ['Hafenring', 'Birkenweg', 'Gerbergasse', 'Mühlenstraße', 'Bahnhofstraße', 'Kastanienallee', 'Marktstraße', 'Goethestraße', 'Lindenallee', 'Schlossstraße', 'Bergstraße', 'Ulmenweg', 'Ostring']
export const OW = ['Seepromenade', 'Fischergasse', 'Gartenstraße', 'Schillerstraße', 'Bankstraße', 'Rosenweg', 'Hauptstraße', 'Sonnenallee', 'Brunnenstraße', 'Klinikstraße', 'Hochstraße', 'Turmstraße', 'Nordring']
/** Name der Straße, auf der man steht (auch auf dem Gehweg daneben); auf Kreuzungen beide */
export function streetAt(x: number, z: number): string | null {
  const P = CITY.pitch, i = Math.round(x / P), k = Math.round(z / P), a = Math.abs(x - i * P), b = Math.abs(z - k * P), R = CITY.street / 2 + 5
  if (Math.abs(i) > CITY.K || Math.abs(k) > CITY.K || Math.abs(x) > CITY.half + R || Math.abs(z) > CITY.half + R || inLakeArea(x, z)) return null
  const n = a < R ? NS[i + CITY.K] : null, o = b < R ? OW[k + CITY.K] : null
  return n && o ? (a < 12 && b < 12 ? `${n} / ${o}` : a < b ? n : o) : n ?? o
}
/** Eine Ecke je Kreuzung bekommt einen Mast mit zwei Schildern */
export function signSpots(): Array<{ x: number; z: number; i: number; k: number }> {
  const out: Array<{ x: number; z: number; i: number; k: number }> = [], P = CITY.pitch, o = CITY.street / 2 + 1.4
  for (let i = -CITY.K; i <= CITY.K; i++) for (let k = -CITY.K; k <= CITY.K; k++) for (const [sx, sz] of [[1, 1], [-1, -1]] as const) {
    const x = i * P + sx * o, z = k * P + sz * o
    if (Math.abs(x) < CITY.half && Math.abs(z) < CITY.half && !inLakeArea(x, z) && !tunnelAt(x, z) && !cityPush(x, z)) out.push({ x, z, i, k })
  }
  return out
}
/** Blaue Straßenschilder mit weißer Schrift: alle Namen auf einer Textur, alle Tafeln in einem Mesh */
export function buildStreetSigns(THREE: THREE, scene: T.Object3D): void {
  const names = [...NS, ...OW], RH = 64, TW = 512, c = document.createElement('canvas'); c.width = TW; c.height = RH * names.length
  const g = c.getContext('2d'); if (!g) return
  names.forEach((n, i) => { g.fillStyle = '#16418c'; g.fillRect(0, i * RH, TW, RH); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(5, i * RH + 5, TW - 10, RH - 10); g.fillStyle = '#fff'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, TW / 2, i * RH + RH / 2 + 2, TW - 40) })
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8
  const spots = signSpots(), pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [], W = 1.9, H = 0.3
  const plate = (x: number, y: number, z: number, alongX: boolean, row: number) => {
    const v0 = 1 - (row + 1) / names.length, v1 = 1 - row / names.length
    for (const s of [1, -1]) { // beide Seiten lesbar
      const o = pos.length / 3
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const u = (a - 0.5) * W * s; pos.push(alongX ? x + u : x + 0.03 * s, y + (b - 0.5) * H, alongX ? z + 0.03 * s : z - u); nor.push(alongX ? 0 : s, 0, alongX ? s : 0); uv.push(a, b ? v1 : v0) }
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3)
    }
  }
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.055, 2.6, 7), new THREE.MeshStandardMaterial({ color: 0x8b939e, roughness: 0.4, metalness: 0.7 }), spots.length), m = new THREE.Matrix4()
  spots.forEach((s, n) => { pole.setMatrixAt(n, m.makeTranslation(s.x, 1.45, s.z)); plate(s.x, 3.25, s.z, false, s.i + CITY.K); plate(s.x, 2.9, s.z, true, NS.length + s.k + CITY.K) })
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx)
  const plates = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.12 })); plates.userData.noCast = true
  scene.add(pole, plates)
}
