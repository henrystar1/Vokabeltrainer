import type * as T from 'three'
import { CAR_LEN, LINES, axisOfLine, carPose, lineLen, stationSpot, trainAt, type TransitKind, type TransitLine } from './transit'
import { hillH } from './mountains'
type THREE = typeof T

const BODY: Record<TransitKind, number> = { rail: 0xb91c1c, tram: 0xfacc15, metro: 0x2563eb }

function carModel(THREE: THREE, kind: TransitKind): T.Group {
  const g = new THREE.Group(), tall = kind === 'tram' ? 3.0 : 3.4
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.8, tall - 0.6, CAR_LEN), new THREE.MeshStandardMaterial({ color: BODY[kind], roughness: 0.55 }))
  body.position.y = 0.6 + (tall - 0.6) / 2; g.add(body)
  const glass = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.4 })
  for (const sx of [-1.41, 1.41]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, CAR_LEN * 0.82), glass); w.position.set(sx, tall - 0.95, 0); g.add(w) }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, CAR_LEN - 0.4), new THREE.MeshStandardMaterial({ color: 0xe5e7eb })); roof.position.y = tall; g.add(roof)
  const under = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, CAR_LEN - 1.5), new THREE.MeshStandardMaterial({ color: 0x1f2937 })); under.position.y = 0.3; g.add(under)
  return g
}

/** Schienen, Bahnsteige und Züge (Eisenbahn, Straßenbahn, U-Bahn). Die Züge werden pro Bild nach der Uhr positioniert. */
export function buildTransit(THREE: THREE, scene: T.Scene): { tick: (ms: number) => void; dispose: () => void } {
  const root = new THREE.Group(); scene.add(root)
  const bed = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 1 }), steel = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.7, roughness: 0.4 })
  const plat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9 })
  const trains: Array<{ l: TransitLine; k: number; cars: T.Group[] }> = []
  for (const l of LINES) {
    const L = lineLen(l), { ex, ez, nx, nz } = axisOfLine(l), yaw = Math.atan2(ex, ez)
    if (l.lift >= 0) {
      const step = 16
      for (let d = -30; d < L + 30; d += step) {
        const x = l.ax + ex * (d + step / 2), z = l.az + ez * (d + step / 2), y = hillH(x, z) + 0.12
        const b = new THREE.Mesh(new THREE.BoxGeometry(l.kind === 'tram' ? 3 : 3.8, 0.24, step + 0.3), bed); b.position.set(x, y, z); b.rotation.y = yaw; root.add(b)
        for (const s of [-0.72, 0.72]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, step + 0.3), steel); r.position.set(x + nx * s, y + 0.18, z + nz * s); r.rotation.y = yaw; root.add(r) }
      }
    }
    l.stations.forEach((_st, i) => {
      const p = stationSpot(l, i), gy = hillH(p.x, p.z)
      if (l.lift >= 0) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(5, 0.3, CAR_LEN * 2.4), plat); b.position.set(p.x, gy + 0.15, p.z); b.rotation.y = yaw; root.add(b)
        const roof = new THREE.Mesh(new THREE.BoxGeometry(5, 0.2, CAR_LEN * 1.4), new THREE.MeshStandardMaterial({ color: 0x475569 })); roof.position.set(p.x, gy + 4.2, p.z); roof.rotation.y = yaw; root.add(roof)
        for (const s of [-1, 1]) { const pole = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.4, 0.25), steel); pole.position.set(p.x + ex * s * CAR_LEN * 0.65 + nx * 1.8, gy + 2.5, p.z + ez * s * CAR_LEN * 0.65 + nz * 1.8); root.add(pole) }
      } else {
        // U-Bahn: Treppenhaus mit „U“-Schild an der Straße
        const box = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 4), new THREE.MeshStandardMaterial({ color: 0x1e3a8a })); box.position.set(p.x, gy + 1.5, p.z); root.add(box)
        const sign = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 0.2), new THREE.MeshBasicMaterial({ color: 0x2563eb })); sign.position.set(p.x, gy + 4.3, p.z); root.add(sign)
        const pole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.4, 0.2), steel); pole.position.set(p.x, gy + 3.2, p.z); root.add(pole)
      }
    })
    for (let k = 0; k < l.trains; k++) {
      const cars: T.Group[] = []
      for (let j = 0; j < l.cars; j++) { const c = carModel(THREE, l.kind); root.add(c); cars.push(c) }
      trains.push({ l, k, cars })
    }
  }
  const tick = (ms: number) => {
    for (const t of trains) {
      const st = trainAt(t.l, t.k, ms)
      t.cars.forEach((m, j) => { const c = carPose(t.l, st, j); m.position.set(c.x, c.y - 0.35 + 0.35, c.z); m.rotation.y = c.h })
    }
  }
  return { tick, dispose: () => { scene.remove(root) } }
}
