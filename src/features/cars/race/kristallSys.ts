import type * as T from 'three'
import { BAHN, PODEST, VERSTECK, hoehe, ort } from './autobahn'
import { KRISTALLE, kAlle, kLaden, kSichern, legAb, nimm, type KStand } from './kristall'
/** Die fünf Kristalle: in der Welt finden, einstecken, im Versteck auf die Podeste legen. */
export interface KDeps { THREE: typeof T; scene: T.Scene; ich: () => { x: number; z: number; y: number; lvl: number; fuss: boolean; ok: boolean; v: number }; boden: (x: number, z: number) => number; say: (s: string) => void; ton: (k: 'open' | 'pick') => void; /** nächster Kristall in der Nähe */ hud: (h: { name: string; f: number; d: number } | null) => void; /** alle fünf liegen */ fertig: (neu: boolean) => void; blitz: (x: number, y: number, z: number) => void }
export function makeKristalle(d: KDeps) {
  const { THREE, scene } = d; let st: KStand = kLaden(), hudT = 0; const orte = KRISTALLE.map((k) => k.ort()), da = new Map<number, T.Group>(), podest = new Map<number, T.Group>()
  const textur = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!, q = x.createRadialGradient(64, 64, 2, 64, 64, 63); q.addColorStop(0, '#fff'); q.addColorStop(0.3, 'rgba(255,255,255,.4)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c) })()
  const bau = (i: number, strahl: boolean): T.Group => {
    const g = new THREE.Group(), f = KRISTALLE[i].f, m = new THREE.MeshPhysicalMaterial({ color: f, emissive: f, emissiveIntensity: 0.75, roughness: 0.06, transparent: true, opacity: 0.88, flatShading: true }), dreh = new THREE.Group(); dreh.name = 'dreh'
    const a = (r: number, h: number, x: number, y: number, z: number, rx: number, rz: number) => { const q = new THREE.Mesh(new THREE.OctahedronGeometry(1).scale(r, h, r), m); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); dreh.add(q); const e = new THREE.LineSegments(new THREE.EdgesGeometry(q.geometry), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65, fog: false })); q.add(e) }
    a(0.2, 0.55, 0, 0, 0, 0, 0); a(0.12, 0.34, 0.2, -0.18, 0.04, 0.1, -0.5); a(0.11, 0.3, -0.19, -0.2, -0.05, -0.1, 0.5); a(0.1, 0.27, 0.02, -0.22, 0.2, 0.55, 0); g.add(dreh)
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textur, color: f, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); s.scale.setScalar(2.4); g.add(s)
    if (strahl) { const q = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.5, 26, 14, 1, true).translate(0, 12, 0), new THREE.MeshBasicMaterial({ color: f, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); q.name = 'strahl'; g.add(q) }
    g.userData.neu = true; return g
  }
  const weg = (l: Map<number, T.Group>, i: number) => { const g = l.get(i); if (!g) return; l.delete(i); scene.remove(g); g.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as T.Material).dispose() } }) }
  return {
    stand: () => st, alle: () => kAlle(st),
    /** Podest im Versteck */ podest: (u: number, q: number): { t: string; tu: () => void } | null => {
      const i = PODEST.findIndex((p) => Math.hypot(p.u - u, p.q - q) < 1.9), n = PODEST.map((p, k) => ({ k, e: Math.hypot(p.u - u, p.q - q) })).sort((a, b) => a.e - b.e)[0].k; if (i < 0) return null; const k = KRISTALLE[n]
      if (st.v.includes(n)) return null
      if (!st.t.includes(n)) return { t: `Podest für: ${k.name} (G)`, tu: () => d.say(`${k.name}: ${k.tipp}`) }
      return { t: `${k.name} ablegen (G)`, tu: () => { st = legAb(st, n); kSichern(st); d.ton('pick'); const o = ort(VERSTECK.s + PODEST[n].u, PODEST[n].q); d.blitz(o.x, hoehe(VERSTECK.s) + 1.6, o.z); if (kAlle(st)) d.fertig(true); else d.say(`${k.name} liegt sicher. Noch ${KRISTALLE.length - st.v.length}.`) } }
    },
    tick: (dt: number, sec: number) => {
      const p = d.ich(); let b = Infinity, bi = -1
      orte.forEach((o, i) => {
        const hier = !st.t.includes(i) && !st.v.includes(i) && o.lvl === p.lvl, e = hier ? Math.hypot(o.x - p.x, o.z - p.z) : Infinity
        if (e < 320 && !da.has(i)) { const g = bau(i, true); g.position.set(o.x, (o.lvl === BAHN ? d.boden(o.x, o.z) : d.boden(o.x, o.z)) + 1.15, o.z); scene.add(g); da.set(i, g) } else if (e > 380 && da.has(i)) weg(da, i)
        if (e < b) { b = e; bi = i }
        if (e < (p.fuss ? 2.2 : 3.6) && p.ok && Math.abs(p.y - (d.boden(o.x, o.z))) < 4) { st = nimm(st, i); kSichern(st); weg(da, i); d.ton('pick'); d.blitz(o.x, p.y + 1.2, o.z); d.say(`${KRISTALLE[i].name} gefunden! Bring ihn auf sein Podest in deinem Versteck an der Autobahn. (${st.t.length + st.v.length}/5)`) }
      })
      // Im Versteck: abgelegte Kristalle auf ihren Podesten
      { const nah = p.lvl === BAHN; for (let i = 0; i < KRISTALLE.length; i++) { const soll = nah && st.v.includes(i) && (() => { const o = ort(VERSTECK.s + PODEST[i].u, PODEST[i].q); return Math.hypot(o.x - p.x, o.z - p.z) < 90 })(); if (soll && !podest.has(i)) { const o = ort(VERSTECK.s + PODEST[i].u, PODEST[i].q), g = bau(i, false); g.position.set(o.x, hoehe(VERSTECK.s) + 1.72, o.z); scene.add(g); podest.set(i, g) } else if (!soll && podest.has(i)) weg(podest, i) } }
      for (const g of [...da.values(), ...podest.values()]) { const q = g.children[0]; q.rotation.y = sec * 1.1; q.position.y = Math.sin(sec * 1.8) * 0.09 }
      if ((hudT -= dt) <= 0) { hudT = 0.4; d.hud(bi >= 0 && b < 420 ? { name: KRISTALLE[bi].name, f: KRISTALLE[bi].f, d: Math.round(b / 5) * 5 } : null) }
    },
    dev: () => ({ st, orte, setz: (s: KStand) => { st = s; kSichern(s) } }),
    dispose: () => { for (const i of [...da.keys()]) weg(da, i); for (const i of [...podest.keys()]) weg(podest, i); textur.dispose() },
  }
}
