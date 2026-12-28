import { menschDaten, menschRoh } from './menschDaten'
import { Rechner, blickKey, malGesicht, type Blick, type Ergebnis, type Gesicht, type Stufe } from './menschRechner'
/** Vermittler zum Hintergrund-Rechner: Wer eine Form oder ein Gesicht braucht, fragt hier. Dringendes kommt zuerst, der Vorrat wird nebenbei gefüllt. */
type Auf = { eilig: boolean; schick: (nr: number) => void; da: (m: Antwort) => void }
interface Antwort { nr: number; e?: Ergebnis; d?: Uint8ClampedArray; fehler?: string }
let W: Worker | null | undefined, nr = 0, hier: Rechner | null = null
const offen = new Map<number, Auf>(), schlange: Auf[] = [], warten = new Map<string, Array<(x: never) => void>>()
const rechner = (): Rechner => (hier ??= new Rechner(menschDaten()!))
function arbeiter(): Worker | null {
  if (W !== undefined) return W; W = null; const roh = menschRoh(); if (!roh || typeof Worker === 'undefined') return W
  try {
    W = new Worker(new URL('./menschWorker.ts', import.meta.url), { type: 'module' }); W.postMessage({ art: 'daten', ...roh })
    W.onmessage = (e: MessageEvent<Antwort>) => { const a = offen.get(e.data.nr); offen.delete(e.data.nr); weiter(); a?.da(e.data) }
    // Geht der Hintergrund nicht (alter Browser), rechnet das Spiel selbst
    W.onerror = () => { W = null; const l = [...offen.values(), ...schlange]; offen.clear(); schlange.length = 0; for (const a of l) a.da({ nr: 0, fehler: 'worker' }) }
  } catch { W = null } return W
}
/** höchstens zwei Aufträge gleichzeitig draußen, damit Dringendes nie lange ansteht */
function weiter(): void { while (offen.size < 2 && schlange.length) { const i = Math.max(0, schlange.findIndex((a) => a.eilig)), a = schlange.splice(i, 1)[0]; if (!a.eilig && offen.size) { schlange.unshift(a); return } const id = ++nr; offen.set(id, a); a.schick(id); setTimeout(() => { if (offen.delete(id)) { weiter(); a.da({ nr: 0, fehler: 'zeit' }) } }, 12000) /* antwortet der Hintergrund nicht, rechnet das Spiel selbst: niemand bleibt unsichtbar */ } }
function frag<X>(key: string, eilig: boolean, schick: (w: Worker, nr: number) => void, selbst: () => X, aus: (m: Antwort) => X | undefined, fertig: (x: X) => void): void {
  const w = arbeiter(); if (!w) { fertig(selbst()); return } const l = warten.get(key); if (l) { l.push(fertig as (x: never) => void); return } warten.set(key, [fertig as (x: never) => void])
  schlange.push({ eilig, schick: (n) => schick(w, n), da: (m) => { const x = aus(m) ?? selbst(), q = warten.get(key) ?? []; warten.delete(key); for (const f of q) (f as (x: X) => void)(x) } }); weiter()
}
export const holeForm = (b: Blick, stufen: Stufe[], eilig: boolean, fertig: (e: Ergebnis) => void): void => frag(`${blickKey(b)}#${stufen.join('')}`, eilig, (w, n) => w.postMessage({ art: 'form', nr: n, blick: b, stufen }), () => rechner().rechne(b, stufen), (m) => m.e, fertig)
/** sofort, ohne Hintergrund (fest eingebaute Figuren) */
export const formSofort = (b: Blick, stufen: Stufe[]): Ergebnis => rechner().rechne(b, stufen)
export const holeGesicht = (key: string, g: Gesicht, fertig: (d: Uint8ClampedArray) => void): void => { const m = menschDaten()?.maske; if (m) frag(`g${key}`, false, (w, n) => w.postMessage({ art: 'gesicht', nr: n, g }), () => malGesicht(m, g), (a) => a.d, fertig) }
/** Wartet noch etwas? (für den Ladebildschirm) */
export const menschenOffen = (): number => offen.size + schlange.length
