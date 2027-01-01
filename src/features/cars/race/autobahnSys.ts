import type * as T from 'three'
import { ANSCHLUSS, ANZ, BAHN, DECKE, GANG, KELLER, LANG, LINKS, LUKE_A, REGAL, STELLPLATZ, TREPPE, VERKEHR, VERSTECK, ausS, ausfahrt, aufBahn, DRAENGLER, bahnJagd, bahnNick, bahnY, bremsWeg, einS, einfahrt, halte, hoehe, imVersteck, lage, mod, nahBahn, naechste, platzWeg, ort, planS, rechts, torKaesten, torOrt, torStand, voraus, halleBei, imKeller } from './autobahn'
import { UEBERHOL_ZIEL, uFertig, uLaden, uSichern } from './bohrfix'
import { tickGold } from './goldLicht'
import { STUECKE, makeBahnMesh, stueckVon, type BahnMesh } from './autobahnMesh'
import { setStatisch } from './customData'
import { crash, type Car, type CarStats, type Input } from './physics'
type THREE = typeof T
/** Ablauf auf dem Autobahn-Ring: hinein und hinaus, Verkehr, Polizei, Runden, das Versteck des Autohaus-Besitzers. */
export interface GeparktV { k: string; c: string; id: string; ug: string; p: number; d: number }
export interface BahnDeps {
  THREE: THREE; scene: T.Scene; makeCar: (kind: string, color: string) => T.Group; statsFor: (kind: string) => CarStats; boden: (x: number, z: number) => number
  /** eigenes Auto (null = zu Fuß oder Mitfahrer) und Ort */ auto: () => { car: Car; st: CarStats; flug: boolean } | null; ich: () => { x: number; z: number; y: number; h: number; lvl: number; fuss: boolean; ok: boolean; v: number }
  setAuto: (p: Partial<Car>) => void; setFuss: (p: { x: number; z: number; y: number; h: number; lvl: number }) => void; blende: () => void; say: (s: string) => void; ton: (k: 'open' | 'pick') => void
  /** gehört mir das Autohaus (oder Admin)? Nur dann gibt es den Tresorkeller */ chef: () => boolean; /** Anzeige der nächsten Ausfahrt */ hud: (h: { name: string; farbe: string; d: number } | null) => void; /** Podest im Versteck: was kann man dort tun? */ podest: (u: number, q: number) => { t: string; tu: () => void } | null; sparsam: () => boolean; /** andere Autos auf der Bahn, vor denen der Verkehr bremst */ andere: () => ReadonlyArray<{ x: number; y: number; z: number; h: number; v: number; len: number; wid: number ; /** Bohrfix-Kombi: andere machen Platz */ dr?: boolean; /** das eigene Auto */ ich?: boolean }>; /** überholte Autos (null = nichts anzeigen) */ ueberholt: (n: number | null) => void; /** 100 geschafft */ gewonnen: () => void
  parkAutos: () => GeparktV[]; parke: (g: GeparktV, x: number, z: number, h: number, y: number) => void
}
/** Polizeiauto, wie es RaceView führt */
export interface BahnPolizei { car: Car; st: CarStats; kind: string; w?: unknown; men?: unknown[]; carGone?: boolean; sn?: unknown }
const ALLE = [...VERKEHR, ...DRAENGLER]
interface Fz { n: number; m: T.Group; st: CarStats; car: Car; s: number; q: number; /** Spur, auf die es wechselt */ zu: number; wt: number; v: number; lag: number; /** nach einem Unfall: fährt nicht mehr nach Plan */ los: number; sch: T.Mesh; war: number }
const KEY_V = 'vt-versteck-autos', KEY_R = 'vt-bahn-runde'
export function makeAutobahn(d: BahnDeps) {
  let mesh: BahnMesh | null = null; const teile = new Map<number, T.Group>(), tore = new Map<number, T.Group>(), autos = new Map<number, Fz>(), vorrat = new Map<string, T.Group[]>(), schatten: T.Mesh[] = [], fremd: T.Mesh[] = [], timer = new WeakMap<object, { t: number; fern: number }>()
  let sperre = 0, tor = 0, letzte = -1, runde0 = 0, strecke = 0, sWar = 0, ueber = uLaden(), hupt = false, gesagt = 0, best = 0, torT = 0, geholt = false, sichT = 0, abgelegt = '', an = false, hinT = -1, laenge = 0, frisch = 1.2
  try { best = Number(localStorage.getItem(KEY_R)) || 0 } catch { /* egal */ }
  setStatisch(torKaesten(d.boden), 'autobahn')
  const M = () => (mesh ??= makeBahnMesh(d.THREE)), uhr = () => Date.now() / 1000
  const rauf = (i: number, v = 30) => { const s = mod(einS(i) + 16), p = ort(s, -14.6); d.blende(); d.setAuto({ x: p.x, z: p.z, y: p.y, h: p.h, v: Math.max(24, Math.min(45, v)), lvl: BAHN, vy: 0, steer: 0, slip: 0, fly: 0 }); letzte = i; sperre = 1.5; strecke = 0; runde0 = uhr(); sWar = s; ueber = 0; d.say('Autobahn-Ring! Links überholen, rechts geht es raus.'); d.ton('open') }
  const raus = (i: number, v: number) => { const a = ANSCHLUSS[i], p = torOrt(a, -3.5, 1.5); d.blende(); d.setAuto({ x: p.x, z: p.z, y: d.boden(p.x, p.z), h: a.h, v: Math.max(6, Math.min(16, v)), lvl: 0, vy: 0, steer: 0, slip: 0 }); sperre = 2.5; d.say(`Ausfahrt ${a.name}`); d.ton('open') }
  const rausFuss = (i: number) => { const a = ANSCHLUSS[i], p = torOrt(a, 0, 5); d.blende(); d.setFuss({ x: p.x, z: p.z, y: d.boden(p.x, p.z), h: a.h, lvl: 0 }) }
  const inHalle = (H: { s: number }, u: number = TREPPE.u + 1.4, q: number = TREPPE.q + 1.2, dreh = Math.PI / 2) => { const p = ort(H.s + u, q); d.blende(); d.setFuss({ x: p.x, z: p.z, y: hoehe(H.s), h: p.h + dreh, lvl: BAHN }) }
  const lok = (x: number, z: number) => { const l = lage(x, z), H = halleBei(l.s, l.q) ?? VERSTECK; return { u: voraus(H.s, l.s), q: l.q, s: l.s } }
  const aktion = (): { t: string; tu: () => void } | null => {
    const p = d.ich(); if (!p.fuss || !p.ok) return null
    if (p.lvl === 0) return d.chef() && p.y < 2 && Math.hypot(p.x - LUKE_A.x, p.z - LUKE_A.z) < 1.7 ? { t: 'In deinen Tresorkeller (G)', tu: () => inHalle(KELLER) } : null
    if (!aufBahn(p.lvl)) return null; const l = lok(p.x, p.z)
    if (imVersteck(l.s, l.q)) { const oben = Math.hypot(l.u - TREPPE.u, l.q - TREPPE.q) < 2.4
      if (imKeller(l.s, l.q) && Math.hypot(l.u - GANG.u, l.q - GANG.q) < 2) return { t: 'Zum Versteck an der Autobahn (G)', tu: () => inHalle(VERSTECK) }
      if (oben && !d.chef()) return { t: 'Nach oben (G)', tu: () => rausFuss(0) }
      return !oben ? (imKeller(l.s, l.q) ? null : d.podest(l.u, l.q)) : { t: 'Nach oben ins Autohaus (G)', tu: () => { d.blende(); d.setFuss({ x: LUKE_A.x - 1, z: LUKE_A.z, y: 0.1, h: -Math.PI / 2, lvl: 0 }) } } }
    return l.q < -8 ? { t: 'Nottreppe nach oben (G)', tu: () => rausFuss(naechste(l.s).i) } : null
  }
  const nimmMesh = (k: string, c: string): T.Group => vorrat.get(`${k}${c}`)?.pop() ?? d.makeCar(k, c)
  const legWeg = (f: Fz) => { d.scene.remove(f.m); autos.delete(f.n); f.sch.visible = false; schatten.push(f.sch); if (f.car.dmg < 5) { const a = ALLE.find((q) => q.n === f.n)!, k = `${a.kind}${a.color}`, l = vorrat.get(k); if (l) l.push(f.m); else vorrat.set(k, [f.m]) } }
  const verkehr = (dt: number) => {
    const me = d.ich(), l = lage(me.x, me.z), t = uhr(), weit = d.sparsam() ? 260 : 380, hind = d.andere().map((o) => ({ ...lage(o.x, o.z), v: o.v, dr: !!o.dr, ich: !!o.ich })); let neu = 0
    const jaeger = [...hind.filter((o) => o.dr), ...[...autos.values()].filter((o) => o.n >= 900 && o.los <= 0)]; hupt = false
    for (const o of hind) if (o.dr && o.ich && o.v > 15) for (const g of autos.values()) { const x = voraus(o.s, g.s); if (x > 3 && x < platzWeg(o.v - g.v) + 75 && Math.abs(g.q - o.q) < 2.6 && g.los <= 0) hupt = true }
    for (const a of ALLE) {
      let f = autos.get(a.n); const plan = planS(a, t), s = f ? f.s : plan, e = Math.abs(voraus(l.s, s)); if (e > weit + (f ? 60 : 0)) { if (f) legWeg(f); continue }
      if (!f) { if ((e < 150 && frisch <= 0) || neu++) continue; const m = nimmMesh(a.kind, a.color), st = d.statsFor(a.kind), sch = schatten.pop() ?? M().schatten(); m.visible = true; d.scene.add(m, sch); const p = ort(plan, SPUR(a.spur)); f = { n: a.n, m, st, s: plan, q: SPUR(a.spur), zu: SPUR(a.spur), wt: 0, v: a.v, lag: 0, los: 0, sch, war: voraus(l.s, plan), car: { x: p.x, z: p.z, h: p.h, v: a.v, y: p.y, lvl: BAHN, dmg: 0, steer: 0, slip: 0, fly: 0, total: 0, idx: 0, lap: 0, offroad: false, bump: 0, pull: 1, hold: 0, hit: 0, cool: 0 } as Car }; autos.set(a.n, f) }
      if (f.los > 0) { // Unfall: rollt aus, bleibt stehen und reiht sich erst wieder ein, wenn niemand hinsieht
        f.los -= dt; f.car = { ...f.car, v: f.car.v * Math.max(0, 1 - dt * 0.7), h: f.car.h + f.car.steer * dt }; f.car.steer *= Math.max(0, 1 - dt * 1.4); const x = f.car.x + Math.sin(f.car.h) * f.car.v * dt, z = f.car.z + Math.cos(f.car.h) * f.car.v * dt, w = lage(x, z), g = halte(w.s, w.q, { s: f.s, q: f.q }, 1.3), o = ort(g.s, g.q); f.car = { ...f.car, x: o.x, z: o.z, y: o.y }; f.s = g.s; f.q = g.q; f.v = f.car.v; if (f.los <= 0 && e < 200) f.los = 1; else if (f.los <= 0) legWeg(f)
      } else {
        let vor = 1e9, vv = a.v; const sehe = (S: number, q: number, v: number, L: number) => { const x = voraus(f!.s, S); if (x > 0.5 && x - L < vor && Math.abs(q - f!.q) < 2.1) { vor = x - L; vv = v } }
        for (const o of hind) sehe(o.s, o.q, o.v, 4.8); for (const o of autos.values()) if (o !== f) sehe(o.s, o.q, o.v, (o.st.len + f.st.len) / 2 + 0.6)
        
        // Langsames Auto voraus: auf die Spur daneben, wenn dort Platz ist; später zurück auf die eigene
        // Kommt von hinten ein Bohrfix-Kombi, machen alle die Spur frei und kommen erst danach zurück
        const eilig = a.n >= 900, kommt = (q: number) => !eilig && jaeger.some((o) => { const x = voraus(o.s, f!.s); return x > -6 && x < platzWeg(o.v - f!.v) + 25 && o.v > f!.v - 3 && Math.abs(o.q - q) < 2.3 }), weich = kommt(f.zu)
        const platz = (q: number) => { if (!weich && kommt(q)) return false; const z = (S: number, Q: number, v: number) => { const x = voraus(f!.s, S); return Math.abs(Q - q) < 2.3 && x > -14 - Math.max(0, v - f!.v) * 2.5 && x < 24 + Math.max(0, f!.v - v) * 1.8 }; for (const o of hind) if (z(o.s, o.q, o.v)) return false; for (const o of autos.values()) if (o !== f && (z(o.s, o.q, o.v) || z(o.s, o.zu, o.v))) return false; return true }
        if ((f.wt -= dt) <= 0 && Math.abs(f.q - f.zu) < 0.1) { f.wt = weich ? 0.1 : 0.35; if (weich) { const n = [f.zu - 4, f.zu + 4].find((q) => Math.abs(q) < 6.5 && !kommt(q) && platz(q)); if (n !== undefined) { f.zu = n; f.wt = 1 } } else if (vor < bremsWeg(a.v - vv) + (eilig ? 14 : 45) && vv < a.v - 4) { const n = [f.zu + 4, f.zu - 4].find((q) => Math.abs(q) < 6.5 && platz(q)); if (n !== undefined) { f.zu = n; f.wt = 1.2 } } else if (f.zu !== SPUR(a.spur)) { const n = f.zu + 4 * Math.sign(SPUR(a.spur) - f.zu); if (platz(n)) { f.zu = n; f.wt = 1.2 } } }
        const q0 = f.q, qv = (weich || eilig ? 4.6 : 3.2) * dt; f.q += Math.max(-qv, Math.min(qv, f.zu - f.q))
        if (eilig) { const an1 = vor < platzWeg(f.v - vv) + 30 || [...autos.values()].some((o) => o !== f && o.n < 900 && Math.abs(o.q - f!.q) < 3 && ((x) => x > 2 && x < 230)(voraus(f!.s, o.s))); tickGold(f.m, an1, false, performance.now(), 0.6); const x = voraus(f.s, l.s); if (!me.fuss && x > 8 && x < 235 && Math.abs(l.q - f.q) < 2.3 && f.v > me.v && performance.now() > gesagt) { gesagt = performance.now() + 45000; d.say('Lichthupe von hinten! Der Bohrfix-Kombi will vorbei.') } }
        const soll = vor < bremsWeg(f.v - vv) ? Math.max(0, Math.min(a.v, vor < 3 ? vv - 4 : vv)) : Math.min(a.v * 1.12, a.v + Math.max(0, f.lag) * 0.1); f.v += Math.max(-14 * dt, Math.min(4 * dt, soll - f.v)); f.s = mod(f.s + f.v * dt); f.lag = voraus(f.s, plan); if (Math.abs(f.lag) > 900) { legWeg(f); continue } if (f.lag < 0) f.s = plan
        const o = ort(f.s, f.q); f.car = { ...f.car, x: o.x, z: o.z, h: o.h + Math.atan2((f.q - q0) / Math.max(1e-3, dt), Math.max(6, f.v)), y: o.y, v: f.v, steer: 0 }
      }
      const w = voraus(l.s, f.s); if (!me.fuss && f.war > 0 && w <= 0 && f.war < 60 && me.v > f.v + 4) { const war = uFertig(ueber); uSichern(++ueber); if (!war && uFertig(ueber)) d.gewonnen(); else if (ueber % 25 === 0) d.say(uFertig(ueber) ? `${ueber} Autos überholt!` : `${ueber} von ${UEBERHOL_ZIEL} Autos überholt!`) } f.war = w
    }
  }
  const SPUR = (n: number) => [-6, -2, 2, 6][n]
  const runde = (dt: number, s: number, v: number) => { const x = voraus(sWar, s); sWar = s; if (Math.abs(x) < 60) strecke += x; void dt; if (strecke > LANG) { const z = uhr() - runde0; strecke -= LANG; runde0 = uhr(); const neu = !best || z < best; if (neu) { best = z; try { localStorage.setItem(KEY_R, z.toFixed(1)) } catch { /* egal */ } } d.say(`Runde in ${z.toFixed(1).replace('.', ',')} Sekunden${neu ? ' – deine Bestzeit!' : ` (Bestzeit ${best.toFixed(1).replace('.', ',')})`}`) } void v }
  /** Autos im Versteck kommen beim nächsten Mal wieder */
  const ablegen = () => { if (!geholt) return; const k = JSON.stringify(d.parkAutos().slice(0, STELLPLATZ.length)); if (k === abgelegt) return; abgelegt = k; try { localStorage.setItem(KEY_V, k) } catch { /* egal */ } }
  const holen = () => { if (geholt) return; geholt = true; try { const l = JSON.parse(localStorage.getItem(KEY_V) ?? '[]') as GeparktV[]; const da = d.parkAutos().length; if (Array.isArray(l) && !da) l.slice(0, STELLPLATZ.length).forEach((g, i) => { if (!g || typeof g.k !== 'string') return; const p = ort(VERSTECK.s + STELLPLATZ[i].u, STELLPLATZ[i].q); d.parke(g, p.x, p.z, p.h + Math.PI / 2, hoehe(VERSTECK.s)) }) } catch { /* neu */ } }
  return {
    an: () => an, aktion, hinweis: () => aktion()?.t ?? null, taste: () => { const a = aktion(); if (!a) return false; d.ton('open'); a.tu(); return true },
    /** steht jemand am Regal? */ amRegal: (x: number, z: number): 'versteck' | 'keller' | null => { const l = lok(x, z); return Math.hypot(l.u - REGAL.u, l.q - REGAL.q - 1) < 2.7 ? (imKeller(l.s, l.q) ? 'keller' : 'versteck') : null }, regal: (k: 'versteck' | 'keller') => { const H = k === 'keller' ? KELLER : VERSTECK, p = ort(H.s + REGAL.u, REGAL.q + 0.8); return { x: p.x, y: hoehe(H.s), z: p.z, h: p.h - Math.PI / 2 } },
    imVersteck: (x: number, z: number) => { const l = lage(x, z); return imVersteck(l.s, l.q) }, /** Unfall auf der Bahn: Der Rettungswagen holt einen oben am Tor ab */ notfall: () => { const p = d.ich(); if (!aufBahn(p.lvl)) return; const i = naechste(lage(p.x, p.z).s).i, a = ANSCHLUSS[i], o = torOrt(a, 3, 9); if (p.fuss) d.setFuss({ x: o.x, z: o.z, y: d.boden(o.x, o.z), h: a.h, lvl: 0 }); else d.setAuto({ x: o.x, z: o.z, y: d.boden(o.x, o.z), h: a.h, v: 0, lvl: 0, vy: 0 }) }, befreie: () => { const p = d.ich(); rausFuss(naechste(lage(p.x, p.z).s).i) },
    /** Zusammenstoß mit dem Verkehr (in jedem kleinen Fahrschritt) */
    stoss: (car: Car, st: CarStats): Car | null => { let c = car, ja = false; for (const f of autos.values()) { if (Math.abs(f.car.x - c.x) > 9 || Math.abs(f.car.z - c.z) > 9) continue; const vor = c, r = crash(vor, st, { x: f.car.x, z: f.car.z, h: f.car.h, v: f.v }, f.st, 0.5, 100, f.los > 5.7 ? 0 : 0.8); if (!r) continue; c = r; ja = true; const e = crash(f.car, f.st, { x: vor.x, z: vor.z, h: vor.h, v: vor.v, slip: vor.slip }, st, 0.5, 85, 0.6); if (e) { const l = lage(e.x, e.z), g = halte(l.s, l.q, { s: f.s, q: f.q }, 1.3), o = ort(g.s, g.q); f.car = { ...e, x: o.x, z: o.z, y: o.y, lvl: BAHN, steer: Math.max(-0.9, Math.min(0.9, (vor.v - f.v) * 0.04)) * (f.n % 2 ? 1 : -1) }; f.s = g.s; f.q = g.q } f.los = 6 } return ja ? c : null },
    /** Der eigene Bohrfix-Kombi gibt gerade von selbst Lichthupe */ hupt: () => an && hupt,
    verkehr: () => [...[...autos.values()].map((f) => ({ s: f.s, q: f.q, v: f.v })), ...d.andere().filter((o) => { const p = d.ich(); return Math.hypot(o.x - p.x, o.z - p.z) > 3 }).map((o) => { const l = lage(o.x, o.z); return { s: l.s, q: l.q, v: o.v } })],
    /** Verkehr in der Nähe, der jemanden zu Fuß umfahren kann */ nahe: (x: number, z: number) => [...autos.values()].filter((f) => Math.abs(f.car.x - x) < 9 && Math.abs(f.car.z - z) < 9).map((f) => ({ x: f.car.x, z: f.car.z, h: f.car.h, v: f.v, len: f.st.len, wid: f.st.wid, y: f.car.y })),
    /** Polizei fährt hinterher: durch dasselbe Tor hinein und wieder hinaus. false = normales Verhalten in der Stadt */
    polizei: (pb: BahnPolizei, i: number, z: { x: number; z: number; lvl: number; wk?: boolean; v: number }, sucht: boolean, dt: number, zuFussWeg: () => void, fahre: (inp: Input, dt: number) => void, alle: ReadonlyArray<BahnPolizei>): boolean => {
      const oben = !aufBahn(pb.car.lvl), zo = !aufBahn(z.lvl); if (oben && zo) return false; let m = timer.get(pb); if (!m) { m = { t: 0, fern: 0 }; timer.set(pb, m) }
      if (oben || zo) {
        if (pb.kind === 'heli' || pb.kind === 'tank' || pb.sn || pb.carGone) return !zo // Hubschrauber und Panzer warten oben
        void sucht; m.t += dt; if (m.t < 2.2 + i * 1.3) { if (pb.w || pb.men?.length) zuFussWeg(); if (!oben) { const l = lage(pb.car.x, pb.car.z); fahre(bahnJagd(pb.car, { s: l.s + 90, q: -2, v: 34 }, []), dt) } else fahre({ gas: false, brake: Math.abs(pb.car.v) > 0.5, left: false, right: false }, dt); return true }
        m.t = 0; if (pb.w || pb.men?.length) zuFussWeg()
        if (zo) { let a = ANSCHLUSS[0], b = Infinity; for (const q of ANSCHLUSS) { const e = Math.hypot(q.x - z.x, q.z - z.z); if (e < b) { b = e; a = q } } const p = torOrt(a, -3.5, 2 + (i % 3) * 1.5); pb.car = { ...pb.car, x: p.x, z: p.z, h: a.h, y: d.boden(p.x, p.z), v: 13, lvl: 0, vy: 0, steer: 0, slip: 0, dmg: 0, hold: 0 }; return true }
        const l = lage(z.x, z.z); let s = mod(l.s - 170 - i * 24), q = [2, -2, 6, -6][i % 4]; for (let k = 0; k < ANZ; k++) { const e = voraus(einS(k), l.s); if (e > 0 && e < 420) { s = mod(einS(k) + 16); q = -14.4 } } for (const o of alle) if (o !== pb && aufBahn(o.car.lvl)) { const w = lage(o.car.x, o.car.z); if (Math.abs(voraus(w.s, s)) < 9 && Math.abs(w.q - q) < 3) s = mod(s - 11) }
        const p = ort(s, q); pb.car = { ...pb.car, x: p.x, z: p.z, h: p.h, y: p.y, v: Math.max(38, Math.min(75, z.v)), lvl: BAHN, vy: 0, steer: 0, slip: 0, dmg: 0, hold: 0, fly: 0 }; return true
      }
      m.t = 0; const c = lage(pb.car.x, pb.car.z), l = lage(z.x, z.z), ds = voraus(c.s, l.s), drin = imVersteck(l.s, l.q)
      if (pb.w || pb.men?.length) return z.wk ? false : (zuFussWeg(), true)
      if (z.wk && !drin && Math.abs(ds) < 26) { if (pb.car.v < 5.5) return false; fahre({ gas: false, brake: true, left: false, right: false }, dt); return true }
      if (pb.car.dmg > 70) pb.car = { ...pb.car, dmg: 20 }
      const weg = [...[...autos.values()].map((f) => ({ s: f.s, q: f.q, v: f.v })), ...alle.filter((o) => o !== pb && !o.carGone && aufBahn(o.car.lvl)).map((o) => { const w = lage(o.car.x, o.car.z); return { s: w.s, q: w.q, v: o.car.v } })]
      if (drin) { fahre(bahnJagd(pb.car, { s: c.s + 120, q: [2, -2, 6, -6][i % 4], v: 30 }, weg, i % 2), dt); return true }
      m.fern = Math.abs(ds) > 420 ? m.fern + dt : 0; if (m.fern > 8 + i * 2) { m.fern = 0; const p = ort(l.s - 260 - i * 20, 2); pb.car = { ...pb.car, x: p.x, z: p.z, h: p.h, y: p.y, v: Math.max(40, z.v) } }
      fahre(bahnJagd(pb.car, { s: l.s, q: Math.max(-10, l.q), v: z.v }, weg, i % 2), dt); return true
    },
    /** Kamera bleibt in der Röhre */
    kamera: (c: T.Vector3) => { const l = lage(c.x, c.z), y0 = bahnY(c.x, c.z); const me = d.ich(), ml = lage(me.x, me.z), H = halleBei(ml.s, ml.q) ?? halleBei(l.s, l.q); if (H) { const u = Math.max(-H.a + 0.5, Math.min(H.a - 0.5, voraus(H.s, l.s))), o = ort(H.s + u, Math.min(-13.1, Math.max(-12.2 - VERSTECK.t, l.q))); c.set(o.x, Math.max(y0 + 0.4, Math.min(y0 + VERSTECK.h - 0.4, c.y)), o.z); return } const re = -rechts(l.s) + 0.7, q = Math.max(re, Math.min(LINKS - 0.7, l.q)); if (q !== l.q) { const o = ort(l.s, q); c.x = o.x; c.z = o.z } const m = (LINKS + re) / 2, w = (LINKS - re) / 2, k = Math.max(0, 1 - ((q - m) / w) ** 2); c.y = Math.max(y0 + 0.5, Math.min(y0 + 4.2 + Math.sqrt(k) * (DECKE - 5.1), c.y)) },
    karte: (g: CanvasRenderingContext2D, S: number, leute: ReadonlyArray<{ x: number; z: number; farbe: string }>) => {
      const me = d.ich(), l = lage(me.x, me.z), R = S / 2, r0 = R * 0.66, W = (s: number) => (s / LANG) * Math.PI * 2 - Math.PI / 2; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S); g.save(); g.beginPath(); g.arc(R, R, R - 3, 0, 7); g.fillStyle = 'rgba(8,12,24,.88)'; g.fill(); g.lineWidth = 9; g.strokeStyle = '#4b5563'; g.beginPath(); g.arc(R, R, r0, 0, 7); g.stroke(); g.lineWidth = 2; g.strokeStyle = '#e5e7eb'; g.setLineDash([5, 6]); g.stroke(); g.setLineDash([])
      const n = naechste(l.s), punkt = (s: number, r: number, f: string, dick: number) => { g.fillStyle = f; g.beginPath(); g.arc(R + Math.cos(W(s)) * r, R + Math.sin(W(s)) * r, dick, 0, 7); g.fill() }; for (let i = 0; i < ANZ; i++) punkt(ausS(i), r0 + 13, ANSCHLUSS[i].farbe, i === n.i ? 7 : 4.5); punkt(VERSTECK.s, r0 + 12, '#9dff3f', 4); for (const p of leute) punkt(lage(p.x, p.z).s, r0, p.farbe, 5); punkt(l.s, r0, '#000', 8); punkt(l.s, r0, '#22d3ee', 6)
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(S * 0.062)}px system-ui, sans-serif`; g.fillText('Nächste Ausfahrt', R, R - S * 0.09); g.fillStyle = ANSCHLUSS[n.i].farbe; const w = ANSCHLUSS[n.i].name.split(/ und | (?=Falk)/); let px = Math.round(S * 0.078); do { g.font = `800 ${px}px system-ui, sans-serif`; px-- } while (px > 7 && w.some((t) => g.measureText(t).width > r0 * 1.75)); w.forEach((t, k) => g.fillText(t, R, R + k * S * 0.08)); g.fillStyle = '#fff'; g.fillText(`${Math.round(n.d / 10) * 10} m`, R, R + (w.length + 0.25) * S * 0.085); g.restore()
    },
    tick: (dt: number, sec: number) => {
      const me = d.ich(), a = d.auto(); an = aufBahn(me.lvl) && nahBahn(me.x, me.z); sperre = Math.max(0, sperre - dt)
      // Tore in der Stadt: nur bauen, was in der Nähe ist
      if ((torT -= dt) <= 0) { torT = 0.6; ANSCHLUSS.forEach((q, i) => { const e = an ? 1e9 : Math.hypot(q.x - me.x, q.z - me.z), g = tore.get(i); if (e < 420 && !g) { const n = M().tor(q, i, d.boden); n.userData.neu = true; n.userData.fern = [q.x, q.z, 440]; d.scene.add(n); tore.set(i, n); n.updateMatrixWorld(true) } else if (e > 520 && g) { M().weg(g); tore.delete(i) } }) }
      if (aufBahn(me.lvl) && !an) { const y = d.boden(me.x, me.z); if (me.fuss) d.setFuss({ x: me.x, z: me.z, y, h: me.h, lvl: 0 }); else d.setAuto({ lvl: 0, y }) } // Rettung, Gefängnis: wieder an der Oberfläche
      if (!an && a && !a.flug && sperre <= 0 && aufStrasse(a.car, d.boden)) { const i = einfahrt(a.car.x, a.car.z); if (i >= 0) { rauf(i, a.car.v); return } }
      if (!an) frisch = 1.2; else frisch -= dt
      if (!an) { if (teile.size) { for (const g of teile.values()) M().weg(g); teile.clear() } for (const f of [...autos.values()]) legWeg(f); for (const m of fremd) m.visible = false; d.hud(null); d.ueberholt(null); torStand.auf = false; hinT = -1; return }
      const l = lage(me.x, me.z)
      if (a && sperre <= 0) { const i = ausfahrt(l.s, l.q); if (i >= 0) { raus(i, a.car.v); return } }
      // Strecke: drei Stücke voraus und zurück, je Bild höchstens eines neu
      { const m = stueckVon(me.x, me.z), w = d.sparsam() ? 2 : 3, soll = new Set<number>(); for (let k = 0; k <= w; k++) { soll.add((m + k) % STUECKE); if (k < w) soll.add((m - k + STUECKE) % STUECKE) } let n = 0; for (const i of soll) if (!teile.has(i) && (n++ < 1 || teile.size < 3)) { const g = M().stueck(i); g.userData.neu = true; d.scene.add(g); g.updateMatrixWorld(true); teile.set(i, g) } for (const [i, g] of teile) if (!soll.has(i)) { M().weg(g); teile.delete(i) } }
      M().tick(sec); verkehr(dt); if (a) runde(dt, l.s, a.car.v)
      // Geheimtor: geht für den Besitzer von selbst auf, wenn er langsam davor ist
      const u = voraus(VERSTECK.s, l.s), nah = Math.abs(u) < 42 && (imVersteck(l.s, l.q) ? l.q > -24 : l.q < 1); tor += ((nah ? 1 : 0) - tor) * Math.min(1, dt * 3.2); if (Math.abs(tor - (nah ? 1 : 0)) < 0.004) tor = nah ? 1 : 0; torStand.auf = tor > 0.8; M().geheim(tor)
      d.ueberholt(me.fuss || uFertig(ueber) ? null : ueber)
      { const n = naechste(l.s); d.hud(!me.fuss && n.d < 700 ? { name: ANSCHLUSS[n.i].name, farbe: ANSCHLUSS[n.i].farbe, d: Math.max(0, Math.round(n.d / 20) * 20) } : null) }
      if (Math.abs(u) < 420) { holen(); if (u < 0 && u > -330 && hinT !== letzte && !me.fuss) { hinT = letzte; d.say('In 300 Metern ist rechts dein Versteck. Halte vor dem Schild „Betriebsraum“, dann geht die Wand auf.') } } if ((sichT += dt) > 3) { sichT = 0; ablegen() }
      // Schatten unter allen Autos
      for (const f of autos.values()) { f.m.position.set(f.car.x, f.car.y ?? 0, f.car.z); f.m.rotation.set(-bahnNick(f.car.x, f.car.z, f.car.h), f.car.h, 0, 'YXZ'); f.sch.visible = true; f.sch.position.set(f.car.x, (f.car.y ?? 0) + 0.05, f.car.z); f.sch.rotation.set(0, f.car.h, 0); f.sch.scale.set(f.st.wid * 1.75, 1, f.st.len * 1.3); drehe(f.m, f.v, dt) }
      { const l2 = d.andere(); while (fremd.length < l2.length) { const m = M().schatten(); d.scene.add(m); fremd.push(m) } fremd.forEach((m, i) => { const o = l2[i]; m.visible = !!o; if (o) { m.position.set(o.x, o.y + 0.05, o.z); m.rotation.y = o.h; m.scale.set(o.wid * 1.75, 1, o.len * 1.3) } }) }
      laenge = autos.size
    },
    dev: () => ({ an, autos: laenge, teile: [...teile.keys()], tore: [...tore.keys()], tor, best, ueber, runde: strecke, rauf, raus, lage: () => { const p = d.ich(); return lage(p.x, p.z) }, ort, VERSTECK, einS, wagen: () => [...autos.values()].map((f) => [f.s, f.q, f.v, f.los, f.car.dmg]), bau: (i: number) => { const t = performance.now(), g = M().stueck(i), z = performance.now() - t; let n = 0; g.traverse((o) => { const q = (o as T.Mesh).geometry; if (q) n += q.getAttribute('position').count }); M().weg(g); return [Math.round(z), n] }, los: [...autos.values()].filter((f) => f.los > 0).length }),
    dispose: () => { ablegen(); for (const g of [...teile.values(), ...tore.values()]) mesh?.weg(g); for (const f of autos.values()) { d.scene.remove(f.m, f.sch) } d.scene.remove(...fremd); mesh?.dispose(); setStatisch([], 'autobahn'); torStand.auf = false },
  }
}
const aufStrasse = (c: Car, b: (x: number, z: number) => number) => (c.lvl ?? 0) === 0 && (c.y ?? 0) < b(c.x, c.z) + 2
const drehe = (m: T.Group, v: number, dt: number) => { for (const w of (m.userData.wheels as T.Object3D[] | undefined) ?? []) { for (const r of w.children) r.rotation.x = (r.rotation.x + (v * dt) / 0.34) % (Math.PI * 2) } }
