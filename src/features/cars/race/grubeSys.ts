import type * as T from 'three'
import { baueHammer } from './mineMesh'
import { reach } from './gunMesh'
import type { EinsatzUi } from './einsatzSys'
import { AIR, ERZE, GESTEIN, GR, art, dauer, ecke, entpacke, erzVon, gStand, grabbar, grubeBoden, naechstes, packe, zi, zielZelle } from './grube'
import { baueGrube } from './grubeMesh'
type THREE = typeof T
/** Ablauf in der Erzgrube: Zelle anvisieren, herausbohren, Erz einsammeln, an der Waage verkaufen. Fortschritt und Rucksack bleiben auf dem Gerät gespeichert. */
export interface GrubeDeps {
  THREE: THREE; scene: T.Scene; ich: () => { x: number; y: number; z: number; h: number; sp: number; lvl: number; fuss: boolean; ok: boolean; /** Blick: Richtung und Neigung */ yaw: number; pitch: number }; setFuss: (p: { x?: number; y?: number; z?: number; h?: number; lvl?: number }) => void
  /** Graben-Knopf gehalten */ halten: () => boolean; say: (t: string) => void; ton: (k: 'pick' | 'open' | 'jam' | 'crash' | 'bohren', d: number) => void; staub: (x: number, y: number, z: number, n: number, gross?: boolean) => void; funken: (x: number, y: number, z: number, n: number) => void; wackeln: (n: number) => void
  /** Erz verkauft (Wert in Coins) */ zahle: (wert: number) => void; blende: () => void; frei: () => void; /** erster Verkauf: Auftrag erledigt */ fertig: () => void
}
const KEY = 'vt-grube', PLATZ = 40, MIN = 100, MAX = 600
export function makeGrube(d: GrubeDeps) {
  const { THREE } = d; let sack: Record<number, number> = {}; const gesucht = 14
  try { const q = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { f?: unknown; w?: unknown; s?: unknown }; gStand.feld = Math.max(1, Math.floor(Number(q.f) || 1)); gStand.weg = typeof q.w === 'string' ? entpacke(q.w) : new Set(); if (q.s && typeof q.s === 'object') for (const [k, v] of Object.entries(q.s)) if (erzVon(Number(k)) && Number(v) > 0) sack[Number(k)] = Math.min(PLATZ, Math.floor(Number(v))) } catch { /* neu anfangen */ } gStand.g = null
  const bau = baueGrube(THREE, d.scene), werk = baueHammer(THREE); werk.g.visible = false
  let bohrt = 0, soll = 1, z: { i: number; j: number; k: number } | null = null, tonT = 0, war = false, speicherT = 0, spurT = 0, spur: { x: number; y: number; z: number; d: number } | null = null
  const zahl = () => Object.values(sack).reduce((a, b) => a + b, 0), wert = () => Object.entries(sack).reduce((a, [k, n]) => a + (erzVon(Number(k))?.wert ?? 0) * n, 0)
  const speichern = () => { try { localStorage.setItem(KEY, JSON.stringify({ f: gStand.feld, w: packe(gStand.weg), s: sack })) } catch { /* egal */ } }
  const innen = () => d.ich().lvl === -4, drin = () => { const p = d.ich(); return p.lvl === -4 && p.x > GR.x0 }
  const ziel = () => { const p = d.ich(); return drin() && p.fuss && p.ok ? zielZelle(p.x, p.y + 1.45, p.z, p.yaw, p.pitch) : null }
  const anWaage = () => { const p = d.ich(); return innen() && Math.abs(p.y) < 0.5 && Math.hypot(p.x - bau.waage.x, p.z - bau.waage.z) < 1.9 }
  const fertig = (c: { i: number; j: number; k: number }, t: number) => {
    const n = zi(c.i, c.j, c.k), e = ecke(c.i, c.j, c.k), m = GR.c / 2; gStand.weg.add(n); if (gStand.g) gStand.g[n] = AIR; bau.neu(c.i, c.j, c.k); d.ton('crash', 14); d.wackeln(0.35); d.staub(e.x + m, e.y + m, e.z + m, 7, true); const erz = erzVon(t); speicherT = 2
    if (erz) { if (zahl() >= PLATZ) d.say(`Dein Rucksack ist voll (${PLATZ}). Bring das Erz zur Waage am Eingang.`); else { sack[t] = (sack[t] ?? 0) + 1; d.ton('pick', 0); d.funken(e.x + m, e.y + m, e.z + m, 16); d.say(`${erz.name}! ${erz.wert} Coins wert. Im Rucksack: ${zahl()} von ${PLATZ}.`) } }
    // Hohlraum dahinter?
    if ([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, q]) => { const N = zi(c.i + a, c.j + b, c.k + q); return art(c.i + a, c.j + b, c.k + q) === AIR && !gStand.weg.has(N) && c.i + a > 3 })) d.say('Da ist ein Hohlraum! Schau dich um.')
  }
  const los = () => { const q = ziel(); if (!q) return false; if (!grabbar(q.t)) { d.say('Das ist Urgestein. Hier kommt kein Bohrer durch.'); d.ton('jam', 0); return true } if (bohrt <= 0) { z = { i: q.i, j: q.j, k: q.k }; soll = bohrt = dauer(q.t) } return true }
  const verkauf = () => { const w = wert(); if (!w) { d.say('Die Waage ist leer. Hol erst Erz aus dem Berg!'); return } if (w < MIN) { d.say(`Dein Erz ist ${w} Coins wert. Die Waage nimmt erst ab ${MIN} Coins etwas an.`); d.ton('jam', 0); return }
    // höchstens 600 Coins auf einmal: die wertvollsten Stücke zuerst
    let s = 0; for (const e of [...ERZE].reverse()) while ((sack[e.t] ?? 0) > 0 && s + e.wert <= MAX) { sack[e.t]--; s += e.wert } speichern(); d.ton('open', 0); d.zahle(s); d.fertig() }
  const neuesFeld = () => { gStand.feld++; gStand.weg = new Set(); gStand.g = null; bau.alles(); speichern(); d.blende(); d.setFuss({ x: GR.x0 + 3, y: 0, z: GR.z, h: Math.PI / 2, lvl: -4 }); d.say(`Neues Grubenfeld ${gStand.feld}! Der Fels ist unberührt, und die Adern liegen woanders.`) }
  const nachOben = (t: string) => { d.blende(); bohrt = 0; d.setFuss({ x: GR.x0 + 3, y: 0, z: GR.z, h: -Math.PI / 2, lvl: -4 }); d.say(t) }
  const anTafel = () => { const p = d.ich(); return innen() && p.x > GR.x0 - 5 && p.x < GR.x0 - 1 && p.z < GR.z - 1 && Math.abs(p.y) < 0.5 }
  const aktion = (): { t: string; tu: () => void } | null => {
    const p = d.ich(); if (!p.fuss || !p.ok || p.lvl !== -4 || bohrt > 0) return null
    if (anWaage()) return { t: zahl() ? `Erz verkaufen: ${wert()} Coins (G)` : 'Erz wiegen und verkaufen (G)', tu: verkauf }
    if (anTafel() && gStand.weg.size > 150) return { t: 'Neues Grubenfeld öffnen (G)', tu: neuesFeld }
    const q = ziel(); return q ? { t: grabbar(q.t) ? `${erzVon(q.t)?.name ?? GESTEIN[q.t]} herausbohren (G)` : 'Urgestein', tu: () => { los() } } : null
  }
  const tick = (dt: number) => {
    const p = d.ich(), da = p.lvl === -4; werk.g.visible = false; bau.zeige(da || (Math.hypot(p.x - GR.x0, p.z - GR.z) < 130 && p.y < 30)); if (speicherT > 0) { speicherT -= dt; if (speicherT <= 0) speichern() }
    if (da !== war) { war = da; if (da) { d.frei(); d.say('Glück auf! Schau auf den Fels und bohr mit G oder dem Schlag-Knopf: nach vorn, zur Seite, nach oben oder unten.') } else { bohrt = 0; speichern() } }
    const c = Math.cos(p.pitch), dx = Math.sin(p.yaw) * c, dy = Math.sin(p.pitch), dz = Math.cos(p.yaw) * c; bau.lampe(p.x + Math.sin(p.h) * 0.2, p.y + 1.72, p.z + Math.cos(p.h) * 0.2, dx, dy, dz, da ? 1 : 0.25)
    bau.risse.visible = false; if (!da) { bau.rahmen.visible = false; return }
    if (bohrt <= 0 && d.halten() && drin()) los(); const q = bohrt > 0 && z ? null : ziel(), r = bohrt > 0 && z ? z : q && grabbar(q.t) ? q : null
    bau.rahmen.visible = !!r; if (r) { const e = ecke(r.i, r.j, r.k), m = GR.c / 2; bau.rahmen.position.set(e.x + m, e.y + m, e.z + m); (bau.rahmen.material as T.LineBasicMaterial).color.setHex(erzVon(art(r.i, r.j, r.k))?.farbe ?? 0xffd24a) }
    if (bohrt > 0 && z) {
      const e = ecke(z.i, z.j, z.k), m = GR.c / 2, X = e.x + m, Y = e.y + m, Z = e.z + m, t = art(z.i, z.j, z.k); if (t === AIR || Math.hypot(X - p.x, Y - p.y - 1.2, Z - p.z) > 5.4 || !p.ok) { bohrt = 0; return }
      bohrt -= dt; tonT -= dt; if (tonT <= 0) { tonT = 0.085; d.ton('bohren', 0) } d.wackeln(0.05); const L = Math.hypot(X - p.x, Y - p.y - 1.2, Z - p.z) || 1, k = Math.max(0.6, L - 1.3) / L, sx = p.x + (X - p.x) * k, sy = p.y + 1.2 + (Y - p.y - 1.2) * k, sz = p.z + (Z - p.z) * k
      if (Math.random() < dt * 24) d.staub(sx, sy, sz, 1); if (Math.random() < dt * (t === 3 ? 22 : 9)) d.funken(sx, sy, sz, 2)
      bau.risse.visible = true; bau.risse.position.set(sx, sy, sz); bau.risse.lookAt(p.x, p.y + 1.5, p.z); bau.risse.scale.setScalar(0.35 + 0.9 * (1 - bohrt / soll)); if (bohrt <= 0) fertig(z, t)
    }
    spurT -= dt; if (spurT <= 0) { spurT = 0.5; spur = naechstes(p.x, p.y, p.z, gesucht) }
    if (p.y < grubeBoden(p.x, p.z, p.y) - 6 || p.y < -21) d.setFuss({ y: grubeBoden(p.x, p.z, 0) })
  }
  /** Schlagbohrer in den Händen, zeigt auf den Fels */
  const haltung = (m: T.Group) => {
    const p = d.ich(), inner = (m.children[0] as T.Group | undefined) ?? m, u = m.userData as { armL?: T.Object3D; armR?: T.Object3D; elbowL?: T.Object3D; elbowR?: T.Object3D }; if (p.lvl !== -4 || !u.armL || !u.armR) { werk.g.visible = false; return } if (werk.g.parent !== inner) inner.add(werk.g)
    const an = bohrt > 0, t = performance.now() / 1000, r = an ? Math.sin(t * 95) * 0.012 : 0, n = an && z ? Math.max(-0.8, Math.min(0.9, Math.atan2(ecke(z.i, z.j, z.k).y + 1.2 - p.y - 1.2, 1.6))) : 0; werk.g.visible = true; werk.g.position.set(-0.1, an ? 1.16 + r * 0.5 + n * 0.12 : 0.98, an ? 0.34 + r : 0.26); werk.g.rotation.set(an ? -n : 0.55, an ? 0.04 : 0.5, 0, 'YXZ'); werk.meissel.position.z = 0.76 + (an ? 0.035 * Math.sin(t * 120) : 0); werk.meissel.rotation.z = an ? t * 30 : 0
    const v = (x: number, y: number, q: number) => new THREE.Vector3(x, y, q).applyEuler(werk.g.rotation).add(werk.g.position); reach(u.armR as T.Object3D, u.elbowR as T.Object3D, v(0, 0, -0.03), -1); reach(u.armL as T.Object3D, u.elbowL as T.Object3D, v(0.15, 0.045, 0.56), 1); (m.userData as { ik?: boolean }).ik = true
  }
  const ui = (): EinsatzUi | null => {
    const p = d.ich(); if (p.lvl !== -4 || !p.fuss) return null; const e = erzVon(gesucht)!, s = spur; let wo = 'nichts mehr in diesem Feld'
    if (s) { const w = Math.atan2(Math.sin(Math.atan2(s.x - p.x, s.z - p.z) - p.yaw), Math.cos(Math.atan2(s.x - p.x, s.z - p.z) - p.yaw)), dh = s.y - p.y - 1; wo = `${Math.round(s.d)} m ${Math.abs(w) < 0.5 ? 'vor dir' : Math.abs(w) > 2.6 ? 'hinter dir' : w > 0 ? 'links' : 'rechts'}${dh > 1.6 ? ', weiter oben' : dh < -1.6 ? ', weiter unten' : ''}` }
    return { titel: `Erzgrube, Feld ${gStand.feld}`, frage: false, rest: 0, frei: true, funk: `Spürgerät ${e.name}: ${wo}`, stand: Math.round((zahl() / PLATZ) * 100), schritte: [{ t: `Rucksack ${zahl()}/${PLATZ}: ${ERZE.filter((q) => sack[q.t]).map((q) => `${sack[q.t]}× ${q.name}`).join(', ') || 'leer'}`, ok: false, jetzt: false }, { t: wert() >= MIN ? `Verkauf an der Waage: ${wert()} Coins` : `Waage ab ${MIN} Coins, du hast ${wert()}`, ok: wert() >= MIN, jetzt: wert() >= MIN }] }
  }
  return { tick, haltung, ui, hinweis: () => aktion()?.t ?? null, taste: () => { const a = aktion(); if (!a) return false; a.tu(); return true }, im: () => innen(), traegt: () => innen(), bohrt: () => bohrt > 0, stop: () => { if (d.ich().x > GR.x0 + 9 || Math.abs(d.ich().y) > 1) nachOben('Die Seilwinde hat dich zurück zum Eingang gezogen.') }, stand: () => ({ sack, weg: gStand.weg.size, feld: gStand.feld, spur, bohrt, z }), gib: (t: number, n: number) => { sack[t] = n }, dispose: () => { speichern(); bau.dispose() } }
}
