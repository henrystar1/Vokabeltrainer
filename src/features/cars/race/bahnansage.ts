import { LINES, pointOn, type TransitLine } from './transit'
/** Easteregg: In der Nähe eines Bahnhofs sagt Lumi immer wieder an, dass der Zug zu spät kommt – und es wird jedes Mal schlimmer. */
export const ANSAGE_NAH = 75, ANSAGE_PAUSE = 17
export interface Halt { name: string; nach: string }
const GRUND = [
  'Grund dafür ist eine Verspätung aus vorheriger Fahrt.', 'Grund dafür ist ein Dackel im Gleis. Er möchte nicht weg.', 'Grund dafür ist, dass der Lokführer noch schnell ein Brötchen holt.', 'Grund dafür sind Bauarbeiten an der Baustelle.', 'Grund dafür ist Personal, das auf einen verspäteten Zug wartet.',
  'Grund dafür ist ein Vokabeltest im Führerstand.', 'Grund dafür ist Wetter.', 'Grund dafür ist, dass jemand einen Panzer auf den Schienen geparkt hat.', 'Einen Grund suchen wir noch.',
]
/** Verspätung in Minuten bei der n-ten Ansage */
export const verspaetung = (n: number): number => [5, 10, 20, 35, 60, 90, 120, 180, 240, 300][Math.min(n, 9)] + Math.max(0, n - 9) * 60
const zeit = (m: number): string => (m < 60 ? `${m} Minuten` : m % 60 ? `${Math.floor(m / 60) === 1 ? 'eineinhalb' : `${Math.floor(m / 60)} einhalb`} Stunden` : m === 60 ? 'eine Stunde' : `${m / 60} Stunden`)
export function ansage(n: number, h: Halt): string {
  if (n === 0) return `Information zum Zug nach ${h.nach}: Heute circa ${zeit(verspaetung(0))} später. ${GRUND[0]} Wir bitten um Entschuldigung.`
  if (n % 6 === 5) return `Achtung am Bahnhof ${h.name}: Der Zug nach ${h.nach} fährt jetzt ein. Nein, doch nicht. Das war nur eine Taube.`
  if (n % 9 === 8) return `Sehr geehrte Fahrgäste, zu Fuß wären Sie jetzt schon in ${h.nach}.`
  return `Der Zug nach ${h.nach} hat jetzt ${zeit(verspaetung(n))} Verspätung. ${GRUND[n % GRUND.length]}`
}
const BAHN: ReadonlyArray<{ l: TransitLine; i: number; x: number; z: number }> = LINES.filter((l) => l.kind === 'rail').flatMap((l) => l.stations.map((s, i) => { const p = pointOn(l, s.d); return { l, i, x: p.x, z: p.z } }))
/** Bahnhof in der Nähe und wohin der nächste Zug (angeblich) fährt */
export function bahnhofNah(x: number, z: number, r = ANSAGE_NAH): Halt | null { let b: (typeof BAHN)[number] | null = null, bd = r; for (const q of BAHN) { const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; b = q } } return b ? { name: b.l.stations[b.i].name, nach: b.l.stations[(b.i + 1) % b.l.stations.length].name } : null }
/** Zählt mit: liefert den nächsten Text, wenn es wieder so weit ist. Wer lange weg war, hört wieder von vorn. */
export function makeAnsager() {
  let n = 0, naechste = 0, weg = 0
  return (x: number, z: number, t: number): string | null => { const h = bahnhofNah(x, z); if (!h) { if (!weg) weg = t; if (t - weg > 60) n = 0; return null } if (weg) { weg = 0; naechste = Math.max(naechste, t + 1.5) } if (t < naechste) return null; naechste = t + ANSAGE_PAUSE; return ansage(n++, h) }
}
