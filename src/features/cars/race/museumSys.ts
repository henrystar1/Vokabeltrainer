import type * as T from 'three'
import { HEHLER, type Bld } from './city'
import { INFOS, MU, MU_LASER, MU_MAX, MU_TRAGEN, MU_WALLS, RUNDE, RUNDEN, SICHT, STIFTE, STROM_AUS, STUECKE, WINKEL, laserTreffer, laserV, leseStand, muMerge, neuStand, raumVon, sieht, wertVon, type MuStand } from './museum'
import type { MuseumFx } from './museumMesh'
import { inZone, newNeedle, type Needle } from './timing'
type THREE = typeof T
type G = T.Group

/** Ablauf des Museumsraubs. Der Stand des Hauses (Strom, Gitter, fehlende Stücke) gilt für alle in der Stadt, die eingesteckte Beute nur für einen selbst. */
export interface MuseumDeps {
  THREE: THREE; scene: T.Scene; b: Bld; fx: MuseumFx; /** Gitter als Hindernis */ tor: { h: number } | undefined
  ich: () => { x: number; y: number; z: number; h: number; v: number; fuss: boolean; /** darf handeln (nicht k. o., nicht im Gefängnis) */ ok: boolean; /** hat gerade geschossen */ waffe: boolean }
  wache: (i: number) => G; pose: (m: G, ph: number, sp: number, zielt: boolean) => void
  frei: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => boolean
  schuss: (x: number, y: number, z: number, dist: number) => void; stromschlag: () => void
  say: (t: string) => void; ton: (k: 'alarm' | 'pick' | 'glass' | 'jam' | 'open' | 'punch', dist?: number) => void; schlag: () => void; umfallen: (m: G, w: { x: number; y: number; z: number; h: number }) => void
  /** Fahndung auslösen */ fahndung: () => void; /** Coins vom Hehler */ lohn: (v: number) => void; sende: (s: MuStand) => void
}
interface Mann { m: G; kegel: T.Mesh; u: number; v: number; h: number; ph: number; ziel: number; warte: number; sieht: number; heiss: number; hp: number; aus: boolean }
const wrap = (a: number): number => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }
type Tat = { a: 'kasten' } | { a: 'stueck'; i: number } | { a: 'info'; i: number }

export function makeMuseum(d: MuseumDeps) {
  const { THREE, b, fx } = d, torH = d.tor?.h ?? 0, F = 0.3
  let st: MuStand | null = null, beute: number[] = [], heiss = false, fertig = false, nadel: Needle | null = null, stifte = 0, fehl = 0, offen = 0, cd = 0, lastV: number | null = null, lastT = 0, stromT = 0, schussCd = 0, tonT = 0, gesendet = '', sendeT = 0, torK = 0, warn = false, alarmGesehen = false, hinweis = false, drin = false
  const men: Array<Mann | null> = RUNDEN.map(() => null)
  const kegelG = new THREE.CircleGeometry(SICHT, 20, Math.PI / 2 - WINKEL, WINKEL * 2).rotateX(-Math.PI / 2).rotateY(Math.PI)
  const pos = (p: { x: number; z: number }) => ({ u: p.x - b.x, v: p.z - b.z }), stand = (): MuStand => (st ??= neuStand(Date.now()))
  const zeige = () => STUECKE.forEach((_, i) => fx.stueck(i, st && st.weg & (1 << i) ? 'weg' : offen & (1 << i) ? 'offen' : 'da'))
  const weg = (q: Mann) => { d.scene.remove(q.m); d.scene.remove(q.kegel) }
  const leute = () => { men.forEach((q, i) => { if (q) weg(q); men[i] = null }) }
  const neu = () => { st = null; offen = 0; stifte = 0; fehl = 0; nadel = null; heiss = false; alarmGesehen = false; leute(); zeige() }
  const stromAus = () => !!st && Date.now() < st.aus
  const alarm = (t: string) => { const s = stand(); if (!s.alarm) { s.alarm = Date.now(); d.say(t) } alarmGesehen = true; if (beute.length || heiss) d.fahndung() }
  const verlieren = (t: string) => { if (beute.length) d.say(t); beute = []; heiss = false; nadel = null }
  const nah = (): Tat | null => {
    const p = d.ich(); if (!p.fuss || !p.ok || p.y > 2.6) return null
    const { u, v } = pos(p), raum = raumVon(u, v); if (!raum) return null
    if (raum === 'technik' && Math.hypot(u - MU.kasten.u, v - MU.kasten.v + 0.6) < 2 && !stand().auf) return { a: 'kasten' }
    let i = -1, bd = 2.2; STUECKE.forEach((q, k) => { if (q.raum !== raum || (st && st.weg & (1 << k))) return; const e = Math.hypot(q.u - u, q.v - v); if (e < bd) { bd = e; i = k } }); if (i >= 0) return { a: 'stueck', i }
    const k = INFOS.findIndex((q) => Math.hypot(q.u - u, q.v - v) < q.r); return k >= 0 ? { a: 'info', i: k } : null
  }
  const tickMann = (dt: number, i: number, me: { u: number; v: number; y: number; x: number; z: number } | null, verdacht: boolean, zeigen: boolean): void => {
    const R = RUNDEN[i]; let q = men[i]
    if (!q) { const m = d.wache(i), kegel = new THREE.Mesh(kegelG, new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })); q = men[i] = { m, kegel, u: R[0][0], v: R[0][1], h: 0, ph: 0, ziel: 1, warte: 0, sieht: 0, heiss: 0, hp: 12, aus: false }; d.scene.add(m, kegel) }
    q.kegel.visible = zeigen && !q.aus; if (q.aus) return
    let sp = 0; const da = me && me.y < 3 && sieht(q, me.u, me.v) && d.frei(b.x + q.u, 1.6, b.z + q.v, me.x, me.y + 1.2, me.z)
    if (st?.alarm && me && me.y < 3 && raumVon(me.u, me.v) && (beute.length || heiss)) q.heiss = Math.max(q.heiss, 0.01)
    if (q.heiss) {
      q.heiss += dt; const a = me ? Math.atan2(me.u - q.u, me.v - q.v) : q.h, D = me ? Math.hypot(me.u - q.u, me.v - q.v) : 99, frei = !!me && D < 26 && d.frei(b.x + q.u, 1.6, b.z + q.v, me.x, me.y + 1.2, me.z)
      if (q.heiss > 2.2 && !st?.alarm) alarm('Die Wache hat Alarm geschlagen!')
      if (frei) { q.h += wrap(a - q.h) * Math.min(1, dt * 7); if (schussCd <= 0 && q.heiss > 0.8) { schussCd = 0.55 + Math.random() * 0.5; d.schuss(b.x + q.u + Math.sin(q.h) * 0.7, F + 1.35, b.z + q.v + Math.cos(q.h) * 0.7, D) } }
      if (!me || !raumVon(me.u, me.v)) { if (q.heiss > 12) q.heiss = 0 }
    } else {
      if (da && verdacht) { q.sieht += dt * (Math.hypot(me!.u - q.u, me!.v - q.v) < 4 ? 2 : 1); if (q.sieht > 0.75) { q.heiss = 0.01; heiss = true; d.say('Eine Wache hat dich gesehen! Schalte sie aus, bevor sie Alarm schlägt.') } } else q.sieht = Math.max(0, q.sieht - dt * 0.7)
      if (da && verdacht) q.h += wrap(Math.atan2(me!.u - q.u, me!.v - q.v) - q.h) * Math.min(1, dt * 4)
      else if (q.warte > 0) { q.warte -= dt; q.h += Math.sin(q.warte * 2.2) * dt * 0.9 }
      else { const z = R[q.ziel], a = Math.atan2(z[0] - q.u, z[1] - q.v), e = Math.hypot(z[0] - q.u, z[1] - q.v), dh = wrap(a - q.h); q.h += dh * Math.min(1, dt * 3.4); if (Math.abs(dh) < 0.7) { sp = 1.25; q.u += Math.sin(a) * Math.min(e, sp * dt); q.v += Math.cos(a) * Math.min(e, sp * dt) } if (e < 0.2) { q.ziel = (q.ziel + 1) % R.length; q.warte = 1.4 } }
    }
    q.ph += sp * dt * 2.4; q.m.position.set(b.x + q.u, F, b.z + q.v); q.m.rotation.set(0, q.h, 0); d.pose(q.m, q.ph, sp, q.heiss > 0)
    q.kegel.position.set(b.x + q.u, F + 0.03, b.z + q.v); q.kegel.rotation.y = q.h; const k = q.kegel.material as T.MeshBasicMaterial; k.color.set(q.heiss ? 0xff3322 : q.sieht > 0 ? 0xff8a1a : 0xffc21f); k.opacity = q.heiss ? 0.42 : 0.3
  }
  const umlegen = (q: Mann) => { if (q.aus) return; q.aus = true; q.kegel.visible = false; heiss = true; d.ton('punch'); d.umfallen(q.m, { x: q.m.position.x, y: F, z: q.m.position.z, h: q.h }); d.say('Wache ausgeschaltet.') }
  zeige()
  return {
    tick(dt: number) {
      const now = Date.now(), p = d.ich(), { u, v } = pos(p), D = Math.hypot(u, v), nahe = D < 130; fx.group.visible = D < 520
      if (st && now - st.at > RUNDE && D > 70) neu()
      cd -= dt; schussCd -= dt
      const raum = p.fuss && p.y < 4 ? raumVon(u, v) : ''
      if (!raum && !beute.length && D > 45) heiss = false
      if (d.tor) d.tor.h = st?.auf ? 0 : torH
      if (!p.ok && (beute.length || heiss)) verlieren('Deine Beute aus dem Museum ist weg.')
      if (nahe) {
        torK += ((st?.auf ? 1 : 0) - torK) * Math.min(1, dt * 2.2); fx.gitter(torK); const blink = !!st?.alarm && now - st.alarm < 120000 && now % 700 < 350; fx.lampe(blink)
        MU_LASER.forEach((_, i) => fx.laser(i, laserV(i, now), !stromAus() && D < 60))
        const verdacht = beute.length > 0 || heiss || p.waffe || raum === 'technik' || raum === 'kammer', me = p.ok && p.fuss ? { u, v, y: p.y, x: p.x, z: p.z } : null
        if (D < 75) RUNDEN.forEach((_, i) => tickMann(dt, i, me, verdacht, D < 45)); else leute()
        if (st?.alarm && now - st.alarm < 60000 && now - tonT > 1100 && D < 90) { tonT = now; d.ton('alarm', D) }
      }
      if (st?.alarm && !alarmGesehen) { alarmGesehen = true; if (beute.length) d.fahndung() }
      if (st && st.aus > now && st.aus - now < 10000 && raum === 'kammer' && !warn) { warn = true; d.say('Noch 10 Sekunden, dann gehen die Laser wieder an!') } else if (!stromAus()) warn = false
      // Laser: quer durch die Schatzkammer
      if (raum === 'kammer' && p.ok && p.y < 1.45) { if (lastV !== null && !stromAus() && now > stromT && laserTreffer(lastV, v, lastT, now) >= 0) { stromT = now + 1200; heiss = true; d.stromschlag(); d.ton('alarm'); alarm('Laser berührt – Alarm!') } lastV = v; lastT = now } else lastV = null
      if (nadel) { nadel = { ...nadel, t: nadel.t + dt }; if (nah()?.a !== 'kasten') nadel = null }
      if (raum && !hinweis) { hinweis = true; d.say(st && now - st.at > RUNDE * 0.5 && st.weg ? 'Das Museum wurde ausgeraubt und wird gerade neu bestückt.' : 'Willkommen im Stadtmuseum! Schau dich um – oder schalte im Technikraum die Laser aus.') }
      // Schranke an der Tür: mit Beute piept es
      if (drin && !raum && beute.length && p.fuss && p.ok) { if (!st?.alarm) alarm('Die Schranke am Ausgang piept – Alarm! Bring die Beute zum Hehler.'); else { d.fahndung(); d.say('Raus hier! Bring die Beute zum Hehler.') } }
      drin = !!raum
      if (beute.length && Math.abs(p.x - HEHLER.cx) < 42 && Math.abs(p.z - HEHLER.cz) < 42 && p.y < 2.5 && (p.fuss || Math.abs(p.v) < 6)) { const w = wertVon(beute); beute = []; heiss = false; fertig = true; d.lohn(w) }
      if (st && nahe) { const k = JSON.stringify(st); if ((k !== gesendet && now - sendeT > 250) || now - sendeT > 6000) { gesendet = k; sendeT = now; d.sende(st) } }
    },
    empfang(p: Record<string, unknown>) { const q = leseStand(p, Date.now()); if (!q) return; if (st && Math.abs(st.at - q.at) > RUNDE) return; const alt = st?.weg ?? 0; st = muMerge(st, q); if (st.weg !== alt) zeige() },
    hinweis(): string | null {
      const q = nah(); if (!q) return null
      if (q.a === 'info') return `${INFOS[q.i].name} ansehen (G)`
      if (q.a === 'kasten') return nadel ? 'Jetzt! (G)' : 'Laser und Gitter abschalten (G)'
      const s = STUECKE[q.i]; return beute.length >= MU_TRAGEN ? 'Mehr kannst du nicht tragen' : s.glas && !(offen & (1 << q.i)) ? `${s.name}: Glas einschlagen (G)` : `${s.name} nehmen: ${s.wert} Coins (G)`
    },
    taste(): boolean {
      const q = nah(); if (!q) return false
      if (q.a === 'info') { d.say(INFOS[q.i].text); return true }
      if (cd > 0) return true
      if (q.a === 'kasten') {
        heiss = true
        if (!nadel) { nadel = newNeedle(0.22, 0.65); d.say('Drück G, wenn der Zeiger im grünen Feld ist.') }
        else if (inZone(nadel)) { stifte++; d.ton('pick'); if (stifte >= STIFTE) { nadel = null; const s = stand(); s.auf = true; s.aus = Date.now() + STROM_AUS; d.ton('open'); d.say('Strom weg! Das Gitter ist offen, die Laser sind 60 Sekunden aus.') } else nadel = newNeedle(0.22, 0.65 + stifte * 0.15) }
        else { fehl++; d.ton('jam'); nadel = newNeedle(0.22, 0.65 + stifte * 0.15); if (fehl >= 3 && !st?.alarm) alarm('Zu oft daneben – Alarm!') }
        return true
      }
      if (beute.length >= MU_TRAGEN) { d.say('Mehr kannst du nicht tragen. Raus hier!'); return true }
      const s = STUECKE[q.i], bit = 1 << q.i; heiss = true; fertig = false
      if (s.glas && !(offen & bit)) { offen |= bit; cd = 0.35; d.ton('glass'); d.schlag(); zeige(); men.forEach((m) => { if (m && !m.aus && raumVon(m.u, m.v) === s.raum) m.heiss = Math.max(m.heiss, 0.01) }); if (s.raum !== 'kammer' || !stromAus()) alarm('Glasbruch! Der Alarm geht los.'); else stand(); return true }
      cd = 0.7; stand().weg |= bit; beute.push(q.i); d.ton('pick'); zeige(); d.say(beute.length >= MU_TRAGEN ? 'Voll bepackt! Raus aus dem Museum und ab zum Hehler.' : `${s.name} eingesteckt: +${s.wert} Coins.`); return true
    },
    /** Wachen als Ziele für Schüsse */
    ziele: () => men.flatMap((q) => (q && !q.aus ? [{ x: q.m.position.x, y: 1.25, z: q.m.position.z, r: 0.8, hit: (n: number) => { q.hp -= n; heiss = true; if (q.hp <= 0) umlegen(q); else q.heiss = Math.max(q.heiss, 0.01) } }] : [])),
    /** Faustschlag: ahnungslose Wachen fallen sofort um */
    faust(x: number, z: number, h: number, n: number): boolean { const q = men.find((m) => m && !m.aus && Math.hypot(m.m.position.x - x, m.m.position.z - z) < 2.5 && Math.abs(wrap(Math.atan2(m.m.position.x - x, m.m.position.z - z) - h)) < 1.2); if (!q) return false; q.hp -= q.heiss ? n : 99; if (q.hp <= 0) umlegen(q); else { q.heiss = Math.max(q.heiss, 0.01); heiss = true; d.say('Treffer! Noch einmal!') } return true },
    nadel: () => nadel,
    ui(): { icon: string; text: string; val: number | null; info?: string } | null {
      const p = d.ich(), { u, v } = pos(p), r = raumVon(u, v)
      if (beute.length) return { icon: '🏛️', text: !r ? 'Bring die Beute zum Hehler' : beute.length >= MU_TRAGEN ? 'Raus aus dem Museum' : `Beute ${beute.length} von ${MU_TRAGEN}`, val: wertVon(beute) }
      if (!heiss || !r) return null
      return { icon: '🏛️', text: stromAus() ? `Laser aus: noch ${Math.ceil((st!.aus - Date.now()) / 1000)} s` : st?.auf ? 'Pass auf die Laser auf' : r === 'technik' ? `Schaltkasten (${stifte} von ${STIFTE})` : 'Zum Technikraum hinten in der Mitte', val: null, info: `bis ${MU_MAX.toLocaleString('de-DE')} Coins` }
    },
    ziel: (): { x: number; z: number } | null => (beute.length ? (raumVon(pos(d.ich()).u, pos(d.ich()).v) ? null : HEHLER.land) : null),
    auftrag: () => ({ loot: beute.length, auf: !!st?.auf, fertig }),
    auftragNeu() { fertig = false },
    im: () => beute.length > 0, stand: () => ({ st, beute, heiss, men: men.map((q) => q && { u: q.u, v: q.v, h: q.h, heiss: q.heiss, aus: q.aus }) }), waende: MU_WALLS,
    drop() { leute() },
  }
}
