import { FEUER, HAUS, TEICH, WHIRL } from './villa'
import { BURG } from './bauwerk'
import { BUDE, PLAZA_LIFT } from './hafenstadt'
/** Aufträge an der Villa (Butler Konrad) und am Schloss (Baronin Adele): reine Daten und Ablauf, ohne three. Jeder Auftrag ist eine Liste von Schritten. */
export type HausJob = 'party' | 'dieb' | 'tresor' | 'geister' | 'turnier' | 'siegel'
export interface P3 { x: number; y: number; z: number }
export type HSchritt = { t: string; hilfe?: string } & (
  /** alles einsammeln oder abgeben; `s` = Sekunden Arbeit, `beruehr` = es genügt, hinzugehen */
  | { a: 'orte'; l: ReadonlyArray<P3>; g: string; s?: number; beruehr?: boolean; folge?: boolean; ding: 'glas' | 'gast' | 'spur' | 'zettel' | 'safe' | 'geist' | 'siegel' | 'chef' }
  | { a: 'ringe'; l: ReadonlyArray<P3 & { h: number }> }
  | { a: 'fang'; weg: ReadonlyArray<P3>; v: number })
export interface HAuftrag { k: HausJob; wo: 'villa' | 'schloss'; titel: string; text: string; zeit: number; lohn: number; schritte: ReadonlyArray<HSchritt>; ende: string }
/** Konrad steht vor dem Tor neben dem Pförtnerhaus, Adele am Schlossgartenweg außerhalb der Schussweite der Armbrüste */
export const KONRAD = { x: -994.6, y: 0.05, z: 124.2, h: Math.PI }, ADELE = { x: -902, y: 0, z: -262, h: -1.2 }
const p = (x: number, z: number, y = 0): P3 => ({ x, y, z }), innen = HAUS.y0, oben = HAUS.y1
/** Ringe fürs Turnier: entlang der Straße vom Schloss hinunter zur Villa */
const RING: ReadonlyArray<readonly [number, number]> = [[-921, -240], [-932, -190], [-985, -172], [-1036, -163], [-1088, -150], [-1123, -124], [-1114, -73], [-1081, -41], [-1024, -27], [-980, 8]]
const chef = (o: P3): ReadonlyArray<P3> => [o]
export const HAUS_JOBS: ReadonlyArray<HAuftrag> = [
  { k: 'party', wo: 'villa', titel: 'Die Gartenparty', text: 'Vier Gäste warten im Garten auf ihre Getränke. Hol das Tablett aus der Küche und bedien sie, bevor sie gehen.', zeit: 210, lohn: 180, ende: 'Alle Gäste sind versorgt. Konrad ist begeistert!', schritte: [
    { a: 'orte', t: 'Hol das Tablett in der Küche der Villa', g: 'Tablett nehmen', ding: 'glas', l: [p(-1094, 131.9, innen)] },
    { a: 'orte', t: 'Bring den Gästen im Garten ihre Getränke', g: 'Getränk servieren', ding: 'gast', s: 0.8, l: [p(-1058, 66), p(-1026, 152), p(-1112, 80), p(-1138, 144.6)] }] },
  { k: 'dieb', wo: 'villa', titel: 'Der Einbrecher', text: 'Heute Nacht war jemand auf dem Grundstück. Such die Spuren und schnapp den Dieb, bevor er über die Mauer ist.', zeit: 260, lohn: 240, ende: 'Du hast den Einbrecher geschnappt! Die Security übernimmt ihn.', schritte: [
    { a: 'orte', t: 'Untersuch die Spuren im Garten', g: 'Spur untersuchen', ding: 'spur', s: 1.5, l: [p(-1046, 90), p(-1088, 78.5), p(-1062, 138)] },
    { a: 'fang', t: 'Da ist er! Lauf ihm nach und halt ihn fest', v: 5.3, weg: [p(-1072, 92), p(-1070, 78), p(-1048, 70), p(-1040, 45), p(-1016, 45), p(-1018, 98), p(-1046, 98), p(-1074, 100)] }] },
  { k: 'tresor', wo: 'villa', titel: 'Der vergessene Code', text: 'Der Chef hat den Code seines Tresors vergessen. Er hat ihn auf drei Zettel verteilt: in der Halle, oben in der Galerie und im Garten.', zeit: 300, lohn: 220, ende: 'Klick! Der Tresor ist offen, und du bekommst deinen Anteil.', schritte: [
    { a: 'orte', t: 'Finde die drei Zettel mit dem Code', g: 'Zettel lesen', ding: 'zettel', s: 0.6, l: [p(-1104.4, 119.4, innen), p(-1098.2, 125.4, oben), p(-1148.6, 58.6)] },
    { a: 'orte', t: 'Öffne den Tresor im Büro im Obergeschoss', g: 'Code eingeben', ding: 'safe', s: 2.5, l: [p(-1118.6, 142.6, oben)] }] },
  { k: 'geister', wo: 'schloss', titel: 'Die Geister im Schlosspark', text: 'Sechs alte Ritter spuken am Schlossgartenweg. Geh auf sie zu und fang sie mit der Laterne ein.', zeit: 280, lohn: 200, ende: 'Die Ritter haben ihre Ruhe wieder. Danke!', schritte: [
    { a: 'orte', t: 'Fang die sechs Geister im Schlosspark', g: '', beruehr: true, ding: 'geist', l: [p(-905, -222), p(-940, -206), p(-968, -160), p(-1006, -186), p(-1052, -176), p(-1090, -168)] },
    { a: 'orte', t: 'Bring Adele die Laterne zurück', g: 'Laterne abgeben', ding: 'chef', l: chef(ADELE) }] },
  { k: 'turnier', wo: 'schloss', titel: 'Das Ringturnier', text: 'Früher ritt man hier durch Ringe, heute darfst du fahren: zehn goldene Ringe auf dem Schlossgartenweg, 90 Sekunden Zeit.', zeit: 90, lohn: 260, ende: 'Alle zehn Ringe! Du bist der neue Turniersieger.', schritte: [
    { a: 'ringe', t: 'Fahr oder reite durch alle zehn Ringe', l: RING.map(([x, z], i) => { const a = RING[Math.max(0, i - 1)], b = RING[Math.min(RING.length - 1, i + 1)]; return { x, y: 0, z, h: Math.atan2(b[0] - a[0], b[1] - a[1]) } }) }] },
  { k: 'siegel', wo: 'schloss', titel: 'Das verlorene Siegel', text: 'Der Burgvogt hat Adeles Familiensiegel gestohlen. Es liegt im unteren Hof. Hol es heraus und bring es ihr zurück. Vorsicht, die Ritter passen auf!', zeit: 900, lohn: 520, ende: 'Das Siegel ist wieder in der Familie. Adele ist dir ewig dankbar!', schritte: [
    { a: 'orte', t: 'Hol das Siegel aus dem unteren Hof von Schloss Falkenstein', hilfe: 'Stemm das Fallgitter hoch, spreng es auf oder flieg hinein.', g: 'Siegel nehmen', ding: 'siegel', s: 2, l: [p(BURG.x + 30, BURG.z - 11, BURG.y)] },
    { a: 'orte', t: 'Bring Adele das Siegel zurück', g: 'Siegel übergeben', ding: 'chef', l: chef(ADELE) }] },
]
export const jobVon = (k: string): HAuftrag | undefined => HAUS_JOBS.find((j) => j.k === k)
export const istHausJob = (k: string): k is HausJob => !!jobVon(k)
/** Welchen Auftrag bietet jemand als Nächstes an? Erst alle neuen, danach der Reihe nach */
export const angebot = (wo: 'villa' | 'schloss', done: Record<string, number>): HAuftrag => { const l = HAUS_JOBS.filter((j) => j.wo === wo); return l.reduce((a, b) => ((done[b.k] ?? 0) < (done[a.k] ?? 0) ? b : a)) }
/** Einrichtungs-Extras der Villa, mit denen man etwas machen kann */
export interface Extra { k: 'klavier' | 'essen' | 'bar' | 'billard' | 'whirlpool' | 'feuer' | 'flamingo' | 'fisch' | 'hoch' | 'runter'; x: number; z: number; y: number; r: number; t: string }
export const EXTRAS: ReadonlyArray<Extra> = [
  { k: 'klavier', x: -1090, z: 90, y: innen, r: 2.7, t: 'Klavier spielen (G)' }, { k: 'essen', x: -1094, z: 134, y: innen, r: 3.1, t: 'Etwas kochen und essen (G)' }, { k: 'bar', x: -1092, z: 125, y: oben, r: 2.7, t: 'Saft mixen (G)' },
  { k: 'billard', x: -1092, z: 135, y: oben, r: 2.6, t: 'Billardkugeln anstoßen (G)' }, { k: 'billard', x: -1093.5, z: 98.5, y: innen, r: 2.6, t: 'Billardkugeln anstoßen (G)' },
  { k: 'whirlpool', x: WHIRL.x, z: WHIRL.z, y: 0, r: 3.4, t: 'In den Whirlpool setzen (G)' }, { k: 'feuer', x: FEUER.x, z: FEUER.z, y: 0, r: 4.4, t: 'Marshmallow grillen (G)' }, { k: 'flamingo', x: TEICH.x, z: TEICH.z, y: 0, r: 11.5, t: 'Flamingos füttern (G)' },
  // Hafenstadt
  { k: 'fisch', x: BUDE.x, z: BUDE.z, y: 0, r: 3.9, t: 'Fischbrötchen essen (G)' }, { k: 'hoch', x: PLAZA_LIFT.unten.x, z: PLAZA_LIFT.unten.z, y: 0, r: 2.4, t: 'Aufzug zur Plaza (G)' }, { k: 'runter', x: PLAZA_LIFT.oben.x, z: PLAZA_LIFT.oben.z, y: PLAZA_LIFT.oben.y, r: 2.6, t: 'Aufzug nach unten (G)' },
]
export interface HLauf { k: HausJob; i: number; ab: boolean[]; rest: number; arbeit: number; wen: number; dieb: { x: number; z: number; h: number; i: number; aus: number } | null }
const frisch = (k: HausJob, i: number, rest: number): HLauf => { const s = jobVon(k)!.schritte[i]; return { k, i, rest, arbeit: 0, wen: -1, ab: s && s.a !== 'fang' ? s.l.map(() => false) : [], dieb: s?.a === 'fang' ? { x: s.weg[0].x, z: s.weg[0].z, h: 0, i: 1, aus: 0 } : null } }
export const beginne = (k: HausJob): HLauf => frisch(k, 0, jobVon(k)!.zeit)
export type HEreignis = null | { e: 'stueck'; i: number } | { e: 'schritt' } | { e: 'fertig' } | { e: 'zeit' } | { e: 'flucht' }
/** ein Zeitschritt; `boden` legt Orte auf das Gelände (y = 0 heißt: am Boden) */
export function laufe(q: HLauf, o: P3 & { fuss: boolean }, dt: number, boden: (x: number, z: number, y: number) => number): { q: HLauf; ev: HEreignis } {
  const s = jobVon(q.k)!.schritte[q.i], n: HLauf = { ...q, rest: q.rest - dt }
  if (n.rest <= 0) return { q: { ...n, rest: 0 }, ev: { e: 'zeit' } }
  const weiter = (): { q: HLauf; ev: HEreignis } => (q.i + 1 >= jobVon(q.k)!.schritte.length ? { q: n, ev: { e: 'fertig' } } : { q: frisch(q.k, q.i + 1, n.rest), ev: { e: 'schritt' } })
  const hake = (i: number) => { n.ab = q.ab.map((a, j) => a || j === i); n.arbeit = 0; n.wen = -1; return n.ab.every(Boolean) ? weiter() : { q: n, ev: { e: 'stueck', i } as HEreignis } }
  if (s.a === 'ringe') { const i = q.ab.indexOf(false), r = s.l[i]; return r && Math.hypot(o.x - r.x, o.z - r.z) < 6.2 && Math.abs(o.y - boden(r.x, r.z, r.y)) < 5 ? hake(i) : { q: n, ev: null } }
  if (s.a === 'fang') {
    const d = { ...q.dieb! }, w = s.weg[d.i], e = Math.hypot(w.x - d.x, w.z - d.z), nah = Math.hypot(o.x - d.x, o.z - d.z), v = nah < 26 ? s.v : 1.6
    d.h = Math.atan2(w.x - d.x, w.z - d.z); d.x += Math.sin(d.h) * Math.min(e, v * dt); d.z += Math.cos(d.h) * Math.min(e, v * dt); if (e < 0.6) d.i = (d.i + 1) % s.weg.length; d.aus = nah
    n.dieb = d; return nah < 1.9 && o.fuss && Math.abs(o.y) < 2 ? weiter() : { q: n, ev: null }
  }
  if (s.beruehr) { const i = s.l.findIndex((l, j) => !q.ab[j] && Math.hypot(o.x - l.x, o.z - l.z) < 3); return i >= 0 && o.fuss ? hake(i) : { q: n, ev: null } }
  if (q.wen >= 0) { const l = s.l[q.wen]; if (!o.fuss || !nahDran(l, o, boden)) { n.wen = -1; n.arbeit = 0; return { q: n, ev: null } } n.arbeit = q.arbeit + dt / (s.s ?? 0.01); return n.arbeit >= 1 ? hake(q.wen) : { q: n, ev: null } }
  return { q: n, ev: null }
}
const nahDran = (l: P3, o: P3, boden: (x: number, z: number, y: number) => number): boolean => Math.hypot(o.x - l.x, o.z - l.z) < 2.6 && Math.abs(o.y - boden(l.x, l.z, l.y)) < 1.8
/** Welche Stelle kann man hier gerade mit G erledigen? −1 = keine */
export function greifbar(q: HLauf, o: P3 & { fuss: boolean }, boden: (x: number, z: number, y: number) => number): number { const s = jobVon(q.k)!.schritte[q.i]; return s.a === 'orte' && !s.beruehr && o.fuss && q.wen < 0 ? s.l.findIndex((l, i) => !q.ab[i] && nahDran(l, o, boden)) : -1 }
export function zielVon(q: HLauf, o: { x: number; z: number }): P3 | null {
  const s = jobVon(q.k)!.schritte[q.i]; if (s.a === 'fang') return q.dieb ? p(q.dieb.x, q.dieb.z) : null; if (s.a === 'ringe') return s.l[q.ab.indexOf(false)] ?? null
  let b: P3 | null = null, bd = 1e9; s.l.forEach((l, i) => { const e = Math.hypot(l.x - o.x, l.z - o.z); if (!q.ab[i] && e < bd) { bd = e; b = l } }); return b
}
