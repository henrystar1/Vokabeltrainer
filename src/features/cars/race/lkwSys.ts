import type * as T from 'three'
import type { EinsatzUi } from './einsatzSys'
import { SHIPS } from './port'
import { TRUCKS, truckPose, truckWeg } from './portBots'
import { ZOLLHOF } from './hafen'
import { baueKiste, baueLkw, lkwTuer, lkwZug, type Kiste } from './sattel'
type THREE = typeof T
type G = T.Group
/** Lkw im Frachthafen: übernehmen, wegfahren, Container aufbrechen, Ware herausholen und bei Kalle verkaufen. */
export const WARE: ReadonlyArray<{ name: string; wert: number }> = [{ name: 'Fernseher', wert: 90 }, { name: 'Karton Handys', wert: 140 }, { name: 'Turnschuhe', wert: 55 }, { name: 'Spielkonsole', wert: 80 }, { name: 'Kaffeesäcke', wert: 40 }, { name: 'Werkzeugkoffer', wert: 50 }, { name: 'Gitarre', wert: 65 }, { name: 'Uhren', wert: 170 }, { name: 'Plüschtiere', wert: 25 }, { name: 'E-Scooter', wert: 95 }]
export const TRAGEN = 6, NEU_VOLL = 15 * 60000, WEG = 10 * 60000
const zahl = (s: string): number => [...s].reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 11)
/** Inhalt eines Containers: für alle gleich, wechselt mit der Füllung */
export const inhalt = (id: string, n: number): number[] => Array.from({ length: 3 + (zahl(id + n) % 4) }, (_, i) => zahl(`${id}|${n}|${i}`) % WARE.length)
/** Jeder Lkw hat eine eigene Farbe, daran erkennen ihn alle Geräte */
export const LKW_FARBEN = ['#1f5fae', '#b3261e', '#2f7d46', '#d9dde2', '#5b3a8c', '#c77a12', '#15707a', '#8a2f55', '#3a4654', '#a88f1d', '#7a4a2a']
export interface LkwDeps {
  THREE: THREE; scene: T.Scene; ich: () => { x: number; y: number; z: number; h: number; fuss: boolean; ok: boolean; v: number }
  /** alle fahrbaren Lkw, die gerade gezeichnet werden */ wagen: () => Array<{ m: G; x: number; z: number; h: number; v: number }>
  nimm: (p: { x: number; z: number; h: number }, farbe: string) => void
  figur: () => G; pose: (m: G, ph: number, sp: number) => void; say: (s: string) => void; ton: (k: 'jam' | 'open' | 'pick' | 'bruch', d: number) => void; funken: (x: number, y: number, z: number, n: number) => void; stern: () => void; lohn: (c: number) => void; senden: (p: Record<string, unknown>) => void
}
interface Quelle { key: string; farbe: string; x: number; z: number; h: number; steht?: G }
export function makeLkw(d: LkwDeps) {
  const root = new d.THREE.Group(); root.name = 'Lkw-Hof'; root.userData.fern = [ZOLLHOF.x, ZOLLHOF.z, 420]; d.scene.add(root)
  /** genommene Lkw: Schlüssel → wieder da um */ const weg = new Map<string, number>(), offen = new Map<string, { am: number; weg: number }>()
  const box = ZOLLHOF.kisten.map((q, i) => { const k = baueKiste(d.THREE, `zoll${i}`); k.g.position.set(q.x, 0.05, q.z); root.add(k.g); return { id: `zoll${i}`, k, auf: 0, x: q.x, z: q.z - 6, h: Math.PI } })
  const stand: Quelle[] = ZOLLHOF.lkw.map((q, i) => { const farbe = LKW_FARBEN[9 + i], g = baueLkw(d.THREE, farbe); g.position.set(q.x, 0.05, q.z); g.rotation.y = q.h; root.add(g); return { key: `s${i}`, farbe, x: q.x, z: q.z, h: q.h, steht: g } })
  const kalle = d.figur(); kalle.position.set(ZOLLHOF.kalle.x, 0.05, ZOLLHOF.kalle.z); kalle.rotation.y = ZOLLHOF.kalle.h; root.add(kalle)
  const sack: number[] = []; let bricht: { id: string; t: number } | null = null, uhr = 0
  const key = (s: string, i: number) => `${s}${i}`, isWeg = (k: string) => (weg.get(k) ?? 0) > Date.now()
  truckWeg.f = (s, i) => isWeg(key(s, i))
  const stufe = () => Math.floor(Date.now() / NEU_VOLL), st = (id: string) => { const o = offen.get(id); if (o && Date.now() - o.am > NEU_VOLL) { offen.delete(id); return undefined } return o }
  const rest = (id: string): number[] => { const o = st(id), l = inhalt(id, o ? Math.floor(o.am / NEU_VOLL) : stufe()); return o ? l.slice(o.weg) : l }
  const wert = () => sack.reduce((s, i) => s + WARE[i].wert, 0)
  const quelle = (): Quelle | null => {
    const p = d.ich(); if (!p.fuss || !p.ok || p.x < 700 || p.y > 2) return null; const l: Quelle[] = stand.filter((q) => !isWeg(q.key))
    SHIPS.forEach((s, n) => { if (Math.abs(p.z - s.z) < 230) for (let i = 0; i < TRUCKS; i++) if (!isWeg(key(s.id, i))) { const t = truckPose(s, i, Date.now() / 1000); l.push({ key: key(s.id, i), farbe: LKW_FARBEN[n * 3 + i], x: t.x + Math.sin(t.h) * 1.9, z: t.z + Math.cos(t.h) * 1.9, h: t.h }) } })
    return l.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < 4.6) ?? null
  }
  /** Türen in Reichweite: Container im Zollhof und auf allen Lkw */
  const tuer = (): { id: string; x: number; y: number; z: number } | null => {
    const p = d.ich(); if (!p.fuss || !p.ok) return null; const nah = (x: number, z: number) => Math.hypot(x - p.x, z - p.z) < 3
    for (const b of box) if (nah(b.x, b.z - 0.8)) return { id: b.id, x: b.x, y: 1.4, z: b.z }
    const l = d.wagen().filter((w) => Math.abs(w.v) < 1).map((w) => ({ id: w.m.userData.lkwFarbe as string, ...lkwTuer(w.x, w.z, w.h, (w.m.userData.gelenk as G).rotation.y) })); for (const q of stand) if (!isWeg(q.key)) l.push({ id: q.farbe, ...lkwTuer(q.x, q.z, q.h, 0) })
    for (const q of l) if (nah(q.x + Math.sin(q.h) * 0.8, q.z + Math.cos(q.h) * 0.8)) return { id: q.id, x: q.x, y: 2.4, z: q.z }
    return null
  }
  const anKalle = () => { const p = d.ich(); return p.fuss && p.ok && Math.hypot(p.x - ZOLLHOF.kalle.x, p.z - ZOLLHOF.kalle.z) < 2.8 }
  const nehmen = (q: Quelle) => { weg.set(q.key, Date.now() + WEG); d.senden({ k: 'l', q: q.key }); offen.delete(q.farbe); d.ton('open', 0); d.nimm(q, q.farbe); d.stern(); d.say('Du hast den Lkw! Fahr ihn an eine ruhige Stelle und brich hinten den Container auf.') }
  const aktion = (): { t: string; tu: () => void } | null => {
    if (bricht) return null
    if (anKalle()) return sack.length ? { t: `Ware an Kalle verkaufen: ${wert()} Coins (G)`, tu: () => { const w = wert(); if (w < 100) { d.say('Kalle: „Unter 100 Coins lohnt sich das nicht. Bring mehr mit.“'); return } sack.length = 0; d.ton('pick', 0); d.say('Kalle: „Gute Ware! Das Geld ist unterwegs.“'); d.lohn(Math.min(600, w)) } } : { t: 'Mit Kalle reden (G)', tu: () => d.say('Kalle: „Brich im Hafen Container auf oder schnapp dir einen Lkw. Ich kaufe alles, was du bringst.“') }
    const t = tuer(); if (t) { const o = st(t.id); if (!o) return { t: 'Container aufbrechen (G)', tu: () => { bricht = { id: t.id, t: 0 }; d.ton('jam', 0) } }; const r = rest(t.id); if (r.length) return sack.length >= TRAGEN ? { t: `Hände voll: ${wert()} Coins bei Kalle im Zollhof`, tu: () => d.say('Mehr kannst du nicht tragen. Bring die Ware zu Kalle in den Zollhof.') } : { t: `${WARE[r[0]].name} herausnehmen (G)`, tu: () => { sack.push(r[0]); o.weg++; d.senden({ k: 'l', o: t.id, n: o.weg }); d.ton('pick', 0); d.say(`${WARE[r[0]].name} (${WARE[r[0]].wert} Coins). Du trägst ${sack.length} von ${TRAGEN}.`) } } }
    const q = quelle(); return q ? { t: 'Lkw übernehmen (G)', tu: () => nehmen(q) } : null
  }
  return {
    hinweis: () => aktion()?.t ?? null, taste: () => { const a = aktion(); if (!a) return false; a.tu(); return true },
    /** Einsteigen mit X */ einstieg: () => { const q = quelle(); if (!q) return false; nehmen(q); return true },
    tick: (dt: number, sek: number) => {
      const p = d.ich(); uhr += dt
      if (bricht) { const t = tuer(); if (!t || t.id !== bricht.id) bricht = null; else { const a = Math.floor(bricht.t * 3); bricht.t += dt; if (Math.floor(bricht.t * 3) !== a) { d.funken(t.x, t.y, t.z, 6); d.ton('jam', 0) } if (bricht.t > 3) { offen.set(t.id, { am: Date.now(), weg: 0 }); d.senden({ k: 'l', o: t.id, n: 0 }); d.ton('bruch', 0); d.stern(); d.say('Der Container ist offen! Nimm die Sachen einzeln heraus.'); bricht = null } } }
      const zeig = (k: Kiste, id: string, u: { auf?: number }) => { const z = st(id) ? 1 : 0; u.auf = (u.auf ?? 0) + (z - (u.auf ?? 0)) * Math.min(1, dt * 4); k.setz(u.auf, rest(id).length) }
      for (const w of d.wagen()) { const u = w.m.userData; (u.gelenk as G).rotation.y = lkwZug(u, w.x, w.z, w.h); zeig(u.kiste as Kiste, u.lkwFarbe as string, u) }
      if (Math.hypot(p.x - ZOLLHOF.x, p.z - ZOLLHOF.z) > 420) return
      for (const b of box) zeig(b.k, b.id, b); for (const q of stand) { q.steht!.visible = !isWeg(q.key); if (q.steht!.visible) zeig(q.steht!.userData.kiste as Kiste, q.farbe, q.steht!.userData) }
      if (Math.hypot(p.x - ZOLLHOF.kalle.x, p.z - ZOLLHOF.kalle.z) < 90) { d.pose(kalle, sek, 0); kalle.rotation.y = Math.hypot(p.x - kalle.position.x, p.z - kalle.position.z) < 9 ? Math.atan2(p.x - kalle.position.x, p.z - kalle.position.z) : ZOLLHOF.kalle.h }
    },
    push: (x: number, z: number, r: number) => { for (const q of stand) if (!isWeg(q.key)) for (let k = 3; k > -13; k -= 2) { const dx = x - q.x - Math.sin(q.h) * k, dz = z - q.z - Math.cos(q.h) * k, e = Math.hypot(dx, dz); if (e < 1.4 + r && e > 1e-3) return { nx: dx / e, nz: dz / e, depth: 1.4 + r - e } } return null },
    empfang: (m: Record<string, unknown>) => { if (typeof m.q === 'string' && m.q.length < 12) weg.set(m.q, Date.now() + WEG); if (typeof m.o === 'string' && m.o.length < 12 && offen.size < 60) { const n = Math.max(0, Math.min(9, Number(m.n) || 0)), o = st(m.o); if (o) o.weg = Math.max(o.weg, n); else offen.set(m.o, { am: Date.now(), weg: n }) } },
    ui: (): EinsatzUi | null => (bricht ? { titel: 'Container aufbrechen', frage: false, rest: 0, funk: 'Bleib an der Tür stehen.', schritte: [], stand: Math.round((bricht.t / 3) * 100) } : sack.length ? { titel: 'Ware aus dem Hafen', frage: false, rest: 0, funk: `${sack.length} von ${TRAGEN} Teilen, ${wert()} Coins. Kalle im Zollhof kauft sie.`, schritte: [], stand: Math.round((sack.length / TRAGEN) * 100) } : null),
    /** Tasche nach dem Tod */ geben: () => sack.splice(0), nehmen: (l: number[]) => { sack.push(...l.filter((i) => WARE[i]).slice(0, Math.max(0, TRAGEN - sack.length))) },
    verlier: () => { sack.length = 0; bricht = null }, dev: () => ({ sack, offen, weg, uhr }), dispose: () => { truckWeg.f = () => false; d.scene.remove(root) },
  }
}
