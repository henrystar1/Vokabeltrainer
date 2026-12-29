import type * as T from 'three'
import { hullPush } from './port'
import { bootStoss } from './meer'
import { MOLE } from './hafen'
import { inLakeArea, inSea, lakeClamp, waterLevel, onPier } from './lake'
/** Verfolgung auf dem Wasser: Polizeiboote (ab 1 Stern), SWAT-Boote (ab 3) und Armeeboote mit MG (ab 4). Sie fahren um Kaimauer, Mole und Schiffe herum, rammen, schießen und nehmen fest. */
export type WArt = 'policeboat' | 'swatboat' | 'armyboat'
interface Spez { v: number; acc: number; turn: number; hp: number; weit: number; ring: number; farbe: string; name: string }
export const W_SPEZ: Record<WArt, Spez> = {
  policeboat: { v: 37, acc: 13, turn: 1.7, hp: 90, weit: 60, ring: 0, farbe: '#1e3a8a', name: 'Polizei' },
  swatboat: { v: 40, acc: 15, turn: 1.7, hp: 150, weit: 85, ring: 16, farbe: '#1f2937', name: 'SWAT' },
  armyboat: { v: 34, acc: 11, turn: 1.3, hp: 320, weit: 140, ring: 52, farbe: '#4d5d3a', name: 'Armee' },
}
/** Wie viele Boote welcher Art kommen bei wie vielen Sternen? */
export const flotte = (st: number): Record<WArt, number> => ({ policeboat: st <= 0 ? 0 : st === 1 ? 1 : 2, swatboat: st < 3 ? 0 : st < 5 ? 1 : 2, armyboat: st < 4 ? 0 : st < 6 ? 1 : 2 })
export const nassFrei = (x: number, z: number, r = 3): boolean => (inSea(x, z, r) && !bootStoss(x, z, r) && !hullPush(x, z, r)) || (inLakeArea(x, z, -r) && !lakeClamp(x, z, r) && !onPier(x, z))
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** Kurs, der um Hindernisse herumführt: die nächste freie Richtung neben der gewünschten */
export function freierKurs(x: number, z: number, soll: number, v: number): number {
  const s = 12 + v * 0.7
  for (const d of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, Math.PI]) { const a = soll + d, q = Math.sin(a), c = Math.cos(a); if (nassFrei(x + q * s * 0.4, z + c * s * 0.4) && nassFrei(x + q * s, z + c * s)) return a }
  return soll + Math.PI
}
/** Liegt die Mole zwischen zwei Punkten, führt der Weg erst um den Leuchtturm herum */
export function umDieMole(ax: number, az: number, bx: number, bz: number): { x: number; z: number } | null {
  const s = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px)
  for (let i = 1; i < MOLE.length; i++) { const [cx, cz] = MOLE[i - 1], [ex, ez] = MOLE[i]; if (s(ax, az, bx, bz, cx, cz) * s(ax, az, bx, bz, ex, ez) < 0 && s(cx, cz, ex, ez, ax, az) * s(cx, cz, ex, ez, bx, bz) < 0) return Math.hypot(ax - 1040, az - 625) < 30 ? { x: 1010, z: 590 } : { x: 1040, z: 625 } }
  return null
}
export interface WBoot { id: string; art: WArt; x: number; z: number; h: number; v: number; hp: number; m: T.Group; cd: number; salve: number; sinkt: number; weg: number; ramm: number; seite: number }
export interface WZiel { x: number; y: number; z: number; h: number; v: number; /** auf dem Wasser oder auf einem Schiff */ nass: boolean; /** tief getaucht: unsichtbar */ tief: boolean }
export interface WDeps {
  scene: T.Scene; id: string; ziel: () => WZiel; sterne: () => number
  boot: (a: WArt, farbe: string, name: string) => T.Group; mann: (a: WArt) => T.Group; blau: (m: T.Group, ms: number) => void
  schuss: (ax: number, ay: number, az: number, bx: number, by: number, bz: number, mg: boolean) => void; treffer: (n: number) => void; stoss: (nx: number, nz: number, dmg: number) => void
  knall: (x: number, y: number, z: number, s: number) => void; spritz: (x: number, z: number, vx: number, vz: number, n: number) => void; say: (t: string) => void; frei: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => boolean; punkt: () => void
}
export function makeWasserjagd(d: WDeps) {
  const l: WBoot[] = []; let nr = 0, warte = 0, gesagt = 0, ruhe = 0
  const weg = (b: WBoot) => { d.scene.remove(b.m); l.splice(l.indexOf(b), 1) }
  const setze = (a: WArt, z: WZiel): boolean => {
    const S = W_SPEZ[a]
    for (let i = 0; i < 26; i++) {
      // lieber von hinten und von der Seite, außerhalb der Sichtweite
      const w = z.h + Math.PI + (Math.random() - 0.5) * (i < 12 ? 3.4 : 6.2), r = (inLakeArea(z.x, z.z, 0) ? 90 : 190) + Math.random() * 110 - i * 2, x = z.x + Math.sin(w) * r, q = z.z + Math.cos(w) * r
      if (!nassFrei(x, q, 5) || inLakeArea(x, q, 0) !== inLakeArea(z.x, z.z, 0)) continue
      const m = d.boot(a, S.farbe, `${S.name} ${++nr}`), k = d.mann(a); k.position.set(a === 'armyboat' ? 0 : 0.4, 0.1, a === 'armyboat' ? -2.2 : -1.7); m.add(k); m.userData.neu = true; m.userData.mann = k; d.scene.add(m)
      l.push({ id: `pb-${d.id.slice(0, 6)}-w${nr}`, art: a, x, z: q, h: Math.atan2(z.x - x, z.z - q), v: S.v * 0.6, hp: S.hp, m, cd: 2 + Math.random() * 2, salve: 0, sinkt: 0, weg: 0, ramm: 0, seite: nr % 2 ? 1 : -1 }); return true
    }
    return false
  }
  const treffen = (b: WBoot, n: number) => { if (b.sinkt) return; b.hp -= n; if (b.hp > 0) return; b.sinkt = 0.01; d.knall(b.x, 1, b.z, b.art === 'armyboat' ? 2.6 : 1.8); warte = 11; d.punkt() }
  const tick = (dt: number, ms: number) => {
    const z = d.ziel(), st = d.sterne(), an = st > 0 && z.nass; ruhe = an ? 0 : ruhe + dt; warte -= dt; gesagt -= dt
    if (an && warte <= 0) {
      const w = flotte(st)
      for (const a of ['policeboat', 'swatboat', 'armyboat'] as const) if (l.filter((b) => b.art === a && !b.sinkt).length < w[a]) { warte = 1.6; if (setze(a, z) && gesagt <= 0) { gesagt = 25; d.say(a === 'armyboat' ? 'Die Marine greift ein! Ein Armeeboot mit Maschinengewehr ist hinter dir.' : a === 'swatboat' ? 'SWAT-Boote kommen! Gib Gas.' : 'Die Wasserschutzpolizei ist hinter dir her!') } break }
    }
    for (const b of [...l]) {
      const S = W_SPEZ[b.art]
      if (b.sinkt) { b.sinkt += dt; b.v *= Math.exp(-1.5 * dt); b.x += Math.sin(b.h) * b.v * dt; b.z += Math.cos(b.h) * b.v * dt; b.m.position.set(b.x, waterLevel(b.x, b.z) - Math.max(0, b.sinkt - 1) * 0.6, b.z); b.m.rotation.set(-Math.min(0.9, b.sinkt * 0.22), b.h, b.seite * Math.min(0.5, b.sinkt * 0.12), 'YXZ'); if (Math.random() < dt * 9) d.spritz(b.x, b.z, 0, 0, 3); if (b.sinkt > 7) weg(b); continue }
      const dx = z.x - b.x, dz = z.z - b.z, e = Math.hypot(dx, dz)
      if (!an || z.tief) b.weg += dt; else b.weg = 0
      if (b.weg > 14 || e > 620) { if (e > 170 || b.weg > 40) { weg(b); continue } }
      // Ziel: vorhalten, Polizei legt sich daneben, das Armeeboot umkreist
      const flucht = b.weg > (z.tief ? 9 : 5), vor = Math.min(3, e / (S.v + 6)), tx = z.x + Math.sin(z.h) * z.v * vor, tz = z.z + Math.cos(z.h) * z.v * vor, um = flucht ? null : umDieMole(b.x, b.z, z.x, z.z), w0 = um ? Math.atan2(um.x - b.x, um.z - b.z) : Math.atan2(tx - b.x, tz - b.z)
      let soll = flucht ? w0 + Math.PI : um ? w0 : S.ring && e < S.ring * 1.5 ? w0 + b.seite * (e < S.ring ? 1.9 : 1.35) : e < 26 && z.v > 6 ? Math.atan2(tx + Math.cos(z.h) * b.seite * 3.4 - b.x, tz - Math.sin(z.h) * b.seite * 3.4 - b.z) : w0
      for (const o of l) if (o !== b && !o.sinkt) { const ox = b.x - o.x, oz = b.z - o.z, q = Math.hypot(ox, oz); if (q < 13) soll += wrap(Math.atan2(ox, oz) - soll) * 0.5 * (1 - q / 13) }
      const kurs = freierKurs(b.x, b.z, soll, b.v), dh = wrap(kurs - b.h), ziel = flucht ? S.v * 0.8 : S.ring && e < S.ring * 2 ? Math.max(11, Math.min(S.v, z.v + 5)) : e < 16 ? Math.min(S.v, z.v + 3) : S.v
      const vs = ziel * (1 - 0.55 * Math.min(1, Math.abs(dh) / 1.6)); b.v += Math.max(-S.acc * 1.4 * dt, Math.min(S.acc * dt, vs - b.v)); b.h += Math.max(-S.turn * dt, Math.min(S.turn * dt, dh * 3 * dt))
      const nx = b.x + Math.sin(b.h) * b.v * dt, nz = b.z + Math.cos(b.h) * b.v * dt; if (nassFrei(nx, nz, 2)) { b.x = nx; b.z = nz } else { b.v *= 0.4; b.h += b.seite * 2.2 * dt; if (!nassFrei(b.x, b.z, 1)) { weg(b); continue } }
      const lvl = waterLevel(b.x, b.z), wog = Math.sin(ms / 520 + b.x * 0.2 + b.z * 0.13); b.m.position.set(b.x, lvl + 0.14 + wog * 0.06 + Math.min(0.25, b.v * 0.006), b.z); b.m.rotation.set(-Math.min(0.14, b.v * 0.0036) + Math.sin(ms / 190 + b.x) * Math.min(0.03, b.v * 0.0009), b.h, -Math.max(-0.3, Math.min(0.3, dh * b.v * 0.012)), 'YXZ'); d.blau(b.m, ms)
      if (b.v > 8 && Math.random() < dt * b.v * 1.1) for (const s of [-1, 1]) d.spritz(b.x + Math.sin(b.h) * 1.4 + Math.cos(b.h) * s, b.z + Math.cos(b.h) * 1.4 - Math.sin(b.h) * s, Math.cos(b.h) * s * 3 + Math.sin(b.h) * b.v * 0.3, -Math.sin(b.h) * s * 3 + Math.cos(b.h) * b.v * 0.3, 2)
      const k = b.m.userData.mann as T.Group; k.rotation.y = wrap(Math.atan2(dx, dz) - b.h)
      if (!an || z.tief) continue
      b.ramm -= dt; if (e < 4.4 && z.y < 3 && b.ramm <= 0) { b.ramm = 1.1; d.stoss(dx / (e || 1), dz / (e || 1), Math.min(9, 2 + Math.abs(b.v - z.v) * 0.35)); b.v *= 0.7 }
      // Schießen: ein Stern nur stoppen, ab zwei Sternen scharf
      // liegt man still neben ihnen, wird festgenommen statt geschossen
      b.cd -= dt; if (st < 2 || b.cd > 0 || e > S.weit || (Math.abs(z.v) < 3 && z.y < 3 && l.some((o) => !o.sinkt && Math.hypot(o.x - z.x, o.z - z.z) < 9))) continue
      const ay = lvl + 1.7, ty = z.y + 0.9; if (!d.frei(b.x, ay, b.z, z.x, ty, z.z)) { b.cd = 0.5; continue }
      const mg = b.art === 'armyboat', p = (mg ? 0.3 : b.art === 'swatboat' ? 0.34 : 0.3) * (1 - 0.5 * (e / S.weit)) * (z.v > 14 ? 0.5 : 1), hit = Math.random() < p, st2 = hit ? 0.3 : 2.6
      d.schuss(b.x, ay, b.z, z.x + (Math.random() - 0.5) * st2, ty + (Math.random() - 0.5) * (hit ? 0.3 : 1.6), z.z + (Math.random() - 0.5) * st2, mg); if (hit) d.treffer(mg ? 5 : b.art === 'swatboat' ? 5 : 4)
      if (mg) { b.salve = b.salve > 0 ? b.salve - 1 : 9; b.cd = b.salve ? 0.13 : 2.1 } else b.cd = b.art === 'swatboat' ? 0.75 : 1.5
    }
  }
  /** Boot in der Nähe mit Blick auf das Ziel; `grab` = nah genug zum Festnehmen */
  const sicht = (): { seen: boolean; grab: boolean } => { const z = d.ziel(); if (z.tief) return { seen: false, grab: false }; let seen = false, grab = false; for (const b of l) if (!b.sinkt) { const e = Math.hypot(b.x - z.x, b.z - z.z); if (e < 7.5 && Math.abs(z.v) < 3 && z.y < 3) grab = true; if (e < 190 && d.frei(b.x, 2, b.z, z.x, z.y + 1, z.z)) seen = true } return { seen: seen || grab, grab } }
  return { tick, sicht, liste: () => l.filter((b) => !b.sinkt), alle: () => l, ziele: () => l.filter((b) => !b.sinkt).map((b) => ({ x: b.x, y: 1, z: b.z, r: b.art === 'armyboat' ? 3 : 2.5, hit: () => treffen(b, 24) })), druck: (x: number, z: number, r: number) => { for (const b of [...l]) if (Math.hypot(b.x - x, b.z - z) < r) treffen(b, 200) }, fern: (id: string, n: number) => { const b = l.find((o) => o.id === id); if (b) treffen(b, n) }, da: () => l.length, stop: () => { for (const b of [...l]) weg(b) } }
}
