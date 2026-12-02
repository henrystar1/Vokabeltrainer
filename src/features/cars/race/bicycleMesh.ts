import type * as T from 'three'
type THREE = typeof T

interface Geo { R: number; tyre: number; wb: number; torso: number; drop: boolean; fat: boolean; susp: boolean; fork: boolean; bar: number }
const GEO: Record<string, Geo> = {
  hardtail: { R: 0.36, tyre: 0.045, wb: 1.2, torso: 0.55, drop: false, fat: true, susp: false, fork: true, bar: 0.84 },
  rennrad: { R: 0.34, tyre: 0.022, wb: 1.1, torso: 1.0, drop: true, fat: false, susp: false, fork: false, bar: 0.82 },
  gravel: { R: 0.35, tyre: 0.03, wb: 1.15, torso: 0.8, drop: true, fat: false, susp: false, fork: false, bar: 0.84 },
  fully: { R: 0.36, tyre: 0.05, wb: 1.22, torso: 0.6, drop: false, fat: true, susp: true, fork: true, bar: 0.86 },
}

/** Fahrrad-Modell (Rahmen aus Rohren, Fahrer in Trikot und Helm); gleiche Schnittstelle wie die Motorrad-Modelle (wheels, lean, paint …). Ohne Namensschild. */
export function buildBicycle(THREE: THREE, kind: string, color: string): T.Group {
  const c = GEO[kind] ?? GEO.hardtail
  const g = new THREE.Group(), lean = new THREE.Group()
  g.add(lean)
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.5 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x0f1115, roughness: 0.7, metalness: 0.3 })
  const metal = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.85 })
  const tyreM = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.95 })
  const skin = new THREE.MeshStandardMaterial({ color: 0xf1c7a0, roughness: 0.8 })
  const jersey = new THREE.MeshStandardMaterial({ color: kind === 'rennrad' ? 0xfacc15 : kind === 'fully' ? 0xf97316 : 0x334155, roughness: 0.7 })
  const shorts = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 })
  const helm = new THREE.MeshStandardMaterial({ color: kind === 'rennrad' ? 0xf8fafc : 0x22d3ee, roughness: 0.3 })
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const up = v(0, 1, 0)
  const riderG = new THREE.Group()
  let into: T.Object3D = lean
  const tube = (a: T.Vector3, b: T.Vector3, r: number, m: T.Material) => {
    const d = b.clone().sub(a), len = d.length()
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), m)
    mesh.position.copy(a).addScaledVector(d, 0.5)
    mesh.quaternion.setFromUnitVectors(up, d.normalize())
    into.add(mesh); return mesh
  }
  const wheels: T.Group[] = []
  for (const sz of [1, -1]) {
    const w = new THREE.Group()
    const tr = new THREE.Mesh(new THREE.TorusGeometry(c.R - c.tyre, c.tyre, 8, 28), tyreM); tr.rotation.y = Math.PI / 2
    const rim = new THREE.Mesh(new THREE.TorusGeometry(c.R - c.tyre * 2, 0.012, 6, 24), metal); rim.rotation.y = Math.PI / 2
    w.add(tr, rim)
    for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, (c.R - c.tyre * 2) * 2, 4), metal); sp.rotation.x = (i * Math.PI) / 4; w.add(sp) }
    w.position.set(0, c.R, sz * c.wb / 2); w.name = sz > 0 ? 'front' : 'rear'
    lean.add(w); wheels.push(w)
  }
  const rear = v(0, c.R, -c.wb / 2), front = v(0, c.R, c.wb / 2)
  const bb = v(0, 0.3, -c.wb * 0.06)
  const st = v(0, bb.y + 0.5, bb.z - 0.1)           // oben Sattelrohr
  const hb = v(0, c.R + 0.1, front.z - 0.1)           // Steuerrohr unten
  const ht = v(0, c.R + 0.46, front.z - 0.17)         // Steuerrohr oben
  const th = 0.025
  tube(st, ht, th, paint); tube(bb, hb, th * 1.3, paint); tube(bb, st, th, paint)
  tube(bb, rear, th * 0.8, paint); tube(st, rear, th * 0.7, paint)
  if (c.susp) { // Dämpfer + Umlenkung am Hinterbau
    const mid = v(0, bb.y + 0.18, bb.z - 0.28)
    tube(mid, v(0, st.y - 0.06, st.z - 0.02), 0.022, dark); tube(bb, mid, 0.012, metal)
  }
  // Gabel (gefedert beim MTB: dicke obere Holme) und Lenker
  for (const sx of [-0.04, 0.04]) {
    tube(v(sx, hb.y + 0.03, hb.z + 0.01), v(sx, front.y, front.z), c.fork ? 0.014 : 0.01, c.fork ? metal : paint)
    if (c.fork) tube(v(sx, hb.y + 0.03, hb.z + 0.01), v(sx, hb.y - 0.12, hb.z + 0.04), 0.022, dark)
  }
  const stemTop = v(0, ht.y + 0.07, ht.z + 0.02)
  tube(ht, stemTop, 0.012, dark)
  const barP = v(0, stemTop.y, stemTop.z + 0.07)
  tube(stemTop, barP, 0.012, dark)
  const hw = c.drop ? 0.2 : 0.3
  tube(v(-hw, barP.y, barP.z), v(hw, barP.y, barP.z), 0.011, dark)
  if (c.drop) for (const sx of [-hw, hw]) { tube(v(sx, barP.y, barP.z), v(sx, barP.y - 0.1, barP.z + 0.08), 0.011, dark); tube(v(sx, barP.y - 0.1, barP.z + 0.08), v(sx, barP.y - 0.1, barP.z - 0.02), 0.011, dark) }
  // Sattel, Kurbel, Pedale
  const sad = v(0, st.y + 0.1, st.z - 0.03)
  tube(st, sad, 0.011, metal)
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.035, 0.24), dark); saddle.position.copy(sad).add(v(0, 0.02, -0.03)); lean.add(saddle)
  const crank = new THREE.Group(); crank.position.copy(bb); lean.add(crank)
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 14), metal); ring.rotation.z = Math.PI / 2; ring.position.x = 0.06; crank.add(ring)
  for (const s of [1, -1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.17, 0.014), dark); arm.position.set(s * 0.09, -0.085 * s, 0); crank.add(arm)
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.015, 0.1), dark); ped.position.set(s * 0.13, -0.17 * s, 0); crank.add(ped)
  }
  tube(bb, v(0, rear.y, rear.z + 0.02), 0.004, dark) // Kette (angedeutet)
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff6c8 })); lamp.position.set(0, barP.y - 0.04, barP.z + 0.06); lean.add(lamp)
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.02), new THREE.MeshBasicMaterial({ color: 0xff2a2a })); tailL.position.set(0, sad.y - 0.05, sad.z - 0.17); lean.add(tailL)
  // Fahrer (eigene Gruppe: steht das Rad nur herum, wird sie ausgeblendet)
  lean.add(riderG); into = riderG
  const hip = sad.clone().add(v(0, 0.1, -0.02))
  const sh = hip.clone().add(v(0, Math.cos(c.torso) * 0.5, Math.sin(c.torso) * 0.5))
  const torso = tube(hip, sh, 0.085, jersey); torso.scale.x = 1.3
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), skin); head.position.copy(sh).add(v(0, 0.12, 0.08)); riderG.add(head)
  const hat = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), helm); hat.position.copy(head.position).add(v(0, 0.02, -0.01)); riderG.add(hat)
  for (const sx of [-1, 1]) {
    const shoulder = sh.clone().add(v(sx * 0.15, 0, 0))
    const hand = v(sx * (hw - 0.02), barP.y + 0.02, barP.z)
    const elbow = shoulder.clone().lerp(hand, 0.5).add(v(sx * 0.05, -0.05, 0))
    tube(shoulder, elbow, 0.028, skin); tube(elbow, hand, 0.026, skin)
    const hip2 = hip.clone().add(v(sx * 0.09, 0, 0))
    const foot = v(sx * 0.13, bb.y + (sx > 0 ? -0.17 : 0.17), bb.z + 0.02)
    const knee = hip2.clone().lerp(foot, 0.5).add(v(sx * 0.02, 0.03, 0.14))
    tube(hip2, knee, 0.05, shorts); tube(knee, foot, 0.035, skin)
  }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.6, c.wb + 0.6), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }))
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.03; g.add(shadow)
  g.userData.rider = riderG
  g.userData.wheels = wheels
  g.userData.wheelR = c.R
  g.userData.lean = lean
  g.userData.crank = crank
  g.userData.paint = paint
  g.userData.paint0 = new THREE.Color(color)
  g.userData.body = torso
  g.userData.len = c.wb + 0.6
  g.userData.wid = 0.6
  return g
}
