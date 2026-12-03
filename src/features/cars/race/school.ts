/** Schule Martinsfeld: große Schulanlage südlich hinter der Rennstrecke (außerhalb der Stadt). Reine Daten – Gebäude (als Bld mit kind 'school', Innenräume wie bei den Stadthäusern), Gelände, Lernplätze. Aussehen: schoolMesh.ts. */
export interface SRect { x0: number; x1: number; z0: number; z1: number }
const rc = (x0: number, x1: number, z0: number, z1: number): SRect => ({ x0, x1, z0, z1 })

/** Gelände der Schulanlage (Weltkoordinaten) */
export const SCHOOL_AREA: SRect = rc(-320, 320, -1560, -880)
/** Südgrenze der erweiterten Welt (die Rennstrecke liegt bei z = −800) */
export const WORLD_SOUTH = -1700

export type SchoolRoof = 'grey' | 'green' | 'white'
export interface SchoolBuilding { id: string; name: string; rect: SRect; h: number; /** Tür-Seite: 0 Süd, 1 West, 2 Nord, 3 Ost */ door: 0 | 1 | 2 | 3; roof: SchoolRoof; /** Turnhalle: ein großer Raum ohne Etagen */ hall?: boolean }
export const SCHOOL_BUILDINGS: ReadonlyArray<SchoolBuilding> = [
  { id: 'main', name: 'Hauptgebäude', rect: rc(-110, 50, -1480, -1432), h: 11, door: 2, roof: 'grey' },
  { id: 'wingA', name: 'Westflügel', rect: rc(-250, -130, -1470, -1410), h: 7.4, door: 2, roof: 'green' },
  { id: 'wingC', name: 'Nordflügel West', rect: rc(-270, -190, -1400, -1330), h: 7.4, door: 2, roof: 'green' },
  { id: 'wingD', name: 'Nordflügel Mitte', rect: rc(-170, -90, -1390, -1330), h: 7.4, door: 2, roof: 'green' },
  { id: 'square', name: 'Quadratbau', rect: rc(70, 150, -1480, -1400), h: 7.4, door: 2, roof: 'green' },
  { id: 'gym', name: 'Turnhalle', rect: rc(185, 285, -1400, -1290), h: 9, door: 1, roof: 'white', hall: true },
]
/** Pausenhof (gepflastert), Zufahrt von der Rennstrecke, Sportanlagen */
export const SCHOOL_YARD: SRect = rc(-285, 165, -1325, -1120)
export const SCHOOL_ROAD: SRect = rc(-10, 10, -1120, -815)
export const SCHOOL_TRACK = { cx: 180, cz: -1020, hx: 80, hz: 40, lane: 8 }
export const SCHOOL_COURTS: ReadonlyArray<SRect> = [rc(-190, -160, -1050, -1034), rc(-150, -120, -1050, -1034)]
/** Runde Sandspielplätze (Kreise) und kleine Sandflecken im Pausenhof */
export const SCHOOL_SAND: ReadonlyArray<{ x: number; z: number; r: number }> = [
  { x: -220, z: -1210, r: 10 }, { x: -170, z: -1180, r: 7 }, { x: -60, z: -1230, r: 9 }, { x: 20, z: -1190, r: 6 },
  { x: -130, z: -1290, r: 2.6 }, { x: -20, z: -1300, r: 2.2 }, { x: 110, z: -1250, r: 3 }, { x: 60, z: -1300, r: 2.4 },
]
/** Parkende Autos am Pausenhof (Farben) */
export const SCHOOL_CARS: ReadonlyArray<{ x: number; z: number; h: number; c: number }> = [
  { x: 40, z: -1135, h: 0, c: 0xb91c1c }, { x: 52, z: -1135, h: 0, c: 0x1d4ed8 }, { x: 64, z: -1135, h: 0, c: 0xe5e7eb }, { x: 76, z: -1135, h: 0, c: 0x111827 },
  { x: 88, z: -1135, h: 0, c: 0xca8a04 }, { x: 100, z: -1135, h: 0, c: 0x15803d }, { x: 130, z: -1150, h: Math.PI / 2, c: 0x9ca3af }, { x: 130, z: -1170, h: Math.PI / 2, c: 0x7c3aed },
]

export const inRect = (r: SRect, x: number, z: number, m = 0): boolean => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m
/** Liegt der Punkt im Schulgelände? Dort wird nicht geschossen. */
export const inSchoolArea = (x: number, z: number, m = 0): boolean => inRect(SCHOOL_AREA, x, z, m)
