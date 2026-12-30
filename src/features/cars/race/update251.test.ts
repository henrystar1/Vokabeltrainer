import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { achsen, parkAir } from './flight'
import { GLAS, LEITER, hochziehen, lastG, leiterMatrix, makeJetCockpit } from './jetCockpit'

describe('Cockpit im Kampfjet', () => {
  it('der Horizont in der Blickfeldanzeige liegt auf dem echten', () => {
    for (const [h, pitch, roll] of [[0, 0, 0], [1, 0.12, 0.7], [-2, -0.2, -1.9], [2.5, 0.05, 3], [0.4, 0.5, -0.6]]) for (const [px, py] of [[0, 0], [0.1, 0.06], [-0.12, -0.08]]) {
      // Blick vom Auge durch einen Punkt der Scheibe: Wie hoch zeigt er in der Welt?
      const { f, u, l } = achsen({ h, pitch, roll }), y = -l[1] * px + u[1] * py + f[1] * GLAS.z, hoch = Math.asin(y / Math.hypot(px, py, GLAS.z)) * 180 / Math.PI, m = leiterMatrix(pitch, roll), uv = [px / GLAS.w + 0.5, py / GLAS.h + 0.5]
      expect(Math.abs((m[3] * uv[0] + m[4] * uv[1] + m[5] - 0.5) * LEITER.hoch - hoch)).toBeLessThan(0.9)
    }
  })
  it('Kamera und Cockpit drehen sich mit dem Jet, der Kopf dreht sich darin', () => {
    const C = makeJetCockpit(THREE, new THREE.Scene()), cam = new THREE.PerspectiveCamera(), d = new THREE.Vector3(), a = { ...parkAir(10, 50, 20, 0.8), pitch: 0.4, roll: -1.2, v: 100, ground: false }
    C.kamera(cam, a, a, 0, 0, 0, 0); cam.getWorldDirection(d); const { f, u, l } = achsen(a); expect(d.dot(new THREE.Vector3(...f))).toBeCloseTo(1, 5); expect(new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion).dot(new THREE.Vector3(...u))).toBeCloseTo(1, 5)
    C.kamera(cam, a, a, Math.PI / 2, 0, 0, 0); cam.getWorldDirection(d); expect(d.dot(new THREE.Vector3(...l))).toBeCloseTo(1, 5)
  })
  it('Last und Warnung vor dem Boden', () => {
    const a = { ...parkAir(0, 300, 0, 0), v: 120, ground: false }; expect(lastG(a)).toBeCloseTo(1); expect(lastG({ ...a, wq: 1 })).toBeGreaterThan(5); expect(lastG({ ...a, roll: Math.PI })).toBeCloseTo(-1)
    expect(hochziehen({ ...a, pitch: -0.6 }, 150)).toBe(true); expect(hochziehen({ ...a, pitch: -0.6 }, 900)).toBe(false); expect(hochziehen({ ...a, v: 60, pitch: -0.08 }, 5)).toBe(false)
  })
})
