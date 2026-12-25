import type * as T from 'three'
import { Batch } from './gfx/meshKit'
import { freeBack } from './chaseCam'
import { armUp, holdGun } from './gunMesh'
import { sfx } from './sfx'
import type { GunKind } from './guns'
import { aimShooter } from './policeHeli'
import { poseWalker } from './walkerMesh'
import { isMan, pickCast, runTime, script, type Actor, type Shot, type Step, type Tape } from './replay'

type THREE = typeof T
export interface ReplayDeps { car: (kind: string, color: string, siren: boolean) => T.Group; me: () => T.Group; cop: () => T.Group; swat: () => T.Group; soldier: () => T.Group; /** Mitspieler zu Fuß */ player: (a: Actor) => T.Group; /** endet in der Zelle */ jail: boolean; floor: (x: number, z: number) => number; myCar: { kind: string; color: string } }
export interface ReplayUi { title: string; stamp: string; slow: boolean }
export interface Replay { /** Figuren, die hier als Puppen spielen: die echten so lange ausblenden */ ids: ReadonlySet<string>; tick: (dt: number, cam: T.PerspectiveCamera) => ReplayUi | null; focus: { x: number; y: number; z: number; h: number }; stop: () => void }
/** Spielt die Aufzeichnung mit eigenen Figuren ab (die echten sitzen schon in der Zelle) und führt die Kamera. */
export function startReplay(THREE: THREE, scene: T.Scene, tape: Tape, dep: ReplayDeps): Replay {
  const shot = tape.sniper(), killer = shot ? tape.shooter(shot) : null, by = killer?.id ?? (tape.kill?.by || undefined), dist = shot ? Math.hypot(shot.tx - shot.x, shot.ty - shot.y, shot.tz - shot.z) : 0
  const steps = script({ how: shot ? 'schuss' : tape.kill?.how === 'auto' ? 'auto' : 'sonst', jail: dep.jail, dist, seen: !!killer, name: shot?.sniper ? 'Scharfschütze' : tape.kill?.name }), root: T.Object3D[] = [], p0 = tape.at(tape.t1).me
  // gleich an den Ort des Geschehens: was im Ursprung steht, hält die Sichtprüfung für feste Stadt und blendet es später aus
  const add = <O extends T.Object3D>(o: O): O => { o.position.set(p0.x, p0.y + 0.01, p0.z); scene.add(o); root.push(o); return o }
  const end = tape.at(tape.t1), hitT = shot ? shot.t : tape.t1, atHit = tape.at(hitT), focus = { x: atHit.me.x, y: atHit.me.y, z: atHit.me.z, h: atHit.me.h }
  const me = add(dep.me()), myCar = tape.snaps.some((s) => !s.me.foot) ? add(dep.car(dep.myCar.kind, dep.myCar.color, false)) : null, puppets = new Map<string, T.Group>()
  // Nur die nächsten Figuren, und jede in einem eigenen Bild gebaut: alles auf einmal ruckelte beim Start
  const cast = pickCast(atHit.acts.length ? atHit.acts : end.acts, focus, by), guards: T.Group[] = [], build: Array<() => void> = []
  const make = (a: Actor) => { const o = add(a.k === 'cop' ? dep.cop() : a.k === 'swat' ? dep.swat() : a.k === 'soldat' ? dep.soldier() : a.k === 'spieler' ? dep.player(a) : dep.car(a.kind, a.color, false)); o.visible = false; puppets.set(a.id, o) }
  for (const a of cast) if (a.id === by) make(a); else build.push(() => make(a))
  // Zwei Beamte für die Festnahme
  if (dep.jail) for (let n = 0; n < 2; n++) build.push(() => { const g = add(dep.cop()); g.visible = false; guards.push(g) })
  // Kugel: Messinghülse mit Spur
  const bullet = new THREE.Group(), b = new Batch(THREE), brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.95, roughness: 0.22, emissive: 0x5a3c08, emissiveIntensity: 0.6 })
  b.geo(new THREE.CylinderGeometry(0.03, 0.03, 0.11, 20), brass, 0, 0, 0, 0, Math.PI / 2); b.geo(new THREE.SphereGeometry(0.03, 20, 12), brass, 0, 0, 0.055, 0, 0, 0, [1, 1, 2.6]); b.build(bullet)
  const trailM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }), rings: T.Mesh[] = []; for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.05 + i * 0.04, 0.007, 5, 18), trailM); r.position.z = -0.12 - i * 0.42; bullet.add(r); rings.push(r) }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.026, 3.4, 10).rotateX(-Math.PI / 2).translate(0, 0, -1.8), trailM); bullet.add(tail); bullet.visible = false; add(bullet)
  // Mündungsfeuer als leuchtende Kugel: eine neue Lampe würde alle Materialien neu übersetzen (langer Hänger)
  const flashM = new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), flash = add(new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), flashM)); flash.visible = false
  // Überfahren: das Auto war beim Tod oft schon ein Stück weiter. So weit zurückschieben, dass die Schnauze die Figur gerade berührt
  const hitCar = !shot && tape.kill?.how === 'auto' ? end.acts.find((e) => e.id === by) : undefined, runDir = hitCar ? hitCar.h + (hitCar.v < 0 ? Math.PI : 0) : 0
  const past = hitCar ? Math.max(0, Math.min(12, (hitCar.x - end.me.x) * Math.sin(runDir) + (hitCar.z - end.me.z) * Math.cos(runDir) + 2.3)) : 0, px = Math.sin(runDir) * past, pz = Math.cos(runDir) * past
  let i = 0, u = 0, side = 0, first = true, gun = ''
  const v = new THREE.Vector3(), a = new THREE.Vector3(), c = new THREE.Vector3()
  const world = (t: number) => {
    const s = tape.at(t), m = s.me, seen = new Set<string>()
    me.visible = m.foot; if (m.foot) { if (gun !== m.gun && m.gun) holdGun(THREE, me, m.gun as GunKind); gun = m.gun; me.position.set(m.x, m.y, m.z); me.rotation.y = m.h; poseWalker(me, m.ph, m.v, 0, false); armUp(me) }
    if (myCar) { myCar.visible = !m.foot; myCar.position.set(m.x, m.y, m.z); myCar.rotation.y = m.h }
    for (const q of s.acts) { const p = puppets.get(q.id); if (!p) continue; seen.add(q.id); p.visible = true; if (hitCar && q.id === by) p.position.set(q.x - px, q.y, q.z - pz); else p.position.set(q.x, q.y, q.z); p.rotation.y = q.h; if (isMan(q)) { poseWalker(p, t * 6, q.v, 0, false); armUp(p) } else { if (shot?.sniper && q.id === by) aimShooter(p, Math.atan2(shot.tx - q.x, shot.tz - q.z) - q.h, -Math.atan2(q.y + 1.95 - shot.ty, Math.hypot(shot.tx - q.x, shot.tz - q.z))); const r = p.userData.rotor as T.Object3D | undefined; if (r) r.rotation.y = t * 30 } }
    for (const [id, p] of puppets) if (!seen.has(id)) p.visible = false
    return s
  }
  /** freie Seite für die Kamera suchen: dort, wo kein Haus im Weg steht */
  const orbit = (x: number, y: number, z: number, d: number, up: number, prefer: number): number => { let best = prefer, bk = -1; for (let k = 0; k < 10; k++) { const an = prefer + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.62, f = freeBack({ x, y: y + 1.2, z }, { x: x + Math.sin(an) * d, y: y + up, z: z + Math.cos(an) * d }) - k * 0.02; if (f > bk) { bk = f; best = an } } return best }
  const place = (cam: T.PerspectiveCamera, x: number, y: number, z: number, an: number, d: number, up: number, look: number) => { const p0 = { x, y: y + 1.2, z }, w = { x: x + Math.sin(an) * d, y: y + up, z: z + Math.cos(an) * d }, k = freeBack(p0, w); cam.position.set(p0.x + (w.x - p0.x) * k, Math.max(dep.floor(w.x, w.z) + 0.4, p0.y + (w.y - p0.y) * k), p0.z + (w.z - p0.z) * k); cam.up.set(0, 1, 0); cam.lookAt(x, y + look, z) }
  const enter = (s: Step, sh: Shot | null) => {
    if (s.part === 'lauf') side = orbit(end.me.x, end.me.y, end.me.z, 7, 2.6, hitCar ? runDir + 0.8 : end.me.h + 2.3)
    if (s.part === 'kugel' && sh) { sfx('sniper'); flash.position.set(sh.x, sh.y, sh.z); flash.visible = true; flashM.opacity = 0.9 }
    if (s.part === 'treffer') { sfx('punch'); side = orbit(focus.x, focus.y, focus.z, 4.4, 1.8, sh ? Math.atan2(sh.x - focus.x, sh.z - focus.z) + 0.9 : 0); world(hitT) }
    if (s.part === 'fest') { sfx('siren'); const m = end.me; focus.x = m.x; focus.y = Math.max(m.y, dep.floor(m.x, m.z) * (m.y > 0.5 ? 1 : 0)); focus.z = m.z; world(tape.t1); side = orbit(m.x, focus.y, m.z, 5, 1.9, m.h + 0.5); if (myCar && !end.me.foot) { myCar.visible = true; me.position.set(m.x + Math.cos(m.h) * 2.3, focus.y, m.z - Math.sin(m.h) * 2.3); focus.x = me.position.x; focus.z = me.position.z } else me.position.set(m.x, focus.y, m.z); me.visible = true; me.rotation.y = m.h; const gm = me.userData.gunMesh as T.Object3D | undefined; if (gm) gm.visible = false; me.userData.gunned = false; for (const [id, p] of puppets) if (id.endsWith('w') && Math.hypot(p.position.x - focus.x, p.position.z - focus.z) < 3) p.visible = false }
  }
  return {
    focus, ids: new Set(cast.map((a) => a.id)),
    tick(dt, cam) {
      if (dt > 0) build.shift()?.()
      if (first) { first = false; enter(steps[0], shot) }
      u += dt; while (i < steps.length && u >= steps[i].d) { u -= steps[i].d; i++; if (i < steps.length) enter(steps[i], shot) }
      if (i >= steps.length) return null
      const s = steps[i], k = u / s.d; flashM.opacity *= Math.exp(-dt * 12); if (flashM.opacity < 0.02) flash.visible = false; let fov = 50
      if (s.part === 'lauf') { const q = world(runTime(u, s.d, tape.t1)).me; focus.x = q.x; focus.y = q.y; focus.z = q.z; place(cam, q.x, q.y, q.z, side + k * (hitCar ? 0.35 : 0.7), q.foot ? 6.4 : 9, q.foot ? 2.4 : 3.4, 1); fov = 52 - k * 10 }
      else if (s.part === 'schuetze' && shot) {
        // neben dem Schützen: Lauf im Vordergrund, dahinter das Ziel
        const q = world(hitT - (s.d - u) * 0.6), h = q.acts.find((e) => e.id === by) ?? killer, man = !!h && isMan(h)
        if (h) { const p = puppets.get(h.id); if (p && !p.visible) { p.visible = true; p.position.set(h.x, h.y, h.z); p.rotation.y = h.h; if (man) armUp(p) } }
        if (h && !shot.sniper) {
          // Schütze zu Fuß oder Fahrzeug: erst von schräg vorn, dann über die Schulter zum Ziel
          const oy = man ? 1.4 : 1.7, D = man ? 2.7 : 7.5; a.set(shot.tx - h.x, 0, shot.tz - h.z).normalize(); v.set(-a.z, 0, a.x); cam.up.set(0, 1, 0)
          if (man) { const p = puppets.get(h.id); if (p) p.rotation.y = Math.atan2(a.x, a.z) }
          const c0 = k < 0.55 ? { x: h.x + a.x * D + v.x * D * (0.55 - k * 0.5), y: h.y + oy + 0.15 + (man ? 0 : 1.2), z: h.z + a.z * D + v.z * D * (0.55 - k * 0.5) } : { x: h.x - a.x * D * 0.62 + v.x * (man ? 0.55 : 1.6), y: h.y + oy + (man ? 0.35 : 2), z: h.z - a.z * D * 0.62 + v.z * (man ? 0.55 : 1.6) }, p0 = { x: h.x, y: h.y + oy, z: h.z }, f = freeBack(p0, c0)
          cam.position.set(p0.x + (c0.x - p0.x) * f, p0.y + (c0.y - p0.y) * f, p0.z + (c0.z - p0.z) * f); if (k < 0.55) cam.lookAt(h.x, h.y + oy - 0.2, h.z); else cam.lookAt(shot.tx, shot.ty, shot.tz); cam.fov = k < 0.55 ? 44 - k * 10 : 46 - (k - 0.55) * 36; cam.updateProjectionMatrix(); return { title: s.title, stamp: '', slow: false }
        }
        const gx = h ? h.x : shot.x, gy = h ? h.y + 1.95 : shot.y, gz = h ? h.z : shot.z
        a.set(shot.tx - gx, shot.ty - gy, shot.tz - gz).normalize(); v.set(-a.z, 0, a.x).normalize(); const p = h && puppets.get(h.id); if (p && h) aimShooter(p, Math.atan2(shot.tx - h.x, shot.tz - h.z) - h.h, Math.asin(a.y)); const cx = gx + a.x * 0.7, cz = gz + a.z * 0.7; cam.up.set(0, 1, 0)
        // erst von außen auf Schütze und Tür, dann über seine Schulter zum Ziel
        if (k < 0.55) { cam.position.set(cx + a.x * 4.4 + v.x * (2.6 - k * 1.6), gy + 0.1, cz + a.z * 4.4 + v.z * (2.6 - k * 1.6)); cam.lookAt(gx, gy - 0.35, gz); fov = 40 - k * 12 }
        else { cam.position.set(cx + v.x * 0.42 - a.x * 0.35, gy + 0.3, cz + v.z * 0.42 - a.z * 0.35); cam.lookAt(shot.tx, shot.ty, shot.tz); fov = 40 - (k - 0.55) * 30 }
      } else if (s.part === 'kugel' && shot) {
        world(hitT); a.set(shot.x, shot.y, shot.z); c.set(shot.tx, shot.ty, shot.tz); const e = k < 0.2 ? k * 0.6 : 0.12 + ((k - 0.2) / 0.8) ** 1.5 * 0.88
        bullet.visible = true; bullet.position.lerpVectors(a, c, Math.min(0.995, e)); bullet.lookAt(c); rings.forEach((r, n) => { r.rotation.z = u * 9 + n; r.scale.setScalar(1 + Math.sin(u * 14 - n) * 0.12) })
        v.copy(c).sub(a).normalize(); const sx = -v.z, sz = v.x, dl = a.distanceTo(c) * (1 - e), bk = Math.min(1.7, 0.9 + dl * 0.05)
        cam.position.set(bullet.position.x - v.x * bk + sx * 0.42, bullet.position.y - v.y * bk + 0.26, bullet.position.z - v.z * bk + sz * 0.42); cam.up.set(0, 1, 0); cam.lookAt(bullet.position.x + v.x * 5, bullet.position.y + v.y * 5, bullet.position.z + v.z * 5); fov = 54
      } else if (s.part === 'treffer') {
        bullet.visible = false; const m = atHit.me, sl = 1 - (1 - k) ** 2; Object.assign(focus, { x: m.x, y: m.y, z: m.z })
        if (m.foot) { me.position.set(m.x - Math.sin(m.h) * sl * 0.7, m.y, m.z - Math.cos(m.h) * sl * 0.7); poseWalker(me, m.ph, 0, Math.min(1, k * 1.4) * 0.33, false) } else if (myCar) { myCar.position.set(m.x, m.y, m.z); myCar.rotation.z = Math.sin(k * 22) * 0.03 * (1 - k) }
        place(cam, m.x, m.y, m.z, side + k * 0.5, m.foot ? 4.4 : 6.6, 1.7, m.foot ? 0.9 - k * 0.4 : 0.9); fov = 48 - k * 6
      } else if (s.part === 'flug') {
        // überfahren: Figur fliegt in Fahrtrichtung weg, das Auto rollt langsam weiter
        world(tape.t1); const m = end.me, q = end.acts.find((e) => e.id === by), p = q && puppets.get(q.id), h = q ? q.h : m.h, sp = Math.min(26, Math.abs(q?.v ?? 9)), sl = 1 - (1 - k) ** 2, far = Math.min(6.5, 1.5 + sp * 0.24) * sl, dir = q && q.v < 0 ? -1 : 1
        if (p && q) p.position.set(q.x - px + Math.sin(h) * sp * dir * 0.12 * sl, q.y, q.z - pz + Math.cos(h) * sp * dir * 0.12 * sl)
        const fx = m.x + Math.sin(h) * dir * far, fz = m.z + Math.cos(h) * dir * far; me.position.set(fx, m.y + Math.sin(Math.min(1, k * 1.5) * Math.PI) * Math.min(1.6, sp * 0.09), fz); poseWalker(me, m.ph, 0, Math.min(1, k * 2.2) * 0.34, false); Object.assign(focus, { x: fx, y: m.y, z: fz }); place(cam, fx, m.y, fz, side + (hitCar ? 0.35 : 0.7) + k * 0.5, 6.4, 2.2, 0.7); fov = 48 - k * 6
      } else if (s.part === 'fest') {
        // kniend, Hände auf dem Rücken; ein Beamter legt Handschellen an, der zweite sichert
        if (myCar) myCar.rotation.z = 0
        const w = me.userData as Record<string, T.Group>, inner = me.children[0] as T.Group, down = Math.min(1, u * 2.6); poseWalker(me, 0, 0, 0, false); inner.position.y = -0.42 * down; inner.rotation.x = 0.16 * down
        if (w.kneeL) { for (const l of ['L', 'R']) { w[`leg${l}`].rotation.x = -0.12 * down; w[`knee${l}`].rotation.x = 1.6 * down; w[`arm${l}`].rotation.set(0.75 * down, 0, (l === 'L' ? -1 : 1) * 0.28 * down); w[`elbow${l}`].rotation.x = -0.5 * down } }
        const h = me.rotation.y, sn = Math.sin(h), cs = Math.cos(h), near2 = Math.max(0, 1 - u * 1.5)
        guards.forEach((g, n) => { const bk = n ? 2.3 : 0.62 + near2 * 1.6, lr = n ? 1.5 : 0.1; g.visible = true; g.position.set(focus.x - sn * bk + cs * lr, focus.y, focus.z - cs * bk - sn * lr); g.rotation.y = Math.atan2(focus.x - g.position.x, focus.z - g.position.z); poseWalker(g, u * 6, n ? 0 : near2 * 3, 0, false); const q = g.userData as Record<string, T.Group>; if (n) { q.aim = 1 as unknown as T.Group; armUp(g) } else if (near2 <= 0 && q.elbowL) { (g.children[0] as T.Group).rotation.x = 0.3; for (const l of ['L', 'R']) { q[`arm${l}`].rotation.x = -0.75 + Math.sin(u * 7) * 0.05; q[`elbow${l}`].rotation.x = -0.35 } } })
        place(cam, focus.x, focus.y, focus.z, side + k * 0.55, 4.8 - k * 0.7, 1.9, 0.75); fov = 46
      }
      cam.fov = fov; cam.updateProjectionMatrix()
      return { title: s.title, stamp: s.part === 'fest' && u > 0.7 ? 'GEFASST' : !dep.jail && (s.part === 'treffer' || s.part === 'flug' || (s.part === 'lauf' && steps.length === 1 && u > s.d - 0.5)) && u > 0.8 ? 'ERWISCHT' : '', slow: s.part === 'flug' || s.part === 'kugel' || (s.part === 'lauf' && u > s.d - 1.5) }
    },
    stop() { for (const o of root) scene.remove(o); trailM.dispose(); brass.dispose(); flashM.dispose() },
  }
}
