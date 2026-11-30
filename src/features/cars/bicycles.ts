/** Fahrräder: vier Bauarten (vom Hardtail über Rennrad und Gravel bis zum Fully), jeweils in mehreren Farben. Im Fahrradlädle ausgestellt und zu kaufen. */
export const BICYCLE_KINDS = ['hardtail', 'rennrad', 'gravel', 'fully'] as const
export type BicycleKind = (typeof BICYCLE_KINDS)[number]
export const isBicycle = (kind: string): boolean => (BICYCLE_KINDS as readonly string[]).includes(kind)

export const BICYCLE_INFO: Record<BicycleKind, { label: string; desc: string; price: number; kmh: number }> = {
  hardtail: { label: 'Hardtail', desc: 'Robustes Mountainbike mit Federgabel vorn, hinten starr.', price: 300, kmh: 32 },
  rennrad: { label: 'Rennrad', desc: 'Leicht und schnell auf Asphalt – Rennlenker, dünne Reifen.', price: 700, kmh: 46 },
  gravel: { label: 'Gravel', desc: 'Allrounder für Straße und Feldweg mit Rennlenker.', price: 500, kmh: 38 },
  fully: { label: 'Fully', desc: 'Voll gefedertes Mountainbike für Trails und Abfahrten.', price: 1000, kmh: 30 },
}
export const BICYCLE_COLORS: Array<{ id: string; label: string; hex: string }> = [
  { id: 'rot', label: 'Rot', hex: '#dc2626' },
  { id: 'blau', label: 'Blau', hex: '#2563eb' },
  { id: 'gruen', label: 'Grün', hex: '#16a34a' },
  { id: 'schwarz', label: 'Schwarz', hex: '#1f2937' },
  { id: 'gelb', label: 'Gelb', hex: '#facc15' },
]
export interface BicycleOffer { id: string; name: string; kind: BicycleKind; color: string; colorLabel: string; price: number; sort: number }
/** Alle Angebote (gleiche IDs wie in der Datenbank, siehe Migration 0124). */
export const BICYCLE_OFFERS: BicycleOffer[] = BICYCLE_KINDS.flatMap((kind, i) => BICYCLE_COLORS.map((c, j) => ({
  id: `bike_${kind}_${c.id}`, name: `${BICYCLE_INFO[kind].label} ${c.label}`, kind, color: c.hex, colorLabel: c.label, price: BICYCLE_INFO[kind].price, sort: 100 + i * 10 + j,
})))
