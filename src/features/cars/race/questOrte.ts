import type { PlaceKey, Quest } from './quests'
import type { PoiKind } from './poi'
/** Wo beginnt welcher Auftrag? Aufträge am selben Ort teilen sich eine Markierung auf der großen Karte. */
export interface QuestOrt { x: number; z: number; name: string; ids: string[] }
const FEST: Partial<Record<PlaceKey, string>> = { marine: 'Militärhafen', frachthafen: 'Hafenmeisterin Petersen', stadthafen: 'Käpt\'n Piet', hehler: 'Rudi, der Hehler', villa: 'Butler Konrad', schloss: 'Baronin Adele', museumshafen: 'U-Boot-Museum' }
export function questOrte(l: readonly Quest[], o: { place: (k: PlaceKey) => { x: number; z: number }; poi: (k: PoiKind) => { x: number; z: number; name: string } | null; ski: { x: number; z: number } }): QuestOrt[] {
  const out = new Map<string, QuestOrt>(), dazu = (key: string, name: string, p: { x: number; z: number }, id: string) => { const q = out.get(key); if (q) q.ids.push(id); else out.set(key, { x: p.x, z: p.z, name, ids: [id] }) }
  for (const q of l) {
    const s = q.steps[0], k: PoiKind | null = s.t === 'rob' ? s.poi : s.t === 'loot' ? s.shop : s.t === 'museum' ? 'museum' : s.t === 'silvester' ? 'shop' : null, p = k ? o.poi(k) : null
    if (p) dazu(`p${k}`, p.name, p, q.id)
    else if (s.t === 'go' && FEST[s.at]) dazu(s.at, FEST[s.at]!, o.place(s.at), q.id)
    else if (s.t === 'ski') dazu('ski', 'Skigebiet', o.ski, q.id)
    else dazu('toni', 'Toni', o.place('toni'), q.id)
  }
  return [...out.values()]
}
/** Beschriftung ohne Überlappung: Wichtiges zuerst, was nicht passt, fällt weg */
export class Platz {
  private l: Array<[number, number, number, number]> = []
  frei(x0: number, y0: number, x1: number, y1: number): boolean { if (this.l.some((q) => x0 < q[2] && x1 > q[0] && y0 < q[3] && y1 > q[1])) return false; this.l.push([x0, y0, x1, y1]); return true }
  sperr(x: number, y: number, r: number): void { this.l.push([x - r, y - r, x + r, y + r]) }
}
/** runde Zahl für den Maßstab */
export const massstab = (m: number): number => { const p = 10 ** Math.floor(Math.log10(m)); return p * (m / p >= 5 ? 5 : m / p >= 2 ? 2 : 1) }
