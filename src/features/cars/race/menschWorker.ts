import { MenschDaten } from './menschDaten'
import { Rechner, malGesicht, type Blick, type Gesicht, type Stufe } from './menschRechner'
/** Hintergrund-Rechner für die Figuren: Das Spiel läuft weiter, während hier Kleidung, Haare und Gesichter entstehen. */
export type Auftrag = { art: 'daten'; buf: ArrayBuffer; maske: Uint8ClampedArray } | { art: 'form'; nr: number; blick: Blick; stufen: Stufe[] } | { art: 'gesicht'; nr: number; g: Gesicht }
const W = self as unknown as { onmessage: ((e: { data: Auftrag }) => void) | null; postMessage: (m: unknown, t?: Transferable[]) => void }
let R: Rechner | null = null, maske: Uint8ClampedArray | null = null
W.onmessage = ({ data: a }) => {
  if (a.art === 'daten') { maske = a.maske; R = new Rechner(new MenschDaten(a.buf, null)); return }
  try {
    if (a.art === 'gesicht') { const d = malGesicht(maske!, a.g); W.postMessage({ nr: a.nr, d }, [d.buffer]); return }
    // Kopien anlegen: Manche Felder zeigen noch in die Modelldatei und dürfen nicht mit abgegeben werden
    const e = R!.rechne(a.blick, a.stufen), t = new Set<ArrayBufferLike>(); for (const s of e.stuecke) { const n = { ...s.netz } as unknown as Record<string, unknown>; s.netz = n as unknown as typeof s.netz; for (const k of Object.keys(n)) { const v = n[k]; if (ArrayBuffer.isView(v)) { const c = (v as Float32Array).slice(); n[k] = c; t.add(c.buffer) } } if (s.fach) t.add(s.fach.buffer) }
    W.postMessage({ nr: a.nr, e }, [...t] as Transferable[])
  } catch (x) { W.postMessage({ nr: a.nr, fehler: String(x) }) }
}
