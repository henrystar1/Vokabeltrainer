/** Fahrwerte je Fahrzeugart (Höchstgeschwindigkeit in km/h, Beschleunigung m/s², Lenkung, Bremse). Gemeinsam für Shop, Rennen und Bots. */
export interface KindStats { kmh: number; acc: number; turn: number; brake: number }
export const KIND_STATS: Record<string, KindStats> = {
  bus: { kmh: 130, acc: 10, turn: 1.25, brake: 26 },
  oldtimer: { kmh: 120, acc: 9, turn: 1.6, brake: 24 },
  kleinwagen: { kmh: 150, acc: 15, turn: 1.9, brake: 34 },
  monstertruck: { kmh: 150, acc: 13, turn: 1.45, brake: 28 },
  pickup: { kmh: 165, acc: 14, turn: 1.5, brake: 30 },
  suv: { kmh: 170, acc: 15, turn: 1.55, brake: 32 },
  kombi: { kmh: 175, acc: 15, turn: 1.7, brake: 33 },
  limousine: { kmh: 180, acc: 16, turn: 1.7, brake: 34 },
  buggy: { kmh: 185, acc: 19, turn: 2.1, brake: 34 },
  cabrio: { kmh: 210, acc: 18, turn: 1.85, brake: 36 },
  muscle: { kmh: 225, acc: 21, turn: 1.7, brake: 36 },
  rallye: { kmh: 235, acc: 22, turn: 2.1, brake: 40 },
  sportwagen: { kmh: 240, acc: 22, turn: 2.0, brake: 40 },
  gt: { kmh: 270, acc: 25, turn: 2.0, brake: 44 },
  hypercar: { kmh: 300, acc: 29, turn: 2.0, brake: 48 },
  rennwagen: { kmh: 320, acc: 33, turn: 2.2, brake: 52 },
  roadster: { kmh: 290, acc: 31, turn: 2.1, brake: 48 },
  supercar: { kmh: 330, acc: 31, turn: 2.1, brake: 50 },
  /** Jubiläums-Auto zum 200. Update; die goldene Version gewinnen nur die ersten 10 Goldjäger */
  zweihundert: { kmh: 330, acc: 32, turn: 2.15, brake: 51 },
  zweigold: { kmh: 340, acc: 34, turn: 2.2, brake: 52 },
  kristall: { kmh: 460, acc: 42, turn: 2.35, brake: 64 },
  /** Außendienst-Kombi von der linken Spur, nur als Belohnung (race/bohrfix.ts) */
  bohrfix: { kmh: 360, acc: 33, turn: 1.95, brake: 54 },
  /** SWAT-Panzerwagen: sehr schnell, schwer, hält viel aus (Schadensfaktor in KIND_TOUGH) */
  swat: { kmh: 310, acc: 30, turn: 1.8, brake: 50 },
  ambulance: { kmh: 190, acc: 17, turn: 1.55, brake: 36 },
  firetruck: { kmh: 150, acc: 13, turn: 1.35, brake: 30 },
  /** Sattelzug aus dem Hafen: Zugmaschine, der Auflieger hängt am Gelenk */
  servicewagen: { kmh: 150, acc: 12, turn: 1.4, brake: 27 },
  lkw: { kmh: 105, acc: 8, turn: 1.15, brake: 24 },
  /** Armee: Panzer (langsam, unverwundbar gegen Rammen), Kampfhubschrauber (eigene Flugphysik), schnelles Waffenauto */
  tank: { kmh: 70, acc: 9, turn: 1.3, brake: 30 },
  heli: { kmh: 250, acc: 20, turn: 2.0, brake: 30 },
  armycar: { kmh: 250, acc: 28, turn: 2.3, brake: 45 },
  /** KSK-Quad: wendig, schnell, unzerstörbar */
  quad: { kmh: 130, acc: 22, turn: 2.2, brake: 40 },
  /** Boote: Bootsverleih mäßig, Polizei/SWAT/Armee schnell, Seewache zügig */
  boat: { kmh: 90, acc: 12, turn: 1.4, brake: 14 },
  policeboat: { kmh: 140, acc: 18, turn: 1.7, brake: 18 },
  swatboat: { kmh: 150, acc: 19, turn: 1.7, brake: 18 },
  armyboat: { kmh: 130, acc: 16, turn: 1.5, brake: 18 },
  rescueboat: { kmh: 120, acc: 18, turn: 1.8, brake: 18 },
  jetski: { kmh: 175, acc: 26, turn: 2.6, brake: 20 },
  chopper: { kmh: 190, acc: 17, turn: 2.1, brake: 30 },
  crossbike: { kmh: 175, acc: 24, turn: 2.7, brake: 34 },
  sportbike: { kmh: 260, acc: 30, turn: 2.6, brake: 44 },
  hyperbike: { kmh: 420, acc: 40, turn: 2.4, brake: 54 },
  /** Fahrräder: treten wie bisher, bergab laufen sie wie Ski, Wheelie wie das Motorrad */
  ski: { kmh: 90, acc: 5, turn: 2.0, brake: 9 },
  hardtail: { kmh: 45, acc: 9, turn: 2.7, brake: 26 },
  rennrad: { kmh: 58, acc: 9.5, turn: 2.4, brake: 24 },
  gravel: { kmh: 50, acc: 9, turn: 2.5, brake: 24 },
  fully: { kmh: 44, acc: 9, turn: 2.8, brake: 28 },
}
export const kindStats = (kind: string): KindStats => KIND_STATS[kind] ?? KIND_STATS.kleinwagen
/** Tatsächliche Höchstgeschwindigkeit eines Autos: eigener Wert aus dem Shop, sonst der der Art. */
export const carKmh = (kind: string, kmh?: number | null): number => (kmh && kmh > 0 ? kmh : kindStats(kind).kmh)

/** Abmessungen der Karosserie in Metern (Länge × Breite) – gleiche Werte wie im 3D-Modell, dienen als Hitbox. */
export const KIND_DIMS: Record<string, { len: number; wid: number }> = {
  kleinwagen: { len: 3.9, wid: 1.8 }, limousine: { len: 4.8, wid: 1.9 }, kombi: { len: 4.8, wid: 1.9 }, bohrfix: { len: 4.8, wid: 1.9 }, suv: { len: 4.7, wid: 2.0 },
  pickup: { len: 5.3, wid: 2.0 }, cabrio: { len: 4.3, wid: 1.85 }, sportwagen: { len: 4.5, wid: 1.95 }, bus: { len: 6.6, wid: 2.2 },
  oldtimer: { len: 4.4, wid: 1.8 }, buggy: { len: 3.4, wid: 1.9 }, monstertruck: { len: 4.8, wid: 2.4 }, muscle: { len: 4.9, wid: 1.95 },
  rallye: { len: 4.1, wid: 1.85 }, gt: { len: 4.7, wid: 2.0 }, hypercar: { len: 4.6, wid: 2.05 }, rennwagen: { len: 5.0, wid: 2.0 },
  roadster: { len: 4.2, wid: 1.85 }, supercar: { len: 4.5, wid: 1.85 }, zweihundert: { len: 4.7, wid: 2.0 }, zweigold: { len: 4.7, wid: 2.0 }, kristall: { len: 4.7, wid: 2.0 }, swat: { len: 6.4, wid: 2.5 }, lkw: { len: 6.4, wid: 2.55 }, servicewagen: { len: 5.3, wid: 2.0 }, ambulance: { len: 6.2, wid: 2.3 }, firetruck: { len: 9.4, wid: 2.5 }, tank: { len: 7.4, wid: 3.6 }, quad: { len: 2.8, wid: 1.6 }, heli: { len: 8.5, wid: 3.0 }, armycar: { len: 4.8, wid: 2.2 },
  boat: { len: 6, wid: 2.4 }, policeboat: { len: 6, wid: 2.4 }, swatboat: { len: 6, wid: 2.4 }, armyboat: { len: 7.6, wid: 2.8 }, rescueboat: { len: 7.6, wid: 2.8 }, jetski: { len: 3.2, wid: 1.2 },
  chopper: { len: 2.6, wid: 0.9 }, crossbike: { len: 2.1, wid: 0.8 }, sportbike: { len: 2.1, wid: 0.8 }, hyperbike: { len: 2.2, wid: 0.8 },
  ski: { len: 1.8, wid: 0.6 }, hardtail: { len: 1.8, wid: 0.6 }, rennrad: { len: 1.8, wid: 0.6 }, gravel: { len: 1.8, wid: 0.6 }, fully: { len: 1.85, wid: 0.6 },
}
export const kindDims = (kind: string): { len: number; wid: number } => KIND_DIMS[kind] ?? KIND_DIMS.kleinwagen

/** Motorräder: legen sich in die Kurve (Modell und Kamera). */
export const BIKE_KINDS = ['chopper', 'crossbike', 'sportbike', 'hyperbike', 'hardtail', 'rennrad', 'gravel', 'fully', 'ski']
export const isBike = (kind: string): boolean => BIKE_KINDS.includes(kind)
/** Nur der Roadster kann kurz fliegen (2 s, danach 20 s laden). */
/** Fliegen können der Sky-Roadster und das Admin-Supercar. */
/** Eigene Autos (Admin), die fliegen können. */
export const CUSTOM_FLY = new Set<string>()
export const canFly = (kind: string): boolean => kind === 'roadster' || kind === 'supercar' || kind === 'swat' || CUSTOM_FLY.has(kind)
/** Schadensfaktor bei Aufprall: SWAT-Wagen nehmen bei 200 km/h nur etwa 10 % Schaden (statt ~42 %) */
export const KIND_TOUGH: Record<string, number> = { swat: 0.24, tank: 0.04, heli: 0.04, armycar: 0.35, quad: 0 }
/** Armee-Fahrzeuge: nur Beschuss der Armee verletzt den Fahrer (Rammen und Polizei nicht) */
export const isArmored = (kind: string): boolean => kind === 'swat' || kind === 'tank' || kind === 'heli' || kind === 'quad'
export const toughOf = (kind: string): number => KIND_TOUGH[kind] ?? 1
/** Admin je Autotyp: Bit 1 = kein Aufprallschaden, Bit 2 = kein Schussschaden (gilt für alle Spieler, kommt aus race_super_info) */
export const dmgOff: Record<string, number> = {}
export const setDmgConfig = (c: Record<string, number> | null | undefined): void => { for (const k of Object.keys(dmgOff)) delete dmgOff[k]; for (const [k, v] of Object.entries(c ?? {})) if (typeof v === 'number' && v > 0) dmgOff[k] = v }
export const crashDmgOn = (kind: string): boolean => ((dmgOff[kind] ?? 0) & 1) === 0
export const shotDmgOn = (kind: string): boolean => ((dmgOff[kind] ?? 0) & 2) === 0
/** Schussschaden-Faktor eines Autotyps (0 = Admin hat Schussschaden ausgeschaltet) */
export const shotTough = (kind: string): number => (shotDmgOn(kind) ? toughOf(kind) : 0)
/** Plätze im Auto: SWAT-Wagen 10, sonst die Einstellung des Admins */
export const seatsOf = (kind: string): number => (kind === 'swat' ? 10 : kind === 'quad' ? 2 : seatConfig.n)
export const FLY_SECONDS = 2
export const FLY_COOLDOWN = 20
/** Vom Admin eingestellt (gilt für alle): Flugdauer, Ladezeit (Sekunden) und ob sich das Auto im Flug seitwärts rollt. */
export const flyConfig = { sec: FLY_SECONDS, cool: FLY_COOLDOWN, roll: false }
export const setFlyConfig = (c: { sec?: number; cool?: number; roll?: boolean } | null | undefined): void => {
  flyConfig.sec = Math.max(1, Math.min(60, Number(c?.sec) || FLY_SECONDS))
  flyConfig.cool = Math.max(0, Math.min(300, Number(c?.cool ?? FLY_COOLDOWN)))
  flyConfig.roll = !!c?.roll
}
/** Rollwinkel (rad) im Flug: eine volle Drehung über die Flugdauer. */
export const flyRoll = (left: number): number => (flyConfig.roll && left > 0 ? Math.PI * 2 * Math.min(1, Math.max(0, 1 - left / flyConfig.sec)) : 0)
/** Höhe über der Straße (m) bei noch `left` Sekunden Flug: sanft hoch, oben halten, sanft runter. */
export const flyHeight = (left: number): number => {
  if (left <= 0) return 0
  const ramp = Math.min(0.45, flyConfig.sec / 3)
  const up = Math.min(1, (flyConfig.sec - left) / ramp), down = Math.min(1, left / ramp)
  const k = Math.max(0, Math.min(up, down))
  return 6.5 * k * k * (3 - 2 * k)
}

/** Das Admin-Supercar: virtuelles Auto (nicht im Shop), rot, Tempo stellt der Admin ein (Standard 700 km/h). */
export const SUPERCAR_ID = 'supercar'
export const SUPERCAR = { id: SUPERCAR_ID, name: 'Admin-Hyperion', kind: 'supercar', color: '#dc2626', top: 700 }

/** Sitzplätze je Auto (Admin im Showroom, Standard 4). */
export const seatConfig = { n: 4 }
export const setSeats = (n: number | null | undefined): void => { seatConfig.n = n && n >= 1 && n <= 8 ? Math.floor(n) : 4 }
