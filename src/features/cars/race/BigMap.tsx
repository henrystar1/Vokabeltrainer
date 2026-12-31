import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MOUNTAINS, WORLD } from './mountains'
import { POI_COLOR, pois, type Poi, type PoiKind } from './poi'
import { Platz, massstab, type QuestOrt } from './questOrte'
import { questOf } from './quests'
import { LINES, abfahrt, carPose, dauer, pointOn, seiten, trainAt, zugOrt, type TransitKind, type TransitLine } from './transit'
import { PLACES, paintStreets, paintWorld } from './worldMap'

/** Was gibt es dort? */
const WAS: Record<PoiKind, string> = { bank: 'Tresor und Geldautomat', shop: 'Einkaufen und Kasse', gym: 'Trainieren für mehr Leben', hospital: 'Hier wachst du wieder auf', police: 'Wache und Gefängnis', weapons: 'Waffen und Schutzweste', army: 'Panzer, Hubschrauber, Waffenkammer', fire: 'Feuerwehr-Einsätze', bikes: 'Fahrräder kaufen und testen', jewel: 'Schmuck hinter Glas', cars: 'Autos kaufen und abholen', factory: 'Werkzeug herstellen', casino: 'Blackjack, Automaten, Tresor', arcade: 'Spielautomaten', paintball: 'Paintball und Lasertag', clothes: 'Neue Kleidung', museum: 'Ausstellung und Schätze' }
const BILD: Record<PoiKind, string> = { bank: '🏦', shop: '🛒', gym: '🏋️', hospital: '🏥', police: '🚓', weapons: '🎯', army: '🪖', fire: '🚒', bikes: '🚲', jewel: '💎', cars: '🚗', factory: '🏭', casino: '🎰', arcade: '🕹️', paintball: '🎨', clothes: '👕', museum: '🏛️' }
const LINIE: Record<TransitKind, string> = { rail: '#b3161c', tram: '#b98a00', metro: '#1f56a8' }
const ORT: Record<string, string> = { Flughafen: '✈️', Raketenrampe: '🚀', Militärhafen: '⚓', Stadthafen: '⛵', Freibad: '🏊', Schule: '🏫', Palmeninsel: '🏝️', Hafenstadt: '🏙️', 'U-Boot-Museum': '⚓', Flugzeugträger: '🚢', 'Mine Maulwurf': '⛏️', 'Admin-Villa': '🏡', Hehler: '💰', Tuner: '🔧', Frachthafen: '🏗️', Fuchsbau: '🛖', Wolfshütte: '🛖', Bärenhöhle: '🛖', Adlerhorst: '🛖' }
export interface BigMapData {
  me: { x: number; z: number; h: number }; players: Array<{ id: string; x: number; z: number; name: string; color: string }>; /** wen ich gerade live verfolge */ folge: string | null; nav: { x: number; z: number } | null
  /** Weg zum Ziel */ route: ReadonlyArray<readonly [number, number]>
  quests: QuestOrt[]; /** laufender Auftrag und sein nächstes Ziel */ aktiv: { id: string; x: number; z: number } | null
}
interface Ding { art: 'poi' | 'quest' | 'halt' | 'ort' | 'spieler' | 'zug' | 'ziel'; key: string; name: string; text: string; bild: string; farbe: string; x: number; z: number; /** Ziel für die Route */ rx: number; rz: number; ids?: string[]; halt?: { l: TransitLine; i: number }; /** bewegt sich: kann man live verfolgen */ live?: string }
const RAND = 24, SPALTEN = 'ABCDEFGHIJKL'

const poiDing = (p: Poi): Ding => ({ art: 'poi', key: p.id, name: p.name, text: WAS[p.kind], bild: BILD[p.kind], farbe: POI_COLOR[p.kind], x: p.x, z: p.z, rx: p.x + p.nx * 3, rz: p.z + p.nz * 3 })
const halte = (): Ding[] => LINES.flatMap((l) => l.stations.map((s, i): Ding => { const p = pointOn(l, s.d), v = l.side * seiten(l, i)[0]; return { art: 'halt', key: `${l.id}${i}`, name: s.name, text: l.name, bild: l.kind === 'rail' ? '🚆' : l.kind === 'tram' ? '🚋' : '🚇', farbe: LINIE[l.kind], x: p.x, z: p.z, rx: p.x - p.ez * v, rz: p.z + p.ex * v, halt: { l, i } } }))

/** Wo ist er gerade? (Mitspieler, Geldtransporter oder Zug) */
const wo = (d: Pick<BigMapData, 'players'>, id: string): { x: number; z: number } | null => zugOrt(id) ?? d.players.find((q) => q.id === id) ?? null
const name = (d: BigMapData, id: string): string => (id === 'cv' ? 'Geldtransporter' : id.startsWith('zug:') ? LINES.find((l) => l.id === id.split(':')[1])?.name ?? '' : d.players.find((q) => q.id === id)?.name ?? '')
/** Große Karte als ausgebreiteter Stadtplan: Am Rand sieht man weiter das Spiel. Norden ist oben. Antippen zeigt, was dort ist, mit Route und Aufträgen. */
export default function BigMap({ data, done, online, onPick, onQuest, onFolge, onClose }: { data: () => BigMapData; done: Record<string, number>; online: boolean; onPick: (t: { x: number; z: number } | null) => void; onQuest: (id: string | null) => void; /** jemanden live verfolgen (null = aufhören) */ onFolge: (id: string | null) => void; onClose: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), dataRef = useRef(data); dataRef.current = data
  const view = useRef({ vx: 0, vz: 300, k: 0.2 }), finger = useRef(new Map<number, { x: number; y: number }>()), zug = useRef<{ x: number; y: number; moved: boolean; vx: number; vz: number; d: number; k: number } | null>(null), fertig = useRef<Array<{ x: number; y: number; r: number; d: Ding }>>([])
  const [wahl, setWahl] = useState<Ding | null>(null), [maus, setMaus] = useState<{ d: Ding; x: number; y: number } | null>(null), [zeig, setZeig] = useState({ quest: true, ort: true, bahn: true, spieler: true }), [uhr, setUhr] = useState(0)
  const st = useRef({ zeig, wahl, maus }); st.current = { zeig, wahl, maus }; const neu = useRef(true); neu.current = true
  const mit = useRef(true), liveOrt = useRef<{ x: number; z: number } | null>(null)
  const [hd, setHd] = useState<BigMapData | null>(null)
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape' || ((e.key === 'm' || e.key === 'M') && !e.repeat)) { e.stopImmediatePropagation(); onClose() } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true) }, [onClose])
  useEffect(() => { const t = window.setInterval(() => { setUhr(Date.now()); setHd(dataRef.current()) }, 1000); setHd(dataRef.current()); setUhr(Date.now()); return () => window.clearInterval(t) }, [])
  const ganz = () => { const c = cv.current; if (!c) return; view.current = { k: Math.min(c.width / (WORLD.x1 - WORLD.x0 + 80), c.height / (WORLD.z1 - WORLD.z0 + 80)), vx: (WORLD.x0 + WORLD.x1) / 2, vz: (WORLD.z0 + WORLD.z1) / 2 }; neu.current = true }
  const zuMir = () => { const c = cv.current; if (!c) return; const q = dataRef.current().me; view.current = { vx: Math.max(WORLD.x0, Math.min(WORLD.x1 + 600, q.x)), vz: Math.max(WORLD.z0, Math.min(WORLD.z1, q.z)), k: Math.max(c.width, c.height) / 1500 }; neu.current = true }
  useEffect(() => {
    const c = cv.current; if (!c) return
    const fit = () => { const r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); c.width = Math.max(1, Math.round(r.width * dpr)); c.height = Math.max(1, Math.round(r.height * dpr)); neu.current = true }
    fit(); zuMir()
    const grund = document.createElement('canvas'), HALTE = halte(); let raf = 0, gemalt = '', zuletzt = 0
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw)
      if (!neu.current && t - zuletzt < 80) return
      neu.current = false; zuletzt = t
      const g = c.getContext('2d'); if (!g) return
      const W = c.width, H = c.height, S = W / Math.max(1, c.clientWidth), d = dataRef.current(), z = st.current.zeig, R = RAND * S
      // Wer live verfolgt wird, bleibt im Bild: Rückt er an den Rand, wandert der Ausschnitt mit
      liveOrt.current = d.folge ? wo(d, d.folge) : null; { const q = liveOrt.current, v = view.current; if (q && mit.current && !finger.current.size && Math.max(Math.abs(q.x - v.vx) / (W / v.k), Math.abs(q.z - v.vz) / (H / v.k)) > 0.2) view.current = { ...v, vx: q.x, vz: q.z } }
      const { vx, vz, k } = view.current
      const sx = (x: number) => W / 2 - k * (x - vx), sy = (q: number) => H / 2 - k * (q - vz), F = 'ui-rounded, "Avenir Next", "Segoe UI", system-ui, sans-serif'
      // Der Untergrund wird nur neu gemalt, wenn sich der Ausschnitt ändert
      const key = `${vx}|${vz}|${k}|${W}|${H}`
      if (key !== gemalt) {
        gemalt = key; grund.width = W; grund.height = H; const b = grund.getContext('2d')!
        b.fillStyle = '#dbe6c6'; b.fillRect(0, 0, W, H); b.setTransform(-k, 0, 0, -k, W / 2 + k * vx, H / 2 + k * vz); paintWorld(b, k, true)
        // Bahnlinien in ihrer Farbe, die U-Bahn gestrichelt unter den Straßen
        for (const l of LINES) { b.beginPath(); l.path.forEach((q, i) => { if (i) b.lineTo(q.x, q.z); else b.moveTo(q.x, q.z) }); b.lineCap = b.lineJoin = 'round'; b.strokeStyle = '#fff'; b.lineWidth = (l.kind === 'metro' ? 6 : 7) * S / k; b.stroke(); b.strokeStyle = LINIE[l.kind]; b.lineWidth = 3.6 * S / k; b.setLineDash(l.kind === 'metro' ? [9 * S / k, 7 * S / k] : []); b.stroke(); b.setLineDash([]) }
        b.setTransform(1, 0, 0, 1, 0, 0); paintStreets(b, k, (x, q) => [sx(x), sy(q)], W, H, true)
      }
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(grund, 0, 0)
      const P = new Platz(), hits: typeof fertig.current = [], aktiv = st.current.wahl?.key ?? st.current.maus?.d.key, drin = (x: number, y: number, m = 0) => x > R - m && y > R - m && x < W - R + m && y < H - R + m
      const schrift = (t: string, x: number, y: number, o: { px?: number; col?: string; dick?: number; seite?: boolean; pflicht?: boolean; halo?: string } = {}): boolean => {
        const px = (o.px ?? 12) * S; g.font = `${o.dick ?? 700} ${px}px ${F}`; const w = g.measureText(t).width, x0 = o.seite ? x : x - w / 2
        if (!P.frei(x0 - 3 * S, y - px * 0.6, x0 + w + 3 * S, y + px * 0.6) && !o.pflicht) return false
        g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 3.4 * S; g.strokeStyle = o.halo ?? 'rgb(255 255 255 / .92)'; g.strokeText(t, x0, y); g.fillStyle = o.col ?? '#1f2937'; g.fillText(t, x0, y); return true
      }
      const knopf = (x: number, y: number, r: number, bild: string, ring: string, an: boolean, grundF = '#fff') => { g.save(); g.shadowColor = 'rgb(0 0 0 / .35)'; g.shadowBlur = 4 * S; g.shadowOffsetY = 1.5 * S; g.fillStyle = ring; g.beginPath(); g.arc(x, y, (r + (an ? 5 : 2.4)) * S, 0, 7); g.fill(); g.restore(); g.fillStyle = grundF; g.beginPath(); g.arc(x, y, r * S, 0, 7); g.fill(); g.font = `${r * 1.18 * S}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#111'; g.fillText(bild, x, y + r * 0.08 * S) }
      /** pulsierender Ring um den, den man live verfolgt */
      const ring = (x: number, y: number, id: string) => { if (d.folge !== id) return; const a = (t / 1100) % 1; g.strokeStyle = `rgb(220 38 38 / ${1 - a})`; g.lineWidth = 3.5 * S; g.beginPath(); g.arc(x, y, (11 + a * 20) * S, 0, 7); g.stroke(); g.strokeStyle = '#dc2626'; g.lineWidth = 2.5 * S; g.beginPath(); g.arc(x, y, 12 * S, 0, 7); g.stroke() }
      const merk = (x: number, y: number, r: number, q: Ding) => hits.push({ x: x / S, y: y / S, r, d: q }), fern = k / S < 0.42
      // Weg zum Ziel
      if (d.nav && d.route.length > 1) { g.beginPath(); d.route.forEach(([x, q], i) => { if (i) g.lineTo(sx(x), sy(q)); else g.moveTo(sx(d.me.x), sy(d.me.z)) }); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 9 * S; g.stroke(); g.strokeStyle = '#2563eb'; g.lineWidth = 5.5 * S; g.stroke() }
      // Aufträge: goldene Rauten, bei mehreren mit Zahl
      const mine: Array<() => void> = []
      if (z.quest) for (const q of d.quests) {
        const da = d.aktiv && q.ids.includes(d.aktiv.id), x = sx(q.x), y = sy(q.z) - 26 * S; if (!drin(x, y)) continue
        const e = questOf(q.ids[0]), D: Ding = { art: 'quest', key: `q${q.name}`, name: q.name, text: q.ids.length > 1 ? `${q.ids.length} Aufträge` : 'Ein Auftrag', bild: q.ids.length > 1 ? '❗' : e?.icon ?? '❗', farbe: '#f5b301', x: q.x, z: q.z, rx: q.x, rz: q.z, ids: q.ids }, an = aktiv === D.key, r = (an ? 17 : 14) * S; P.sperr(x, y, 17 * S); merk(x, y, 22, D)
        mine.push(() => {
          g.save(); g.shadowColor = 'rgb(0 0 0 / .4)'; g.shadowBlur = 5 * S; g.shadowOffsetY = 2 * S; g.fillStyle = da ? '#16a34a' : '#f5b301'; g.beginPath(); g.moveTo(x - 6 * S, y + r * 0.9); g.lineTo(x, y + 25 * S); g.lineTo(x + 6 * S, y + r * 0.9); g.fill(); g.translate(x, y); g.rotate(Math.PI / 4); g.beginPath(); g.roundRect(-r * 0.86, -r * 0.86, r * 1.72, r * 1.72, 5 * S); g.fill(); g.restore()
          g.strokeStyle = '#fff'; g.lineWidth = 2 * S; g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.beginPath(); g.roundRect(-r * 0.86, -r * 0.86, r * 1.72, r * 1.72, 5 * S); g.stroke(); g.restore(); g.font = `${r * 1.05}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#111'; g.fillText(D.bild, x, y + 1 * S)
          if (q.ids.length > 1) { g.fillStyle = '#111827'; g.beginPath(); g.arc(x + 14 * S, y - 12 * S, 8.5 * S, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `800 ${11 * S}px ${F}`; g.fillText(String(q.ids.length), x + 14 * S, y - 11.5 * S) }
        })
      }
      // Orte
      const name: Array<() => void> = []
      if (z.ort) {
        for (const q of PLACES) { const x = sx(q.x), y = sy(q.z); if (!drin(x, y)) continue; const D: Ding = { art: 'ort', key: `o${q.name}`, name: q.name, text: q.name.startsWith('Autobahn: ') ? 'Mit dem Auto ins Tor fahren' : 'Ort außerhalb der Stadt', bild: ORT[q.name] ?? (q.name.startsWith('Autobahn: ') ? '🛣️' : '📍'), farbe: '#475569', x: q.x, z: q.z, rx: q.x, rz: q.z }; knopf(x, y, 11, D.bild, '#475569', aktiv === D.key); P.sperr(x, y, 13 * S); merk(x, y, 18, D); name.push(() => schrift(q.name, x, y + 23 * S, { px: 13.5, dick: 800, col: '#334155' })) }
        for (const p of pois()) { const x = sx(p.x), y = sy(p.z); if (!drin(x, y)) continue; const D = poiDing(p), an = aktiv === p.id, r = fern && !an ? 7.5 : 11; knopf(x, y, r, D.bild, D.farbe, an); P.sperr(x, y, (r + 2) * S); merk(x, y, fern ? 14 : 18, D); if (!fern || an) name.push(() => schrift(p.name, x, y + 22 * S, { px: 12, pflicht: an })) }
        MOUNTAINS.forEach((m, i) => { const x = sx(m.x), y = sy(m.z); if (drin(x, y)) name.push(() => schrift(`▲ Berg ${i + 1}`, x, y, { px: 13, dick: 700, col: '#6b5b3e' })) })
      }
      if (z.bahn) {
        for (const D of HALTE) { const x = sx(D.x), y = sy(D.z); if (!drin(x, y)) continue; g.fillStyle = '#fff'; g.strokeStyle = D.farbe; g.lineWidth = 3 * S; g.beginPath(); g.arc(x, y, (aktiv === D.key ? 9 : 6) * S, 0, 7); g.fill(); g.stroke(); P.sperr(x, y, 7 * S); merk(x, y, 17, D); name.push(() => schrift(`${D.bild} ${D.name}`, x + 11 * S, y - 9 * S, { px: 12, seite: true, col: D.farbe, dick: 800 })) }
        const jetzt = Date.now(); for (const l of LINES) for (let q = 0; q < l.trains; q++) { const s = trainAt(l, q, jetzt); g.strokeStyle = s.wrack === undefined ? '#111827' : '#dc2626'; g.lineCap = 'round'; g.lineWidth = Math.max(6 * S, 3 * k); g.beginPath(); for (let j = 0; j < l.cars; j++) { const p = carPose(l, s, j); if (j) g.lineTo(sx(p.x), sy(p.z)); else g.moveTo(sx(p.x), sy(p.z)) } g.stroke(); g.strokeStyle = LINIE[l.kind]; g.lineWidth = Math.max(3 * S, 1.8 * k); g.stroke(); const p = carPose(l, s, l.cars >> 1), id = `zug:${l.id}:${q}`; if (drin(sx(p.x), sy(p.z))) { ring(sx(p.x), sy(p.z), id); merk(sx(p.x), sy(p.z), 13, { art: 'zug', key: id, live: id, name: l.name, text: s.wrack === undefined ? 'fährt gerade' : 'entgleist', bild: l.kind === 'rail' ? '🚆' : l.kind === 'tram' ? '🚋' : '🚇', farbe: LINIE[l.kind], x: p.x, z: p.z, rx: p.x, rz: p.z }) } }
      }
      for (const f of mine) f()
      // Mitspieler und ich
      if (z.spieler) for (const o of d.players) { const x = sx(o.x), y = sy(o.z); if (!drin(x, y)) continue; g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 8.5 * S, 0, 7); g.fill(); g.fillStyle = o.color; g.beginPath(); g.arc(x, y, 6 * S, 0, 7); g.fill(); ring(x, y, o.id); if (o.name) { const gt = o.id === 'cv'; P.sperr(x, y, 9 * S); merk(x, y, 16, { art: 'spieler', key: `s${o.id}`, live: o.id, name: gt ? 'Geldtransporter' : o.name, text: gt ? 'Voller Bargeld, mit Begleitschutz' : 'Mitspieler', bild: gt ? '💰' : '🙂', farbe: o.color, x: o.x, z: o.z, rx: o.x, rz: o.z }); schrift(o.name, x, y - 18 * S, { px: 13, dick: 800, pflicht: true, col: '#0f172a' }) } }
      { const x = sx(d.me.x), y = sy(d.me.z), puls = 13 + 5 * Math.sin(t / 380); g.fillStyle = 'rgb(37 99 235 / .2)'; g.beginPath(); g.arc(x, y, (puls + 6) * S, 0, 7); g.fill(); g.save(); g.translate(x, y); g.rotate(-d.me.h); g.shadowColor = 'rgb(0 0 0 / .45)'; g.shadowBlur = 4 * S; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -16 * S); g.lineTo(12 * S, 12 * S); g.lineTo(0, 6 * S); g.lineTo(-12 * S, 12 * S); g.closePath(); g.fill(); g.shadowBlur = 0; g.fillStyle = '#2563eb'; g.beginPath(); g.moveTo(0, -12 * S); g.lineTo(8.5 * S, 8.5 * S); g.lineTo(0, 4 * S); g.lineTo(-8.5 * S, 8.5 * S); g.closePath(); g.fill(); g.restore(); P.sperr(x, y, 15 * S); schrift('Du', x, y + 25 * S, { px: 13, dick: 800, col: '#1d4ed8', pflicht: true }) }
      for (const f of name) f()
      // Ziele: Fahne, beim Auftrag grün
      const fahne = (x: number, y: number, col: string, t: string) => { g.lineCap = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 6 * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 34 * S); g.stroke(); g.strokeStyle = '#111827'; g.lineWidth = 3 * S; g.stroke(); g.fillStyle = col; g.strokeStyle = '#fff'; g.lineWidth = 2 * S; g.beginPath(); g.moveTo(x, y - 35 * S); g.quadraticCurveTo(x + 12 * S, y - 40 * S, x + 24 * S, y - 33 * S); g.lineTo(x + 24 * S, y - 18 * S); g.quadraticCurveTo(x + 12 * S, y - 25 * S, x, y - 19 * S); g.closePath(); g.fill(); g.stroke(); schrift(t, x, y + 12 * S, { px: 12, dick: 800, col, pflicht: true }) }
      if (d.aktiv && z.quest) fahne(sx(d.aktiv.x), sy(d.aktiv.z), '#15803d', 'Auftrag'); if (d.nav && !d.folge && !(d.aktiv && Math.hypot(d.nav.x - d.aktiv.x, d.nav.z - d.aktiv.z) < 3)) fahne(sx(d.nav.x), sy(d.nav.z), '#1d4ed8', 'Ziel')
      // Rand mit Planquadraten wie bei einem gedruckten Stadtplan
      g.fillStyle = '#f6efdd'; g.fillRect(0, 0, W, R); g.fillRect(0, H - R, W, R); g.fillRect(0, 0, R, H); g.fillRect(W - R, 0, R, H); g.strokeStyle = '#8a7a58'; g.lineWidth = 1.5 * S; g.strokeRect(R, R, W - 2 * R, H - 2 * R)
      { const Q = 300; g.font = `700 ${12 * S}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#6b5b3e'; g.strokeStyle = 'rgb(107 91 62 / .22)'; g.lineWidth = S
        for (let i = 0; i <= SPALTEN.length; i++) { const x = sx(WORLD.x1 + 200 - i * Q); if (x > R && x < W - R) { g.beginPath(); g.moveTo(x, R); g.lineTo(x, H - R); g.stroke() } const m = sx(WORLD.x1 + 200 - (i + 0.5) * Q); if (i < SPALTEN.length && m > R && m < W - R) { g.fillText(SPALTEN[i], m, R / 2); g.fillText(SPALTEN[i], m, H - R / 2) } }
        for (let i = 0; i <= 14; i++) { const y = sy(WORLD.z1 + 100 - i * Q); if (y > R && y < H - R) { g.beginPath(); g.moveTo(R, y); g.lineTo(W - R, y); g.stroke() } const m = sy(WORLD.z1 + 100 - (i + 0.5) * Q); if (m > R && m < H - R) { g.fillText(String(i + 1), R / 2, m); g.fillText(String(i + 1), W - R / 2, m) } } }
      // Kompass und Maßstab
      { const x = W - R - 34 * S, y = H - R - 40 * S; g.fillStyle = 'rgb(246 239 221 / .92)'; g.beginPath(); g.arc(x, y, 25 * S, 0, 7); g.fill(); g.strokeStyle = '#8a7a58'; g.lineWidth = 1.2 * S; g.stroke(); for (const [a, col] of [[0, '#b3161c'], [Math.PI, '#6b5b3e']] as const) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, -15 * S); g.lineTo(5 * S, 0); g.lineTo(-5 * S, 0); g.closePath(); g.fill(); g.restore() } g.font = `800 ${10 * S}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#b3161c'; g.fillText('N', x, y - 19.5 * S)
        const m = massstab((120 * S) / k), w = m * k, x1 = x - 40 * S, y1 = H - R - 18 * S; g.fillStyle = 'rgb(246 239 221 / .92)'; g.beginPath(); g.roundRect(x1 - w - 10 * S, y1 - 22 * S, w + 20 * S, 32 * S, 8 * S); g.fill(); g.fillStyle = '#3f3a2e'; for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#fff' : '#3f3a2e'; g.fillRect(x1 - w + (w * i) / 4, y1 - 2 * S, w / 4, 4 * S) } schrift(m >= 1000 ? `${m / 1000} km` : `${m} m`, x1 - w / 2, y1 - 12 * S, { px: 11, col: '#3f3a2e', pflicht: true }) }
      fertig.current = hits
    }
    raf = requestAnimationFrame(draw)
    const ro = new ResizeObserver(() => fit()); ro.observe(c)
    return () => { cancelAnimationFrame(raf); ro.disconnect(); grund.width = grund.height = 0 }
  }, [])
  const ort = (e: { clientX: number; clientY: number }): [number, number] => { const r = cv.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  const welt = (px: number, py: number) => { const c = cv.current!, s = c.width / c.clientWidth, { vx, vz, k } = view.current; return { x: vx - (px * s - c.width / 2) / k, z: vz - (py * s - c.height / 2) / k } }
  const treffer = (e: { clientX: number; clientY: number }, mehr: number): Ding | null => { const [x, y] = ort(e); let b: Ding | null = null, bd = 1e9; for (const q of fertig.current) { const d = Math.hypot(q.x - x, q.y - y) - (q.d.art === 'quest' ? 4 : 0); if (d < q.r + mehr && d < bd) { bd = d; b = q.d } } return b }
  /** Zoomen, der Punkt unter dem Finger bleibt stehen */
  const zoom = (f: number, px?: number, py?: number) => { const c = cv.current; if (!c) return; const x = px ?? c.clientWidth / 2, y = py ?? c.clientHeight / 2, a = welt(x, y), s = c.width / c.clientWidth; view.current.k = Math.max(0.05 * s, Math.min(2 * s, view.current.k * f)); const b = welt(x, y); view.current.vx += a.x - b.x; view.current.vz += a.z - b.z; neu.current = true; setMaus(null) }
  const los = () => { const l = [...finger.current.values()]; if (!l.length) { zug.current = null; return } const x = l.reduce((a, q) => a + q.x, 0) / l.length, y = l.reduce((a, q) => a + q.y, 0) / l.length; zug.current = { x, y, moved: zug.current?.moved ?? false, vx: view.current.vx, vz: view.current.vz, d: l.length > 1 ? Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) : 0, k: view.current.k } }
  const w0 = wahl, wp = w0?.live && hd ? wo(hd, w0.live) : null, w = w0 && wp ? { ...w0, x: wp.x, z: wp.z, rx: wp.x, rz: wp.z } : w0, verfolgt = hd?.folge ? name(hd, hd.folge) : '', dist = w && hd ? Math.hypot(w.x - hd.me.x, w.z - hd.me.z) : 0
  const filter: Array<[keyof typeof zeig, string, string]> = [['quest', '❗', 'Aufträge'], ['ort', '📍', 'Orte'], ['bahn', '🚆', 'Bahnen'], ['spieler', '🙂', 'Mitspieler']]
  return createPortal(
    <div className="plan-grund" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="plan" role="dialog" aria-label="Stadtplan">
        <canvas ref={cv} className="plan-bild"
          onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); finger.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (finger.current.size === 1) zug.current = null; los() }}
          onPointerMove={(e) => {
            if (!finger.current.has(e.pointerId)) { if (e.pointerType === 'mouse') { const d = treffer(e, 0), [x, y] = ort(e); setMaus((o) => (d ? (o?.d.key === d.key ? o : { d, x, y }) : null)); neu.current = true } return }
            finger.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); const d = zug.current; if (!d) return; const l = [...finger.current.values()], x = l.reduce((a, q) => a + q.x, 0) / l.length, y = l.reduce((a, q) => a + q.y, 0) / l.length
            if (Math.hypot(x - d.x, y - d.y) > 6 || l.length > 1) { d.moved = true; setMaus(null) } if (!d.moved) return; mit.current = false
            const c = cv.current!, s = c.width / c.clientWidth; view.current.k = d.k; view.current.vx = d.vx + ((x - d.x) * s) / d.k; view.current.vz = d.vz + ((y - d.y) * s) / d.k; if (l.length > 1 && d.d > 10) { const [px, py] = ort({ clientX: x, clientY: y }); zoom(Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) / d.d, px, py) } neu.current = true
          }}
          onPointerUp={(e) => { const d = zug.current, letzter = finger.current.size === 1; finger.current.delete(e.pointerId); if (!letzter) { los(); return } zug.current = null; if (!d || d.moved) return; const t = treffer(e, e.pointerType === 'mouse' ? 0 : 9), [x, y] = ort(e); if (t) setWahl(t); else if (w) setWahl(null); else onPick(welt(x, y)); neu.current = true }}
          onPointerCancel={(e) => { finger.current.delete(e.pointerId); los() }} onPointerLeave={() => setMaus(null)}
          onWheel={(e) => { const [x, y] = ort(e); zoom(Math.exp(-e.deltaY * 0.0016), x, y) }} />
        <div aria-hidden className="plan-falz" />
        <header className="plan-kopf"><h2>Stadtplan</h2><p>{verfolgt ? <><i className="plan-live" aria-hidden />Live: {verfolgt}</> : hd?.nav ? 'Ziel gesetzt' : 'Tippe auf eine freie Stelle für ein Ziel'}</p>{hd?.nav && <button type="button" onClick={() => { onPick(null); setHd(dataRef.current()) }}>{verfolgt ? 'Beenden' : 'Ziel löschen'}</button>}</header>
        <button type="button" onClick={onClose} className="plan-zu" aria-label="Karte schließen (M)">✕</button>
        <div className="plan-zoom"><button type="button" onClick={() => zoom(1.5)} aria-label="Hineinzoomen">+</button><button type="button" onClick={() => zoom(1 / 1.5)} aria-label="Herauszoomen">−</button><button type="button" onClick={zuMir} aria-label="Zu mir">◎</button><button type="button" onClick={ganz} aria-label="Ganze Karte zeigen">⤢</button></div>
        <div className="plan-filter" role="group" aria-label="Auf der Karte zeigen">{filter.map(([k, b, n]) => <button key={k} type="button" aria-pressed={zeig[k]} onClick={() => setZeig((o) => ({ ...o, [k]: !o[k] }))}><span aria-hidden>{b}</span>{n}</button>)}</div>
        {maus && maus.d.key !== w?.key && <div className="plan-tipp" style={{ left: maus.x, top: maus.y }} role="status"><b>{maus.d.name}</b><span>{maus.d.text}</span></div>}
        {w && <section className="plan-karte" aria-label={w.name}>
          <div className="plan-karte-kopf"><span aria-hidden style={{ background: w.farbe }}>{w.bild}</span><div><h3>{w.name}</h3><p>{w.text}{dist > 10 ? ` · ${dist > 950 ? `${(dist / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(dist / 10) * 10} m`}` : ''}</p></div><button type="button" onClick={() => setWahl(null)} aria-label="Schließen">✕</button></div>
          {w.halt && <ul className="plan-zuege">{seiten(w.halt.l, w.halt.i).flatMap((g) => { const a = abfahrt(w.halt!.l, w.halt!.i, g, uhr || Date.now()); return a ? [<li key={g}><span>nach {w.halt!.l.stations[a.nach].name}</span><b>{a.in <= 0 ? 'steht da' : dauer(a.in)}</b></li>] : [] })}</ul>}
          {w.ids && <ul className="plan-auftraege">{w.ids.map((id) => { const q = questOf(id)!, an = hd?.aktiv?.id === id, aus = !!q.online && !online; return <li key={id}><span aria-hidden>{q.icon}</span><div><b>{q.title} <small aria-label={`Schwierigkeit ${q.level} von 3`}>{'★'.repeat(q.level)}</small>{done[id] ? <em>✓</em> : null}</b><p>{q.text}</p></div><button type="button" disabled={aus} className={an ? 'plan-stopp' : ''} onClick={() => { onQuest(an ? null : id); if (!an) onClose() }}>{an ? 'Abbrechen' : 'Starten'}</button></li> })}</ul>}
          {w.live && <button type="button" className={`plan-route plan-folge ${hd?.folge === w.live ? 'plan-stopp' : ''}`} onClick={() => { const aus = hd?.folge === w.live; mit.current = true; onFolge(aus ? null : w.live!); setHd(dataRef.current()); neu.current = true }}>{hd?.folge === w.live ? 'Nicht mehr verfolgen' : 'Live verfolgen'}</button>}
          {!w.live && <button type="button" className="plan-route" onClick={() => { onPick({ x: w.rx, z: w.rz }); setWahl(null); setHd(dataRef.current()) }}>Route planen</button>}
        </section>}
      </div>
    </div>,
    document.body,
  )
}
