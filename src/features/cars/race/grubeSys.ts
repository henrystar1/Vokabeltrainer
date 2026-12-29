import type * as T from 'three'
import { baueLaden, makeHandZeug } from './werkzeugMesh'
import { LADEN, extra, zeug, zeugStand } from './werkzeug'
import { kerben } from './grubeFels'
import type { EinsatzUi } from './einsatzSys'
import { AIR, ERZE, GESTEIN, GR, art, dauer, ecke, entpacke, erzVon, gStand, grabbar, grubeBoden, naechstes, packe, zi, zielZelle } from './grube'
import { baueGrube } from './grubeMesh'
type THREE = typeof T
/** Ablauf in der Erzgrube: Zelle anvisieren, herausbohren, Erz einsammeln, an der Waage verkaufen. Fortschritt und Rucksack bleiben auf dem Gerät gespeichert. */
export interface GrubeDeps {
  THREE: THREE; scene: T.Scene; ich: () => { x: number; y: number; z: number; h: number; sp: number; lvl: number; fuss: boolean; ok: boolean; /** Blick: Richtung und Neigung */ yaw: number; pitch: number }; setFuss: (p: { x?: number; y?: number; z?: number; h?: number; lvl?: number }) => void
  /** Graben-Knopf gehalten */ halten: () => boolean; say: (t: string) => void; ton: (k: 'pick' | 'open' | 'jam' | 'crash' | 'bohren' | 'meissel', d: number) => void; staub: (x: number, y: number, z: number, n: number, gross?: boolean) => void; funken: (x: number, y: number, z: number, n: number) => void; wackeln: (n: number) => void
  /** Erz verkauft (Wert in Coins) */ zahle: (wert: number) => void; blende: () => void; frei: () => void; /** erster Verkauf: Auftrag erledigt */ fertig: () => void
  /** Berta im Bergladen */ figur: () => T.Group; pose: (m: T.Group, ph: number, sp: number) => void; laden: () => void
}
const KEY = 'vt-grube', MIN = 100, MAX = 600
export function makeGrube(d: GrubeDeps) {
  const { THREE } = d; let sack: Record<number, number> = {}; const platz = () => extra('rucksack')
  try { const q = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { f?: unknown; w?: unknown; s?: unknown }; gStand.feld = Math.max(1, Math.floor(Number(q.f) || 1)); gStand.weg = typeof q.w === 'string' ? entpacke(q.w) : new Set(); if (q.s && typeof q.s === 'object') for (const [k, v] of Object.entries(q.s)) if (erzVon(Number(k)) && Number(v) > 0) sack[Number(k)] = Math.min(80, Math.floor(Number(v))) } catch { /* neu anfangen */ } gStand.g = null
  const bau = baueGrube(THREE, d.scene), werk = makeHandZeug(THREE), bude = baueLaden(THREE, d.scene), berta = d.figur(); berta.position.set(LADEN.x0 + 1.1, 0.12, LADEN.z); berta.rotation.y = -Math.PI / 2; d.scene.add(berta)
  let bohrt = 0, ort = { x: 0, y: 0, z: 0, t: 0 }, soll = 1, z: { i: number; j: number; k: number } | null = null, tonT = 0, war = false, speicherT = 0, spurT = 0, spur: { x: number; y: number; z: number; d: number; t: number } | null = null, rest = new Map<number, number>(), resetT = -1e9
  const zahl = () => Object.values(sack).reduce((a, b) => a + b, 0), wert = () => Object.entries(sack).reduce((a, [k, n]) => a + (erzVon(Number(k))?.wert ?? 0) * n, 0)
  const speichern = () => { try { localStorage.setItem(KEY, JSON.stringify({ f: gStand.feld, w: packe(gStand.weg), s: sack })) } catch { /* egal */ } }
  const innen = () => d.ich().lvl === -4, drin = () => { const p = d.ich(); return p.lvl === -4 && p.x > GR.x0 }
  const ziel = () => { const p = d.ich(); return drin() && p.fuss && p.ok ? zielZelle(p.x, p.y + 1.45, p.z, p.yaw, p.pitch) : null }
  const anWaage = () => { const p = d.ich(); return innen() && Math.abs(p.y) < 0.5 && Math.hypot(p.x - bau.waage.x, p.z - bau.waage.z) < 1.9 }
  const fertig = (c: { i: number; j: number; k: number }, t: number, weiter = false) => {
    const n = zi(c.i, c.j, c.k), e = ecke(c.i, c.j, c.k), m = GR.c / 2, p = d.ich(); gStand.weg.add(n); if (gStand.g) gStand.g[n] = AIR; rest.delete(n); kerben.delete(n); bau.neu(c.i, c.j, c.k); d.ton('crash', 14); d.wackeln(0.35); d.staub(e.x + m, e.y + m, e.z + m, 7, true); const erz = erzVon(t); speicherT = 2; bau.brocken(e.x + m, e.y + m, e.z + m, 14, Math.min(p.y, grubeBoden(e.x + m, e.z + m, e.y + 0.3)), t === 1 ? 0x84644a : t === 3 ? 0x8a6f6c : 0x7a7c84); if (erz) bau.brocken(e.x + m, e.y + m, e.z + m, 6, Math.min(p.y, grubeBoden(e.x + m, e.z + m, e.y + 0.3)), erz.farbe)
    // Der Diamantbohrer bricht gleich noch die Zelle dahinter heraus
    if (!weiter && zeug().tief) { const v = [e.x + m - p.x, e.y + m - p.y - 1.2, e.z + m - p.z], a = v.map(Math.abs), q = a[0] >= a[1] && a[0] >= a[2] ? 0 : a[1] >= a[2] ? 1 : 2, r = [0, 0, 0]; r[q] = Math.sign(v[q]); const o = { i: c.i + r[0], j: c.j + r[1], k: c.k + r[2] }, u = art(o.i, o.j, o.k); if (grabbar(u) && !(q === 1 && r[1] < 0)) fertig(o, u, true) }
    if (erz) { if (zahl() >= platz()) d.say(`Dein Rucksack ist voll (${platz()}). Bring das Erz zur Waage am Eingang oder in den Bergladen.`); else { sack[t] = (sack[t] ?? 0) + 1; d.ton('pick', 0); d.funken(e.x + m, e.y + m, e.z + m, 16); d.say(`${erz.name}! ${erz.wert} Coins wert. Im Rucksack: ${zahl()} von ${platz()}.`) } }
    // Hohlraum dahinter?
    if ([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, q]) => { const N = zi(c.i + a, c.j + b, c.k + q); return art(c.i + a, c.j + b, c.k + q) === AIR && !gStand.weg.has(N) && c.i + a > 3 })) d.say('Da ist ein Hohlraum! Schau dich um.')
  }
  const los = () => { const q = ziel(); if (!q) return false; if (!grabbar(q.t)) { d.say('Das ist Urgestein. Hier kommt kein Werkzeug durch.'); d.ton('jam', 0); return true } if (bohrt <= 0) { const n = zi(q.i, q.j, q.k); z = { i: q.i, j: q.j, k: q.k }; soll = dauer(q.t) * zeug().faktor; bohrt = soll * (rest.get(n) ?? 1); if (!kerben.has(n)) { kerben.set(n, { x: q.x, y: q.y, z: q.z, r: 0 }); if (kerben.size > 14) { const [a, b] = kerben.entries().next().value!; kerben.delete(a); rest.delete(a); bau.rund(b.x, b.y, b.z, 1.4) } } } return true }
  const verkauf = () => { const w = wert(); if (!w) { d.say('Die Waage ist leer. Hol erst Erz aus dem Berg!'); return } if (w < MIN) { d.say(`Dein Erz ist ${w} Coins wert. Die Waage nimmt erst ab ${MIN} Coins etwas an.`); d.ton('jam', 0); return }
    // höchstens 600 Coins auf einmal: die wertvollsten Stücke zuerst
    let s = 0; for (const e of [...ERZE].reverse()) while ((sack[e.t] ?? 0) > 0 && s + e.wert <= MAX) { sack[e.t]--; s += e.wert } speichern(); d.ton('open', 0); d.zahle(s); d.fertig() }
  const neuesFeld = () => { resetT = -1e9; rest = new Map(); kerben.clear(); bohrt = 0; const drinnen = innen(); gStand.feld++; gStand.weg = new Set(); gStand.g = null; bau.alles(); speichern(); if (drinnen) { d.blende(); d.setFuss({ x: GR.x0 + 3, y: 0, z: GR.z, h: Math.PI / 2, lvl: -4 }) } d.say(`Neues Grubenfeld ${gStand.feld}! Der Fels ist unberührt, und die Adern liegen woanders. Werkzeug und Erz hast du noch.`) }
  const nachOben = (t: string) => { d.blende(); bohrt = 0; d.setFuss({ x: GR.x0 + 3, y: 0, z: GR.z, h: -Math.PI / 2, lvl: -4 }); d.say(t) }
  const anTafel = () => { const p = d.ich(); return innen() && p.x > GR.x0 - 5 && p.x < GR.x0 - 1 && p.z < GR.z - 1 && Math.abs(p.y) < 0.5 }
  const aktion = (): { t: string; tu: () => void } | null => {
    const p = d.ich(); if (p.fuss && p.ok && p.lvl === 0 && p.y < 2 && Math.hypot(p.x - LADEN.vx, p.z - LADEN.vz) < 2.7) return { t: 'Im Bergladen einkaufen (G)', tu: d.laden }
    if (!p.fuss || !p.ok || p.lvl !== -4 || bohrt > 0) return null
    if (anWaage()) return { t: zahl() ? `Erz verkaufen: ${wert()} Coins (G)` : 'Erz wiegen und verkaufen (G)', tu: verkauf }
    if (anTafel() && gStand.weg.size) { const ja = performance.now() - resetT < 5000; return { t: ja ? 'Wirklich zurücksetzen? (G)' : 'Erzgrube zurücksetzen (G)', tu: () => { if (ja) neuesFeld(); else { resetT = performance.now(); d.say('Noch einmal drücken: Alle Gänge sind dann zu. Werkzeug und Erz behältst du.') } } } }
    const q = ziel(); return q ? { t: grabbar(q.t) ? `${erzVon(q.t)?.name ?? GESTEIN[q.t]} abbauen (G)` : 'Urgestein', tu: () => { los() } } : null
  }
  const tick = (dt: number) => {
    const p = d.ich(), da = p.lvl === -4; if (!da) werk.aus(); bau.tick(dt); { const e = Math.hypot(p.x - LADEN.x, p.z - LADEN.z); berta.visible = e < 120; if (e < 60) { d.pose(berta, performance.now() / 900, 0.04); if (e < 9) berta.rotation.y = Math.atan2(p.x - berta.position.x, p.z - berta.position.z) } } bau.zeige(da || (Math.hypot(p.x - GR.x0, p.z - GR.z) < 130 && p.y < 30)); if (speicherT > 0) { speicherT -= dt; if (speicherT <= 0) speichern() }
    if (da !== war) { war = da; if (da) { d.frei(); d.say(zeugStand.s.besitz.length > 1 ? 'Glück auf! Schau auf den Fels und halte den Schlag-Knopf oder drück G.' : 'Glück auf! Du hast Hammer und Meißel. Schau auf den Fels und halte den Schlag-Knopf oder drück G. Besseres Werkzeug gibt es im Bergladen draußen.') } else { bohrt = 0; speichern() } }
    const c = Math.cos(p.pitch), dx = Math.sin(p.yaw) * c, dy = Math.sin(p.pitch), dz = Math.cos(p.yaw) * c; bau.lampe(p.x + Math.sin(p.h) * 0.2, p.y + 1.72, p.z + Math.cos(p.h) * 0.2, dx, dy, dz, da ? extra('lampe') : 0.25)
    if (!da) { bau.ziel(null, 0, 0); return }
    if (bohrt <= 0 && d.halten() && drin()) los(); const q = bohrt > 0 && z ? null : ziel(), r = bohrt > 0 && z ? z : q && grabbar(q.t) ? q : null
    if (r) { const e = ecke(r.i, r.j, r.k), m = GR.c / 2; bau.ziel({ x: e.x + m, y: e.y + m, z: e.z + m }, erzVon(art(r.i, r.j, r.k))?.farbe ?? 0xffc860, bohrt > 0 ? 0.35 : 0.6) } else bau.ziel(null, 0, 0)
    if (bohrt > 0 && z) {
      const e = ecke(z.i, z.j, z.k), m = GR.c / 2, X = e.x + m, Y = e.y + m, Z = e.z + m, t = art(z.i, z.j, z.k); if (t === AIR || Math.hypot(X - p.x, Y - p.y - 1.2, Z - p.z) > 5.4 || !p.ok) { bohrt = 0; return }
      const nr = zi(z.i, z.j, z.k), kb = kerben.get(nr), masch = zeug().maschine; bohrt -= dt; rest.set(nr, Math.max(0, bohrt / soll)); if (masch) { tonT -= dt; if (tonT <= 0) { tonT = 0.085; d.ton('bohren', 0) } d.wackeln(0.05) } { const st = Math.floor((1 - bohrt / soll) * 5); if (kb && st > 0 && bohrt > 0 && kb.r !== 0.35 + st * 0.2) { kb.r = 0.35 + st * 0.2; bau.rund(kb.x, kb.y, kb.z, kb.r + 0.7) } } const L = Math.hypot(X - p.x, Y - p.y - 1.2, Z - p.z) || 1, k = Math.max(0.6, L - 1.3) / L, sx = p.x + (X - p.x) * k, sy = p.y + 1.2 + (Y - p.y - 1.2) * k, sz = p.z + (Z - p.z) * k
      ort = { x: kb?.x ?? sx, y: kb?.y ?? sy, z: kb?.z ?? sz, t }; if (masch) { if (Math.random() < dt * 24) d.staub(sx, sy, sz, 1); if (Math.random() < dt * (t === 3 ? 22 : 9)) d.funken(sx, sy, sz, 2) }
      if (bohrt <= 0) fertig(z, t)
    }
    spurT -= dt; if (spurT <= 0) { spurT = 0.5; spur = null; for (const t of extra('spuer') ? [16, 15, 14] : [14]) { const s = naechstes(p.x, p.y, p.z, t); if (s && (!spur || s.d < spur.d)) spur = { ...s, t } } }
    if (p.y < grubeBoden(p.x, p.z, p.y) - 6 || p.y < -21) d.setFuss({ y: grubeBoden(p.x, p.z, 0) })
  }
  /** Werkzeug in den Händen, zeigt auf den Fels. Hammer und Hacke schlagen im Takt. */
  const haltung = (m: T.Group) => {
    const p = d.ich(); if (p.lvl !== -4) { werk.aus(); return } const an = bohrt > 0, n = an && z ? Math.max(-0.8, Math.min(0.9, Math.atan2(ecke(z.i, z.j, z.k).y + 1.2 - p.y - 1.2, 1.6))) : 0
    if (werk.halte(m, an, n)) { d.ton('meissel', 0); d.wackeln(0.08); d.funken(ort.x, ort.y, ort.z, ort.t === 3 || ort.t >= 10 ? 5 : 2); d.staub(ort.x, ort.y, ort.z, 1); bau.brocken(ort.x, ort.y, ort.z, 2, Math.min(p.y, ort.y), erzVon(ort.t)?.farbe ?? 0x8a847c) }
  }
  const ui = (): EinsatzUi | null => {
    const p = d.ich(); if (p.lvl !== -4 || !p.fuss) return null; const s = spur, e = erzVon(s?.t ?? 14)!; let wo = 'nichts mehr in diesem Feld'
    if (s) { const w = Math.atan2(Math.sin(Math.atan2(s.x - p.x, s.z - p.z) - p.yaw), Math.cos(Math.atan2(s.x - p.x, s.z - p.z) - p.yaw)), dh = s.y - p.y - 1; wo = `${Math.round(s.d)} m ${Math.abs(w) < 0.5 ? 'vor dir' : Math.abs(w) > 2.6 ? 'hinter dir' : w > 0 ? 'links' : 'rechts'}${dh > 1.6 ? ', weiter oben' : dh < -1.6 ? ', weiter unten' : ''}` }
    return { titel: `Erzgrube, Feld ${gStand.feld} · ${zeug().name}`, frage: false, rest: 0, frei: true, funk: `Spürgerät ${e.name}: ${wo}`, stand: Math.round((zahl() / platz()) * 100), schritte: [{ t: `Rucksack ${zahl()}/${platz()}: ${ERZE.filter((q) => sack[q.t]).map((q) => `${sack[q.t]}× ${q.name}`).join(', ') || 'leer'}`, ok: false, jetzt: false }, { t: wert() >= MIN ? `Verkauf an der Waage: ${wert()} Coins` : `Waage ab ${MIN} Coins, du hast ${wert()}`, ok: wert() >= MIN, jetzt: wert() >= MIN }] }
  }
  return { tick, haltung, ui, zurueck: neuesFeld, erzWert: wert, /** Erz im Bergladen eintauschen: liefert den Wert */ tausche: () => { const w = wert(); sack = {}; speichern(); return w }, hinweis: () => aktion()?.t ?? null, taste: () => { const a = aktion(); if (!a) return false; a.tu(); return true }, im: () => innen(), traegt: () => innen(), bohrt: () => bohrt > 0, stop: () => { if (d.ich().x > GR.x0 + 9 || Math.abs(d.ich().y) > 1) nachOben('Die Seilwinde hat dich zurück zum Eingang gezogen.') }, stand: () => ({ sack, weg: gStand.weg.size, feld: gStand.feld, spur, bohrt, z }), gib: (t: number, n: number) => { sack[t] = n }, alles: () => bau.alles(), dispose: () => { speichern(); werk.aus(); bude.dispose(); d.scene.remove(berta); bau.dispose() } }
}
