import type { PoiKind } from './poi'
/** Wandfarben der Läden (statt der normalen Hausfarbe); eigene Datei, damit poi.ts und poiFacade.ts sich nicht gegenseitig importieren */
export const POI_WALL: Partial<Record<PoiKind, number>> = { shop: 0x0f8ea6, gym: 0x6b1d4a, bikes: 0x7fb516, weapons: 0x6b3a1d, jewel: 0x2a2140, cars: 0xe8eaec, factory: 0x8a9096, casino: 0x4a1024 }
