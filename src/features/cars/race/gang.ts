/** Gangs: Gründen, Beitreten, Wellen. Reine Regeln (ohne three). Eine Gang liegt auf den Geräten ihrer Mitglieder, es gibt keine Tabelle in der Datenbank. */
import { HUETTEN } from './huette'
export interface Gang { id: string; name: string; farbe: string; /** Kennung des Gründers */ chef: string; /** nächste Welle */ stufe: number }
export const FARBEN: ReadonlyArray<{ f: string; name: string }> = [{ f: '#dc2626', name: 'Rot' }, { f: '#2563eb', name: 'Blau' }, { f: '#16a34a', name: 'Grün' }, { f: '#eab308', name: 'Gelb' }, { f: '#9333ea', name: 'Lila' }, { f: '#ea580c', name: 'Orange' }, { f: '#0891b2', name: 'Türkis' }, { f: '#db2777', name: 'Pink' }]
export const NAME_MAX = 20, KEY = 'vt-gang'
// eslint-disable-next-line no-control-regex
export const gangName = (s: unknown): string => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]+/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) : '')
/** Gang von einem anderen Gerät oder aus dem Speicher prüfen */
export function liesGang(x: unknown): Gang | null { const g = x as Partial<Gang> | null; if (!g || typeof g !== 'object' || typeof g.id !== 'string' || !/^g[a-z0-9]{8,24}$/.test(g.id) || typeof g.chef !== 'string' || g.chef.length > 64 || !FARBEN.some((f) => f.f === g.farbe)) return null; const name = gangName(g.name); return name.length < 2 ? null : { id: g.id, name, farbe: g.farbe!, chef: g.chef, stufe: Math.max(1, Math.min(99, Math.floor(Number(g.stufe)) || 1)) } }
export const neueGang = (name: string, farbe: string, chef: string, rnd: () => number = Math.random): Gang | null => liesGang({ id: `g${Array.from({ length: 16 }, () => Math.floor(rnd() * 36).toString(36)).join('')}`, name, farbe, chef, stufe: 1 })
/** Jede Gang hat ihre feste Hütte */
export const huetteVon = (id: string): number => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 100003; return h % HUETTEN.length }

export type Typ = 'schlaeger' | 'schuetze' | 'flinte' | 'boss'
export const TYP: Record<Typ, { hp: number; v: number; reich: number; schaden: number; takt: number; treff: number }> = {
  schlaeger: { hp: 55, v: 5.6, reich: 1.7, schaden: 13, takt: 0.95, treff: 0.9 },
  schuetze: { hp: 50, v: 4.2, reich: 34, schaden: 7, takt: 0.85, treff: 0.52 },
  flinte: { hp: 80, v: 4.4, reich: 14, schaden: 17, takt: 1.5, treff: 0.62 },
  boss: { hp: 420, v: 3.6, reich: 26, schaden: 11, takt: 0.32, treff: 0.5 },
}
export const TYPEN: Typ[] = ['schlaeger', 'schuetze', 'flinte', 'boss']
export const FEINDE: ReadonlyArray<{ name: string; farbe: string; hose: string }> = [{ name: 'Rostigen Ratten', farbe: '#7c4a21', hose: '#292524' }, { name: 'Nachtfalken', farbe: '#312e81', hose: '#0f172a' }, { name: 'Sumpfkröten', farbe: '#3f6212', hose: '#1c1917' }, { name: 'Eisbrecher', farbe: '#0e7490', hose: '#334155' }, { name: 'Aschenbande', farbe: '#44403c', hose: '#18181b' }]
export const feindGang = (welle: number) => FEINDE[(welle - 1) % FEINDE.length]
/** So viele Gegner kommen: mehr je Welle und deutlich mehr je Mitglied, das gerade online ist */
export const anzahl = (welle: number, leute: number): number => Math.min(60, Math.round((3 + 1.6 * welle) * (0.55 + 0.6 * Math.max(1, leute))))
/** höchstens gleichzeitig auf dem Feld */
export const GLEICHZEITIG = 14
/** Zusammenstellung einer Welle; jede fünfte bringt einen Anführer mit */
export function welleVon(welle: number, leute: number, rnd: () => number = Math.random): Typ[] {
  const n = anzahl(welle, leute), l: Typ[] = []
  for (let i = 0; i < n; i++) { const r = rnd(); l.push(welle < 2 ? (r < 0.7 ? 'schlaeger' : 'schuetze') : r < 0.42 ? 'schlaeger' : r < 0.42 + Math.min(0.42, 0.26 + welle * 0.03) ? 'schuetze' : 'flinte') }
  if (welle % 5 === 0) l.push('boss'); return l
}
export const lebenVon = (t: Typ, welle: number): number => Math.round(TYP[t].hp * (1 + Math.min(1.2, (welle - 1) * 0.07)))
/** Wie lange man verletzt durchhält, und wie lange das Versorgen dauert (s) */
export const VERBLUTEN = 90, VERSORGEN = 4
