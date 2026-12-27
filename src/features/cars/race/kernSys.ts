import type * as T from 'three'
import { baueKeller } from './kellerMesh'
import { GEHEIM, HAUS, VILLA } from './villa'
import { KELLER as K, KERN, K_LASER, LUKE, inKeller, kStand, kellerClamp, kellerSicht, laserAn } from './keller'
import type { EinsatzUi } from './einsatzSys'
type THREE = typeof T
/** Der Kern der Stadt: wer ihn aus dem Bunker klaut und entkommt, hat Superkräfte, bis ihn der Nächste klaut. Der Admin bewacht ihn nur. */
export interface KernDeps {
  THREE: THREE; scene: T.Scene; mich: string; admin: () => boolean; darf: () => boolean
  ich: () => { x: number; y: number; z: number; h: number; fuss: boolean; ok: boolean; ko: boolean }
  setFuss: (p: { x?: number; y?: number; z?: number; h?: number; lvl?: number }) => void
  figur: (i: number) => T.Group; pose: (m: T.Group, ph: number, sp: number) => void
  say: (s: string) => void; ton: (k: 'pick' | 'open' | 'alarm' | 'jam' | 'heavy' | 'punch', dd: number) => void; hurt: (n: number) => void; blende: () => void
  schuss: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => void; alarm: (s: string) => void; alarmLaeuft: () => boolean
  senden: (p: { a: 'hat' | 'weg'; t: number; n?: string }) => void; name: string; wo: (id: string) => { x: number; y: number; z: number } | null; boden: (x: number, z: number) => number
}
const KEY = 'vt-kern'
const lies = (): number => { try { return Number(localStorage.getItem(KEY)) || 0 } catch { return 0 } }
const merke = (t: number) => { try { if (t) localStorage.setItem(KEY, String(t)); else localStorage.removeItem(KEY) } catch { /* egal */ } }
export const KRAFT = { tempo: 1.9, sprung: 1.9, schaden: 0.35, heilung: 9 }
/** Wer hat den Kern? Die jüngere Beute gewinnt. */
export const neuer = (a: { t: number } | null, b: { t: number }): boolean => !a || b.t > a.t
const kl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export function makeKern(d: KernDeps) {
  const { THREE, scene } = d, bau = baueKeller(THREE, scene), LX = K.x, LZ = (HAUS.z1 + GEHEIM.z1) / 2
  let halter: { u: string; t: number; n: string } | null = null, beute = false, weg = 0, ruf = 0, regalZ = 0, tresorZ = 0, fluchtT = -1, lift: { t: number; ab: boolean; um: boolean } | null = null, tuerO = 0, tuerU = 0, klau = 0, laserCd = 0, warn = false, nachT = 0
  { const t = lies(); if (t) halter = { u: d.mich, t, n: d.name } }
  const hab = () => halter?.u === d.mich, aktiv = () => hab() && !d.admin()
  const aura = new THREE.Group(); { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(190,245,255,.85)'); g.addColorStop(0.35, 'rgba(60,200,255,.35)'); g.addColorStop(1, 'rgba(0,120,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 })); s.scale.set(2.6, 3.2, 1); s.position.y = 1.1; aura.add(s) }
  const funken = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.055), new THREE.MeshBasicMaterial({ color: 0x8ff0ff })); aura.add(m); return m }); aura.visible = false; scene.add(aura)
  const welle = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 10, 60).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7fe9ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); welle.visible = false; welle.frustumCulled = false; scene.add(welle); let welleT = 9
  const wachen = [0, 1].map((i) => { const m = d.figur(i); m.visible = false; scene.add(m); return { m, x: LX, z: 147, hp: 100, an: false, tot: 0, ph: 0, sp: 0, h: 0, cd: 0 } })
  const zurueck = (s: string) => { beute = false; weg = 0; fluchtT = -1; tresorZ = 0; for (const w of wachen) { w.an = false; w.m.visible = false } d.say(s) }
  const nah = (x: number, z: number, r: number) => { const p = d.ich(); return Math.hypot(p.x - x, p.z - z) < r }
  const fahre = (ab: boolean) => { lift = { t: 0, ab, um: false }; d.ton('open', 0) }
  const aktion = (): { t: string; tu: () => void } | null => {
    const p = d.ich(); if (!p.fuss || !p.ok || lift) return null
    if (!inKeller(p.x, p.y)) {
      if (p.y < 2 && p.x > GEHEIM.x0 && p.x < GEHEIM.x1 && p.z > HAUS.z1 - 0.1 && p.z < GEHEIM.z1) return { t: 'Mit dem Lift nach unten (G)', tu: () => fahre(true) }
      if (p.y < 2 && Math.abs(p.x - LX) < 2 && p.z > 140.8 && p.z < 144.2) return { t: regalZ ? 'Weinregal zuschieben (G)' : d.darf() ? 'Geheimtür öffnen (G)' : 'Seltsames Weinregal … untersuchen (G)', tu: () => { regalZ = regalZ ? 0 : 1; d.ton('heavy', 10); if (regalZ) d.say('Das Weinregal fährt zur Seite. Dahinter ist ein Lift!') } }
      if (nah(LUKE.x, LUKE.z, 2.4) && Math.abs(p.y - d.boden(LUKE.x, LUKE.z)) < 2 && d.darf()) return { t: 'In den Fluchttunnel klettern (G)', tu: () => { d.blende(); kStand.flucht = 1; d.setFuss({ x: K.x, z: K.f1 - 1.4, y: K.y, h: Math.PI, lvl: -3 }) } }
      return null
    }
    if (p.z < 148) return { t: 'Mit dem Lift nach oben (G)', tu: () => fahre(false) }
    if (p.z < K.t && p.z > K.t - 2.6 && tresorZ < 1) return { t: 'Tresortür öffnen (G)', tu: () => { tresorZ = 1; d.ton('heavy', 0); d.say('Die Riegel fahren zurück …') } }
    if (nah(KERN.x, KERN.z, 2.9)) {
      if (d.admin()) return { t: halter ? `Der Kern gehört gerade: ${halter.n}` : 'Den Kern der Stadt ansehen (G)', tu: () => d.say(halter ? `${halter.n} hat die Superkräfte. Sie enden, sobald jemand anderes den Kern klaut.` : 'Der Kern der Stadt ist sicher. Als Admin bewachst du ihn, seine Kräfte bekommst du nicht.') }
      if (beute) return null; if (weg > 0) return { t: `Der Kern wächst nach (${Math.ceil(weg)} s)`, tu: () => undefined }
      if (hab()) return { t: 'Du hast die Kraft des Kerns schon', tu: () => undefined }
      return klau > 0 ? { t: `Kern lösen … ${Math.round(klau * 100)} %`, tu: () => undefined } : { t: 'Den Kern der Stadt klauen (G)', tu: () => { klau = 0.01; d.ton('open', 0) } }
    }
    if (p.z > K.f1 - 3) return { t: 'Durch die Luke nach draußen (G)', tu: () => { d.blende(); d.setFuss({ x: LUKE.x, z: LUKE.z + 2, y: d.boden(LUKE.x, LUKE.z + 2) + 0.1, h: 0, lvl: 0 }); d.say(beute ? 'Raus hier! Lauf weg von der Villa, die Scharfschützen sehen dich noch!' : 'Du stehst im Wald hinter der Villa.') } }
    if (p.z > K.k1 - 2.6 && p.z < K.k1 && Math.abs(p.x - K.x) < 2 && kStand.flucht < 0.5) return d.darf() ? { t: 'Fluchttür öffnen (G)', tu: () => { fluchtT = 0; d.ton('open', 0) } } : { t: beute ? `Fluchttür entriegelt in ${Math.ceil(Math.max(0, fluchtT))} s` : 'Notausgang, verriegelt', tu: () => d.ton('jam', 0) }
    return null
  }
  const tick = (dt: number, sec: number) => {
    const p = d.ich(), fern = Math.hypot(p.x - VILLA.cx, p.z - VILLA.cz), unten = inKeller(p.x, p.y), frei = d.darf() && !beute
    ruf -= dt; if (hab() && halter && ruf <= 0) { ruf = 9; if (d.admin()) { halter = null; merke(0) } else d.senden({ a: 'hat', t: halter.t, n: d.name }) }
    weg = Math.max(0, weg - dt)
    // Leuchten um den, der die Kraft hat
    const wo = halter ? (hab() ? (aktiv() && p.fuss ? p : null) : d.wo(halter.u)) : beute ? p : null; aura.visible = !!wo; if (wo) { aura.position.set(wo.x, wo.y, wo.z); funken.forEach((m, i) => { const a = sec * 2.2 + i * 0.628; m.position.set(Math.cos(a) * 0.75, 0.3 + ((sec * 0.7 + i * 0.23) % 1) * 1.9, Math.sin(a) * 0.75); m.rotation.y = a }) }
    welleT += dt; welle.visible = welleT < 0.45; if (welle.visible) { welle.scale.setScalar(1 + welleT * 22); (welle.material as T.MeshBasicMaterial).opacity = 0.9 * (1 - welleT / 0.45) }
    if (beute && p.ko) zurueck('Der Kern ist zurück im Bunker. Knapp daneben!')
    if (beute && !unten && fern > 235 && !p.ko) { beute = false; weg = 60; const t = Date.now(); halter = { u: d.mich, t, n: d.name }; merke(t); ruf = 9; d.senden({ a: 'hat', t, n: d.name }); d.ton('heavy', 0); d.say('Entkommen! Der Kern verschmilzt mit dir: Du rennst und springst wie ein Superheld, hältst mehr aus, und dein Schlag (Q) löst eine Druckwelle aus!') }
    if (fern > 420) return
    kStand.regal = kl(kStand.regal + (regalZ ? dt : -dt) / 1.6); kStand.tresor = kl(kStand.tresor + (tresorZ ? dt : -dt) / 2.6); if (fluchtT > 0) { fluchtT -= dt; if (fluchtT <= 0) { fluchtT = 0; d.ton('open', 0); d.say('Die Fluchttür ist offen! Raus durch den Tunnel!') } } kStand.flucht = kl(kStand.flucht + (fluchtT === 0 ? dt : -dt) / 1.4)
    if (!unten && !lift && !beute) { nachT += dt; if (nachT > 25) { tresorZ = 0; if (fluchtT === 0) fluchtT = -1; if (!nah(LX, 144, 14)) regalZ = 0 } } else nachT = 0
    // Lift: oben und unten steht dieselbe Kabine, gewechselt wird während der Fahrt
    if (lift) {
      lift.t += dt; const t = lift.t, zu = kl(1 - t / 0.7), auf = kl((t - 4.2) / 0.7); if (lift.ab) { tuerO = zu; tuerU = auf } else { tuerU = zu; tuerO = auf }
      if (t > 2.4 && !lift.um) { lift.um = true; d.ton('heavy', 25) } const u = lift.um === lift.ab; d.setFuss({ x: LX, z: LZ, y: u ? K.y : HAUS.y0, lvl: u ? -3 : 0 }); if (!p.ok) lift = null; else if (t > 4.9) { lift = null; if (unten && !warn && !d.darf()) { warn = true; d.say('Ein geheimer Bunker! Pass auf die Laser auf: Lauf los, wenn sie aus sind.') } }
    } else { tuerO = kl(tuerO + (kStand.regal > 0.5 && !unten ? dt : -dt) * 1.5); tuerU = kl(tuerU + (unten && p.z < 153 || wachen.some((w) => w.an && w.z < 151) ? dt : -dt) * 1.5) }
    // Laser
    laserCd -= dt; if (unten && !frei && !d.admin() && laserCd <= 0 && p.ok) K_LASER.forEach((l, i) => { if (Math.abs(p.z - l.z) < 0.42 && laserAn(i, sec)) { laserCd = 0.7; d.hurt(16); d.ton('jam', 0); d.alarm('Alarm! Ein Laser im Bunker hat dich erwischt!') } })
    // Klauen
    if (klau > 0) { if (!nah(KERN.x, KERN.z, 3.1) || !p.ok) klau = 0; else { klau += dt / 2.6; if (klau >= 1) { klau = 0; beute = true; fluchtT = 12; d.senden({ a: 'weg', t: 0 }); d.ton('alarm', 0); d.alarm('Alarm! Der Kern der Stadt wird gestohlen!'); d.say('Du hast den Kern! Halte 12 Sekunden durch, dann geht hinten die Fluchttür auf. Die Security kommt mit dem Lift!'); wachen.forEach((w, i) => { w.an = true; w.hp = 100; w.tot = 0; w.x = LX + (i ? 0.5 : -0.5); w.z = 147 - i; w.cd = 5.5 + i }) } } }
    // Wachen im Bunker
    for (const w of wachen) {
      if (!w.an || d.admin()) { w.m.visible = false; continue } if (!unten && !beute) { w.an = false; continue }
      w.m.visible = unten; if (w.tot > 0) { w.tot -= dt; w.m.rotation.x = Math.max(-1.5, w.m.rotation.x - dt * 5); continue } w.cd -= dt; if (w.cd > 0 && w.z < 148) { w.m.position.set(w.x, K.y, w.z); continue }
      const ex = p.x - w.x, ez = p.z - w.z, e = Math.hypot(ex, ez), sicht = p.ok && kellerSicht(w, p) && e < 34; let zx = p.x, zz = p.z; if (w.z < K.t + 1.5) { zx = LX; zz = Math.min(p.z, K.t + 3) } else if (!sicht && Math.abs(w.z - KERN.z) < 9 && p.z < K.k1) { const a = Math.atan2(w.x - KERN.x, w.z - KERN.z) + 0.7; zx = KERN.x + Math.sin(a) * 5; zz = KERN.z + Math.cos(a) * 5 } else if (p.z > K.k1 - 1) { zx = LX; zz = w.z > K.k1 - 3 && Math.abs(w.x - LX) < 0.8 ? p.z : K.k1 - 2 }
      w.sp = !sicht || e > 12 ? 5.4 : 0; w.h = sicht ? Math.atan2(ex, ez) : Math.atan2(zx - w.x, zz - w.z); if (w.sp) { const a = Math.atan2(zx - w.x, zz - w.z), c = kellerClamp(w.x + Math.sin(a) * w.sp * dt, w.z + Math.cos(a) * w.sp * dt); w.x = c.x; w.z = c.z; w.ph += w.sp * dt * 1.7 }
      w.m.position.set(w.x, K.y, w.z); w.m.rotation.set(0, w.h, 0); (w.m.userData as { aim?: number }).aim = sicht ? 1 : 0; d.pose(w.m, w.ph, w.sp)
      if (sicht && w.cd <= 0) { w.cd = 0.26 + Math.random() * 0.3; const hit = Math.random() < 0.42, s = hit ? 0.1 : 1; d.schuss(w.x + Math.sin(w.h) * 0.7, K.y + 1.4, w.z + Math.cos(w.h) * 0.7, p.x + (Math.random() - 0.5) * s, p.y + 1.1 + (Math.random() - 0.5) * s, p.z + (Math.random() - 0.5) * s); if (hit) d.hurt(7) }
    }
    bau.tick(dt, sec, { alarm: beute, da: !beute && weg <= 0, lift: tuerO, liftUnten: tuerU, fahrt: lift && lift.t > 0.7 && lift.t < 4.2 ? (lift.ab ? 1 : -1) : 0, frei })
  }
  return {
    tick, aktiv, beute: () => beute, unten: () => { const p = d.ich(); return inKeller(p.x, p.y) || !!lift }, lenkt: () => !!lift,
    hinweis: () => aktion()?.t ?? null, taste: () => { const a = aktion(); if (!a) return false; a.tu(); return true },
    /** Druckwelle beim Schlag */ schlag: () => { if (!aktiv() || welleT < 0.6) return false; const p = d.ich(); welleT = 0; welle.position.set(p.x, p.y + 0.5, p.z); d.ton('heavy', 8); return true },
    ziele: () => wachen.filter((w) => w.an && w.tot <= 0).map((w) => ({ x: w.x, y: K.y + 1, z: w.z, r: 0.75, hit: () => { w.hp -= 34; if (w.hp <= 0) w.tot = 30 } })),
    empfang: (q: { a?: unknown; t?: unknown; n?: unknown }, u: string, vomAdmin: boolean) => {
      if (vomAdmin) return; if (q.a === 'weg') { weg = Math.max(weg, 20); return } if (q.a !== 'hat' || typeof q.t !== 'number' || q.t > Date.now() + 60000) return
      const n = typeof q.n === 'string' ? q.n.slice(0, 24) : 'Jemand', neu = { u, t: q.t, n }; if (halter?.u === u) { halter = neu; return } if (!neuer(halter, neu)) return
      if (aktiv()) { d.say(`${n} hat den Kern geklaut! Deine Superkräfte sind weg. Hol ihn dir zurück!`); d.ton('jam', 0) } else d.say(`${n} hat den Kern der Stadt geklaut und jetzt Superkräfte!`); halter = neu; weg = Math.max(weg, 45); merke(0)
    },
    ui: (): EinsatzUi | null => (beute ? { ...UI, funk: d.alarmLaeuft() ? 'Die Security jagt dich!' : 'Bring den Kern in Sicherheit.', schritte: [{ t: 'Kern aus dem Sockel lösen', ok: true }, { t: fluchtT > 0 ? `Durchhalten: Fluchttür in ${Math.ceil(fluchtT)} s` : 'Durch den Fluchttunnel oder den Lift raus', ok: !inKeller(d.ich().x, d.ich().y), jetzt: inKeller(d.ich().x, d.ich().y) }, { t: 'Weit weg von der Villa fliehen', ok: false, jetzt: !inKeller(d.ich().x, d.ich().y) }] } : null) as EinsatzUi | null,
    stop: () => { if (beute) zurueck('Du hast den Kern zurückgelassen.') }, stand: () => ({ halter, beute, weg, lift: lift?.t ?? null, klau, fluchtT, tueren: { ...kStand }, wachen: wachen.map((w) => [w.an, Math.round(w.x), Math.round(w.z)]) }), gib: () => { halter = { u: d.mich, t: Date.now(), n: d.name }; merke(halter.t) },
    dispose: () => { scene.remove(aura, welle, ...wachen.map((w) => w.m)); bau.dispose() },
  }
}
const UI = { titel: 'Der Kern der Stadt', frage: false, rest: 0, frei: true }
