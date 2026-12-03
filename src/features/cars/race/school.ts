/** Schule Martinsfeld: große Schulanlage südlich hinter der Rennstrecke (außerhalb der Stadt). Reine Daten – Gebäude (als Bld mit kind 'school', Innenräume wie bei den Stadthäusern), Gelände, Lernplätze. Aussehen: schoolMesh.ts. */
export interface SRect { x0: number; x1: number; z0: number; z1: number }
const rc = (x0: number, x1: number, z0: number, z1: number): SRect => ({ x0, x1, z0, z1 })

/** Gelände der Schulanlage (Weltkoordinaten) */
export const SCHOOL_AREA: SRect = rc(-190, 230, -1420, -880)
/** Südgrenze der erweiterten Welt (die Rennstrecke liegt bei z = −800) */
export const WORLD_SOUTH = -1700

export type SchoolRoof = 'grey' | 'green' | 'white'
export interface SchoolBuilding { id: string; name: string; rect: SRect; h: number; floors: number; /** Tür-Seite: 0 Süd, 1 West, 2 Nord, 3 Ost */ door: 0 | 1 | 2 | 3; roof: SchoolRoof; /** Turnhalle: ein großer Raum ohne Etagen */ hall?: boolean; /** Pavillon mit Glasfronten */ glass?: boolean }
/** Anordnung wie auf dem Luftbild: oben (Süden) das Hauptgebäude mit Solardach, links davon die Glas-Pavillons mit Gründach, in der Mitte der Quadratbau, rechts die Turnhalle; davor der Pausenhof, unten (zur Rennstrecke) die Sportanlagen. Alles einstöckig, nur das Hauptgebäude hat zwei Etagen. */
export const SCHOOL_BUILDINGS: ReadonlyArray<SchoolBuilding> = [
  { id: 'main', name: 'Haupthaus', rect: rc(-70, 50, -1400, -1366), h: 7.4, floors: 2, door: 2, roof: 'grey' },
  { id: 'pav1', name: 'Pavillon 1', rect: rc(-160, -100, -1392, -1346), h: 4.2, floors: 1, door: 2, roof: 'green', glass: true },
  { id: 'pav2', name: 'Pavillon 2', rect: rc(-96, -40, -1356, -1312), h: 4.2, floors: 1, door: 2, roof: 'green', glass: true },
  { id: 'pav3', name: 'Pavillon 3', rect: rc(-160, -108, -1336, -1290), h: 4.2, floors: 1, door: 2, roof: 'green', glass: true },
  { id: 'square', name: 'Quadratbau', rect: rc(70, 118, -1396, -1348), h: 4.2, floors: 1, door: 2, roof: 'green', glass: true },
  { id: 'gym', name: 'Turnhalle', rect: rc(140, 216, -1390, -1310), h: 8, floors: 1, door: 1, roof: 'white', hall: true },
]
/** Pausenhof (gepflastert), Zufahrt von der Rennstrecke, Sportanlagen */
export const SCHOOL_YARD: SRect = rc(-175, 125, -1282, -1150)
export const SCHOOL_ROAD: SRect = rc(-8, 8, -1150, -815)
export const SCHOOL_TRACK = { cx: 120, cz: -1060, hx: 62, hz: 30, lane: 7 }
export const SCHOOL_COURTS: ReadonlyArray<SRect> = [rc(-150, -122, -1090, -1075), rc(-112, -84, -1090, -1075)]
/** Runde Sandspielplätze (Kreise) und kleine Sandflecken im Pausenhof */
export const SCHOOL_SAND: ReadonlyArray<{ x: number; z: number; r: number }> = [
  { x: -140, z: -1215, r: 9 }, { x: -100, z: -1250, r: 6 }, { x: -50, z: -1220, r: 8 }, { x: 20, z: -1250, r: 5.5 },
  { x: -75, z: -1180, r: 2.4 }, { x: 40, z: -1190, r: 2.2 }, { x: 95, z: -1235, r: 2.8 }, { x: 70, z: -1172, r: 2.2 },
]
/** Parkende Autos am Pausenhof (Farben) */
export const SCHOOL_CARS: ReadonlyArray<{ x: number; z: number; h: number; c: number }> = [
  { x: 30, z: -1160, h: 0, c: 0xb91c1c }, { x: 42, z: -1160, h: 0, c: 0x1d4ed8 }, { x: 54, z: -1160, h: 0, c: 0xe5e7eb }, { x: 66, z: -1160, h: 0, c: 0x111827 },
  { x: 78, z: -1160, h: 0, c: 0xca8a04 }, { x: 90, z: -1160, h: 0, c: 0x15803d }, { x: 112, z: -1200, h: Math.PI / 2, c: 0x9ca3af }, { x: 112, z: -1220, h: Math.PI / 2, c: 0x7c3aed },
]

export const inRect = (r: SRect, x: number, z: number, m = 0): boolean => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m
/** Liegt der Punkt im Schulgelände? Dort wird nicht geschossen. */
export const inSchoolArea = (x: number, z: number, m = 0): boolean => inRect(SCHOOL_AREA, x, z, m)
