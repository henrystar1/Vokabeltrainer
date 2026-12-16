import type * as T from 'three'
type THREE = typeof T

import { makeShip } from './shipMesh'
export type AirKind = 'jet' | 'xwing' | 'tie' | 'destroyer' | 'ship'
/** Größe (Länge in m), Treffer bis zum Abschuss und Reaktionszeit der Flugzeuge */
export const AIR_SPEC: Record<AirKind, { len: number; hp: number; sp: number; name: string }> = {
  jet: { len: 14, hp: 10, sp: 95, name: 'Kampfjet' },
  xwing: { len: 12, hp: 14, sp: 70, name: 'X-Flügler' },
  tie: { len: 7, hp: 8, sp: 80, name: 'TIE-Jäger' },
  destroyer: { len: 90, hp: 70, sp: 12, name: 'Sternzerstörer' },
  ship: { len: 11, hp: 30, sp: 120, name: 'Raumschiff' },
}

/** Flache Platte aus einem Dreieck/Vieleck in der x-z-Ebene (z = Länge); pts = [x, z]. */
function plate(THREE: THREE, pts: Array<[number, number]>, thick: number, mat: T.Material): T.Mesh {
  const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)))
  const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false })
  g.rotateX(-Math.PI / 2); g.translate(0, -thick / 2, 0)
  return new THREE.Mesh(g, mat)
}

/** Fluggerät mit Nase bei +z. Alles bunte/graue Standardmaterialien, ohne Texturen. */
export function makeAircraft(THREE: THREE, kind: AirKind): T.Group {
  if (kind === 'ship') return makeShip(THREE)
  const g = new THREE.Group()
  const mt = (c: number, o: Partial<T.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.3, ...o })
  const add = (m: T.Object3D, x = 0, y = 0, z = 0): T.Object3D => { m.position.set(x, y, z); g.add(m); return m }
  const box = (mm: T.Material, w: number, h: number, d: number, x: number, y: number, z: number) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mm), x, y, z)
  const cylZ = (mm: T.Material, r0: number, r1: number, len: number, x: number, y: number, z: number, seg = 12) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, seg), mm); m.rotation.x = Math.PI / 2; return add(m, x, y, z) }
  if (kind === 'jet') {
    const body = mt(0x6b7280), dark = mt(0x1f2937), glass = mt(0x38bdf8, { transparent: true, opacity: 0.7, roughness: 0.1 }), glow = new THREE.MeshBasicMaterial({ color: 0xfb923c })
    cylZ(body, 0.85, 0.75, 8, 0, 0, -1)
    cylZ(body, 0.75, 0.05, 4.2, 0, 0, 5.1, 12)                            // Nase
    add(plate(THREE, [[0.6, 2.5], [-0.6, 2.5], [-6, -3.2], [-6, -4], [-0.6, -3.6], [0.6, -3.6], [6, -4], [6, -3.2]], 0.2, body)) // Deltaflügel
    for (const sx of [-1, 1]) {
      box(dark, 0.15, 2.2, 1.8, sx * 1.1, 1.1, -3.4).rotation.z = sx * -0.2   // Seitenleitwerke
      box(body, 2.2, 0.15, 1.4, sx * 1.9, 0.2, -4.6)                          // Höhenruder
      cylZ(dark, 0.55, 0.5, 2, sx * 0.7, -0.1, -5.6); cylZ(glow, 0.4, 0.3, 0.4, sx * 0.7, -0.1, -6.8) // Triebwerke
      box(dark, 0.14, 0.14, 1.2, sx * 4.4, -0.05, -1.5)                       // Raketen unter den Flügeln
    }
    const cp = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8), glass); cp.scale.set(0.9, 0.7, 2); add(cp, 0, 0.7, 2.4)
    const red = mt(0xdc2626, { roughness: 0.4 }), white = mt(0xe5e7eb)
    for (const sx of [-1, 1]) {
      box(dark, 0.7, 0.6, 2.4, sx * 0.95, -0.25, 1.2)                             // Lufteinlässe
      box(red, 0.12, 1.4, 0.8, sx * 1.1, 1.6, -4.0).rotation.z = sx * -0.2          // rote Leitwerksspitzen
      box(white, 0.1, 0.1, 6, sx * 5.8, 0.12, -3.6)                                 // Randstreifen
      box(red, 1.4, 0.05, 1.2, sx * 3.2, 0.12, -2.4)                                // Kokarde
    }
    cylZ(dark, 0.05, 0.05, 2.4, 0, 0, 7.6, 6)                                       // Pitotrohr
    box(dark, 0.9, 0.3, 2.2, 0, -0.55, -0.5)                                        // Bauchpylon
  } else if (kind === 'xwing') {
    const body = mt(0xe5e7eb, { metalness: 0.2 }), red = mt(0xdc2626), dark = mt(0x374151), glass = mt(0x7dd3fc, { transparent: true, opacity: 0.7 })
    cylZ(body, 0.6, 0.45, 7, 0, 0, 0)
    cylZ(body, 0.45, 0.05, 4, 0, 0, 5.4, 10)                                // lange Nase
    box(glass, 0.8, 0.5, 1.6, 0, 0.5, 0.2); box(dark, 0.7, 0.5, 1.4, 0, 0.1, -3.4) // Cockpit, R2-Platz
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const w = box(body, 5.2, 0.12, 2.4, sx * 2.7, sy * 0.95, -1.4); w.rotation.z = sx * sy * 0.14
      box(red, 3, 0.14, 0.3, sx * 3.6, sy * 1.05, -1.0).rotation.z = sx * sy * 0.14
      cylZ(dark, 0.38, 0.34, 3.2, sx * 1.1, sy * 0.55, -2.6); cylZ(new THREE.MeshBasicMaterial({ color: 0xf97316 }), 0.3, 0.26, 0.2, sx * 1.1, sy * 0.55, -4.3)
      cylZ(dark, 0.06, 0.06, 3.4, sx * 5.2, sy * 1.2, 0.2, 6)                  // Laserkanonen an den Flügelspitzen
    }
  } else if (kind === 'tie') {
    const dark = mt(0x4b5563, { metalness: 0.5 }), panel = mt(0x1f2937, { metalness: 0.6, roughness: 0.3 }), glass = mt(0x0ea5e9, { transparent: true, opacity: 0.6 })
    add(new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 12), dark))
    const win = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), glass); win.rotation.x = Math.PI / 2; add(win, 0, 0, 1.0)
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.25, 6), panel); p.rotation.z = Math.PI / 2; p.rotation.y = 0; add(p, sx * 3.8, 0, 0)
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 0.18, 6, 1, true), dark); rim.rotation.z = Math.PI / 2; add(rim, sx * 3.8, 0, 0)
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3, 6), dark); arm.rotation.z = Math.PI / 2; add(arm, sx * 2.2, 0, 0)
    }
    box(dark, 0.14, 0.14, 0.8, 0.5, -0.9, 1.5); box(dark, 0.14, 0.14, 0.8, -0.5, -0.9, 1.5) // Kanonen
  } else {
    const hull = mt(0x9ca3af, { metalness: 0.5, roughness: 0.55 }), dark = mt(0x4b5563), glow = new THREE.MeshBasicMaterial({ color: 0x93c5fd })
    const L = AIR_SPEC.destroyer.len
    add(plate(THREE, [[0, L / 2], [-L * 0.36, -L / 2], [L * 0.36, -L / 2]], 5, hull))
    add(plate(THREE, [[0, L * 0.4], [-L * 0.26, -L * 0.42], [L * 0.26, -L * 0.42]], 3, dark), 0, 3.6, 0) // Oberdeck
    box(hull, 14, 5, 14, 0, 7.5, -L * 0.34)                                                                // Brückenaufbau
    box(dark, 22, 1.2, 5, 0, 10.6, -L * 0.34)                                                              // Kommandodeck
    for (const sx of [-1, 1]) { box(dark, 4, 3, 4, sx * 8, 11.8, -L * 0.34); for (let i = 0; i < 3; i++) cylZ(glow, 1.6, 1.4, 1, sx * (5 + i * 2.8), 0, -L / 2 - 0.4) }
    for (let i = -3; i <= 3; i++) box(dark, 1.4, 0.6, 3, i * 3.6, 3.1, L * 0.1 - Math.abs(i) * 4)           // Geschütztürme
  }
  g.userData.len = AIR_SPEC[kind].len
  return g
}

/** Schwarzes-Loch-Design (Admin): schwarze Kugel, glühende, rotierende Akkretionsscheibe und Lichtring. userData.disc dreht sich. */
export function makeBlackHole(THREE: THREE): T.Group {
  const g = new THREE.Group()
  const c = document.createElement('canvas'); c.width = 256; c.height = 256
  const x = c.getContext('2d')!
  const gr = x.createRadialGradient(128, 128, 60, 128, 128, 126); gr.addColorStop(0, 'rgba(255,240,180,1)'); gr.addColorStop(0.3, 'rgba(251,146,60,0.95)'); gr.addColorStop(0.65, 'rgba(168,85,247,0.55)'); gr.addColorStop(1, 'rgba(76,29,149,0)')
  x.fillStyle = gr; x.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28, r = 70 + Math.random() * 50; x.fillStyle = `rgba(255,255,255,${0.15 + Math.random() * 0.3})`; x.fillRect(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 2, 6) }
  const tex = new THREE.CanvasTexture(c)
  const hole = new THREE.Mesh(new THREE.SphereGeometry(1.0, 24, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }))
  const disc = new THREE.Mesh(new THREE.RingGeometry(1.15, 3.4, 48), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }))
  disc.rotation.x = -Math.PI / 2 + 0.35
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.07, 8, 40), new THREE.MeshBasicMaterial({ color: 0xfff1c2 }))
  const lens = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.05, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 })); lens.rotation.x = Math.PI / 2
  g.add(hole, disc, halo, lens)
  g.userData.disc = disc; g.userData.halo = halo
  return g
}
