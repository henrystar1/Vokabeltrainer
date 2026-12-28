import type * as T from 'three'
import { ARMY, CITY, GARAGES, bridgeAt, cityPush, tunnelAt } from './city'
import { inLakeArea } from './lake'

type THREE = typeof import('three')

/** Standorte der Straßenlaternen: je Straße beidseitig alle 40 m, nie mitten auf einer Kreuzung, Brücke, im Tunnel, See oder Haus. */
export function lampSpots(): Array<{ x: number; z: number; dx: number; dz: number }> {
  const out: Array<{ x: number; z: number; dx: number; dz: number }> = []
  const K = CITY.K, P = CITY.pitch, off = CITY.street / 2 + 0.8
  const ok = (x: number, z: number) => !bridgeAt(x, z) && !tunnelAt(x, z) && !inLakeArea(x, z) && !cityPush(x, z) && Math.hypot(x - ARMY.cx, z - (ARMY.cz - ARMY.half - 6)) > 13 && !GARAGES.some((g) => Math.hypot(g.door.x - x, g.door.z - z) < 10) // keine Laterne mitten vor einem Garagentor
  for (let i = -K; i <= K; i++) for (let j = -K; j < K; j++) for (const t of [20, 60, 100]) for (const side of [-1, 1]) {
    const along = j * P + t, line = i * P
    const a = { x: line + side * off, z: along, dx: -side, dz: 0 }, b = { x: along, z: line + side * off, dx: 0, dz: -side }
    if (ok(a.x, a.z)) out.push(a)
    if (ok(b.x, b.z)) out.push(b)
  }
  return out
}

/** Straßenlaternen (Masten, Leuchtköpfe, Lichtkegel auf dem Boden); leuchten nachts, Hook liefert setNight(n). */
export function buildStreetLamps(THREE: THREE, scene: T.Scene): (n: number) => void {
  const spots = lampSpots(), N = spots.length
  const H = 6.4
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.13, H, 6), new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.7, metalness: 0.4 }), N)
  const headMat = new THREE.MeshBasicMaterial({ color: 0xb8bcc4 })
  const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.18, 0.45), headMat, N)
  const arm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.08, 0.08), pole.material, N)
  // Lichtfleck: weicher runder Verlauf
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d')!
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,224,150,1)'); gr.addColorStop(0.5, 'rgba(255,200,110,0.45)'); gr.addColorStop(1, 'rgba(255,190,100,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
  const poolMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), poolMat, N)
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1)
  spots.forEach((s, i) => {
    m.compose(new THREE.Vector3(s.x, H / 2, s.z), q.identity(), one); pole.setMatrixAt(i, m)
    const hx = s.x + s.dx * 0.9, hz = s.z + s.dz * 0.9
    e.set(0, s.dx !== 0 ? 0 : Math.PI / 2, 0); q.setFromEuler(e)
    m.compose(new THREE.Vector3(s.x + s.dx * 0.45, H, s.z + s.dz * 0.45), q, one); arm.setMatrixAt(i, m)
    m.compose(new THREE.Vector3(hx, H - 0.12, hz), q, one); head.setMatrixAt(i, m)
    m.compose(new THREE.Vector3(hx, 0.12, hz), q.identity(), new THREE.Vector3(17, 1, 17)); pool.setMatrixAt(i, m)
  })
  for (const im of [pole, head, arm, pool]) { im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; scene.add(im) }
  pool.renderOrder = 2
  return (n) => { headMat.color.setRGB(0.72 + 0.28 * n, 0.74 + 0.2 * n, 0.77 - 0.15 * n); poolMat.opacity = 0.75 * Math.max(0, n - 0.08); pool.visible = n > 0.1 }
}

/** Scheinwerfer: wenige echte Lichtkegel (eigenes Fahrzeug + nächste andere), nachts nach vorn gerichtet, dazu ein dezent sichtbarer Strahl. */
export interface Headlights { /** echte Lichtkegel ein- oder ausschalten: Jede eingeschaltete Lampe kostet auf jedem Bildpunkt, auch wenn sie dunkel ist */ an: (v: boolean) => void; update: (n: number, items: Array<{ x: number; y: number; z: number; h: number }>) => void; dispose: () => void }
export function buildHeadlights(THREE: THREE, scene: T.Scene, count = 3): Headlights {
  const slots = Array.from({ length: count }, () => {
    const light = new THREE.SpotLight(0xfff1c8, 0, 85, 0.5, 0.65, 1.3)
    light.visible = false; light.userData.aus = true; const target = new THREE.Object3D(); light.target = target
    const beam = new THREE.Mesh(new THREE.ConeGeometry(5.5, 28, 14, 1, true).translate(0, -14, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }))
    beam.visible = false
    scene.add(light, target, beam)
    return { light, target, beam }
  })
  return {
    an(v) { for (const s of slots) { s.light.visible = v; s.light.userData.aus = !v } },
    update(n, items) {
      slots.forEach((s, i) => {
        const it = items[i]
        const on = !!it && n > 0.25
        s.beam.visible = on
        if (!on) { s.light.intensity = 0; return }
        const fx = Math.sin(it.h), fz = Math.cos(it.h), k = Math.min(1, (n - 0.25) / 0.5)
        s.light.position.set(it.x + fx * 2, it.y + 0.85, it.z + fz * 2)
        s.target.position.set(it.x + fx * 24, it.y - 0.2, it.z + fz * 24)
        s.light.intensity = 90 * k
        s.beam.position.set(it.x + fx * 2.2, it.y + 0.8, it.z + fz * 2.2); s.beam.rotation.set(0.05, it.h, 0)
        ;(s.beam.material as T.MeshBasicMaterial).opacity = 0.09 * k
      })
    },
    dispose() { for (const s of slots) { scene.remove(s.light, s.target, s.beam); s.light.dispose() } },
  }
}
