import type * as T from 'three'
import type { VillaBau } from './villaMesh'
import { AUSWEISE, HALT, HAUS, KAMMER, PFORTE, SCHALTER, SCHRANK, TOR, TUERME, TURM_Y, VILLA, inVilla, rammt, sichtFrei, vStand, villaPush } from './villa'
type THREE = typeof T
type G = T.Group

/** Leben in der Admin-Villa: Wärter prüft Ausweise, Tor, Rollläden, Security. Jedes Gerät rechnet die Wachen gegen den eigenen Spieler. */
export interface VillaZiel { x: number; y: number; z: number; fuss: boolean; sp: number; hit: (schaden: number) => void }
/** So weit vor der Mauer hält die Security die Polizei auf (m) */
export const SCHUTZ = 45
export interface VillaDeps {
  THREE: THREE; scene: T.Scene; bau: VillaBau
  ich: () => { x: number; y: number; z: number; h: number; v: number; fuss: boolean; len: number; ok: boolean; ko: boolean; hoch: boolean }
  admin: () => boolean; andere: () => Array<{ id: string; name: string; x: number; y: number; z: number; auto: boolean }>
  figur: (art: 'waerter' | 'wache' | 'sniper', i: number) => G; pose: (m: G, ph: number, sp: number) => void
  say: (s: string) => void; ton: (k: 'pick' | 'open' | 'alarm' | 'crash' | 'jam', dd: number) => void
  schuss: (ax: number, ay: number, az: number, bx: number, by: number, bz: number, art: 'rifle' | 'sniper') => void; treffer: (dmg: number) => void
  /** Polizei rund um das Grundstück, gegen die die Security Chef und Gäste verteidigt */
  polizei: () => VillaZiel[]
  /** Waffenschrank öffnen: ablegen, was man nicht braucht */ schrank: () => void
  /** Waffenkammer: alles mitnehmen */ waffen: () => void
  senden: (p: { a: 'auf' | 'bruch' | 'ausweis' | 'sperre'; to?: string }) => void; bremse: (k: number) => void; funken: (x: number, y: number, z: number, n: number) => void
}
const KEY = 'vt-villa-ausweis'
export const hatAusweis = (): boolean => { try { return localStorage.getItem(KEY) === '1' } catch { return false } }
/** Gästepass vom Butler, gilt nur während eines Auftrags in der Villa */
export const gast = { an: false }
export const setAusweis = (an: boolean): void => { try { if (an) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY) } catch { /* egal */ } }
interface Wache { m: G; art: 'wache' | 'sniper'; x: number; y: number; z: number; h: number; heim: { x: number; z: number; h: number }; runde: Array<{ x: number; z: number }>; ri: number; hp: number; tot: number; cd: number; ziel: number; ph: number; sp: number; salve: number }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), kl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))

export function makeVilla(d: VillaDeps) {
  const { THREE, scene, bau } = d, B = bau.pforte, PX = (PFORTE.x0 + PFORTE.x1) / 2
  const mann = (art: Wache['art'], x: number, y: number, z: number, h: number, runde: Array<{ x: number; z: number }>, i: number): Wache => { const m = d.figur(art, i); m.position.set(x, y, z); m.rotation.y = h; bau.root.add(m); return { m, art, x, y, z, h, heim: { x, z, h }, runde, ri: 0, hp: 100, tot: 0, cd: 1 + i * 0.13, ziel: 0, ph: i, sp: 0, salve: 0 } }
  const wachen: Wache[] = [
    ...TUERME.map((t, i) => mann('sniper', t.x, TURM_Y, t.z, i > 1 ? Math.PI / 2 : -Math.PI / 2, [], i)),
    mann('wache', -1008, 0, 108.6, Math.PI / 2, [], 4), mann('wache', -1008, 0, 121.6, Math.PI / 2, [], 5),
    mann('wache', -1056, 0, 102, 0, [{ x: -1056, z: 102 }, { x: -1012, z: 102 }, { x: -1012, z: 60 }, { x: -1026, z: 60 }, { x: -1026, z: 100 }], 6), mann('wache', -1056, 0, 128, 0, [{ x: -1056, z: 128 }, { x: -1014, z: 128 }, { x: -1014, z: 180 }, { x: -1056, z: 180 }, { x: -1056, z: 150 }], 7),
    mann('wache', -1135, 0, 80, 0, [{ x: -1135, z: 80 }, { x: -1162, z: 80 }, { x: -1164, z: 145 }, { x: -1126, z: 146 }, { x: -1164, z: 145 }, { x: -1162, z: 80 }], 8), mann('wache', -1081.4, 0, 110, Math.PI / 2, [], 9), mann('wache', -1081.4, 0, 120, Math.PI / 2, [], 10),
  ]
  const waerter = d.figur('waerter', 20); bau.root.add(waerter); waerter.position.set(PX, 0.18, PFORTE.z0 + 1.35); waerter.rotation.y = Math.PI
  const laser = TUERME.map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff1a1a, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; m.frustumCulled = false; scene.add(m); return m })
  let check: { t: number; ok: boolean; gesagt: boolean } | null = null, sperre = 0, torZu = 0, alarm = 0, warn = 0, torT = 0, karten = 0, rolloZiel = 0, drinT = 0, letzteV = 0, naehe = false, rolloT = 0, schutz = 0
  const darf = () => d.admin() || gast.an || hatAusweis()
  /** Der Admin ist der Chef: für ihn gibt es nie Alarm */
  const alarmAn = (t: string) => { if (d.admin()) { if (warn <= 0) { warn = 6; d.say('Security: „Alles gut, Chef! Auf Sie schießt hier niemand.“') } return } if (alarm <= 0) { d.say(t); d.ton('alarm', 0); for (const w of wachen) { w.cd = Math.max(w.cd, w.art === 'sniper' ? 0.9 + Math.random() * 0.8 : 0.5); w.ziel = 0 } } if (alarm <= 0) rolloT = 18; torZu = 0; alarm = 14 }
  const bruch = (v: number, eigen: boolean) => { if (vStand.kaputt) return; vStand.kaputt = true; torT = 90; bau.torWeg(Math.abs(v)); d.funken(TOR.x, 1.4, TOR.z, 26); if (eigen) { d.ton('crash', 0); d.senden({ a: 'bruch' }) } }
  const nahOrt = (o: { x: number; z: number; y: number }, r: number) => { const p = d.ich(); return p.fuss && p.ok && Math.abs(p.y - o.y) < 1.4 && Math.hypot(p.x - o.x, p.z - o.z) < r }
  const naechster = () => { const p = d.ich(); if (!p.fuss || !p.ok) return null; let b: ReturnType<VillaDeps['andere']>[number] | null = null, bd = 5; for (const q of d.andere()) { const e = Math.hypot(q.x - p.x, q.z - p.z); if (e < bd && Math.abs(q.y - p.y) < 3) { bd = e; b = q } } return b }
  const aktion = (): { t: string; tu: () => void } | null => {
    if (d.admin() && karten > 0) { const n = naechster(); if (n) return { t: `Ausweis an ${n.name} geben (G)`, tu: () => { karten--; d.senden({ a: 'ausweis', to: n.id }); d.ton('pick', 0); d.say(`${n.name} hat jetzt einen Ausweis für die Villa.${karten ? ` Du hast noch ${karten}.` : ''}`) } } }
    if (nahOrt(AUSWEISE, 2.1)) return d.admin() ? (karten < 5 ? { t: `Ausweis nehmen (${karten}/5) (G)`, tu: () => { karten++; d.ton('pick', 0); d.say(karten === 1 ? 'Ausweis eingesteckt. Geh zu einem Mitspieler und gib ihn mit G weiter.' : `Du hast ${karten} Ausweise.`) } } : { t: 'Alle verteilten Ausweise sperren (G)', tu: () => { karten = 0; d.senden({ a: 'sperre' }); d.ton('jam', 0); d.say('Alle Ausweise von Spielern, die gerade online sind, sind gesperrt.') } }) : { t: 'Ausweise (nur für den Admin)', tu: () => { d.say('Diese Ausweise darf nur der Admin nehmen.') } }
    if (darf() && nahOrt({ x: SCHRANK.x, z: SCHRANK.z + 0.9, y: SCHRANK.y }, 1.7)) return { t: 'Waffenschrank öffnen (G)', tu: d.schrank }
    { const p = d.ich(); if (p.fuss && p.ok && p.y < 2 && p.x > KAMMER.x0 && p.x < KAMMER.x1 && p.z > KAMMER.z0 + 0.3 && p.z < KAMMER.z1) return darf() ? { t: 'Alle Waffen nehmen (G)', tu: d.waffen } : { t: 'Waffen (nur für den Admin und seine Gäste)', tu: () => d.ton('jam', 0) } }
    if (nahOrt(SCHALTER, 1.9) && darf()) return { t: rolloZiel ? 'Rollläden öffnen (G)' : 'Rollläden schließen (G)', tu: () => { rolloZiel = rolloZiel ? 0 : 1; d.ton('open', 0) } }
    return null
  }
  const lebend = (w: Wache) => w.tot <= 0
  const tick = (dt: number, sec: number) => {
    const p = d.ich(), fern = Math.hypot(p.x - VILLA.cx, p.z - VILLA.cz)
    if (rolloT > 0) { rolloT -= dt; if (rolloT <= 0 && alarm > 0) rolloZiel = 1 }
    if (vStand.kaputt) { torT -= dt; if (torT <= 0 && fern > 60) { vStand.kaputt = false; vStand.tor = 0 } }
    vStand.tor = kl(vStand.tor + (torZu > 0 ? dt / (p.x < TOR.x ? 1.1 : 2.4) : -dt / 2.8)); torZu -= dt; vStand.rollo = kl(vStand.rollo + Math.sign(rolloZiel - vStand.rollo) * dt / 2.2 * (Math.abs(rolloZiel - vStand.rollo) < dt / 2.2 ? 0 : 1)); if (Math.abs(rolloZiel - vStand.rollo) < dt / 2) vStand.rollo = rolloZiel
    if (fern > 700) { laser.forEach((l) => (l.visible = false)); if (alarm > 0) { alarm = 0; rolloZiel = 0 } return }
    bau.tick(dt, sec); bau.alarm(alarm > 0 || schutz > 0, sec); bau.karten.visible = true
    // ── Pforte ──
    const drin = inVilla(p.x, p.z), vorTor = p.x > TOR.x && p.x < TOR.x + 15 && p.z > TOR.z0 - 1 && p.z < PFORTE.z0 + 0.2 && p.y < 3; sperre -= dt
    if (!p.fuss && p.ok && rammt(p.x, p.z, p.h, Math.abs(p.v) > Math.abs(letzteV) * 0.6 ? p.v : letzteV, p.len)) { bruch(p.v, true); d.bremse(0.62); if (d.admin()) d.say('Security: „Chef, das war Ihr eigenes Tor! Wir lassen es reparieren.“'); else alarmAn('Alarm! Das Tor wurde gerammt! Die Security schießt scharf!') } letzteV = p.v
    if (vorTor && !naehe && alarm <= 0 && !vStand.kaputt && vStand.tor < 0.1) d.say('Halt an der Schranke. Der Wärter prüft deinen Ausweis.'); naehe = vorTor
    if (!check && vorTor && sperre <= 0 && alarm <= 0 && !vStand.kaputt && vStand.tor < 0.05 && Math.abs(p.v) < 2.2 && Math.hypot(p.x - HALT.x, p.z - 116) < 8.5 && p.ok) check = { t: 0, ok: darf(), gesagt: false }
    if (check) {
      check.t += dt; const t = check.t, au = kl((t - 0.4) / 0.6) * (1 - kl((t - 1.1) / 0.7)), reich = 2.2 * au; B.scheibe.position.y = 2.02 + 0.95 * (kl(t / 0.4) - kl((t - 3.6) / 0.4)); B.lade.position.z = PFORTE.z0 + 0.1 - reich; B.karte.visible = t > 1 && t < 3.5; if (t < 1.8) B.karte.position.set(PX, 1.16, B.lade.position.z - 0.25); else { const u = kl((t - 1.8) / 0.4); B.karte.position.set(PX, 1.16 + 0.42 * u, PFORTE.z0 - 0.15 + 0.85 * u); B.karte.rotation.x = -0.9 * u } if (t < 1.8) B.karte.rotation.x = 0
      B.strahl.visible = t > 2.2 && t < 3; B.strahl.position.set(PX, 1.6 + 0.1 * Math.sin(t * 16), PFORTE.z0 + 0.62); B.ampel(t < 3 ? 'gelb' : check.ok ? 'gruen' : 'rot'); const u2 = waerter.userData as { armL?: T.Object3D; armR?: T.Object3D }; waerter.rotation.x = 0.12 * (kl(t / 0.5) - kl((t - 3.4) / 0.4)); if (u2.armR) u2.armR.rotation.x = -1.35 * (kl((t - 1.4) / 0.4) - kl((t - 3.4) / 0.4)); if (u2.armL) u2.armL.rotation.x = -1.1 * (kl((t - 1.7) / 0.4) - kl((t - 3.4) / 0.4))
      if (t > 3 && !check.gesagt) { check.gesagt = true; if (check.ok) { torZu = 11; d.ton('open', 0); d.senden({ a: 'auf' }); d.say(d.admin() ? 'Wärter: „Guten Tag, Chef! Willkommen zu Hause.“' : 'Wärter: „Ausweis ist gültig. Herzlich willkommen in der Villa!“') } else { d.ton('jam', 0); d.say('Wärter: „Kein gültiger Ausweis! Hier kommt nur rein, wer vom Admin einen Ausweis hat. Bitte umdrehen.“') } }
      if (t > 4.1) { check = null; sperre = 5; B.karte.visible = B.strahl.visible = false; waerter.rotation.x = 0 }
    } else { B.ampel(vStand.tor > 0.05 ? 'gruen' : alarm > 0 ? 'rot' : 'aus'); if (fern < 220) d.pose(waerter, 0, 0) }
    // von innen öffnet das Tor von selbst
    if (alarm <= 0 && drin && p.x > TOR.x - 52 && Math.abs(p.z - TOR.z) < 13 && torZu < 1.5) torZu = 3; if (vStand.tor > 0.05 && Math.abs(p.x - TOR.x) < 4 && Math.abs(p.z - TOR.z) < 6) torZu = Math.max(torZu, 2)
    // ── Unbefugt auf dem Grundstück? ──
    const boese = p.ok && !darf(), luft = p.hoch || p.y > 26
    if (boese && drin && !luft && alarm <= 0) { drinT += dt; if (drinT > 0.3 && warn <= 0) { warn = 20; d.say('Security: „Halt! Sie haben hier keinen Zutritt!“') } if (drinT > 1.8) alarmAn('Alarm! Die Security eröffnet das Feuer!') } else if (!drin) drinT = 0; warn -= dt
    if (alarm > 0) { const weg = Math.hypot(Math.max(VILLA.x0 - p.x, 0, p.x - VILLA.x1), Math.max(VILLA.z0 - p.z, 0, p.z - VILLA.z1)); if (p.ko) alarm = Math.min(alarm, 4); if (weg < 110 && !p.ko && p.ok) alarm = Math.max(alarm, 8); alarm -= dt; if (alarm <= 0) { rolloZiel = 0; drinT = 0; d.say(p.ko || !p.ok ? 'Security: „Bereich gesichert.“' : 'Du bist entkommen. Die Security bricht die Verfolgung ab.') } }
    if (d.admin() && alarm > 0) { alarm = 0; rolloZiel = 0 }
    const mein = p.ok && !p.ko && drin && !luft && darf() && alarm <= 0, pol = mein ? d.polizei().filter((q) => inVilla(q.x, q.z, -SCHUTZ)) : []
    if (pol.length) { if (schutz <= 0) d.say(d.admin() ? 'Security: „Polizei im Anmarsch! Bleiben Sie drin, Chef, wir halten sie auf.“' : 'Security: „Polizei im Anmarsch! Hier drin bist du sicher.“'); schutz = 12 } else schutz -= dt
    const jagd0 = alarm > 0 && p.ok && !p.ko && !d.admin() && p.y > -3
    wachen.forEach((w, i) => {
      if (w.tot > 0) { w.tot -= dt; w.m.rotation.x = Math.max(-1.5, w.m.rotation.x - dt * 5); if (w.tot <= 0) { w.hp = 100; w.x = w.heim.x; w.z = w.heim.z; w.m.rotation.x = 0 } else { if (laser[i]) laser[i].visible = false; return } }
      // Ziel: der Eindringling (ich) oder der nächste Polizist
      const weit = w.art === 'sniper' ? 260 : 75; let Z: { x: number; y: number; z: number; fuss: boolean; sp: number; hit: (n: number) => void } = { x: p.x, y: p.y, z: p.z, fuss: p.fuss, sp: p.v, hit: d.treffer }, jagd = jagd0
      if (pol.length) { let b: VillaZiel | null = null, bd = 1e9; for (const q of pol) { const l = Math.hypot(q.x - w.x, q.z - w.z) + (sichtFrei(w.x, w.y + 1.5, w.z, q.x, q.y + 1, q.z) ? 0 : 60); if (l < bd) { bd = l; b = q } } if (b) { Z = b; jagd = true } }
      const zy = Z.y + (Z.fuss ? 1.05 : 0.8), ex = Z.x - w.x, ez = Z.z - w.z, e = Math.hypot(ex, ez), sicht = jagd && e < weit && sichtFrei(w.x, w.y + 1.5, w.z, Z.x, zy, Z.z); w.cd -= dt
      let zx = w.heim.x, zz = w.heim.z, v = 0
      if (jagd) { const a = Math.atan2(ex, ez); w.h += wrap(a - w.h) * Math.min(1, dt * 9); if (w.art === 'wache' && (!sicht || e > 16) && Math.hypot(Z.x - VILLA.cx, Z.z - VILLA.cz) < 220 && (!pol.length || inVilla(Z.x, Z.z, -6))) { zx = Z.x; zz = Z.z; v = 6.6 } }
      else if (w.runde.length) { const q = w.runde[w.ri]; zx = q.x; zz = q.z; v = 1.5; if (Math.hypot(zx - w.x, zz - w.z) < 1) w.ri = (w.ri + 1) % w.runde.length } else if (Math.hypot(zx - w.x, zz - w.z) > 0.8) v = 3.4; else w.h += wrap(w.heim.h + (w.art === 'sniper' ? Math.sin(sec * 0.3 + i) * 0.9 : 0) - w.h) * Math.min(1, dt * 2)
      if (v > 0 && w.art === 'wache') { let a = Math.atan2(zx - w.x, zz - w.z); if (jagd && Z.y > 3 && !sicht) a = w.h; if (!jagd) w.h += wrap(a - w.h) * Math.min(1, dt * 6); const nx = w.x + Math.sin(a) * v * dt, nz = w.z + Math.cos(a) * v * dt; let x = nx, z = nz; for (let k = 0; k < 3; k++) { const s = villaPush(x, z, 0.1, 0.4); if (!s) break; x += s.nx * s.depth; z += s.nz * s.depth } if (Math.hypot(x - w.x, z - w.z) < v * dt * 0.35) { const q = villaPush(nx, nz, 0.1, 0.4); if (q) { const s = (i % 2 ? 1 : -1) * (Math.floor(sec / 3 + i) % 2 ? 1 : -1); x += -q.nz * s * v * dt; z += q.nx * s * v * dt; for (let k = 0; k < 3; k++) { const r = villaPush(x, z, 0.1, 0.4); if (!r) break; x += r.nx * r.depth; z += r.nz * r.depth } } } w.x = x; w.z = z; w.sp = v; w.ph += v * dt * 1.7 } else w.sp = 0
      w.y = w.art === 'sniper' ? TURM_Y : w.x < HAUS.x1 && w.x > HAUS.x0 && w.z > HAUS.z0 && w.z < HAUS.z1 ? HAUS.y0 : 0.07; w.m.position.set(w.x, w.y, w.z); w.m.rotation.y = w.h; (w.m.userData as { aim?: number }).aim = jagd && sicht ? 1 : 0; if (fern < 260) d.pose(w.m, w.ph, w.sp)
      const mx = w.x + Math.sin(w.h) * 0.7, my = w.y + 1.42, mz = w.z + Math.cos(w.h) * 0.7
      if (w.art === 'sniper') { const l = laser[i]; l.visible = sicht; if (sicht) { w.ziel += dt; const L = Math.hypot(Z.x - mx, zy - my, Z.z - mz); l.position.set(mx, my, mz); l.lookAt(Z.x, zy, Z.z); l.scale.set(1, 1, L); if (w.ziel > 1 && w.cd <= 0) { w.cd = 1.6 + Math.random() * 0.6; const hit = Math.random() < (Z.fuss ? (Z.sp > 6 ? 0.72 : 0.95) : Math.abs(Z.sp) > 14 ? 0.45 : 0.85), s = hit ? 0 : 1.6; d.schuss(mx, my, mz, Z.x + (Math.random() - 0.5) * s, zy + s * 0.3, Z.z + (Math.random() - 0.5) * s, 'sniper'); if (hit) Z.hit(Z.fuss ? 58 : 18) } } else w.ziel = 0 }
      else if (sicht && w.cd <= 0) { w.salve++; w.cd = w.salve % 6 ? 0.11 : 0.7; const hit = Math.random() < kl(1.05 - e / 90, 0.35, 0.9), s = hit ? 0.15 : 1.1; d.schuss(mx, my, mz, Z.x + (Math.random() - 0.5) * s, zy + (Math.random() - 0.5) * s, Z.z + (Math.random() - 0.5) * s, 'rifle'); if (hit) Z.hit(Z.fuss ? 11 : 4) }
    })
  }
  const empfang = (p: { a?: unknown; to?: unknown }, ich: string, vomAdmin: boolean) => { if (p.a === 'auf') { torZu = Math.max(torZu, 9) } else if (p.a === 'bruch') bruch(12, false); else if (!vomAdmin) return; else if (p.a === 'ausweis' && p.to === ich) { setAusweis(true); d.ton('pick', 0); d.say('Der Admin hat dir einen Ausweis für seine Villa gegeben! Du findest sie auf der Karte westlich der Stadt.') } else if (p.a === 'sperre' && hatAusweis()) { setAusweis(false); d.ton('jam', 0); d.say('Dein Ausweis für die Villa wurde gesperrt.') } }
  return {
    tick, empfang, alarmAn, darf, schrank: d.bau.schrank, hinweis: () => aktion()?.t ?? null, taste: () => { const a = aktion(); if (!a) return false; a.tu(); return true },
    /** Treffer durch eigene Waffen */ ziele: () => wachen.filter(lebend).map((w) => ({ x: w.x, y: w.y + 1, z: w.z, r: 0.75, hit: () => { w.hp -= 34; if (w.hp <= 0) w.tot = 40; alarmAn('Alarm! Angriff auf die Security!') } })),
    stand: () => ({ alarm, schutz: Math.max(0, schutz), check: check?.t ?? null, tor: vStand.tor, kaputt: vStand.kaputt, rollo: vStand.rollo, karten, wachen: wachen.map((w) => [Math.round(w.x), Math.round(w.z), w.tot > 0 ? 1 : 0]) }), laut: () => alarm > 0,
    dispose: () => { for (const l of laser) scene.remove(l); vStand.tor = 0; vStand.kaputt = false; vStand.rollo = 0 },
  }
}
