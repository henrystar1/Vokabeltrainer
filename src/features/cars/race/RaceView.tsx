import { Suspense, lazy, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'
import { checkGameDbs, gameClientFor, gameDbBlocked, gameDbsLoaded, onGameDbsChange, slotForKey, whenGameDbsReady } from '../../../lib/gameRealtime'
import { DMG_MAX, botInput, crash, packLimit, startCar, statsFor, stepCar, type Bot, type Car, type CarStats, type Input } from './physics'
import { TRACKS, buildTrack, curveAhead, isOpen, pointAt, project, trackKey, type TrackDef } from './track'
import { assistSteer, buildRaceLine } from './line'
import { createFx } from './fx'
import { inLake, inLakeArea, inSea, inWater, isLakeFrozen, setLakeFrozen, lakeFrozenFor, iceSlide, lakeClamp, lakeEject, onPier, boatSlots, SEA_BOATS, seaClamp, waterBed, waterLevel, isBoat, SWIM_SECONDS, rescueLanding, DOCKS, dockRoot, SCHWIMM_ZEIT, sinkLage } from './lake'
import { canFly, carKmh, flyHeight, flyRoll, crashDmgOn, isArmored, isBike, kindDims, seatsOf, shotTough } from '../stats'
import { useRaceCars, type RaceCarOption } from './useRaceCars'
import { PARK, PARK_TOP, parkSurfaces, inParkXZ } from './parkhaus'
import { Recorder, type Kill } from './replay'
import { startReplay, type Replay, type ReplayUi } from './replayMesh'
import { SNIPE, sniperHit, stepSniper, type Sniper } from './sniperHeli'
import { HELI_POL, aimShooter } from './policeHeli'
import { loadFit, packFit, readFit, saveFit, type Fit } from './outfit'
import { ladeMenschen } from './menschDaten'
import { alleStufen, tickMenschen } from './menschMesh'
import { makeGpuUhr } from './gfx/gpuUhr'
import { anzugUhr, uhrVon, type Uhr } from './anzugUhr'
import { hausFlug, lochVoraus, ruineBei } from './hausflug'
import { leuteVorrat, makeHuman } from './humanMesh'
import { dressFit } from './outfitMesh'
import { makeCockpit } from './cockpitMesh'
import { hochziehen, makeJetCockpit } from './jetCockpit'
import { makeMates, seating } from './cabinMates'
import { cabinOf as cabSpec, placesOf, rearPlace, type Place } from './cabinSpec'
import { duckUnder, easeBack, enclosed, freeBack } from './chaseCam'
import { BRIDGES, ARMY, CASINO, CASINO_COPS, HEHLER, TUNER, CITY, FIRE, GARAGES, HOSPITAL, POLICE, yardH, bridgeAt, bridgeH, city, inPark, roofH, tunnelClamp, tunnelD, tunnelRamp } from './city'
import { nodePos, type TDir, type TNode } from './traffic'
import { Verkehr, neueFahrt, ort, type Fahrt, type Hindernis } from './verkehr'
import { hillH, hillSlope } from './mountains'
import { AIR_SPEC, makeAircraft, type AirKind } from './aircraftMesh'
import { makeRamp } from './shipMesh'
import { AIRPORT, rollOrt, rollWeg, rollen, type Rollen, PILOT_COCKPIT, PILOT_LANDING, PILOT_ROUTE, airSpotNear, airportClear } from './airport'
import { inSchoolArea } from './school'
import { farmSpotNear } from './farm'
import { pilotSpotNear } from './airportRooms'
import { lernSpotNear } from './customData'
import { loadCustomWorld } from './customWorld'
import { schoolSpotNear } from './schoolRooms'
import type { HubApi } from '../../world/HubWindow'
import Banners from '../../gamechat/Banners'
import SideChat from '../../gamechat/SideChat'
import ClipFenster from '../../gamechat/ClipFenster'
import ClipTaste from '../../gamechat/ClipTaste'
import FotoFenster from '../../gamechat/FotoFenster'
import { fotos } from '../../gamechat/foto'
import HelmHud, { type HelmWerte, type HelmZiel } from './HelmHud'
import { LAGE0, Lumi, bericht, lumi, type Befehl, type Lage } from './stimme'
import { Mitschnitt, clips } from '../../gamechat/clip'
import FunkLeiste, { useFunk } from '../../gamechat/FunkLeiste'
import { funk } from '../../gamechat/funk'
import { Gezeigt, zuschauer } from '../../gamechat/zuschauen'
import ZuschauFenster from '../../gamechat/ZuschauFenster'
import { Icon } from '../../gamechat/icons'
import { gameChat } from '../../gamechat/store'
import { useChat } from '../../gamechat/useChat'
import { createPortal } from 'react-dom'
import { useLocks } from '../../locks/LocksProvider'
import type { PlaceId } from '../../world/places'
import { CHASE_MAX_MS, chaseCar, clearLine, copDrive, type BotMem, type Role } from './chase'
import ChasePanel, { type ChaseApi, type ChaseUi, type Peer } from './ChasePanel'
import type { Up } from '../tuning'
import { carList, raceChaseReward, raceReward, raceSubmit } from '../../../services/cars'
import { useWalletOptional } from '../../koins/WalletProvider'

export interface RaceCarInfo { /** Auto-ID im Shop (für die Rangliste) */ id?: string; /** Tuning-Stufen */ up?: Up; name: string; kind: string; color: string; /** eigene Höchstgeschwindigkeit des Autos (km/h) */ top?: number | null }
const TOP_MIN = 20
type Key = 'gas' | 'brake' | 'left' | 'right' | 'fly' | 'jump'
export interface RaceStanding { name: string; ms: number | null; me?: boolean }
/** Höhe über dem Boden: Flug oder Brücke (der höhere Wert zählt). */
/** Planeten als feste Kugeln (die Landeplatte obenauf bleibt frei) */
const SPACE_BODIES = PLANETS.map((p) => ({ x: p.x, y: p.y - 13, z: p.z, r: p.r + 14 }))
const wrapA = (d: number): number => { while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d }
let levelAir = false  // Stadt: Auto bleibt in der Luft gerade
// Gelände/Dächer gibt es nur in der Stadt (Rennstrecken nutzen dieselben Koordinaten ohne Berge und Häuser)
const camGround = (x: number, z: number): number => { if (!levelAir) return 0; const r = roofH(x, z), b = r > 3 ? buildingAt(x, z) : null; return Math.max(hillH(x, z), b ? roofSurf(b, x, z) : r) }
/** wie camGround, dazu die Decks der großen Schiffe (Jets, Hubschrauber) */
const flugGrund = (x: number, z: number): number => Math.max(camGround(x, z), deckHoch(x, z), bwHoch(x, z), x < -1000 ? villaHoch(x, z) : 0)
const carY = (c: { fly: number; lvl?: number; x: number; z: number; y?: number }): number => {
  if (c.lvl === -1) return -tunnelD(c.x, c.z)
  // y kann negativ sein (Parkhaus unter der Erde): dann nicht auf 0 hochziehen
  const base = c.lvl ? Math.max(bridgeH(c.x, c.z), c.y ?? 0) : levelAir ? Math.max(c.y ?? 0, yardH(c.x, c.z)) : c.y ?? 0
  return c.fly > 0 ? Math.max(flyHeight(c.fly), base) : base
}
/** Neigung der Nase: im Looping eine volle Drehung, sonst nach Steigen/Fallen (Rampen, Sprünge) */
const pitchOf = (c: { loop?: number; vy?: number; v: number; x?: number; z?: number; h?: number; y?: number; lvl?: number }): number => {
  if ((c.loop ?? 0) > 0) return -(c.loop ?? 0)
  // am Berg: Nase folgt der Steigung
  if (c.x !== undefined && c.z !== undefined && c.h !== undefined && (c.lvl ?? 0) === 0 && levelAir && (c.y ?? 0) <= hillH(c.x, c.z) + 0.35 && hillH(c.x, c.z) > 0.05) return -Math.atan(hillSlope(c.x, c.z, c.h))
  // Stadt: in der Luft bleibt das Auto gerade (nicht nach oben/unten kippen)
  if (c.x !== undefined && c.z !== undefined && (c.y ?? 0) > camGround(c.x, c.z) + 0.6 && levelAir) return 0
  return -Math.max(-0.6, Math.min(0.6, Math.atan2(c.vy ?? 0, Math.max(Math.abs(c.v), 8))))
}

interface Props {
  trackId: number
  /** Eigene (gemalte) Strecke statt einer festen */
  custom?: TrackDef
  laps: number
  me: RaceCarInfo
  /** Fahrassistent (Ideallinie) darf eingeschaltet werden: Supercar */
  assistOk?: boolean
  bots?: Array<RaceCarInfo & { skill: number }>
  online?: { gameId: string; userId: string; players: Array<{ id: string; name: string }>; /** Offene Lobby: Mitspieler kommen und gehen jederzeit, sie werden aus den Funkdaten angelegt */ open?: boolean; /** eigener Anzeigename (offene Lobby) */ name?: string; /** gewählte Autos aller Spieler (vom Server) */ cars?: Record<string, { name?: string; kind: string; color: string; top?: number | null }> }
  /** Zielzeit melden (Millisekunden seit Start der Ampel) */
  onFinish?: (ms: number) => void
  onAgain?: () => void
  onExit?: () => void
  /** Spielmodus: füllt immer die ganze Seite; `open` öffnet ein Fenster (z. B. nach Klick auf einen Hinweis), `leave` geht zur normalen Website */
  home?: { open: { path: string; n: number } | null; leave: () => void }
}

export interface AirUi { kmh: number; alt: number; thr: number; climb: number; stall: boolean; gear: boolean; ground: boolean; ship: boolean; auto: boolean; /** Kunstflugzeug: künstlicher Horizont */ kunst: boolean }
interface Remote { /** 1 = fliegt im Wingsuit (Neigung, Rolle), 2 = am Fallschirm */ ws?: number[]; schirm?: import('three').Group; flog?: boolean; /** Blaulicht an */ bl?: boolean; /** gewählter Sitzplatz (0 = Steuer) */ ps?: number; /** seit wann er seinen Anzug trägt */ uhr?: Uhr; /** steuert das U-Boot: Neigung */ sf?: number; /** Kleidung (outfit.ts) */ of?: string; /** zuletzt getragene Kleidung (auch im Auto) */ fit?: string; /** lehnt sich aus dem Fenster: Weltwinkel, Neigung, Ausrüstungs-Maske */ lw?: [number, number, number]; /** Panzerturm: Drehung und Rohr */ tw?: [number, number]; vx?: number; vz?: number; ug?: string; lean?: LeanRig; zz?: number; gr?: number; /** sitzt am Geschütz des Fahrzeugs `rd` */ gs?: boolean; /** Kunststück, Rutschen oder Tauchen (tricks.ts) */ tk?: number[]; /** Fallhöhe bis zum Eintauchen */ fallY?: number; bomb?: boolean; /** Sterne aus: Polizei-Bots lassen ihn in Ruhe */ ns?: boolean; /** Rückstoß nach einem Panzerschuss */ kickAt?: number; id: string; name: string; kind: string; color: string; x: number; z: number; h: number; v: number; tx: number; tz: number; th: number; total: number; ft: number | null; seen: number; dmg: number; slip: number; fl: number; lv?: number; yy?: number; pt?: number; rl?: number; hd?: boolean; ad?: boolean; wk?: boolean; wc?: string; ex?: number; pc?: number; pcAt?: number; rd?: string; ro?: 'b' | 'c'; bt?: boolean; dn?: boolean; dc?: string; od?: string; mesh?: import('three').Group }

import { buildingAt, layoutOf, walkNav } from './interior'
import { RaceNet, setNetzWahl, type NetWahl, makePeer, peerRate, type NetMode } from './raceNet'
import { NO_PROBE, NetLog, explain, probe, type Cause, type NetView } from './netDiag'
import NetPanel from './NetPanel'
import { carUpgrade, raceGoldGet, raceGoldTake, raceLootPay, raceNetGet, raceAtmPay, raceDutyPay, raceGearList, raceRevivePay } from '../../../services/cars'
import WeaponShop from './WeaponShop'
import BikeShop from './BikeShop'
import Movable from './HudMove'
import { loadLayout, saveLayout, type HudLayout } from './hudLayout'
import PianoPanel from './PianoPanel'
import CranePanel from './CranePanel'
import ForkliftPanel from './ForkliftPanel'
import { CRANE, activeCrane } from './crane'
import { MEISTERIN } from './frachtSys'
import GangPanel, { type GangApi } from './GangPanel'
import { aufArmen, makeGang } from './gangSys'
import { splitter } from './raketenBahn'
import { makeSilvester, type SilvUi } from './silvesterSys'
import { saison, silvesterNacht, neuesJahr, type Art as SilvArt } from './silvester'
import AbsturzKarte from './AbsturzKarte'
import Bergladen from './Bergladen'
import { Fahrtenschreiber, type Bericht } from './absturz'
import SilvesterLeiste, { SilvBild, SilvesterKarte, SilvesterZahl, SilvesterZuenden } from './SilvesterLeiste'
import { huetteIn, huetteStrahl } from './huette'
import { FORK, activeForklift } from './forklift'
import { PORT, applyYard, hullPush, portPush, portSpotNear, setYardSync, type Ship } from './port'
import { isBicycle } from '../bicycles'
import { stepHeli } from './heli'
import { addGear, gearFromList, gearMask, NO_GEAR, PLANE_BIT, PLANE_LEG, SPACE_BIT, planeKindOf, type FlyKind, type GearSet } from './gear'
import { PLANES, achsen, autoLand, climbOf, newHover, parkAir, stepAir, stepHover, type Air, type AirIn, type AirWorld, type Crash, type Hover, type HoverIn, type PlaneKind } from './flight'
import { ROVER_SPEC, TRACTOR_SPEC, stepWheeled, wheeledAt, type Wheeled } from './wheeled'
import { newGuard, thinkGuard, type Guard } from './guardAi'
import { bindKeys } from './keys'
import { cityLift, feetY, installLift, liftCamera, liftSlope } from './gfx/lift'
import { streetAt } from './streets'
import { Outbox, netRate, retryWait } from './netPace'
import { BALANCE, LIFT, OVER, newWheelie, stepWheelie, wheelieMult } from './wheelie'
import { poseRider } from './bikeMesh'
import { FALCON_BIT } from './falconSuit'
import { BootMeter, Settle, worldPart, type BootPhase } from './boot'
import { animatePlane } from './planeMesh'
import { treePush } from './forest'
import { BAD, LOUNGERS, POOLS, badSpot, inBad, inBath, onBoard, slideAt, slideStep, waveAt, type SlideId } from './freibad'
import { makeSplash } from './splash'
import { airPose, divePose, netPose, newTrick, readPose, slidePose, swimPose, trickEnd, trickPress, trickStep, type Trick, type TrickKey } from './tricks'
import { EgoBody, nearCopy } from './egoBody'
import { buildFreibad } from './freibadMesh'
import GunIcon from './GunIcon'
import { customKinds } from '../customCar'
import { onTop, roofSurf } from './roofs'
import { makeBoom } from './boom'
import { FERTIG, STUFE, makeBoosters } from './boosters'
import { aufstehen, fallen, tickFalls } from './falls'
import { makeSeat, rocketGeo } from './rocketMesh'
import { copyDents, dentCar, sweepDents, undent, wheelBit, wheelLoss } from './dents'
import { feelOf, hasFeel } from './feel'
import { makeGlass, panesHit } from './panes'
import DriveHud, { type NavUi } from './DriveHud'
import { guide, streetRoute, type Pt } from './route'
import { playerColor } from './playerColor'
import { PLACES, paintStreets, paintWorld } from './worldMap'
import { AirPanel, Schubhebel, Tile } from './Hud'
import BigMap, { type BigMapData } from './BigMap'
import { MAX_BOTS, SKILLS, makeBots, type BotCtx } from './adminBots'
import { makeSafeNav } from './walkSafe'
import { TITEL, kanten } from './einsatz'
import { makeEinsatz, type EinsatzUi } from './einsatzSys'
import { VAN_ID, type Auftrag, makeSonder, parkplatzNahe } from './sonder'
import { RETTER_JOBS, makeRetter, type RetterJob } from './retter'
import { makeHof } from './hofSys'
import { makeMeer, type Modus } from './meerSys'
import { KAPITAEN } from './stilleSys'
import { W_SPEZ, makeWasserjagd } from './wasserjagd'
import { BRUECKEN, kanalBoot, kanteZu } from './fluss'
import { KATAPULT, LIFT as T_LIFT, SCHIFFE, TB, T_JETS, traegerLage, aufTraeger, bootStoss, deckHoch, deckPush, insSchiff, raumVon, vomSchiff } from './meer'
import { EinsatzKarte, EinsatzSpiel } from './EinsatzUi'
import { setDutyState } from '../../world/dutyStore'
import { CITY_FOG, setFireLadder } from './scene'
import { WOBBLE, shake, shotBlocked as schussFrei0, shotHit, shotWallT } from './shoot'
import { COP_GAP, COP_PACE, COP_RUSH, keepGap, rankOf, stopDist } from './cops'
import { gunRoom, loadCarry, regainGuns, releaseGuns, saveCarry, seizeGuns, syncCarry, toggleBaton, toggleCarry, type Carry } from './carry'
import WeaponStash from './WeaponStash'
import SchrankPanel, { type SchrankUi } from './SchrankPanel'
import { imSchrank, ladeSchrank, merkSchrank, type Ding as SchrankDing } from './schrank'
import { EntryShow, packEntry, readEntry, type Entry } from './entryNet'
import { suitReady } from './ironSuit'
import { addSpaceSuit, spaceSuitProgress } from './spaceSuit'
import { seatWalker, setQuadWeapon } from './quad'
import { putOnSkis } from './skiMesh'
import { HEAD_START, buildCellBars, guardState, newJail, pickLock, tickJail, type Jail } from './jail'
import { inZone, needleAt, newNeedle, type Needle } from './timing'
import { KEEP_MAX, STATIONS, STATION_NAME, WORK, newJob, productOf, stationNow, tickJob, workJob, yieldOf, type Job, type ProductId } from './factory'
import { FactoryPanel } from './FactoryPanel'
import { sitOn, alongRoute, besideCar, doorOf, driverSpot, enterAt, enterSpot, flip, jackAt, poseEntry, routeLen, routeSide, toCar, ENTER, JACK } from './jack'
import { hasDoor, openRig, type DoorDims, type DoorRig } from './carDoor'
import { HULL, aimAt, aimOff, boardAt, boardRoute, boardSide, isBoardKind, obbDist, obbPush, openOf, poseBoard, poseThrown, rigOf, stepAim, walkTime, type Aim, type BoardKind, type Obb } from './tankCtl'
import { CONVOY, PART_SIZE, count, distAt, downOf, freeBag, hurt, loops, merge, newHeist, onRoad, pack, poseOn, routeOf, slotOf, unpack, type Heist, type Part } from './convoy'
import { makeMoneyTruck } from './convoyMesh'
import { CARRY, CHIEF, COPS_DOOR_MS, CS, HACKS, HELI_MS, JOB_MS, TIMELOCK_MS, guardOut, innerWall, laserHit, zoneOf, mergeCasino, newCasino, onWay, readCasino, vaultOpen as csVaultOpen, ventWay, wayLen, type CasinoJob, type PlanId } from './casino'
import { buildCasino } from './casinoMesh'
import { BRAND_SCHADEN, NACHBRENNEN, makeBrand, type Brand } from './brand'
import { buildMuseum } from './museumMesh'
import { makeMuseum } from './museumSys'
import { CasinoPanel } from './CasinoPanel'
import { CasinoGuards } from './casinoGuards'
import CasinoGames, { type TableApi } from './CasinoGames'
import { CasinoTable, GAME_NAME, TABLES, seatNear, type GameKind, type Seat } from './casinoPlay'
import { buildTuner } from './tunerMesh'
import { TunerPanel, type TunerUi } from './TunerPanel'
import { applyGlow, canGlow, getGlow, setGlow, tickGlow, validGlow } from './underglow'
import { JUMP_CD, JUMP_V, MAGNET, isZwei, newZwei, nextCoin, stepZwei } from './zweiCar'
import { setColor } from '../carPrefs'
import type { UpPart } from '../tuning'
import { buildHehler } from './hehlerMesh'
import { COINS, GOALS, GOAL_TEXT, goldCoins, loadGold, saveGold } from './goldCoins'
import { buildGold } from './goldMesh'
import { BAG_VALUE, BANK_VALUE, CASINO_VALUE, MAX_PAY, bankShare, fencePrice } from './lootValue'
import { SHOT, ShotBox, incoming as shotNear, readShots, splash } from './shotNet'
import { NPC_CLASS, inSight, nextClass, type NpcClass } from './patrol'
import { LeanRig, leanSide, winOf } from './driveBy'
import { buildVent, ventAt, ventLen, VENT } from './vent'
import { QuestHud, QuestPanel, type QuestUi } from './QuestPanel'
import { addDone, loadDone, questOf, startQuest, stepOf, targetOf, tickQuest as questStep, type PlaceKey, type QuestRun, QUESTS } from './quests'
import { RANGE as TARGETS, atRange, BUNKER, DEFAULT_LOADOUT, HATCH_MS, LIFT_MS, bunkerSpotNear, inBunkerHall, liftY, parseLoadout, type KskLoadout } from './bunker'
import { buildBunker } from './bunkerMesh'
import { DronePanel, QuadTunePanel, type DroneData } from './BunkerPanel'
import { raceKskGet, raceMyRoles, raceShipBuy, raceShipGet, raceHouseBuy, raceHouseList, raceHousesPublic, raceHouseSave, raceKskMissionPay } from '../../../services/cars'
import { bedWake, ensureBed, hasBed, sanitizeFurn, sanitizeWall, HOUSE_PRICE, MAX_GARAGE, wallColors, garageDoor, garageOut, furnRects, houseById, houseEligible, houseId, furnDef, parseHouses, villaAllowed, wallCams, type Furn, type HouseData, type HouseStyle, type StoredCar, type WallCam } from './house'
import { makeHouseWorld, makeWallCamMeshes } from './houseMesh'
import { dawnDelta, nightness } from './daynight'
import { blitzAt, haftung, weatherAt } from './weather'
import { strasse } from './feel'
import { FurnitureEditor, GaragePanel, MissionPanel, PlaneMapPanel } from './HousePanels'
import type { Bld } from './city'
import { makeViewGun } from './viewGun'
import { reloadSounds } from './reload'
import { STRIKE_MS, armUp, tragArme, kickGun, muzzleOf, portOf, holdGun } from './gunMesh'
import { GUNS, GUN_BITS, GUN_ORDER, Magazine, falloff, isSniper, type GunKind } from './guns'
import { makeGunFx } from './gunFx'
import { hallStep } from './hallNav'
import { Wanted, searchRadius } from './wanted'
import { DRILL_S, LOOT_MIN, LOOT_NAME } from './shopPlan'
import { setSfx, sfx, sfxOn, sfxPort, sfxSpur } from './sfx'
import { HP_MAX, fallSchaden, footConfig, pushAt, groundAt, hpCfg, carHit, exitFromCar, nearestCar, newWalker, stepWalker, type Walker } from './foot'
import { IRON } from './ironman'
import { buildSpace } from './spaceMesh'
import { ALIEN, alienHitBy, alienHurt, alienStep, newAlien, nearOwnHouse, nextVisit, spawnAround, type Alien } from './alien'
import { makeAlienMesh, makeUfoMesh, poseAlien } from './alienMesh'
import { autoStep, type Auto } from './autopilot'
import { getShipHouses, SHIP_CLIMB, shipInVoid, SHIP_CEIL, SHIP_KIND, SHIP_PRICE, SHIP_SPEED, setShipHouses, shipPad, ALL_TARGETS, BRIDGE, SPACE_Y, FLIGHT, PLANETS, RESEARCH, ROCKET, burnsOnFoot, nearSuitLocker, SEATS, SPACE_CEIL, gravityAt, researchTask, type ResearchTask, nearCabin, nearPad, planetAt, researchInfo, researchNear, researchPos, rocketPose, targetById, type Target } from './space'
import { poseWalker } from './walkerMesh'
import { blockCars, carTopOf, setSolidCars, type SolidCar } from './carSolid'
import { APP_UPDATE } from '../../../version'
import { RearCrew, REAR_POST, isSwat, poseRear, rearAt, rearRoute } from './swatDoors'
import { SWAT_GUN, aimRig, easeLift, easeShake, gunAim, gunDir, gunPivot, pickTarget } from './swatGun'
import { addBaton, makeMedic, makeSwatMan } from './swatMan'
import { zugOrt, CAR_LEN, LINES, PLATFORM, WRACK_S, carPose, dauer, fahrplan, imWagen, roofY, seiten, stationSpot, trainAt, trainBoxes, transitSpotNear, wracke, zugBruch, zugWeg, type TransitSpot } from './transit'
import ZugHud, { type ZugUi } from './ZugHud'
import { AREAS, SEAT_Y, SKI, axisOf, cabinAt, cabinFloorY, cabinSeat, cabinWalkIn, pickSeat as pickCabinSeat, type Cabin, cabinState, dockedCabin, skiSpotNear, stationPos, stationPush, type SkiSpot, type SkiStation } from './skiarea'
import { GATE_PENALTY, runTime, skiGates, startRun, tickRun, type SkiRun } from './skirun'
import { POI_COLOR, POI_LETTER, hospitalBed, pois, spotNear, type Poi, type PoiKind, type SpotKind } from './poi'
import VocabShop from './VocabShop'
import { makeEinkauf, type KaufItem } from './einkauf'
import { racePerkInfo, raceBankClaim, raceBankEnd, raceBankPay, raceBankStatus, type RacePerks } from '../../../services/cars'
import { useAuthOptional } from '../../auth/AuthProvider'
import { usePlusOptional } from '../../plus/PlusProvider'
import { cityPush } from './city'
import LangToggle from '../LangToggle'
import { errorMessage } from '../../../lib/errors'
import { PIET, makeInsel, type InselJob } from './inselSys'
import { makeBau } from './bauSys'
import { makeVilla, type VillaZiel } from './villaSys'
import { platzName, platzVon, wahlVon, type Wahl } from './sitzwahl'
import { questOrte, type QuestOrt } from './questOrte'
import { makeAnsager } from './bahnansage'
import { blauschein } from './blaulicht'
import { einschuss, kopierLoecher, ohneLoecher } from './einschuss'
import { makeBaumodus, type BauTeil, type BauUi, type Baumodus } from './baumodus'
import BauLeiste, { BauBild } from './BauLeiste'
import { bkPush, bkTop, bkAlle, bkHindernis, bkIn, bkMax, bkMitte, bkOhne, bkPfad, bkStrahl, bkUnter, bkVersion, bkZahl } from './baukasten'
import { PARK_FERN, PARK_LEER, PARK_NAH, parkAutos } from './parkAutos'
import AufzugTafel from './AufzugTafel'
import { makeTurm } from './turmSys'
import { makeBurg } from './burgSys'
import { makeLkw } from './lkwSys'
import { ruestung } from './ritterForm'
import { WING, newWing, wingAn, wingPose, wingStep, type Wing } from './wingsuit'
import { T_BETTEN, amTurm, anBurg, bwHoch, ragtAuf, bwIn, bwPush, bwStrahl, drinnenBw, raumHoehe } from './bauwerk'
import { HAUS, HELIPAD, V_AUTOS, V_MOEBEL, VILLA, inVilla, villaHoch, villaPush, villaRaum } from './villa'
import { KRAFT, makeKern } from './kernSys'
import { KELLER, inKeller, kellerClamp, kellerHoehe } from './keller'
import { makeMine } from './mineSys'
import { makeKrater } from './kraterMesh'
import { krater } from './krater'
import { durchLoch, ruinen } from './schaden'
import { mHoehe, mineClamp } from './mine'
import { GR, PFEILER, fels, grubeFlug, imMund, pfeiler } from './grube'
import { makeGrube } from './grubeSys'
import { makeSpeicher } from './gfx/speicher'
import { AutoQuality, DynRes, QUALITY, loadQuality, saveQuality, type Quality, type QualityPick } from './gfx/quality'
import { hillH as hillHeight } from './mountains'

const COUNT_MS = 4500
/** Offene Felder: Wartezeit zwischen zwei Reparaturen (ohne Totalschaden) */
const REPAIR_CD_MS = 12000
const ClothesShop = lazy(() => import('./ClothesShop'))
const KernSchau = lazy(() => import('./KernSchau'))
const HubWindow = lazy(() => import('../../world/HubWindow'))
/** Symbole über den Stellen, an denen sich ein Fenster öffnet */
const HUB_ICON: Record<string, string> = { '/boerse': '📈', '/boutique': '🛍️', '/duell': '🏆', '/autohaus': '🏎️', '/gambling': '🎰', '/spiele': '👾', '/mehrspieler': '🎲', '/parkour': '🏃', '/deathrun': '💀', '/loot': '🎁' }
const lsGet = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d } catch { return d } }
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* ignorieren */ } }
/** Joystick-Auslenkung → Drehung (Totzone, flache Kurve für feines Zielen) */
const joyTurnCurve = (x: number) => { const a = Math.abs(x); return a < 0.12 ? 0 : Math.sign(x) * Math.pow((a - 0.12) / 0.88, 1.6) }
const fmt = (ms: number) => { const m = Math.floor(ms / 60000); const s = ms / 1000 - m * 60; return `${m}:${s.toFixed(2).padStart(5, '0')}` }
const lapKey = (key: string) => `race-best-${key}`

/** 3D-Rennen: Verfolgerkamera, Fahrphysik, Bots und Online-Mitspieler (Broadcast über die Spiel-Datenbanken). */
/** Karten-Reichweiten (Meter bis zum Rand des Kreises) und Größen (Pixel) der Stadt-Minimap */
export const MAP_RANGES = [120, 250, 500, 1000, 2200] as const
export const MAP_SIZES = [96, 132, 172] as const
interface MapCfg { on: boolean; r: number; s: number }
const loadMapCfg = (): MapCfg => {
  try { const j = JSON.parse(localStorage.getItem('vt-race-map') ?? '{}') as Partial<MapCfg>; return { on: j.on !== false, r: Math.min(MAP_RANGES.length - 1, Math.max(0, Number.isInteger(j.r) ? (j.r as number) : 1)), s: Math.min(MAP_SIZES.length - 1, Math.max(0, Number.isInteger(j.s) ? (j.s as number) : 1)) } } catch { return { on: true, r: 1, s: 1 } }
}

/** Eigene Autos nach Höchsttempo, schnellstes zuerst (für N + 1…9). */
const bestFirst = (l: RaceCarOption[]): RaceCarOption[] => [...l].sort((a, b) => carKmh(b.kind, b.top) - carKmh(a.kind, a.top))

export default function RaceView({ trackId, custom, laps, me, assistOk = false, bots = [], online, onFinish, onAgain, onExit, home }: Props) {
  const mount = useRef<HTMLDivElement>(null)
  const mini = useRef<HTMLCanvasElement>(null)
  const cmini = useRef<HTMLCanvasElement>(null)
  const mapCfg = useRef<MapCfg>(loadMapCfg())
  const [mapUi, setMapUi] = useState<MapCfg>(mapCfg.current)
  const [mapPanel, setMapPanel] = useState(false)
  /** Im Weltall (hoch oben oder auf Mond/Station) wird die Minimap kleiner */
  const [spaceMini, setSpaceMini] = useState(false)
  const setMap = (p: Partial<MapCfg>) => { mapCfg.current = { ...mapCfg.current, ...p }; setMapUi(mapCfg.current); try { localStorage.setItem('vt-race-map', JSON.stringify(mapCfg.current)) } catch { /* ignorieren */ } }
  const toggleHide = useRef<() => void>(() => undefined)
  const inp = useRef<Record<Key, boolean>>({ gas: false, brake: false, left: false, right: false, fly: false, jump: false })
  const resetReq = useRef(false)
  const camRef = useRef<0 | 1 | 2>((() => { try { const c = localStorage.getItem('vt-race-cam'); return c === '1' ? 1 : c === '2' ? 2 : 0 } catch { return 0 } })())
  const [replayUi, setReplayUi] = useState<ReplayUi | null>(null), replaySkip = useRef<() => void>(() => undefined), [snipeUi, setSnipeUi] = useState(0)
  const xhair = useRef<HTMLDivElement>(null)
  const [camMode, setCamMode] = useState<0 | 1 | 2>(camRef.current)
  /** Größe der Minimap in Pixel (im Weltall deutlich kleiner) */
  const mapPx = Math.round(MAP_SIZES[mapUi.s] * (spaceMini ? 0.55 : 1))
  const camResetRef = useRef<() => void>(() => undefined)
  const toggleCam = () => { camResetRef.current(); camRef.current = ((camRef.current + 1) % 3) as 0 | 1 | 2; setCamMode(camRef.current); try { localStorage.setItem('vt-race-cam', String(camRef.current)) } catch { /* ignorieren */ } }
  const toggleRef = useRef(toggleCam)
  toggleRef.current = toggleCam
  const finishCb = useRef(onFinish)
  finishCb.current = onFinish
  const def = custom ?? TRACKS[Math.max(0, Math.min(TRACKS.length - 1, trackId))]
  const isFreeUi = isOpen(def)
  const assistRef = useRef(false)
  const [assist, setAssist] = useState(false)
  const setTopRef = useRef<((k: number) => void) | undefined>(undefined)
  // Admin-Supercar: Fliegen in der Stadt ist frei schaltbar (Schalter im Supercar-Feld, wird im Browser gemerkt)
  const [supFly, setSupFly] = useState<boolean>(() => { try { return localStorage.getItem('vt-race-supfly') === '1' } catch { return false } })
  const supFlyRef = useRef(supFly); supFlyRef.current = supFly
  const applySupFly = (on: boolean) => { supFlyRef.current = on; setSupFly(on); try { localStorage.setItem('vt-race-supfly', on ? '1' : '0') } catch { /* ignorieren */ } setAccRefresh.current() }
  const accRef = useRef(1)
  const setAccRefresh = useRef<() => void>(() => undefined)
  const applyAcc = (m: number) => { accRef.current = m; setAccMul(m); setAccRefresh.current() }
  const [accMul, setAccMul] = useState(1)
  const [rep, setRep] = useState({ hold: 0, cd: 0 })
  const [hidden, setHiddenUi] = useState(false)
  const hiddenRef = useRef(false)
  const [inBush, setInBush] = useState(false)
  const [chaseUi, setChaseUi] = useState<ChaseUi>({})
  const [peers, setPeers] = useState<Peer[]>([])
  const [swimUi, setSwimUi] = useState({ pct: -1, drown: false, air: -1 })
  const [footUi, setFootUi] = useState({ on: false, hp: HP_MAX, near: '', leave: '', ko: false, n: 0, msg: '', seat: '', ride: false, pl: 0 as Wahl, nur: false }), platzApi = useRef<(taste: number) => void>(() => undefined)
  const rcars = useRaceCars()
  const garageRef = useRef<RaceCarOption[]>(rcars.cars)
  garageRef.current = rcars.cars
  const [pick, setPick] = useState(false)
  const joyBase = useRef<HTMLDivElement>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const joyMove = (e: React.PointerEvent) => {
    const el = joyBase.current
    if (!el) return
    const b = el.getBoundingClientRect()
    let dx = (e.clientX - (b.left + b.width / 2)) / (b.width / 2), dy = (b.top + b.height / 2 - e.clientY) / (b.height / 2)
    const l = Math.hypot(dx, dy)
    if (l > 1) { dx /= l; dy /= l }
    joyRef.current = { x: dx, y: dy }; setKnob({ x: dx, y: dy })
  }
  useEffect(() => { if (!footUi.on) { joyRef.current = { x: 0, y: 0 }; setKnob({ x: 0, y: 0 }) } }, [footUi.on])
  /** Schubhebel im Flugzeug: gewünschte Stellung 0–1 (null = Tasten bestimmen) */
  const hebelRef = useRef<number | null>(null), rollKey = useRef(0), rueckRef = useRef(false), kreuzRef = useRef<HTMLDivElement>(null), horRef = useRef<HTMLDivElement>(null), /** Tunnelblick im Jet */ tunnelRef = useRef<HTMLDivElement>(null)
  /** Steuerknüppel wie im echten Jet: ziehen = Nase hoch */
  const [stickEcht, setStickEcht] = useState(() => { try { return localStorage.getItem('vt-race-stick') !== 'um' } catch { return true } })
  const stickRef = useRef(stickEcht); stickRef.current = stickEcht
  const joyEnd = () => { joyRef.current = { x: 0, y: 0 }; setKnob({ x: 0, y: 0 }) }
  const exitRef = useRef<() => void>(() => undefined)
  const spawnRef = useRef<(o?: RaceCarOption, nth?: number) => void>(() => undefined)
  const spawnArm = useRef(0)
  const punchReq = useRef(false)
  const heliDown = useRef(false)
  const helmRef = useRef<() => HelmWerte | null>(() => null), scanRef = useRef<() => void>(() => undefined); useSyncExternalStore(lumi.subscribe, lumi.snapshot, lumi.snapshot)
  const suitRef = useRef<() => void>(() => undefined)
  const ironRef = useRef<() => void>(() => undefined)
  const holeRef = useRef<() => void>(() => undefined)
  const holeStrikeRef = useRef<(x: number, z: number) => void>(() => undefined)
  const remoteListRef = useRef<() => Array<{ id: string; name: string }>>(() => [])
  const holeKillRef = useRef<(id: string) => void>(() => undefined)
  const airTheftRef = useRef<(sp: { id: string }) => void>(() => undefined)
  const forceKillRef = useRef<(m: string) => void>(() => undefined)
  const bombRef = useRef<(x: number, z: number) => void>(() => undefined)
  const mapPos = useRef<{ x: number; z: number; h: number }>({ x: 0, z: 0, h: 0 })
  const rocketRef = useRef<() => void>(() => undefined)
  const egoRef = useRef<() => void>(() => undefined)
  const lookRef = useRef<(d: number) => void>(() => undefined)
  const vCamRef = useRef<(px: number, py: number, pz: number, minY: number) => void>(() => undefined)
  const [egoUi, setEgoUi] = useState(false)
  type WheelInfo = { list: { id: string; icon: string; name: string }[]; cur: string; /** Schuss im Magazin, −1 = keine Schusswaffe; Nachladen läuft */ ammo: number; mag: number; load: boolean }
  const [wheelUi, setWheelUi] = useState<WheelInfo | null>(null)
  const [sfxUi, setSfxUi] = useState(sfxOn)
  const shootKey = useRef(false), hitEl = useRef<HTMLDivElement | null>(null)
  const weaponInfoRef = useRef<() => WheelInfo>(() => ({ list: [], cur: '', ammo: -1, mag: 0, load: false }))
  const weaponPickRef = useRef<(id: string) => void>(() => undefined)
  const [heliUi, setHeliUi] = useState(false)
  const wheelieKey = useRef(false)
  const wlEl = useRef<HTMLDivElement>(null)
  const [netBad, setNetBad] = useState<string | null>(null)
  /** Verbindungs-Fenster: Ansicht, läuft gerade eine Prüfung? */
  const [netView, setNetView] = useState<NetView | null>(null), [netBusy, setNetBusy] = useState(false), netOpen = useRef(false)
  const netApi = useRef<{ view: () => NetView; check: () => void; retry: () => void; wahl: (w: NetWahl) => void } | null>(null)
  const openNet = () => { const a = netApi.current; if (!a) return; netOpen.current = true; setNetView(a.view()); a.check() }
  const [netInfo, setNetInfo] = useState<{ mode: NetMode; all: number; direct: number } | null>(null)
  const [street, setStreet] = useState('')
  /** Sitze ich gerade selbst auf einem Motorrad oder Fahrrad? (auch geliehen oder geklaut) */
  const [bikeNow, setBikeNow] = useState(false)
  const [robUi, setRobUi] = useState<number | null>(null), [eraseUi, setEraseUi] = useState<number | null>(null)
  const strikeRemoteRef = useRef<(x: number, z: number, sid: string) => void>(() => undefined)
  /** Gang */
  const [gangUi, setGangUi] = useState(false), gangRef = useRef<GangApi | null>(null)
  /** Ducken */
  const [duckUi, setDuckUi] = useState(false), duckRef = useRef<() => void>(() => undefined)
  /** Handykamera */
  const [fotoUi, setFotoUi] = useState<{ selfie: boolean; zoom: number; n: number } | null>(null), fotoRef = useRef<{ an: () => void; aus: () => void; dreh: () => void; zoom: (z: number) => void; knips: () => void }>({ an: () => undefined, aus: () => undefined, dreh: () => undefined, zoom: () => undefined, knips: () => undefined })
  const [ironUi, setIronUi] = useState(false), [seeUi, setSeeUi] = useState<Modus>(''), blendeRef = useRef<HTMLDivElement>(null)
  /** Aussehen des Fluganzugs: „Nordlicht“ oder „Sturmfalke“, beides eigene Entwürfe */
  const [falcon, setFalcon] = useState(() => { try { return localStorage.getItem('vt-anzug-falke') === '1' } catch { return false } })
  const falconRef = useRef(falcon)
  const swapSuit = () => { const v = !falconRef.current; falconRef.current = v; setFalcon(v); try { localStorage.setItem('vt-anzug-falke', v ? '1' : '0') } catch { /* egal */ } remakeFoot.current() }
  const [holeUi, setHoleUi] = useState(false)
  const [planeUi, setPlaneUi] = useState(false)
  const [toolsOpen, setToolsOpen] = useState(false)
  /** Bordinstrumente */
  const [airUi, setAirUi] = useState<AirUi | null>(null), [beitritte, setBeitritte] = useState<Array<{ id: number; t: string; da: boolean }>>([])
  /** Rover oder Traktor: Lenkpfeile und Pedale statt Steuerknüppel */
  const [driveUi, setDriveUi] = useState<{ kmh: number } | null>(null)
  const [suitUi, setSuitUi] = useState(false)
  /** Autopilot des Flugzeugs/Raumschiffs: aktive Aufgabe (Text) und ob die Zielauswahl offen ist */
  const [autoUi, setAutoUi] = useState<{ on: string | null; menu: boolean; ship: boolean; home: boolean }>({ on: null, menu: false, ship: false, home: false })
  const autoRef = useRef<(c: string) => void>(() => undefined)
  const [spaceUi, setSpaceUi] = useState<{ seat: number; msg: string; busy: boolean; loc: string; n: number } | null>(null)
  const rkBoardRef = useRef<() => boolean>(() => false)
  const spaceHintRef = useRef<(f: { x: number; y: number; z: number }) => { label: string } | null>(() => null)
  const spaceAllRef = useRef<(dt: number, nowT: number) => void>(() => undefined)
  const spaceCamRef = useRef<() => void>(() => undefined)
  const spaceGoRef = useRef<(id: string) => void>(() => undefined)
  const spaceLeaveRef = useRef<() => void>(() => undefined)
  /** Forschungsaufgabe an einer Probe: Messwert berechnen, sonst gilt die Probe nicht als erforscht */
  const [resTask, setResTask] = useState<{ name: string; task: ResearchTask; wrong: boolean } | null>(null)
  const resAnswerRef = useRef<(v: number | null) => void>(() => undefined)
  const alienPunchRef = useRef<(x: number, y: number, z: number, h: number, d: number) => boolean>(() => false)
  const [bigMap, setBigMap] = useState(false)
  /** Aufträge, Gefängnis und Maussteuerung */
  const [questOpen, setQuestOpen] = useState(false), [questUi, setQuestUi] = useState<QuestUi | null>(null), [questDone, setQuestDone] = useState(loadDone)
  const pulledRef = useRef<(by: string) => void>(() => undefined), pullAckRef = useRef<(from: string) => void>(() => undefined), botPulledRef = useRef<(id: string, by: string) => void>(() => undefined)
  const questRef = useRef<(id: string | null) => void>(() => undefined)
  const [jailUi, setJailUi] = useState<{ left: number; pins: number; need: number; tool: boolean; guard: 'weg' | 'kommt' | 'schaut' } | null>(null)
  /** Treffer-Leiste (Schloss, Maschinen): grünes Feld und Zeiger werden je Bild direkt gesetzt */
  const barEl = useRef<HTMLDivElement>(null), /** Blendung bei Explosionen */ flashEl = useRef<HTMLDivElement>(null), /** Flammen am Bildrand, wenn man brennt */ brandEl = useRef<HTMLDivElement>(null)
  /** Panzer: Kreis, wohin das Rohr gerade zeigt */
  const gunEl = useRef<HTMLDivElement>(null)
  const warnEl = useRef<HTMLDivElement>(null)
  const [tankUi, setTankUi] = useState(false)
  const [fabOpen, setFabOpen] = useState(false)
  const [fabUi, setFabUi] = useState<{ icon: string; name: string; text: string; step: number; steps: number; hits: number; need: number; dist: number } | null>(null)
  /** Werkzeug aus der Fabrik: Dietriche und Reparatur-Sets */
  const [tools, setTools] = useState(() => { const g = (k: string) => { try { return Math.max(0, Math.min(KEEP_MAX, Number(localStorage.getItem(k)) || 0)) } catch { return 0 } }; return { dietrich: g('vt-race-picks'), reparatur: g('vt-race-kits') } })
  const toolsRef = useRef(tools)
  const addTool = (k: 'dietrich' | 'reparatur', d: number) => { const n = { ...toolsRef.current, [k]: Math.max(0, Math.min(KEEP_MAX, toolsRef.current[k] + d)) }; toolsRef.current = n; setTools(n); try { localStorage.setItem(k === 'dietrich' ? 'vt-race-picks' : 'vt-race-kits', String(n[k])) } catch { /* egal */ } }
  const fabPick = useRef<(p: ProductId) => void>(() => undefined)
  const [mouseLock, setMouseLock] = useState(false), [mouseSeen, setMouseSeen] = useState(false), mouseSpeedRef = useRef(Number(lsGet('vt-race-mouse', '1')) || 1), [mouseSpeed, setMouseSpeed] = useState(mouseSpeedRef.current)
  const finePointer = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: fine)').matches
  const navPt = useRef<{ x: number; z: number } | null>(null)
  const folgeRef = useRef<(id: string | null) => void>(() => undefined)
  const [blauUi, setBlauUi] = useState<{ da: boolean; an: boolean }>({ da: false, an: false }), blauRef = useRef<() => void>(() => undefined)
  const navSetRef = useRef<(t: { x: number; z: number } | null) => void>(() => undefined)
  const bigDataRef = useRef<() => BigMapData>(() => ({ me: { x: 0, z: 0, h: 0 }, players: [], nav: null, route: [], quests: [], aktiv: null, folge: null }))
  const [fpsOn, setFpsOn] = useState(() => { try { return localStorage.getItem('rc-fps') === '1' } catch { return false } })
  const [fpsVal, setFpsVal] = useState(0)
  const fpsOnRef = useRef(fpsOn)
  useEffect(() => { fpsOnRef.current = fpsOn; try { localStorage.setItem('rc-fps', fpsOn ? '1' : '0') } catch { /* egal */ } }, [fpsOn])
  /** Offenes Fenster der Stadt (features/world): Startadresse, zählt hoch, damit dieselbe Adresse wieder öffnet */
  const [hubUi, setHubUi] = useState<{ path: string; n: number; phone: boolean } | null>(null), hubOn = useRef(false), /** Handy am Rand: die Stadt wird weiter gezeichnet */ phoneLive = useRef(false), hubAsk = useRef<(path: string, phone?: boolean) => void>(() => undefined), hubDist = useRef<HubApi['dist']>(() => null), hubGo = useRef<HubApi['go']>(() => undefined)
  hubOn.current = !!hubUi
  const homeOpen = home?.open
  useEffect(() => { if (homeOpen) hubAsk.current(homeOpen.path, true) }, [homeOpen])
  const hubClose = () => { phoneLive.current = false; setHubUi(null); void rcars.reload(); void walletRef.current?.refresh() }, hubShut = useRef(hubClose); hubShut.current = hubClose
  const [einsatzUi, setEinsatzUi] = useState<EinsatzUi | null>(null), [spielUi, setSpielUi] = useState<{ art: 'puls' | 'op'; ok: (q: number) => void } | null>(null), einsatzRef = useRef({ ja: () => undefined as void, nein: () => undefined as void, stop: () => undefined as void })
  const planeOffRef = useRef<() => void>(() => undefined), [jetUi, setJetUi] = useState(false), /** Maschinengewehr des Jets */ mgHold = useRef(false)
  const [holePick, setHolePick] = useState<{ open: boolean; list: Array<{ id: string; name: string }> }>({ open: false, list: [] })
  const [ironOk, setIronOk] = useState(false)
  const ironGrantRef = useRef(false)
  const [botUi, setBotUi] = useState<{ open: boolean; n: number; skill: number }>({ open: false, n: 0, skill: 3 })
  const ironOffRef = useRef<() => void>(() => undefined)
  const kskRef = useRef<() => void>(() => undefined)
  const kskOffRef = useRef<() => void>(() => undefined)
  const quadCallRef = useRef<() => void>(() => undefined)
  const kskGrantRef = useRef(false)
  /** Vom Admin eingestellt: keine Sterne, niemand verfolgt einen */
  const noStarRef = useRef(false)
  /** Blauer Schleier unter Wasser */
  const wetRef = useRef<HTMLDivElement | null>(null)
  const [kskOk, setKskOk] = useState(false)
  const [kskUi, setKskUi] = useState(false)
  const [bunkerUi, setBunkerUi] = useState<'tune' | 'drone' | 'mission' | 'plane' | null>(null)
  const [acts, setActs] = useState<Array<{ k: string; label: string }>>([])
  const [furnUi, setFurnUi] = useState<{ b: Bld; furn: Furn[]; wall: string | null; style: HouseStyle; villaOk: boolean } | null>(null)
  const [garageUi, setGarageUi] = useState<StoredCar[] | null>(null)
  const [missionTxt, setMissionTxt] = useState('')
  const [camUi, setCamUi] = useState<{ n: number; i: number; who: string } | null>(null)
  /** Sammel-Schnittstelle React → Spielschleife (Häuser, Garage, Aufträge, Flugzeug, Kameras) */
  const xRef = useRef<(cmd: string, a?: unknown) => void>(() => undefined)
  const [loadout, setLoadout] = useState<KskLoadout>(DEFAULT_LOADOUT)
  const loadoutRef = useRef<KskLoadout>(DEFAULT_LOADOUT)
  const bunkerQuadRef = useRef<(l: KskLoadout) => void>(() => undefined)
  const droneRef = useRef<() => DroneData>(() => ({ me: { x: 0, z: 0, h: 0 }, players: [] }))
  const applyLoadout = useCallback((l: KskLoadout) => { loadoutRef.current = l; setLoadout(l); bunkerQuadRef.current(l) }, [])
  const ironTpRef = useRef<() => void>(() => undefined)
  const lockRef = useRef<() => void>(() => undefined)
  const [pianoUi, setPianoUi] = useState(false)
  const [craneUi, setCraneUi] = useState<Ship['id'] | null>(null)
  const [forkUi, setForkUi] = useState<Ship['id'] | null>(null)
  const [hudEdit, setHudEdit] = useState(false)
  const [hudPos, setHudPos] = useState<HudLayout>(() => loadLayout((() => { try { return localStorage } catch { return null } })()))
  const moveHud = (id: string, x: number, y: number) => setHudPos((o) => { const n = { ...o, [id]: { x, y } }; saveLayout((() => { try { return localStorage } catch { return null } })(), n); return n })
  const resetHud = () => { setHudPos({}); saveLayout((() => { try { return localStorage } catch { return null } })(), {}) }
  const [seatUi, setSeatUi] = useState<'sleep' | 'bath' | null>(null)
  const [lockUi, setLockUi] = useState<string | null>(null)
  const [lockShow, setLockShow] = useState(false)
  const gearRef = useRef<GearSet>(NO_GEAR)
  const [gearUi, setGearUi] = useState<GearSet>(NO_GEAR)
  const batonRef = useRef((() => { try { return localStorage.getItem('vt-baton') === '1' } catch { return false } })())
  const [schrankUi, setSchrankUi] = useState<SchrankUi | null>(null), schrankApi = useRef<{ wechsel: (k: SchrankDing) => void; alle: () => void; zu: () => void } | null>(null)
  const carryRef = useRef<Carry>({ on: [], known: [] }), [carryUi, setCarryUi] = useState<Carry>(carryRef.current), [stashUi, setStashUi] = useState<{ place: 'bett' | 'fach'; sleep?: () => void } | null>(null)
  const carryKey = online?.userId ?? 'ich', applyCarry = useCallback((c: Carry) => { carryRef.current = c; setCarryUi(c); saveCarry(carryKey, c) }, [carryKey])
  const applyGear = useCallback((g: GearSet) => { gearRef.current = g; applyCarry(syncCarry(carryRef.current.known.length ? carryRef.current : loadCarry(carryKey), (k) => g[k])); setGearUi(g); if (g.baton) batonRef.current = true }, [applyCarry, carryKey])
  const [perksUi, setPerksUi] = useState<RacePerks>({ spawn_max: 2, spawn_sec: 0, speed_sec: 0, jump_sec: 0, armor_sec: 0, hearts: 100, shop: 0, gym: 0 })
  const auth0 = useAuthOptional(), isAdmin = !!auth0?.isAdmin
  const goldUser = useRef(''); goldUser.current = online?.userId ?? auth0?.user?.id ?? ''
  /** Beute-Anzeige: was der Raub gerade wert ist */
  const [cashUi, setCashUi] = useState<{ icon: string; text: string; val: number | null; info?: string } | null>(null)
  const [csOpen, setCsOpen] = useState(false)
  /** Spieltisch im Casino und Tuner-Box */
  const [gameUi, setGameUi] = useState<GameKind | null>(null), gameApi = useRef<TableApi | null>(null), gameStop = useRef<() => void>(() => undefined)
  const [tunerUi, setTunerUi] = useState<TunerUi | null>(null), tuneRef = useRef<{ paint: (c: string) => void; glow: (c: string) => void; up: (p: UpPart) => Promise<string | null>; close: () => void }>({ paint: () => undefined, glow: () => undefined, up: async () => null, close: () => undefined })
  /** Anzeige im Jubiläums-Auto: Münz-Kompass und Turbo */
  const [dashUi, setDashUi] = useState<{ nav: NavUi | null; max: number }>({ nav: null, max: 240 })
  const [zweiUi, setZweiUi] = useState<{ d: number | null; roof: boolean; deg: number; charge: number; jump: boolean } | null>(null)
  /** Touch: rechts wischen dreht die Figur, der Joystick läuft seitwärts */
  const swipeRef = useRef(lsGet('vt-race-swipe', '0') === '1'), [swipeTurn, setSwipeTurn] = useState(swipeRef.current)
  const csStart = useRef<(p: PlanId) => void>(() => undefined)
  const adminRef = useRef(isAdmin)
  const staffRef = useRef(isAdmin)
  adminRef.current = isAdmin
  staffRef.current = auth0?.isStaff ?? isAdmin
  /** Spawn-Limit (2, oder 5 nach Lernen im Shop) und Ablaufzeit */
  const perkRef = useRef({ until: 0, speed: 0, jump: 0, armor: 0, hearts: 100 })
  const applyPerks = (p: RacePerks) => { const t = Date.now(); perkRef.current = { until: p.spawn_sec > 0 ? t + p.spawn_sec * 1000 : 0, speed: p.speed_sec > 0 ? t + p.speed_sec * 1000 : 0, jump: p.jump_sec > 0 ? t + p.jump_sec * 1000 : 0, armor: p.armor_sec > 0 ? t + p.armor_sec * 1000 : 0, hearts: p.hearts }; hpCfg.max = p.hearts; setPerksUi(p) }
  const [shopUi, setShopUi] = useState<'shop' | 'gym' | 'weapons' | 'bikes' | 'clothes' | null>(null)
  const [dutyUi, setDutyUi] = useState<'' | 'p' | 'm' | 'f'>('')
  const [starsUi, setStarsUi] = useState(0)
  const [sniperUi, setSniperUi] = useState(false)
  /** Blick durchs Zielfernrohr: Entfernung in Metern, null = aus */
  const [scopeUi, setScopeUi] = useState<{ d: number; x: number; mx: number } | null>(null), zoomRichtung = useRef(0)
  const zoomKey = useRef(false)
  const [reviveUi, setReviveUi] = useState<{ mine: boolean; sec: number; other: { id: string; name: string } | null; busy: boolean }>({ mine: false, sec: 0, other: null, busy: false })
  const [poiUi, setPoiUi] = useState<{ kind: SpotKind | 'bunker'; label: string } | null>(null)
  /** Gesundheitspakete im Rucksack (auf diesem Gerät gemerkt), höchstens 5 */
  const [packs, setPacks] = useState(() => { try { return Math.max(0, Math.min(5, Number(localStorage.getItem('vt-race-packs')) || 0)) } catch { return 0 } })
  const packsRef = useRef(packs)
  const addPacks = (d: number) => { const n = Math.max(0, Math.min(5, packsRef.current + d)); packsRef.current = n; setPacks(n); try { localStorage.setItem('vt-race-packs', String(n)) } catch { /* egal */ } }
  const packUse = useRef<() => void>(() => undefined)
  /** Minecraft-Skin (nur Pro/Admin): PNG-Daten-URL im Browser gespeichert, an andere gesendet */
  const plusSt = usePlusOptional(), pro = !!plusSt?.pro, stufeRef = useRef({ pro: false, plus: false }); stufeRef.current = { pro, plus: !!plusSt?.active }
  const [korbUi, setKorbUi] = useState<KaufItem[]>([]), einkaufRef = useRef<ReturnType<typeof makeEinkauf> | null>(null)
  useEffect(() => { einkaufRef.current?.kasse(shopUi === 'shop') }, [shopUi])
  const [silvUi, setSilvUi] = useState<SilvUi | null>(null), [silvKarte, setSilvKarte] = useState(false), silvRef = useRef<ReturnType<typeof makeSilvester> | null>(null), silvKnopf = useRef(false)
  const kletterAb = useRef(false), [bergAn, setBergAn] = useState(false), bergAnRef = useRef(false)
  const [absturzB, setBericht] = useState<Bericht | null>(null), freiRef = useRef<() => void>(() => undefined), schreiberRef = useRef<Fahrtenschreiber | null>(null), [bergUi, setBergUi] = useState<{ erz: number; stollen: boolean } | null>(null), [liftUi, setLiftUi] = useState(false), liftRef = useRef<(i: number) => void>(() => undefined), bergRef = useRef({ tausch: (): number => 0, grube: () => undefined as void, stollen: () => undefined as void, sag: (_: string) => undefined as void })
  const [bauUi, setBauUi] = useState<BauUi | null>(null), bauApi = useRef<Baumodus | null>(null)
  const [zugUi, setZugUi] = useState<ZugUi | null>(null), zugZiel = useRef<(i: number | null) => void>(() => undefined)
  const skinAllowed = pro || isAdmin
  const skinRef = useRef(lsGet('vt-race-skin', ''))
  const [skinUi, setSkinUi] = useState(skinRef.current)
  const skinOkRef = useRef(false)
  skinOkRef.current = skinAllowed
  // Kleidung aus dem Klamottenladen (outfit.ts); sie ersetzt den eigenen Skin
  const fitRef = useRef<Fit | null>(null), [fitUi, setFitUi] = useState<Fit | null>(null), fitKey = online?.userId ?? 'ich'
  useEffect(() => { fitRef.current = loadFit(fitKey); setFitUi(fitRef.current); remakeFoot.current() }, [fitKey])
  const applyFit = (f: Fit | null) => { fitRef.current = f; saveFit(fitKey, f); setFitUi(f); remakeFoot.current() }
  const ownSkin = () => skinOkRef.current && skinRef.current.startsWith('data:image/png;base64,')
  const skinNow = () => (!fitRef.current && skinOkRef.current && skinRef.current.startsWith('data:image/png;base64,') ? skinRef.current : '')
  const applySkin = (d: string) => { if (fitRef.current) { fitRef.current = null; saveFit(fitKey, null); setFitUi(null) } skinRef.current = d; setSkinUi(d); lsSet('vt-race-skin', d); remakeFoot.current(); skinSend.current() }
  const skinSend = useRef<() => void>(() => undefined)
  const [skinErr, setSkinErr] = useState<string | null>(null)
  const pickSkin = (file: File | undefined) => {
    setSkinErr(null)
    if (!file) return
    if (file.size > 30000) { setSkinErr('Die Datei ist zu groß für einen Skin.'); return }
    const rd = new FileReader()
    rd.onload = () => {
      const url = String(rd.result)
      if (!url.startsWith('data:image/png;base64,')) { setSkinErr('Bitte eine PNG-Datei wählen.'); return }
      const img = new Image()
      img.onload = () => { if (img.naturalWidth !== 64 || (img.naturalHeight !== 64 && img.naturalHeight !== 32)) setSkinErr('Ein Minecraft-Skin ist 64×64 (oder 64×32) Pixel groß.'); else applySkin(url) }
      img.onerror = () => setSkinErr('Das Bild konnte nicht gelesen werden.')
      img.src = url
    }
    rd.readAsDataURL(file)
  }
  const rootEl = useRef<HTMLDivElement>(null)
  const [fullOn, setFull] = useState(false), full = fullOn || !!home
  /** Vollbild: echtes Vollbild des Browsers, sonst (z. B. iPhone) die ganze Seite füllen */
  const toggleFull = () => {
    const el = document.documentElement as (HTMLElement & { webkitRequestFullscreen?: () => Promise<void> }) | null
    const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> }
    if (fullOn || doc.fullscreenElement) { if (doc.fullscreenElement || doc.webkitFullscreenElement) void (doc.exitFullscreen?.() ?? doc.webkitExitFullscreen?.())?.catch?.(() => undefined); setFull(false); return }
    setFull(true)
    try { void (el?.requestFullscreen?.() ?? el?.webkitRequestFullscreen?.())?.catch?.(() => undefined) } catch { /* nur Seitenfüllung */ }
  }
  useEffect(() => {
    const onFs = () => { const d = document as Document & { webkitFullscreenElement?: Element }; if (!d.fullscreenElement && !d.webkitFullscreenElement) setFull((o) => (o ? false : o)) }
    document.addEventListener('fullscreenchange', onFs); document.addEventListener('webkitfullscreenchange', onFs)
    return () => { document.removeEventListener('fullscreenchange', onFs); document.removeEventListener('webkitfullscreenchange', onFs) }
  }, [])
  const [bankWait, setBankWait] = useState(0)
  const heistRef = useRef<() => void>(() => undefined)
  const crimeRef = useRef<(what: 'armory' | 'steal') => void>(() => undefined)
  const dutyRef = useRef<'' | 'p' | 'm' | 'f'>('')
  const reviveRef = useRef<() => void>(() => undefined)
  const reviveOtherRef = useRef<(id: string) => void>(() => undefined)
  const poiKey = useRef<() => void>(() => undefined)
  useEffect(() => {
    if (def.mode !== 'city' || !online) return
    racePerkInfo().then(applyPerks).catch(() => undefined)
    return () => { hpCfg.max = 100 }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const joyRef = useRef({ x: 0, y: 0 })
  /** Joystick-Drehempfindlichkeit (Faktor), eigene Figurenfarbe ('' = Autofarbe), Render-Umkreis in m (0 = aus) */
  const joyTurnRef = useRef(Number(lsGet('vt-race-joyturn', '0.5')) || 0.5)
  const [joyTurn, setJoyTurn] = useState(joyTurnRef.current)
  const applyJoyTurn = (v: number) => { joyTurnRef.current = v; setJoyTurn(v); lsSet('vt-race-joyturn', String(v)) }
  const wcRef = useRef(/^#[0-9a-f]{6}$/i.test(lsGet('vt-race-wcolor', '')) ? lsGet('vt-race-wcolor', '') : '')
  const [wcUi, setWcUi] = useState(wcRef.current)
  const applyWc = (c: string) => { if (fitRef.current && /^#[0-9a-f]{6}$/i.test(c)) { fitRef.current = { ...fitRef.current, top: c }; saveFit(fitKey, fitRef.current); setFitUi(fitRef.current) } wcRef.current = c; setWcUi(c); lsSet('vt-race-wcolor', c); remakeFoot.current() }
  const remakeFoot = useRef<() => void>(() => undefined)
  const rrRef = useRef(Number(lsGet('vt-race-radius', '0')) || 0)
  const [rrUi, setRrUi] = useState(rrRef.current)
  const applyRr = (m: number) => { rrRef.current = m; setRrUi(m); lsSet('vt-race-radius', String(m)) }
  const runRef = useRef(false)
  const [panel, setPanel] = useState(false)
  const [chaseKind, setChaseKind] = useState<string | null>(null)
  const chaseApi = useRef<ChaseApi>({ invite: () => undefined, start: () => undefined, cancel: () => undefined, answer: () => undefined })
  const cityOpen = def.mode === 'city' && !!online?.open
  const maxTop = me.top ?? 300
  const [topKmh, setTopKmh] = useState(maxTop)
  /** Höchstgeschwindigkeit des Supercars im Rennen ändern (zwischen 20 km/h und dem freigegebenen Wert) */
  const applyTop = (k: number) => { const v = Math.round(Math.min(Math.max(k, TOP_MIN), Math.max(maxTop, TOP_MIN))); setTopKmh(v); setTopRef.current?.(v) }
  const toggleAssist = () => { if (!assistOk) return; assistRef.current = !assistRef.current; setAssist(assistRef.current) }
  const assistToggleRef = useRef(toggleAssist)
  assistToggleRef.current = toggleAssist
  const [hud, setHud] = useState({ alt: 0, speed: 0, lap: 1, pos: 1, of: 1 + bots.length + (online ? online.players.length - 1 : 0), ms: 0, count: 4, wrong: false, curve: 0, curveDist: 0, offroad: false, best: 0, dmg: 0, drift: false, dp: 0, dc: 0, db: 0, fly: 0, cool: 0 })
  const wallet = useWalletOptional()
  // Stadt-Chat (T): geht über die Spielverbindung, nichts wird gespeichert
  const { locked: siteLocks } = useLocks(), chatOk = !!online && def.mode === 'city' && !siteLocks.has('chat'), [chatOpen, setChatOpen] = useState(false), chatKey = useRef<() => void>(() => undefined), chatOkRef = useRef(chatOk); chatOkRef.current = chatOk
  chatKey.current = () => { if (!chatOk) return; inp.current = { gas: false, brake: false, left: false, right: false, fly: false, jump: false }; runRef.current = false; shootKey.current = false; setChatOpen(true) }
  const [kernUi, setKernUi] = useState<{ halter: string | null } | null>(null), schauOn = useRef(false), [zugeschaut, setZugeschaut] = useState<false | 'schaut' | 'steuert'>(false), [guckListe, setGuckListe] = useState<{ id: string; name: string }[] | null>(null), zuschauRef = useRef<(u: string, name: string) => void>(() => undefined)
  schauOn.current = !!kernUi
  const chatBox = useChat(), funkBox = useFunk(), [funkAuf, setFunkAuf] = useState(false), gesichtRef = useRef<{ a: string | null; c: string | null }>({ a: null, c: null })
  gesichtRef.current = { a: auth0?.cosmetics.avatar_id ?? null, c: auth0?.cosmetics.color_id ?? null }
  useEffect(() => { if (chatOk) funk.weiter(); else funk.aus() }, [chatOk])
  useEffect(() => { void raceGearList().then((l) => applyGear(gearFromList(l))).catch(() => undefined) }, [applyGear])
  const walletRef = useRef(wallet); walletRef.current = wallet
  const [reward, setReward] = useState<{ coins: number; capped: boolean } | null>(null)
  const [done, setDone] = useState<{ ms: number; best: number; standings: RaceStanding[] } | null>(null)
  // Admin-Supercar fliegt in der Stadt nicht (in der Jagd fährt es als Roadster)
  const flyer = canFly(chaseKind ?? me.kind) && !(def.mode === 'city' && !chaseKind && me.kind === 'supercar' && !supFly)
  /** Offene Fenster brauchen den Mauszeiger: gefangene Maus loslassen */
  const mouseBusy = !!(silvKarte || absturzB || bergUi || schrankUi || stashUi || spielUi || kernUi || guckListe || chatOpen || netView || csOpen || gameUi || tunerUi || questOpen || fabOpen || bigMap || mapPanel || shopUi || spaceUi || resTask || hubUi || bunkerUi || furnUi || garageUi || pianoUi || craneUi || forkUi || hudEdit || reviveUi.mine || footUi.ko || swimUi.drown || pick || panel || toolsOpen || holePick.open || botUi.open || autoUi.menu || chaseUi.incoming || camUi)
  useEffect(() => { if (mouseBusy && document.pointerLockElement) document.exitPointerLock() }, [mouseBusy])
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [ready3d, setReady3d] = useState(false), [gfxLostUi, setGfxLost] = useState(false)
  /** Aufbau in Prozent (Ladebildschirm) */
  const [bootPct, setBootPct] = useState(0)
  const covered = useRef(true)
  // Grafikstufe (auto = passt sich an die Bildrate an)
  const [gfxPick, setGfxPick] = useState<QualityPick>(loadQuality)
  const gfxRef = useRef<QualityPick>(gfxPick)
  const gfxApply = useRef<() => void>(() => undefined)
  const pickGfx = (q: QualityPick) => { gfxRef.current = q; setGfxPick(q); saveQuality(q); gfxApply.current() }

  useEffect(() => {
    if (!mount.current) return
    const host = mount.current
    let dead = false
    let raf = 0
    /** Supabase-Kanal; gesendet wird immer über `ch` (verteilt auf Direktverbindungen und Supabase) */
    let sb: RealtimeChannel | null = null
    let ch: { send: (m: { type: string; event: string; payload: Record<string, unknown> }) => Promise<unknown> } | null = null
    let client: SupabaseClient | null = null
    const cleanups: Array<() => void> = []

    const meter = new BootMeter(), city3d = def.mode === 'city'
    const tell = (p: BootPhase, part: number) => { if (!dead && meter.set(p, part)) setBootPct(meter.value) }
    /** kurz abgeben, damit der Browser die neue Zahl auch zeichnet */
    const paint = () => new Promise<void>((ok) => { window.setTimeout(ok, 20) })
    void (async () => {
      tell('load', 0)
      let THREE: typeof import('three')
      let build: typeof import('./scene').buildScene
      try {
        // alles gleichzeitig laden; auf die eigenen Autos des Admins wird höchstens 1,5 s gewartet
        const cars = Promise.race([carList().catch(() => []), new Promise((ok) => window.setTimeout(ok, 1500))])
        const [t, sc] = await Promise.all([import('three').then((m) => { tell('load', 0.4); return m }), import('./scene').then((m) => { tell('load', 0.8); return m }), Promise.race([ladeMenschen(), new Promise((f) => setTimeout(f, 12000))])]); THREE = t; build = sc.buildScene
        await cars; tell('build', 0)
        // einmal zeichnen lassen, damit der Ladebildschirm zu sehen ist
        await new Promise((ok) => window.setTimeout(ok, 30))
      } catch { setLoadErr('Die 3D-Ansicht konnte nicht geladen werden. Prüfe die Verbindung und lade die Seite neu.'); return }
      if (dead) return
      const track = buildTrack(def)
      if (def.mode === 'city') cleanups.push(installLift(THREE))
      const rs = build(THREE, track)
      tell('setup', 0); await paint()
      if (dead) return
      const scene = rs.scene
      if (def.mode === 'city') rs.stages.onDone(() => { if (!dead) void loadCustomWorld(THREE, scene).then((undo) => { if (dead) undo(); else cleanups.push(undo) }).catch(() => undefined) })
      /** Handy und Tablet haben wenig Speicher: nie mit doppelter Auflösung zeichnen */
      const tablet = window.matchMedia?.('(pointer: coarse)').matches ?? false
      const renderer = new THREE.WebGLRenderer({ antialias: gfxRef.current !== 'fluessig', stencil: true })
      const beste: Quality = tablet ? 'mittel' : 'hoch', autoQ = new AutoQuality(beste, tablet ? 34 : 27, tablet ? 'fluessig' : 'niedrig'), dynRes = new DynRes(1 / 30, 1 / 42, 0.9)
      const speicher = tablet || gfxRef.current === 'fluessig' ? makeSpeicher(scene, renderer) : null; rs.klein = !!speicher; rs.stages.knapp = () => speicher?.notfall(performance.now() / 1000)
      let gfx: Quality = 'hoch', bootFrames = 0, bootWait = 0, bootSlow = 1 / 60
      const pixelRatio = () => Math.min(window.devicePixelRatio, rrRef.current ? 1 : Math.min(QUALITY[gfx].pixel, tablet ? 1.5 : 2)) * (tablet && (gfxRef.current === 'auto' || gfxRef.current === 'fluessig') ? dynRes.scale : 1) /* am PC immer volle Schärfe */
      const applyGfx = (q: Quality) => { gfx = q; renderer.setPixelRatio(pixelRatio()); rs.setQuality(renderer, q); resize() }
      // Start: kleiner Umkreis und grobe Grafik; hoch geht es erst, wenn die Welt steht und es flüssig läuft
      /** Ladebildschirm wegnehmen, erst jetzt geht es los */
      const reveal = () => { if (dead || !covered.current) return; covered.current = false; if (city3d) startAt = performance.now(); tell('settle', 1); setReady3d(true) }
      let booting = city3d, warmed = false
      const settle = new Settle()
      if (rs.vis && booting) rs.vis.far = 170
      gfxApply.current = () => { const p = gfxRef.current; if (booting) { applyGfx(p === 'niedrig' || p === 'fluessig' ? p : 'start'); return } if (p === 'auto') { autoQ.level = beste; applyGfx(beste) } else applyGfx(p) }
      // Speicher voll (vor allem iPad): Der Browser wirft die Grafik weg. Sparsamer neu aufbauen, statt halb leer weiterzufahren
      let gfxLost = false, saver = false
      const onLost = (e: Event) => { e.preventDefault(); gfxLost = true; saver = true; setGfxLost(true) }
      const onBack = () => { gfxLost = false; setGfxLost(false); rs.regen?.(); if (!booting && gfxRef.current !== 'fluessig') { autoQ.level = 'fluessig'; applyGfx('fluessig') } else gfxApply.current() }
      renderer.domElement.addEventListener('webglcontextlost', onLost); renderer.domElement.addEventListener('webglcontextrestored', onBack)
      /** Hat die Grafikkarte einen Fehler „kein Speicher“ gemeldet, fehlt irgendwo ein Teil: Grafik kleiner stellen und alles noch einmal hochladen */
      let memAt = 0, nachN = 0
      const memCheck = (now: number) => {
        if (!tablet || now - memAt < 4000 || gfxLost) return; memAt = now
        const gl = renderer.getContext(); let bad = false; for (let i = 0; i < 4; i++) { const e = gl.getError(); if (!e) break; if (e === gl.OUT_OF_MEMORY) bad = true }
        // gescheiterte Bauteile nachholen, sobald wieder Platz ist
        if (!booting && nachN < 6 && rs.stages.nachholen()) { nachN++; speicher?.notfall(now / 1000); rs.grow(30) }
        if (!bad) return
        saver = true; if (!booting && gfx !== 'fluessig') { autoQ.level = gfx === 'niedrig' ? 'fluessig' : 'niedrig'; applyGfx(autoQ.level) }
        speicher?.notfall(now / 1000)
        // was gerade geladen wurde, kann unvollständig sein: alles noch einmal
        scene.traverse((o) => { const m = o as import('three').InstancedMesh; if (m.isMesh) { m.geometry.dispose(); if (m.isInstancedMesh) m.dispatchEvent({ type: 'dispose' } as never) } })
      }
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92
      host.appendChild(renderer.domElement)
      Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block' })
      const camera = new THREE.PerspectiveCamera(64, 1, 0.3, 4000)
      const resize = () => { const w = host.clientWidth || 800; const h = host.clientHeight || 500; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix() }
      gfxApply.current()
      const ro = new ResizeObserver(resize)
      ro.observe(host)
      cleanups.push(() => { ro.disconnect(); renderer.dispose(); renderer.domElement.remove() })

      // Effekte: Wolken beim Fliegen, Auspuff-Feuer (Supercar), Reifenspuren beim Driften
      levelAir = def.mode === 'city'
      const fx = createFx(THREE, rs.scene)
      cleanups.push(() => fx.dispose())
      // Explosionen (boom.ts): Feuer, Rauch, Funken, Trümmer, Schallwelle; zwei feste Lichter blitzen dazu auf
      const boom = makeBoom(THREE, rs.scene); cleanups.push(() => boom.dispose())
      const blLights = [0].map(() => { const l = new THREE.PointLight('#ff7a1a', 0, 110); l.visible = gfxRef.current !== 'fluessig'; rs.scene.add(l); return { l, t: 9, s: 1 } })
      cleanups.push(() => { for (const o of blLights) rs.scene.remove(o.l) })
      const blastAt = (x: number, y: number, z: number, color = '#ff7a1a', size = 1) => {
        boom.fire(x, y, z, size, inKeller(x, y) ? KELLER.y : isCity ? Math.max(camGround(x, z), waterLevel(x, z) > -90 && inWater(x, z) ? waterLevel(x, z) : -999) : 0, /^#(a5|c0|e8)/.test(color) ? 0.35 : 1)
        boomAt.x = x; boomAt.z = z; boomAt.t = performance.now()
        const q = blLights[0]; q.t = 0; q.s = Math.min(3, size); q.l.color.set(color); q.l.position.set(x, y + 1.5, z)
        sfx(size >= 1.8 ? 'bigboom' : 'boom', Math.hypot(x - camera.position.x, y - camera.position.y, z - camera.position.z) / Math.max(1, size))
      }
      /** Brennende Wracks bleiben eine Weile liegen */
      const boomAt = { x: 0, z: 0, t: -1e9 }
      const husks: Array<{ m: import('three').Group; x: number; y: number; z: number; vy: number; g: number; rx: number; rz: number; t: number; len: number; h: number; v: number; mesh: import('three').Group; kind: string }> = []
      const mkHusk = (m: import('three').Group, c: { x: number; y?: number; z: number; v?: number; h: number }, kind: string) => {
        while (husks.length >= 8) { const o = husks.shift()!; scene.remove(o.m) }
        const y = c.y ?? 0, len = (m.userData.len as number | undefined) ?? 4.5, wid = (m.userData.wid as number | undefined) ?? 1.9; m.visible = true; if (!m.parent) scene.add(m)
        for (const q of m.children) if ((q as { isSprite?: boolean }).isSprite) q.visible = false
        rs.damageCar(m, 100); for (let i = 0; i < 4; i++) dentCar(THREE, m, (Math.random() - 0.5) * wid, 0.5 + Math.random() * 0.6, (Math.random() - 0.5) * len, 0.55, 1.5)
        const wh = (m.userData.wheels ?? []) as import('three').Object3D[]; wh.forEach((w) => { if (w.visible && Math.random() < 0.6) { w.visible = false; const a = Math.random() * 6.28, s = 6 + Math.random() * 9; boom.wheel(c.x, y + 0.8, c.z, Math.sin(a) * s, Math.cos(a) * s, (m.userData.wheelR as number | undefined) ?? 0.35, y) } })
        m.rotation.order = 'YXZ'; m.rotation.y = c.h; husks.push({ m, x: c.x, y, z: c.z, vy: 5 + Math.random() * 3, g: y, rx: (Math.random() - 0.5) * 1.6, rz: (Math.random() - 0.5) * 2.4, t: 0, len, h: c.h, v: 0, mesh: m, kind })
      }
      // ── Druckwelle und brennendes Öl (brand.ts) ──
      let brand: Brand | null = null; cleanups.push(() => brand?.dispose())
      /** Autos, die gleich durch eine Explosion daneben mit hochgehen */
      const kette: Array<{ t: number; f: () => void }> = []
      const gleich = (o: object, f: () => void) => { if (inKette.has(o)) return; inKette.add(o); kette.push({ t: 0.25 + Math.random() * 0.8, f }) }, inKette = new WeakSet<object>()
      const oelAn = (x: number, y: number, z: number, seed: number) => { if (brand && !inWater(x, z)) brand.oel(x, y, z, seed, (a, b) => !inWater(a, b) && !buildingAt(a, b), (a, b) => feetY(a, b, y)) }
      /** Schaden im Umkreis einer Auto-Explosion: Leute, Autos daneben und ich. `schuld` = ich habe sie ausgelöst (dann zählen die Sterne) */
      const druck = (x: number, y: number, z: number, schuld: boolean, ich = true) => {
        if (schuld) { bauK.druck(x, y, z, 6, 200); zugDruck(x, y, z, 5, 90) }
        const k = (px: number, py: number, pz: number, fuss: boolean) => { const q = splash(Math.hypot(px - x, (py - y) * 1.2, pz - z), fuss); return q > 0 && !shotBlocked(x, y + 0.4, z, px, py, pz) ? q : 0 }
        if (ich && !ride && !rescue && !jail) {
          const m = foot ?? car, my = (foot ? foot.y : (car.y ?? 0)) + 1, q = k(m.x, my, m.z, !!foot)
          if (q > 0 && (foot ? footKo <= 0 : wreck <= 0)) { hurtByShot(foot ? 85 * q : 45 * q, !!foot, true, true); if (foot) { const l = Math.hypot(foot.x - x, foot.z - z) || 1; foot = { ...foot, vx: foot.vx + ((foot.x - x) / l) * 9 * q, vz: foot.vz + ((foot.z - z) / l) * 9 * q, stun: Math.max(foot.stun, 0.35 * q) } } say('Die Druckwelle hat dich getroffen!') }
        }
        for (const p of [...parked]) if (!isArmored(p.kind)) { const q = k(p.car.x, (p.car.y ?? 0) + 1, p.car.z, false); if (q === 1) gleich(p, () => blowParked(p)); else if (q > 0) p.car = { ...p.car, dmg: Math.min(DMG_MAX, p.car.dmg + 75 * q) } }
        for (const n of [...npcs]) if (!n.stop) { const q = k(n.car.x, 1, n.car.z, false); if (q === 1) gleich(n, () => blowNpc(n, schuld ? 3 : 0)); else if (q > 0) { hitCount.set(n, (hitCount.get(n) ?? 0) + 6 * q); n.vmax = Math.min(24, n.vmax + 4) } }
        for (const pb of [...pbots]) {
          if (!pb.carGone && pb.kind !== 'heli' && pb.kind !== 'tank') { const q = k(pb.car.x, (pb.car.y ?? 0) + 1, pb.car.z, false); if (q === 1) { pb.car = { ...pb.car, dmg: Math.max(pb.car.dmg, DMG_MAX - 5) }; gleich(pb, () => blowPbot(pb, schuld)) } else if (q > 0) { pb.car = { ...pb.car, dmg: Math.min(DMG_MAX - 1, pb.car.dmg + 60 * q) }; pbShot.set(pb, (pbShot.get(pb) ?? 0) + 60 * q) } }
          if (pb.w && k(pb.w.x, pb.w.y + 0.9, pb.w.z, true) > 0.3) killCop(pb, false, schuld)
          for (const mn of [...(pb.men ?? [])]) if (k(mn.w.x, mn.w.y + 0.9, mn.w.z, true) > 0.3) killMan(pb, mn)
        }
        if (schuld) for (const pt of patrols) if (pt.sleep <= 0) { const q = k(pt.car.x, (pt.car.y ?? 0) + 1, pt.car.z, false); if (q === 1) gleich(pt.car, () => shotPatrol(pt, DMG_MAX)); else if (q > 0) shotPatrol(pt, 50 * q) }
        for (const pd of peds) if (pd.st !== 'dead') { const q = k(pd.w.x, pd.w.y + 0.9, pd.w.z, true); if (q > 0) pedWund(pd, 60 * q, schuld) }
        for (const q of soldiers) if (q.dead <= 0 && k(q.w.x, q.w.y + 0.9, q.w.z, true) > 0.3) { if (schuld) killSoldier(q); else { q.dead = 25; umhauen(q.m, q.w) } }
        for (const e of aliens) if (e.dead <= 0) { const q = k(e.a.x, e.a.y + 1, e.a.z, true); if (q > 0) hurtAlien(e, 90 * q, 0, 0) }
        if (schuld) for (const r of remotes.values()) if (r.id.startsWith('pb-') && !r.rd && fresh(r)) { const q = k(r.x, (r.yy ?? 0) + 1, r.z, !!r.wk); if (q > 0) copFar(r.id, 'hit', 120 * q) }
      }
      /** Passant verletzt: rennt weg oder fällt um; ohne eigene Schuld gibt es keine Sterne */
      const pedWund = (pd: Ped, d: number, schuld: boolean) => { pd.hp -= d; if (pd.hp > 0) { pd.st = 'flee'; pd.t = 8 } else if (schuld) killPed(pd); else { pd.st = 'dead'; pd.hp = 0; umhauen(pd.m, pd.w); pd.t = 14 } }
      /** Ein Auto geht hoch: Feuerball, Druckwelle, manchmal läuft Öl aus und brennt weiter. Mitspieler bekommen dasselbe gemeldet. */
      /** Delle im Boden, wo gerade etwas explodiert ist: nur auf freiem Gelände, höchstens zehn, nach gut anderthalb Minuten wieder glatt */
      const dellen = def.mode === 'city' ? makeKrater(THREE, scene) : null; cleanups.push(() => dellen?.dispose())
      const delle = (x: number, y: number, z: number, s: number) => {
        if (!dellen || y - hillH(x, z) > 2.6 || y < hillH(x, z) - 1 || inWater(x, z) || buildingAt(x, z) || bridgeAt(x, z) || tunnelRamp(x, z) || inPark(x, z) || inVilla(x, z) || inSchoolArea(x, z, 4) || (x > 230 && x < 710 && Math.abs(z - 1400) < 8) || (x > 700 && deckHoch(x, z) > 0.5)) return
        dellen.dazu(x, z, s)
      }
      const autoKnall = (x: number, y: number, z: number, size: number, schuld: boolean, selbst = false) => {
        const seed = Math.floor(Math.random() * 1e9); blastAt(x, y, z, undefined, size); if (!isCity) return
        druck(x, y, z, schuld, !selbst); oelAn(x, y - 0.8, z, seed); delle(x, y, z, size * 0.6); if (size >= 1) bauS?.treffer(x, y + 1, z, size * 0.4, true)
        if (online && ready) void ch?.send({ type: 'broadcast', event: 'xp', payload: { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, z: Math.round(z * 100) / 100, s: size, o: seed, ...(selbst ? { n: 1 } : {}) } }).catch(() => undefined)
      }
      let knallN = 0, knallT = 0
      const fremderKnall = (p: Record<string, unknown>) => {
        const z = (v: unknown, a: number) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= a ? v : null), x = z(p.x, 6000), y = z(p.y, 3000), q = z(p.z, 6000), o = z(p.o, 1e9), t = performance.now(), me = foot ?? car
        if (!isCity || dead || x === null || y === null || q === null || o === null || Math.hypot(x - me.x, q - me.z) > 700) return
        if (t - knallT > 4000) { knallT = t; knallN = 0 } if (++knallN > 14) return
        if (p.n !== 1) { blastAt(x, y, q, undefined, Math.max(0.5, Math.min(2.5, z(p.s, 9) ?? 1))); druck(x, y, q, false); delle(x, y, q, (z(p.s, 9) ?? 1) * 0.6) } oelAn(x, y - 0.8, q, o)
      }
      let brennt = 0, knisterT = 0; const brennen = new Map<object, number>()
      /** Feuer am Boden: Wer hindurchläuft, brennt kurz weiter und verliert Leben; Wasser löscht sofort */
      const tickBrand = (dt: number) => {
        const feuer = brand; if (!feuer) return
        const f = foot, da = feuer.an(), nass = !!f && inWater(f.x, f.z) && f.y < waterLevel(f.x, f.z) + 0.3
        if (f && footKo <= 0 && !rescue && !jail && !inBunkerNow()) {
          if (da && !nass && feuer.drin(f.x, f.y, f.z) > 0.2) { if (brennt <= 0) { say('Du brennst! Raus aus dem Feuer!'); sfx('feuer') } brennt = NACHBRENNEN }
          if (brennt > 0 && nass) { brennt = 0; say('Das Wasser hat dich gelöscht.') }
          if (brennt > 0) { brennt -= dt; if (f.inv <= 0.2) { foot = { ...f, hp: Math.max(0, f.hp - BRAND_SCHADEN * dt * hpCfg.armor * (ironOn || dutyRef.current === 'f' ? 0.35 : 1)) }; lastRegenHit = performance.now(); noteHurt('sonst') } if (!egoNow()) feuer.figur(f.x, f.y, f.z, Math.min(1, brennt * 1.6)) }
        } else brennt = 0
        if (da && !foot && !ride && !isArmored(eff.kind) && (car.lvl ?? 0) === 0 && car.dmg < 80 && feuer.drin(car.x, car.y ?? 0, car.z) > 0.3) car = { ...car, dmg: Math.min(80, car.dmg + 7 * dt) }
        /** Figur im Feuer: zeichnen und (wenn sie hier gesteuert wird) verletzen */
        const wer = (o: object, w: { x: number; y: number; z: number }, wund: ((d: number) => void) | null) => { if (da && feuer.drin(w.x, w.y, w.z) > 0.2) brennen.set(o, NACHBRENNEN); const t = brennen.get(o); if (!t) return; if (t - dt <= 0) { brennen.delete(o); return } brennen.set(o, t - dt); feuer.figur(w.x, w.y, w.z, Math.min(1, t * 1.6)); wund?.(BRAND_SCHADEN * dt) }
        if (da || brennen.size) {
          for (const pd of peds) if (pd.st !== 'dead') wer(pd, pd.w, (d) => pedWund(pd, d, false)); else brennen.delete(pd)
          for (const pb of [...pbots]) { if (pb.w) { const w = pb.w; wer(pb, w, (d) => { const n = (hitCount.get(pb) ?? 0) + d; hitCount.set(pb, n); if (n >= 40) killCop(pb, false, false) }) } for (const mn of [...(pb.men ?? [])]) wer(mn, mn.w, (d) => { const n = (hitCount.get(mn) ?? 0) + d; hitCount.set(mn, n); if (n >= 40) killMan(pb, mn) }) }
          for (const r of remotes.values()) if (r.wk && !r.rd && fresh(r)) wer(r, { x: r.x, y: r.yy ?? 0, z: r.z }, null)
          if (!da) for (const [o, t] of brennen) if (t - dt <= 0) brennen.delete(o); else brennen.set(o, t - dt * 0.2)
        }
        if (da && (knisterT -= dt) <= 0) { knisterT = 0.4; const d = feuer.nah(camera.position.x, camera.position.z); if (d < 45) sfx('feuer', d * 2) }
        const el = brandEl.current, o = brennt > 0 ? (0.55 + Math.sin(performance.now() / 55) * 0.12) * Math.min(1, brennt * 1.6) : 0; if (el && (o > 0 || el.style.opacity !== '0')) el.style.opacity = o ? o.toFixed(2) : '0'
        feuer.tick(dt, camera, (x, y, z, s) => boom.smoke(x, y, z, s, 0.08))
      }
      /** ausgebrannte Wracks, die am Boden liegen: fest für Autos und Leute */
      const wracks = () => husks.filter((q) => q.t > 0.25 && q.y - q.g < 1.2)
      let sweepT = 0
      const tickBlasts = (dt: number) => {
        for (let i = kette.length - 1; i >= 0; i--) if ((kette[i].t -= dt) <= 0) { const q = kette.splice(i, 1)[0]; q.f() }
        tickBrand(dt); tickLiegende(dt); boom.tick(dt, camera); for (const q of blLights) { if (q.t > 1.2) { if (q.l.intensity) q.l.intensity = 0; continue } q.t += dt; q.l.intensity = 90 * q.s * Math.max(0, 1 - q.t / 1.1) ** 2 }
        for (let i = husks.length - 1; i >= 0; i--) {
          const q = husks[i]; q.t += dt; if (q.t > 45) { scene.remove(q.m); husks.splice(i, 1); continue }
          if (q.y > q.g || q.vy > 0) { q.vy -= 17 * dt; q.y += q.vy * dt; q.m.rotation.x += q.rx * dt; q.m.rotation.z += q.rz * dt; if (q.y <= q.g) { q.y = q.g; if (q.vy < -5) { boom.sparks(q.x, q.y + 0.3, q.z, 0, 4, 0, 14); q.vy *= -0.22 } else q.vy = 0 } } else { q.m.rotation.x *= Math.exp(-dt * 9); q.m.rotation.z += (0.05 - q.m.rotation.z) * Math.min(1, dt * 9) }
          q.m.position.set(q.x, q.y - 0.14, q.z); if (q.t < 26 && Math.hypot(q.x - camera.position.x, q.z - camera.position.z) < 220) boom.burn(q.x, q.y + 0.8, q.z, 1.1 * (1 - q.t / 34), dt)
        }
        if ((sweepT += dt) > 5) { sweepT = 0; sweepDents() }
        const f = boom.flash(), el = flashEl.current; if (el) el.style.opacity = f < 0.02 ? '0' : Math.min(1, f * (egoNow() || (!foot && cockOn) ? 1.25 : 0.7)).toFixed(2)
      }
      /** Aufprall: Delle an der richtigen Seite, bei schweren Treffern reißt ein Rad ab. `dir` = Richtung zum Hindernis in Weltkoordinaten */
      const crumple = (m: import('three').Group, c: { x: number; y?: number; z: number; h: number; v: number; dmg: number; wl?: number }, dd: number, dir: { x: number; z: number } | null, kind: string): number => {
        if (dd < 1.5 || isBoat(kind) || !hasFeel(kind)) return c.wl ?? 0
        const s = Math.sin(c.h), k = Math.cos(c.h), len = (m.userData.len as number | undefined) ?? 4.5, wid = (m.userData.wid as number | undefined) ?? 1.9
        let lx = dir ? dir.x * k - dir.z * s : (Math.random() - 0.5) * 0.9, lz = dir ? dir.x * s + dir.z * k : c.v >= 0 ? 1 : -1; const q = Math.max(Math.abs(lx) / (wid / 2), Math.abs(lz) / (len / 2)) || 1; lx /= q; lz /= q
        lx += (Math.random() - 0.5) * 0.5; dentCar(THREE, m, Math.max(-wid / 2, Math.min(wid / 2, lx)), 0.62 + Math.random() * 0.25, lz, Math.min(0.62, 0.1 + dd * 0.022), 0.75 + Math.min(0.9, dd * 0.035))
        const wx = c.x + lx * k + lz * s, wz = c.z - lx * s + lz * k, y = (c.y ?? 0) + 0.5; boom.sparks(wx, y, wz, s * c.v * 0.3, 2, k * c.v * 0.3, Math.min(22, 5 + dd)); sfx('crash', Math.hypot(c.x - camera.position.x, c.z - camera.position.z) + Math.max(0, 14 - dd))
        const wl = c.wl ?? 0, bit = isBike(kind) ? 0 : wheelLoss(dd, c.dmg, wl, lx, lz); if (bit) { boom.wheel(wx, y, wz, s * c.v * 0.7 + (Math.random() - 0.5) * 6, k * c.v * 0.7 + (Math.random() - 0.5) * 6, (m.userData.wheelR as number | undefined) ?? 0.35, c.y ?? 0); m.userData.wl = wl | bit }
        return wl | bit
      }
      let exN = 0
      let fxTick = 0
      const carFx = (kind: string, x: number, z: number, h: number, v: number, slip: number, fly: number, gas: boolean, dt2: number, alt = 0) => {
        const fxv = Math.sin(h), fzv = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h)
        const d = kindDims(kind), sp = Math.abs(v)
        // Stadt: echte Flughöhe `alt`; der Strahl reicht nur etwa 5 m unter das Auto und bleibt mit ihm in der Höhe
        const y0 = alt > 0 ? alt : flyHeight(fly), short = alt > 0
        if ((fly > 0 || alt > 0) && canFly(kind)) {
          // Düsenstrahl nach unten: Wolken schießen zum Boden und breiten sich dort aus
          fxTick++
          for (const sz of fxTick % 2 ? [-1, 1] : [1, -1]) {
            const nz = (fxTick % 4 < 2 ? -0.28 : 0.22) * d.len
            const px = x + rx * sz * d.wid * 0.3 + fxv * nz, pz = z + rz * sz * d.wid * 0.3 + fzv * nz
            if (short) {
              fx.emit('cloud', px, y0 - 0.3, pz, fxv * v * 0.9 + (Math.random() - 0.5) * 2, -6 - Math.random() * 2, fzv * v * 0.9 + (Math.random() - 0.5) * 2, 0.6 + Math.random() * 0.2)
              fx.emit('fire', px, y0 - 0.5, pz, fxv * v * 0.9, -5, fzv * v * 0.9, 0.7)
            } else {
            fx.emit('cloud', px, y0 - 0.3, pz, fxv * v * 0.55 + (Math.random() - 0.5) * 3, -13 - Math.random() * 5, fzv * v * 0.55 + (Math.random() - 0.5) * 3, 1.5 + Math.random() * 0.8)
            fx.emit('fire', px, y0 - 0.5, pz, 0, -9, 0, 1.2)
            }
          }
        }
        if (kind === 'supercar' && fly <= 0 && gas && sp > 2) {
          // Auspuff: Flammen und Rauch hinten, bei hohem Tempo stärker
          for (const sx of [-1, 1]) {
            const px = x + rx * sx * 0.5 - fxv * (d.len / 2 + 0.05), pz = z + rz * sx * 0.5 - fzv * (d.len / 2 + 0.05)
            const back = 5 + Math.random() * 4
            fx.emit('fire', px, 0.34, pz, fxv * (v * 0.5 - back) + (Math.random() - 0.5) * 0.8, (Math.random() - 0.3) * 0.8, fzv * (v * 0.5 - back) + (Math.random() - 0.5) * 0.8, 0.5 + Math.min(0.9, sp / 150) + Math.random() * 0.25)
            if (Math.random() < 0.5) fx.emit('smoke', px, 0.4, pz, fxv * v * 0.35 - fxv * 2, 0.8, fzv * v * 0.35 - fzv * 2, 0.7)
          }
        }
        if (Math.abs(slip) > 0.14 && sp > 8 && fly <= 0) {
          const mh = h - slip, len = Math.max(0.7, sp * dt2 * 1.2 + 0.25)
          const rear = -d.len * 0.32
          const wheels = isBike(kind) ? [0] : [-1, 1]
          for (const sx of wheels) fx.skid(x + fxv * rear + rx * sx * d.wid * 0.42, z + fzv * rear + rz * sx * d.wid * 0.42, mh, len)
        }
      }

      // Fahrzeuge
      let topNow = me.top
      let userTop = me.top
      let myRole: Role | null = null
      /** eigenes Auto: Lack, Tuning und Unterbodenlicht können sich in der Tuner-Box ändern */
      const own = { color: me.color, up: me.up }
      const eff: { kind: string; color: string; up: typeof me.up; /** Nummer des eigenen Autos (leer = geklaut oder geliehen) */ id: string; /** Unterbodenlicht */ ug: string } = { kind: me.kind, color: me.color, up: me.up, id: me.id ?? '', ug: me.id ? getGlow(me.id) : '' }
      let table: CasinoTable | null = null, tuneOn = false
      const seated = () => !!table || tuneOn || hubOn.current || schauOn.current
      const gezeigt = new Gezeigt()
      const mkStats = (): CarStats => { const st1 = statsFor(eff.kind, eff.kind === 'quad' && loadoutRef.current.items.includes('turbo') && topNow ? topNow * 1.25 : topNow, eff.up); const st0 = def.mode === 'city' && eff.kind === 'supercar' && !supFlyRef.current ? { ...st1, fly: false } : st1; const st2 = def.mode === 'city' && hasFeel(eff.kind) ? { ...st0, feel: feelOf(eff.kind, st0.top) } : st0; return accRef.current === 1 ? st2 : { ...st2, acc: st2.acc * accRef.current } }
      let myStats: CarStats = mkStats()
      setTopRef.current = (k: number) => { userTop = k; if (!myRole) { topNow = k; myStats = mkStats() } }
      setAccRefresh.current = () => { myStats = mkStats() }
      const line = buildRaceLine(track)
      let bike = isBike(me.kind)
      let wl = newWheelie((() => { try { return Number(localStorage.getItem('vt-race-wheelie')) || 0 } catch { return 0 } })()), wheelie = 0
      let slot = 0
      const mySlot = online ? Math.max(0, online.players.findIndex((p) => p.id === online.userId)) : bots.length
      let car: Car = startCar(track, mySlot)
      let myMesh = rs.makeCar(me.kind, me.color, me.name, true)
      scene.add(myMesh)
      const botList: Bot[] = bots.map((b, i) => {
        const c0 = startCar(track, slot++)
        const lat0 = (c0.x - line.x[c0.idx]) * -track.tz[c0.idx] + (c0.z - line.z[c0.idx]) * track.tx[c0.idx]
        const bt: Bot = { car: c0, kind: b.kind, color: b.color, name: b.name, skill: b.skill, lane: (i % 5 - 2) * Math.min(2.6, def.width * 0.09), wobble: i * 1.7, finished: null, top: b.top, st: statsFor(b.kind, b.top), lat0, total0: c0.total }
        return bt
      })
      const botMeshes = botList.map((b) => { const m = rs.makeCar(b.kind, b.color, b.name, false); scene.add(m); return m })
      const remotes = new Map<string, Remote>(), /** nach einem Fehler kurz ausgeblendet */ remoteZu = new Map<string, number>()
      const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), eA = new THREE.Euler(), vUp = new THREE.Vector3(0, 1, 0)
      const pendingHk = new Map<string, number>()
      /** Meldung unten links: jemand ist gekommen oder gegangen */
      let meldN = 0; const daheim = new Set<string>(), melde = (t: string, da: boolean) => { const id = ++meldN; setBeitritte((l) => [...l.slice(-4), { id, t, da }]); window.setTimeout(() => { if (!dead) setBeitritte((l) => l.filter((q) => q.id !== id)) }, 7000) }
      const kommt = (r: { id: string; name: string }) => { if (daheim.has(r.id) || r.id === online?.userId || r.name === 'Fahrer' || /^(pk-|pb-|sw-|bot-)/.test(r.id) || r.id.endsWith('w') || def.mode !== 'city') return; daheim.add(r.id); melde(`${r.name} ist dem Spiel beigetreten`, true) }
      const geht = (id: string, name: string) => { if (daheim.delete(id)) melde(`${name} hat das Spiel verlassen`, false) }
      if (online && def.mode === 'city') window.setTimeout(() => { if (!dead) melde(`${online.name ?? me.name} ist dem Spiel beigetreten`, true) }, 2500)
      if (online) online.players.forEach((p, i) => { if (p.id !== online.userId) { const c = startCar(track, i); const oc = online.cars?.[p.id]; const r: Remote = { id: p.id, name: p.name, kind: oc?.kind ?? 'kleinwagen', color: oc?.color ?? '#94a3b8', x: c.x, z: c.z, h: c.h, v: 0, tx: c.x, tz: c.z, th: c.h, total: c.total, ft: null, seen: 0, dmg: 0, slip: 0, fl: 0 }; if (oc) { r.mesh = rs.makeCar(r.kind, r.color, r.name, false); r.mesh.position.set(c.x, 0, c.z); r.mesh.rotation.y = c.h; scene.add(r.mesh) } remotes.set(p.id, r) } })

      // Tastatur
      let dayOff = 0 // Sekunden, um die übersprungene Nächte die gemeinsame Tag-Nacht-Uhr vorgestellt haben
      /** Gehaltene Tasten; im Flugzeug sind W/S der Schubhebel und die Pfeile hoch/runter das Höhenruder */
      const HOLD: Record<string, string> = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'gas', w: 'gas', ArrowDown: 'brake', s: 'brake', e: 'fly', Shift: 'run' }
      let zahl = 0, zahlWeg = false
      { const los = (e: KeyboardEvent) => { if (!zahl || e.key !== String(zahl)) return; const l = weaponInfoRef.current().list[zahl - 1]; if (!zahlWeg && l && (foot || carGuns())) weaponPickRef.current(l.id); zahl = 0 }, weg = () => { zahl = 0 }; window.addEventListener('keyup', los); window.addEventListener('blur', weg); cleanups.push(() => { window.removeEventListener('keyup', los); window.removeEventListener('blur', weg) }) }
      const TAP: Record<string, () => void> = {
        x: () => { if (zahl) { zahlWeg = true; if (nurSitz() && zahl === 1) { ansSteuer(); return } wunsch = foot ? zahl : 0 } exitRef.current(); wunsch = 0 }, j: () => { if (isCity) setQuestOpen((o) => !o) }, g: () => poiKey.current(), l: () => autoRef.current('land'), p: () => autoRef.current('menu'), z: () => { zoomKey.current = true }, r: () => { resetReq.current = true },
        c: () => { if (foot) egoRef.current(); else toggleRef.current() }, v: () => egoRef.current(), f: () => assistToggleRef.current(), h: () => toggleHide.current(), i: () => ironRef.current(), k: () => { if (!foot && !ride && myMesh.userData.siren) blauRef.current(); else suitRef.current() }, o: () => holeRef.current(), t: () => chatKey.current(), '0': () => ironTpRef.current(),
        Enter: () => einsatzRef.current.ja(), Tab: () => { if (isCity) hubAsk.current('/handy') }, b: () => packUse.current(), m: () => { if (isCity) { inp.current = { gas: false, brake: false, left: false, right: false, fly: false, jump: false }; setBigMap((o) => !o) } }, u: () => rocketRef.current(), y: () => lockRef.current(), q: () => { punchReq.current = true }, n: () => { if (isCity) spawnRef.current() }, PageUp: () => lookRef.current(0.1), PageDown: () => lookRef.current(-0.1),
      }
      cleanups.push(bindKeys(window, {
        hold: (k) => {
          if (covered.current || seated()) return null
          if (k === 'e' && foot && !planeOn && !ironOn && !holeOn && !foot.sw && !drv && !mount) return null // zu Fuß: Baumodus
          if (k === 'Shift' && !foot && !ride && isZwei(eff.kind)) return 'run'
          if ((k === ' ' || k === 'Shift') && !foot && !ride && isBike(eff.kind) && eff.kind !== 'ski') return 'wheelie' // Motorrad und Fahrrad: gebremst wird nur mit S
          if (k === 'q' && planeKind() === 'jet') return 'mg'
          if (k === 'q' && foot?.sw && !planeOn && !ironOn) return 'dive'
          if (k === ' ') return foot && !planeOn && !ironOn ? 'jump' : foot ? 'fly' : 'brake'
          if (meer?.lenkt() && (k === 'r' || k === ' ')) return k === 'r' ? 'down' : 'fly'
          if (k === 'r') return (foot && (planeOn || ironOn || holeOn)) || (!foot && eff.kind === 'heli') ? 'down' : null
          if (air && k === 'ArrowUp') return 'fly'
          if (air && k === 'ArrowDown') return 'down'
          if (air && (k === 'ArrowLeft' || k === 'ArrowRight')) return k === 'ArrowLeft' ? 'rollL' : 'rollR'
          if (fotoS && k === 'f') return null
          if (k === 'f') return (foot && !drv) || driveArmed() || (!foot && (swatArmed() || !!crew()) && ['tank', 'heli', 'swat'].includes(gk())) ? 'shoot' : null
          return HOLD[k] ?? null
        },
        set: (f, on) => { if (f === 'dive') { diveKey = on; if (on) riseOn = false } else if (f === 'mg') mgHold.current = on; else if (f === 'down') heliDown.current = on; else if (f === 'rollL' || f === 'rollR') rollKey.current = on ? (f === 'rollL' ? 1 : -1) : 0; else if (f === 'wheelie') wheelieKey.current = on; else if (f === 'run') runRef.current = on; else if (f === 'shoot') shootKey.current = on; else inp.current[f as Key] = on },
        tap: (k) => {
          if (covered.current) return false
          if (hubOn.current) return false
          if (fotoS) { if (k === 'f' || k === 'Enter' || k === 'q') fotoRef.current.knips(); else if (k === 'c' || k === 'v') fotoRef.current.dreh(); else if (k === 'z') fotoRef.current.zoom(fotoS.zoom >= 5 ? 1 : fotoS.zoom >= 2 ? 5 : 2); else if (k === 'Escape' || k === 'x') fotoRef.current.aus(); return true }
          if (seated()) { if (k !== 'x' && k !== 'Escape') return false; gameStop.current(); tuneRef.current.close(); return true }
          if (k === '#' && foot && isCity) { silv?.schalte(); return true }
          if (silv?.an() && foot && !bauK.an) { if (k >= '1' && k <= '9') { const q = silv.ui().liste[Number(k) - 1]; if (q) silv.waehl(q.a); return true } if (k === 'b' || k === 'k' || k === 'l') { const u = silv.ui(); if (k === 'b' && u.bereit) { silv.bereit(); return true } if (k === 'k' && u.kisteNah) { silv.kisteZuenden(); return true } if (k === 'l' && u.zielNah) { silv.wirfInsZiel(); return true } } if (k === 'r' && silv.ui().hand) { silv.fallen(); return true } if ((k === 'x' || k === 'Escape') && (silv.belegt())) { silv.leg(); return true } }
          if (k === 'e' && foot && isCity) { bauK.schalte(); return true }
          if (bauK.an && (k === '1' || k === '2' || k === '3' || k === '4')) { bauK.form((Number(k) - 1) as BauTeil); return true }
          if (bauK.an && (k === 'Delete' || k === 'delete' || k === 'Backspace' || k === 'backspace')) { bauK.loesche(); return true }
          if (bauK.an && k === 'r') { bauK.drehen(); return true }
          // Zahl halten und X drücken wählt den Platz; ohne X wird beim Loslassen die Waffe gewechselt
          if (k >= '1' && k <= '5' && ((foot && plaetzeNah(foot)) || (nurSitz() && k === '1'))) { zahl = Number(k); zahlWeg = false; return true }
          if ((foot || carGuns()) && k >= '1' && k <= '9' && performance.now() >= spawnArm.current) { const l = weaponInfoRef.current().list[Number(k) - 1]; if (l) { weaponPickRef.current(l.id); return true } }
          if ((foot || rearGun) && k === 'r' && gunNow()) { mag.reload(gunNow()!, performance.now()); return true }
          const t = TAP[k]; if (t) t(); return !!t
        },
        strg: { darf: () => !!foot && !covered.current && !hubOn.current && !seated() && !planeOn && !ironOn && !drv && !mount, an: () => duckt, set: (an) => setzDuck(an) },
      }))

      // ── Handykamera ── (Kamerafahrt weiter unten vor updateProjectionMatrix)
      let fotoS: { selfie: boolean; zoom: number; n: number; will: boolean } | null = null
      { const zeig = () => setFotoUi(fotoS && { selfie: fotoS.selfie, zoom: fotoS.zoom, n: fotoS.n })
        fotoRef.current = {
          an: () => { if (!foot || footKo > 0 || rescue || planeOn || drv || ironOn || meer?.lenkt()) { say('Steig erst aus, dann kannst du fotografieren.'); return } if (bauK.an) bauK.schalte(); fotoS = { selfie: false, zoom: 1, n: 0, will: false }; lookPitch = 0; footOrbit = 0; zeig(); say('F oder der weiße Knopf macht ein Foto, C wechselt zum Selfie.') },
          aus: () => { fotoS = null; zeig() }, dreh: () => { if (fotoS) { fotoS.selfie = !fotoS.selfie; fotoS.zoom = 1; lookPitch = 0; zeig() } }, zoom: (z) => { if (fotoS) { fotoS.zoom = z; zeig() } }, knips: () => { if (fotoS && !fotos.offen) { fotoS.will = true; fotoS.n++; sfx('foto'); zeig() } },
        }; cleanups.push(() => { setFotoUi(null); fotos.zu() }) }
      // Netz
      let ready = false
      let onCh: (p: Record<string, unknown>) => void = () => undefined
      const sendCh = (payload: Record<string, unknown>) => { if (ready) void ch?.send({ type: 'broadcast', event: 'ch', payload }).catch(() => undefined) }
      let onClaim: (id: string) => void = () => undefined
      let spaceNet: (p: Record<string, unknown>) => void = () => undefined
      const sendSp = (payload: Record<string, unknown>) => { if (ready) void ch?.send({ type: 'broadcast', event: 'spc', payload }).catch(() => undefined) }
      const skins = new Map<string, string>()
      const sendSkin = () => { const d = skinNow(); if (ready && d) void ch?.send({ type: 'broadcast', event: 'sk', payload: { u: online?.userId, d } }).catch(() => undefined) }
      skinSend.current = sendSkin
      if (online) { const st = window.setInterval(sendSkin, 15000), st0 = window.setTimeout(sendSkin, 3000); cleanups.push(() => { window.clearInterval(st); window.clearTimeout(st0) }) }
      // Hof (Kran + Gabelstapler): Übergabeplatz und Stellplätze mit den Mitspielern teilen
      if (online) { setYardSync((m) => { if (ready) void ch?.send({ type: 'broadcast', event: 'yd', payload: m }).catch(() => undefined) }); cleanups.push(() => setYardSync(null)) }
      const sendCl = (id: string) => { if (ready) void ch?.send({ type: 'broadcast', event: 'cl', payload: { id } }).catch(() => undefined) }
      let onShots: ((p: Record<string, unknown>) => void) | null = null, onConvoy: ((p: Record<string, unknown>) => void) | null = null, onCasino: ((p: Record<string, unknown>) => void) | null = null, onMuseum: ((p: Record<string, unknown>) => void) | null = null, onKnall: ((p: Record<string, unknown>) => void) | null = null, onBau: ((p: Record<string, unknown>) => void) | null = null, onSteuer: ((p: Record<string, unknown>) => void) | null = null, onZug: ((p: Record<string, unknown>) => void) | null = null, onBw: ((p: Record<string, unknown>) => void) | null = null, bwN = 0
      let entries: EntryShow | null = null
      let blauAn = false, blauWagen: import('three').Group | null = null
      blauRef.current = () => { if (foot || ride || !myMesh.userData.siren) return; blauAn = !blauAn; sfx('pick'); say(blauAn ? 'Blaulicht an.' : 'Blaulicht aus.') }
      let onRLocal: ((p: { [key: string]: any }) => void) | null = null // eslint-disable-line @typescript-eslint/no-explicit-any
      const send = (payload: Record<string, unknown>, sbDue: boolean) => { if (ready) net?.sendPos(payload, sbDue) }
      const outbox = new Outbox()
      let tries = 0, retryAt = 0, downAt = 0, /** seit wann die Leitung steht */ upAt = 0
      // Diagnose: Grund der letzten Trennung, Lebenszeichen, Prüfungen, Drosselung nach „zu viele Nachrichten“
      const netLog = new NetLog(); let netCause: Cause | null = null, netPing = 0, netProbe = NO_PROBE, netSlow = 0, probing = false, probedAt = -1e9
      const beats = new WeakSet<object>()
      const noteDown = (status: string, msg = '') => {
        if (downAt && netCause && !msg && status !== 'TIMED_OUT') return // der erste Grund sagt mehr
        const c = explain(status, msg, navigator.onLine); if (downAt && netCause && netCause.who !== 'unklar' && c.who === 'unklar') return
        netCause = c; if (c.who === 'limit') { net?.limit(); netSlow = performance.now() + 120000 } netLog.add(`Getrennt: ${c.short}${msg ? ` (${msg.slice(0, 80)})` : status ? ` (${status})` : ''}`, true)
      }
      const netCheck = () => {
        if (probing || !online) return
        const c = gameClientFor(slotForKey(online.gameId)) as unknown as { supabaseUrl: string; supabaseKey: string }; probing = true; probedAt = performance.now(); setNetBusy(true)
        void probe({ site: `${window.location.origin}${window.location.pathname}`, game: c.supabaseUrl, key: c.supabaseKey }).then((r) => { netProbe = r; if (dead) return; if (r.code === 402 || r.code === 540) { netLog.add(r.code === 402 ? 'Prüfung: Spiel-Server gesperrt, Kontingent aufgebraucht (402)' : 'Prüfung: Spiel-Server pausiert (540)', true); void checkGameDbs(true) } if (r.game === -1 && r.web !== -1) netLog.add('Prüfung: Spiel-Server nicht erreichbar, Internet geht', true); else if (r.game === -1) netLog.add('Prüfung: kein Internet', true); else if (r.code >= 500) netLog.add(`Prüfung: Spiel-Server meldet Fehler ${r.code}`, true); if (netOpen.current && netApi.current) setNetView(netApi.current.view()) }).finally(() => { probing = false; if (!dead) setNetBusy(false) })
      }
      /** Empfänger je Nachricht: gleich, ob sie direkt oder über Supabase ankommt */
      const heard = new Map<string, (m: { payload: Record<string, unknown> }) => void>()
      const upd = () => { ready = sb?.state === 'joined' || !!net?.live }
      const net = online ? new RaceNet({
        me: online.userId, room: `rc-${online.gameId}`, makePeer, bund: true, sbUp: () => sb?.state === 'joined',
        sendSb: (event, payload) => { void sb?.send({ type: 'broadcast', event, payload }).catch(() => undefined) },
        deliver: (event, payload) => { try { heard.get(event)?.({ payload }) } catch (e) { console.error(e) } },
        change: (linked) => { upd(); if (linked) window.setTimeout(() => { if (!dead) sendSkin() }, 400) },
      }) : null
      if (net && online) {
        ch = { send: (m) => {
          // Funk an einen Bot (nur der Admin-Client simuliert ihn): lokal zustellen
          const to = m.payload?.to; if (typeof to === 'string' && to.startsWith('bot-')) if (m.event === 'jk') botPulledRef.current(to, online.userId); else botHitLocal(m.event, to, Number(m.payload?.d) || 0)
          net.send(m.event, m.payload); return Promise.resolve()
        } }
        // Betriebsart aus der Verwaltung: beim Start und danach jede Minute, damit der Wechsel ohne Neustart ankommt
        const KEY = 'vt-race-net', askMode = () => { if (document.hidden) return; void raceNetGet().then((m) => { if (dead) return; const v: NetMode = m ?? 'supabase'; try { localStorage.setItem(KEY, v) } catch { /* egal */ } net.setMode(v) }).catch(() => undefined) }
        try { if (localStorage.getItem(KEY) === 'peer') net.setMode('peer') } catch { /* egal */ }
        askMode()
        const it = window.setInterval(() => { net.tick(); net.load(); upd(); const i = net.info(); setNetInfo((o) => (o && o.mode === i.mode && o.all === i.all && o.direct === i.direct ? o : i)) }, 1000), im = window.setInterval(askMode, 60000)
        const bye = () => net.bye(); window.addEventListener('pagehide', bye)
        cleanups.push(() => { window.clearInterval(it); window.clearInterval(im); window.removeEventListener('pagehide', bye); net.close() })
      }
      /** Neu verbinden mit wachsender Pause; mehrere Auslöser (Fehler, Wächter, WLAN zurück) teilen sich eine Wartezeit und stören sich nicht */
      const retryNet = (soon = false) => {
        upd(); if (!downAt) downAt = performance.now()
        if (soon) tries = 0
        if (dead || (retryAt && !soon)) return
        window.clearTimeout(retryAt); retryAt = window.setTimeout(() => { retryAt = 0; if (!dead && sb?.state !== 'joined') connectNet() }, soon ? 150 : retryWait(tries++))
      }
      const connectNet = () => {
        if (dead || !online) return
        if (sb && client) { const old = sb; sb = null; void client.removeChannel(old); upd() }
        client = gameClientFor(slotForKey(online.gameId))
        if (!beats.has(client)) { beats.add(client); const own = client; (own.realtime as typeof own.realtime | undefined)?.onHeartbeat((s, ms) => { if (own !== client) return; if (s === 'ok') netPing = Math.round(ms ?? netPing); else if (s === 'timeout') noteDown('', 'heartbeat timeout') }) }
        const mine = (sb = client.channel(`rc-${online.gameId}`, { config: { broadcast: { self: false } } }))
        /** Nachricht anmelden: kommt über Supabase oder direkt, beides landet hier */
        const on = (event: string, f: (m: { payload: Record<string, unknown> }) => void) => { heard.set(event, f); mine.on('broadcast', { event }, ({ payload }) => net?.fromSb(event, payload)) }
        mine.on('broadcast', { event: 'bb' }, ({ payload }) => net?.fromSb('bb', payload)); mine.on('broadcast', { event: 'hi' }, ({ payload }) => net?.fromSb('hi', payload))
        onRLocal = (payload: { [key: string]: any }) => { // eslint-disable-line @typescript-eslint/no-explicit-any
          if (remoteZu.size) { const bis = remoteZu.get(payload.u as string); if (bis) { if (performance.now() < bis) return; remoteZu.delete(payload.u as string) } }
          let r = remotes.get(payload.u as string)
          if (!r && online.open && typeof payload.u === 'string' && payload.u !== online.userId) {
            r = { id: payload.u, name: String(payload.n || 'Fahrer').slice(0, 24), kind: 'kleinwagen', color: '#94a3b8', x: Number(payload.x) || 0, z: Number(payload.z) || 0, h: 0, v: 0, tx: 0, tz: 0, th: 0, total: 0, ft: null, seen: performance.now(), dmg: 0, slip: 0, fl: 0 }
            remotes.set(payload.u, r)
          }
          if (!r) return
          if (typeof payload.n === 'string' && payload.n && r.name === 'Fahrer') r.name = payload.n.slice(0, 24)
          kommt(r)
          r.ro = payload.ro === 'c' ? 'c' : payload.ro === 'b' ? 'b' : undefined
          r.wk = payload.wk === 1
          r.rd = typeof payload.rd === 'string' ? payload.rd : ''; r.gs = payload.gs === 1; r.bl = payload.bl === 1; r.ps = Number.isInteger(payload.ps) && payload.ps > 0 && payload.ps < 12 ? payload.ps : undefined; r.ug = validGlow(payload.ug) ? payload.ug : ''
          { const pc = Number(payload.pc) || 0; if (r.pc !== undefined && pc > r.pc) { r.pcAt = performance.now(); if (r.mesh) r.mesh.userData.punchKind = pc % 4 } r.pc = pc }
          { const ex = Number(payload.ex) || 0; if (r.ex !== undefined && ex > r.ex) { const x = Number(payload.x) || 0, y = (Number(payload.y) || 0) + 0.8, z = Number(payload.z) || 0; blastAt(x, y, z); if (isCity) druck(x, y, z, false) } r.ex = ex }
          const wcNew = typeof payload.wc === 'string' && /^#[0-9a-f]{6}$/i.test(payload.wc) ? payload.wc : ''
          if (wcNew !== (r.wc ?? '')) { r.wc = wcNew; if (r.mesh && r.wk) { scene.remove(r.mesh); r.mesh = undefined } }
          { const of = r.wk && readFit(payload.of) ? String(payload.of) : ''; if (r.wk) r.fit = of; if (of !== (r.of ?? '')) { r.of = of; if (r.mesh && r.wk) { scene.remove(r.mesh); r.mesh = undefined } } }
          if (r.mesh && !!r.mesh.userData.wk !== r.wk) { scene.remove(r.mesh); r.mesh = undefined }
          if (typeof payload.ce === 'string' && chase && !chase.over && chase.id === payload.ce) finishChase(payload.cw === 'police' ? 'police' : 'bandit', false)
          if (payload.ad === 1 && pendingHk.has(r.id)) { const t0 = pendingHk.get(r.id) ?? 0; pendingHk.delete(r.id); if (performance.now() - t0 < 6000) forceKillRef.current('Das Schwarze Loch des Admins hat dich verschluckt!') }
          r.hd = payload.hd === 1; r.ad = payload.ad === 1; r.lv = Number(payload.lv) || 0; r.yy = Number(payload.y) || 0; r.pt = Number(payload.pt) || 0; r.rl = Number(payload.rl) || 0; r.sf = Array.isArray(payload.sf) && payload.sf[0] === 1 && Number.isFinite(payload.sf[1]) ? Number(payload.sf[1]) : undefined
          { // Geschwindigkeit aus den letzten zwei Meldungen: damit wird bis zur nächsten weitergerechnet
            const nx = Number(payload.x) || 0, nz = Number(payload.z) || 0, el = (performance.now() - r.seen) / 1000, sp = Math.hypot(nx - r.tx, nz - r.tz) / Math.max(0.02, el), v = Number(payload.v) || 0, h = Number(payload.h) || 0
            if (Math.abs(v) < 0.2) { r.vx = 0; r.vz = 0 } else if (el > 0.03 && el < 1.3 && sp < Math.abs(v) * 1.8 + 3) { r.vx = (nx - r.tx) / el; r.vz = (nz - r.tz) / el } else { r.vx = Math.sin(h) * v; r.vz = Math.cos(h) * v }
          }
          r.tk = readPose(payload.tk); r.tx = Number(payload.x) || 0; r.tz = Number(payload.z) || 0; r.th = Number(payload.h) || 0; r.v = Number(payload.v) || 0
          { const nd = Number(payload.d) || 0; if (r.mesh && !r.wk && nd > r.dmg + 3 && nd < 100) crumple(r.mesh, { x: r.x, y: r.yy, z: r.z, h: r.h, v: r.v, dmg: 0 }, nd - r.dmg, null, r.kind); if (r.mesh) r.mesh.userData.wl = (Number(payload.wl) || 0) & 15 }
          r.dmg = Number(payload.d) || 0; r.slip = Number(payload.sl) || 0; r.fl = Number(payload.fl) || 0
          { const wasDn = r.dn; r.dn = !!payload.dn; if (r.dn && !wasDn && lastHit.id === r.id && performance.now() - lastHit.t < 8000 && !r.id.startsWith('pb-')) { lastHit.id = ''; killedPlayer(r.name ?? 'Spieler') } } r.dc = String(payload.dc ?? ''); { const od = String(payload.od ?? ''); if (od !== (r.od ?? '') && r.mesh && r.wk) { scene.remove(r.mesh); r.mesh = undefined } r.od = od } r.bt = !!payload.bt; if (r.bt && r.mesh && r.wk && !r.mesh.userData.bt) addBaton(THREE, r.mesh)
          r.lw = Array.isArray(payload.lw) && payload.lw.length === 3 && payload.lw.every((v: unknown) => typeof v === 'number' && Number.isFinite(v)) ? (payload.lw as [number, number, number]) : undefined
          r.tw = Array.isArray(payload.tw) && payload.tw.length === 2 && payload.tw.every((v: unknown) => typeof v === 'number' && Number.isFinite(v)) ? (payload.tw as [number, number]) : undefined
          r.ws = Array.isArray(payload.ws) && payload.ws.every((v: unknown) => typeof v === 'number' && Number.isFinite(v)) ? (payload.ws as number[]) : undefined; r.ns = payload.ns === 1; r.gr = Number(payload.gr) || 0; if (r.mesh && r.wk && (r.mesh.userData.gr ?? 0) !== r.gr) { addGear(THREE, r.mesh, r.gr); if (!(r.gr & (64 | SPACE_BIT | FALCON_BIT))) r.uhr = undefined; else r.uhr = anzugUhr(r.uhr ?? {}, r.mesh) }
          r.total = Number(payload.t) || 0; r.ft = typeof payload.f === 'number' ? payload.f : null; r.seen = performance.now()
          if (typeof payload.k === 'string' && (payload.k !== r.kind || String(payload.c || '#94a3b8') !== r.color || (r.mesh && r.mesh.userData.ro !== r.ro))) {
            r.kind = payload.k; r.color = String(payload.c || '#94a3b8')
            if (r.mesh) { scene.remove(r.mesh); r.mesh = undefined }
          }
          if (!r.mesh) { if (r.wk && r.kind === 'swatman') { r.mesh = makeSwatMan(THREE); r.mesh.userData.wk = true } else if (r.wk) { r.mesh = rs.makeWalker(r.ro === 'c' ? '#1d4ed8' : r.ro === 'b' ? '#111827' : (r.wc || r.color), undefined, r.name, r.of || r.od === 'm' || r.od === 'p' ? undefined : skins.get(r.id), r.ro === 'c' || r.od === 'p' ? 'polizei' : r.od === 'm' ? 'medic' : 'zivil'); { const f = readFit(r.of); if (f && r.ro !== 'c') dressFit(THREE, r.mesh, f, ((Number(payload.gr) || 0) & (2 | 128 | 256)) !== 0) } r.mesh.userData.wk = true; if (r.bt || r.ro === 'c') addBaton(THREE, r.mesh) } else { r.mesh = rs.makeCar(r.kind, r.color, r.name, false); if (r.ro === 'c') rs.addSiren(r.mesh); if (r.kind === 'ski' && !r.id.startsWith('pk-')) putOnSkis(THREE, r.mesh, rs.makeWalker(r.wc || '#2f6db3', '#1f2937', undefined, skins.get(r.id))) } r.mesh.userData.ro = r.ro; r.x = r.tx; r.z = r.tz; r.h = r.th; scene.add(r.mesh) }
        }
        on('r', ({ payload }) => { onRLocal?.(payload); const q = (payload as { q?: unknown }).q; if (Array.isArray(q)) for (const e of q.slice(0, 60)) if (e && typeof (e as { u?: unknown }).u === 'string') onRLocal?.(e as { [key: string]: unknown }) })
        on('ch', ({ payload }) => onCh(payload as Record<string, unknown>))
        on('zz', ({ payload }) => {
          const p = payload as { u?: unknown; on?: unknown; off?: unknown }
          if (typeof p.u !== 'string' || p.u === online.userId) return
          const r = remotes.get(p.u); if (r) r.zz = p.on === true ? performance.now() : 0
          if (typeof p.off === 'number' && p.off > dayOff && p.off < 1e7) dayOff = p.off
        })
        on('sk', ({ payload }) => {
          const p = payload as { u?: unknown; d?: unknown }
          if (typeof p.u !== 'string' || p.u === online.userId || typeof p.d !== 'string' || !p.d.startsWith('data:image/png;base64,') || p.d.length > 45000) return
          if (skins.get(p.u) === p.d) return
          skins.set(p.u, p.d)
          const r = remotes.get(p.u)
          if (r?.mesh && r.wk && !r.of) { scene.remove(r.mesh); r.mesh = undefined }
        })
        on('pn', ({ payload }) => {
          const p = payload as { to?: unknown; dx?: unknown; dz?: unknown; d?: unknown }
          if (!foot || p.to !== online.userId || ride || gangS?.mate(String((payload as { u?: unknown }).u ?? ''))) return
          const dx = Math.max(-1, Math.min(1, Number(p.dx) || 0)), dz = Math.max(-1, Math.min(1, Number(p.dz) || 0))
          const dm = Math.max(1, Math.min(30, Number(p.d) || 8))
          foot = { ...foot, vx: foot.vx + dx * 8, vz: foot.vz + dz * 8, hp: Math.max(0, foot.hp - dm * hpCfg.armor), stun: ruck(foot.stun, 0.45) }
          lastRegenHit = performance.now(); noteHurt('sonst'); say('Du wurdest geschlagen!')
        })
        // Schüsse (SWAT-Männer, SWAT-Geschütz) auf mich: zu Fuß Lebenspunkte, im Auto Schaden am Auto (SWAT-Wagen halten mehr aus)
        // Rettung: Sanitäter melden sich (mc), laden mich ein (mp), liefern mich ab (mh); der Admin gibt gratis frei (rv)
        on('mc', ({ payload }) => { const p = payload as { to?: unknown; by?: unknown }; if (p.to === online.userId && rescue && !rescue.claimed && typeof p.by === 'string') rescueClaim(p.by) })
        on('mp', ({ payload }) => { const p = payload as { to?: unknown; by?: unknown }; if (p.to === online.userId && rescue && rescue.claimed === p.by) { rescue.phase = 'carried'; say('Die Sanitäter haben dich aufgeladen – ab ins Krankenhaus!') } })
        on('mh', ({ payload }) => { const p = payload as { to?: unknown }; if (p.to === online.userId && rescue) finishRescue() })
        on('jk', ({ payload }) => { const p = payload as { to?: unknown; by?: unknown }; if (typeof p.to !== 'string' || typeof p.by !== 'string') return; if (p.to.startsWith('bot-')) botPulledRef.current(p.to, p.by); else if (p.to === online.userId) pulledRef.current(p.by) })
        on('jo', ({ payload }) => { const p = payload as { to?: unknown; by?: unknown }; if (p.to === online.userId && typeof p.by === 'string') pullAckRef.current(p.by) })
        on('yd', ({ payload }) => applyYard(payload)); on('sf', ({ payload }) => meer?.fracht.net(payload)); on('ga', ({ payload }) => gangS?.empfang(payload)); on('sv', ({ payload }) => silv?.empfang(payload, (u) => !!remotes.get(u)?.ad))
        on('hl', ({ payload }) => { const p = payload as Record<string, unknown>, n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 5000 ? v : 0); if (p.a === 'neu' || p.a === 'heil') bauS?.fern({ a: p.a, x: n(p.x), y: n(p.y), z: n(p.z), s: Math.max(0, Math.min(2, n(p.s))) }) })
        on('ke', ({ payload }) => { const p = payload as { a?: unknown; t?: unknown; n?: unknown; u?: unknown }; if (typeof p.u === 'string' && p.u !== online.userId) kern?.empfang(p, p.u, !!remotes.get(p.u)?.ad) })
        on('va', ({ payload }) => { const p = payload as { a?: unknown; to?: unknown; u?: unknown }, f = typeof p.u === 'string' ? remotes.get(p.u) : undefined; villa?.empfang(p, online.userId, !!f?.ad) })
        on('fo', ({ payload }) => { if (Number((payload as { s?: unknown }).s) === einsatz?.jetzt()?.slot) einsatz?.hilf() }); on('ei', ({ payload }) => einsatz?.net(payload))
        on('qa', ({ payload }) => { const p = payload as { to?: unknown; x?: unknown; y?: unknown; z?: unknown }; if (p.to !== online.userId) return; quadPass = { t: performance.now(), x: Number(p.x) || 0, y: Number(p.y) || 0, z: Number(p.z) || 0 } })
        on('hs', ({ payload }) => { const p = payload as { x?: unknown; z?: unknown; sid?: unknown; from?: unknown }; const f = typeof p.from === 'string' ? remotes.get(p.from) : undefined; if (!f?.ad || typeof p.x !== 'number' || typeof p.z !== 'number' || typeof p.sid !== 'string') return; strikeRemoteRef.current(p.x, p.z, p.sid) })
        on('hk', ({ payload }) => { const p = payload as { to?: unknown; from?: unknown }; const f = typeof p.from === 'string' ? remotes.get(p.from) : undefined; if (p.to !== online.userId) return; if (f?.ad) forceKillRef.current('Das Schwarze Loch des Admins hat dich verschluckt!'); else if (typeof p.from === 'string') pendingHk.set(p.from, performance.now()) })
        on('rv', ({ payload }) => { const p = payload as { to?: unknown }; if (p.to === online.userId && rescue) reviveHere('Der Admin hat dich wiederbelebt!') })
        on('tx', ({ payload }) => { if (chatOkRef.current) gameChat.receive('tx', payload) }); on('ca', ({ payload }) => { if (chatOkRef.current) gameChat.receive('ca', payload) }); on('gu', ({ payload }) => { if (payload.to === online.userId) void gezeigt.ruf(() => renderer.domElement) }); on('vo', ({ payload }) => { if (chatOkRef.current) funk.receive(payload) })
        on('cp', ({ payload }) => onCopFar(payload))
        on('sd', ({ payload }) => {
          const p = payload as { to?: unknown; d?: unknown; k?: unknown }
          if (typeof p.to === 'string' && p.to.startsWith('bot-')) { botHitLocal('sd', p.to, Number(p.d) || 5); return }
          if (p.to !== online.userId || gangS?.mate(String((p as { u?: unknown }).u ?? ''))) return // die eigene Gang verletzt sich nicht
          { const u = (p as { u?: unknown }).u, r = typeof u === 'string' ? remotes.get(u) : undefined, me = foot ?? car; if (r) { if (now0() - trace.t > 450) noteTrace(r.x, (r.yy ?? 0) + 1.4, r.z, me.x, (me.y ?? 0) + 1.2, me.z, r.id); hurtName = [r.id, r.name ?? ''] } }
          hurtByShot(Math.max(1, Math.min(150, Number(p.d) || 5)), p.k === 'f', (p as { a?: unknown }).a === 1); hurtName = ['', '']
          { const r = typeof (p as { u?: unknown }).u === 'string' ? remotes.get((p as { u: string }).u) : undefined; if (r) hurtFrom = { x: r.x, z: r.z, t: performance.now() } }
        })
        on('en', ({ payload }) => { const e = readEntry(payload); if (e && e.u !== online.userId && (e.m === 'x' || Math.hypot(e.x - (foot ?? car).x, e.z - (foot ?? car).z) < 260)) entries?.add(e) })
        on('sh', ({ payload }) => onShots?.(payload))
        on('cs', ({ payload }) => onCasino?.(payload))
        on('mu', ({ payload }) => onMuseum?.(payload))
        on('xp', ({ payload }) => onKnall?.(payload))
        on('kv', ({ payload }) => onConvoy?.(payload)); on('bk', ({ payload }) => onBau?.(payload)); on('fs', ({ payload }) => onSteuer?.(payload)); on('zg', ({ payload }) => onZug?.(payload)); on('bw', ({ payload }) => onBw?.(payload))
        on('rh', ({ payload }) => { const p = payload as { to?: unknown; by?: unknown }; if (p.to === online.userId && typeof p.by === 'string') { markHit(p.by); hitMark() } })
        on('rk', ({ payload }) => { const to = (payload as { to?: unknown }).to; if (typeof to === 'string' && to.startsWith('bot-')) botHitLocal('rk', to, 0); else if (to === online.userId) rocketHitMe() })
        on('bn', ({ payload }) => { const p = payload as { to?: unknown; t?: unknown }; if (typeof p.t === 'string' && (!p.to || p.to === online.userId)) say(p.t.slice(0, 120)) })
        on('bh', ({ payload }) => { if (!adminRef.current) setBotHouses(parseBotHouses((payload as { l?: unknown }).l)) })
        on('spc', ({ payload }) => spaceNet(payload as Record<string, unknown>))
        on('cl', ({ payload }) => onClaim(String((payload as { id?: unknown }).id ?? '')))
        mine.subscribe((st, err) => {
          if (sb !== mine) return
          if (st === 'SUBSCRIBED') { if (downAt && performance.now() - downAt > 1500) netLog.add(`Wieder verbunden nach ${Math.round((performance.now() - downAt) / 1000)} s`, false); upd(); upAt = performance.now(); downAt = 0; netCause = null; net?.wake(); return }
          // Verbindung weg: nicht weiter „blind“ senden (sonst sieht nur einer den anderen), sondern neu verbinden
          if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') { if (upAt) { if (performance.now() - upAt < 90000) { net?.limit(); netSlow = performance.now() + 120000 } else tries = 0; upAt = 0 } noteDown(st, err?.message ?? ''); retryNet() } // hält sie nur kurz, sendet dieses Gerät weniger und klopft seltener an
        })
      }
      // Wächter: ist der Kanal nicht mehr „joined“, neu verbinden (z. B. nach WLAN-Wechsel oder iPad-Standby)
      if (online) {
        const lost = () => !dead && !!sb && sb.state !== 'joined' && sb.state !== 'joining'
        const wd = window.setInterval(() => { if (lost()) retryNet(); const bad = !!downAt && performance.now() - downAt > 4000; if (bad && performance.now() - probedAt > 45000 && !document.hidden) netCheck(); { const blocked = gameDbBlocked(online.gameId); if (blocked && downAt) netCause = explain('', '402') } setNetBad(bad && !net?.live && !net?.info().room ? (netCause?.short ?? 'Verbindung unterbrochen') : null); if (netOpen.current && netApi.current) setNetView(netApi.current.view()) }, 2000), back = () => { if (document.hidden) return; net?.wake(); if (lost()) retryNet(true) }
        const off = () => { netLog.add('Dein Gerät hat kein Internet mehr', true); netCause = explain('', '', false) }
        netApi.current = { view: () => { const i = net?.info(); return { sb: sb?.state === 'joined', mode: i?.mode ?? 'supabase', all: i?.all ?? 0, direct: i?.direct ?? 0, broker: !!i?.server, room: !!i?.room, sperre: !!i?.sperre, onLine: navigator.onLine, down: downAt ? performance.now() - downAt : 0, cause: netCause, ping: netPing, load: net?.load() ?? 0, events: netLog.events, probe: netProbe } }, check: netCheck, wahl: (w) => { setNetzWahl(w); net?.apply(); netLog.add(`Übertragung: ${w === 'auto' ? 'automatisch' : w === 'peer' ? 'direkt' : 'Datenbank'}`, false) }, retry: () => { tries = 0; if (!downAt) downAt = performance.now(); connectNet() } }
        document.addEventListener('visibilitychange', back); window.addEventListener('online', back); window.addEventListener('offline', off); cleanups.push(() => { window.removeEventListener('offline', off); netApi.current = null })
        cleanups.push(() => { window.clearInterval(wd); window.clearTimeout(retryAt); document.removeEventListener('visibilitychange', back); window.removeEventListener('online', back) })
      }
      // Erst verbinden, wenn die Datenbank-Liste vom Server da ist (sonst landen Geräte mit verschiedener Liste auf verschiedenen Servern); ändert sie sich später, neu verbinden
      const bootNet = (tries: number) => void whenGameDbsReady().then(() => {
        if (dead) return
        if (!gameDbsLoaded() && tries < 4) { window.setTimeout(() => bootNet(tries + 1), 2500); return }
        connectNet()
      })
      if (online) { bootNet(0); const ic = window.setInterval(() => { if (!document.hidden) void checkGameDbs() }, 90000); cleanups.push(() => window.clearInterval(ic)); cleanups.push(onGameDbsChange(() => { if (gameClientFor(slotForKey(online.gameId)) !== client) connectNet() })) }

      // Ablauf
      const isFree = isOpen(def)
      let startAt = performance.now() + (city3d ? 1e7 : isFree ? 0 : COUNT_MS) // Stadt: geht erst los, wenn der Ladebildschirm weg ist
      let finishedMs: number | null = null
      let lastLap = 0, lapStart = 0, bestLap = Number(localStorage.getItem(lapKey(trackKey(def)))) || 0
      let raceBest = 0, usedAssist = false
      let camH = car.h, /** wie weit die Kamera hinten hängt (1 = ganz) */ camPull = 1, cockOn = false
      const cock = makeCockpit(THREE, scene), cockBase = new THREE.Quaternion(), jetC = makeJetCockpit(THREE, scene); let jetWarn = 0, jetKon: import('./jetCockpit').Kontakt[] = [], jetKonT = 0; cleanups.push(() => { scene.remove(cock.root, jetC.root) })
      /** Fahrzeug, in dem ich sitze (auch als Mitfahrer), und wer darin auf welchem Platz sitzt */
      const vehKind = (): string => (ride ? remotes.get(ride)?.kind ?? 'kleinwagen' : eff.kind)
      /** Mein gewählter Platz im Fahrzeug (0 = Steuer). Im eigenen Auto heißt mehr als 0: Ich sitze drin, aber keiner fährt. */
      let platz = 0, wunsch = 0
      const nurSitz = () => !foot && !ride && platz > 0
      const wuensche = (): Map<string, number> => { const m = new Map<string, number>(); for (const r of remotes.values()) if (r.ps) m.set(r.id, r.ps); if (platz) m.set(online?.userId ?? '', platz); else m.delete(online?.userId ?? ''); return m }
      const crewSeats = () => { const id = online?.userId ?? '', d = ride ?? id; return seating(d, [...(ride ? [id] : []), ...[...remotes.values()].filter((r) => r.rd === d && fresh(r)).map((r) => r.id)], wuensche()) }
      const myPlace = (): Place => { const l = placesOf(vehKind()), i = ride ? crewSeats().find((q) => q.id === online?.userId)?.seat ?? 1 : platz; return l[Math.min(i, l.length - 1)] }
      /** Mitfahrer im SWAT-Wagen: Hecktüren auf, hinknien und hinausschießen. Höchstens zwei nebeneinander. */
      let rearGun = false, rearDoor = 0
      const rearIds = (): Set<string> => { const d = ride ?? online?.userId ?? ''; return new Set([...remotes.values()].filter((r) => r.rd === d && r.lw && fresh(r) && vehKind() === 'swat').map((r) => r.id)) }
      const rearSlot = (): number => { const id = online?.userId ?? ''; return Math.min(1, [...rearIds()].filter((q) => q < id).length) }
      /** Mitfahrer (und als Mitfahrer der Fahrer) sitzen in der Ich-Ansicht sichtbar mit im Auto */
      const mates = makeMates(cock.root, (id) => {
        const r = remotes.get(id), col = r?.ro === 'c' ? '#1d4ed8' : r?.ro === 'b' ? '#111827' : r?.wc || r?.color || '#64748b'
        return { key: `${col}|${r?.ro ?? ''}|${r?.fit ?? ''}`, make: () => { const m = rs.makeWalker(col, undefined, undefined, r?.fit ? undefined : skins.get(id), r?.ro === 'c' ? 'polizei' : 'zivil'), f = readFit(r?.fit); if (f && r?.ro !== 'c') dressFit(THREE, m, f, false); return m } }
      })
      let camY = 0
      let lastSend = 0, lastSb = 0, lastHud = 0, netDue = false, sbDue = false, sentKey = '', sentAt = { x: 0, z: 0, h: 0, y: 0 }
      let lastRepair = -REPAIR_CD_MS
      let peersKey = ''
      const isCity = def.mode === 'city'
      let hiddenNow = false
      let lastCamEff: 0 | 1 | 2 = camRef.current
      toggleHide.current = () => { if (!isCity) return; hiddenRef.current = !hiddenRef.current; setHiddenUi(hiddenRef.current) }

      // Polizeijagd (nur offene Stadt-Lobby): Rollen, Bots (rechnet der Ersteller), Fang-Regel
      interface PBot { /** Scharfschütze an Bord */ sn?: Sniper; /** Panzerturm */ tur?: Aim; id: string; name: string; kind: string; color: string; car: Car; st: CarStats; mem: BotMem; mesh: import('three').Group; w?: Walker; wm?: import('three').Group; carGone?: boolean; swat?: boolean; men?: SwatMan[]; pcd?: number; fcd?: number; pa?: number; scd?: number; /** Abfahrt an der Wache (performance.now) */ go?: number }
      interface SwatMan { id: string; w: Walker; m: import('three').Group; cd: number; ang?: number; grp?: number; aimT?: number }
      let pbots: PBot[] = []
      // Figuren zu Fuß (Sanitäter, Polizisten, SWAT) laufen um die Häuser herum statt hindurch
      const safeNav = makeSafeNav((x, z) => !!buildingAt(x, z) || (cityPush(x, z)?.depth ?? 0) > 0.3, (sx, sz, tx, tz) => streetRoute(sx, sz, tx, tz, CITY.pitch, CITY.K))
      const bauWege = new Map<string, { t: number; v: number; n: { x: number; z: number } | null }>()
      /** Weg über gebaute Teile, kurz gemerkt (die Suche läuft sonst für jeden Polizisten in jedem Bild) */
      const bauWeg = (key: string, von: { x: number; z: number; y: number }, zu: { x: number; z: number; y: number }) => { const t = performance.now(), a = bauWege.get(key); if (a && a.v === bkVersion() && t - a.t < 160) return a.n; const n = bkPfad(von, zu, (x, z, y) => bkOhne(() => groundAt(x, z, y, 0))); bauWege.set(key, { t, v: bkVersion(), n }); return n }
      /** Verfolgter steht auf Gebautem: Kommt man nicht hinauf oder versperrt eine Wand den Weg, schießt die Polizei die Teile weg */
      const bauFeuer = (key: string, w: { x: number; y: number; z: number }, tg: { id: string; x: number; z: number; y?: number }, cd: number): number => {
        if (cd > 0) return cd; const zu = { x: tg.x, z: tg.z, y: tg.y ?? 0 }; if (Math.hypot(zu.x - w.x, zu.z - w.z) > 32 || !bkUnter(zu.x, zu.z, zu.y) || bauWeg(key, w, zu)) return cd
        const p = bkHindernis(w, zu); if (!p) return cd; const m = bkMitte(p), a = () => (Math.random() - 0.5) * 1.8
        tracer(w.x, w.y + 1.35, w.z, m.x + a(), m.y + (p.t === 2 ? a() * 0.5 : 0), m.z + a()); bauK.schaden([{ id: p.id, n: 13 }])
        if (tg.id === online?.userId && performance.now() - bauWarn > 20000) { bauWarn = performance.now(); say('Die Polizei kommt nicht hoch und schießt dir den Boden weg!') }
        return 0.55 + Math.random() * 0.35
      }
      let bauWarn = -1e9
      const navFoot = (key: string, from: { x: number; z: number; y: number }, to: { x: number; z: number; y?: number }): { x: number; z: number } => {
        // Läden und Bank: um Möbel herum und durch die Tür
        if (from.y < 2 && (to.y ?? 0) < 2) { const hb = buildingAt(to.x, to.z) ?? buildingAt(from.x, from.z); if (hb && (hb.shop || hb.kind === 'bank')) { const d = layoutOf(hb).door, h = hallStep(hb, from, buildingAt(to.x, to.z) === hb ? to : { x: d.x + d.nx * 2.6, z: d.z + d.nz * 2.6 }); if (h) return h } }
        // Gebautes: über Schrägen und Platten hinauf, sonst erst einmal bis darunter
        if (bkUnter(to.x, to.z, to.y ?? 0) || bkUnter(from.x, from.z, from.y)) { const n = bauWeg(key, from, { ...to, y: to.y ?? 0 }); if (n) { if (bkUnter(from.x, from.z, from.y) || Math.hypot(n.x - from.x, n.z - from.z) < 9) return n; to = { ...n, y: from.y } } }
        const n = walkNav(from, to)
        return buildingAt(from.x, from.z) ? n : safeNav(key, from, n)
      }
      let endInfo: { id: string; win: 'police' | 'bandit'; until: number } | null = null
      let chase: { id: string; bandits: string[]; got: Set<string>; cops: string[]; bots: number; t0: number; from: string; over: boolean; heist?: boolean; extra?: string; sw: number } | null = null
      let iCaught = false, lastChaseEnd = -1e9
      let lobbyCur: { id: string; bandits: string[]; invitees: string[]; invited: Record<string, 'wait' | 'yes' | 'no'>; bots: number } | null = null
      let incoming: { id: string; from: string; fn: string; role: 'bandit' | 'cop'; bots: number } | null = null
      const chaseOn = !!online?.open && isCity
      const syncLobby = () => { const l = lobbyCur; setChaseUi((o) => ({ ...o, lobby: l ? { id: l.id, bandits: l.bandits.map((b) => (b === online?.userId ? 'me' : b)), invited: { ...l.invited }, bots: l.bots } : undefined })) }
      let carSwapped = false
      const applyRole = (role: Role | null, swat = false) => {
        myRole = role
        // Banditen behalten ihr eigenes Fahrzeug (auch ein geklauter Panzer oder Hubschrauber); nur Polizei bekommt ein Dienstfahrzeug
        if (role === 'bandit' && !swat) { setChaseKind(eff.kind); return }
        if (role === null && !carSwapped) { setChaseKind(null); return }
        carSwapped = role !== null
        if (role) { const cc = swat || (role === 'cop' && me.kind === 'swat') ? { kind: 'swat', color: '#0b1220', top: 300 } : chaseCar(role, me.kind === 'supercar', false, isBike(me.kind)); eff.kind = cc.kind; eff.color = cc.color; eff.up = undefined; topNow = cc.top }
        else { eff.kind = me.kind; eff.color = own.color; eff.up = own.up; topNow = userTop }
        eff.id = role ? '' : me.id ?? ''; eff.ug = eff.id ? getGlow(eff.id) : ''
        myStats = mkStats()
        scene.remove(myMesh)
        myMesh = rs.makeCar(eff.kind, eff.color, me.name, true)
        if (role === 'cop') { rs.addSiren(myMesh); blauAn = true }
        scene.add(myMesh)
        bike = isBike(eff.kind)
        car = { ...car, fly: 0, cool: 0 }
        setChaseKind(role ? eff.kind : null)
      }
      /** Polizei-Bot (oder SWAT-Panzerwagen) an der Polizeiwache: nebeneinander vor der Tür, Blick weg vom Haus */
      const mkPbot = (i: number, swat: boolean): PBot => {
        const st0 = pois().find((p) => p.kind === 'police')
        const cc = swat ? { kind: 'swat', color: '#0b1220', top: 280 } : chaseCar('cop', false, true)
        void st0
        // Start in der Garage der Polizeiwache (weitere Wagen davor im Hof)
        const slot = POLICE.slots[i % POLICE.slots.length]
        const x = slot.x - Math.floor(i / POLICE.slots.length) * 9, z = slot.z
        const name = swat ? `SWAT ${i + 1}` : `Polizei-Bot ${i + 1}`
        const mesh = rs.makeCar(cc.kind, cc.color, name, false)
        rs.addSiren(mesh); scene.add(mesh)
        return { id: `pb-${(online?.userId ?? 'x').slice(0, 6)}-${swat ? 's' : ''}${i}`, name, kind: cc.kind, color: cc.color, car: { ...startCar(track, 0), x, z, h: slot.h, v: 0 }, st: statsFor(cc.kind, cc.top), mem: { stuck: 0 }, mesh, swat }
      }
      /** Alle Polizeiautos fahren von der Wache los: Sie stehen im Hof in zwei Reihen mit Blick zur Straße und starten kurz nacheinander */
      let copStart = 0, /** Bankraub: Beute genommen oder Bank verlassen – erst dann stürmt die Polizei */ breach = false, /** erster Wagen in der Nähe angekommen */ copsHere = false
      const fromStation = (list: PBot[]) => {
        const L = POLICE.lot, now = performance.now()
        // Casino-Alarm: Streifen aus den Nachbarstraßen sind nach wenigen Sekunden da, statt quer durch die Stadt zu fahren
        if (chase?.extra === 'casino') { for (const pb of list) { const q = CASINO_COPS[copStart++ % CASINO_COPS.length]; pb.car = { ...pb.car, x: q.x, z: q.z, h: q.h, v: 0, y: 0, lvl: 0 }; pb.go = now + 300 } return list }
        for (const pb of list) { const n = copStart++; pb.car = { ...pb.car, x: L.x0 + 5 + (n % 6) * 6.4, z: L.z0 + 9 + (Math.floor(n / 6) % 3) * 9, h: Math.PI, v: 0, y: 0, lvl: 0 }; pb.go = now + 400 + (n % 6) * 550 }
        return list
      }
      /** SWAT-Wagen hält beim Bandit zu Fuß: bis zu 10 Männer (insgesamt höchstens 10 pro Jagd) steigen aus */
      function deploySwat(pb: PBot) {
        const out = pbots.reduce((n, o) => n + (o.men?.length ?? 0), 0)
        const n = Math.min(10 - out, 10)
        if (n <= 0) { pb.car = stepCar(pb.car, idleIn, 0.016, track, pb.st, true); return }
        const sx = Math.cos(pb.car.h), sz = -Math.sin(pb.car.h), bx = -Math.sin(pb.car.h), bz = -Math.cos(pb.car.h)
        showRear(pb.mesh, 2.6)
        pb.men = Array.from({ length: n }, (_, i) => {
          const off = i % 2 ? 0.55 : -0.55, row = 4 + Math.floor(i / 2) * 0.95 // zu zweit nebeneinander aus der Hecktür
          const w = { ...newWalker(pb.car.x + bx * row + sx * off, pb.car.z + bz * row + sz * off, pb.car.h + Math.PI, pb.car.y ?? 0), hp: 1 }
          const m = makeSwatMan(THREE); scene.add(m)
          return { id: `${pb.id}m${i}w`, w, m, cd: 0.6 + Math.random() * 1.2, ang: (i / n) * Math.PI * 2 + Math.random() * 0.4, grp: i % 2 }
        })
      }
      /** SWAT-Männer: laufen auf den Bandit zu, bleiben auf ~12 m stehen und schießen mit Pistolen; steigt der Bandit ins Auto, laufen sie zurück in ihren Wagen */
      /** Platz im Kreis um das Ziel; liegt der in einem anderen Haus oder draußen vor der Wand, geht es direkt zum Ziel */
      const ringAt = (x: number, z: number, a: number, R: number): [number, number] => { const px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R; return R > 0 && buildingAt(px, pz) === buildingAt(x, z) ? [px, pz] : [x, z] }
      function swatMen(pb: PBot, tg: { id: string; x: number; z: number; y?: number; wk?: boolean }, dt: number) {
        const men = pb.men ?? []
        for (const mn of [...men]) {
          const onFoot = !!tg.wk
          // Absprache: zwei Gruppen wechseln sich ab – die eine rückt vor, die andere hält und gibt Feuerschutz; jeder hat seinen eigenen Winkel um das Ziel (kein Haufen)
          const adv = (mn.grp ?? 0) === Math.floor(performance.now() / 3500) % 2
          const R = adv ? 7 : 12
          const [rx, rz] = bkUnter(tg.x, tg.z, tg.y ?? 0) ? [tg.x, tg.z] : ringAt(tg.x, tg.z, mn.ang ?? 0, R), gx = onFoot ? rx : pb.car.x, gz = onFoot ? rz : pb.car.z
          const d = Math.hypot((onFoot ? tg.x : pb.car.x) - mn.w.x, (onFoot ? tg.z : pb.car.z) - mn.w.z)
          const sees = onFoot && d < 40 && clearLine(mn.w.x, mn.w.z, tg.x, tg.z) && !shotBlocked(mn.w.x, mn.w.y + 1.3, mn.w.z, tg.x, (tg.y ?? 0) + 1, tg.z) && !shotBlocked(mn.w.x, mn.w.y + 1.3, mn.w.z, tg.x, (tg.y ?? 0) + 1, tg.z)
          const hold = sees && (adv ? d < 9 : d < 28)
          if (!hold) {
            const nv = navFoot(mn.id, { x: mn.w.x, z: mn.w.z, y: mn.w.y }, { x: gx, z: gz, y: onFoot ? tg.y : pb.car.y })
            let dh = Math.atan2(nv.x - mn.w.x, nv.z - mn.w.z) - mn.w.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2
            mn.w = stepWalker(mn.w, { pace: COP_PACE, fwd: Math.abs(dh) < 1.3, back: false, left: dh > 0.12, right: dh < -0.12, run: !(chase?.heist && bankP && buildingAt(mn.w.x, mn.w.z) === bankP.b) }, dt)
          } else {
            let dh = Math.atan2(tg.x - mn.w.x, tg.z - mn.w.z) - mn.w.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2
            mn.w = stepWalker({ ...mn.w, h: mn.w.h + dh * Math.min(1, dt * 8) }, { fwd: false, back: false, left: false, right: false }, dt)
          }
          mn.cd -= dt; if (onFoot && !sees) mn.cd = bauFeuer(mn.id, mn.w, tg, mn.cd)
          if (sees && d < 30 && mn.cd <= 0) {
            mn.cd = (adv ? 1.1 : 0.7) + Math.random() * 0.7; mn.aimT = performance.now()
            const hit = Math.random() < (chase?.heist ? 0.35 : 0.6)
            tracer(mn.w.x, mn.w.y + 1.3, mn.w.z, tg.x + (hit ? 0 : (Math.random() - 0.5) * 3), (tg.y ?? 0) + 1.1, tg.z + (hit ? 0 : (Math.random() - 0.5) * 3))
            if (hit) { if (tg.id === online?.userId) hurtByShot(6, true); else if (ready) void ch?.send({ type: 'broadcast', event: 'sd', payload: { to: tg.id, d: 6, k: 'f' } }).catch(() => undefined) }
          }
          if (!onFoot && Math.hypot(pb.car.x - mn.w.x, pb.car.z - mn.w.z) < 3.2) killMan(pb, mn)
        }
      }
      /** SWAT-Wagen schießt (Geschütz) auf ein Auto vor sich, wenn es ungefähr in Fahrtrichtung liegt und frei zu sehen ist */
      function swatTruckFire(pb: PBot, tg: { id: string; x: number; z: number; y?: number }, dt: number) {
        // Der Turm dreht mit begrenztem Tempo mit; geschossen wird erst, wenn die Rohre auf das Auto zeigen. Schnelle Autos trifft er seltener.
        const c = { x: pb.car.x, y: pb.car.y ?? 0, z: pb.car.z, h: pb.car.h }, at = { x: tg.x, y: (tg.y ?? 0) + 1, z: tg.z }, want = gunAim(c, at), d = Math.hypot(tg.x - c.x, tg.z - c.z)
        pb.tur = stepAim(pb.tur ?? { y: 0, p: 0 }, d < 120 ? want.y : 0, d < 120 ? want.p : 0, dt, SWAT_GUN.botRate, SWAT_GUN); pb.fcd = (pb.fcd ?? 0) - dt
        if (pb.fcd > 0 || d > 75 || d < 4 || aimOff(pb.tur, want) > 0.1) return
        const o = gunPivot(c), u = gunDir(c.h, pb.tur)
        if (Math.abs(at.y - 1 - c.y) > 8 || shotBlocked(o.x, o.y, o.z, at.x, at.y, at.z)) return
        const sp = tg.id === online?.userId ? Math.abs(car.v) : Math.abs(remotes.get(tg.id)?.v ?? 0), hit = Math.random() < (sp > 30 ? 0.45 : sp > 15 ? 0.65 : 0.9), off = hit ? 0 : (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 2)
        pb.fcd = 0.75
        tracer(o.x + u.x * SWAT_GUN.muzzle, o.y + u.y * SWAT_GUN.muzzle, o.z + u.z * SWAT_GUN.muzzle, at.x + u.z * off, at.y, at.z - u.x * off)
        if (!hit) return
        if (tg.id === online?.userId) hurtByShot(8, false)
        else if (ready) void ch?.send({ type: 'broadcast', event: 'sd', payload: { to: tg.id, d: 8, k: 'c' } }).catch(() => undefined)
      }
      /** Figur fällt um: weg von dem, der sie getroffen hat (nahe Explosion schleudert stärker) */
      const umhauen = (m: import('three').Object3D, w: { x: number; y: number; z: number; h: number }) => { const me = foot ?? car, st = performance.now() - boomAt.t < 250 && Math.hypot(boomAt.x - w.x, boomAt.z - w.z) < 14, o = st ? boomAt : me; fallen(m, { x: w.x, y: w.y, z: w.z, h: w.h }, w.x - o.x, w.z - o.z, st ? 2.8 : 1); if (st) boom.smoke(w.x, w.y + 0.3, w.z, 0.5, 0.6) }
      /** Liegt noch eine Weile da und verschwindet dann, wenn niemand hinschaut */
      const liegende: Array<{ m: import('three').Object3D; t: number }> = []
      const liegt = (m: import('three').Object3D) => { while (liegende.length >= 12) scene.remove(liegende.shift()!.m); liegende.push({ m, t: 0 }) }
      cleanups.push(() => { for (const q of liegende) scene.remove(q.m) })
      const tickLiegende = (dt: number) => {
        tickFalls(dt, (x, z, y) => (isCity ? groundAt(x, z, y + 0.3, 0) : 0), (x, z) => sfx('punch', Math.hypot(x - camera.position.x, z - camera.position.z)))
        for (let i = liegende.length - 1; i >= 0; i--) { const q = liegende[i]; q.t += dt; const p = q.m.position, fern = Math.hypot(p.x - camera.position.x, p.z - camera.position.z); if (q.t > 90 || (q.t > 25 && fern > 60)) { scene.remove(q.m); liegende.splice(i, 1) } }
      }
      /** Ein Polizist zu Fuß wurde ausgeschaltet: er bleibt liegen, und die Polizei ruft einen schnellen SWAT-Panzerwagen von der Wache (höchstens 4 je Jagd) */
      function killCop(pb: PBot, quiet = false, byMe = true) {
        if (!pb.w) return
        if (pb.wm) { umhauen(pb.wm, pb.w); liegt(pb.wm); pb.wm = undefined } pb.w = undefined
        // Der Wagen bleibt stehen, wo er ist: einsteigen, wegfahren, verkaufen
        const keep = !pb.carGone && !['heli', 'tank'].includes(pb.kind) && (pb.car.y ?? 0) < 8; pb.carGone = true; scene.remove(pb.mesh)
        if (keep) mkParked({ ...pb.car, v: 0, steer: 0, slip: 0 }, pb.kind, pb.color, pb.st, Math.round(pb.st.top * 3.6), undefined, true).hot = true
        if (quiet) { say('Mit dem Schlagstock lautlos umgehauen: kein Stern, keine Verstärkung!'); return }
        if (!byMe) return
        addStar(1)
        say('Polizist ausgeschaltet – die Polizei ruft SWAT!')
        callSwat()
      }
      function callSwat() {
        const c = chase
        if (!c || c.over || c.from !== online?.userId || c.sw >= 4 || (noStar() && c.bandits.length === 1)) return
        const n = c.sw++
        window.setTimeout(() => { if (!dead && chase === c && !c.over) pbots.push(...fromStation([mkPbot(100 + n, true)])) }, 2500)
      }
      function killMan(pb: PBot, mn: SwatMan) {
        umhauen(mn.m, mn.w); liegt(mn.m)
        pb.men = (pb.men ?? []).filter((x) => x !== mn)
      }
      /** Streifenwagen: fahren (nur bei mir, nicht synchronisiert) durch die Straßen; wer einen rammt, wird von der Polizei verfolgt */
      interface Patrol { id: number; car: Car; st: CarStats; mem: BotMem; mesh: import('three').Group; goal: { x: number; z: number }; sleep: number; /** Fahrt im Verkehrsmodell */ f: Fahrt }
      const patrols: Patrol[] = []
      /** Gemeinsames Verkehrsmodell (verkehr.ts) für Verkehr und Streifen; die Hindernisse werden einmal je Schritt gesammelt */
      const verkehr = new Verkehr(CITY.pitch); let hind: Hindernis[] = []
      const masse = (k: string) => { const d = kindDims(k); return { len: d.len, wid: d.wid } }
      const sammleHind = () => {
        const me = foot ?? car, l: Hindernis[] = [], add = (o: object, c: { x: number; z: number; h: number; v?: number }, len: number, wid: number, fest = false) => { l.push({ x: c.x, z: c.z, h: c.h, v: c.v ?? 0, len, wid, o, fest }) }
        if ((me.y ?? 0) < 4 && (me.lvl ?? 0) === 0) { if (foot) add(me, { x: foot.x, z: foot.z, h: foot.h, v: 0 }, 0.9, 0.9, true); else add(me, car, myStats.len, myStats.wid, true) }
        for (const q of npcs) add(q, q.car, q.f.len, q.f.wid, !!q.hurt || !!q.stop); for (const q of patrols) if (q.sleep <= 0) add(q, q.car, q.f.len, q.f.wid); for (const q of pbots) if (!q.carGone && (q.car.y ?? 0) < 4) add(q, q.car, 4.9, 2, true)
        const da = (x: number, z: number) => Math.abs(x - me.x) < 300 && Math.abs(z - me.z) < 300
        for (const q of parked) if (da(q.car.x, q.car.z) && (q.car.y ?? 0) < 3) { const d = masse(q.kind); add(q, q.car, d.len, d.wid, true) } for (const q of cvCars()) add(q, q, 7, 2.6); for (const q of einsatzWagen()) { const d = masse(q.kind); add(q, q, d.len, d.wid, true) } for (const q of wracks()) add(q, q, 4.6, 2, true)
        for (const q of remotes.values()) if (!q.rd && !q.id.startsWith('pk-') && fresh(q) && (q.yy ?? 0) < 4 && (q.lv ?? 0) === 0 && da(q.x, q.z)) { if (q.wk) add(q, { x: q.x, z: q.z, h: q.h, v: 0 }, 0.9, 0.9, true); else { const d = masse(q.kind); add(q, q, d.len, d.wid, true) } }
        for (const b of BRUECKEN) if (b.zu && b.kante) { const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2; if (da(x, z)) for (const s of [-1, 1]) add(s < 0 ? b : b.kante, b.axis === 'x' ? { x, z: z + s * 10.4, h: Math.PI / 2, v: 0 } : { x: x + s * 10.4, z, h: 0, v: 0 }, 24, 0.6) }
        for (const p of bkAlle()) if (p.t && p.y < 1.2) { const m = bkMitte(p); if (da(m.x, m.z)) add(p, { x: m.x, z: m.z, h: p.t === 2 ? (p.r ? 0 : Math.PI / 2) : 0, v: 0 }, 5, p.t === 2 ? 0.5 : 5, true) }
        for (const q of peds) if (q.st !== 'dead' && da(q.w.x, q.w.z)) add(q, { x: q.w.x, z: q.w.z, h: q.w.h, v: 0 }, 0.8, 0.8)
        hind = l
      }
      /** Ein Schritt Fahrt; Stöße (das Auto wurde weggeschoben) werden übernommen und weich ausgeglichen */
      const fahre = (q: { car: Car; f: Fahrt }, dt: number, o: { v0: number; halt?: boolean; ziel?: TNode; a?: number }) => {
        const f = q.f, p = ort(f), dx = q.car.x - p.x, dz = q.car.z - p.z
        if (Math.hypot(dx, dz) > 0.02) { f.ex += dx; f.ez += dz; f.v = Math.max(0, Math.min(f.v, q.car.v)) } { const dh = wrapA(q.car.h - p.h); if (Math.abs(dh) > 0.01) f.eh = wrapA(f.eh + dh) }
        verkehr.tick(f, dt, hind, npcOk, { ...o, ich: q }); const n = ort(f)
        q.car = { ...q.car, x: n.x, z: n.z, h: n.h, v: f.v, steer: Verkehr.lenkung(f), slip: 0, lvl: 0, y: 0, dmg: Math.min(q.car.dmg, 90) }
      }
      const rndNode = (): { x: number; z: number } => { for (let i = 0; i < 30; i++) { const n = rndNode0(); if (!inLakeArea(n.x, n.z, -2)) return n } return { x: 0, z: 0 } }
      const rndNode0 = (): { x: number; z: number } => { const K = CITY.K, P = CITY.pitch; return { x: (Math.floor(Math.random() * (2 * K - 1)) - (K - 1)) * P, z: (Math.floor(Math.random() * (2 * K - 1)) - (K - 1)) * P } }
      /** Zwei Drittel der Streifen drehen ihre Runden in der Nähe des Spielers, der Rest irgendwo in der Stadt */
      const nearNode = (r: number, min = 0): { x: number; z: number } => {
        const me0 = car, K = CITY.K - 1, P = CITY.pitch, q = (v: number) => Math.max(-K, Math.min(K, Math.round(v / P) + Math.floor(Math.random() * (2 * r + 1)) - r))
        for (let i = 0; i < 25; i++) { const n = { x: q(me0.x) * P, z: q(me0.z) * P }; if (!inLakeArea(n.x, n.z, -2) && Math.hypot(n.x - me0.x, n.z - me0.z) >= min) return n }
        return rndNode()
      }
      /** Streife auf die rechte Spur einer Straße setzen, außer Sicht des Spielers */
      const seatPatrol = (id: number, me0: { x: number; z: number }): { car: { x: number; z: number; h: number }; f: Fahrt } => {
        const P = CITY.pitch
        for (let k = 0; k < 60; k++) {
          const g = k < 40 && id % 3 ? nearNode(3, 110) : rndNode(), n0: TNode = { i: Math.round(g.x / P), j: Math.round(g.z / P) }, dir = Math.floor(Math.random() * 4) as TDir, n1: TNode = { i: n0.i + [0, 1, 0, -1][dir], j: n0.j + [1, 0, -1, 0][dir] }
          if (!npcOk(n0, n1)) continue; const f = neueFahrt(n0, dir, PATROL_LANE, P, 4.9, 2, 0, Math.random() * 60), a = ort(f); if (Math.hypot(a.x - me0.x, a.z - me0.z) < 100 || npcs.some((q) => Math.hypot(q.car.x - a.x, q.car.z - a.z) < 14) || patrols.some((q) => Math.hypot(q.car.x - a.x, q.car.z - a.z) < 16)) continue
          return { car: a, f }
        }
        const f = neueFahrt({ i: 0, j: -1 }, 0, PATROL_LANE, P, 4.9, 2, 0, 20 + id * 8); return { car: ort(f), f }
      }
      const beatGoal = (id: number) => (id % 3 ? nearNode(3) : rndNode())
      const tickPatrols = (dt: number) => {
        for (const pt of patrols) {
          if (pt.sleep > 0) { verkehr.weg(pt.f); pt.sleep -= dt; pt.mesh.visible = false; if (pt.sleep <= 0) { const sp = seatPatrol(pt.id, foot ?? car); pt.car = { ...startCar(track, 0), ...sp.car, v: 0 }; verkehr.weg(pt.f); pt.f = sp.f; pt.goal = beatGoal(pt.id); pt.mesh.visible = true }; continue }
          if (Math.hypot(pt.goal.x - pt.car.x, pt.goal.z - pt.car.z) < 16 || (pt.f.node.i === Math.round(pt.goal.x / CITY.pitch) && pt.f.node.j === Math.round(pt.goal.z / CITY.pitch))) pt.goal = beatGoal(pt.id) // schon bei der Planung das nächste Ziel, sonst fährt sie im Kreis zurück
          // Auf Streife wie der übrige Verkehr: rechte Spur, Vorfahrt, Abstand halten
          const P = CITY.pitch, v = pt.f.v; pt.f.wartet = v < 0.4 ? pt.f.wartet : 0; fahre(pt, dt, { v0: 12.5, ziel: { i: Math.round(pt.goal.x / P), j: Math.round(pt.goal.z / P) } })
          if (pt.f.wartet > 25 && Math.hypot(pt.car.x - camera.position.x, pt.car.z - camera.position.z) > 160) pt.sleep = 0.1
        }
      }
      /** NPC-Verkehr: Autos fahren im Rechtsverkehr durch die Straßen (nur bei mir, nicht synchronisiert). Sie haben eine Hitbox (Zusammenstoß, Überfahren), halten Abstand und bremsen für Autos und Leute vor ihnen. */
      interface Npc { car: Car; st: CarStats; mesh: import('three').Group; /** Fahrt im Verkehrsmodell */ f: Fahrt; vmax: number; wait: number; cls: NpcClass; steer: number; kind: string; color: string; /** eigenes Fahrziel */ goal: TNode; /** wird gerade geklaut */ stop?: boolean; /** Unfall: steht so lange */ hurt?: number }
      const npcs: Npc[] = []
      let convoyTargets: () => Array<{ x: number; y: number; z: number; r: number; hit: (d: number) => void }> = () => [], convoyBlast: (x: number, y: number, z: number, rad: number) => void = () => undefined
      /** Streifen fahren auf der rechten Spur */
      const PATROL_LANE = 7.4
      const NPC_MAX = 28, rndGoal = (): TNode => { const K = CITY.K - 1, q = () => Math.floor(Math.random() * (2 * K + 1)) - K; return { i: q(), j: q() } }
      const NPC_COLORS = ['#e2e8f0', '#1e293b', '#b91c1c', '#1d4ed8', '#15803d', '#ca8a04', '#7c3aed', '#64748b', '#f97316', '#0e7490']
      /** Freie Straße? Röhren liegen darunter (nur ihre Rampen stören), unter hohen Brücken fährt man quer hindurch (`under`) */
      const npcRoad = (x: number, z: number, under = false) => !inLakeArea(x, z, -2) && (!bridgeAt(x, z) || (under && bridgeH(x, z) > 3.6)) && !tunnelRamp(x, z) && !buildingAt(x, z)
      const npcOk = (a: TNode, b: TNode) => npcFrei(a, b) && !(npcSperre?.(a, b) ?? false)
      let npcSperre: ((a: TNode, b: TNode) => boolean) | null = null
      const npcFrei = (a: TNode, b: TNode) => {
        const K = CITY.K - 1, P = CITY.pitch
        if (Math.abs(b.i) > K || Math.abs(b.j) > K) return false
        const pa = nodePos(a, P), pb = nodePos(b, P)
        for (const t of [0.25, 0.5, 0.75, 1]) if (!npcRoad(pa.x + (pb.x - pa.x) * t, pa.z + (pb.z - pa.z) * t, a.i === b.i)) return false
        return true
      }
      /** Garage: fertig gebaute Autos für den Verkehr. Wer außer Sicht ist, kommt hierher zurück, statt dass mitten in der Fahrt neue gebaut werden (das hat jedes Mal geruckelt). */
      const garage: Array<{ kind: string; color: string; cls: NpcClass; mesh: import('three').Group }> = []; let vorratAt = 0
      const garageFuellen = () => {
        const now = performance.now(); if (npcs.length + garage.length >= NPC_MAX + 8 || (!booting && now < vorratAt)) return; vorratAt = now + 700
        const cls = nextClass([...npcs.map((o) => o.cls), ...garage.map((o) => o.cls)]), C = NPC_CLASS[cls]
        // selbst gebaute Autos fahren auch mit: je schneller, desto seltener
        const own = Math.random() < 0.16 ? pickCustom() : null, kind = own ?? C.kinds[Math.floor(Math.random() * C.kinds.length)], color = NPC_COLORS[Math.floor(Math.random() * NPC_COLORS.length)]
        const mesh = rs.makeCar(kind, color, '', false); garage.push({ kind, color, cls, mesh }); if (!booting) void renderer.compileAsync(mesh, camera, scene).catch(() => undefined)
      }
      /** Alles, was später plötzlich auftaucht (Leute in jeder Feinheit, Uniformen, eigener Körper in der Ich-Ansicht), schon jetzt im Hintergrund übersetzen: Sonst hält das Bild beim ersten Mal kurz an. */
      const vorwaermen = () => {
        const l = (['zivil', 'soldat', 'polizei', 'swat', 'medic'] as const).map((o, i) => makeHuman(THREE, { shirt: '#64748b', pants: '#334155', outfit: o, seed: i }))
        void Promise.all(l.map((m) => alleStufen(THREE, m))).then(() => {
          if (dead) return; const g = new THREE.Group(); g.add(...l); const nah = new THREE.Group(), da = new Set<string>(), dazu = (o: import('three').Object3D) => o.traverse((c) => { const m = c as import('three').Mesh; if (!m.isMesh || Array.isArray(m.material)) return; const k = `${m.material.customProgramCacheKey()}|${m.material.type}|${!!(m.material as import('three').MeshStandardMaterial).map}|${(m as import('three').SkinnedMesh).isSkinnedMesh}|${m.material.side}|${m.material.vertexColors}|${m.material.transparent}`; if (da.has(k)) return; da.add(k); const q = m.clone(false); q.material = nearCopy(m.material); nah.add(q) })
          for (const m of l) dazu(m); if (footMesh) dazu(footMesh); { const w = new THREE.Group(), B = new THREE.BoxGeometry(); for (const m of [new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), new THREE.MeshPhysicalMaterial({ clearcoat: 1 }), new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial({ transparent: true })]) w.add(new THREE.Mesh(B, m)); dazu(w); g.add(w) } g.add(nah); void renderer.compileAsync(g, camera, scene).catch(() => undefined)
        })
      }
      const spawnNpc = (px: number, pz: number) => {
        const P = CITY.pitch, K = CITY.K - 1
        const n0: TNode = { i: Math.max(-K, Math.min(K, Math.round(px / P) + Math.floor(Math.random() * 5) - 2)), j: Math.max(-K, Math.min(K, Math.round(pz / P) + Math.floor(Math.random() * 5) - 2)) }
        const dir = Math.floor(Math.random() * 4) as TDir
        const n1: TNode = { i: n0.i + [0, 1, 0, -1][dir], j: n0.j + [1, 0, -1, 0][dir] }
        if (!npcOk(n0, n1)) return
        const cls0 = nextClass(npcs.map((o) => o.cls)), wahl = garage.filter((g) => g.cls === cls0), g = wahl.length ? wahl[Math.floor(Math.random() * wahl.length)] : garage[0]; if (!g) return
        const { cls, kind, color, mesh } = g, C = NPC_CLASS[cls]
        const dm = masse(kind), f = neueFahrt(n0, dir, C.lane, P, dm.len, dm.wid, 6, Math.random() * 50), a = ort(f)
        if (Math.hypot(a.x - px, a.z - pz) < 70 || hind.some((o) => Math.hypot(o.x - a.x, o.z - a.z) < 9 + (o.len + dm.len) / 2)) return
        garage.splice(garage.indexOf(g), 1); mesh.visible = true; scene.add(mesh)
        npcs.push({ car: { ...startCar(track, 0), ...a, v: 6, y: 0, lvl: 0 }, st: statsFor(kind, 110), mesh, f, vmax: C.v[0] + Math.random() * (C.v[1] - C.v[0]), wait: 0, cls, steer: 0, kind, color, goal: rndGoal() })
      }
      /** Richtung zum nächsten Auto, sonst geradeaus: dort sitzt die Delle */
      const crashDir = (): { x: number; z: number } | null => { let b: { x: number; z: number } | null = null, bd = 6.5; const see = (x: number, z: number) => { const d = Math.hypot(x - car.x, z - car.z); if (d < bd && d > 0.1) { bd = d; b = { x: x - car.x, z: z - car.z } } }; for (const q of npcs) see(q.car.x, q.car.z); for (const q of patrols) if (q.sleep <= 0) see(q.car.x, q.car.z); for (const q of pbots) if (!q.carGone) see(q.car.x, q.car.z); for (const q of remotes.values()) if (!q.wk) see(q.x, q.z); for (const q of parked) see(q.car.x, q.car.z); return b }
      const removeNpc = (n: Npc, heim = false) => { verkehr.weg(n.f); scene.remove(n.mesh); if (heim && !n.stop && !n.hurt && !(n.car.dmg > 0)) garage.push({ kind: n.kind, color: n.color, cls: n.cls, mesh: n.mesh }); const i = npcs.indexOf(n); if (i >= 0) npcs.splice(i, 1) }
      const npcV = new THREE.Vector3()
      /** Steht das Auto gerade im Bild und nah genug, dass man es bemerkt? */
      const npcSeen = (n: { car: Car }) => { if (Math.hypot(n.car.x - camera.position.x, n.car.z - camera.position.z) > 160) return false; npcV.set(n.car.x, 1, n.car.z).project(camera); return npcV.z < 1 && Math.abs(npcV.x) < 1.15 && Math.abs(npcV.y) < 1.3 }
      const pickCustom = (): string | null => { const l = customKinds(); if (!l.length) return null; const w = l.map((q) => 1 / Math.max(60, q.top) ** 1.4), sum = w.reduce((a, b) => a + b, 0); let r = Math.random() * sum; for (let i = 0; i < l.length; i++) { r -= w[i]; if (r <= 0) return l[i].kind } return l[0].kind }
      /** Unfälle: Wer nicht aufpasst, fährt auf. Es kracht, beide stehen kurz und fahren dann beschädigt weiter */
      let einsatzWagen: () => Array<{ x: number; z: number; h: number; v: number; mesh: import('three').Group; kind: string }> = () => []
      const npcCrashes = () => {
        for (let i = 0; i < npcs.length; i++) for (let j = i + 1; j < npcs.length; j++) {
          const a = npcs[i], b = npcs[j], dx = b.car.x - a.car.x, dz = b.car.z - a.car.z, d = Math.hypot(dx, dz); if (d > 4.6 || d < 0.01) continue
          const la = Math.abs(dx * Math.sin(a.car.h) + dz * Math.cos(a.car.h)), sa = Math.sqrt(Math.max(0, d * d - la * la)); if (sa > 1.9) continue
          const rv = Math.hypot(Math.sin(a.car.h) * a.car.v - Math.sin(b.car.h) * b.car.v, Math.cos(a.car.h) * a.car.v - Math.cos(b.car.h) * b.car.v), p = (4.6 - d) / 2 / d
          a.car = { ...a.car, x: a.car.x - dx * p, z: a.car.z - dz * p }; b.car = { ...b.car, x: b.car.x + dx * p, z: b.car.z + dz * p }
          if (rv > 5 && !a.hurt && !b.hurt) { for (const q of [a, b]) { q.car = { ...q.car, v: 0, dmg: Math.min(80, q.car.dmg + 14 + rv * 2) }; q.hurt = 5 + Math.random() * 5; const e = q === a ? 1 : -1; q.car.wl = crumple(q.mesh, q.car, 6 + rv, { x: dx * e, z: dz * e }, q.kind) } if (Math.hypot(a.car.x - camera.position.x, a.car.z - camera.position.z) < 0) sfx('punch') }
        }
      }
      const tickNpcs = (dt: number) => {
        if (!isCity) return
        const me = foot ?? car
        garageFuellen(); if (npcs.length < (booting ? 10 : NPC_MAX)) spawnNpc(me.x, me.z)
        npcCrashes()
        sammleHind(); verkehr.uhr(dt)
        for (const n of [...npcs]) {
          if (Math.hypot(n.car.x - me.x, n.car.z - me.z) > 250 || inLakeArea(n.car.x, n.car.z, 0)) { removeNpc(n, true); continue }
          if (Math.abs(n.f.node.i - n.goal.i) + Math.abs(n.f.node.j - n.goal.j) < 2) n.goal = rndGoal()
          if (n.hurt) n.hurt = Math.max(0, n.hurt - dt)
          fahre(n, dt, { v0: n.vmax, halt: !!n.stop || !!n.hurt, ziel: n.goal, a: n.cls === 'norm' ? 2.4 : 4 }); n.steer += (n.car.steer - n.steer) * Math.min(1, dt * 8); n.car.hit = Math.max(0, n.car.hit - dt * 2)
          const v = n.car.v
          n.wait = v < 0.3 ? n.wait + dt : 0
          if (n.wait > 14 && !n.stop && !npcSeen(n)) removeNpc(n, true) // nie vor den Augen verschwinden lassen
        }
      }
      cleanups.push(() => { for (const n of npcs) scene.remove(n.mesh) })
      if (isCity && online) {
        for (let i = 0; i < 9; i++) {
          const cc = chaseCar('cop', false, true)
          const st = statsFor(cc.kind, Math.min(cc.top, 150)), mesh = rs.makeCar(cc.kind, cc.color, 'Streife', false)
          rs.addSiren(mesh); scene.add(mesh)
          const sp = seatPatrol(i, car); patrols.push({ id: i, car: { ...startCar(track, 0), ...sp.car, v: 0 }, st, mem: { stuck: 0 }, mesh, goal: beatGoal(i), sleep: 0, f: sp.f })
        }
        cleanups.push(() => { for (const pt of patrols) scene.remove(pt.mesh) })
      }
      /** Fahndungsstufe (Sterne 0–5): Taten geben Sterne; ein Stern verschwindet nach 60 s ohne neue Tat, der Tod löscht alle */
      let stars = 0, starAt = 0, starCd = 0
      const noStar = () => noStarRef.current
      const setStars = (n: number) => { n = noStar() ? 0 : Math.max(0, Math.min(12, n)); if (n === stars) return; stars = n; starAt = performance.now(); setStarsUi(n) }
      /** Beim Casino-Raub bleibt es bei Polizei und SWAT: höchstens 3 Sterne, also keine Armee */
      const starCap = () => (cs || (chase && !chase.over && chase.extra === 'casino') ? 3 : chase && !chase.over && chase.extra === 'boellern' ? 1 : 12)
      const addStar = (n = 1) => {
        if (noStar()) return
        const nowT = performance.now(), cap = starCap()
        if (nowT < starCd || (cap < 12 && stars >= cap)) return
        starCd = nowT + 3500
        setStars(Math.min(cap, stars + n)); say(`Fahndungsstufe: ${'★'.repeat(stars)}`)
        if (stars >= 2 && (!chase || chase.over || myRole === 'cop')) startWanted('crime', 'Die Polizei jagt dich! Raus aus ihrer Sicht und verstecken.')
        if (chase && !chase.over && myRole === 'bandit') { if (stars >= 3) callSwat(); if (stars >= 5) callSwat(); armyWave(); kskWave(); ironWave(); airWave() }
      }
      /** Wen habe ich zuletzt getroffen? Geht er innerhalb von 8 s zu Boden, zählt das als Mord */
      const lastHit = { id: '', t: 0 }
      const markHit = (id: string) => { lastHit.id = id; lastHit.t = performance.now() }
      const killedPlayer = (name: string) => { if (myRole === 'cop' || noStar()) return; starCd = 0; addStar(2); say(`${name} getötet – die Polizei sucht dich!`) }
      /** Nur ohne laufende Jagd: ein einzelner Stern verblasst, wenn einen keine Streife erkennt */
      const tickStars = (nowT: number) => {
        if (stars <= 0 || (chase && !chase.over)) return
        const p = foot ?? car
        if (online && myRole !== 'cop' && patrols.some((pt) => pt.sleep <= 0 && Math.hypot(pt.car.x - p.x, pt.car.z - p.z) < 38 && Math.abs((p.y ?? 0) - (pt.car.y ?? 0)) < 5 && clearLine(pt.car.x, pt.car.z, p.x, p.z))) { const pt = patrols.find((q) => q.sleep <= 0 && Math.hypot(q.car.x - p.x, q.car.z - p.z) < 38); startWanted('spotted', 'Eine Streife hat dich erkannt – hau ab und versteck dich!'); if (pt) pursue(pt); return }
        if (nowT - starAt > 25000) { setStars(stars - 1); if (!stars) say('Du bist nicht mehr gesucht.') }
      }
      /** Polizei startet eine Jagd auf mich (Rammen, Passanten töten …) */
      const wanted = new Wanted()
      let wantT = 0, wantSeen = false, wantUi = ''
      /** Zählt diese Jagd als Fahndung nach mir (Straftat) – im Gegensatz zum verabredeten Spiel mit 6-Minuten-Uhr? */
      const hunted = () => !!chase && !chase.over && myRole === 'bandit' && !iCaught && (!!chase.heist || !!chase.extra) && !!online && chase.bandits.includes(online.userId)
      const copSees = (): { seen: boolean; grab: boolean } => {
        if (inBunkerNow() || noStar()) return { seen: false, grab: false } // in der Garage, im Flugzeug und im Bunker findet einen niemand
        const p = foot ?? car, y = p.y ?? 0, lvl = p.lvl ?? 0, inB = buildingAt(p.x, p.z), slow = foot ? foot.sp < 2.4 || foot.stun > 0 : Math.abs(car.v) < 2.5
        if (y > SPACE_Y - 100) return { seen: false, grab: false } // bis ins Weltall folgt nur noch eine Rakete
        let grab = false
        const look = (x: number, z: number, cy: number, cl: number, range: number, near: number) => {
          const d = Math.hypot(x - p.x, z - p.z); if (d > range || cl !== lvl || Math.abs(cy - y) > (range > 100 ? 400 : 22)) return false
          if (near && d < near && Math.abs(cy - y) < 2.5 && slow) grab = true
          if (inB && buildingAt(x, z) !== inB && d > 14) return false
          return range > 100 ? !shotBlocked(x, cy + 0.6, z, p.x, y + 1.1, p.z) : clearLine(x, z, p.x, p.z)
        }
        let seen = false
        for (const pb of pbots) { if (!pb.carGone && look(pb.car.x, pb.car.z, pb.car.y ?? 0, pb.car.lvl ?? 0, pb.kind === 'heli' ? 150 : 72, pb.kind === 'heli' || pb.kind === 'tank' ? 0 : 5)) seen = true; if (pb.w && look(pb.w.x, pb.w.z, pb.w.y, pb.w.lvl ?? 0, 48, 2.6)) seen = true; for (const mn of pb.men ?? []) if (look(mn.w.x, mn.w.z, mn.w.y, mn.w.lvl ?? 0, 48, 2.2)) seen = true }
        for (const pt of patrols) if (pt.sleep <= 0 && look(pt.car.x, pt.car.z, 0, pt.car.lvl ?? 0, 45, 0)) seen = true
        for (const q of remotes.values()) if (q.ro === 'c' && !q.id.startsWith('pb-') && fresh(q) && look(q.x, q.z, q.yy ?? 0, q.lv ?? 0, 72, q.wk ? 2.6 : 5)) seen = true
        for (const ab of airBots) if (ab.dead <= 0 && ab.mode !== 'heim' && Math.hypot(ab.x - p.x, ab.z - p.z) < (y > 25 ? 240 : 110) && !inB && lvl === 0 && !shotBlocked(ab.x, ab.y, ab.z, p.x, y + 1.1, p.z)) seen = true
        for (const kb of kskBots) if (kb.dead <= 0 && look(kb.w.x, kb.w.z, kb.w.y, kb.w.lvl ?? 0, 60, 0)) seen = true
        if (wjagd) { const q = wjagd.sicht(); seen ||= q.seen; grab ||= q.grab }
        return { seen, grab }
      }
      /** Fahndung: gesehen? Suchgebiet? entkommen? festgenommen? */
      /** Wartet die Polizei noch vor der Bank? (Tresor noch nicht geplündert und man ist noch drin) */
      const bankHold = (p: { x: number; z: number }) => !!chase && !chase.over && !!chase.heist && !breach && !!bankP && Math.abs(p.x - bankP.b.x) < bankP.b.w / 2 + 3 && Math.abs(p.z - bankP.b.z) < bankP.b.d / 2 + 3
      const tickWanted = (dt: number) => {
        if (hunted() && chase!.heist && !breach && performance.now() - chase!.t0 > 1500 && !bankHold(foot ?? car)) breach = true
        if (!hunted()) { if (wantUi) { wantUi = ''; setChaseUi((o) => (o.active ? { ...o, active: { ...o.active, hunt: undefined } } : o)) } return }
        wantT += dt; if (wantT < 0.2) return
        const p = foot ?? car, step = wantT, q = copSees(); wantT = 0; wantSeen = q.seen
        // Sterne aus: Es kommt niemand. Wer vom Tatort weg ist, hat die Beute sicher (Bank: der Server zahlt frühestens nach 40 s)
        if (noStar() && chase!.bandits.length === 1) {
          const age = performance.now() - chase!.t0, away = Math.hypot(wanted.x - p.x, wanted.z - p.z) > 62
          if (away && age > (chase!.heist ? 44000 : 4000)) { finishChase('bandit', true); return }
          const ui = { p: away ? 1 : 0, seen: false, cuff: 0, alarm: false, loot: lootN, need: chase!.extra === 'jewel' ? LOOT_MIN.jewel : 0, calm: true }, k = JSON.stringify(ui)
          if (k !== wantUi) { wantUi = k; setChaseUi((o) => (o.active ? { ...o, active: { ...o.active, hunt: ui } } : o)) }
          return
        }
        // am Tatort (Alarm) weiß die Polizei, wo sie hinmuss: verstecken zählt erst, wenn man weg ist
        const scene0 = chase!.heist ? bankP : chase!.extra === 'jewel' ? jewelP : chase!.extra === 'casino' ? casP : null, onScene = !!scene0 && Math.hypot(scene0.b.x - p.x, scene0.b.z - p.z) < 62
        if (!copsHere && (performance.now() - chase!.t0 > 55000 || q.seen || pbots.some((pb) => Math.hypot(pb.car.x - p.x, pb.car.z - p.z) < 110))) copsHere = true
        // während die Polizei noch vor der Bank wartet, gibt es keine weiteren Sterne
        if (bankHold(p)) wanted.start(p.x, p.z)
        const ev = wanted.tick(step, p.x, p.z, stars, (q.seen || onScene || (!copsHere && !noStar())) && !safe.garage && (p.y ?? 0) < SPACE_Y - 100, q.grab && !ride && (!!foot || (eff.kind !== 'tank' && eff.kind !== 'heli')))
        if (ev === 'lost') say('Sie haben dich aus den Augen verloren. Bleib versteckt, bis der Balken voll ist!')
        else if (ev === 'seen') say('Die Polizei hat dich wieder entdeckt!')
        else if (ev === 'star') { if (stars >= starCap()) return; setStars(stars + 1); say(`Verstärkung unterwegs: ${'★'.repeat(stars)}`); if (stars >= 3) callSwat(); armyWave(); airWave() }
        else if (ev === 'busted') { bust(); return }
        else if (ev === 'escaped') { if (chase!.from === online!.userId) finishChase('bandit', true); else say('Du bist entkommen!'); return }
        const ui = { p: Math.round(wanted.progress(stars) * 20) / 20, seen: !wanted.searching, cuff: Math.round(wanted.cuff * 10) / 10, alarm: (onScene || !copsHere) && !q.seen, loot: lootN, need: chase!.extra === 'jewel' ? LOOT_MIN.jewel : 0 }, k = JSON.stringify(ui)
        if (k !== wantUi) { wantUi = k; setChaseUi((o) => (o.active ? { ...o, active: { ...o.active, hunt: ui } } : o)) }
      }
      /** Festgenommen: Beute und Sterne weg, man sitzt in der Zelle der Polizeiwache */
      const disarm = () => { applyCarry(seizeGuns(carryRef.current, batonRef.current, Date.now())); borrowed.clear(); mag.stop(); sel0 = 'auto'; zoomOn = false; setSniperUi(false); weaponUi() }
      const bust = () => {
        sfx('siren'); wanted.cuff = 0; seize(); lootN = 0; lootV = 0
        disarm()
        if (online) markCaught(online.userId, true)
        goJail()
      }
      /** Bei der Festnahme landet die Beute in der Asservatenkammer; nach einem Ausbruch kann man sie sich zurückholen */
      let evidence: { from: 'bank' | 'jewel' | ''; n: number; /** Wert in Coins */ v?: number } = { from: '', n: 0 }
      const seize = () => { if (lootN > 0 || !evidence.n) evidence = { from: lootN > 0 ? (chase?.heist ? 'bank' : chase?.extra === 'jewel' ? 'jewel' : '') : '', n: lootN, v: lootV } }
      /** Ausbruch: Vorsprung bis zum Alarm, ob man die Tasche hat */
      let flight: { t: number; alarm: boolean; bag: boolean; quiet: boolean } | null = null
      const policeP = pois().find((q) => q.kind === 'police'), cells = policeP?.cells ?? [], cellBars = isCity && cells.length ? buildCellBars(THREE, cells) : null
      if (cellBars) { scene.add(cellBars.group); cleanups.push(() => { scene.remove(cellBars.group) }) }
      // Wiederholung nach der Festnahme: die letzten Sekunden laufen immer mit (replay.ts)
      const rec = new Recorder(); let replay: Replay | null = null, replayKey = '', replayN = 0, snipedAt = 0, snipedHit = -1e9
      const recTick = () => {
        for (const l of snLaser) l.m.visible = l.d.visible = false
        // im Auto vom Scharfschützen erwischt: Explosion kurz zeigen, dann gleich Festnahme mit Wiederholung
        if (snipedAt && now0() - snipedAt > 1500) { snipedAt = 0; if (wreck > 0 && hunted() && !jail && !replay) { bust(); return } }
        if (!isCity || replay || jail || rescue || (foot?.y ?? car.y ?? 0) > 400) return
        rec.tick(now0() / 1000, () => {
          const p = foot ?? car, near = (x: number, z: number, r: number) => Math.hypot(x - p.x, z - p.z) < r
          return { me: { x: p.x, y: foot ? foot.y : carY(car), z: p.z, h: p.h, v: foot ? foot.sp : car.v, foot: !!foot, ph: foot?.ph ?? 0, gun: foot ? gunNow() ?? '' : '' }, acts: [...pbots.flatMap((pb) => [
            ...(!pb.carGone && near(pb.car.x, pb.car.z, pb.sn ? 260 : 120) ? [{ id: pb.id, k: pb.kind === 'heli' ? 'heli' as const : 'auto' as const, kind: pb.kind, color: pb.color, x: pb.car.x, y: pb.car.y ?? 0, z: pb.car.z, h: pb.car.h, v: pb.car.v }] : []),
            ...(pb.w && near(pb.w.x, pb.w.z, 80) ? [{ id: `${pb.id}w`, k: 'cop' as const, kind: '', color: '', x: pb.w.x, y: pb.w.y, z: pb.w.z, h: pb.w.h, v: pb.w.sp }] : []), ...(pb.men ?? []).filter((m) => near(m.w.x, m.w.z, 80)).map((m) => ({ id: `${m.id}w`, k: 'swat' as const, kind: '', color: '', x: m.w.x, y: m.w.y, z: m.w.z, h: m.w.h, v: m.w.sp }))]),
            ...[...remotes.values()].filter((r) => !r.rd && !r.hd && !/^(pk-|pb-|sw-)/.test(r.id) && !r.id.endsWith('w') && fresh(r) && near(r.x, r.z, r.wk ? 260 : 120)).map((r) => ({ id: r.id, k: r.wk ? 'spieler' as const : r.kind === 'heli' ? 'heli' as const : 'auto' as const, kind: r.kind, color: r.wk ? r.wc || r.color : r.color, x: r.x, y: r.yy ?? 0, z: r.z, h: r.h, v: r.v })),
            ...npcs.filter((n) => near(n.car.x, n.car.z, 45)).map((n) => ({ id: npcId(n), k: 'auto' as const, kind: n.kind, color: n.color, x: n.car.x, y: 0, z: n.car.z, h: n.car.h, v: n.car.v })),
            ...soldiers.flatMap((q, i) => (q.dead <= 0 && near(q.w.x, q.w.z, 80) ? [{ id: `so${i}`, k: 'soldat' as const, kind: '', color: '', x: q.w.x, y: q.w.y, z: q.w.z, h: q.fh, v: q.w.sp }] : []))] }
        })
      }
      const replayStop = () => { if (!replay) return; replay.stop(); replay = null; replayKey = ''; rec.clear(); killer = null; for (const m of ghosts) m.visible = true; ghosts.clear(); if (rescue?.phase === 'wait') rescue.t0 = performance.now(); setReplayUi(null) }
      /** Während der Wiederholung ausgeblendete echte Figuren */
      const ghosts = new Set<import('three').Object3D>()
      const npcIds = new WeakMap<object, string>(); let npcIdN = 0
      const npcId = (n: object) => { let i = npcIds.get(n); if (!i) npcIds.set(n, (i = `npc${npcIdN++}`)); return i }
      /** Wer hat mir zuletzt wehgetan? Stirbt man kurz danach, zeigt die Wiederholung ihn */
      let killer: Kill | null = null, hurtName: [string, string] = ['', '']
      /** letzte Leuchtspur auf mich (Mündung und Ziel) */
      let trace = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, t: -1e9, by: '' }
      const noteTrace = (x: number, y: number, z: number, tx: number, ty: number, tz: number, by = '') => { const p = foot ?? car; if (Math.hypot(tx - p.x, tz - p.z) < 4) trace = { x, y, z, tx, ty, tz, t: now0(), by } }
      const noteHurt = (how: Kill['how'], by = '', name = '') => {
        const t = now0() / 1000, p = foot ?? car, y = foot ? foot.y + 1.2 : carY(car) + 1.1
        if (how === 'schuss' && now0() - trace.t < 450) rec.shot({ by: trace.by || by, sniper: false, x: trace.x, y: trace.y, z: trace.z, tx: p.x, ty: y, tz: p.z, t, hit: true })
        killer = { how, by, name, t }
      }
      replaySkip.current = replayStop; cleanups.push(() => { replay?.stop(); replay = null })
      const replayGo = (inJail: boolean) => {
        rec.kill = killer && now0() / 1000 - killer.t < 5 ? killer : null; if (!inJail && !rec.kill) { rec.clear(); return }
        const tape = rec.tape(); if (!tape || replay || lsGet('vt-race-replay', '1') === '0') { rec.clear(); return }
        const cop = () => { const m = rs.makeWalker('#1d4ed8', '#0f172a', undefined, undefined, 'polizei'); holdGun(THREE, m, 'pistol'); return m }
        try { replay = startReplay(THREE, scene, tape, { me: () => { const m = rs.makeWalker(myRole === 'cop' ? '#1d4ed8' : wcRef.current || eff.color, undefined, undefined, skinNow() || undefined); addGear(THREE, m, myMask()); dressMe(m); return m }, car: (k, c, si) => { const m = rs.makeCar(k, c, '', k !== 'heli'); if (si && k !== 'swat') rs.addSiren(m); return m }, cop, swat: () => makeSwatMan(THREE), jail: inJail, soldier: () => { const m = rs.makeWalker('#4d5d3a', '#3f4f2f', undefined, undefined, 'soldat', 41); holdGun(THREE, m, 'rifle'); return m }, player: (a) => { const r = remotes.get(a.id), m = rs.makeWalker(r?.wc || a.color, undefined, undefined, r?.of ? undefined : skins.get(a.id), r?.ro === 'c' ? 'polizei' : 'zivil'), f = readFit(r?.of); if (f && r?.ro !== 'c') dressFit(THREE, m, f, ((r?.gr ?? 0) & (2 | 128 | 256)) !== 0); addGear(THREE, m, r?.gr ?? 0); m.userData.aim = 1; return m }, floor: (x, z) => camGround(x, z), myCar: { kind: eff.kind, color: eff.color } }) } catch { replay = null }
      }
      const tickReplay = (dt: number) => {
        if (!replay) return
        const ui = replay.tick(dt, camera); if (!ui) { replayStop(); return }
        // die echten Figuren ausblenden, sonst stünden sie doppelt da
        { const ids = replay.ids, hide = (id: string, m: import('three').Object3D | undefined) => { if (m && ids.has(id)) { ghosts.add(m); m.visible = false } }; for (const r of remotes.values()) hide(r.id, r.mesh); for (const pb of pbots) { hide(pb.id, pb.mesh); hide(`${pb.id}w`, pb.wm); for (const m of pb.men ?? []) hide(`${m.id}w`, m.m) } for (const n of npcs) if (ids.has(npcId(n)) || Math.hypot(n.car.x - replay.focus.x, n.car.z - replay.focus.z) < 60) { ghosts.add(n.mesh); n.mesh.visible = false } /* echter Verkehr fährt sonst durchs Bild */ soldiers.forEach((q, i) => hide(`so${i}`, q.m)); if (footMesh) footMesh.visible = false }
        if (++replayN % 4) renderer.shadowMap.needsUpdate = false // Schatten nur in jedem vierten Bild
        const k = JSON.stringify(ui); if (k !== replayKey) { replayKey = k; setReplayUi(ui) }
      }
      let jail: Jail | null = null, cellOpen: { i: number; k: number; t: number } | null = null, jailKey = '', busted = false
      const goJail = () => {
        if (jail || !cells.length) return
        replayGo(true)
        const n = Math.floor(Math.random() * cells.length), c = cells[n], st = stars
        if (cellOpen) { cells[cellOpen.i].gate.h = 2.6; cellBars?.open(cellOpen.i, 0); cellOpen = null }
        endJack(); dropPlane(); mountStop(); driveStop(); ride = null; trn = null; gond = null; robbery = null; busted = true; flight = null; fabJob = null; setStars(0)
        // Wer verletzt oder k. o. war, wacht kostenlos mit vollen Leben in der Zelle auf
        clearRescueMeshes(); rescue = null; myHp = hpCfg.max; prevDmg = 0; burnT = 0; swatHurt = 0; wreck = 0
        car = { ...car, x: c.x, z: c.z, h: c.h, v: 0, y: 0, vy: 0, fly: 0, lvl: 0, dmg: 0, hit: 0, steer: 0, slip: 0 }; foot = { ...newWalker(c.x, c.z, c.h), hp: hpCfg.max }; footKo = 0
        makeFootMesh(); myMesh.visible = false; jail = newJail(n, st, toolsRef.current.dietrich > 0); say(carryRef.current.held ? 'Festgenommen! Deine Waffen und deine Tasche liegen in der Asservatenkammer: Brich aus und hol sie dir.' : 'Festgenommen! Du bist wieder fit. Deine Tasche liegt in der Asservatenkammer: Brich aus und hol sie dir.')
      }
      const openCell = (i: number) => { cells[i].gate.h = 0; cellOpen = { i, k: 0, t: 0 }; sfx('open') }
      const jailAct = () => {
        if (!jail) return
        const q = pickLock(jail); jail = q.j
        if (q.ev === 'ok') sfx('pick')
        else if (q.ev === 'daneben') sfx('empty')
        else if (q.ev === 'erwischt') { sfx('jam'); say('Erwischt! Ein Stift ist zurückgefallen, 5 Sekunden mehr.') }
        else if (q.ev === 'offen') {
          const n = jail.cell, quiet = jail.caught === 0; if (jail.tool) addTool('dietrich', -1)
          jail = null; openCell(n); flight = { t: quiet ? HEAD_START.quiet : HEAD_START.loud, alarm: false, bag: false, quiet }
          say(`Die Zelle ist offen! Noch ${flight.t} Sekunden bis zum Alarm: Tasche holen und raus.`)
          // Fluchtauto vor der Tür
          if (policeP) { const cc = chaseCar('bandit', false, false, false), t = { x: policeP.nz, z: -policeP.nx }; mkParked({ ...startCar(track, 0), x: policeP.x + policeP.nx * 7 + t.x * 5, z: policeP.z + policeP.nz * 7 + t.z * 5, h: Math.atan2(policeP.nx, policeP.nz), v: 0, lvl: 0, y: 0 }, cc.kind, cc.color, statsFor(cc.kind, cc.top), cc.top, undefined, false).sp = false }
        }
      }
      /** Alarm nach dem Ausbruch: Die Streifen kommen von außerhalb zurück zur Wache, stehen also nicht schon vor der Tür */
      const breakAlarm = () => {
        if (!flight || flight.alarm) return
        flight.alarm = true; sfx('alarm'); setStars(flight.quiet ? 1 : 2)
        startWanted('ausbruch', flight.bag ? 'Alarm! Dein Ausbruch ist aufgeflogen – versteck dich mit deiner Tasche.' : 'Alarm! Dein Ausbruch ist aufgeflogen – versteck dich.')
        if (!chase || chase.over || chase.extra !== 'ausbruch' || noStar()) return
        copsHere = true
        const me0 = foot ?? car
        pbots.forEach((pb, i) => { for (let k = 0; k < 14; k++) { const n = nearNode(4, 150), x = n.x - 6, z = n.z + 30; if (buildingAt(x, z) || bridgeAt(x, z) || tunnelRamp(x, z) || inLakeArea(x, z, -2) || Math.hypot(x - me0.x, z - me0.z) < 140) continue; pb.car = { ...pb.car, x, z, h: 0, v: 0, y: 0, lvl: 0 }; pb.go = performance.now() + 500 + i * 1200; break } })
      }
      const bagHere = () => !!flight && !flight.bag
      const takeBag = () => { if (!flight) return; flight.bag = true; sfx('pick'); const armed = !!carryRef.current.held; if (armed) { applyCarry(regainGuns(carryRef.current)); sfx('reload'); weaponUi(); if (foot) makeFootMesh() } say(armed ? `Tasche und Waffen zurück${evidence.n ? `, dazu ${evidence.n} Beutestücke` : ''}! Jetzt raus hier.` : evidence.n ? `Deine Tasche mit ${evidence.n} Beutestücken! Jetzt raus hier.` : 'Du hast deine Tasche und etwas Bargeld. Jetzt raus hier!') }
      /** Entkommen mit der Tasche: Die Beute zählt doch noch */
      const flightPaid = () => {
        const f0 = flight, ev = evidence; flight = null; evidence = { from: '', n: 0 }
        if (!f0?.bag) { say('Du bist frei! Mit deiner Tasche hätte es auch Coins gegeben.'); return }
        say('Frei! Du hast deine Beute zurück.')
        if (ev.from !== 'bank' || !ev.v) { robPay(0, 'Beute aus der Tasche'); return }
        void raceBankPay(ev.v).then((q) => { if (dead) return; if (!q.coins) { robPay(0, 'Beute aus der Tasche'); return } say(`Bankbeute gerettet: +${q.coins} Coins!`); if (q.koins !== null) walletRef.current?.setBalance(q.koins) }).catch(() => robPay(0, 'Beute aus der Tasche'))
      }
      const tickPrison = (dt: number) => {
        if (cellOpen) {
          const c = cells[cellOpen.i]; cellOpen.k = Math.min(1, cellOpen.k + dt / 0.8); cellOpen.t += dt; cellBars?.open(cellOpen.i, cellOpen.k)
          const p = foot ?? car; if (cellOpen.t > 3 && Math.hypot(p.x - c.x, p.z - c.z) > 5.5) { c.gate.h = 2.6; cellBars?.open(cellOpen.i, 0); cellOpen = null }
        }
        if (jail && foot) {
          const c = cells[jail.cell], q = tickJail(jail, dt); jail = q.j
          if (Math.hypot(foot.x - c.x, foot.z - c.z) > 4.2 || foot.y > 2) foot = { ...foot, x: c.x, z: c.z, y: 0.3, vx: 0, vy: 0, vz: 0 }
          if (q.free) { const n = jail.cell; jail = null; openCell(n); evidence = { from: '', n: 0 }; say(carryRef.current.held ? 'Strafe abgesessen: Du bist frei. Beute und Waffen behält die Polizei, die Waffen bekommst du in 10 Minuten zurück.' : 'Strafe abgesessen: Du bist frei, aber deine Beute behält die Polizei.') }
        } else if (jail) jail = null
        if (flight && !flight.alarm) { flight.t -= dt; if (flight.t <= 0) breakAlarm() }
        else if (flight && !hunted() && (!chase || chase.over) && performance.now() - lastChaseEnd > 3000) flight = null
        if (!jail && !flight && carryRef.current.held && Date.now() > carryRef.current.held.until) { applyCarry(releaseGuns(carryRef.current)); weaponUi(); say('Die Polizei hat deine Waffen freigegeben. Sie liegen unter deinem Bett und im Schließfach im Waffenladen.') }
        const ui = jail ? { left: Math.max(0, Math.ceil(jail.left)), pins: jail.pins, need: jail.need, tool: jail.tool, guard: guardState(jail.t) } : null, k = JSON.stringify(ui)
        if (k !== jailKey) { jailKey = k; setJailUi(ui) }
      }
      // ── Kasse ausrauben (Supermarkt, Fahrradladen, Fitnessstudio, Waffenladen) ──
      const ROB_S = 6, ROB_KINDS: PoiKind[] = ['shop', 'bikes', 'gym', 'weapons']
      let robbery: { p: Poi; x: number; z: number; t: number; snd: number } | null = null, robTip = false
      const robCd = new Map<string, number>(), robbed = new Set<PoiKind>()
      /** Kasse in Reichweite, die man jetzt ausrauben kann: mit gezogener Waffe oder im passenden Auftrag */
      const robSpot = (f: Walker) => {
        if (robbery || jail) return null
        const step = quest ? stepOf(quest) : undefined, want = step?.t === 'rob' ? step.poi : null
        for (const p of pois()) {
          const q = p.till, armed = !!gunNow(), inside = armed && ROB_KINDS.includes(p.kind) && Math.abs(f.x - p.b.x) < p.b.w / 2 && Math.abs(f.z - p.b.z) < p.b.d / 2
          if (q && (inside || Math.hypot(q.x - f.x, q.z - f.z) < 3.6) && f.y < 3 && (armed || want === p.kind) && performance.now() > (robCd.get(p.id) ?? 0)) return { p, x: q.x, z: q.z }
        }
        return null
      }
      const robStart = (q: { p: Poi; x: number; z: number }) => {
        if (myRole === 'cop') { say('Als Polizist raubst du keine Läden aus.'); return }
        robbery = { ...q, t: 0, snd: 0 }; robCd.set(q.p.id, performance.now() + 120000); aimT = performance.now(); aimH = Math.atan2(q.x - (foot?.x ?? q.x), q.z - (foot?.z ?? 0)); sfx('alarm')
        say('„Hände hoch!“ – Bleib im Laden, bis die Tasche voll ist.')
        setStars(Math.max(2, stars)); if (!hunted()) startWanted('laden', 'Alarm! Pack das Geld ein und hau ab, bevor die Polizei da ist.')
      }
      /** Coins gibt der Server (30–70, höchstens alle 40 s für Kassen, Automaten und Aufträge zusammen); ist er noch gesperrt, wird später noch einmal gefragt */
      const robPay = (n: number, what = 'Beute aus der Kasse') => {
        void raceAtmPay().then((r) => {
          if (dead) return
          if (!r.coins) { if (n < 3) window.setTimeout(() => { if (!dead) robPay(n + 1, what) }, 21000); return }
          payAt = now0() + 41000; say(`${what}: +${r.coins} Coins!`); if (r.koins !== null) walletRef.current?.setBalance(r.koins)
        }).catch(() => { if (n < 3) window.setTimeout(() => { if (!dead) robPay(n + 1, what) }, 8000) })
      }
      /** Beute nach Wert auszahlen (Migration 0138); fehlt die noch, gibt es die alte Belohnung */
      const lootPay = (kind: 'konvoi' | 'hehler' | 'casino' | 'museum', amount: number, what: string, n = 0) => {
        void raceLootPay(kind, amount).then((r) => {
          if (dead) return
          if (!r) { robPay(0, what); return }
          if (r.coins) { say(`${what}: +${r.coins} Coins!`); if (r.koins !== null) walletRef.current?.setBalance(r.koins) }
          else if (r.full) say(`${what}: Für heute ist Schluss, morgen gibt es wieder Coins.`)
          else if (r.wait > 0 && r.wait < 100 && n < 2) { say(`${what}: Das Geld kommt in ${r.wait} s.`); window.setTimeout(() => { if (!dead) lootPay(kind, amount, what, n + 1) }, (r.wait + 1) * 1000) }
          else if (r.wait > 0) say(`${what}: Zu früh! Wieder Coins gibt es in ${Math.ceil(r.wait / 60)} Minuten.`)
        }).catch((e) => { if (kind === 'museum' && /Unbekannte Beute/.test(errorMessage(e))) { robPay(0, what); return } if (n < 3) window.setTimeout(() => { if (!dead) lootPay(kind, amount, what, n + 1) }, 8000) })
      }
      // Eigene Akte in der Wache löschen: sechs Sekunden am Rechner stehen bleiben, dann fallen zwei Sterne weg
      /** In der Halle bleiben echte Waffen im Spind */
      let gunsOff = false, waffenWeg = false
      let erase: { t: number; x: number; z: number; snd: number } | null = null, eraseCd = 0
      const eraseStart = () => {
        const f = foot, now = performance.now(); if (!f || erase || robbery) return
        if (stars <= 0) { say('In deiner Akte steht gerade nichts.'); return }
        if (now < eraseCd) { say(`Das Passwort wurde geändert. Wieder möglich in ${Math.ceil((eraseCd - now) / 60000)} Minuten.`); return }
        erase = { t: 0, x: f.x, z: f.z, snd: 0 }; say('Du löschst deine Akte – bleib am Rechner stehen!')
      }
      const tickErase = (dt: number) => {
        const hall = isCity && !!foot && buildingAt(foot.x, foot.z)?.kind === 'paintball'; if (hall !== gunsOff) { gunsOff = hall; if (hall) say('Paintball & Lasertag: Deine Waffen liegen im Spind. Hier gibt es nur die Ausrüstung der Halle.') }
        if (!erase) return
        const f = foot; if (!f || footKo > 0 || rescue || jail || Math.hypot(f.x - erase.x, f.z - erase.z) > 1.6) { erase = null; setEraseUi(null); say('Abgebrochen – die Akte ist noch da.'); return }
        erase.t += dt; erase.snd -= dt; if (erase.snd <= 0) { erase.snd = 0.7; sfx('pick') } { const k = Math.min(100, Math.round((erase.t / 6) * 20) * 5); setEraseUi((o) => (o === k ? o : k)) }
        if (erase.t < 6) return
        erase = null; setEraseUi(null); eraseCd = performance.now() + 300000; sfx('open'); setStars(stars - 2)
        if (stars) say(`Zwei Einträge gelöscht. Übrig: ${'★'.repeat(stars)}`); else if (chase && !chase.over && myRole === 'bandit' && !iCaught && !chase.heist && ['army', 'crime', 'ped', 'ram', 'spotted', 'wheelie', 'steal'].includes(chase.extra ?? '')) finishChase('bandit', true); else say('Deine Akte ist leer.')
      }
      const tickRob = (dt: number) => {
        if (!robbery) {
          setRobUi(null)
          // einmal erklären, wie es geht
          if (!robTip && foot && calm(foot) && !gunNow() && weaponInfoRef.current().list.some((q) => q.id !== 'fist' && q.id !== 'baton')) { const b = buildingAt(foot.x, foot.z); if (b) { const p = pois().find((q) => q.b === b && ROB_KINDS.includes(q.kind)); if (p) { robTip = true; say('Tipp: Nimm eine Waffe in die Hand, dann kannst du den Laden mit G ausrauben.') } } }
          return
        }
        const f = foot as Walker | null
        if (!f || footKo > 0 || (Math.hypot(f.x - robbery.x, f.z - robbery.z) > 7 && buildingAt(f.x, f.z) !== robbery.p.b)) { robbery = null; setRobUi(null); say('Überfall abgebrochen – du hast den Laden verlassen.'); return }
        robbery.t += dt; robbery.snd -= dt; aimT = performance.now(); aimH = Math.atan2(robbery.x - f.x, robbery.z - f.z); aimUp = 0; { const k = Math.min(100, Math.round((robbery.t / ROB_S) * 20) * 5); setRobUi((o) => (o === k ? o : k)) } if (robbery.snd <= 0) { robbery.snd = 1; sfx('pick') }
        if (robbery.t >= ROB_S) { robbed.add(robbery.p.kind); robbery = null; setRobUi(null); sfx('open'); say('Die Tasche ist voll! Jetzt nichts wie weg.'); robPay(0) }
      }
      // ── Fabrik: Teil am Pult wählen, Material holen, von Maschine zu Maschine bringen ──
      let fabJob: Job | null = null, fabKey = ''
      const fabP = pois().find((q) => q.kind === 'factory'), fabSpot = (st: (typeof STATIONS)[number]) => fabP?.spots[STATIONS.indexOf(st)]
      const fabNear = (f: { x: number; z: number; y: number }) => { if (!fabP || f.y > 2.5) return null; const i = fabP.spots.findIndex((q) => Math.hypot(q.x - f.x, q.z - f.z) < q.r + 0.4); return i < 0 ? null : STATIONS[i] }
      const partMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 0.36), new THREE.MeshStandardMaterial({ color: 0x9aa1a8, roughness: 0.4, metalness: 0.5 })), arrow = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 4), new THREE.MeshBasicMaterial({ color: 0xfacc15 }))
      arrow.rotation.x = Math.PI; arrow.visible = false; scene.add(arrow); cleanups.push(() => { scene.remove(arrow); partMesh.removeFromParent() })
      fabPick.current = (id) => { fabJob = newJob(id); setFabOpen(false); say(`${productOf(id).name}: Hol dir zuerst das Material im Lager. Der gelbe Pfeil zeigt dir den Weg.`) }
      const fabHint = (f: Walker): string | null => {
        const st = fabNear(f); if (!st) return null
        if (st === 'pult') return fabJob ? 'Anderes Teil wählen (G)' : 'Fabrik: Teil auswählen (G)'
        if (!fabJob) return 'Erst am Auftragspult ein Teil wählen'
        const want = stationNow(fabJob); if (want !== st) return `Als Nächstes: ${STATION_NAME[want]}`
        return fabJob.needle ? 'Jetzt! (G)' : st === 'lager' ? 'Material nehmen (G)' : st === 'versand' ? 'Abschicken (G)' : `${WORK[st]!.verb} (G)`
      }
      const fabAct = (f: Walker): boolean => {
        const st = fabNear(f); if (!st) return false
        if (st === 'pult') { setFabOpen(true); return true }
        if (!fabJob || stationNow(fabJob) !== st) return true
        const q = workJob(fabJob), job = fabJob; fabJob = q.j
        if (q.ev === 'geholt') { sfx('pick'); return true }
        if (q.ev === 'start') { sfx('reload'); return true }
        if (q.ev === 'daneben') { sfx('jam'); return true }
        // Treffer: Maschine arbeitet
        rs.shops?.fab(st); const m = fabSpot(st)!
        if (st === 'presse') sfx('open'); else if (st === 'schweiss') { sfx('drill'); for (let i = 0; i < 14; i++) fx.emit('fire', m.x + (fabP!.b.x - m.x) * 0.02, 1.5, m.z + 3.2, (Math.random() - 0.5) * 5, 1 + Math.random() * 3, (Math.random() - 0.5) * 4, 0.1) } else if (st === 'lack') { sfx('swing'); partMesh.material.color.lerp(new THREE.Color(productOf(job.p).color), 0.55) }
        if (q.ev === 'weiter') say(`Fertig bearbeitet. Weiter: ${STATION_NAME[stationNow(q.j)]}.`)
        if (q.ev === 'fertig') {
          const n = yieldOf(job), pr = productOf(job.p); fabJob = null; sfx('pick')
          if (job.p === 'autoteil') { say(job.miss ? 'Autoteil verschickt! Dein Lohn kommt gleich.' : 'Perfektes Autoteil verschickt! Dein Lohn kommt gleich.'); robPay(0, 'Lohn aus der Fabrik') }
          else { if (job.p === 'koffer') addPacks(n); else addTool(job.p, n); say(`${n === 2 ? 'Ohne Fehler: 2 ×' : '1 ×'} ${pr.name} eingepackt.`) }
        }
        return true
      }
      const tickFab = (dt: number) => {
        const f = foot as Walker | null
        if (fabJob && (!fabP || !f || footKo > 0 || rescue || Math.hypot(f.x - fabP.b.x, f.z - fabP.b.z) > 75)) { fabJob = null; say('Fabrik-Auftrag abgebrochen.') }
        const want = fabJob ? stationNow(fabJob) : null, m = want ? fabSpot(want) : null, dist = m && f ? Math.hypot(m.x - f.x, m.z - f.z) : 0
        if (fabJob) { fabJob = tickJob(fabJob, dt); if (fabJob.needle && m && dist > m.r + 1.2) fabJob = { ...fabJob, needle: null, hits: 0 } }
        arrow.visible = !!m && !fabJob?.needle; if (m) arrow.position.set(m.x, 3.7 + Math.sin(performance.now() / 260) * 0.18, m.z); arrow.rotation.y += dt * 2
        const carry = !!fabJob && fabJob.step > 0 && !fabJob.needle
        if (carry && footMesh) { const on = (footMesh.children[0] ?? footMesh) as import('three').Object3D; if (partMesh.parent !== on) { on.add(partMesh); partMesh.position.set(0, 1.08, 0.46) } } else if (partMesh.parent) partMesh.removeFromParent()
        if (fabJob && fabJob.step <= 1) partMesh.material.color.set(0x9aa1a8)
        const pr = fabJob ? productOf(fabJob.p) : null, ui = fabJob && pr && want ? { icon: pr.icon, name: pr.name, text: STATION_NAME[want], step: fabJob.step + 1, steps: pr.steps.length, hits: fabJob.hits, need: fabJob.needle ? WORK[want]!.hits : 0, dist: Math.round(dist) } : null, k = JSON.stringify(ui)
        if (k !== fabKey) { fabKey = k; setFabUi(ui) }
        const n: Needle | null = jail ? jail.needle : csNeedle ?? museum?.nadel() ?? fabJob?.needle ?? null, el = barEl.current
        if (el) { el.style.opacity = n ? '1' : '0'; if (n) { const z = el.children[0] as HTMLElement, p = el.children[1] as HTMLElement; z.style.left = `${n.a * 100}%`; z.style.width = `${(n.b - n.a) * 100}%`; p.style.left = `${needleAt(n) * 100}%` } }
      }
      // ── Fahrendes Auto klauen: Tür auf, Fahrer raus, einsteigen ──
      /** Meldet den Mitspielern, dass man gerade einsteigt (null = abgebrochen) */
      const tellEntry = (e: Omit<Entry, 'u'> | null) => { if (online && ready) void ch?.send({ type: 'broadcast', event: 'en', payload: e ? packEntry({ ...e, u: online.userId }) : { u: online.userId, m: 'x' } }).catch(() => undefined) }
      interface JackT { /** Bauart und Farbe, damit andere das Auto sehen */ vk: string; mesh: import('three').Group; car: () => { x: number; z: number; h: number; v: number }; wid: number; color: string; ok: () => boolean; /** alles ausgezogen: Auto übernehmen (false = hat nicht geklappt) */ take: () => boolean; free: () => void; /** Mitspieler steigt selbst als Figur aus */ human?: boolean; /** nur einsteigen, niemand sitzt drin */ calm?: boolean; /** Beifahrerseite (−1), hintere Tür */ side?: 1 | -1; second?: boolean; /** mitfahren: `take` erledigt alles */ guest?: boolean }
      let jack: { n: JackT; t: number; rig: DoorRig | null; d: DoorDims; drv: import('three').Group | null; route: Array<{ x: number; z: number }>; walkS: number; hd: number; /** schon gemeldet */ told?: boolean } | null = null, hotCar = false
      /** Nach dem Aussteigen: die Tür fällt zu */
      let leaveDoor: { rig: DoorRig; mesh: import('three').Group; t: number; side?: 1 | -1 } | null = null
      const npcNear = (f: { x: number; z: number; y: number }) => (f.y > 1.5 ? null : nearestCar(f, npcs.filter((n) => !n.stop && n.car.v < 16).map((n) => ({ x: n.car.x, z: n.car.z, n })), 5.5)?.n ?? null)
      const startJack = (n: JackT) => {
        const f = foot as Walker | null; if (!f || jack) return
        if (leaveDoor) { leaveDoor.rig.drop(); leaveDoor = null }
        const side = n.side ?? 1, rig = openRig(THREE, n.mesh, false, side, !!n.second), c = n.car(), len = (n.mesh.userData.len as number | undefined) ?? 4.4, d: DoorDims = rig?.dims ?? { w: n.wid / 2, zf: 0.5, zb: -0.35, seat: { x: 0, y: 0.8, z: -0.15, top: 9 } }
        let drv0: import('three').Group | null = null
        if (!n.calm) { drv0 = rs.makeWalker(PED_COL[Math.floor(Math.random() * PED_COL.length)], '#334155', undefined, undefined, 'zivil', Math.floor(Math.random() * 900)); drv0.visible = false; scene.add(drv0); say(rig ? 'Raus aus dem Auto!' : 'Runter vom Motorrad!') }
        const route = routeSide(toCar(c, f.x, f.z), d, len, side)
        jack = { n, t: 0, rig, d, drv: drv0, route, walkS: Math.max(0.15, Math.min(1.3, routeLen(route) / 5.4)), hd: 0 }
      }
      const jackNpc = (n: Npc) => { n.stop = true; startJack({ vk: n.kind, mesh: n.mesh, car: () => n.car, wid: n.st.wid, color: n.color, ok: () => npcs.includes(n), free: () => { n.stop = false }, take: () => { removeNpc(n); car = { ...n.car, v: 0, y: 0, lvl: 0 }; setVehicle(n.kind, n.color, null, undefined, false); return true } }) }
      type CopCar = { x: number; z: number; v: number; pt?: Patrol; pb?: PBot; r?: Remote }
      /** Polizeiauto mit Fahrer in Reichweite: Streife, Verfolger oder ein Verfolger eines Mitspielers */
      const copNear = (f: { x: number; z: number; y: number }): CopCar | null => (f.y > 1.5 ? null : nearestCar(f, [
        ...patrols.filter((q) => q.sleep <= 0 && Math.abs(q.car.v) < 14).map((pt): CopCar => ({ x: pt.car.x, z: pt.car.z, v: pt.car.v, pt })),
        ...pbots.filter((q) => !q.w && !q.carGone && !isArmored(q.kind) && Math.abs(q.car.v) < 9 && (q.car.y ?? 0) < 2).map((pb): CopCar => ({ x: pb.car.x, z: pb.car.z, v: pb.car.v, pb })),
        ...[...remotes.values()].filter((q) => q.id.startsWith('pb-') && !q.wk && !q.rd && fresh(q) && q.mesh && PULLABLE(q.kind) && Math.abs(q.v) < 9).map((q): CopCar => ({ x: q.x, z: q.z, v: q.v, r: q })),
      ], 5.5))
      const jackCop = (q: CopCar) => {
        const { pt, pb, r } = q, mesh = pt?.mesh ?? pb?.mesh ?? r?.mesh; if (!mesh) return
        const cc = chaseCar('cop', false, true), kind = pb?.kind ?? r?.kind ?? cc.kind, color = pb?.color ?? r?.color ?? cc.color, c0 = pt?.car ?? pb?.car ?? { x: r!.x, z: r!.z, h: r!.h, v: 0 }
        startJack({ vk: kind, mesh, car: () => (pt?.car ?? pb?.car ?? { ...c0, v: 0 }), wid: kindDims(kind).wid, color, ok: () => (pt ? pt.sleep <= 0 : pb ? pbots.includes(pb) && !pb.carGone : remotes.has(r!.id)), free: () => undefined, take: () => {
          const at = pt?.car ?? pb?.car ?? c0
          if (pt) { pt.sleep = 60; pt.mesh.visible = false } else if (pb) { pb.carGone = true; scene.remove(pb.mesh); if (pb.wm) scene.remove(pb.wm); for (const m of pb.men ?? []) scene.remove(m.m); pbots = pbots.filter((o) => o !== pb) } else { copFar(r!.id, 'weg', 0); scene.remove(mesh); remotes.delete(r!.id) }
          car = { ...startCar(track, 0), x: at.x, z: at.z, h: at.h, v: 0, y: 0, lvl: 0 }; setVehicle(kind, color, null, undefined, true); if (!hunted()) startWanted('steal', 'Du hast ein Polizeiauto geklaut! Alle Streifen suchen dich.'); joinPatrols(at); return true
        } })
      }
      /** Polizisten, die jemand anderes steuert: Treffer oder Diebstahl geht an ihn */
      let wjagd: ReturnType<typeof makeWasserjagd> | null = null; cleanups.push(() => wjagd?.stop())
      const copFar = (id: string, a: 'hit' | 'weg', d: number) => { if (ready) void ch?.send({ type: 'broadcast', event: 'cp', payload: { id, a, d: Math.round(d) } }).catch(() => undefined) }
      const onCopFar = (p: Record<string, unknown>) => {
        const wk = String(p.id).endsWith('w'), pb = pbots.find((q) => q.id === (wk ? String(p.id).slice(0, -1) : p.id)); if (!pb) { if (p.a === 'hit') wjagd?.fern(String(p.id), Math.max(0, Math.min(150, Number(p.d) || 0))); return }
        if (p.a === 'weg') { pb.carGone = true; scene.remove(pb.mesh); if (!pb.w) { for (const m of pb.men ?? []) scene.remove(m.m); pbots = pbots.filter((q) => q !== pb) } say('Ein Mitspieler hat das Polizeiauto geklaut!'); return }
        const d = Math.max(0, Math.min(150, Number(p.d) || 0)), n = (hitCount.get(pb) ?? 0) + d; hitCount.set(pb, n)
        if (wk) { if (n >= 60) killCop(pb, false, false) } else if (!pb.carGone) { pb.car = { ...pb.car, dmg: Math.min(DMG_MAX, pb.car.dmg + d * shotTough(pb.kind)) }; if (n * shotTough(pb.kind) >= DMG_MAX) { if (pb.kind === 'heli' || pb.kind === 'tank') wreckBot(pb); else blowPbot(pb, false) } }
      }
      const jackRider = (m: import('three').Group, on: boolean) => { const q = m.userData.rider as import('three').Group | undefined; if (q && !jack?.rig) q.visible = on }
      const endJack = () => { if (!jack) return; tellEntry(null); jack.rig?.drop(); jackRider(jack.n.mesh, true); if (jack.drv) scene.remove(jack.drv); jack.n.free(); jack = null; footOrbit = 0; footMesh?.scale.setScalar(1) }
      const tickJack = (dt: number): boolean => {
        if (!jack) return false
        const f = foot as Walker | null; if (!f || footKo > 0 || rescue || !jack.n.ok()) { endJack(); return false }
        const j = jack, c = j.n.car(), calmly = !!j.n.calm, T = calmly ? ENTER : JACK
        if (!j.told && Math.abs(c.v) < 1.2) { j.told = true; tellEntry({ m: calmly ? 't' : 'j', k: j.n.vk, c: j.n.color, x: c.x, y: f.y, z: c.z, h: c.h, s: j.n.side ?? 1, a: j.n.second ? 1 : 0, r: j.route.map((p): [number, number] => [p.x, p.z]), e: !!j.drv && !j.n.human, o: j.t, w: j.walkS, b: j.n.wid }) }
        // Kamera schräg von hinten links: man sieht Tür und Einstieg
        footOrbit += ((calmly ? -0.42 * (j.n.side ?? 1) : -0.8) - footOrbit) * Math.min(1, dt * 4)
        // zu Ende gehen dauert je nach Weg; an der Tür geht es erst weiter, wenn das Auto steht
        if (j.t < T.walk) j.t = Math.min(T.walk, j.t + (dt * T.walk) / j.walkS); else if (Math.abs(c.v) < 1.2) j.t += dt
        const p = (calmly ? enterAt : jackAt)(j.t), l = p.walk < 1 ? alongRoute(j.route, p.walk) : flip(enterSpot(p, j.d), j.n.side ?? 1), at = besideCar(c, l.x, l.z)
        foot = { ...f, x: at.x, z: at.z, y: f.y, h: f.h + wrapA(c.h - f.h) * Math.min(1, dt * 5), vx: 0, vy: 0, vz: 0, stun: 0, inv: calmly ? f.inv : 1, sp: p.walk < 1 ? 5 : 0, ph: f.ph + dt * (p.walk < 1 ? 11 : 0) }
        j.rig?.set(p.door); if (p.door > 0.05 && !j.hd) { j.hd = 1; sfx('open') } else if (j.hd === 1 && p.enter > 0.9 && p.door < 0.25) { j.hd = 2; sfx('open') }
        if (!p.done) return true
        const px = j.drv?.position.x ?? 0, pz = j.drv?.position.z ?? 0, P = CITY.pitch
        // Fahrer rappelt sich auf und rennt weg, man selbst sitzt am Steuer
        j.rig?.drop(); j.drv?.scale.setScalar(1); jack = null; footOrbit = 0; footMesh?.scale.setScalar(1)
        if (j.n.guest) { j.n.take(); return true }
        if (calmly) { if (!j.n.take()) return false; myHp = f.hp; prevV = 0; prevDmg = car.dmg; burnT = 0; foot = null; if (footMesh) { scene.remove(footMesh); footMesh = null } myMesh.visible = true; return true }
        if (!j.drv) return false
        if (!j.n.take()) { scene.remove(j.drv); say('Der Fahrer hat sich gewehrt – das hat nicht geklappt.'); return false }
        if (j.n.human) scene.remove(j.drv); else peds.push({ w: { ...newWalker(px, pz, j.drv.rotation.y, 0), stun: 1.3 }, m: j.drv, ax: 0, lane: Math.round(px / P) * P + 13, dir: 1, st: 'flee', t: 16, hp: 30, cd: 0 })
        myHp = f.hp; prevV = 0; prevDmg = car.dmg; burnT = 0; foot = null; if (footMesh) { scene.remove(footMesh); footMesh = null } myMesh.visible = true
        hotCar = true; starCd = 0; addStar(1); say(j.rig ? 'Das Auto gehört jetzt dir. Fahr los – oder verkauf es beim Hehler!' : 'Das Motorrad gehört jetzt dir. Fahr los – oder verkauf es beim Hehler!'); if (!quest && !userNav) setRoute(HEHLER.stand)
        return true
      }
      // Mitspieler und Bots aus dem Auto ziehen: Anfrage „jk“, das Opfer steigt aus und bestätigt mit „jo“ – erst dann bekommt man das Auto
      const PULLABLE = (k: string) => !isArmored(k) && !isBoat(k) && !isBicycle(k) && !['heli', 'tank', 'quad', 'ski', 'swatman', 'horse'].includes(k)
      let pullId = '', pullOk = false, pulledAt = -1e9
      const pullNear = (f: { x: number; z: number; y: number }): Remote | null => {
        if (f.y > 60 || jack) return null
        return nearestCar(f, [...remotes.values()].filter((q) => !q.wk && !q.rd && !q.hd && !/^(pb-|pk-|sw-)/.test(q.id) && fresh(q) && Math.abs((q.yy ?? 0) - f.y) < 1.5 && (q.lv ?? 0) === 0 && Math.abs(q.v) < 8 && PULLABLE(q.kind)).map((q) => ({ x: q.x, z: q.z, q })), 5)?.q ?? null
      }
      const pullOut = (f: Walker) => {
        const q = pullNear(f); if (!q?.mesh || !online) return
        if (inPark(q.x, q.z)) { say('Im Park sind alle sicher.'); return }
        pullId = q.id; pullOk = false
        const c0 = { x: q.x, z: q.z, h: q.h, v: 0 }, info = { kind: q.kind, color: q.color, mesh: q.mesh }
        startJack({ vk: q.kind, mesh: q.mesh, car: () => c0, wid: kindDims(q.kind).wid, color: q.color, human: true, ok: () => pullOk || (remotes.has(q.id) && !q.wk && Math.hypot(q.x - c0.x, q.z - c0.z) < 9), free: () => { pullId = '' }, take: () => { const ok = pullOk; pullId = ''; if (!ok) return false; car = { ...startCar(track, 0), x: c0.x, z: c0.z, h: c0.h, v: 0, y: 0, lvl: 0 }; if (info.mesh !== q.mesh) scene.remove(info.mesh); setVehicle(info.kind, info.color, null, undefined, false); return true } })
        window.setTimeout(() => { if (!dead && pullId === q.id) void ch?.send({ type: 'broadcast', event: 'jk', payload: { to: q.id, by: online.userId } }).catch(() => undefined) }, 700)
      }
      /** Jemand zieht mich aus dem Auto */
      pulledRef.current = (by) => {
        const r0 = remotes.get(by), nowT = performance.now()
        if (!r0 || !r0.wk || foot || ride || !PULLABLE(eff.kind) || nowT - pulledAt < 12000 || Math.abs(car.v) > 11 || Math.hypot(r0.x - car.x, r0.z - car.z) > 12 || inPark(car.x, car.z)) return
        pulledAt = nowT; foot = { ...exitFromCar({ ...car, v: 0, wid: myStats.wid }, 1, myHp), stun: 1.4, inv: 1.5 }; if (footMesh) scene.remove(footMesh); makeFootMesh(); myMesh.visible = false; footKo = 0; hotCar = false
        void ch?.send({ type: 'broadcast', event: 'jo', payload: { to: by, by: online?.userId } }).catch(() => undefined)
        say(`${r0.name} hat dich aus dem Auto gezogen!`)
      }
      pullAckRef.current = (from) => { if (from === pullId) pullOk = true }
      const now0 = () => performance.now()
      cleanups.push(() => endJack())
      /** Nach dem Zeichnen der Autos: Figur und Fahrer an Tür und Sitz ausrichten */
      const jackPose = (dt: number, now: number) => {
        if (!footMesh || !foot) return
        if (partMesh.parent) { const u = footMesh.userData as Record<string, import('three').Group>; if (u.armL) { u.armL.rotation.x = u.armR.rotation.x = -0.95; if (u.elbowL) u.elbowL.rotation.x = u.elbowR.rotation.x = -0.55 } }
        if (leaveDoor) {
          const q = leaveDoor; q.t += dt; const e = Math.max(0, 1 - q.t / 0.5)
          q.rig.set(q.t < 0.5 ? 1 : Math.max(0, 1 - (q.t - 0.5) / 0.3))
          if (e > 0 && foot.stun <= 0) { const d = q.rig.dims, l = toCar({ x: q.mesh.position.x, z: q.mesh.position.z, h: q.mesh.rotation.y }, foot.x, foot.z), k = e * e * (3 - 2 * e); poseEntry(footMesh, q.mesh, { x: l.x + (d.seat.x * (q.side ?? 1) - l.x) * k, z: l.z + (d.seat.z - l.z) * k, h: wrapA(foot.h - q.mesh.rotation.y) * (1 - k), sit: k }, d, { ground: footMesh.position.y }) } else footMesh.scale.setScalar(1)
          if (q.t > 0.8) { q.rig.drop(); leaveDoor = null; sfx('open') }
        }
        boardPose(now)
        if (rear) { poseRear(footMesh, rear.mesh, rearAt(rear.t, rear.route, rear.seat), foot.ph, footMesh.position.y); if (egoOn) footMesh.visible = false }
        if (!jack) return
        const j = jack, p = (j.n.calm ? enterAt : jackAt)(j.t), gy = footMesh.position.y
        if (p.walk < 1) { const l = alongRoute(j.route, p.walk); footMesh.rotation.y = j.n.car().h + l.h; if (p.reach > 0) poseEntry(footMesh, j.n.mesh, { x: l.x, z: l.z, h: l.h, sit: 0 }, j.d, { ground: gy, ph: foot.ph, sp: 5 * (1 - p.reach), reach: p.reach }) }
        else poseEntry(footMesh, j.n.mesh, flip(enterSpot(p, j.d), j.n.side ?? 1), j.d, { ground: gy, ph: foot.ph, sp: p.pull > 0 && p.pull < 1 ? 1.5 : 0, reach: p.reach, grab: p.grab })
        if (!j.drv) return
        j.drv.visible = p.door > 0.04 || p.pull >= 0; jackRider(j.n.mesh, !j.drv.visible)
        const q = driverSpot(p.pull, j.d), at = besideCar(j.n.car(), q.x, q.z)
        poseEntry(j.drv, j.n.mesh, q, j.d, { ground: feetY(at.x, at.z, 0), ph: now / 90, sp: p.pull > 0.3 && p.pull < 0.8 ? 3 : 0, struggle: p.grab && p.pull < 0.75 ? 1 : 0, fall: q.fall })
      }
      cleanups.push(() => leaveDoor?.rig.drop())
      // ── Aufträge: Toni wartet an der Straße, gelbe Markierungen zeigen das Ziel ──
      let csPaid = false, quest: QuestRun | null = null, questKey = '', skiDone: number | null = null, payAt = 0, wasLoot = { bank: 0, jewel: 0 }
      const placeCache = new Map<PlaceKey, { x: number; z: number }>()
      const placeOf = (k: PlaceKey): { x: number; z: number } => {
        if (k === 'marine') return { x: 757, z: -601 }
        if (k === 'grube') return { x: 254, z: 1432 }
        if (k === 'fischerhafen') return { x: KAPITAEN.x - 2, z: KAPITAEN.z }
        if (k === 'feuerwache' || k === 'krankenhaus') { const o = (k === 'feuerwache' ? FIRE : HOSPITAL).lot; return { x: (o.x0 + o.x1) / 2, z: (o.z0 + o.z1) / 2 } }
        if (k === 'stadthafen') return { x: PIET.x, z: PIET.z + 1 }
        if (k === 'frachthafen') return { x: MEISTERIN.x, z: MEISTERIN.z - 1.5 }
        if (k === 'hehler') return quest && stepOf(quest)?.t === 'heist' ? (csN ? HEHLER.land : HEHLER.table) : { x: HEHLER.stand.x, z: HEHLER.stand.z - 8 }
        const c0 = placeCache.get(k); if (c0) return c0
        const [i0, j0, walk] = ({ toni: [0, -1, 1], garage: [-3, 2, 0], a: [2, 2, 0], b: [-2, -3, 0], c: [3, -2, 0], hafen: [4, 0, 0], hehler: [3, -3, 0], marine: [0, 0, 0], stadthafen: [0, 0, 0], frachthafen: [0, 0, 0], grube: [0, 0, 0], fischerhafen: [0, 0, 0], feuerwache: [0, 0, 0], krankenhaus: [0, 0, 0] } as Record<PlaceKey, [number, number, number]>)[k], P = CITY.pitch, K = CITY.K - 1
        let best = { x: 0, z: 0 }, bd = 1e9
        for (let i = -K; i <= K; i++) for (let j = -K; j <= K; j++) {
          const d = Math.abs(i - i0) + Math.abs(j - j0); if (d >= bd) continue
          const x = i * P + (walk ? 12.9 : 6), z = j * P + (walk ? 24 : 26)
          if (npcRoad(x, z) && npcRoad(i * P, z) && (walk || npcRoad(i * P, j * P))) { bd = d; best = { x, z } }
        }
        placeCache.set(k, best); return best
      }
      const mark = (() => {
        const g = new THREE.Group(), cv = document.createElement('canvas'); cv.width = 4; cv.height = 64; const c = cv.getContext('2d')
        if (c) { const gr = c.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,205,60,0)'); gr.addColorStop(1, 'rgba(255,205,60,.85)'); c.fillStyle = gr; c.fillRect(0, 0, 4, 64) }
        const m = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }), cy = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40, 1, true), m); cy.position.y = 0.5; g.add(cy)
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 60, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffcd3c, transparent: true, opacity: 0.22, depthWrite: false, fog: false })); beam.position.y = 30; g.add(beam); g.userData.cy = cy; g.userData.beam = beam; g.visible = false
        if (isCity) { scene.add(g); cleanups.push(() => { scene.remove(g) }) }
        return g
      })()
      const toniM = isCity ? rs.makeWalker('#2b2f36', '#15181d', 'Toni', undefined, 'zivil', 77) : null
      if (toniM) { const p = placeOf('toni'); toniM.position.set(p.x, 0, p.z); toniM.rotation.y = -Math.PI / 2; poseWalker(toniM, 0, 0, 0, false); scene.add(toniM); cleanups.push(() => { scene.remove(toniM) }) }
      /** auf See erledigte Aufträge (für die Auftragsliste) */
      const meerFertig = new Set<string>(), silvFertig = new Set<string>()
      const questTarget = (): { x: number; z: number } | null => {
        const t = quest ? targetOf(stepOf(quest)) : null; if (!t) return null
        if (t.place) return placeOf(t.place)
        const p = quest?.id === 'silvester' && silv ? silv.laden() : pois().find((q) => q.kind === t.poi); return p ? { x: p.x + p.nx * 2, z: p.z + p.nz * 2 } : null
      }
      const istRetter = (k: string): k is RetterJob => RETTER_JOBS.some((q) => q.k === k)
      const questStart = () => { quest = null; robbed.clear(); skiDone = null; busted = false; wasLoot = { bank: 0, jewel: 0 }; hotCar = false; csPaid = false; silvFertig.clear() }
      questRef.current = (id) => {
        if (!id) { if (quest?.id === 'casino') lsSet('vt-race-offer', 'aus'); if (quest) say('Auftrag abgebrochen.'); quest = null; navPt.current = userNav; setRoute(userNav); return }
        if (jail) { say('Im Gefängnis gibt es keine Aufträge.'); return }
        if (hunted() || stars > 0) { say('Häng erst die Polizei ab, dann gibt es Arbeit.'); return }
        questStart(); quest = startQuest(id); questNav(); sfx('open'); const q = questOf(id); if (q) say(`${q.title}: ${stepOf(quest)?.text}.`)
      }
      const questNav = () => { const t = questTarget(); if (!userNav) { navPt.current = t; setRoute(t) } }
      const questPay = (tries = 0) => {
        if (!online) return
        window.setTimeout(() => { if (dead) return; void raceAtmPay().then((r) => { if (dead) return; if (!r.coins) { if (tries < 3) { payAt = now0() + 21000; questPay(tries + 1) } return } say(`Tonis Lohn: +${r.coins} Coins!`); if (r.koins !== null) walletRef.current?.setBalance(r.koins) }).catch(() => undefined) }, Math.max(tries ? 21000 : 1500, payAt - now0()))
      }
      const tickQuests = (dt: number) => {
        recTick(); tickRearShow(dt); tickPrison(replay ? 0 : dt); tickRob(dt); tickErase(dt); tickFab(dt); tickHehler(dt); tickCasino(dt); museum?.tick(replay ? 0 : dt); tickGold(dt); tickTable(dt); tickTuner(dt); tickBad(dt); tickZwei(dt); tickOffer(dt); tickHub(); tickCash()
        const p = foot ?? car, tgt = questTarget(), tp = placeOf('toni'), show = tgt ?? (quest ? null : Math.hypot(tp.x - p.x, tp.z - p.z) < 160 ? tp : null)
        mark.visible = !!show && p.y! < 900
        if (show) { const poi = !!quest && !targetOf(stepOf(quest))?.place, R = poi ? 1.6 : quest ? 4 : 1.3; mark.position.set(show.x, feetY(show.x, show.z, 0) + 0.03, show.z); (mark.userData.cy as import('three').Mesh).scale.set(R, 1.5 + Math.sin(now0() / 320) * 0.2, R); (mark.userData.beam as import('three').Mesh).visible = Math.hypot(show.x - p.x, show.z - p.z) > 25 }
        if (toniM) { toniM.visible = Math.hypot(tp.x - p.x, tp.z - p.z) < 170; if (toniM.visible) { const d = Math.hypot(tp.x - p.x, tp.z - p.z); if (d < 12) toniM.rotation.y += wrapA(Math.atan2(p.x - tp.x, p.z - tp.z) - toniM.rotation.y) * Math.min(1, dt * 5); poseWalker(toniM, now0() / 900, 0.12, 0, false) } }
        if (foot && hotCar) { hotCar = false; if (!quest && !userNav && !cs) setRoute(null) }
        if (lootN) wasLoot = { bank: chase?.heist ? lootN : wasLoot.bank, jewel: chase?.extra === 'jewel' ? lootN : wasLoot.jewel }
        if (!quest) { busted = false; if (questKey) { questKey = ''; setQuestUi(null) } return }
        const q = questStep(quest, { x: p.x, z: p.z, place: placeOf, hot: hotCar && !foot, robbed, loot: wasLoot, need: LOOT_MIN, hunted: hunted(), stars, busted, ko: footKo > 0 || !!rescue, ski: skiDone, heist: { on: !!cs, card: !!cs?.card, loot: csN, done: csPaid }, museum: museum?.auftrag(), meer: meerFertig, silvester: silvFertig }, dt), def = questOf(quest.id)!
        quest = q.r; busted = false; skiDone = null
        { const st = stepOf(quest); if (st?.t === 'meer' && st.on !== 'erz' && meer && !meer.im() && foot && !q.ev && (st.on === 'stille' ? Math.hypot(p.x - KAPITAEN.x, p.z - KAPITAEN.z) < 7 : st.on === 'lotse' || st.on === 'schmuggel' ? Math.hypot(p.x - MEISTERIN.x, p.z - MEISTERIN.z) < 9 : Math.hypot(p.x - 757, p.z + 601) < 14)) { meerFertig.delete(st.on); if (st.on !== 'insel' && st.on !== 'schatz' && st.on !== 'floss' && !istRetter(st.on)) meer.starte(st.on) } else if (st?.t === 'meer' && st.on === 'erz' && q.ev) meerFertig.delete('erz')
          if (st?.t === 'meer' && retter && !retter.im() && !q.ev && istRetter(st.on)) { const o = placeOf(RETTER_JOBS.find((x) => x.k === st.on)!.d === 'f' ? 'feuerwache' : 'krankenhaus'); if (Math.hypot(p.x - o.x, p.z - o.z) < 14) { meerFertig.delete(st.on); retterStart(st.on) } }
          if (st?.t === 'meer' && insel && !insel.im() && foot && !q.ev && (st.on === 'insel' || st.on === 'schatz' || st.on === 'floss') && Math.hypot(p.x - PIET.x, p.z - PIET.z) < 9) { meerFertig.delete(st.on); insel.starte(st.on) } }
        if (q.ev?.ev === 'fail') { quest = null; sfx('jam'); say(`Auftrag gescheitert: ${q.ev.why}`); navPt.current = userNav; setRoute(userNav) }
        else if (q.ev?.ev === 'done') { quest = null; sfx('pick'); setQuestDone(addDone(def.id)); say(`Auftrag „${def.title}“ geschafft!`); navPt.current = userNav; setRoute(userNav); questPay() }
        else if (q.ev?.ev === 'step') { sfx('pick'); say(`${stepOf(quest)?.text}.`); questNav() }
        if (!quest) return
        const t = questTarget(), ui: QuestUi = { id: quest.id, title: def.title, icon: def.icon, text: robbery ? `Geld einpacken: ${Math.round((robbery.t / ROB_S) * 100)} %` : stepOf(quest)?.text ?? '', step: quest.i + 1, steps: def.steps.length, left: quest.left === null ? null : Math.ceil(quest.left), dist: t ? Math.round(Math.hypot(t.x - p.x, t.z - p.z) / 5) * 5 : null }, k = JSON.stringify(ui)
        if (k !== questKey) { questKey = k; setQuestUi(ui) }
      }
      /** Raubzüge, die auch ohne Sterne laufen (Beute und Auszahlung hängen daran) */
      const THEFTS = new Set(['jewel', 'konvoi', 'casino', 'museum', 'laden', 'ausbruch', 'steal', 'armory'])
      const startWanted = (extra: string, text: string) => {
        if (!online || ride || dead) return
        if (noStar()) { if (!THEFTS.has(extra)) return; text = 'Alarm! Dich verfolgt aber niemand – pack alles ein und geh.' }
        // laufende Jagd: nur als Polizist (Dienst) zählt eine eigene Straftat – dann wechselt man die Seite; beendete Jagd wird ersetzt
        if (chase && !chase.over) { if (myRole !== 'cop') return; chase = null; dutyChase = false }
        else if (chase) chase = null
        const id = `${extra}-${online.userId}-${Date.now()}`
        const dc = dutyCops()
        if (dc.length) { const msg = { t: 'go', id, bandits: [online.userId], cops: dc, bots: 4, from: online.userId, ex: extra }; for (const dl of [0, 600, 1500]) window.setTimeout(() => { if (!dead) sendCh(msg) }, dl) }
        startChase(id, [online.userId], dc, 4, online.userId, 'bandit', false, extra)
        say(text)
      }
      /** Die Streife, die einen gesehen hat, nimmt selbst die Verfolgung auf (statt nur Verstärkung von der Wache) */
      const pursue = (pt: Patrol) => {
        const c = chase
        if (!c || c.over || c.from !== online?.userId || myRole !== 'bandit' || pt.sleep > 0) return
        const pb = mkPbot(40 + pt.id, false); pb.car = { ...pt.car, dmg: 0 }; pbots.push(pb); copsHere = true
        pt.sleep = 45; pt.mesh.visible = false
      }
      /** Polizeiautos (Jäger und Streifen) stehen nie ineinander: Überlappung wird sanft und ohne Schwung aufgelöst, statt dass beide wegfliegen */
      const copsApart = (dt: number) => {
        const l: Array<{ car: Car }> = [...pbots.filter((q) => !q.carGone && (q.car.y ?? 0) < 6), ...patrols.filter((q) => q.sleep <= 0)]
        for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
          const a = l[i], b = l[j]; if ((a.car.lvl ?? 0) !== (b.car.lvl ?? 0)) continue
          let dx = b.car.x - a.car.x, dz = b.car.z - a.car.z, d = Math.hypot(dx, dz); if (d > 5) continue; if (d < 0.05) { dx = Math.cos(a.car.h); dz = -Math.sin(a.car.h); d = 1 }
          const f = Math.abs(dx * Math.sin(a.car.h) + dz * Math.cos(a.car.h)) / d, need = 2.5 + 2.4 * f; if (d >= need) continue
          const p = Math.min(5 * dt, (need - d) / 2) / d, free = (x: number, z: number) => !buildingAt(x, z)
          if (free(a.car.x - dx * p, a.car.z - dz * p)) a.car = { ...a.car, x: a.car.x - dx * p, z: a.car.z - dz * p }; if (free(b.car.x + dx * p, b.car.z + dz * p)) b.car = { ...b.car, x: b.car.x + dx * p, z: b.car.z + dz * p }
        }
      }
      const glass = makeGlass(THREE, scene); cleanups.push(() => glass.dispose())
      let wheelT = 0
      /** Wheelie im Sichtfeld einer Streife: sie fährt einem sofort hinterher */
      const tickWheelieCops = (dt: number) => {
        wheelT = wl.a > 0.3 && !foot && !ride ? wheelT + dt : 0
        if (wheelT < 0.35 || !online || myRole === 'cop' || (chase && !chase.over) || (car.lvl ?? 0) !== 0 || inPark(car.x, car.z)) return
        const pt = patrols.find((q) => q.sleep <= 0 && (q.car.lvl ?? 0) === 0 && Math.abs((q.car.y ?? 0) - (car.y ?? 0)) < 5 && inSight(q.car, car) && clearLine(q.car.x, q.car.z, car.x, car.z))
        if (!pt) return
        wheelT = -3; startWanted('wheelie', 'Eine Streife hat deinen Wheelie gesehen – sie ist hinter dir her!'); pursue(pt)
      }
      /** Auf eine Streife geschossen: sie nimmt sofort die Verfolgung auf; explodiert sie, gibt es zwei Sterne */
      const shotPatrol = (pt: Patrol, dmg: number) => {
        if (pt.sleep > 0) return
        pt.car = { ...pt.car, dmg: Math.min(DMG_MAX, pt.car.dmg + dmg) }
        if (pt.car.dmg >= DMG_MAX) { pt.sleep = 45; pt.mesh.visible = false; autoKnall(pt.car.x, (pt.car.y ?? 0) + 0.8, pt.car.z, 1.2, true); starCd = 0; addStar(2); if (!hunted()) startWanted('shot', 'Streifenwagen zerstört! Die Polizei jagt dich.'); else say('Streifenwagen zerstört!'); joinPatrols(pt.car); return }
        if (hunted()) return
        const d = pt.car.dmg; starCd = 0; addStar(1); startWanted('shot', 'Du hast auf eine Streife geschossen! Sie ist hinter dir her.'); pursue(pt); const pb = pbots[pbots.length - 1]; if (pb && pt.sleep > 0) pbShot.set(pb, d)
        joinPatrols(pt.car)
      }
      /** Alle Streifen in Sichtweite machen mit */
      const joinPatrols = (at: { x: number; z: number }) => { for (const q of patrols) if (q.sleep <= 0 && Math.hypot(q.car.x - at.x, q.car.z - at.z) < 110) pursue(q) }
      /** Schaden, den ich einem Streifenwagen zugefügt habe (eigene Unfälle der Polizei zählen nicht) */
      const pbShot = new WeakMap<object, number>()
      const ramPatrol = (pt: Patrol) => { if (noStar()) return; pt.sleep = 45; startWanted('ram', 'Du hast einen Streifenwagen gerammt! Die Polizei verfolgt dich – häng sie ab!') }
      /** Passanten: laufen auf den Gehwegen (nur bei mir), sterben beim Überfahren, kämpfen zurück oder fliehen, wenn man sie schlägt */
      interface Ped { w: Walker; m: import('three').Group; ax: 0 | 1; lane: number; dir: number; st: 'walk' | 'flee' | 'fight' | 'dead'; t: number; hp: number; cd: number; keep?: boolean }
      const peds: Ped[] = []
      let pedHurt = 0
      const PED_COL = ['#ef4444', '#22c55e', '#f59e0b', '#a855f7', '#06b6d4', '#f472b6', '#84cc16', '#94a3b8', '#fb923c']
      const pedGoal = (pd: Ped) => { const L = CITY.half - 20; return pd.ax === 0 ? { x: pd.lane, z: Math.max(-L, Math.min(L, pd.w.z + pd.dir * 70)) } : { x: Math.max(-L, Math.min(L, pd.w.x + pd.dir * 70)), z: pd.lane } }
      const spawnPed = (px: number, pz: number): Ped | undefined => {
        const P = CITY.pitch, L = CITY.half - 20, ax = Math.random() < 0.5 ? 0 : 1
        const node = Math.round((ax === 0 ? px : pz) / P) + Math.floor(Math.random() * 3) - 1
        const lane = node * P + (Math.random() < 0.5 ? -13 : 13)
        const along = (ax === 0 ? pz : px) + (Math.random() - 0.5) * 230
        if (Math.abs(lane) > L || Math.abs(along) > L) return
        const x = ax === 0 ? lane : along, z = ax === 0 ? along : lane
        if (Math.hypot(x - px, z - pz) < 25 || buildingAt(x, z) || inLakeArea(x, z, -6)) return
        const m = rs.makeWalker(PED_COL[Math.floor(Math.random() * PED_COL.length)], ['#1f2937', '#334155', '#4b3b2a', '#1e3a5f', '#6b7280'][Math.floor(Math.random() * 5)], undefined, undefined, 'zivil', Math.floor(Math.random() * 900)); scene.add(m)
        const np: Ped = { w: newWalker(x, z, 0, 0), m, ax: ax as 0 | 1, lane, dir: Math.random() < 0.5 ? -1 : 1, st: 'walk', t: 0, hp: 30, cd: 0 }
        peds.push(np)
        return np
      }
      const killPed = (pd: Ped) => {
        if (pd.st === 'dead') return
        pd.st = 'dead'; pd.t = 6; pd.hp = 0
        umhauen(pd.m, pd.w); pd.t = 14
        if (stars < 2) addStar(1)
        say('Passant getötet!')
        if (stars >= 2 && !chase) startWanted('ped', 'Zeugen haben die Polizei gerufen – hau ab und versteck dich!')
      }
      const punchPed = (w0: Walker, d: number): boolean => {
        for (const pd of peds) {
          if (pd.st === 'dead') continue
          const dx = pd.w.x - w0.x, dz = pd.w.z - w0.z
          if (Math.hypot(dx, dz) > 2.6 || Math.abs(pd.w.y - w0.y) > 2) continue
          let da = Math.atan2(dx, dz) - w0.h; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2
          if (Math.abs(da) > 1.2) continue
          pd.hp -= d; pd.w = { ...pd.w, vx: pd.w.vx + Math.sin(w0.h) * 5, vz: pd.w.vz + Math.cos(w0.h) * 5 }
          if (pd.hp <= 0) killPed(pd)
          else { pd.st = Math.random() < 0.5 ? 'fight' : 'flee'; pd.t = 10 }
          return true
        }
        return false
      }
      const tickPeds = (dt: number, nowT: number) => {
        if (!isCity) return
        const me = foot ?? car
        if (peds.filter((q) => q.st !== 'dead').length < 16 && Math.random() < 0.3) spawnPed(me.x, me.z)
        for (const pd of [...peds]) {
          if (pd.st === 'dead') { pd.t -= dt; if (pd.t <= 0) { scene.remove(pd.m); peds.splice(peds.indexOf(pd), 1) } continue }
          const d = Math.hypot(pd.w.x - me.x, pd.w.z - me.z)
          if ((d > 170 && !pd.keep) || inLakeArea(pd.w.x, pd.w.z, -1)) { scene.remove(pd.m); peds.splice(peds.indexOf(pd), 1); continue }
          // überfahren
          if (!foot && !ride && Math.abs(car.v) > 3 && d < 8 && Math.abs((car.y ?? 0) - pd.w.y) < 2.5) {
            const dx = pd.w.x - car.x, dz = pd.w.z - car.z
            const lon = dx * Math.sin(car.h) + dz * Math.cos(car.h), lat = dx * Math.cos(car.h) - dz * Math.sin(car.h)
            if (Math.abs(lon) < myStats.len / 2 + 0.5 && Math.abs(lat) < myStats.wid / 2 + 0.5) { killPed(pd); continue }
          }
          pd.t -= dt; pd.cd -= dt
          let goal = pedGoal(pd), run = false
          if (pd.st === 'fight' && foot && !rescue && footKo <= 0 && pd.t > 0) {
            goal = { x: foot.x, z: foot.z }; run = true
            if (d < 1.8 && pd.cd <= 0 && Math.abs(foot.y - pd.w.y) < 2) { pd.cd = 1.1; pedHurt += 5; say('Ein Passant schlägt dich!') }
          } else if (pd.st === 'flee' && pd.t > 0) { goal = { x: pd.w.x + (pd.w.x - me.x) * 3, z: pd.w.z + (pd.w.z - me.z) * 3 }; run = true }
          else if (pd.st !== 'walk') pd.st = 'walk'
          else if (Math.hypot(goal.x - pd.w.x, goal.z - pd.w.z) < 4) pd.dir = Math.random() < 0.7 ? -pd.dir : pd.dir
          let dh = Math.atan2(goal.x - pd.w.x, goal.z - pd.w.z) - pd.w.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2
          pd.w = stepWalker(pd.w, { fwd: Math.abs(dh) < 1.3 && !(pd.st === 'fight' && d < 1.4), back: false, left: dh > 0.12, right: dh < -0.12, run }, dt)
          pd.m.position.set(pd.w.x, feetY(pd.w.x, pd.w.z, pd.w.y), pd.w.z); pd.m.rotation.y = pd.w.h
          poseWalker(pd.m, pd.w.ph, pd.w.sp, pd.w.stun, false)
        }
        void nowT
      }
      cleanups.push(() => { for (const pd of peds) scene.remove(pd.m) })
      /** Armee-Gelände: Fahrzeuge zum Klauen, Wachen (greifen nur an, was sie sehen), Schutzwesten; ab 4 Sternen rückt die Armee an (Hubschrauber + Panzer) */
      const armyGone = new Map<number, number>()
      const rpgCd = new Map<object, number>()
      const armyMeshes: Array<import('three').Group | undefined> = []
      interface Soldier { w: Walker; m: import('three').Group; wp: number; g: Guard; /** Blickrichtung (unabhängig vom Laufen) */ fh: number; dead: number }
      let armyAlarm: { x: number; z: number; t: number } | null = null
      const soldiers: Soldier[] = []
      if (isCity) {
        ARMY.vehicles.forEach((v, i) => { const m = rs.makeCar(v.kind, '#4d5d3a', '', false); m.position.set(v.x, 0.31, v.z); m.rotation.y = v.h; scene.add(m); armyMeshes[i] = m })
        const mkSoldier = (x: number, z: number, i: number, post: boolean) => { const m = rs.makeWalker('#4d5d3a', '#3f4f2f', undefined, undefined, 'soldat', 40 + i); addGear(THREE, m, 16); m.position.set(x, 0, z); m.rotation.y = Math.PI; scene.add(m); soldiers.push({ w: newWalker(x, z, Math.PI, 0), m, wp: (i + 1) % ARMY.patrol.length, g: newGuard(post), fh: Math.PI, dead: 0 }) }
        for (let i = 0; i < 6; i++) { const P = ARMY.patrol[i % ARMY.patrol.length]; mkSoldier(P.x + i, P.z, i, false) }
        // zwei Posten am Tor
        for (const sx of [-1, 1]) mkSoldier(ARMY.cx + sx * (ARMY.gate + 2), ARMY.cz - ARMY.half + 3, 7 + sx, true)
        cleanups.push(() => { for (const m of armyMeshes) if (m) scene.remove(m); for (const q of soldiers) scene.remove(q.m) })
      }
      let tempVest = false
      const takeVest = () => {
        if (gearRef.current.vest) { say('Du trägst schon eine Schutzweste.'); return }
        tempVest = true; applyGear({ ...gearRef.current, vest: true }); say('Schutzweste genommen – sie hält bis zu deinem nächsten Tod.')
      }
      const killSoldier = (q: Soldier) => {
        if (q.dead > 0) return
        q.dead = 25; umhauen(q.m, q.w)
        addStar(1); say('Soldat ausgeschaltet!')
      }
      const tickSoldiers = (dt: number) => {
        if (!soldiers.length) return
        const me = foot ?? car, my = foot ? foot.y : (car.y ?? 0)
        if (Math.hypot(me.x - ARMY.cx, me.z - ARMY.cz) > 300) return
        for (const q of soldiers) {
          if (q.dead > 0) { q.dead -= dt; if (q.dead <= 0) { const P = q.g.post ? q.w : ARMY.patrol[q.wp]; q.w = newWalker(P.x, P.z, 0, 0); aufstehen(q.m); q.g = newGuard(q.g.post) } continue }
          const d = Math.hypot(me.x - q.w.x, me.z - q.w.z), dv = wrapA(Math.atan2(me.x - q.w.x, me.z - q.w.z) - q.fh)
          const inBase = Math.abs(me.x - ARMY.cx) < ARMY.half + 0.5 && Math.abs(me.z - ARMY.cz) < ARMY.half + 0.5
          if (inBase && performance.now() - lastShot < 400) armyAlarm = { x: me.x, z: me.z, t: performance.now() }
          const sees = inBase && d < 60 && Math.abs(dv) < (q.g.mode === 'streife' ? 1.15 : 1.9) && my - q.w.y < 60 && clearLine(q.w.x, q.w.z, me.x, me.z) && !shotBlocked(q.w.x, q.w.y + 1.3, q.w.z, me.x, my + 1.1, me.z)
          const th = thinkGuard(q.g, q.w, { d, sees, x: me.x, z: me.z, alarm: armyAlarm && performance.now() - armyAlarm.t < 1500 ? armyAlarm : null }, dt); q.g = th.g
          if (th.m.call) { if (!armyAlarm || performance.now() - armyAlarm.t > 12000) say('Halt, Militärgelände! Die Wachen haben dich entdeckt.'); armyAlarm = { x: me.x, z: me.z, t: performance.now() } }
          if (th.m.fire) {
            const hit = Math.random() < 0.2 - Math.min(0.1, d * 0.002), sp = () => (hit ? 0 : (Math.random() - 0.5) * 2.6)
            tracer(q.w.x + Math.sin(q.fh) * 0.8, q.w.y + 1.35, q.w.z + Math.cos(q.fh) * 0.8, me.x + sp(), my + 1.1 + sp() * 0.3, me.z + sp())
            if (hit) hurtByShot(3, !!foot, true)
          }
          // jeder dritte Soldat trägt eine Panzerfaust und feuert auf Fahrzeuge
          if (sees && !foot && soldiers.indexOf(q) % 3 === 0 && d > 14) {
            const cd = (rpgCd.get(q) ?? 3) - dt
            if (cd <= 0) {
              rpgCd.set(q, 7)
              launchRocket(q.w.x, q.w.y + 1.4, q.w.z, me.x - q.w.x, 0.15, me.z - q.w.z, false, () => { const m2 = foot ?? car; return { x: m2.x, y: (foot ? foot.y : (car.y ?? 0)) + 1.2, z: m2.z } }, 38, 1.1)
              say('Panzerfaust! Weich aus!')
            } else rpgCd.set(q, cd)
          }
          let to = th.m.to
          if (q.g.mode === 'streife' && !q.g.post) { const P = ARMY.patrol[q.wp]; if (Math.hypot(P.x - q.w.x, P.z - q.w.z) < 2) q.wp = (q.wp + 1) % ARMY.patrol.length; to = P }
          const go = to ? Math.atan2(to.x - q.w.x, to.z - q.w.z) : q.w.h, turn = wrapA(go - q.w.h)
          q.w = stepWalker({ ...q.w, h: q.w.h + turn * Math.min(1, dt * 7) }, { fwd: !!to && Math.abs(turn) < 1.2, back: false, left: false, right: false, run: th.m.run }, dt)
          const look = th.m.face ? Math.atan2(th.m.face.x - q.w.x, th.m.face.z - q.w.z) : q.g.post ? Math.PI + Math.sin(performance.now() / 2600 + q.wp) * 0.7 : q.w.h
          q.fh += wrapA(look - q.fh) * Math.min(1, dt * 7)
          q.m.position.set(q.w.x, q.w.y, q.w.z); q.m.rotation.y = q.fh
          poseWalker(q.m, q.w.ph, q.w.sp, 0, false); if (!th.m.reload && (q.g.mode !== 'streife' || q.g.post)) armUp(q.m)
        }
      }
      // ── Geldtransporter mit Begleitschutz (convoy.ts): fährt für alle gleich, Schaden und Beute werden abgeglichen ──
      const cvLoops = isCity ? loops(CITY.K - 1, npcOk).slice(0, 12) : []
      let heist = newHeist(slotOf(Date.now())), cvRoute = cvLoops.length ? routeOf(cvLoops[heist.slot % cvLoops.length], CITY.pitch) : null, cvBag = 0, cvBagAt = 0, cvSend = 0, cvSent = '', cvBeat = 0, cvSaid = -1, cvOpen = 0, cvMine = false, cvFire = 0
      interface CvMan { m: import('three').Group; x: number; z: number; h: number; i: number; hp: number }
      let cv: { m: Array<import('three').Group | null>; men: CvMan[] } | null = null
      const dropConvoy = () => { if (!cv) return; for (const m of cv.m) if (m) scene.remove(m); for (const q of cv.men) scene.remove(q.m); cv = null }
      const cvKey = {}
      cleanups.push(dropConvoy)
      const cvPose = (p: Part, now = Date.now()) => ({ ...poseOn(cvRoute!, distAt(heist, now) + (p === 1 ? CONVOY.gap : p === 2 ? -CONVOY.gap : 0)), v: heist.stop ? 0 : CONVOY.v })
      const cvLive = () => !!cvRoute && onRoad(heist, Date.now())
      /** Fahrzeuge des Konvois, die gerade fahren oder stehen */
      const cvCars = (): Array<{ p: Part; x: number; z: number; h: number; v: number }> => (cvLive() ? ([0, 1, 2] as Part[]).filter((p) => p === 0 || !downOf(heist, p)).map((p) => ({ p, ...cvPose(p) })) : [])
      const cvPut = (n: Heist) => {
        const old = heist; heist = n
        if (!cvRoute || old.slot !== n.slot) return
        for (const p of [1, 2] as Part[]) if (!downOf(old, p) && downOf(n, p)) { const q = cvPose(p); if (cv?.m[p]) { blastAt(q.x, 1, q.z); scene.remove(cv.m[p]!); cv.m[p] = null } }
        if (!old.stop && n.stop) { const q = cvPose(0), me = foot ?? car; if (Math.hypot(q.x - me.x, q.z - me.z) < 300) { say('Der Geldtransporter steht! Hol dir hinten die Taschen.'); sfx('jam'); for (let i = 0; i < 18; i++) fx.emit('smoke', q.x + Math.sin(q.h) * 3, 1.5, q.z + Math.cos(q.h) * 3, (Math.random() - 0.5) * 4, 2 + Math.random() * 3, (Math.random() - 0.5) * 4, 1) } }
      }
      const cvHit = (p: Part, d: number) => {
        if (!cvLive() || downOf(heist, p)) return
        const first = !cvMine; cvMine = true; cvPut(hurt(heist, online?.userId ?? 'ich', p, d, Date.now()))
        const q = cvPose(p); if (Math.random() < 0.4) fx.emit('smoke', q.x, 1.6, q.z, 0, 2, 0, 0.6)
        if (first) cvAlarm()
      }
      const cvAlarm = () => { if (hunted()) { setStars(Math.max(stars, 3)); return } startWanted('konvoi', 'Überfall auf den Geldtransporter! Die Polizei ist unterwegs.'); setStars(Math.max(stars, 3)) }
      convoyTargets = () => [
        ...cvCars().map((c) => ({ x: c.x, y: c.p ? 1 : 1.7, z: c.z, r: c.p ? 2.4 : 2.9, hit: (d: number) => cvHit(c.p, d) })),
        ...(cv?.men ?? []).filter((q) => !(heist.men & (1 << q.i))).map((q) => ({ x: q.x, y: 0.95, z: q.z, r: 0.9, hit: (d: number) => { q.hp -= d; if (q.hp <= 0) { cvPut({ ...heist, men: heist.men | (1 << q.i) }); say('Wache ausgeschaltet!') } } })),
      ]
      convoyBlast = (x, y, z, rad) => { for (const q of convoyTargets()) if (Math.hypot(q.x - x, q.y - y, q.z - z) < 7.5 * rad) q.hit(q.r < 1 ? 99 : 90) }
      onConvoy = (p) => { const h = unpack(p, Date.now()); if (h && cvRoute) { cvNew(); cvPut(merge(heist, h, Date.now())) } }
      /** Neue Runde, sobald die Uhr es sagt */
      const cvNew = () => { const s = slotOf(Date.now()); if (s === heist.slot) return; dropConvoy(); heist = newHeist(s); cvRoute = routeOf(cvLoops[s % cvLoops.length], CITY.pitch); cvMine = false; cvOpen = 0 }
      /** Hinter dem stehenden Transporter? */
      const cvBagSpot = (f: { x: number; z: number; y: number }): boolean => { if (!heist.stop || !cvLive() || f.y > 2) return false; const c = cvPose(0), b = besideCar(c, 0, -4.4); return Math.hypot(b.x - f.x, b.z - f.z) < 2.4 }
      const cvTake = () => {
        const i = freeBag(heist), now = performance.now(); if (now < cvBagAt) return
        if (i < 0) { say('Der Transporter ist leer.'); return }
        if (cvBag >= CONVOY.carry) { say('Mehr kannst du nicht tragen. Der Rest ist für deine Freunde.'); return }
        cvBagAt = now + 1300; cvBag++; cvMine = true; cvPut({ ...heist, bags: heist.bags | (1 << i) }); sfx('pick'); sfx('swing'); cvAlarm()
        say(cvBag >= CONVOY.carry ? 'Zwei Taschen – mehr geht nicht. Häng die Polizei ab!' : 'Eine Tasche! Nimm noch eine oder hau ab.')
      }
      const tickConvoy = (dt: number, now: number) => {
        if (!cvRoute) return
        cvNew(); const me = foot ?? car, my = foot ? foot.y : (car.y ?? 0)
        // Beute: weg, wenn man erwischt wird; bezahlt wird, sobald man entkommen ist
        if (cvBag) {
          if (jail || rescue || footKo > 0) { cvBag = 0; say('Die Geldtaschen sind weg.') }
          else if (now - cvBagAt > 1500 && !chase && Math.hypot(me.x - cvPose(0).x, me.z - cvPose(0).z) > 90) { const n = cvBag; cvBag = 0; lootPay('konvoi', n * BAG_VALUE, 'Beute aus dem Geldtransporter') }
        }
        if (online && cvMine) {
          const k = JSON.stringify(pack(heist)); if ((k !== cvSent && now - cvSend > 260) || (now - cvBeat > 6000 && cvLive())) { cvSend = cvBeat = now; cvSent = k; if (ready) void ch?.send({ type: 'broadcast', event: 'kv', payload: pack(heist) }).catch(() => undefined) }
        }
        if (!cvLive()) { dropConvoy(); return }
        const c0 = cvPose(0), d0 = Math.hypot(c0.x - me.x, c0.z - me.z)
        if (cvSaid !== heist.slot) { cvSaid = heist.slot; if (!heist.stop) say('💰 Ein Geldtransporter fährt durch die Stadt! Du siehst ihn auf der Karte.') }
        if (d0 > 340) { dropConvoy(); return }
        if (!cv) {
          const suv = () => { const m = rs.makeCar('suv', '#14181d', '', false); scene.add(m); return m }, tr = makeMoneyTruck(THREE); scene.add(tr)
          cv = { m: [tr, downOf(heist, 1) ? null : suv(), downOf(heist, 2) ? null : suv()], men: [] }; cvOpen = heist.stop ? 1 : 0
        }
        cv.m.forEach((m, i) => {
          if (!m) return
          const q = cvPose(i as Part), y = camGround(q.x, q.z); m.position.set(q.x, y + (i ? 0.31 : 0.02), q.z); m.rotation.y = q.h
          if (!i) { for (const w of m.userData.wheelList as import('three').Group[]) w.rotation.x += (q.v * dt) / 0.52 } else for (const w of (m.userData.wheels ?? []) as import('three').Group[]) if (!heist.stop) { w.rotation.order = 'YXZ'; w.rotation.x += (q.v * dt) / 0.36 }
        })
        const tr = cv.m[0]!; cvOpen = Math.max(0, Math.min(1, cvOpen + (heist.stop ? dt * 1.4 : -1))); (tr.userData.open as (k: number) => void)(cvOpen * cvOpen * (3 - 2 * cvOpen)); (tr.userData.bags as import('three').Object3D[]).forEach((b, i) => { b.visible = !(heist.bags & (1 << i)) })
        if (heist.stop && Math.random() < dt * 5) fx.emit('smoke', c0.x + Math.sin(c0.h) * 3, 1.7, c0.z + Math.cos(c0.h) * 3, 0, 2.2, 0, 1.1)
        // Wachen steigen aus, sobald er steht: zwei je Begleitwagen, in Deckung neben ihrem Auto
        if (heist.stop && !cv.men.length) for (let i = 0; i < 4; i++) { const q = cvPose(i < 2 ? 1 : 2), at = besideCar(q, i % 2 ? 1.75 : -1.75, i < 2 ? -1.4 : 1.4), m = rs.makeWalker('#1c232b', '#12161b', undefined, undefined, 'soldat', 60 + i); addGear(THREE, m, 16); scene.add(m); cv.men.push({ m, x: at.x, z: at.z, h: q.h, i, hp: 12 }) }
        for (const q of cv.men) {
          const out = !!(heist.men & (1 << q.i)); q.m.position.set(q.x, camGround(q.x, q.z) + (out ? 0.25 : 0), q.z); q.m.rotation.x = out ? -Math.PI / 2 : 0
          if (!out) { q.h += wrapA(Math.atan2(me.x - q.x, me.z - q.z) - q.h) * Math.min(1, dt * 6); q.m.rotation.y = q.h; poseWalker(q.m, 0, 0, 0, false); armUp(q.m) }
        }
        // geschossen wird auf jeden, der beim Überfall mitmacht und zu sehen ist
        if (!(cvMine || cvBag || (heist.stop && d0 < 16)) || rescue || footKo > 0 || jail || now < cvFire) return
        cvFire = now + 420 + Math.random() * 500
        const from = heist.stop ? cv.men.filter((q) => !(heist.men & (1 << q.i))).map((q) => ({ x: q.x, y: 1.4, z: q.z })) : cvCars().filter((q) => q.p).map((q) => ({ x: q.x, y: 1.5, z: q.z })), s0 = from[Math.floor(Math.random() * from.length)]
        if (!s0) return
        const d = Math.hypot(s0.x - me.x, s0.z - me.z); if (d > 65 || shotBlocked(s0.x, s0.y, s0.z, me.x, my + 1.1, me.z)) return
        const hit = Math.random() < 0.3 - d * 0.003, sp = () => (hit ? 0 : (Math.random() - 0.5) * 2.6); tracer(s0.x, s0.y, s0.z, me.x + sp(), my + 1.1 + sp() * 0.3, me.z + sp()); if (hit) hurtByShot(5, !!foot)
      }
      // ── Hehler (Update 200): geklautes Auto in die alte Garage fahren und verkaufen ──
      const hehlerFx = isCity ? buildHehler(THREE, scene) : null, rudi = isCity ? rs.makeWalker('#5b3a24', '#2a2d33', undefined, undefined, 'zivil', 33) : null
      if (rudi) { rudi.position.set(HEHLER.man.x, 0.3, HEHLER.man.z); rudi.rotation.y = Math.PI; scene.add(rudi) }
      cleanups.push(() => { if (hehlerFx) scene.remove(hehlerFx.group); if (rudi) scene.remove(rudi) })
      let gateK = 0
      const inGate = (p: { x: number; z: number }) => Math.abs(p.x - HEHLER.garage.x) < 8 && Math.abs(p.z - HEHLER.garage.z) < 9
      const canSell = () => hotCar && !foot && !ride && inGate(car) && Math.abs(car.v) < 2.5
      const sellCar = () => {
        if (!canSell()) return
        if (hunted()) { say('Rudi: „Mit Blaulicht im Schlepptau? Häng erst die Polizei ab!“'); return }
        const v = fencePrice(eff.kind, (car.dmg / DMG_MAX) * 100); exitCar(); const pk = parked.pop(); leaveDoor?.rig.drop(); leaveDoor = null
        if (pk) { for (let i = 0; i < 16; i++) fx.emit('smoke', pk.car.x + (Math.random() - 0.5) * 3, 0.5, pk.car.z + (Math.random() - 0.5) * 4, 0, 1 + Math.random(), 0, 1.2); scene.remove(pk.mesh) }
        hotCar = false; setRoute(null); sfx('pick'); say(`Rudi: „Schöner Wagen. ${v} Coins, und wir haben uns nie gesehen.“`); lootPay('hehler', v, 'Vom Hehler')
      }
      /** Wohin zeigt der Wegweiser? Eigenes Ziel, dann Raub, Auftrag, heiße Ware, im Jubiläums-Auto die nächste Münze */
      const autoNav = (): { x: number; z: number } | null => {
        if (userNav) return userNav
        if (cs && casP && (!quest || quest.id === 'casino')) {
          const q = foot ?? car; if (!csN && Math.abs(q.x - casP.b.x) < 34 && Math.abs(q.z - casP.b.z) < 26) return null
          if (csN) return foot ? (Math.hypot(foot.x - casP.b.x, foot.z - casP.b.z) < 70 ? null : cs.heli ? CASINO.pad : null) : HEHLER.land
          const p = foot ?? car, T = cs.plan === 'leise' ? { x: casP.b.x - 40, z: casP.b.z + 24 } : { x: casP.b.x, z: casP.b.z - 24 }; return Math.hypot(p.x - T.x, p.z - T.z) < 26 ? null : T
        }
        { const m = museum?.ziel(); if (m && !cs && (!quest || quest.id === 'museum')) return m }
        if (quest) return questTarget()
        if (hotCar && !foot) return HEHLER.stand
        return !foot && !ride && isZwei(eff.kind) && zCoin >= 0 ? goldCoins()[zCoin] : null
      }
      let zCoin = -1
      const tickHehler = (dt: number) => {
        if (!hehlerFx || !rudi) return
        const p = foot ?? car, d = Math.hypot(p.x - HEHLER.garage.x, p.z - HEHLER.garage.z), near = d < 240
        hehlerFx.group.visible = rudi.visible = near; if (!near) return
        gateK = Math.max(0, Math.min(1, gateK + (d < 34 ? dt : -dt) * 0.9)); hehlerFx.gate(gateK * gateK * (3 - 2 * gateK))
        if (d < 30) rudi.rotation.y += wrapA(Math.atan2(p.x - HEHLER.man.x, p.z - HEHLER.man.z) - rudi.rotation.y) * Math.min(1, dt * 4)
        poseWalker(rudi, now0() / 900, 0.12, 0, false)
      }

      // ── Casino-Raub für 1 bis 4 Spieler (casino.ts) ──
      const casP = isCity ? pois().find((q) => q.kind === 'casino') : undefined, casFx = casP ? buildCasino(THREE, scene, casP) : null, way = ventWay(), WAY = wayLen(way), gateHs = [casP?.gate2?.h ?? 0, casP?.gate?.h ?? 0]
      if (casFx) cleanups.push(() => { scene.remove(casFx.group) })
      let cs: CasinoJob | null = null, csVal = 0, csN = 0, csCrawl: { s: number; dir: 1 | -1 } | null = null, csNeedle: Needle | null = null, csMiss = 0, csSent = '', csBeat = 0, csAlarmed = false, csBoom = 0, csU: number | null = null, csHurt = 0, csSnd = 0, csCd = 0, csAlarmAt = 0, csFly: import('three').Group | null = null, csLanded = false
      const csGlass = new Set<string>()
      const csPos = (f: { x: number; z: number }) => ({ u: f.x - casP!.b.x, v: f.z - casP!.b.z })
      /** darf der Raub die Route bestimmen? (kein eigenes Ziel, kein anderer Auftrag) */
      const csFree = () => !userNav && (!quest || quest.id === 'casino')
      const guards = casP ? new CasinoGuards(THREE, scene, casP.b, {
        make: (chief, i) => { const m = rs.makeWalker(chief ? '#6b1226' : '#1b1f27', '#0d0e12', chief ? 'Chef' : undefined, undefined, 'zivil', 90 + i); addGear(THREE, m, 8); return m },
        pose: (m, ph, sp, aim) => { poseWalker(m, ph, sp, 0, false); if (aim) armUp(m) },
        shoot: (x, y, z, d) => {
          const p = foot; if (!p || rescue || footKo > 0 || shotBlocked(x, y, z, p.x, p.y + 1.1, p.z)) return
          const hit = Math.random() < 0.36 - d * 0.01, sp = () => (hit ? 0 : (Math.random() - 0.5) * 2.2); tracer(x, y, z, p.x + sp(), p.y + 1.1 + sp() * 0.3, p.z + sp()); if (hit) hurtByShot(6, true)
        },
        say: (t) => say(t),
      }) : null
      cleanups.push(() => { guards?.drop(); if (csFly) scene.remove(csFly) })
      const csDown = (i: number) => { if (!cs || guardOut(cs, i)) return; cs = { ...cs, guards: cs.guards | (1 << i) }; sfx('punch'); say(i === CHIEF ? 'Der Chef ist ausgeschaltet! Nimm seine Schlüsselkarte.' : 'Wache ausgeschaltet.') }
      const csAlarm = (t: string) => { if (!cs || cs.alarm) return; cs = { ...cs, alarm: true }; if (t) say(t) }
      const csReset = () => { cs = null; csAlarmAt = 0; csLanded = false; guards?.drop(); if (csFly) { scene.remove(csFly); csFly = null } csVal = 0; csN = 0; csCrawl = null; csNeedle = null; csMiss = 0; csSent = ''; csAlarmed = false; csBoom = 0; csU = null; if (csFree()) setRoute(quest ? questTarget() : null) }
      const csLost = (why: string) => { if (!cs) return; csReset(); say(why) }
      const csMates = () => [...remotes.values()].filter((r) => r.wk && realPlayer(r) && Math.hypot(r.x - HEHLER.table.x, r.z - HEHLER.table.z) < 14).slice(0, 3)
      csStart.current = (plan) => {
        setCsOpen(false); if (!casP || !foot) return
        if (!online) { say('Den Casino-Raub gibt es nur im Online-Spiel.'); return }
        if (hunted()) { say('Häng erst die Polizei ab.'); return }
        const mates = csMates(); csReset(); cs = newCasino(online.userId, mates.map((r) => r.id), plan, Date.now()); refillCasino()
        if (csFree()) setRoute({ x: casP.b.x, z: casP.b.z - 24 })
        say(mates.length ? `Der Plan steht! Dabei: ${mates.map((r) => r.name).join(', ')}. Ab zum Casino!` : 'Der Plan steht! Ab zum Casino.')
      }
      onCasino = (p) => {
        const j = readCasino(p, Date.now()); if (!j || !casP || !online || !j.crew.includes(online.userId)) return
        if (cs && cs.id === j.id) { cs = mergeCasino(cs, j); return }
        if (cs || csDone.has(j.id)) return
        csReset(); cs = j; refillCasino(); if (csFree()) setRoute({ x: casP.b.x, z: casP.b.z - 24 }); say(`Casino-Raub: ${remotes.get(j.crew[0])?.name ?? 'Ein Mitspieler'} nimmt dich mit! Plan: ${j.plan === 'leise' ? 'durch die Lüftung' : 'durch die Personaltür'}.`)
      }
      const csDone = new Set<string>()
      const refillCasino = () => { csGlass.clear(); for (const l of casP?.loot ?? []) rs.shops?.loot(l.id, 'da') }
      const csLootNear = (f: Walker) => { if (!cs || !casP?.loot || !csVaultOpen(cs) || f.y > 2.5) return null; let best = -1, bd = 1.9; casP.loot.forEach((l, i) => { const d = Math.hypot(l.x - f.x, l.z - f.z); if (!(cs!.taken & (1 << i)) && d < bd) { bd = d; best = i } }); return best < 0 ? null : { i: best, l: casP.loot[best] } }
      type CsAct = 'karte' | 'tisch' | 'gitter' | 'zurück' | 'tür' | 'schloss' | 'beute'
      const csSpot = (f: Walker): { a: CsAct; label: string } | null => {
        if (!casP || f.y > 3 || (f.lvl ?? 0) !== 0 || csCrawl || csBoom) return null
        if (Math.hypot(f.x - HEHLER.table.x, f.z - HEHLER.table.z) < 2.7) return { a: 'tisch', label: cs ? 'Casino-Raub abblasen (G)' : 'Casino-Raub planen (G)' }
        if (!cs) return null
        const { u, v } = csPos(f), at = (a: number, b: number, r: number) => Math.hypot(u - a, v - b) < r
        if (cs.plan === 'leise' && at(CS.vent.u, CS.vent.out, 2.3)) return { a: 'gitter', label: 'In die Lüftung klettern (G)' }
        if (!cs.door && at((CS.door[0] + CS.door[1]) / 2, CS.v0 - 0.6, 2.4) && v < CS.v0) return cs.plan === 'laut' || csVaultOpen(cs) ? { a: 'tür', label: 'Sprengladung anbringen (G)' } : null
        if (!cs.door && at((CS.door[0] + CS.door[1]) / 2, CS.v1 + 0.6, 1.7) && v > CS.v1 - 0.2) return { a: 'tür', label: 'Personaltür öffnen (G)' }
        if (cs.plan === 'leise' && at(CS.vent.u, CS.vent.inn + 0.6, 1.5)) return { a: 'zurück', label: 'Zurück durch die Lüftung (G)' }
        { const k = guards?.cardAt(); if (k && !cs.card && guardOut(cs, CHIEF) && at(k.u, k.v, 2)) return { a: 'karte', label: 'Schlüsselkarte nehmen (G)' } }
        if (cs.hack >= HACKS && !csVaultOpen(cs)) return null
        if (!csVaultOpen(cs) && at(CS.lock.u, CS.lock.v + 1.6, 2.6)) return { a: 'schloss', label: !cs.card ? 'Du brauchst die Schlüsselkarte vom Chef' : csNeedle ? 'Jetzt! (G)' : 'Tresorschloss knacken (G)' }
        const l = csLootNear(f); if (l) return { a: 'beute', label: csN >= CARRY ? 'Mehr kannst du nicht tragen' : l.l.glass && !csGlass.has(l.l.id) ? 'Glas einschlagen (G)' : `${LOOT_NAME[l.l.kind]} nehmen (G)` }
        return null
      }
      const csAct = (f: Walker): boolean => {
        const q = csSpot(f); if (!q) return false
        if (q.a === 'tisch') { if (cs) csLost('Der Raub ist abgeblasen.'); else setCsOpen(true); return true }
        if (!cs) return true
        if (q.a === 'gitter') { csCrawl = { s: 0, dir: 1 }; sfx('open'); say('Du kriechst durch den Lüftungsschacht …') }
        else if (q.a === 'zurück') { csCrawl = { s: WAY, dir: -1 }; sfx('open') }
        else if (q.a === 'tür') { if (csPos(f).v > CS.v1 - 0.2) { cs = { ...cs, door: true }; sfx('open') } else { csBoom = 3; sfx('drill'); guards?.alert(-23.5, 0); say('Ladung scharf – geh zurück!') } }
        else if (q.a === 'karte') { cs = { ...cs, card: true }; sfx('pick'); say('Schlüsselkarte eingesteckt! Jetzt ans Schloss neben der Tresortür.') }
        else if (q.a === 'schloss') {
          if (!cs.card) say('Ohne Schlüsselkarte bleibt das Schloss tot. Schalte den Sicherheitschef aus.')
          else if (!csNeedle) { csNeedle = newNeedle(0.2, 0.7 + cs.hack * 0.12); say('Drück G, wenn der Zeiger im grünen Feld ist.') }
          else if (inZone(csNeedle)) { cs = { ...cs, hack: Math.min(HACKS, cs.hack + 1) }; sfx('pick'); if (cs.hack >= HACKS && !cs.open) { cs = { ...cs, open: Date.now() + TIMELOCK_MS }; say('Zeitschloss läuft! Halte durch – die Wachen bekommen Verstärkung.') } csNeedle = cs.hack >= HACKS ? null : newNeedle(0.2, 0.7 + cs.hack * 0.12) }
          else { csMiss++; sfx('jam'); csNeedle = newNeedle(0.2, 0.7 + cs.hack * 0.12); if (csMiss >= 3 && !cs.alarm) { cs = { ...cs, alarm: true }; say('Zu oft daneben – Alarm!') } }
        } else if (q.a === 'beute') {
          const l = csLootNear(f), now = performance.now(); if (!l || now < csCd) return true
          if (csN >= CARRY) { say('Mehr kannst du nicht tragen. Raus auf den Hof!'); return true }
          if (l.l.glass && !csGlass.has(l.l.id)) { csGlass.add(l.l.id); rs.shops?.loot(l.l.id, 'offen'); sfx('glass'); punchReq.current = true; csCd = now + 350; return true }
          csCd = now + 800; csN++; csVal = Math.min(MAX_PAY.casino, csVal + CASINO_VALUE[l.l.kind]); cs = { ...cs, taken: cs.taken | (1 << l.i), alarm: true }; sfx('pick')
          say(csN >= CARRY ? 'Voll bepackt! Raus durch die Personaltür und auf den Hof: Dort holt dich der Hubschrauber ab.' : `${LOOT_NAME[l.l.kind]} eingesteckt: +${CASINO_VALUE[l.l.kind]} Coins.`)
        }
        return true
      }
      /** Anflug: kommt aus der Ferne, schwebt über dem Hof ein und steht dann als Fahrzeug da */
      const tickHeliIn = (now: number, dt: number, onFoot: boolean) => {
        if (!cs?.heli || csLanded) return
        const P = CASINO.pad, left = (cs.heli - Date.now()) / 1000, there = () => parked.some((q) => q.kind === 'heli' && Math.hypot(q.car.x - P.x, q.car.z - P.z) < 9) || [...remotes.values()].some((q) => q.kind === 'heli' && fresh(q) && Math.hypot(q.x - P.x, q.z - P.z) < 9)
        if (left > 14) return
        if (left > 0) {
          if (!csFly) { csFly = rs.makeCar('heli', '#23272e', '', true); scene.add(csFly) }
          const k = left / 14, far = k * k * 230; csFly.position.set(P.x + far, 0.3 + Math.min(46, left * 5.2), P.z + far * 0.7); csFly.rotation.set(k > 0.15 ? 0.16 : 0, Math.atan2(-1, -0.7), 0, 'YXZ')
          const ro = csFly.userData.rotor as import('three').Object3D | undefined; if (ro) ro.rotation.y = now / 25
          if (left < 5 && Math.random() < dt * 40) { const a = Math.random() * 6.28; fx.emit('smoke', P.x + Math.cos(a) * 4, 0.5, P.z + Math.sin(a) * 4, Math.cos(a) * 6, 0.6, Math.sin(a) * 6, 1.1) }
          return
        }
        // gelandet: einer stellt ihn für alle hin (wer ihn gerufen hat; sonst der Nächste aus der Gruppe)
        const id = online?.userId ?? '', wait = id === cs.heliBy ? 0 : 2 + cs.crew.indexOf(id) * 2
        if (there()) { csLanded = true } else if (-left >= wait) { mkParked({ ...car, x: P.x, z: P.z, h: Math.atan2(-1, -0.7), v: 0, steer: 0, slip: 0, y: 0, vy: 0, fly: 0, lvl: 0, dmg: 0, hit: 0, bump: 0 }, 'heli', '#23272e', statsFor('heli'), undefined, undefined, false); csLanded = true }
        if (csLanded || -left > 10) { if (csFly) { scene.remove(csFly); csFly = null } if (csLanded && onFoot) say('Der Hubschrauber ist da! Schnell einsteigen (X).') }
      }
      const tickCasino = (dt: number) => {
        if (!casP || !casFx) return
        const p = foot ?? car, d = Math.hypot(p.x - casP.b.x, p.z - casP.b.z), now = performance.now()
        casFx.group.visible = d < 420; if (d < 420) { casFx.tick(now, dt, d < 60); casFx.gates(!!cs?.door, !!cs && csVaultOpen(cs)); casFx.grate(!!csCrawl); casFx.lock(cs?.hack ?? 0) }
        if (casP.gate2) casP.gate2.h = cs?.door ? 0 : gateHs[0]; if (casP.gate) casP.gate.h = cs && csVaultOpen(cs) ? 0 : gateHs[1]
        { const f0 = foot as Walker | null, al = guards?.tick(dt, cs, d < 75, 0.3, f0 && !csCrawl && !rescue && footKo <= 0 ? { ...csPos(f0), up: f0.y } : null); if (al === 'alarm') csAlarm('Die Wache hat Alarm geschlagen!') }
        if (!cs) return
        casP.loot?.forEach((l, i) => { if (cs!.taken & (1 << i)) rs.shops?.loot(l.id, 'weg') })
        if (online) { const k = JSON.stringify(cs); if ((k !== csSent && now - csBeat > 200) || now - csBeat > 4000) { csSent = k; csBeat = now; if (ready) void ch?.send({ type: 'broadcast', event: 'cs', payload: { ...cs } }).catch(() => undefined) } }
        if (Date.now() - cs.at > JOB_MS) { csDone.add(cs.id); csLost('Zu langsam: Das Casino hat die Schlösser getauscht. Der Raub ist vorbei.'); return }
        if (jail || rescue || footKo > 0) { csDone.add(cs.id); csLost(csN ? 'Deine Beute aus dem Casino ist weg.' : 'Der Casino-Raub ist für dich vorbei.'); return }
        const f = foot as Walker | null
        if (csBoom > 0) {
          csBoom -= dt; if (now - csSnd > 420) { csSnd = now; sfx('reload') }
          if (csBoom <= 0) { csBoom = 0; const x = casP.b.x + (CS.door[0] + CS.door[1]) / 2, z = casP.b.z + CS.v0; blastAt(x, 1.4, z); cs = { ...cs, door: true, alarm: true }; if (f && Math.hypot(f.x - x, f.z - z) < 3) hurtByShot(35, true, true) }
        }
        if (csNeedle) { csNeedle = { ...csNeedle, t: csNeedle.t + dt }; if (!f || csSpot(f)?.a !== 'schloss' || csVaultOpen(cs)) csNeedle = null }
        // Kriechen durch den Schacht
        if (csCrawl && f) {
          csCrawl.s += csCrawl.dir * dt * 5.5; const end = csCrawl.dir > 0 ? csCrawl.s >= WAY : csCrawl.s <= 0, q = onWay(way, Math.max(0, Math.min(WAY, csCrawl.s)))
          foot = { ...f, x: casP.b.x + q[0], y: Math.max(0.15, q[1] - 0.8), z: casP.b.z + q[2], h: csCrawl.dir > 0 ? Math.PI : 0, vx: 0, vy: 0, vz: 0, stun: 0, sp: 1.5, ph: f.ph + dt * 6, inv: 0.5 }
          if (end) { if (csCrawl.dir > 0) say('Drin! Pass auf die Laser auf: Lauf los, wenn der Weg frei ist.'); if (csCrawl.dir > 0 && foot) foot = { ...foot, h: Math.PI / 2 }; csCrawl = null; csU = null }
          return
        }
        // Laser
        if (f) {
          const { u, v } = csPos(f), H = CS.hall, inHall = v > H.v0 && v < H.v1 && u > H.u0 && u < H.u1
          if (inHall && f.y < 2.4 && now > csHurt && !csVaultOpen(cs)) { const i = laserHit(csU ?? u, u, v, Date.now()); if (i >= 0) { csHurt = now + 1100; sfx('alarm'); hurtByShot(18, true, true); if (foot) foot = { ...foot, stun: 0.45, vx: 0, vz: 0 }; if (!cs.alarm) say('Laser berührt – Alarm!'); cs = { ...cs, alarm: true }; guards?.alert(u, v) } }
          csU = inHall ? u : null
        }
        if (cs.alarm && !csAlarmed) { csAlarmed = true; csAlarmAt = Date.now(); if (!hunted()) startWanted('casino', 'Alarm im Casino! Die Polizei ist unterwegs.'); setStars(Math.max(stars, 3)); if (hunted()) callSwat() }
        if (cs.alarm && d < 90 && now - csSnd > 1100 && Date.now() - cs.at < JOB_MS) { csSnd = now; sfx('alarm', d) }
        // Nach dem Alarm bricht die Polizei nach einer Weile durch die Personaltür
        if (csAlarmAt && !cs.door && Date.now() - csAlarmAt > COPS_DOOR_MS) { cs = { ...cs, door: true }; blastAt(casP.b.x - 23.5, 1.4, casP.b.z + CS.v0); say('Die Polizei sprengt die Personaltür auf!') }
        // Der Hubschrauber kommt erst, wenn jemand mit Beute auf dem Hof steht – und braucht eine Weile
        if (csN && !cs.heli && f && zoneOf(csPos(f).u, csPos(f).v) === 'hof') { cs = { ...cs, heli: Date.now() + HELI_MS, heliBy: online?.userId ?? '' }; sfx('open'); say('Hubschrauber gerufen! Halte den Hof, bis er landet.') }
        tickHeliIn(now, dt, !!f)
        if (csFree()) { if (csN) setRoute(foot ? (cs.heli ? CASINO.pad : null) : HEHLER.land) }
        // Ziel: Beute beim Hehler abliefern, gelandet oder zu Fuß
        if (csN && Math.abs(p.x - HEHLER.cx) < 42 && Math.abs(p.z - HEHLER.cz) < 42 && (foot ? foot.y : (car.y ?? 0)) < 2.5 && (foot || Math.abs(ride ? remotes.get(ride)?.v ?? 0 : car.v) < 6)) {
          const v = csVal; csDone.add(cs.id); csPaid = true; csReset(); setStars(0); if (chase && !chase.over && myRole === 'bandit') finishChase('bandit', true)
          sfx('pick'); for (let i = 0; i < 40; i++) fx.emit('gold', p.x + (Math.random() - 0.5) * 6, 1 + Math.random() * 3, p.z + (Math.random() - 0.5) * 6, 0, 1.5 + Math.random() * 2, 0, 0.6)
          say(`Geschafft! Rudi nimmt dir die Beute ab: ${v} Coins.`); lootPay('casino', v, 'Casino-Raub')
        }
      }
      const csText = (): string => {
        if (!cs) return ''
        const f = foot ?? car, { u, v } = csPos(f), back = u > -CS.W && u < CS.W && v > CS.v1 && v < CS.D
        if (csBoom) return `Sprengung in ${Math.ceil(csBoom)} …`
        if (cs.heli && foot) { const l = Math.ceil((cs.heli - Date.now()) / 1000); return l > 0 ? `Halte den Hof: Hubschrauber in ${l} s` : csN ? 'Steig in den Hubschrauber (X)' : 'Der Hubschrauber ist gelandet' }
        if (csN) return !foot ? 'Bring die Beute zum Hehler' : csN >= CARRY ? 'Raus auf den Hof hinter dem Casino' : `Beute ${csN} von ${CARRY} – oder raus auf den Hof`
        if (csVaultOpen(cs)) return 'Der Tresor ist offen – pack ein!'
        if (cs.hack >= HACKS) return `Zeitschloss: noch ${Math.max(0, Math.ceil((cs.open - Date.now()) / 1000))} s – halte durch!`
        if (back) return !cs.card ? (guardOut(cs, CHIEF) ? 'Heb die Schlüsselkarte auf' : 'Schalte den Sicherheitschef vor dem Tresor aus') : `Knack das Tresorschloss (${cs.hack} von ${HACKS})`
        return cs.plan === 'leise' ? 'Zum Lüftungsgitter hinten am Casino' : 'Durch den Spielsaal zur Personaltür hinten links'
      }

      // ── Stadtmuseum zum Anschauen und Ausrauben (museumSys.ts) ──
      const musP = isCity ? pois().find((q) => q.kind === 'museum') : undefined
      const museum = musP ? makeMuseum({
        THREE, scene, b: musP.b, fx: buildMuseum(THREE, scene, rs.stages, musP.b), tor: musP.gate,
        ich: () => { const q = foot ?? car; return { x: q.x, y: q.y ?? 0, z: q.z, h: q.h, v: foot ? foot.sp : car.v, fuss: !!foot, ok: !rescue && footKo <= 0 && !jail, waffe: performance.now() - aimT < 1200 && !!gunNow() } },
        wache: (i) => { const m = rs.makeWalker('#24324a', '#151b26', undefined, undefined, 'zivil', 210 + i * 7); addGear(THREE, m, 8); return m },
        pose: (m, ph, sp, zielt) => { poseWalker(m, ph, sp, 0, false); if (zielt) armUp(m) }, umfallen: (m, w) => umhauen(m, w),
        frei: (ax, ay, az, bx, by, bz) => !shotBlocked(ax, ay, az, bx, by, bz),
        schuss: (x, y, z, d) => { const p = foot; if (!p || rescue || footKo > 0) return; const hit = Math.random() < 0.34 - d * 0.008, sp = () => (hit ? 0 : (Math.random() - 0.5) * 2.2); tracer(x, y, z, p.x + sp(), p.y + 1.1 + sp() * 0.3, p.z + sp()); if (hit) hurtByShot(5, true) },
        stromschlag: () => { hurtByShot(14, true, true); if (foot) foot = { ...foot, stun: 0.4, vx: 0, vz: 0 } }, say: (t) => say(t), ton: (k, d = 0) => sfx(k, d), schlag: () => { punchReq.current = true },
        fahndung: () => { if (hunted()) return; startWanted('museum', 'Alarm im Museum! Die Polizei ist unterwegs.'); setStars(Math.max(stars, 3)) },
        lohn: (v) => { const p = foot ?? car; setStars(0); if (chase && !chase.over && myRole === 'bandit') finishChase('bandit', true); sfx('pick'); for (let i = 0; i < 40; i++) fx.emit('gold', p.x + (Math.random() - 0.5) * 6, 1 + Math.random() * 3, p.z + (Math.random() - 0.5) * 6, 0, 1.5 + Math.random() * 2, 0, 0.6); setRoute(quest ? questTarget() : userNav); say(`Rudi: „Museumsstücke? Du traust dich was.“ ${v} Coins für dich.`); lootPay('museum', v, 'Museumsraub') },
        sende: (q) => { if (online && ready) void ch?.send({ type: 'broadcast', event: 'mu', payload: { ...q } }).catch(() => undefined) },
      }) : null
      onMuseum = (p) => museum?.empfang(p); onKnall = fremderKnall; if (isCity) brand = makeBrand(THREE, rs.scene)
      cleanups.push(() => museum?.drop())

      // ── 200 goldene Münzen ──
      const gu = goldUser.current, gold = loadGold(gu), goldFx = isCity ? buildGold(THREE, scene, (x, z) => camGround(x, z), gold.got) : null
      let goldAt = 0, goldBusy = false
      if (goldFx) { cleanups.push(() => { scene.remove(goldFx.mesh) }); void raceGoldGet().then((r) => { if (dead) return; for (const n of r.got) gold.got.add(n); for (const n of [...gold.got]) if (!r.got.includes(n)) gold.open.add(n); saveGold(gu, gold.got, gold.open) }).catch(() => undefined) }
      const tickGold = (dt: number) => {
        if (!goldFx) return
        void dt; const now = performance.now(), p = foot ?? car, py = foot ? foot.y : (car.y ?? 0); goldFx.tick(now, p.x, p.z)
        const magnet = !foot && isZwei(eff.kind), R = foot ? 1.7 : magnet ? MAGNET : 2.7
        if (!ride && (p.lvl ?? 0) === 0) for (const [i, c] of goldCoins().entries()) {
          if (Math.abs(c.x - p.x) > R + 0.3 || Math.abs(c.z - p.z) > R + 0.3 || gold.got.has(i) || Math.hypot(c.x - p.x, c.z - p.z) > R || Math.abs(goldFx.y[i] - 1 - py) > (magnet ? 5 : 2.4)) continue
          gold.got.add(i); gold.open.add(i); goldFx.hide(i); saveGold(gu, gold.got, gold.open); sfx('pick'); goldAt = Math.min(goldAt, now - 1500)
          for (let k = 0; k < 14; k++) { const a = k * 0.45; fx.emit('gold', c.x, goldFx.y[i], c.z, Math.cos(a) * 3, 1 + Math.random() * 2, Math.sin(a) * 3, 0.5) }
          const n = gold.got.size, next = GOALS.find((g) => g > n); say(n === 1 ? `Deine erste goldene Münze! In der Stadt sind ${COINS} versteckt. Bei 50 gibt es ${GOAL_TEXT[50]}.` : next ? `Goldene Münze ${n} von ${COINS} · noch ${next - n} bis zur nächsten Belohnung` : `Goldene Münze ${n} von ${COINS}!`)
        }
        if (gold.open.size && !goldBusy && now - goldAt > 4000) {
          goldAt = now; goldBusy = true; const ids = [...gold.open].slice(0, 12)
          void raceGoldTake(ids).then((r) => {
            goldBusy = false; for (const i of ids) gold.open.delete(i); saveGold(gu, gold.got, gold.open); if (dead || !r.goal) return
            if (r.koins !== null) walletRef.current?.setBalance(r.koins)
            say(r.goal === 200 ? (r.car ? `Alle 200 Münzen! +${r.coins} Coins, der Tag „Goldjäger“ und das goldene Auto stehen dir zu!` : `Alle 200 Münzen! +${r.coins} Coins und der Tag „Goldjäger“ im Shop.`) : `${r.goal} goldene Münzen: +${r.coins} Coins!`)
          }).catch(() => { goldBusy = false; goldAt = performance.now() + 30000 })
        }
        // goldene Spur der Jubiläums-Autos
        const trail = (x: number, y: number, z: number, h: number, v: number) => { if (Math.abs(v) < 14 || Math.random() > dt * 45) return; for (const s of [-0.8, 0.8]) fx.emit('gold', x - Math.sin(h) * 2.2 + Math.cos(h) * s, y + 0.3, z - Math.cos(h) * 2.2 - Math.sin(h) * s, (Math.random() - 0.5) * 0.8, 0.4 + Math.random() * 0.6, (Math.random() - 0.5) * 0.8, 0.45) }
        if (!foot && !ride && eff.kind.startsWith('zwei')) trail(car.x, carY(car), car.z, car.h, car.v)
        for (const r of remotes.values()) if (!r.wk && !r.rd && r.kind.startsWith('zwei') && Math.hypot(r.x - p.x, r.z - p.z) < 130) trail(r.x, (r.yy ?? 0) + 0.3, r.z, r.h, r.v)
      }
      // ── Spieltische im Casino (casinoPlay.ts): gleiche Chips und gleicher Server wie im Gambling der Website ──
      let tabSeat: Seat | null = null
      const croupiers: Array<{ m: import('three').Group; u: number; v: number }> = []
      const seatAt = (f: Walker) => (casP && online && !table && !hunted() && !cs?.alarm && f.y < 2 && (f.lvl ?? 0) === 0 ? seatNear(casP.b, f.x, f.z) : null)
      const seatPlay = (f: Walker): boolean => {
        const q = seatAt(f); if (!q) return false
        tabSeat = q; table = new CasinoTable(THREE, scene, q, 0.27); sfx('open')
        const T = table; gameApi.current = { blackjack: (s, start, fast) => T.blackjack(s, start, performance.now(), fast), roulette: (n) => T.roulette(n, performance.now()), stake: (n) => T.stack(n), spin: () => { T.spin(performance.now()); sfx('reload') }, stop: (v, fast) => T.stop(v, performance.now(), fast), sound: (won) => sfx(won ? 'pick' : 'jam') }
        setGameUi(q.game); return true
      }
      const seatLeave = () => { if (!table) return; table.drop(); table = null; tabSeat = null; gameApi.current = null; setGameUi(null) }
      gameStop.current = seatLeave; cleanups.push(() => { seatLeave(); for (const q of croupiers) scene.remove(q.m) })
      const tickTable = (dt: number) => {
        if (!casP) return
        const p = foot ?? car, near = Math.hypot(p.x - casP.b.x, p.z - casP.b.z) < 55
        // Croupiers hinter den Tischen (nicht während eines Alarms)
        if (near && !croupiers.length) TABLES.filter((t) => t.game !== 'slots').forEach((t, i) => { const m = rs.makeWalker('#f3f4f6', '#15161a', undefined, undefined, 'zivil', 120 + i); m.position.set(casP.b.x + t.u - (t.game === 'roulette' ? -0.6 : 0), 0.28, casP.b.z + t.v + (t.game === 'roulette' ? 1.35 : 1.1)); m.rotation.y = Math.PI; scene.add(m); croupiers.push({ m, u: t.u, v: t.v }) })
        if (!near && croupiers.length) { for (const q of croupiers) scene.remove(q.m); croupiers.length = 0 }
        croupiers.forEach((q, i) => { q.m.visible = !cs?.alarm; poseWalker(q.m, now0() / 1100 + i, 0.1, 0, false) })
        if (!table || !tabSeat) return
        if (!foot || rescue || footKo > 0 || jail || cs?.alarm || hunted()) { seatLeave(); return }
        foot = { ...foot, x: tabSeat.px, z: tabSeat.pz, h: tabSeat.back ? Math.PI : 0, vx: 0, vz: 0, sp: 0 }; table.tick(performance.now(), dt)
      }
      // ── Tuner-Box (tunerMesh.ts): hineinfahren, anhalten, umbauen ──
      const tunerFx = isCity ? buildTuner(THREE, scene) : null, tuner = isCity ? rs.makeWalker('#ec4899', '#1f2937', 'Mia', undefined, 'zivil', 41) : null
      if (tuner) { tuner.position.set(TUNER.man.x, 0.3, TUNER.man.z); tuner.rotation.y = -Math.PI / 2; scene.add(tuner) }
      cleanups.push(() => { if (tunerFx) scene.remove(tunerFx.group); if (tuner) scene.remove(tuner) })
      let tuneH = 0, tuneT0 = 0, tuneAway = true, tunePrice: number | null = null, paintAt = 0, paintTo = ''
      // ── Freibad (Update 211): Rutsche, Sprünge ins Wasser, Kiosk, Gäste ──
      const badFx = isCity ? buildFreibad(THREE, scene) : null; if (badFx) cleanups.push(() => badFx.dispose())
      let slide: { id: SlideId; m: number; v: number } | null = null, badVy = 0, snackAt = -1e9, wasWet = false, wakeT = 0, hintBad = false
      const wsp = makeSplash(THREE, scene); cleanups.push(() => wsp.dispose())
      /** Kunststück in der Luft; `from` = Absprunghöhe */
      let trick: Trick | null = null, trickFrom = 0, trickKeys = 0
      /** Tauchen: Q gehalten oder Knopf (Sekunden), Auftauchen per Knopf, Luft in Sekunden */
      let AIR_S = 32; let diveKey = false, diveT = 0, riseOn = false, airS = AIR_S
      const daySec = () => (Date.now() / 1000) % 86400
      const waveHere = (x: number, z: number) => (inBad(x, z) ? waveAt(x, z, daySec()) : 0)
      type Guest = { m: import('three').Group; k: 'schwimmt' | 'liegt' | 'steht'; i: number }
      const guests: Guest[] = badFx ? ([['#e0392f', 'schwimmt'], ['#1f78c8', 'schwimmt'], ['#d8b08a', 'schwimmt'], ['#d8b08a', 'liegt'], ['#35b58a', 'liegt'], ['#e8c39e', 'liegt'], ['#e0392f', 'steht'], ['#f4f4f0', 'steht']] as const).map(([c, k], i) => { const m = rs.makeWalker(c, ['#123a63', '#e0392f', '#ffc62e', '#35b58a'][i % 4], undefined, undefined, 'zivil', 60 + i); scene.add(m); return { m, k, i } }) : []
      cleanups.push(() => { for (const q of guests) scene.remove(q.m) })
      const badAct = (f: Walker): boolean => {
        const q = slide ? null : badSpot(f.x, f.z, f.y); if (!q) return false
        if (q.a !== 'kiosk') { slide = { id: q.a, m: 0.4, v: 1.8 }; trick = null; sfx('swing'); return true }
        const now = performance.now(); if (now - snackAt < 30000) { say('Der nächste Snack ist gleich fertig.'); return true }
        snackAt = now; foot = { ...f, hp: Math.min(hpCfg.max, f.hp + 40) }; sfx('pick'); say('Lecker! Pommes und ein Eis: +40 Leben.'); return true
      }
      const tickBad = (dt: number) => {
        if (!badFx) return
        wsp.tick(dt)
        const p = foot ?? car, d = Math.hypot(p.x - BAD.cx, p.z - BAD.cz), sec = now0() / 1000; badFx.group.visible = d < 620
        const near = d < 190; for (const q of guests) q.m.visible = near
        if (d < 620) badFx.tick(daySec(), Math.max(0, dayN))
        if (near) for (const { m, k, i } of guests) {
          if (k === 'schwimmt') { // Bahnen ziehen, am Rand wenden
            const b = POOLS[0], L = b.u1 - b.u0 - 3, s = (sec * (1.1 + i * 0.17) + i * 9) % (2 * L), fwd = s < L; m.position.set(BAD.cx + b.u0 + 1.5 + (fwd ? s : 2 * L - s), BAD.water - 0.1, BAD.cz + b.v0 + 2.5 * (i * 2 + (fwd ? 0.35 : 0.65))); m.rotation.y = fwd ? Math.PI / 2 : -Math.PI / 2; poseWalker(m, 0, 0, 0, false); swimPose(m, sec * 3 + i, 2)
          } else if (k === 'liegt') { const [u, v, r] = LOUNGERS[(i - 3) * 3 + 1]; poseWalker(m, 0, 0, 0, false); m.position.set(BAD.cx + u, 0.16, BAD.cz + v + 0.95); m.rotation.y = r; const inner = m.children[0]; inner.rotation.x = -1.42; inner.position.y = 0.2 }
          else { poseWalker(m, sec, 0.05, 0, false); if (i === 6) { m.position.set(BAD.cx - 29.6, 1.02, BAD.cz - 13.5); m.rotation.y = -Math.PI / 2; sitOn(m, 2.06) } else { m.position.set(BAD.cx + 50, 0, BAD.cz - 59); m.rotation.y = 0.5 } }
        }
        const f = foot as Walker | null
        if (slide) {
          if (!f || rescue || chase || footKo > 0) slide = null
          else {
            const n = slideStep(slide.id, slide.m, slide.v, dt), q = slideAt(slide.id, n.m), sx = Math.sin(q.h), cz = Math.cos(q.h); slide = { ...slide, m: n.m, v: n.v }
            if (n.done) { const v = n.v, k = 0.55 + v * 0.09; slide = null; foot = { ...f, x: q.x + sx * 0.9, z: q.z + cz * 0.9, y: BAD.water - 0.3, h: q.h, vx: sx * v * 0.7, vz: cz * v * 0.7, vy: -1.5, stun: 0.2, sw: true }; sfx('splash'); wsp.hit(q.x + sx * 1.3, BAD.water + 0.02, q.z + cz * 1.3, k, sx * v, cz * v); wsp.bubbles(q.x + sx * 1.6, BAD.water - 0.4, q.z + cz * 1.6, 20, BAD.water); wasWet = true; if (v > 9) say(`Wusch! ${Math.round(v * 3.6)} km/h auf der Rutsche.`); return }
            foot = { ...f, x: q.x, y: q.y, z: q.z, h: f.h + wrapA(q.h - f.h) * Math.min(1, dt * 14), vx: 0, vy: 0, vz: 0, stun: 0.3, inv: 0.3, sp: n.v }
            // Wasser spritzt an den Füßen hoch, je schneller, desto mehr
            if (Math.random() < dt * (8 + n.v * 5)) wsp.spray(q.x + sx * 0.7, q.y + 0.08, q.z + cz * 0.7, sx * n.v * 0.75, 1.2 + n.v * 0.14, cz * n.v * 0.75, 1 + Math.round(n.v / 5))
          }
          return
        }
        tickWater(dt, f)
      }
      /** Kunststück-Tasten: neu gedrückte Tasten seit dem Absprung */
      const tickTrick = (dt: number, f: Walker) => {
        const m = inp.current, bits = (m.gas ? 1 : 0) | (m.brake && !m.jump ? 2 : 0) | (m.left || m.right ? 4 : 0) | (m.jump ? 8 : 0), up = !f.sw && f.y > groundAt(f.x, f.z, f.y, 0) + 0.12
        const over = inBath(f.x, f.z) || inBath(f.x + Math.sin(f.h) * 1.6, f.z + Math.cos(f.h) * 1.6)
        if (!trick) {
          if (up && f.y > 0.9 && over && f.stun <= 0 && !ironOn && !planeOn && !holeOn) { trick = newTrick(f.y - BAD.water, m.gas || joyRef.current.y > 0.3); trickFrom = f.vy > 0 ? f.y - 0.1 : f.y; trickKeys = bits } else return
        }
        const neu = bits & ~trickKeys; trickKeys = bits; let q = trick
        if (neu & 1) q = trickPress(q, 'vor'); if (neu & 2) q = trickPress(q, 'rueck'); if (neu & 4) q = trickPress(q, 'schraube'); if (neu & 8) q = trickPress(q, 'bombe'); if (punchReq.current) { punchReq.current = false; q = trickPress(q, 'koepper') }
        if (f.sw) {
          const e = trickEnd(q), h = Math.max(1, Math.round(trickFrom * 2) / 2); trick = null; wsp.hit(f.x, BAD.water + 0.02, f.z, e.splash, Math.sin(f.h) * 2, Math.cos(f.h) * 2); wsp.bubbles(f.x, BAD.water - 0.6, f.z, 26, BAD.water); sfx('splash'); wasWet = true
          if (e.flat) { sfx('punch'); foot = { ...f, hp: Math.max(5, f.hp - 8), stun: 0.7, vy: -1 }; say(`Autsch, Bauchklatscher aus ${String(h).replace('.', ',')} Metern! 1 Punkt.`) } else if (e.did || h >= 3) say(`${e.name} aus ${String(h).replace('.', ',')} Metern: ${String(e.points).replace('.', ',')} Punkte!`)
          return
        }
        if (!up) { trick = null; if (Math.abs(q.f) > 1) foot = { ...f, stun: 0.8 }; return }
        trick = trickStep(q, dt, f.y - BAD.water)
      }
      const trickGo = (k: TrickKey) => { const f = foot as Walker | null; if (!f || f.sw || slide) return; if (!trick) { if (!trickSpot(f)) return; foot = { ...f, vy: 7.4 * (onBoard(f.x, f.z, f.y) ? 1.4 : 1), y: f.y + 0.05 }; trick = newTrick(f.y - BAD.water, true); trickFrom = f.y; trickKeys = 15; sfx('swing') } trick = trickPress(trick, k) }
      /** Vorn auf Brett oder Turm: Absprung möglich */
      const trickSpot = (f: Walker) => f.y > 0.8 && !f.sw && !slide && inBad(f.x, f.z) && f.y <= groundAt(f.x, f.z, f.y, 0) + 0.1 && inBath(f.x + Math.sin(f.h) * 2.4, f.z + Math.cos(f.h) * 2.4)
      /** Ins Wasser springen, schwimmen, tauchen: Spritzer, Ringe, Luftblasen, Luftvorrat (überall, wo man schwimmen kann) */
      const tickWater = (dt: number, f0: Walker | null) => {
        if (!f0) { wasWet = false; trick = null; return }
        if (inBad(f0.x, f0.z)) { if (!hintBad && f0.y > 2.5 && trickSpot(f0)) { hintBad = true; say('Spring ab und drück in der Luft: W Salto, S Rückwärtssalto, A oder D Schraube, Leertaste Arschbombe, Q Kopfsprung.') } if (f0.vy > 6 && badVy <= 0.01 && onBoard(f0.x, f0.z, f0.y - f0.vy * dt * 2)) foot = f0 = { ...f0, vy: f0.vy * 1.4 }; tickTrick(dt, f0) } else trick = null
        const f = (foot as Walker | null) ?? f0, wet = !!f.sw, lvl = wet ? waterLevel(f.x, f.z) + 0.02 + waveHere(f.x, f.z) : 0
        if (wet && !wasWet) { const v = Math.max(-badVy, 0); if (v > 2) { wsp.hit(f.x, lvl, f.z, Math.min(2.6, 0.25 + v * 0.075), Math.sin(f.h) * f.sp * 0.5, Math.cos(f.h) * f.sp * 0.5); wsp.bubbles(f.x, lvl - 0.5, f.z, 16, lvl); sfx('splash') } else wsp.ring(f.x, lvl, f.z, 1.2, 1.2) }
        wasWet = wet; badVy = f.vy
        if (diveT > 0) diveT -= dt
        if (!wet) { airS = Math.min(AIR_S, airS + dt * 14); riseOn = false; diveT = 0; return }
        wakeT -= dt
        if (f.dv) {
          airS -= dt; if (airS < 0 && !riseOn) { riseOn = true; say('Keine Luft mehr – du tauchst auf!') }
          if (wakeT < 0) { wakeT = 0.22 + Math.random() * 0.3; wsp.bubbles(f.x + Math.sin(f.h) * 0.5, f.y + 0.35, f.z + Math.cos(f.h) * 0.5, 3, lvl) }
        } else { airS = Math.min(AIR_S, airS + dt * 14); if (airS > 2) riseOn = false; if (wakeT < 0) { wakeT = f.sp > 0.6 ? 0.3 : 0.9; wsp.ring(f.x, lvl, f.z, f.sp > 0.6 ? 0.9 : 0.6, 1.1); if (f.sp > 0.6) { const s = Math.random() < 0.5 ? 1 : -1; wsp.spray(f.x + Math.sin(f.h) * 0.7 + Math.cos(f.h) * s * 0.25, lvl, f.z + Math.cos(f.h) * 0.7 - Math.sin(f.h) * s * 0.25, Math.sin(f.h) * 1.2, 1.6, Math.cos(f.h) * 1.2, 5); wsp.spray(f.x - Math.sin(f.h) * 0.9, lvl, f.z - Math.cos(f.h) * 0.9, 0, 1.5, 0, 4) } } }
      }
      const inTuner = () => !foot && !ride && (car.lvl ?? 0) === 0 && Math.abs(car.x - TUNER.stand.x) < 3.4 && Math.abs(car.z - TUNER.stand.z) < 5 && (car.y ?? 0) < 1.5
      const tuneShow = () => { setTunerUi({ kind: eff.kind, name: eff.id === me.id && me.name !== 'Du' ? me.name : 'Dein Auto', color: paintTo || eff.color, glow: eff.ug, up: eff.up ?? { motor: 0, reifen: 0, bremse: 0 }, price: tunePrice, mine: !!eff.id, glowOk: canGlow(eff.kind) }) }
      const tuneOpen = () => {
        if (tuneOn || !tunerFx) return
        if (hunted() || stars > 0) { say('Mia: „Mit der Polizei im Nacken? Komm wieder, wenn die Luft rein ist.“'); return }
        if (['tank', 'heli', 'armycar', 'swat', 'quad'].includes(eff.kind) || myRole) { say('Mia: „An so was schraube ich nicht.“'); return }
        tuneOn = true; tuneAway = false; tuneH = car.h; tuneT0 = tunerFx.turn(); inp.current = { gas: false, brake: false, left: false, right: false, fly: false, jump: false }; runRef.current = false; car = { ...car, v: 0, steer: 0, slip: 0 }; sfx('open'); tunePrice = null; tuneShow()
        if (eff.id) { const id = eff.id; void carList().then((l) => { if (dead || eff.id !== id) return; tunePrice = l.find((c) => c.id === id)?.price ?? null; if (tuneOn) tuneShow() }).catch(() => undefined) }
      }
      const tunePaint = () => {
        const c = paintTo; paintTo = ''; const { id, ug } = eff, v = { ...car }; setVehicle(eff.kind, c, topNow, eff.up, false); eff.id = id; eff.ug = ug; car = v
        if (id) { setColor(id, c); if (id === me.id) own.color = c }
      }
      tuneRef.current = {
        paint: (c) => { if (!tuneOn || !/^#[0-9a-f]{6}$/i.test(c)) return; paintTo = c; paintAt = performance.now() + 380; tunerFx?.spray(c); sfx('swing'); tuneShow() },
        glow: (c) => { if (!tuneOn || (c && !validGlow(c))) return; eff.ug = c; if (eff.id) setGlow(eff.id, c); sfx('pick'); tuneShow() },
        up: async (p) => {
          if (!tuneOn || !eff.id) return 'Das geht nur mit deinem eigenen Auto.'
          const id = eff.id
          try {
            const q = await carUpgrade(id, p); if (dead) return null
            walletRef.current?.setBalance(q.koins); const n = { motor: q.motor, reifen: q.reifen, bremse: q.bremse }; if (id === me.id) own.up = n
            if (eff.id === id) { eff.up = n; myStats = mkStats() } sfx('drill'); if (tuneOn) tuneShow(); return null
          } catch (e) { return errorMessage(e) }
        },
        close: () => { if (!tuneOn) return; if (paintTo) tunePaint(); tuneOn = false; setTunerUi(null); car = { ...car, h: Math.PI, v: 0 }; vOrbit = 0; vPitch = 0; say('Mia: „Steht dir! Gute Fahrt.“') },
      }
      const tickTuner = (dt: number) => {
        if (!tunerFx || !tuner) return
        const p = foot ?? car, d = Math.hypot(p.x - TUNER.garage.x, p.z - TUNER.garage.z), now = performance.now(); tunerFx.group.visible = tuner.visible = d < 260
        if (d < 260) { tunerFx.tick(now, dt, d < 38, tuneOn); poseWalker(tuner, now0() / 1000, 0.1, 0, false) }
        if (!inTuner()) { if (tuneOn) tuneRef.current.close(); tuneAway = true; return }
        if (!tuneOn) { if (tuneAway && Math.abs(car.v) < 0.8) { tuneAway = false; tuneOpen() } return }
        if (rescue || jail || hunted()) { tuneRef.current.close(); return }
        car = { ...car, x: car.x + (TUNER.stand.x - car.x) * Math.min(1, dt * 4), z: car.z + (TUNER.stand.z - car.z) * Math.min(1, dt * 4), v: 0, h: wrapA(tuneH + tunerFx.turn() - tuneT0) }
        const c = tunerFx.mist(); if (c && Math.random() < dt * 30) { const a = Math.random() * 6.28; fx.emit('smoke', car.x + Math.cos(a) * 2.2, 0.8 + Math.random() * 1.2, car.z + Math.sin(a) * 2.6, Math.cos(a), 0.6, Math.sin(a), 0.8) }
        if (paintTo && now > paintAt) tunePaint()
      }
      // ── Jubiläums-Auto: Münz-Kompass, Gold-Turbo, Sprung, Magnet ──
      let zw = newZwei(), zKey = '', zAt = 0
      const zArrow = (() => {
        const g = new THREE.Group(), s = new THREE.Shape(); for (const [i, [x, y]] of ([[0, 1], [0.62, 0.1], [0.25, 0.1], [0.25, -0.8], [-0.25, -0.8], [-0.25, 0.1], [-0.62, 0.1]] as const).entries()) if (i) s.lineTo(x, y); else s.moveTo(x, y)
        const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }).rotateX(Math.PI / 2).scale(0.62, 0.62, 0.62), new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 0.85, roughness: 0.22, emissive: 0xb07408, emissiveIntensity: 0.7 })); m.userData.noCast = true; g.add(m); g.visible = false; if (isCity) scene.add(g); return g
      })()
      cleanups.push(() => { scene.remove(zArrow) })
      const zweiOn = () => isCity && !foot && !ride && isZwei(eff.kind) && wreck <= 0
      const tickZwei = (dt: number) => {
        if (!zweiOn()) { zArrow.visible = false; zCoin = -1; zw = stepZwei(zw, false, dt); if (zKey) { zKey = ''; setZweiUi(null) } return }
        const now = performance.now(), L = goldCoins(); if (now - zAt > 500) { zAt = now; zCoin = nextCoin(L, gold.got, car.x, car.z, zCoin) }
        zw = stepZwei(zw, runRef.current && !tuneOn, dt)
        if (zw.on && Math.random() < dt * 70) for (const s of [-0.3, 0.3]) fx.emit('gold', car.x - Math.sin(car.h) * 2.5 + Math.cos(car.h) * s, carY(car) + 0.45, car.z - Math.cos(car.h) * 2.5 - Math.sin(car.h) * s, -Math.sin(car.h) * 6, 0.4, -Math.cos(car.h) * 6, 0.75)
        // Sprung: aus dem Fahren oder Stehen, mit goldenem Ring
        if (inp.current.fly && zw.jump <= 0 && !tuneOn && (car.lvl ?? 0) === 0 && (car.y ?? 0) <= camGround(car.x, car.z) + 0.35 && !buildingAt(car.x, car.z)) { zw = { ...zw, jump: JUMP_CD }; car = { ...car, y: (car.y ?? 0) + 0.4, vy: JUMP_V }; sfx('swing'); for (let i = 0; i < 26; i++) { const a = i * 0.2417; fx.emit('gold', car.x + Math.cos(a) * 1.4, carY(car) + 0.1, car.z + Math.sin(a) * 1.4, Math.cos(a) * 6, 0.5, Math.sin(a) * 6, 0.6) } }
        const c = zCoin >= 0 ? L[zCoin] : null, dist = c ? Math.hypot(c.x - car.x, c.z - car.z) : 0
        zArrow.visible = !!c && !tuneOn && camRef.current !== 1; let deg = 0
        if (c) { const a = Math.atan2(c.x - car.x, c.z - car.z); deg = (-wrapA(a - car.h) * 180) / Math.PI; zArrow.position.set(car.x, carY(car) + 2.25 + Math.sin(now / 380) * 0.08, car.z); zArrow.rotation.y = a }
        const ui = { d: c ? Math.round(dist / (dist < 60 ? 1 : 5)) * (dist < 60 ? 1 : 5) : null, roof: c?.on === 'dach', deg: Math.round(deg / 8) * 8, charge: Math.round(zw.charge * 20) / 20, jump: zw.jump <= 0 }, k = JSON.stringify(ui); if (k !== zKey) { zKey = k; setZweiUi(ui) }
      }
      // ── Fenster der Stadt (features/world): Bereiche der Website an ihren Orten oder über das Handy ──
      const placePos = (id: PlaceId): { x: number; z: number } | null => {
        const p = foot ?? car, kind = ({ bank: 'bank', laden: 'shop', spielhalle: 'arcade', casino: 'casino', autohaus: 'cars', halle: 'paintball', arena: 'gym', wache: 'police' } as Partial<Record<PlaceId, PoiKind>>)[id]
        if (id === 'handy') return null; if (id === 'toni') return placeOf('toni'); if (id === 'schule') { const q = PLACES.find((x) => x.name === 'Schule')!; return { x: q.x, z: q.z } }
        const q = pois().filter((x) => x.kind === kind).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; return q ? { x: q.x + q.nx * 3, z: q.z + q.nz * 3 } : null
      }
      hubDist.current = (id) => { const q = placePos(id), p = foot ?? car; return q ? Math.round(Math.hypot(q.x - p.x, q.z - p.z)) : null }
      hubGo.current = (id) => { const q = placePos(id); if (q) navSetRef.current(q) }
      hubAsk.current = (path, phone = path === '/handy') => {
        if (hubOn.current) { setHubUi((o) => ({ path, phone, n: (o?.n ?? 0) + 1 })); return }
        if (path === '/verwaltung' && !staffRef.current) { say('Hier dürfen nur Mods und Admins rein.'); return }
        if (hunted() && !phone) { say('Jetzt nicht – häng erst die Polizei ab! Das Handy geht aber (Tab).'); return }
        if (table) seatLeave(); if (tuneOn) tuneRef.current.close()
        inp.current = { gas: false, brake: false, left: false, right: false, fly: false, jump: false }; runRef.current = false; shootKey.current = false; if (document.pointerLockElement) document.exitPointerLock()
        sfx('open'); setHubUi((o) => ({ path, phone, n: (o?.n ?? 0) + 1 }))
      }
      // Leuchtende Symbole über den Stellen
      const hubMarks = isCity ? pois().flatMap((q) => q.spots.filter((x) => x.kind === 'hub' && x.to !== '/verwaltung').map((x) => {
        const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); if (g) { const o = g.createRadialGradient(64, 64, 10, 64, 64, 62); o.addColorStop(0, POI_COLOR[q.kind]); o.addColorStop(0.7, `${POI_COLOR[q.kind]}aa`); o.addColorStop(1, `${POI_COLOR[q.kind]}00`); g.fillStyle = o; g.fillRect(0, 0, 128, 128); g.font = '66px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(HUB_ICON[x.to ?? ''] ?? '📱', 64, 70) }
        const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.scale.setScalar(0.95); m.position.set(x.x, 2.7, x.z); m.visible = false; scene.add(m); return m
      })) : []
      cleanups.push(() => { for (const m of hubMarks) scene.remove(m) })
      let hubHunt = false
      const tickHub = () => {
        const p = foot ?? car, t = performance.now() / 600; hubMarks.forEach((m, i) => { m.visible = Math.hypot(m.position.x - p.x, m.position.z - p.z) < 26; m.position.y = 2.7 + Math.sin(t + i) * 0.09 })
        if (!hubOn.current) return
        // Bei der Jagd schützt das Handy nicht: Wer erwischt wird, legt es weg
        if (hubHunt && (jail || rescue || footKo > 0 || wreck > 0)) { hubOn.current = false; hubHunt = false; hubShut.current(); return }
        hubHunt = hunted(); if (foot && !hubHunt) foot = { ...foot, inv: Math.max(foot.inv, 1) }
      }
      // ── Casino-Raub als erster Auftrag: kommt kurz nach dem Start von selbst, mit Weg zum Hehler ──
      let offerT = 0, offered = lsGet('vt-race-offer', '') === 'aus' && !(saison(Date.now()) && !loadDone().silvester)
      const tickOffer = (dt: number) => {
        if (offered || !online || covered.current) return
        offerT += dt; if (offerT < 5) return
        if (saison(Date.now()) && !loadDone().silvester && lsGet('vt-silv-karte', '') !== new Date().toDateString()) { if (!silv || quest || jail || rescue || hunted()) return; offered = true; lsSet('vt-silv-karte', new Date().toDateString()); if (document.pointerLockElement) document.exitPointerLock(); inp.current = { gas: false, brake: false, left: false, right: false, fly: false, jump: false }; setSilvKarte(true); return }
        if (quest || cs || jail || rescue || hunted() || stars > 0 || myRole || dutyRef.current || loadDone().casino) { if (loadDone().casino) offered = true; return }
        offered = true; questStart(); quest = startQuest('casino'); questNav(); sfx('open'); say('Neuer Auftrag: Rudi, der Hehler, plant den Casino-Raub. Der Pfeil am Tacho zeigt den Weg. (J = Aufträge)')
      }
      /** Beute-Anzeige: was der laufende Diebstahl gerade wert ist */
      let cashKey = ''
      const tickCash = () => {
        const bank = !!chase?.heist && !chase.over && myRole === 'bandit' && !iCaught
        const mus = museum?.ui()
        const ui = mus ? mus : cs ? { icon: '🎰', text: csText(), val: csN ? csVal : null, info: 'bis 3.000 Coins' }
          : cvBag ? { icon: '💼', text: hunted() ? 'Häng die Polizei ab' : 'Bring die Taschen weg', val: cvBag * BAG_VALUE }
          : bank && (vaultOpen || ventOpen || lootN) ? { icon: '🏦', text: hunted() && lootN ? 'Beute aus der Bank' : 'Pack den Tresor leer', val: bankShare(lootV, chase!.bandits.length) }
          : lootN && chase?.extra === 'jewel' ? { icon: '💎', text: lootN < LOOT_MIN.jewel ? `Noch ${LOOT_MIN.jewel - lootN} Stücke, dann lohnt es sich` : 'Schmuck eingepackt', val: null, info: '30–70 Coins' }
          : robbery ? { icon: '💰', text: 'Kasse', val: null, info: '30–70 Coins' }
          : hotCar && !foot && !ride ? { icon: '🚗', text: canSell() ? (hunted() ? 'Häng erst die Polizei ab' : 'Drück G zum Verkaufen') : 'Beim Hehler bekommst du', val: fencePrice(eff.kind, (car.dmg / DMG_MAX) * 100) } : null
        const k = JSON.stringify(ui); if (k !== cashKey) { cashKey = k; setCashUi(ui) }
      }
      const tickArmyBase = (nowT: number) => {
        for (const [i, t] of [...armyGone]) if (nowT > t) { armyGone.delete(i); const m = armyMeshes[i]; if (m) m.visible = true }
      }
      /** Zaun überklettern: auf die andere Seite springen (von außen hinein, von innen hinaus) */
      const climbFence = (spot: { x: number; z: number }) => {
        if (!foot) return
        const dx = spot.x - ARMY.cx, dz = spot.z - ARMY.cz, axisX = Math.abs(Math.abs(dx) - ARMY.half) < 1, sg = Math.sign(axisX ? dx : dz)
        const inside = Math.abs(foot.x - ARMY.cx) < ARMY.half && Math.abs(foot.z - ARMY.cz) < ARMY.half
        const dir = inside ? sg : -sg, line = (axisX ? ARMY.cx : ARMY.cz) + sg * ARMY.half
        foot = axisX ? { ...foot, x: line + dir * 2.4, y: foot.y + 3, vy: 6 } : { ...foot, z: line + dir * 2.4, y: foot.y + 3, vy: 6 }
        say(inside ? 'Du kletterst aus dem Gelände.' : 'Du kletterst über den Zaun!')
      }
      const armySt: Record<string, CarStats> = {}
      const armyBox = (i: number): Obb => { const v = ARMY.vehicles[i], d = v.kind === 'tank' ? [1.85, 3.65] : v.kind === 'heli' ? [1.25, 2.9] : [1.15, 2.4]; return { x: v.x, z: v.z, h: v.h, hw: d[0], hl: d[1] } }
      /** Stehendes Armee-Fahrzeug, neben dem man steht */
      const armyNear = (f: { x: number; z: number; y: number }): number => { if (f.y > 3 || Math.abs(f.x - ARMY.cx) > 60 || Math.abs(f.z - ARMY.cz) > 60) return -1; let b = -1, bd = 3.2; ARMY.vehicles.forEach((_, i) => { if (armyGone.has(i)) return; const d = obbDist(armyBox(i), f.x, f.z); if (d < bd) { bd = d; b = i } }); return b }
      /** Panzer der Armee, der einen jagt und gerade langsam genug ist, um aufzuspringen */
      const tankNear = (f: { x: number; z: number; y: number }): PBot | null => { if (f.y > 3) return null; let b: PBot | null = null, bd = 3; for (const pb of pbots) { if (pb.kind !== 'tank' || pb.carGone || Math.abs(pb.car.v) > 6 || Math.abs((pb.car.y ?? 0) - f.y) > 2) continue; const d = obbDist({ x: pb.car.x, z: pb.car.z, h: pb.car.h, hw: 1.85, hl: 3.65 }, f.x, f.z); if (d < bd) { bd = d; b = pb } } return b }
      // ── Einsteigen in Panzer, Hubschrauber und Waffenauto: außen herum, hochklettern, Luke/Haube/Tür auf, hinein ──
      interface Board { kind: BoardKind; route: Array<[number, number]>; mesh: import('three').Group; car: () => { x: number; z: number; h: number; y?: number }; turY: () => number; enemy: boolean; ok: () => boolean; take: () => void; t: number; side: 1 | -1; drv: import('three').Group | null; snd: number; /** Aussteigen: dieselbe Bewegung rückwärts, Dauer in s */ rev?: number }
      let board: Board | null = null
      const endBoard = () => { if (!board) return; tellEntry(null); openOf(board.mesh)?.(0, board.side); if (board.drv) scene.remove(board.drv); board = null; if (footMesh) { footMesh.visible = true; footMesh.scale.setScalar(1) } }
      cleanups.push(() => endBoard())
      const startBoard = (n: Pick<Board, 'kind' | 'mesh' | 'car' | 'turY' | 'enemy' | 'ok' | 'take'>) => {
        const f = foot as Walker | null; if (!f || board || jack) return
        const c = n.car(), from = toCar(c, f.x, f.z); let drv: import('three').Group | null = null
        if (n.enemy) { drv = rs.makeWalker('#4d5d3a', '#3f4f2f', undefined, undefined, 'soldat', 77); drv.visible = false; scene.add(drv) }
        const side = boardSide(from); leaveDoor?.rig.drop(); leaveDoor = null; board = { ...n, t: 0, route: boardRoute(n.kind, from, side), side, drv, snd: 0 }; tellEntry({ m: 'b', k: n.kind, c: '#4d5d3a', x: c.x, y: c.y ?? 0, z: c.z, h: c.h, s: side, a: n.turY(), r: board.route, e: n.enemy, o: 0, w: 0.3, b: 2 }); say(n.enemy ? 'Rauf auf den Panzer!' : n.kind === 'tank' ? 'Du kletterst in den Panzer …' : n.kind === 'heli' || n.kind === 'jet' ? 'Rauf ins Cockpit …' : 'Rein in das Waffenauto …')
      }
      /** Aussteigen aus Jet und Hubschrauber: Haube auf, aufstehen, Leiter hinunter */
      const startLeave = (kind: BoardKind, mesh: import('three').Group, c: () => { x: number; z: number; h: number; y?: number }, side: 1 | -1) => {
        if (!foot || board || !openOf(mesh)) return
        const at = kind === 'heli' ? 1.55 : 1.85, z = kind === 'heli' ? 1.75 : 2.75, route: Array<[number, number]> = [[(at + 1.1) * side, z - 0.3], [at * side, z]]; let T = walkTime(route); while (!boardAt(kind, T, route, side).done && T < 12) T += 0.05
        board = { kind, mesh, car: c, turY: () => 0, enemy: false, ok: () => true, take: () => undefined, t: 0, route, side, drv: null, snd: 0, rev: T - 0.06 }
      }
      const boardT = (b: Board) => (b.rev ? Math.max(0, b.rev - b.t * 1.15) : b.t)
      const tickBoard = (dt: number): boolean => {
        if (!board) return false
        const f = foot as Walker | null, b = board; if (!f || footKo > 0 || rescue || jail || !b.ok()) { endBoard(); return false }
        b.t += dt; const c = b.car(), p = boardAt(b.kind, boardT(b), b.route, b.side, b.turY(), b.enemy), at = besideCar(c, p.x, p.z)
        footOrbit += ((b.kind === 'tank' ? 0 : -b.side * 0.75) - footOrbit) * Math.min(1, dt * 3)
        foot = { ...f, x: at.x, z: at.z, y: (c.y ?? 0) + Math.max(0, p.y), h: f.h + wrapA(c.h - f.h) * Math.min(1, dt * 4), vx: 0, vy: 0, vz: 0, stun: 0, inv: 0.5, sp: 0, ph: f.ph + dt * 9 }
        openOf(b.mesh)?.(p.hatch, b.side); if (p.climb > 0.5 && b.snd === 0) { b.snd = 1; sfx('punch') } if (p.hatch > 0.05 && b.snd < 2) { b.snd = 2; sfx('open') } else if (b.snd === 2 && p.sink > 0.98) { b.snd = 3; sfx('open') }
        { const ro = b.mesh.userData.rotor as import('three').Object3D | undefined, tr = b.mesh.userData.tailRotor as import('three').Object3D | undefined; if (ro && p.spool > 0) { ro.rotation.y += dt * 36 * p.spool * p.spool; if (tr) tr.rotation.x += dt * 45 * p.spool * p.spool } }
        if (b.rev) { if (b.t * 1.15 < b.rev) return true; openOf(b.mesh)?.(0, b.side); board = null; footOrbit = 0; if (footMesh) { footMesh.visible = true; footMesh.scale.setScalar(1) } return true }
        if (!p.done) return true
        if (b.drv) { const w = b.drv; peds.push({ w: { ...newWalker(w.position.x, w.position.z, w.rotation.y, 0), stun: 1.3 }, m: w, ax: 0, lane: Math.round(w.position.x / CITY.pitch) * CITY.pitch + 13, dir: 1, st: 'flee', t: 16, hp: 30, cd: 0 }); b.drv = null }
        openOf(b.mesh)?.(0, b.side); board = null; footOrbit = 0; b.take(); if (!foot && !ride) engineOn(b.kind); return true
      }
      /** Motor springt an: Rauch aus dem Auspuff, beim Hubschrauber wirbelt Staub auf */
      // ── Mitfahrer steigen in den SWAT-Wagen hinten durch die Doppeltür ein ──
      let rear: { mesh: import('three').Group; rig: DoorRig | null; car: () => { x: number; z: number; h: number; y?: number }; route: Array<[number, number]>; seat: number; t: number; snd: number; ok: () => boolean; take: () => void } | null = null
      /** Hecktüren, die nur kurz auf- und zugehen (Aussteigen) */
      const rearShow: Array<{ rig: DoorRig; t: number; dur: number }> = []
      const showRear = (mesh: import('three').Group, dur: number) => { const rig = openRig(THREE, mesh, true); if (rig) { rearShow.push({ rig, t: 0, dur }); sfx('open') } }
      const endRear = () => { if (!rear) return; tellEntry(null); rear.rig?.drop(); rear = null; footOrbit = 0; footMesh?.scale.setScalar(1) }
      cleanups.push(() => { endRear(); for (const q of rearShow) q.rig.drop() })
      const startRear = (mesh: import('three').Group, c0: () => { x: number; z: number; h: number; y?: number }, color: string, seat: number, ok: () => boolean, take: () => void) => {
        const f = foot as Walker | null; if (!f || rear || jack || board) return
        const c = c0(), from = toCar(c, f.x, f.z), route = rearRoute(from); leaveDoor?.rig.drop(); leaveDoor = null
        rear = { mesh, rig: openRig(THREE, mesh, true), car: c0, route, seat, t: 0, snd: 0, ok, take }; tellEntry({ m: 'h', k: 'swat', c: color, x: c.x, y: c.y ?? 0, z: c.z, h: c.h, s: 1, a: seat, r: route, e: false, o: 0, w: 1, b: 2.5 }); say('Hinten rein in den SWAT-Wagen …')
      }
      const tickRearShow = (dt: number) => {
        for (let i = rearShow.length - 1; i >= 0; i--) { const q = rearShow[i]; q.t += dt; q.rig.set(Math.min(1, q.t / 0.25) * Math.max(0, Math.min(1, (q.dur - q.t) / 0.35))); if (q.t > q.dur) { q.rig.drop(); rearShow.splice(i, 1) } }
      }
      const tickRear = (dt: number): boolean => {
        if (!rear) return false
        const f = foot as Walker | null, r = rear; if (!f || footKo > 0 || rescue || jail || !r.ok()) { endRear(); return false }
        r.t += dt; const c = r.car(), p = rearAt(r.t, r.route, r.seat), at = besideCar(c, p.x, p.z)
        footOrbit += (0.35 - footOrbit) * Math.min(1, dt * 3); r.rig?.set(p.door); if (p.door > 0.05 && !r.snd) { r.snd = 1; sfx('open') }
        foot = { ...f, x: at.x, z: at.z, y: (c.y ?? 0) + p.y, h: f.h + wrapA(c.h - f.h) * Math.min(1, dt * 5), vx: 0, vy: 0, vz: 0, stun: 0, inv: 0.5, sp: p.walk ? 4 : 0, ph: f.ph + dt * (p.walk ? 10 : 0) }
        if (!p.done) return true
        r.rig?.drop(); rear = null; footOrbit = 0; sfx('open'); r.take(); return true
      }
      const engineOn = (kind: BoardKind) => {
        const y = (car.y ?? 0) + 0.3, sn = Math.sin(car.h), cs = Math.cos(car.h); camKick = Math.min(1.6, camKick + 0.7); sfx('open')
        if (kind === 'heli') for (let i = 0; i < 26; i++) { const a = i * 0.242; fx.emit('smoke', car.x + Math.cos(a) * 2.6, y, car.z + Math.sin(a) * 2.6, Math.cos(a) * 7, 0.5 + Math.random(), Math.sin(a) * 7, 0.7) }
        else for (let i = 0; i < 14; i++) { const l = kind === 'tank' ? 3.8 : 2.5, u = (i % 2 ? 1 : -1) * 0.8; fx.emit('smoke', car.x - sn * l + cs * u, y + 0.7, car.z - cs * l - sn * u, -sn * (2 + Math.random() * 3), 0.8 + Math.random() * 1.6, -cs * (2 + Math.random() * 3), 0.8) }
      }
      // Mitspieler steigen ein: dieselbe Animation bei allen
      const armyAt = (e: Entry) => ARMY.vehicles.findIndex((v, i) => v.kind === e.k && !armyGone.has(i) && !!armyMeshes[i] && Math.hypot(v.x - e.x, v.z - e.z) < 1.5)
      if (online && isCity) entries = new EntryShow({
        scene,
        figure: (u) => { const r = remotes.get(u); return r?.wk && r.mesh ? r.mesh : null }, gone: (u) => { const r = remotes.get(u); return !r || !r.wk || !!r.rd || !!planeKindOf(r.gr ?? 0) },
        find: (e) => {
          if (e.k === 'jet') return parkedPlanes.find((q) => q.kind === PLANE_BIT.jet && Math.hypot(q.x - e.x, q.z - e.z) < 2)?.mesh ?? slotJet(AIRPORT.jetSlots.findIndex((q) => Math.hypot(q.x - e.x, q.z - e.z) < 2))
          const i = armyAt(e); if (i >= 0) return armyMeshes[i]!
          if ((e.m === 'h' ? eff.kind === 'swat' : e.m === 't' && eff.kind === e.k) && !foot && !ride && Math.hypot(car.x - e.x, car.z - e.z) < 6) return myMesh
          let m: import('three').Group | null = null, bd = 5; const look = (kind: string, x: number, z: number, q?: import('three').Group) => { const d = Math.hypot(x - e.x, z - e.z); if (q && kind === e.k && d < bd) { bd = d; m = q } }
          for (const r of remotes.values()) if (!r.wk && !r.rd && fresh(r)) look(r.kind, r.x, r.z, r.mesh)
          for (const p of parked) look(p.kind, p.car.x, p.car.z, p.mesh)
          for (const pb of pbots) if (!pb.carGone) look(pb.kind, pb.car.x, pb.car.z, pb.mesh)
          return m
        },
        car: (kind, color) => (kind === 'jet' ? makeAircraft(THREE, 'jet') : rs.makeCar(kind, color, '', false)),
        driver: (soldier) => (soldier ? rs.makeWalker('#4d5d3a', '#3f4f2f', undefined, undefined, 'soldat', 77) : rs.makeWalker(PED_COL[Math.floor(Math.random() * PED_COL.length)], '#334155', undefined, undefined, 'zivil', Math.floor(Math.random() * 900))),
        rig: (m, back, side, second) => openRig(THREE, m, back, side, second), ground: (x, z, y) => feetY(x, z, y),
        took: (e) => { const i = remotes.get(e.u)?.kind === e.k ? armyAt(e) : -1; if (i >= 0) { armyGone.set(i, performance.now() + 120000); armyMeshes[i]!.visible = false } },
        sfx: (n, x, z) => sfx(n, Math.hypot(x - (foot ?? car).x, z - (foot ?? car).z)),
      })
      cleanups.push(() => entries?.drop())
      const boardPose = (now: number) => {
        if (!board || !footMesh || !foot) return
        const b = board, p = boardAt(b.kind, boardT(b), b.route, b.side, b.turY(), b.enemy); poseBoard(footMesh, b.mesh, p, foot.ph); if (egoOn) footMesh.visible = false
        if (b.drv && p.out >= 0) poseThrown(b.drv, b.mesh, p.out, b.side, now / 90)
      }
      /** Feindlichen Panzer kapern: Fahrer raus, selbst rein */
      const captureTank = (pb: PBot) => startBoard({ kind: 'tank', mesh: pb.mesh, car: () => pb.car, turY: () => pb.tur?.y ?? 0, enemy: true, ok: () => pbots.includes(pb) && !pb.carGone, take: () => {
        const y0 = pb.tur ?? { y: 0, p: 0 }; scene.remove(pb.mesh); pbots = pbots.filter((q) => q !== pb); car = { ...car, ...pb.car, v: 0, dmg: 0, hit: 0, steer: 0, slip: 0 }
        foot = null; if (footMesh) { scene.remove(footMesh); footMesh = null }
        setVehicle('tank', '#4d5d3a', null, undefined, false); myMesh.visible = true; tur = { ...y0 }; starCd = 0; addStar(1); say('Panzer gekapert! Maus zielt mit dem Turm, Klick oder F feuert, WASD fährt.')
      } })
      const stealArmy = (spot: { x: number; z: number }, now = false) => {
        const kind = (spot as { kind?: string }).kind
        let i = ARMY.vehicles.findIndex((v) => Math.hypot(v.x - spot.x, v.z - spot.z) < 0.5)
        // Schlüsselbrett in der Kaserne: das nächste freie Fahrzeug dieser Art im Hof
        if (i < 0) i = ARMY.vehicles.findIndex((v, k) => v.kind === kind && !armyGone.has(k))
        const v = ARMY.vehicles[i]
        if (!foot) return
        if (!v || armyGone.has(i)) { say('Das Fahrzeug ist weg – es kommt bald ein neues.'); return }
        if (!now && armyMeshes[i] && isBoardKind(v.kind)) { if (armyNear(foot) !== i) { const p = besideCar(v, HULL[v.kind].at[0] + 1.2, -0.8); foot = { ...foot, x: p.x, z: p.z, y: 0.1, h: v.h, lvl: 0, vx: 0, vy: 0, vz: 0 } } startBoard({ kind: v.kind, mesh: armyMeshes[i]!, car: () => ({ x: v.x, z: v.z, h: v.h, y: 0 }), turY: () => 0, enemy: false, ok: () => !armyGone.has(i), take: () => stealArmy(spot, true) }); return }
        armyGone.set(i, performance.now() + 120000); const am = armyMeshes[i]; if (am) am.visible = false
        car = { ...car, x: v.x, z: v.z, h: v.h, v: 0, y: v.kind === 'heli' ? 1 : 0, vy: 0, fly: 0, lvl: 0, dmg: 0, hit: 0, steer: 0, slip: 0 }
        foot = null; if (footMesh) { scene.remove(footMesh); footMesh = null }
        setVehicle(v.kind, '#4d5d3a', null, undefined, false); myMesh.visible = true
        setStars(Math.max(stars, v.kind === 'heli' ? 4 : v.kind === 'tank' ? 3 : 2))
        say(v.kind === 'heli' ? 'Hubschrauber geklaut! W/S fliegen, A/D drehen, E hoch, R runter, Q/Tippen schießt.' : v.kind === 'tank' ? 'Panzer geklaut! Maus oder Wischen zielt mit dem Turm, Klick oder F feuert, WASD fährt.' : 'Waffenauto geklaut!')
        if (!chase) startWanted('army', 'Armee-Fahrzeug geklaut – die Polizei und die Armee jagen dich!')
        armyWave()
      }
      let armyReq = { id: '', h: 0, t: 0 }
      const mkArmy = (kind: 'tank' | 'heli', i: number): PBot => {
        const name = kind === 'tank' ? `Panzer ${i + 1}` : `Kampfheli ${i + 1}`
        const mesh = rs.makeCar(kind, '#4d5d3a', name, false); scene.add(mesh)
        const pads = ARMY.vehicles.filter((q) => q.kind === 'heli')
        const pos = kind === 'tank' ? { x: ARMY.cx - 12 + (i % 3) * 12, z: ARMY.cz - 54, h: Math.PI } : { x: pads[i % pads.length].x + (i >= 2 ? 6 : 0), z: ARMY.cz - 8, h: 0 }
        return { id: `pb-${(online?.userId ?? 'x').slice(0, 6)}-a${kind[0]}${i}`, name, kind, color: '#4d5d3a', car: { ...startCar(track, 0), x: pos.x, z: pos.z, h: pos.h, v: 0, y: kind === 'heli' ? 1 : 0 }, st: statsFor(kind, kind === 'tank' ? 70 : 250), mem: { stuck: 0 }, mesh }
      }
      /** 4 Sterne: 2 Hubschrauber + 3 Panzer; jeder weitere Stern +1 Hubschrauber und +1 Panzer */
      /** Feindliche Iron Mans (ab 8 Sternen; vorher kommt ab 6 die KSK): fliegen um dich, feuern Lenkraketen, die sogar Panzer zerstören */
      /** Im KSK-Bunker (Halle/Fahrstuhl) wird weder geschossen noch hineingeschossen */
      const safe = { garage: false, plane: false }
      const inBunkerNow = () => safe.garage || safe.plane || (!!foot && (foot.lvl === -2 || foot.lvl === -3 || foot.lvl === -4 || (foot.y < -2 && inBunkerHall(foot.x, foot.z))))
      const nowMs = () => performance.now()
      let bunkerNoFire = 0
      type IronBot = { m: import('three').Group; x: number; y: number; z: number; h: number; cd: number; hits: number; dead: number; ph: number }
      const ironBots: IronBot[] = []
      let ironReq = { id: '', n: 0 }
      const mkIronBot = () => {
        const me = foot ?? car, a = Math.random() * Math.PI * 2
        const m = rs.makeWalker('#1f2937', '#111827'); addGear(THREE, m, 64); scene.add(m)
        ironBots.push({ m, x: me.x + Math.sin(a) * 150, y: 45, z: me.z + Math.cos(a) * 150, h: 0, cd: 2.5 + Math.random() * 2, hits: 0, dead: 0, ph: Math.random() * 6 })
      }
      const ironWave = () => {
        const c = chase
        if (!c || c.over || c.from !== online?.userId || stars < 8) return
        if (ironReq.id !== c.id) ironReq = { id: c.id, n: 0 }
        const want = Math.min(8, 2 + (stars - 8)), announce = ironReq.n === 0
        for (let k = 0; ironReq.n < want; ironReq.n++, k++) window.setTimeout(() => { if (!dead && chase === c && !c.over) mkIronBot() }, 2500 + 1800 * k)
        if (announce) say('Iron Mans greifen an – sie halten einiges aus und ihre Raketen zerstören sogar Panzer!')
      }
      const killIronBot = (ib: IronBot) => {
        if (ib.dead > 0) return
        ib.dead = 3; blastAt(ib.x, ib.y + 1, ib.z); say('Ein Iron Man ist abgestürzt!')
      }
      const dropIronBot = (ib: IronBot) => { scene.remove(ib.m); const ix = ironBots.indexOf(ib); if (ix >= 0) ironBots.splice(ix, 1) }
      const tickIronBots = (dt: number) => {
        if (ironBots.length && (!chase || chase.over || stars < 8)) { for (const ib of [...ironBots]) dropIronBot(ib); ironReq = { id: '', n: 0 } }
        const me = foot ?? car, my = foot ? foot.y : (car.y ?? 0)
        for (const ib of [...ironBots]) {
          ib.ph += dt
          if (ib.dead > 0) {
            ib.dead -= dt; ib.y -= 22 * dt; ib.m.rotation.x += dt * 3; ib.m.rotation.z += dt * 2
            fx.emit('fire', ib.x, ib.y + 1, ib.z, 0, 1, 0, 0.5)
            if (ib.y <= 0 || ib.dead <= 0) { blastAt(ib.x, Math.max(ib.y, 0.5) + 1, ib.z); dropIronBot(ib); continue }
          } else {
            const dx = me.x - ib.x, dz = me.z - ib.z, d = Math.hypot(dx, dz) || 1
            ib.h = Math.atan2(dx, dz)
            const want = d > 30 ? 1 : d < 18 ? -0.5 : 0, side = Math.sin(ib.ph * 0.7) * 10
            ib.x += (dx / d * want * 34 + dz / d * side) * dt; ib.z += (dz / d * want * 34 - dx / d * side) * dt
            const wy = Math.max(my + 14 + Math.sin(ib.ph) * 3, roofH(ib.x, ib.z) + 6)
            ib.y += Math.max(-12, Math.min(12, wy - ib.y)) * dt * 1.5
            ib.cd -= dt
            if (ib.cd <= 0 && d < 300) {
              ib.cd = 3.6 + Math.random() * 1.6
              launchRocket(ib.x + Math.sin(ib.h) * 0.7, ib.y + 1.2, ib.z + Math.cos(ib.h) * 0.7, me.x - ib.x, my + 1 - (ib.y + 1.2), me.z - ib.z, false, () => { const m2 = foot ?? car; return { x: m2.x, y: (foot ? foot.y : (car.y ?? 0)) + 1, z: m2.z } }, 48, 1.5, true)
            }
            fx.emit('fire', ib.x, ib.y + 0.05, ib.z, (Math.random() - 0.5) * 2, -7, (Math.random() - 0.5) * 2, 0.3)
            ib.m.rotation.set(0, ib.h, 0)
          }
          ib.m.position.set(ib.x, ib.y, ib.z)
          poseWalker(ib.m, ib.ph * 2, 0, 0, false)
          ib.m.children[0].rotation.x = ib.dead > 0 ? ib.m.children[0].rotation.x : -0.25
        }
      }
      cleanups.push(() => { for (const ib of ironBots) scene.remove(ib.m) })
      // ═══ Update 168: Kampfjets (ab 5 Sternen), Star-Wars-Schiffe (ab 10) und das Schwarze Loch des Admins ═══
      type AirBot = { kind: AirKind; m: import('three').Group; x: number; y: number; z: number; h: number; pitch: number; v: number; cd: number; hits: number; dead: number; ph: number; mode: 'take' | 'fly' | 'away' | 'heim'; t: number; /** Treibstoff (s): danach dreht die Maschine ab */ tank: number }
      const airBots: AirBot[] = []
      let airReq = { id: '', n: 0 }
      const airKinds = (st: number): AirKind[] => {
        const l: AirKind[] = []
        if (st >= 5) for (let i = 0; i < Math.min(6, 2 + (st - 5)); i++) l.push('jet')
        if (st >= 10) for (let i = 0; i < Math.min(6, 2 + (st - 10) * 2); i++) l.push(i % 2 ? 'tie' : 'xwing')
        if (st >= 12) l.push('destroyer')
        return l
      }
      const mkAir = (kind: AirKind) => {
        const me = foot ?? car, my = foot ? foot.y : (car.y ?? 0), a = Math.random() * Math.PI * 2, m = makeAircraft(THREE, kind)
        m.rotation.order = 'YXZ'; scene.add(m)
        const jet = kind === 'jet', r = kind === 'destroyer' ? 420 : 320
        const x = jet ? AIRPORT.spawn.x : me.x + Math.sin(a) * r, z = jet ? AIRPORT.spawn.z : me.z + Math.cos(a) * r, y = jet ? 1.4 : my + (kind === 'destroyer' ? 150 : 70)
        if (!jet) { blastAt(x, y, z, '#a5d8ff'); fx.emit('smoke', x, y, z, 0, 0, 0, 1.2) }
        airBots.push({ kind, m, x, y, z, h: jet ? Math.PI / 2 : Math.atan2(me.x - x, me.z - z), pitch: 0, v: jet ? 0 : AIR_SPEC[kind].sp, cd: 4 + Math.random() * 3, hits: 0, dead: 0, ph: Math.random() * 6, mode: jet ? 'take' : 'fly', t: 0, tank: 50 + Math.random() * 14 })
      }
      const airWave = () => {
        const c = chase
        if (!c || c.over || c.from !== online?.userId || stars < 5) return
        if (airReq.id !== c.id) airReq = { id: c.id, n: 0 }
        const l = airKinds(stars), first = airReq.n === 0, had = airReq.n
        for (let k = 0; airReq.n < l.length; airReq.n++, k++) { const kd2 = l[airReq.n]; window.setTimeout(() => { if (!dead && chase === c && !c.over) mkAir(kd2) }, 3000 + 2200 * k) }
        if (first && stars >= 5) say('Kampfjets starten vom Flughafen – sie jagen dich mit Raketen!')
        if (stars >= 10 && had < l.length && l.slice(had).some((q) => q !== 'jet')) say('Star-Wars-Schiffe fallen aus dem Hyperraum – Laserfeuer!')
      }
      const killAir = (ab: AirBot) => { if (ab.dead > 0) return; ab.dead = 3; blastAt(ab.x, ab.y, ab.z); say(`${AIR_SPEC[ab.kind].name} abgeschossen!`) }
      const dropAir = (ab: AirBot) => { scene.remove(ab.m); const i = airBots.indexOf(ab); if (i >= 0) airBots.splice(i, 1) }
      const hitAir = (ab: AirBot, n: number) => { if (ab.dead > 0) return; ab.hits += n; if (ab.hits >= AIR_SPEC[ab.kind].hp) killAir(ab); else fx.emit('smoke', ab.x, ab.y, ab.z, 0, 1, 0, 0.5) }
      // Laserblitze der Star-Wars-Schiffe
      type Laser = { m: import('three').Mesh; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; dmg: number }
      const lasers: Laser[] = []
      const laserMats = [0xef4444, 0x22c55e].map((c) => new THREE.MeshBasicMaterial({ color: c }))
      const fireLaser = (x: number, y: number, z: number, tx: number, ty: number, tz: number, col: 0 | 1, dmg: number, sp = 150, big = 1) => {
        while (lasers.length > 60) { const o = lasers.shift(); if (o) scene.remove(o.m) }
        const dx = tx - x, dy = ty - y, dz = tz - z, l = Math.hypot(dx, dy, dz) || 1
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.2 * big, 0.2 * big, 4 * big), laserMats[col]); m.position.set(x, y, z); m.lookAt(tx, ty, tz); scene.add(m)
        lasers.push({ m, x, y, z, vx: dx / l * sp, vy: dy / l * sp, vz: dz / l * sp, t: 0, dmg })
      }
      /** Treffer durch Laser: Iron Man und KSK-Quad halten einiges aus (wie bei Raketen), alle anderen erleiden normalen Schaden */
      const laserHitMe = (dmg: number) => {
        if (inBunkerNow()) return
        if (foot && ironOn) { if (footKo > 0) return; foot = { ...foot, hp: Math.max(0, foot.hp - dmg), stun: ruck(foot.stun, 0.05) }; lastRegenHit = performance.now(); return }
        if (!foot && eff.kind === 'quad') { car = { ...car, dmg: Math.min(DMG_MAX, car.dmg + DMG_MAX * dmg / 200) }; return }
        hurtByShot(dmg, !!foot, true)
      }
      /** Im Weltall jagen einen nur noch Raketen: schneller als man selbst, aber träge. Wer kurz vor dem Treffer scharf abdreht, hängt sie ab. */
      let verfT = 5
      const verfolger = (dt: number, imAll: boolean) => {
        if (!imAll || !hunted() || stars < 1) { verfT = Math.max(verfT, 5); return }
        verfT -= dt; if (verfT > 0 || rockets.filter((r) => r.all).length >= Math.min(3, 1 + Math.floor(stars / 4))) return; verfT = 13 + Math.random() * 6
        const p = foot ?? car, y = foot ? foot.y : (car.y ?? 0), a = p.h + Math.PI + (Math.random() - 0.5) * 1.2, x = p.x + Math.sin(a) * 330, z = p.z + Math.cos(a) * 330, y0 = y + (Math.random() - 0.5) * 90
        launchRocket(x, y0, z, p.x - x, y - y0, p.z - z, false, () => { const m = foot ?? car; return { x: m.x, y: (foot ? foot.y : (car.y ?? 0)) + 1, z: m.z } }, 110, 0.62); Object.assign(rockets[rockets.length - 1], { all: true, nah: 1e9 }); sfx('alarm'); say('Verfolger-Rakete! Lass sie nah herankommen und dreh dann scharf ab.')
      }
      const tickAir = (dt: number) => {
        const imAll = (foot ? foot.y : (car.y ?? 0)) > SPACE_Y - 100; verfolger(dt, imAll)
        const want = !!chase && !chase.over && stars >= 5 && !imAll
        if (airBots.length && !want) { for (const ab of [...airBots]) dropAir(ab); airReq = { id: '', n: 0 } }
        const me = foot ?? car, my = foot ? foot.y : (car.y ?? 0)
        for (const ab of [...airBots]) {
          ab.ph += dt; ab.t += dt
          const sp = AIR_SPEC[ab.kind]
          if (ab.dead <= 0 && ab.mode !== 'heim' && ab.mode !== 'take' && (ab.tank -= dt) <= 0) { ab.mode = 'heim'; ab.t = 0; ab.h = Math.atan2(ab.x - me.x, ab.z - me.z); say(`${sp.name}: Der Sprit wird knapp, die Maschine dreht ab. Jetzt verstecken!`) }
          if (ab.dead <= 0 && ab.mode === 'heim' && ab.t > 9) { dropAir(ab); continue }
          if (ab.dead > 0) {
            ab.dead -= dt; ab.y -= 24 * dt; ab.pitch = Math.min(1.2, ab.pitch + dt * 0.6); ab.x += Math.sin(ab.h) * ab.v * 0.5 * dt; ab.z += Math.cos(ab.h) * ab.v * 0.5 * dt
            ab.m.rotation.z += dt * 4
            fx.emit('fire', ab.x, ab.y, ab.z, 0, 1, 0, 0.6)
            if (ab.y <= hillH(ab.x, ab.z) + 0.5 || ab.dead <= 0) { blastAt(ab.x, Math.max(ab.y, 0.5), ab.z); dropAir(ab); continue }
          } else if (ab.mode === 'take') {
            ab.v = Math.min(75, ab.v + 22 * dt); ab.x += ab.v * dt; ab.h = Math.PI / 2
            if (ab.v > 52) { ab.y += (ab.v - 48) * 0.9 * dt; ab.pitch = Math.max(0, ab.pitch - 0.3 * dt) ; ab.pitch = -0.28 }
            if (ab.y > 28) { ab.mode = 'fly'; ab.pitch = 0 }
          } else if (ab.kind === 'destroyer') {
            const dx = me.x - ab.x, dz = me.z - ab.z, d = Math.hypot(dx, dz) || 1
            const h0 = Math.atan2(dx, dz); let dh = h0 - ab.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2
            ab.h += dh * Math.min(1, dt * 0.5)
            const go = d > 260 ? 1 : d < 180 ? -0.6 : 0
            ab.x += Math.sin(ab.h) * go * 24 * dt; ab.z += Math.cos(ab.h) * go * 24 * dt
            ab.y += (Math.max(my + 150, hillH(ab.x, ab.z) + 60) - ab.y) * Math.min(1, dt * 0.6)
            ab.cd -= dt
            if (ab.cd <= 0 && d < 520) { ab.cd = 3.2; for (const s of [-1, 1]) fireLaser(ab.x + Math.cos(ab.h) * s * 14, ab.y + 4, ab.z - Math.sin(ab.h) * s * 14, me.x + (Math.random() - 0.5) * 6, my + 1, me.z + (Math.random() - 0.5) * 6, 1, 50, 130, 3) }
          } else {
            const dx = me.x - ab.x, dz = me.z - ab.z, d = Math.hypot(dx, dz) || 1
            if (ab.mode === 'heim') ab.cd = 9
            else if (ab.mode === 'fly' && d < 60) { ab.mode = 'away'; ab.t = 0 }
            else if (ab.mode === 'away' && (ab.t > 4 || d > 380)) ab.mode = 'fly'
            const turn = ab.kind === 'tie' ? 1.9 : ab.kind === 'xwing' ? 1.5 : 1.15
            if (ab.mode === 'fly') { let dh = Math.atan2(dx, dz) - ab.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2; const st = Math.max(-turn * dt, Math.min(turn * dt, dh)); ab.h += st; ab.m.rotation.z = -st / Math.max(dt, 1e-3) * 0.5 }
            ab.v += (sp.sp * (d > 500 ? 1.4 : 1) - ab.v) * Math.min(1, dt)
            ab.x += Math.sin(ab.h) * ab.v * dt; ab.z += Math.cos(ab.h) * ab.v * dt
            const wy = Math.max(my + (ab.mode === 'away' ? 40 : 22), hillH(ab.x, ab.z) + 24, roofH(ab.x, ab.z) + 16), dy = Math.max(-16, Math.min(18, wy - ab.y))
            ab.y += dy * dt; ab.pitch += (Math.atan2(dy, ab.v) - ab.pitch) * Math.min(1, dt * 3)
            ab.cd -= dt
            let al = Math.atan2(dx, dz) - ab.h; while (al > Math.PI) al -= Math.PI * 2; while (al < -Math.PI) al += Math.PI * 2
            if (ab.cd <= 0 && d < 420 && d > 35 && Math.abs(al) < 0.35 && !inBunkerNow()) {
              if (ab.kind === 'jet') { ab.cd = 6.5 + Math.random() * 2; launchRocket(ab.x + Math.sin(ab.h) * 6, ab.y - 0.5, ab.z + Math.cos(ab.h) * 6, me.x - ab.x, my + 1 - ab.y, me.z - ab.z, false, () => { const m2 = foot ?? car; return { x: m2.x, y: (foot ? foot.y : (car.y ?? 0)) + 1, z: m2.z } }, 70, 2, false) }
              else { ab.cd = ab.kind === 'tie' ? 0.9 : 1.2; const col = ab.kind === 'tie' ? 1 : 0, j = () => (Math.random() - 0.5) * 7; for (const s of [-1, 1]) fireLaser(ab.x + Math.cos(ab.h) * s * 2.6, ab.y, ab.z - Math.sin(ab.h) * s * 2.6, me.x + j(), my + 1 + j() * 0.3, me.z + j(), col, 25) }
            }
            fx.emit('fire', ab.x - Math.sin(ab.h) * 6, ab.y, ab.z - Math.cos(ab.h) * 6, 0, 0, 0, 0.2)
          }
          ab.m.position.set(ab.x, ab.y, ab.z)
          ab.m.rotation.y = ab.h; ab.m.rotation.x = -ab.pitch
          if (ab.dead <= 0 && ab.kind !== 'destroyer') ab.m.rotation.z *= 0.9
        }
        // Laserblitze
        for (let i = lasers.length - 1; i >= 0; i--) {
          const l = lasers[i]; l.t += dt; l.x += l.vx * dt; l.y += l.vy * dt; l.z += l.vz * dt; l.m.position.set(l.x, l.y, l.z)
          const m2 = foot ?? car, hy = (foot ? foot.y : (car.y ?? 0)) + 1
          const lb = buildingAt(l.x, l.z); let gone = l.t > 3.2 || l.y < hillH(l.x, l.z) || (!!lb && l.y < lb.h && lb.kind !== 'army' && !(foot && buildingAt(m2.x, m2.z) === lb))
          if (!gone && Math.hypot(l.x - m2.x, l.y - hy, l.z - m2.z) < 2.6) { laserHitMe(l.dmg); gone = true }
          if (gone) { scene.remove(l.m); l.m.geometry.dispose(); lasers.splice(i, 1) }
        }
      }
      cleanups.push(() => { for (const ab of airBots) scene.remove(ab.m); for (const l of lasers) scene.remove(l.m) })
      // — Schwarzes Loch (nur Admin): er ist ein Loch; Laserstrahlen vernichten alles in Reichweite, auch Iron Man und KSK-Quad —
      let holeOn = false
      /** Flugzeug, in dem man sitzt (Kennung aus gear.ts PLANE_BIT, 0 = keins). `air` = Flugphysik der Flugzeuge, `hover` = Schwebeflug von Raumschiff und Anzug */
      let planeOn = 0
      let air: Air | null = null
      let hover: Hover = newHover()
      const planeKind = (): FlyKind | null => (planeOn ? planeKindOf(planeOn) : null)
      const airWorld: AirWorld = {
        ground: (x, z) => (aufTraeger(x, z) ? TB.deck : inWater(x, z) ? waterLevel(x, z) : hillH(x, z)), water: (x, z) => !aufTraeger(x, z) && inWater(x, z), roof: roofH,
        solid: (x, z, y) => (y < 300 && ragtAuf(bwHoch(x, z), y)) || (x < -1000 && y < 14 && ragtAuf(villaHoch(x, z), y)) || (x > 830 && y < 60 && deckHoch(x, z) > Math.max(0.5, y + (aufTraeger(x, z) ? 1 : -1.5))) || (y < hillH(x, z) + 9 && !!(treePush(x, z) ?? stationPush(x, z, y))) || (y < 32 && !!portPush(x, z, Math.max(0, y))),
      }
      /** Flugzeug verlassen, ohne es abzustellen (Absturz, Tod, Fahrzeugwechsel) */
      let flyH = 0, flyP = 0, camB: { f: [number, number, number]; u: [number, number, number] } | null = null
      const dropPlane = () => { if (!planeOn) return; planeOn = 0; roll = null; air = null; hover = newHover(); egoOn = false; setEgoUi(false); setPlaneUi(false); setAirUi(null); auto = null; if (footMesh && foot) makeFootMesh() }
      /** Alles ablegen, was sich mit einem Fahrzeug oder Flugzeug beißt: Loch, Anzug, KSK, Pferd, Rover, Sitzmöbel */
      const shed = () => { if (holeOn) toggleHole(); if (ironOn) toggleIron(); if (kskOn) { kskOn = false; setKskUi(false) } if (mount) mountStop(); driveStop(); if (seat) standUp(); if (chute) { chute.parent?.remove(chute); chute = null } wing = null }
      /** Schwebeflug (Raumschiff, Anzug): wie stepHover, zusätzlich stößt man von unten an die Landeplatten */
      const hoverStep = (w: Walker, i: HoverIn, dt: number, o: { speed: number; climb: number; ceil: number }): { p: { x: number; y: number; z: number; h: number }; s: Hover; bump: number } => {
        const r = stepHover(w, hover, i, dt, { ...o, ground: (x, z, y) => (ironOn && imMund(x, Math.min(y, w.y), z) ? 0 : groundAt(x, z, y, 0)), roof: (x, z) => (ironOn && ruineBei(x, z) ? 0 : roofH(x, z)), bodies: w.y > 1000 ? SPACE_BODIES : [] })
        if (w.y < 320 && (amTurm(r.p.x, r.p.z, 3) || anBurg(r.p.x, r.p.z, 3))) { // Hochhaus und Schloss: nicht durch Wände und Decken
          const q = bwStrahl(w.x, w.y + 1, w.z, r.p.x, r.p.y + 1, r.p.z, true), H = raumHoehe(w.x, w.y, w.z) - 2.05; if (q) { r.p.x = w.x; r.p.z = w.z; r.s.vx *= -0.15; r.s.vz *= -0.15 } if (r.p.y > H) { r.p.y = Math.max(w.y, H); r.s.vy = Math.min(0, r.s.vy) }
          const s = bwPush(r.p.x, r.p.z, r.p.y, 0.5); if (s) { r.p.x += s.nx * s.depth; r.p.z += s.nz * s.depth }
        }
        if (w.y > 1000) for (const t of ALL_TARGETS) if (t.walkR && w.y < t.y - 1.2 && r.p.y > t.y - 9 && r.p.y < t.y + 30 && Math.hypot(r.p.x - t.x, r.p.z - t.z) < t.walkR + 3) { r.p.y = Math.min(w.y, t.y - 9); r.bump = Math.max(r.bump, Math.abs(r.s.vy)); r.s.vy = Math.min(0, r.s.vy) }
        return r
      }
      /** Einziger Weg in ein Flugzeug: danach ist man genau in einem Fluggerät und in nichts anderem */
      const boardPlane = (kind: FlyKind, at: { x: number; y: number; z: number; h: number }) => {
        if (!foot) return
        shed()
        planeOn = PLANE_BIT[kind]; hover = newHover(); air = kind === 'ship' ? null : parkAir(at.x, at.y, at.z, at.h)
        foot = { ...foot, ...at, vx: 0, vy: 0, vz: 0, sp: 0, stun: 0, lvl: 0, sw: false }
        egoOn = kind === 'ship' || (kind === 'jet' && (() => { try { return localStorage.getItem('vt-jet-ego') === '1' } catch { return false } })()); setEgoUi(egoOn); camResetRef.current(); flyH = at.h; flyP = 0
        setPlaneUi(true); setJetUi(kind === 'jet'); mgHold.current = false; makeFootMesh()
        hebelRef.current = null; rollKey.current = 0; camB = null
        if (kind !== 'ship') say(finePointer ? `W/S: Schub · Pfeile hoch/runter: Nase · Pfeile links/rechts: Rollen · A/D: Kurve${kind === 'jet' ? ' · Q: MG · F: Rakete · C: Cockpit' : ''}` : 'Rechts der Schubhebel, links der Steuerknüppel. Ziehen = Nase hoch.')
      }
      let farmCd = 0
      /** Raumschiff wieder aufs Dach stellen (nach Tod im Schiff), setzt die Hausverwaltung unten */
      let shipRespawn: () => void = () => undefined
      let planeParkNear: (x: number, z: number, y: number) => { label: string } | null = () => null
      let planeBoard: () => boolean = () => false
      const planeHint = (x: number, z: number, y: number) => planeParkNear(x, z, y)
      let lastHole = 0
      /** Kill-Befehl des Admins dreifach senden (Funk kann Pakete verlieren, auch kurz nach einem Reconnect) */
      const sendHk = (to: string) => { for (const dl of [0, 350, 900]) window.setTimeout(() => { if (!dead) void ch?.send({ type: 'broadcast', event: 'hk', payload: { to, from: online?.userId } }).catch(() => undefined) }, dl) }
      let lastForceKill = 0
      const forceKillMe = (msg: string) => {
        if (inBunkerNow()) return
        if (performance.now() - lastForceKill < 4000) return
        lastForceKill = performance.now()
        const me0 = foot ?? car, y0 = foot ? foot.y : (car.y ?? 0)
        for (let k = 0; k < 4; k++) blastAt(me0.x + (Math.random() - 0.5) * 3, y0 + 0.5 + k * 0.6, me0.z + (Math.random() - 0.5) * 3, k % 2 ? '#ffd23a' : '#ff5a1a')
        if (foot) foot = { ...foot, hp: 0 }
        else car = { ...car, dmg: DMG_MAX }
        say(msg)
      }
      const toggleHole = () => {
        if (!adminRef.current || !isCity || planeOn) return
        if (!holeOn) { if (ironOn) toggleIron(); if (kskOn) { kskOn = false; setKskUi(false) } }
        holeOn = !holeOn; setHoleUi(holeOn)
        if (foot) { const f = foot; makeFootMesh(); foot = f }
        say(holeOn ? 'Du bist ein Schwarzes Loch! Klick/Tippen: Laserstrahlen auf Polizei, Autos und Feinde (Passanten bleiben verschont). Ziel wie bei Raketen einstellbar.' : 'Du bist wieder ein Mensch.')
      }
      holeRef.current = toggleHole
      forceKillRef.current = forceKillMe
      /** Polizei- und Armee-Fahrzeuge des Loch-Lasers zerstören (Streifen-/SWAT-Wagen, Panzer, Heli) samt Männern */
      const holeKillPbot = (pb: PBot) => { if (pb.kind === 'heli' || pb.kind === 'tank') wreckBot(pb); else blowPbot(pb, false) }
      const holeKillPatrol = (pt: Patrol) => { if (pt.sleep > 0) return; blastAt(pt.car.x, (pt.car.y ?? 0) + 1, pt.car.z, '#ff5a1a'); pt.sleep = 25 }
      /** Ziel nach Schlüssel (Raketen-Ziel-Auswahl) vernichten */
      const holeKillKey = (key: string): boolean => {
        const r2 = remotes.get(key)
        if (r2) { markHit(key); if (ready) sendHk(key); return true }
        const pb = pbots.find((q) => q.id === key); if (pb) { holeKillPbot(pb); return true }
        const bt = botList.find((q) => `bot:${q.name}` === key); if (bt) { bt.car = { ...bt.car, dmg: DMG_MAX }; return true }
        return false
      }
      const fireHole = (auto: boolean) => {
        const t0 = nowMs()
        if (!foot || t0 - lastHole < 650) return
        lastHole = t0
        type Hit = { x: number; y: number; z: number; d: number; kill: () => void }
        const hits: Hit[] = [], R = 170, ox = foot.x, oy = foot.y + 1.9, oz = foot.z
        const add = (x: number, y: number, z: number, kill: () => void) => { const d = Math.hypot(x - ox, y - oy, z - oz); if (d < R && d > 1.2) hits.push({ x, y, z, d, kill }) }
        for (const q of soldiers) if (q.dead <= 0) add(q.w.x, q.w.y + 1, q.w.z, () => killSoldier(q))
        for (const pb of [...pbots]) { if (!pb.carGone) add(pb.car.x, (pb.car.y ?? 0) + 1, pb.car.z, () => holeKillPbot(pb)); for (const mn of [...(pb.men ?? [])]) add(mn.w.x, mn.w.y + 1, mn.w.z, () => killMan(pb, mn)) }
        for (const pt of patrols) if (pt.sleep <= 0) add(pt.car.x, (pt.car.y ?? 0) + 1, pt.car.z, () => holeKillPatrol(pt))
        for (const kb of kskBots) if (kb.dead <= 0) add(kb.w.x, kb.w.y + 1, kb.w.z, () => killKskBot(kb))
        for (const ib of ironBots) if (ib.dead <= 0) add(ib.x, ib.y + 1, ib.z, () => killIronBot(ib))
        for (const ab of airBots) if (ab.dead <= 0) add(ab.x, ab.y, ab.z, () => killAir(ab))
        for (const pk of [...parked]) add(pk.car.x, (pk.car.y ?? 0) + 1, pk.car.z, () => blowParked(pk))
        for (const b of botList) add(b.car.x, (b.car.y ?? 0) + 1, b.car.z, () => { b.car = { ...b.car, dmg: DMG_MAX } })
        if (lock) {
          // eingestelltes Raketen-Ziel: nur dieses (auch Spieler)
          const c = lockList().find((x) => x.key === lock?.key), p = c?.get()
          hits.length = 0
          if (c && p) { const key = c.key; add(p.x, p.y, p.z, () => { holeKillKey(key) }) }
        }
        hits.sort((a, b) => a.d - b.d)
        const pick = hits.slice(0, 8)
        if (!pick.length) { if (!auto) say('Kein Ziel in Reichweite.'); return }
        for (const h of pick) {
          const len = h.d, m = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, len), holeBeamMat)
          m.position.set((ox + h.x) / 2, (oy + h.y) / 2, (oz + h.z) / 2); m.lookAt(h.x, h.y, h.z); scene.add(m); tracers.push({ m, t: 0.4 })
          blastAt(h.x, h.y, h.z, '#c026d3'); h.kill()
        }
      }
      /** Laserstrahl vom Himmel (Minimap-Tipp im Loch-Modus): wird breiter und vernichtet alles darin, auch Iron Man und KSK-Quad */
      type HoleBeam = { m: import('three').Mesh; x: number; z: number; t: number; sweep: number; sent: Set<string>; own: boolean }
      const holeBeams: HoleBeam[] = []
      const holeBeamGlow = new THREE.MeshBasicMaterial({ color: 0xf0abfc, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
      const beamSeen = new Set<string>()
      const spawnBeam = (x: number, z: number, own: boolean) => {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 700, 20, 1, true), holeBeamGlow)
        const gy = hillH(x, z); m.position.set(x, gy + 350, z); scene.add(m)
        holeBeams.push({ m, x, z, t: 0, sweep: 0, sent: new Set(), own })
      }
      const holeStrike = (x: number, z: number) => {
        if (!holeOn || !adminRef.current) return
        spawnBeam(x, z, true)
        const sid = `${online?.userId ?? 'x'}-${Date.now()}`
        beamSeen.add(sid)
        if (ready) for (const dl of [0, 400, 1100]) window.setTimeout(() => { if (!dead) void ch?.send({ type: 'broadcast', event: 'hs', payload: { x, z, sid, from: online?.userId } }).catch(() => undefined) }, dl)
        say('Laserstrahl ausgelöst!')
      }
      strikeRemoteRef.current = (x, z, sid) => { if (beamSeen.has(sid)) return; beamSeen.add(sid); spawnBeam(x, z, false); say('Ein Laserstrahl des Admins breitet sich aus!') }
      holeStrikeRef.current = holeStrike
      const holeSweep = (hb: HoleBeam, r: number) => {
        const inR = (px: number, pz: number) => Math.hypot(px - hb.x, pz - hb.z) < r
        for (const q of soldiers) if (q.dead <= 0 && inR(q.w.x, q.w.z)) killSoldier(q)
        for (const pb of [...pbots]) { if (!pb.carGone && inR(pb.car.x, pb.car.z)) holeKillPbot(pb); else for (const mn of [...(pb.men ?? [])]) if (inR(mn.w.x, mn.w.z)) killMan(pb, mn) }
        for (const pt of patrols) if (pt.sleep <= 0 && inR(pt.car.x, pt.car.z)) holeKillPatrol(pt)
        for (const kb of [...kskBots]) if (kb.dead <= 0 && inR(kb.w.x, kb.w.z)) killKskBot(kb)
        for (const ib of [...ironBots]) if (ib.dead <= 0 && inR(ib.x, ib.z)) killIronBot(ib)
        for (const ab of [...airBots]) if (ab.dead <= 0 && inR(ab.x, ab.z)) killAir(ab)
        for (const pk of [...parked]) if (inR(pk.car.x, pk.car.z)) blowParked(pk)
        for (const b of botList) if (inR(b.car.x, b.car.z)) b.car = { ...b.car, dmg: DMG_MAX }
        for (const r2 of remotes.values()) {
          if (r2.rd || r2.id.startsWith('pb-') || r2.id.startsWith('bot-') || r2.id.startsWith('pk-') || r2.id === online?.userId || hb.sent.has(r2.id) || performance.now() - r2.seen > 2500) continue
          if (hb.own && inR(r2.x, r2.z)) { hb.sent.add(r2.id); markHit(r2.id); if (ready) sendHk(r2.id) }
        }
      }
      const tickHoleBeams = (dt: number) => {
        for (let i = holeBeams.length - 1; i >= 0; i--) {
          const hb = holeBeams[i]; hb.t += dt
          const r = 1.5 + 7 * hb.t
          hb.m.scale.set(r, 1, r); hb.m.rotation.y += dt * 3
          hb.sweep -= dt
          if (hb.sweep <= 0) { hb.sweep = 0.2; holeSweep(hb, r); blastAt(hb.x + (Math.random() - 0.5) * r, hillH(hb.x, hb.z) + 1, hb.z + (Math.random() - 0.5) * r, '#e879f9') }
          if (hb.t > 14) { scene.remove(hb.m); hb.m.geometry.dispose(); holeBeams.splice(i, 1) }
        }
      }
      cleanups.push(() => { for (const hb of holeBeams) scene.remove(hb.m) })
      /** Admin im Loch-Modus: gewählten Spieler irgendwo auf der Karte explodieren lassen */
      remoteListRef.current = () => [...remotes.values()].filter((r2) => !r2.rd && !r2.id.startsWith('pb-') && !r2.id.startsWith('bot-') && !r2.id.startsWith('pk-') && r2.id !== online?.userId && performance.now() - r2.seen < 4000).map((r2) => ({ id: r2.id, name: r2.name }))
      holeKillRef.current = (id: string) => {
        if (!holeOn || !adminRef.current) return
        const r2 = remotes.get(id); if (!r2) return
        markHit(id); if (ready) sendHk(id)
        for (let k = 0; k < 5; k++) blastAt(r2.x + (Math.random() - 0.5) * 3, (r2.yy ?? 0) + 0.5 + k * 0.7, r2.z + (Math.random() - 0.5) * 3, k % 2 ? '#ffd23a' : '#ff5a1a')
        say(`${r2.name || 'Spieler'} ist explodiert!`)
        setHolePick((o) => ({ ...o, open: false }))
      }
      const spinHole = (m: import('three').Object3D | null | undefined, tt: number, dt: number) => {
        const g = m?.userData.holeG as import('three').Group | undefined; if (!g) return
        const d = g.userData.disc as import('three').Object3D; d.rotation.z += dt * 3.2; g.position.y = 1.9 + Math.sin(tt * 2) * 0.14
      }
      const tickHole = (dt: number) => {
        const tt = performance.now() / 1000
        spinHole(footMesh, tt, dt)
        for (const r of remotes.values()) if (r.mesh) spinHole(r.mesh, tt, dt)
      }
      /** Feindliche KSK-Soldaten (ab 6 Sternen): laufen auf dich zu, schießen, einige mit Panzerfaust */
      type KskBot = { w: Walker; m: import('three').Group; cd: number; rk: number; dead: number; n: number; g?: boolean }
      const kskBots: KskBot[] = []
      let kskReq = { id: '', n: 0 }
      const mkKskBot = (n: number, guard?: { x: number; z: number }) => {
        const me = foot ?? car
        let x = me.x + 80, z = me.z
        if (guard) { x = guard.x + (Math.random() - 0.5) * 8; z = guard.z + (Math.random() - 0.5) * 6 }
        else for (let t = 0; t < 14; t++) { const a = Math.random() * Math.PI * 2, r = 60 + Math.random() * 40, px = me.x + Math.sin(a) * r, pz = me.z + Math.cos(a) * r; if (roofH(px, pz) <= 0.5 && Math.abs(px) < 1400 && Math.abs(pz) < 1400) { x = px; z = pz; break } }
        const m = guard ? rs.makeWalker('#ca8a04', '#1f2937', undefined, undefined, 'polizei', kskBots.length * 7 + 3) : rs.makeWalker('#3d4a32', '#2b3523', undefined, undefined, 'soldat', kskBots.length * 7 + 5); addGear(THREE, m, guard ? 1 | 2 | 8 : 256 | 1 | 2 | 16); scene.add(m)
        kskBots.push({ w: newWalker(x, z, 0), m, cd: 1.5, rk: 4 + Math.random() * 3, dead: 0, n: guard ? 1 : n, g: !!guard })
      }
      const kskWave = () => {
        const c = chase
        if (!c || c.over || c.from !== online?.userId || stars < 6) return
        if (kskReq.id !== c.id) kskReq = { id: c.id, n: 0 }
        const want = Math.min(8, 3 + (stars - 6) * 2), announce = kskReq.n === 0
        for (let k = 0; kskReq.n < want; kskReq.n++, k++) { const n = kskReq.n; window.setTimeout(() => { if (!dead && chase === c && !c.over) mkKskBot(n) }, 2000 + 1500 * k) }
        if (announce) say('Die KSK rückt an – Elitesoldaten mit Sturmgewehren und Panzerfäusten!')
      }
      const killKskBot = (kb: KskBot) => { if (kb.dead > 0) return; kb.dead = 20; umhauen(kb.m, kb.w); say('KSK-Soldat ausgeschaltet!') }
      /** Flughafen: Fracht/Bordraketen stehlen löst die Flugwache aus (gelbe Wachleute mit Pistole, kommen vom Terminal) */
      const airStolen = new Map<string, number>()
      /** Fester Jet am Flughafen (Parkposition 0–3) */
      const slotJet = (i: number) => (AIRPORT.jetSlots[i] ? (scene.getObjectByName(`Kampfjet ${i}`) as import('three').Group | undefined) ?? null : null)
      const airTheft = (sp: { id: string }, seated = false) => {
        // Kampfjet: erst Haube auf, Leiter hoch und hinein
        if (!seated && foot && !planeOn && sp.id.startsWith('jet')) { const i = Number(sp.id.slice(3)), q = AIRPORT.jetSlots[i], mesh = slotJet(i); if (board) return; if (mesh && openOf(mesh)) { startBoard({ kind: 'jet', mesh, car: () => ({ x: q.x, z: q.z, h: Math.PI, y: 0.1 }), turY: () => 0, enemy: false, ok: () => !planeOn, take: () => airTheft(sp, true) }); return } }
        const t0 = performance.now(), last = airStolen.get(sp.id) ?? -1e9
        const pk = sp.id.startsWith('jet') ? 1024 : sp.id.startsWith('xwing') ? 2048 : sp.id.startsWith('tie') ? 4096 : 0
        if (pk && foot && !planeOn) {
          // Die Maschine rollt vom Stellplatz über den Rollweg zur Startbahn
          const weg = rollWeg(sp.id); if (pk === 1024) { const sm = slotJet(Number(sp.id.slice(3))); if (sm) { sm.visible = false; window.setTimeout(() => { if (!dead) sm.visible = true }, 45000) } }
          boardPlane(planeKindOf(pk)!, { x: weg[0][0], z: weg[0][1], y: hillH(weg[0][0], weg[0][1]), h: Math.PI }); roll = { r: rollen(weg), d: 0, v: 0 }
          say(`${planeName(pk)} rollt zur Startbahn. Leertaste oder E: schneller.`)
        }
        if (t0 - last < 300000) { if (!pk) say('Hier ist nichts mehr zu holen – die Flugwache ist schon wachsam.'); return }
        airStolen.set(sp.id, t0)
        if (noStar()) return
        addStar(Math.max(1, 3 - stars))
        say('Alarm am Flughafen! Die Flugwache rückt an!')
        const n = 4 + Math.min(4, stars)
        for (let k = 0; k < n; k++) window.setTimeout(() => { if (!dead) mkKskBot(k, AIRPORT.guardPost) }, 900 + 700 * k)
      }
      airTheftRef.current = airTheft
      // ── Jets auf dem Flugzeugträger ──
      const tJets = isCity ? T_JETS.map((q) => { const w = vomSchiff(SCHIFFE.traeger, q.s, q.f); return { x: w.x, z: w.z, h: SCHIFFE.traeger.h + q.h, mesh: null as import('three').Group | null, weg: 0 } }) : []
      /** Der Träger fährt: alles, was auf ihm steht, fährt mit (Figur, Jets, Autos, Rollfahrt) */
      const tickTraeger = () => {
        if (!isCity) return
        const T = SCHIFFE.traeger, alt = { ...T }; Object.assign(T, traegerLage(Date.now() / 1000)); const dh = wrapA(T.h - alt.h), mit = (x: number, z: number) => { const r = insSchiff(alt, x, z); return vomSchiff(T, r.s, r.f) }, an = (x: number, z: number) => { const r = insSchiff(alt, x, z); return Math.abs(r.f) < 151 && Math.abs(r.s) < 49 }
        T_JETS.forEach((q, i) => { const j = tJets[i], w = vomSchiff(T, q.s, q.f); j.x = w.x; j.z = w.z; j.h = T.h + q.h; if (j.mesh) { j.mesh.position.set(j.x, TB.deck + PLANE_LEG.jet, j.z); j.mesh.rotation.y = j.h } })
        const p = foot ?? car
        if (!ride && an(p.x, p.z) && (air ? air.ground : (p.y ?? 0) > 1.2 || T_LIFT.y < 1.4) && (p.y ?? 0) > -0.6 && (p.y ?? 0) < 45 && (foot?.lvl ?? 0) === 0 && !(foot?.sw) && (foot || !isBoat(eff.kind))) {
          const w = mit(p.x, p.z), dx = w.x - p.x, dz = w.z - p.z
          if (foot) foot = { ...foot, x: w.x, z: w.z, h: foot.h + dh }; else car = { ...car, x: w.x, z: w.z, h: car.h + dh }
          if (air) { air = { ...air, x: w.x, z: w.z, h: air.h + dh }; if (roll) { roll.r = { ...roll.r, pts: roll.r.pts.map(([x, z]) => { const o = mit(x, z); return [o.x, o.z] as [number, number] }) } } }
          camera.position.x += dx; camera.position.z += dz
        }
        for (const q of parked) if ((q.car.y ?? 0) > 10 && !isBoat(q.kind) && an(q.car.x, q.car.z)) { const w = mit(q.car.x, q.car.z); q.car = { ...q.car, x: w.x, z: w.z, h: q.car.h + dh } }
      }
      const tickTJets = (nowT: number) => { const p = foot ?? car, nah = Math.hypot(p.x - SCHIFFE.traeger.x, p.z - SCHIFFE.traeger.z) < 1500; for (const j of tJets) { if (nah && !j.mesh) { const m = makeAircraft(THREE, 'jet'); m.position.set(j.x, TB.deck + PLANE_LEG.jet, j.z); m.rotation.y = j.h; m.userData.neu = true; rs.shadow(m); scene.add(m); j.mesh = m } if (j.mesh) j.mesh.visible = nah && nowT > j.weg } }
      cleanups.push(() => { for (const j of tJets) if (j.mesh) scene.remove(j.mesh) })
      const tJetNear = (f: { x: number; y: number; z: number }) => (planeOn || f.y < TB.deck - 1 || f.y > TB.deck + 2 ? null : tJets.find((j) => { if (!j.mesh?.visible) return false; const dx = f.x - j.x, dz = f.z - j.z, u = Math.abs(dx * Math.cos(j.h) - dz * Math.sin(j.h)), v = dx * Math.sin(j.h) + dz * Math.cos(j.h); return Math.min(Math.hypot(Math.max(0, u - 1.2), Math.max(0, Math.abs(v) - 7)), Math.hypot(Math.max(0, u - 4.8), Math.max(0, Math.abs(v + 2.2) - 2.4))) < 3.2 }) ?? null)
      const tJetKlau = (j: (typeof tJets)[number]) => {
        if (!j.mesh || !openOf(j.mesh) || board) return
        startBoard({ kind: 'jet', mesh: j.mesh, car: () => ({ x: j.x, z: j.z, h: j.h, y: TB.deck }), turY: () => 0, enemy: false, ok: () => !planeOn, take: () => {
          j.weg = performance.now() + 60000; if (j.mesh) j.mesh.visible = false; boardPlane('jet', { x: j.x, z: j.z, y: TB.deck, h: j.h }); hebelRef.current = 0.6
          if (meer?.job() === 'drogen') say('Freigabe erteilt! Der Jet rollt zum Katapult.'); else if (!noStar()) { addStar(Math.max(1, 3 - stars)); say('Alarm auf dem Träger! Du klaust einen Jet der Marine!') }
        } })
      }
      // ── Bordhubschrauber der Fregatte: steht auf dem Heckdeck und fährt mit ──
      let menschAt = 0
      let bordHeli: Parked | null = null, bordHeliAb = 0
      const tickBordHeli = (nowT: number) => {
        const p = foot ?? car, F = SCHIFFE.fregatte, w = vomSchiff(F, 0, -46.5); if (!isCity || Math.hypot(p.x - F.x, p.z - F.z) > 700) return
        if (bordHeli && (!parked.includes(bordHeli) || Math.hypot(bordHeli.car.x - w.x, bordHeli.car.z - w.z) > 7)) { bordHeli = null; bordHeliAb = nowT + 25000 }
        if (!bordHeli) { if (nowT < bordHeliAb || Math.hypot(p.x - w.x, p.z - w.z) < 7 && (p.y ?? 0) > 4) return; for (const q of [...parked]) if (q.kind === 'heli' && Math.hypot(q.car.x - w.x, q.car.z - w.z) < 9 && Math.abs((q.car.y ?? 0) - 5.25) < 2) { bordHeli = q; return } bordHeli = mkParked({ ...startCar(track, 0), x: w.x, z: w.z, h: F.h, v: 0, y: 5.25 }, 'heli', '#5d6a73', statsFor('heli'), undefined, undefined, false); return }
        bordHeli.car = { ...bordHeli.car, x: w.x, z: w.z, h: F.h, y: 5.25, v: 0, vy: 0 }
      }
      /** Abgestellte (geklaute) Flugzeuge: bleiben stehen, man kann wieder einsteigen (wie bei Autos) */
      const parkedPlanes: Array<{ kind: number; x: number; y: number; z: number; h: number; mesh: import('three').Group }> = []
      cleanups.push(() => { for (const pp of parkedPlanes) scene.remove(pp.mesh) })
      const planeName = (k: number) => { const n = planeKindOf(k); return n === 'ship' || !n ? 'Raumschiff' : PLANES[n].name }
      const planeNear = (x: number, z: number, y: number) => parkedPlanes.find((pp) => Math.hypot(pp.x - x, pp.z - z) < (pp.kind === PLANE_BIT.airliner ? 16 : 9) && Math.abs(pp.y - y) < 6) ?? null
      planeParkNear = (x, z, y) => { const pp = !planeOn && !ride && !seat ? planeNear(x, z, y) : null; return pp ? { label: `${planeName(pp.kind)} einsteigen (X)` } : null }
      planeBoard = () => {
        if (!foot || planeOn || ride || seat) return false
        const pp = planeNear(foot.x, foot.z, foot.y); if (!pp) return false
        if (pp.kind === PLANE_BIT.jet && openOf(pp.mesh)) { if (!board) startBoard({ kind: 'jet', mesh: pp.mesh, car: () => ({ x: pp.x, z: pp.z, h: pp.h, y: pp.y }), turY: () => 0, enemy: false, ok: () => !planeOn && parkedPlanes.includes(pp), take: () => planeSit(pp) }); return true }
        planeSit(pp); return true
      }
      const planeSit = (pp: (typeof parkedPlanes)[number]) => {
        scene.remove(pp.mesh); parkedPlanes.splice(parkedPlanes.indexOf(pp), 1)
        boardPlane(planeKindOf(pp.kind)!, { x: pp.x, y: pp.y, z: pp.z, h: pp.h })
        say(pp.kind === SHIP_KIND ? 'Raumschiff bestiegen. W/S Schub, A/D drehen, E hoch, R runter, C wechselt die Ansicht.' : `${planeName(pp.kind)} bestiegen. W = Schub, E/↑ = Nase hoch, A/D = Kurve.`)
      }
      const parkPlane = (k: number, at: { x: number; y: number; z: number; h: number }) => {
        const kind = planeKindOf(k)!, mesh = makeAircraft(THREE, kind)
        mesh.position.set(at.x, at.y + PLANE_LEG[kind], at.z); mesh.rotation.y = at.h; rs.shadow(mesh); scene.add(mesh)
        parkedPlanes.push({ kind: k, ...at, mesh })
        // höchstens vier abgestellte Flugzeuge (das älteste verschwindet, nie das eigene Raumschiff)
        const old = parkedPlanes.filter((q) => q.kind !== SHIP_KIND); if (old.length > 4) { scene.remove(old[0].mesh); parkedPlanes.splice(parkedPlanes.indexOf(old[0]), 1) }
      }
      planeOffRef.current = () => {
        if (!planeOn || !foot) return
        const k = planeOn, f0 = foot, gy = groundAt(f0.x, f0.z, f0.y, 0), high = air ? !air.ground : f0.y > gy + 3
        if (high) {
          if (k === SHIP_KIND || f0.y - gy < 25) { say(k === SHIP_KIND ? 'Erst landen (L), dann aussteigen.' : 'Zu niedrig für den Schleudersitz – erst landen!'); return }
          // Schleudersitz: Pilot am Fallschirm, das leere Flugzeug stürzt ab
          const v = air?.v ?? 0, h = f0.h
          const kind = planeKindOf(k)!, mesh = makeAircraft(THREE, kind), hood = mesh.userData.hood as import('three').Object3D | undefined, pitch = air?.pitch ?? 0
          dropPlane(); foot = { ...f0, y: f0.y + 3, vy: 24, vx: Math.sin(h) * v * 0.55, vz: Math.cos(h) * v * 0.55, lvl: 0, inv: 3 }; makeFootMesh()
          // Der Jet fliegt leer weiter, neigt sich langsam und stürzt irgendwo ab; Haube und Sitz fliegen weg
          rs.shadow(mesh); mesh.rotation.order = 'YXZ'; scene.add(mesh); if (hood) { mesh.remove(hood); scene.add(hood); loose.push({ m: hood, x: f0.x, y: f0.y + PLANE_LEG[kind] + 0.8, z: f0.z, vx: Math.sin(h) * v * 0.5, vy: 17, vz: Math.cos(h) * v * 0.5, rx: -5, rz: 2.2, t: 9 }) }
          lostJets.push({ m: mesh, kind, x: f0.x, y: f0.y, z: f0.z, h, v: Math.max(45, v), p: pitch, r: 0, t: 0, dir: Math.random() < 0.5 ? -1 : 1 })
          const chair = makeSeat(THREE); footMesh!.add(chair); eject = { t: 0, chair }; boom.sparks(f0.x, f0.y + 2, f0.z, 0, 8, 0, 20); sfx('rocket'); camKick = 1.6; footOrbit = 0.7
          say('Schleudersitz!'); return
        }
        if (air && air.v > 6) { say('Erst anhalten (S = Bremse), dann aussteigen.'); return }
        dropPlane(); parkPlane(k, { x: f0.x, y: gy, z: f0.z, h: f0.h })
        if (k === PLANE_BIT.jet) { const pp = parkedPlanes[parkedPlanes.length - 1]; foot = { ...f0, vx: 0, vy: 0, vz: 0, sp: 0, y: gy }; startLeave('jet', pp.mesh, () => ({ x: pp.x, z: pp.z, h: pp.h, y: pp.y }), 1); say('Kampfjet abgestellt. Zum Wiedereinsteigen: X in der Nähe.'); return }
        const off = k === PLANE_BIT.airliner ? 6 : k === SHIP_KIND ? 9 : 4.5, sx = f0.x + Math.cos(f0.h) * off, sz = f0.z - Math.sin(f0.h) * off
        foot = { ...f0, x: sx, z: sz, y: groundAt(sx, sz, f0.y + 0.5, 0), vx: 0, vy: 0, vz: 0, sp: 0 }
        if (f0.y > SPACE_Y - 100) wearSuit(true)
        say(planeName(k) + ' abgestellt. Zum Wiedereinsteigen: X in der Nähe.')
      }
      /** Flugzeug schlägt ein: riesiger Feuerball mit Schallwelle, danach kleinere Explosionen; in der Nähe trifft es alles */
      const jetBoom = (x: number, y: number, z: number, mine = false) => {
        blastAt(x, y, z, undefined, 3.4); if (mine) rocketBlast(x, y, z, true, true, 2.4)
        for (let k = 1; k <= 4; k++) window.setTimeout(() => { if (!dead) blastAt(x + (Math.random() - 0.5) * 16, y + Math.random() * 3, z + (Math.random() - 0.5) * 16, undefined, 1.1 + Math.random() * 0.8) }, 160 * k + Math.random() * 220)
      }
      /** Leere Flugzeuge nach dem Schleudersitz, lose Teile, der Sitz am Piloten */
      const lostJets: Array<{ m: import('three').Group; kind: FlyKind; x: number; y: number; z: number; h: number; v: number; p: number; r: number; t: number; dir: number }> = []
      const loose: Array<{ m: import('three').Object3D; x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; rz: number; t: number }> = []
      let eject: { t: number; chair: import('three').Group } | null = null
      cleanups.push(() => { for (const q of [...lostJets, ...loose]) scene.remove(q.m) })
      const tickEject = (dt: number) => {
        for (let i = lostJets.length - 1; i >= 0; i--) {
          const q = lostJets[i], px = q.x, py = q.y, pz = q.z; q.t += dt; const k = Math.max(0, q.t - 1.5)
          q.p = Math.max(-1.05, q.p - dt * Math.min(0.24, 0.02 + k * 0.035)); q.r += dt * q.dir * Math.min(0.5, k * 0.05); q.h -= Math.sin(q.r) * dt * 0.16; q.v = Math.max(38, Math.min(160, q.v - Math.sin(q.p) * 16 * dt - 1.5 * dt)); const c = Math.cos(q.p) * q.v * dt
          q.x += Math.sin(q.h) * c; q.z += Math.cos(q.h) * c; q.y += Math.sin(q.p) * q.v * dt; q.m.position.set(q.x, q.y + PLANE_LEG[q.kind], q.z); q.m.rotation.set(-q.p, q.h, q.r); animatePlane(q.m, 0, 0.8, performance.now() / 1000)
          if (Math.random() < dt * 30) boom.smoke(q.x - Math.sin(q.h) * 7, q.y + 1.7, q.z - Math.cos(q.h) * 7, 1.2, 0.05); if (q.t > 1 && Math.random() < dt * 12) boom.burn(q.x - Math.sin(q.h) * 5, q.y + 2, q.z - Math.cos(q.h) * 5, 1, 0.05)
          const g = Math.max(camGround(q.x, q.z), inWater(q.x, q.z) ? waterLevel(q.x, q.z) : -99)
          if (q.y < g + 0.4 || q.t > 40 || shotWallT(px, py + 1.5, pz, q.x, q.y + 1.5, q.z) < Infinity) { scene.remove(q.m); lostJets.splice(i, 1); jetBoom(q.x, Math.max(g, q.y) + 1, q.z, true) }
        }
        for (let i = loose.length - 1; i >= 0; i--) { const q = loose[i]; q.t -= dt; q.vy -= 13 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.m.position.set(q.x, q.y, q.z); q.m.rotation.x += q.rx * dt; q.m.rotation.z += q.rz * dt; if (q.t <= 0 || q.y < camGround(q.x, q.z)) { scene.remove(q.m); loose.splice(i, 1) } }
        if (!eject) return
        eject.t += dt; const f = foot
        if (!f || !footMesh || !eject.chair.parent) { eject.chair.removeFromParent(); eject = null; return }
        const u = footMesh.userData as Record<string, import('three').Group>, out = eject.t > 1.5; if (!out && u.legL) { u.legL.rotation.x = u.legR.rotation.x = -1.45; if (u.kneeL) u.kneeL.rotation.x = u.kneeR.rotation.x = 1.2; u.armL.rotation.x = u.armR.rotation.x = -0.9 }
        if (eject.t < 0.55) { boom.burn(f.x, f.y + 0.1, f.z, 0.7, dt * 2.4); if (Math.random() < dt * 40) boom.smoke(f.x, f.y - 0.4, f.z, 0.7, 0.8) }
        if (out) { const p = new THREE.Vector3(); eject.chair.getWorldPosition(p); eject.chair.removeFromParent(); eject.chair.position.copy(p); scene.add(eject.chair); loose.push({ m: eject.chair, x: p.x, y: p.y, z: p.z, vx: f.vx, vy: f.vy - 4, vz: f.vz, rx: 3, rz: 1.5, t: 14 }); eject = null; openChute(); footOrbit = 0; say('Der Fallschirm trägt dich nach unten.') }
      }
      /** Absturz: Explosion, das Flugzeug ist weg, der Pilot landet im Krankenhaus */
      const crashPlane = (why: Crash) => {
        const f0 = foot; if (!f0) return
        jetBoom(f0.x, f0.y + 1, f0.z); bauS?.treffer(f0.x + Math.sin(f0.h) * 2, f0.y + 1, f0.z + Math.cos(f0.h) * 2, 3, true); delle(f0.x, f0.y, f0.z, 4)
        exN++; pilotStop(); dropPlane(); foot = { ...f0, hp: 0, y: Math.max(f0.y, 0) }
        say(why === 'wasser' ? 'Ins Meer gestürzt!' : why === 'haus' ? 'In ein Haus geflogen!' : why === 'hindernis' ? 'Gegen ein Hindernis geflogen!' : 'Zu hart aufgeschlagen – sanfter sinken (unter 10 m/s) und gerade aufsetzen!')
      }
      /** Kunstflug: gleiche Figuren kurz hintereinander zählen zusammen */
      let figN = 0, figT = 0, figK = ''
      const nowFig = (k: string) => { const t = performance.now(), n = k === figK && t - figT < 9000 ? figN + 1 : 1; figK = k; figT = t; return n }
      /** Ein Flugschritt mit Eingaben von Tasten, Knüppel oder Autopilot */
      const flyStep = (w: Walker, dt: number): Walker => {
        const m = inp.current, joy = joyRef.current, kind = planeKind()!, turn = Math.max(-1, Math.min(1, (m.left ? 1 : 0) - (m.right ? 1 : 0) - (kind === 'ship' ? joyTurnCurve(joy.x) : 0)))
        const lift = Math.max(-1, Math.min(1, (m.fly || m.jump ? 1 : 0) - (heliDown.current ? 1 : 0) + (kind === 'ship' || Math.abs(joy.y) < 0.12 ? 0 : (stickRef.current ? -1 : 1) * Math.sign(joy.y) * ((Math.abs(joy.y) - 0.12) / 0.88) ** 1.3)))
        const rollIn = kind === 'ship' ? 0 : Math.max(-1, Math.min(1, rollKey.current - joyTurnCurve(joy.x)))
        const manual = turn !== 0 || rollIn !== 0 || lift !== 0 || m.brake || (kind === 'ship' && joy.y < -0.3)
        if (kind === 'ship') {
          const cmd = autoTick(w, manual)
          const i = cmd ? { fwd: cmd.fwd ? 1 : 0, turn: (cmd.left ? 1 : 0) - (cmd.right ? 1 : 0), lift: (cmd.up ? 1 : 0) - (cmd.down ? 1 : 0) } : { fwd: (m.gas ? 1 : 0) - (m.brake ? 1 : 0) + (Math.abs(joy.y) > 0.2 ? joy.y : 0), turn, lift }
          const near = PLANETS.some((p) => Math.hypot(w.x - p.x, w.y - p.y, w.z - p.z) < p.r + 260), low = groundAt(w.x, w.z, w.y, 0)
          const r = hoverStep(w, i, dt, { speed: IRON.boost * SHIP_SPEED * (near ? 0.55 : 1), climb: Math.min(IRON.climb * SHIP_CLIMB, 9 + Math.max(0, w.y - low) * 0.9), ceil: SHIP_CEIL })
          hover = r.s; if (r.bump > 45) { say('Rums! Das Schutzschild hat den Aufprall abgefangen.'); fx.emit('smoke', r.p.x, r.p.y, r.p.z, 0, 2, 0, 1.2) }
          return { ...w, ...r.p, vx: 0, vy: 0, vz: 0, sp: Math.hypot(hover.vx, hover.vy, hover.vz) }
        }
        if (!air) return w
        const spec = PLANES[kind as PlaneKind]
        if (roll) return rollStep(w, dt, m.jump || m.fly)
        // Auf dem Träger: Schub geben rollt von selbst zum Katapult
        if (air.ground && air.v < 3 && kind !== 'airliner' && aufTraeger(air.x, air.z) && (m.gas || (hebelRef.current ?? 0) > 0.3)) { const T = SCHIFFE.traeger, p = insSchiff(T, air.x, air.z), k = (s: number, f: number): [number, number] => { const q = vomSchiff(T, s, f); return [q.x, q.z] }; if (Math.hypot(p.s - KATAPULT.s, p.f - KATAPULT.f0) < 6) roll = { r: rollen([[air.x, air.z], k(KATAPULT.s, KATAPULT.f0 + 4)]), d: 0, v: 0, kat: 0.01 }; else roll = { r: rollen([[air.x, air.z], k(p.s + Math.sin(air.h - T.h) * 9, Math.min(5, p.f + Math.cos(air.h - T.h) * 9)), k(KATAPULT.s, Math.min(-8, Math.max(p.f, -70)) + 14), k(KATAPULT.s, KATAPULT.f0 - 8), k(KATAPULT.s, KATAPULT.f0 + 4)]), d: 0, v: 0, kat: 0 }; hebelRef.current = null; say('Du rollst zum Katapult …') }
        if (m.gas || m.brake) hebelRef.current = null
        let i: AirIn = { rueck: m.brake || rueckRef.current, up: m.gas, down: m.brake || (hebelRef.current === 0 && air.thr < 0.02), turn, pull: lift, roll: rollIn, hebel: hebelRef.current ?? undefined }
        if (auto) {
          if (manual) { auto = null; autoSync(); say('Autopilot aus – du fliegst wieder selbst.') }
          else { const rw = AIRPORT.runway, r = autoLand(air, spec, { x0: rw.x0, x1: rw.x1, z: rw.z, y: hillH(rw.x1, rw.z) }, approach); approach = r.ap; i = r.inp; autoText = r.text; autoSync(); if (r.done) { auto = null; autoSync(); say('Gelandet. Aussteigen mit X.') } }
        }
        const r = stepAir(air, i, spec, dt, airWorld); air = r.a
        // Fangseile auf dem Flugdeck
        if (!air.ground && air.y < TB.deck + 1.7 && air.v < 78 && air.thr < 0.5 && air.pitch < 0.2 && aufTraeger(air.x, air.z)) air = { ...air, y: TB.deck, ground: true, pitch: 0, roll: 0, sink: 0 }
        if (air.ground && air.v > 3 && aufTraeger(air.x, air.z)) { if (air.v > 25 && !fangT) { fangT = 1; sfx('jam'); say('Das Fangseil hat dich!') } air = { ...air, v: Math.max(0, air.v - 42 * dt), thr: 0 }; hebelRef.current = null } else if (!air.ground) fangT = 0
        const out = { ...w, x: air.x, y: air.y, z: air.z, h: air.h, sp: air.v, vx: 0, vy: 0, vz: 0 }
        foot = out
        if (r.crash) { crashPlane(r.crash); return foot }
        if (r.figur) { figN = nowFig(r.figur); say(figN > 1 ? `${figN}× ${r.figur === 'looping' ? 'Looping' : 'Schraube'}!` : r.figur === 'looping' ? 'Looping!' : 'Schraube!') }
        if (r.landed) { for (const q of [-1, 1]) fx.emit('smoke', air.x + Math.cos(air.h) * q, air.y + 0.2, air.z - Math.sin(air.h) * q, 0, 1, 0, 0.9); say(finePointer ? 'Aufgesetzt! Schub weg (S) und bremsen.' : 'Aufgesetzt! Schubhebel ganz nach unten: Das bremst.') }
        return out
      }
      /** Rollfahrt nach dem Klauen: von selbst zur Startbahn bzw. zum Katapult; `kat` läuft, sobald das Katapult gespannt ist */
      let roll: { r: Rollen; d: number; v: number; kat?: number } | null = null, fangT = 0
      const rollStep = (w: Walker, dt: number, weiter: boolean): Walker => {
        const q = roll!, a = air!; let { x, z, h } = a, v = q.v
        if (!q.kat) {
          const vorn = rollOrt(q.r, q.d + 9), hier = rollOrt(q.r, q.d), nah = rollOrt(q.r, q.d + 2.5), k1 = Math.atan2(nah.x - hier.x, nah.z - hier.z), k2 = Math.atan2(vorn.x - nah.x, vorn.z - nah.z), rest = q.r.len - q.d, ku = q.d + 11 < q.r.len ? Math.abs(wrapA(k2 - k1)) : 0
          const soll = Math.min(15 - Math.min(9, ku * 11), Math.sqrt(Math.max(0, 5 * rest)) + 0.8) * (weiter ? 2.2 : 1); v += Math.max(-9 * dt, Math.min((weiter ? 9 : 4.5) * dt, soll - v)); q.d += v * dt; const n = rollOrt(q.r, q.d); x = n.x; z = n.z; const zh = rest > 3 ? k1 : h; h += wrapA(zh - h) * Math.min(1, dt * 3.4)
          if (rest < 0.6) { if (q.kat === undefined) { roll = null; const rw = AIRPORT.runway; h = Math.PI / 2; z = rw.z; v = 0; say(`Startbahn frei! Schub geben (W), bei ${Math.round(PLANES[planeKind() as PlaneKind].rot * 3.6)} km/h die Nase hochziehen.`) } else { q.kat = 0.01; v = 0; say('Katapult gespannt. Festhalten!'); sfx('open') } }
        } else {
          q.kat += dt; const T = SCHIFFE.traeger; h += wrapA(T.h - h) * Math.min(1, dt * 5); if (Math.random() < dt * 40) fx.emit('smoke', x + (Math.random() - 0.5) * 2, TB.deck + 0.3, z - Math.cos(h) * 4, (Math.random() - 0.5) * 4, 1.5, -5, 1.1)
          if (q.kat > 1.5) { if (v < 1) { sfx('rocket'); camKick = 1.6 } v += 46 * dt; x += Math.sin(h) * v * dt; z += Math.cos(h) * v * dt; if (insSchiff(T, x, z).f > KATAPULT.f1 - 4) { roll = null; air = { ...a, x, z, h, v: Math.max(v, 88), y: TB.deck + 0.6, ground: false, thr: 1, pitch: 0.12, sink: 0, roll: 0 }; foot = { ...w, x, y: air.y, z, h, sp: v, vx: 0, vy: 0, vz: 0 }; say('Abgehoben! Zieh hoch und bleib schnell.'); return foot } }
        }
        q.v = v; air = { ...a, x, z, h, v, y: airWorld.ground(x, z), ground: true, thr: q.kat ? Math.min(1, q.kat) : roll ? 0.22 : 0, pitch: 0, roll: 0, sink: 0, gear: 1 }
        foot = { ...w, x, y: air.y, z, h, sp: v, vx: 0, vy: 0, vz: 0 }; return foot
      }
      let approach: { leg: 0 | 1 | 2 } = { leg: 0 }, autoText = ''
      /** Autopilot: 'land' = auf dem nächsten Boden landen, 'menu' = Zielauswahl, 'off' = aus, sonst Ziel-ID (Planet, 'erde', 'home') */
      let auto: Auto | null = null
      let autoPlane = 0
      let autoMenu = false
      const autoSync = () => {
        const ship = planeOn === SHIP_KIND, home = ship && getShipHouses().length > 0
        setAutoUi((o) => { const on = auto ? (auto.t === 'land' ? (ship ? 'Landeanflug' : `Autopilot: ${autoText || 'Landeanflug'}`) : 'Flug nach ' + auto.to.name) : null; return o.on === on && o.menu === autoMenu && o.ship === ship && o.home === home ? o : { on, menu: autoMenu, ship, home } })
      }
      autoRef.current = (c) => {
        if (!planeOn || !foot) { say('Der Autopilot geht nur im Flugzeug oder Raumschiff.'); return }
        if (c === 'menu') { if (planeOn !== SHIP_KIND) { autoRef.current('land'); return } autoMenu = !autoMenu; autoSync(); return }
        autoMenu = false
        if (c === 'off') { auto = null; say('Autopilot aus – du fliegst wieder selbst.') }
        else if (c === 'land') { if (air?.ground) { say('Du stehst schon am Boden.'); return } auto = auto?.t === 'land' ? null : { t: 'land' }; approach = { leg: 0 }; autoText = ''; say(!auto ? 'Landeanflug abgebrochen.' : planeOn === SHIP_KIND ? 'Das Raumschiff sinkt zum Boden.' : 'Autopilot fliegt zum Flughafen und landet. Lenken schaltet ihn aus.') }
        else if (planeOn === SHIP_KIND) {
          const sh = getShipHouses()[0]
          const t = c === 'home' ? (sh ? { id: 'home', name: 'dein Haus', x: sh.x, y: sh.h, z: sh.z } : null) : ALL_TARGETS.find((q) => q.id === c)
          if (!t) return
          auto = { t: 'goto', to: { id: t.id, name: t.name, x: t.x, y: t.y, z: t.z } }
          say('Autopilot: Flug nach ' + t.name + '. Lenken (A/D, E, R) schaltet ihn aus.')
        }
        autoSync()
      }
      /** Ein Autopilot-Schritt: gibt die „Tasten“ zurück oder null (Handsteuerung) */
      const autoTick = (w: { x: number; y: number; z: number; h: number }, manual: boolean): ReturnType<typeof autoStep>['cmd'] | null => {
        if (!auto) return null
        if (!planeOn || (auto.t === 'goto' && planeOn !== SHIP_KIND)) { auto = null; autoMenu = false; autoSync(); return null }
        if (manual) { auto = null; autoSync(); say('Autopilot aus – du fliegst wieder selbst.'); return null }
        const r = autoStep(auto, w, groundAt(w.x, w.z, w.y, 0))
        if (r.done) { const goto = auto.t === 'goto' ? auto.to.name : ''; auto = null; autoSync(); say(goto ? 'Angekommen: ' + goto + '. Aussteigen mit X.' : 'Gelandet. Aussteigen mit X.'); return null }
        return r.cmd
      }
      /** Pilotenjob: Schalter im Terminal annehmen → ins Cockpit des Passagierflugzeugs → Checkpoints abfliegen → am Flughafen landen */
      let pilot: { phase: 'job' | 'fly' | 'land'; i: number } | null = null
      const pilotHint = (x: number, z: number, y: number): { label: string } | null => {
        if (planeOn || ride || seat) return null
        const ps = pilotSpotNear(x, z, y); if (!ps) return null
        if (ps.kind === 'desk') return { label: pilot ? 'Pilotenjob beenden (G)' : 'PILOTENJOB annehmen (G)' }
        return pilot?.phase === 'job' ? { label: 'FLUG STARTEN (G)' } : { label: pilot ? 'Du fliegst schon' : 'Cockpit – erst Pilotenjob annehmen' }
      }
      const pilotStop = (msg?: string) => { pilot = null; if (userNav) navSetRef.current(null); setRoute(null); if (msg) say(msg) }
      const pilotAct = (kind: 'desk' | 'cockpit') => {
        if (!foot) return
        if (kind === 'desk') {
          if (pilot) { pilotStop('Pilotenjob beendet.'); return }
          pilot = { phase: 'job', i: 0 }
          navSetRef.current({ x: PILOT_COCKPIT.x - 3, z: 1992 })
          say('Pilotenjob angenommen! Geh zum Passagierflugzeug (Ziel auf der Karte), setz dich ins Cockpit (vorn) und starte den Flug mit G.')
          return
        }
        if (pilot?.phase !== 'job') return
        const rw = AIRPORT.runway
        boardPlane('airliner', { x: rw.x0 + 22, z: rw.z, y: hillH(rw.x0 + 22, rw.z), h: Math.PI / 2 })
        pilot = { phase: 'fly', i: 0 }
        navSetRef.current(PILOT_ROUTE[0])
        say(`Flug gestartet! Checkpoint 1/${PILOT_ROUTE.length}: ${PILOT_ROUTE[0].name}. Schub geben (W), bei ${Math.round(PLANES.airliner.rot * 3.6)} km/h die Nase hochziehen (E/↑).`)
      }
      const pilotTick = () => {
        if (!pilot || pilot.phase === 'job') return
        if (!planeOn || !foot) { pilotStop('Flug abgebrochen.'); return }
        if (pilot.phase === 'fly') {
          const t = PILOT_ROUTE[pilot.i]
          if (Math.hypot(foot.x - t.x, foot.z - t.z) < 150) {
            pilot.i++
            if (pilot.i >= PILOT_ROUTE.length) { pilot.phase = 'land'; navSetRef.current(PILOT_LANDING); say('Alle Checkpoints geschafft! Jetzt am Flughafen landen – oder mit L den Autopiloten landen lassen.') }
            else { navSetRef.current(PILOT_ROUTE[pilot.i]); say(`Checkpoint ${pilot.i}/${PILOT_ROUTE.length} geschafft – weiter: ${PILOT_ROUTE[pilot.i].name}.`) }
          }
        } else if (airportClear(foot.x, foot.z) && !!air?.ground && air.v < 12) {
          pilotStop()
          if (online) void raceDutyPay('medic').then((r) => { if (dead) return; say(r.coins ? `Flug gelandet: +${r.coins} Coins` : 'Sicher gelandet! (Lohn gibt es höchstens alle 45 s)'); if (r.koins !== null) walletRef.current?.setBalance(r.koins) }).catch(() => say('Sicher gelandet!'))
          else say('Sicher gelandet! Gut gemacht.')
        }
      }
      // ── Straßensperre ab 4 Sternen: zwei Streifenwagen quer, Nagelband davor, drei Polizisten dahinter ──
      let sperre: { x: number; z: number; h: number; t: number; nagel: import('three').Mesh; durch: boolean } | null = null, sperreAt = 0
      const nagelM = new THREE.MeshStandardMaterial({ color: 0x14161a, metalness: 0.7, roughness: 0.4 }), nagelG = (() => { const p: number[] = []; for (let i = 0; i < 90; i++) { const x = (i / 89 - 0.5) * 11, z = ((i % 3) - 1) * 0.13; p.push(x - 0.04, 0, z, x + 0.04, 0, z, x, 0.13, z, x, 0, z - 0.04, x, 0, z + 0.04, x, 0.13, z) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g })(); nagelM.side = THREE.DoubleSide
      const sperreWeg = () => { if (sperre) scene.remove(sperre.nagel); sperre = null }
      cleanups.push(() => { sperreWeg(); nagelG.dispose(); nagelM.dispose() })
      const tickSperre = (dt: number, nowT: number) => {
        if (!isCity) return
        if (sperre) {
          sperre.t += dt; const q = sperre, s = Math.sin(q.h), c = Math.cos(q.h), rx = car.x - q.nagel.position.x, rz = car.z - q.nagel.position.z
          if (!foot && !ride && !q.durch && (car.y ?? 0) < 0.6 && Math.abs(rx * s + rz * c) < 1.6 + Math.abs(car.v) * dt && Math.abs(rx * c - rz * s) < 5.8 && Math.abs(car.v) > 3 && hasFeel(eff.kind) && !isArmored(eff.kind)) { q.durch = true; car = { ...car, dmg: Math.max(car.dmg, 48), wl: (car.wl ?? 0) | (Math.random() < 0.5 ? 1 : 2), v: car.v * 0.8 }; prevDmg = car.dmg; sfx('crash'); boom.sparks(car.x, 0.3, car.z, s * car.v * 0.4, 2, c * car.v * 0.4, 16); say('Nagelband! Ein Reifen ist weg.') }
          if (!hunted() || q.t > 70 || (Math.hypot(car.x - q.x, car.z - q.z) > 260 && q.t > 12)) { sperreWeg(); sperreAt = nowT }
          return
        }
        if (foot || ride || !hunted() || stars < 4 || nowT - sperreAt < 26000 || Math.abs(car.v) < 13 || (car.lvl ?? 0) !== 0 || (car.y ?? 0) > 1 || vehKind() === 'heli') return
        // auf der eigenen Straße, ein bis zwei Kreuzungen voraus
        const P = CITY.pitch, ns = Math.abs(Math.cos(car.h)) > Math.abs(Math.sin(car.h)), d = Math.sign(ns ? Math.cos(car.h) : Math.sin(car.h)) || 1, q = ns ? car.x : car.z, u = ns ? car.z : car.x, ax = Math.round(q / P); if (Math.abs(q - ax * P) > 9) return
        const k = d > 0 ? Math.ceil(u / P) : Math.floor(u / P), a = ns ? { i: ax, j: k } : { i: k, j: ax }, b = ns ? { i: ax, j: k + d } : { i: k + d, j: ax }; sperreAt = nowT - 20000; if (!npcFrei(a, b) || Math.abs(k * P - u) < 25) return
        const m = (k + d * 0.62) * P, x = ns ? ax * P : m, z = ns ? m : ax * P, h = Math.atan2(ns ? 0 : d, ns ? d : 0), s = Math.sin(h), c = Math.cos(h), cc = chaseCar('cop', false, true); if (parked.filter((p) => !isBoat(p.kind)).length > 6) return
        for (const e of [-1, 1]) mkParked({ ...startCar(track, 0), x: x + c * e * 3.1, z: z - s * e * 3.1, h: h + Math.PI / 2 + e * 0.22, v: 0, y: 0, lvl: 0 }, cc.kind, cc.color, statsFor(cc.kind, 200), 200, undefined, true).hot = true
        for (let i = 0; i < 3; i++) mkKskBot(i, { x: x + s * 5 + c * (i - 1) * 3.4, z: z + c * 5 - s * (i - 1) * 3.4 })
        const nagel = new THREE.Mesh(nagelG, nagelM); nagel.position.set(x - s * 15, 0.06, z - c * 15); nagel.rotation.y = h; scene.add(nagel); sperre = { x, z, h, t: 0, nagel, durch: false }; say('Straßensperre voraus!')
      }
      const tickKskBots = (dt: number) => {
        tickSperre(dt, performance.now())
        if (kskBots.length) {
          const over = !chase || chase.over
          for (const kb of [...kskBots]) if (over || (!kb.g && stars < 6)) { scene.remove(kb.m); kskBots.splice(kskBots.indexOf(kb), 1) }
          if (over || stars < 6) kskReq = { id: '', n: 0 }
        }
        const me = foot ?? car, my = foot ? foot.y : (car.y ?? 0)
        for (const kb of [...kskBots]) {
          if (kb.dead > 0) { kb.dead -= dt; if (kb.dead <= 0) { scene.remove(kb.m); kskBots.splice(kskBots.indexOf(kb), 1) } continue }
          const dx = me.x - kb.w.x, dz = me.z - kb.w.z, d = Math.hypot(dx, dz)
          let dv = Math.atan2(dx, dz) - kb.w.h; while (dv > Math.PI) dv -= Math.PI * 2; while (dv < -Math.PI) dv += Math.PI * 2
          const sees = d < 120 && clearLine(kb.w.x, kb.w.z, me.x, me.z) && !shotBlocked(kb.w.x, kb.w.y + 1.3, kb.w.z, me.x, my + 1.1, me.z)
          const go = d > (sees ? 24 : 4)
          kb.w = stepWalker({ ...kb.w, h: kb.w.h + dv * Math.min(1, dt * 6) }, { fwd: go && Math.abs(dv) < 1.4, back: false, left: false, right: false, run: d > 30 }, dt)
          kb.cd -= dt
          if (sees && kb.cd <= 0 && !inBunkerNow()) {
            kb.cd = 0.7 + Math.random() * 0.7
            const hit = Math.random() < 0.5
            tracer(kb.w.x, kb.w.y + 1.3, kb.w.z, me.x + (hit ? 0 : (Math.random() - 0.5) * 3), my + 1.1, me.z + (hit ? 0 : (Math.random() - 0.5) * 3))
            if (hit) hurtByShot(foot ? 6 : 5, !!foot, true)
          }
          kb.rk -= dt
          if (sees && kb.n % 2 === 0 && d > 14 && kb.rk <= 0 && !inBunkerNow()) {
            kb.rk = 8
            launchRocket(kb.w.x, kb.w.y + 1.4, kb.w.z, me.x - kb.w.x, 0.15, me.z - kb.w.z, false, () => { const m2 = foot ?? car; return { x: m2.x, y: (foot ? foot.y : (car.y ?? 0)) + 1.2, z: m2.z } }, 38, 1.1)
          }
          kb.m.position.set(kb.w.x, kb.w.y, kb.w.z); kb.m.rotation.y = kb.w.h
          poseWalker(kb.m, kb.w.ph, kb.w.sp, 0, false); armUp(kb.m)
        }
      }
      cleanups.push(() => { for (const kb of kskBots) scene.remove(kb.m) })
      let snipeReq = { id: '', n: 0 }
      /** Ab 5 Sternen: Hubschrauber mit Scharfschützen (ab 8 Sternen zwei) */
      const sniperWave = () => {
        const c = chase; if (!c || c.over || c.from !== online?.userId) return
        if (snipeReq.id !== c.id) snipeReq = { id: c.id, n: 0 }
        const want = stars >= SNIPE.two ? 2 : stars >= SNIPE.from ? 1 : 0
        for (; snipeReq.n < want; snipeReq.n++) { const n = snipeReq.n; window.setTimeout(() => { if (!dead && chase === c && !c.over) { pbots.push(mkSniper(n)); if (!n) say('Achtung: Ein Scharfschütze im Hubschrauber sucht dich! Bleib in Bewegung oder hinter Häusern.') } }, 1800 + n * 2500) }
      }
      const mkSniper = (n: number): PBot => {
        const mesh = rs.makeCar('heli', HELI_POL, `Scharfschütze ${n + 1}`, false); scene.add(mesh)
        const p = foot ?? car, a = Math.random() * 6.28
        return { id: `pb-${(online?.userId ?? 'x').slice(0, 6)}-sn${n}`, name: `Scharfschütze ${n + 1}`, kind: 'heli', color: HELI_POL, car: { ...startCar(track, 0), x: p.x + Math.sin(a) * 260, z: p.z + Math.cos(a) * 260, h: a + Math.PI, v: 30, y: 60 }, st: statsFor('heli', 250), mem: { stuck: 0 }, mesh, sn: { aim: 0, cd: 3, lock: 0 } }
      }
      // roter Zielstrahl
      const laserM = new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), snLaser = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5), laserM), d = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), laserM); for (const o of [m, d]) { o.frustumCulled = false; o.visible = false; scene.add(o) } return { m, d } }); cleanups.push(() => { for (const l of snLaser) { scene.remove(l.m, l.d) } })
      let snipeOn = 0, snipeUiT = 0
      const sniperAI = (pb: PBot, tg: { id: string; x: number; z: number; y?: number; wk?: boolean }, dt: number) => {
        const sn = pb.sn!, dx = tg.x - pb.car.x, dz = tg.z - pb.car.z, d = Math.hypot(dx, dz), cy = pb.car.y ?? 0, ty = (tg.y ?? 0) + (tg.wk ? 1.25 : 1.1), known = tg.id !== '?'
        // kreist in 50–75 m Abstand hoch über den Dächern und dreht dem Ziel die Seite zu
        const dh = wrapA(Math.atan2(dx, dz) + (d < SNIPE.ring ? -Math.PI / 2 : d < SNIPE.ring * 1.5 ? -1 : 0) - pb.car.h), wantY = Math.max((tg.y ?? 0) + 34, roofH(pb.car.x, pb.car.z) + 12, 30)
        pb.car = stepHeli(pb.car, { gas: (d > SNIPE.ring * 1.5 || pb.car.v < 12) && Math.abs(dh) < 1, brake: d < SNIPE.ring * 1.5 && pb.car.v > 15, left: dh > 0.08, right: dh < -0.08, fly: cy < wantY - 1 }, cy > wantY + 3, dt, camGround)
        const gy = cy + 1.95, mineT = tg.id === online?.userId, sees = known && d < SNIPE.range && !inBunkerNow() && !shotBlocked(pb.car.x, gy, pb.car.z, tg.x, ty, tg.z), n = pb.id.endsWith('1') ? 1 : 0, L = snLaser[n]
        const man = pb.mesh.userData.shooter as import('three').Group | undefined; aimShooter(pb.mesh, Math.atan2(dx, dz) - pb.car.h, -Math.atan2(gy - ty, d))
        const ev = stepSniper(sn, sees, dt), show = sees && sn.aim > 0.15; L.m.visible = L.d.visible = show
        if (show) { const w = (1 - sn.aim) * 2.2, t = now0() / 1000, px = tg.x + Math.sin(t * 2.3) * w, py = ty + Math.sin(t * 3.1) * w * 0.4, pz = tg.z + Math.cos(t * 1.9) * w; L.m.position.set(pb.car.x, gy, pb.car.z); L.m.lookAt(px, py, pz); L.m.scale.z = Math.hypot(px - pb.car.x, py - gy, pz - pb.car.z); L.d.position.set(px, py, pz) }
        if (mineT) snipeOn = Math.max(snipeOn, show ? sn.aim : 0)
        if (ev !== 'schuss') return
        const sp = mineT ? (foot ? foot.sp : Math.abs(car.v)) : 0, hit = Math.random() < sniperHit(sp, !!tg.wk, mineT && !!foot && shake(foot) === 1), mx = hit ? 0 : (Math.random() < 0.5 ? -1 : 1) * (1.6 + Math.random() * 2), my = hit ? 0 : -0.6
        gunFx.shot(pb.car.x, gy, pb.car.z, tg.x + mx, ty + my, tg.z + mx, true); sfx('sniper', d * 0.6); if (man) kickGun(man, performance.now()); shots.trace(pb.car.x, gy, pb.car.z, tg.x + mx, ty + my, tg.z + mx, 1)
        rec.shot({ by: pb.id, sniper: true, x: pb.car.x, y: gy, z: pb.car.z, tx: tg.x, ty, tz: tg.z, t: now0() / 1000, hit: hit && mineT }); if (hit && mineT) { trace.t = -1e9; snipedHit = now0(); noteHurt('schuss', pb.id, 'Scharfschütze') }
        if (!hit) { if (mineT) say('Knapp daneben! Der Scharfschütze lädt nach.'); return }
        if (!mineT) { if (ready) void ch?.send({ type: 'broadcast', event: 'sd', payload: { to: tg.id, d: tg.wk ? SNIPE.foot : 24, k: tg.wk ? 'f' : 'c', a: 1 } }).catch(() => undefined); return }
        if (foot) hurtByShot(SNIPE.foot, true, true); else if (!ride && wreck <= 0 && eff.kind !== 'tank') { if (eff.kind === 'swat' || eff.kind === 'heli') { swatHurt += SNIPE.armor; say('Der Scharfschütze trifft deine Panzerung!') } else { explode('Der Scharfschütze hat dich durch die Scheibe erwischt!'); snipedAt = now0() } }
      }
      const armyWave = () => {
        sniperWave()
        const c = chase
        if (!c || c.over || c.from !== online?.userId || stars < 4) return
        if (armyReq.id !== c.id) armyReq = { id: c.id, h: 0, t: 0 }
        const wantH = Math.min(8, 2 + (stars - 4)), wantT = Math.min(9, 3 + (stars - 4))
        let k = 0
        const announce = armyReq.h + armyReq.t === 0
        for (; armyReq.h < wantH; armyReq.h++) { const n = armyReq.h; window.setTimeout(() => { if (!dead && chase === c && !c.over) pbots.push(mkArmy('heli', n)) }, 2500 + 1400 * k++) }
        for (; armyReq.t < wantT; armyReq.t++) { const n = armyReq.t; window.setTimeout(() => { if (!dead && chase === c && !c.over) pbots.push(mkArmy('tank', n)) }, 2500 + 1400 * k++) }
        if (announce && k > 0) say('Die Armee rückt an – Kampfhubschrauber und Panzer!')
      }
      /** Kampfhubschrauber: umkreist das Ziel in ~28 m, steigt über Dächer und schießt von oben */
      const heliAI = (pb: PBot, tg: { id: string; x: number; z: number; y?: number; wk?: boolean }, dt: number) => {
        const dx = tg.x - pb.car.x, dz = tg.z - pb.car.z, d = Math.hypot(dx, dz), ring = 28
        const aim = Math.atan2(dx, dz) + (d < ring ? Math.PI / 2 : 0)
        let dh = aim - pb.car.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2
        const wantY = Math.max((tg.y ?? 0) + 18, roofH(pb.car.x, pb.car.z) + 8, 14), cy = pb.car.y ?? 0
        pb.car = stepHeli(pb.car, { gas: d > ring * 0.7 || Math.abs(dh) < 0.4, brake: false, left: dh > 0.08, right: dh < -0.08, fly: cy < wantY - 1 }, cy > wantY + 2, dt, camGround)
        // in der Nähe höchstens 125 km/h: mit einem Auto kann man ihm davonfahren
        if (d < 260 && pb.car.v > 35) pb.car = { ...pb.car, v: Math.max(35, pb.car.v - 40 * dt) }
        pb.fcd = (pb.fcd ?? 0) - dt
        if (d < 95 && pb.fcd <= 0 && cy > 6 && tg.id !== '?') {
          if (shotBlocked(pb.car.x, cy + 0.6, pb.car.z, tg.x, (tg.y ?? 0) + 1, tg.z)) { pb.fcd = 0.35; return }
          pb.fcd = 0.75
          const fast = tg.id === online?.userId && !foot && Math.abs(car.v) > 16, hit = Math.random() < (fast ? 0.2 : 0.4)
          tracer(pb.car.x, cy + 0.6, pb.car.z, tg.x + (hit ? 0 : (Math.random() - 0.5) * 4), (tg.y ?? 0) + 1, tg.z + (hit ? 0 : (Math.random() - 0.5) * 4))
          if (hit) { if (tg.id === online?.userId) hurtByShot(5, !!tg.wk, true); else if (ready) void ch?.send({ type: 'broadcast', event: 'sd', payload: { to: tg.id, d: 5, k: tg.wk ? 'f' : 'c', a: 1 } }).catch(() => undefined) }
        }
      }
      /** Panzer: feuert aus dem Rohr auf alles Sichtbare in ~130 m vor sich */
      /** Turm des Panzers dreht unabhängig von der Wanne zum Ziel */
      const botTurret = (pb: PBot, tg: { x: number; z: number; y?: number } | null, dt: number) => { const w = tg ? aimAt({ x: pb.car.x, y: pb.car.y ?? 0, z: pb.car.z, h: pb.car.h }, { x: tg.x, y: (tg.y ?? 0) + 1, z: tg.z }) : { y: 0, p: 0 }; pb.tur = stepAim(pb.tur ?? { y: 0, p: 0 }, w.y, w.p, dt, 0.75) }
      const tankFire = (pb: PBot, tg: { id: string; x: number; z: number; y?: number; wk?: boolean }, dt: number) => {
        pb.fcd = (pb.fcd ?? 0) - dt
        if (pb.fcd > 0) return
        const dx = tg.x - pb.car.x, dz = tg.z - pb.car.z, d = Math.hypot(dx, dz)
        if (d > 130 || d < 5) return
        const th = pb.car.h + (pb.tur?.y ?? 0), da = wrapA(Math.atan2(dx, dz) - th)
        if (Math.abs(da) > 0.07 || !clearLine(pb.car.x, pb.car.z, tg.x, tg.z) || shotBlocked(pb.car.x, (pb.car.y ?? 0) + 1.5, pb.car.z, tg.x, (tg.y ?? 0) + 1, tg.z)) return
        pb.fcd = 1.6
        sfx('shotgun', d); tracer(pb.car.x + Math.sin(th) * 6, (pb.car.y ?? 0) + 2.1, pb.car.z + Math.cos(th) * 6, tg.x, (tg.y ?? 0) + 1, tg.z)
        if (tg.id === online?.userId) hurtByShot(12, !!tg.wk, true)
        else if (ready) void ch?.send({ type: 'broadcast', event: 'sd', payload: { to: tg.id, d: 12, k: tg.wk ? 'f' : 'c', a: 1 } }).catch(() => undefined)
      }
      /** Ins eigene Auto setzen: alles andere (Flugzeug, Rover, Pferd, Rakete) wird dabei verlassen */
      const intoCar = () => { dropPlane(); mountStop(); driveStop(); if (rkSeat >= 0) { rkSeat = -1; setSpaceUi(null) } foot = null; if (footMesh) { scene.remove(footMesh); footMesh = null } myMesh.visible = true }
      const startChase = (id: string, bandits: string[], cops: string[], bots: number, from: string, role: Role, heist = false, extra = '') => {
        if (!online || chase) return
        iCaught = false
        if (noStar() && role === 'bandit' && bandits.length === 1) { bots = 0; cops = [] }
        chase = { id, bandits, got: new Set<string>(), cops, bots, t0: performance.now(), from, over: false, heist, extra, sw: 0 }
        { const p = foot ?? car; wanted.start(p.x, p.z) }
        if (role === 'bandit') setStars(Math.max(stars, heist ? 3 : extra === 'steal' || extra === 'jewel' ? 2 : 1))
        window.setTimeout(() => { if (!dead) armyWave() }, 1500)
        // Bankraub: Tresor auf, Fluchtautos (eins je Räuber) stehen vor der Tür; man bleibt zu Fuß
        const bank = heist ? pois().find((p) => p.kind === 'bank') : extra === 'armory' ? pois().find((p) => p.kind === 'police') : undefined
        const station = pois().find((p) => p.kind === 'police')
        if (role === 'bandit' && extra === 'steal' && station) {
          // SWAT-Wagen vom Hof der Wache klauen: man sitzt sofort drin
          car = { ...startCar(track, 0), x: station.x + station.nx * 9, z: station.z + station.nz * 9, h: Math.atan2(station.nx, station.nz), v: 0, lvl: 0, y: 0 }
          intoCar()
        } else if (role === 'bandit' && bank) {
          const n = bank.nx, m = bank.nz, idx = Math.max(0, bandits.indexOf(online.userId))
          const cc = chaseCar('bandit', false, false, false)
          const ux = bank.x + n * 7 + -m * (idx - (bandits.length - 1) / 2) * 5, uz = bank.z + m * 7 + n * (idx - (bandits.length - 1) / 2) * 5
          const pk = mkParked({ ...startCar(track, 0), x: ux, z: uz, h: Math.atan2(n, m), v: 0, lvl: 0, y: 0 }, cc.kind, cc.color, statsFor(cc.kind, cc.top), cc.top, undefined, false)
          pk.sp = false
        } else if (foot && role === 'bandit' && (extra || planeOn || drv || mount || trn || ironOn || holeOn || rkSeat >= 0)) {
          // Wer zu Fuß, im Flugzeug, im Rover … gesucht wird, bleibt genau dort (früher landete man dabei plötzlich im Auto)
        } else if (foot) {
          const f0 = foot
          let sx = f0.x, sz = f0.z
          for (const [dx, dz] of [[6, 0], [-6, 0], [0, 6], [0, -6], [9, 0], [-9, 0], [0, 9], [0, -9]] as const) { if (!cityPush(f0.x + dx, f0.z + dz) && !buildingAt(f0.x + dx, f0.z + dz)) { sx = f0.x + dx; sz = f0.z + dz; break } }
          car = { ...startCar(track, 0), x: sx, z: sz, h: f0.h, v: 0, lvl: f0.lvl ?? 0, y: f0.y }
          intoCar()
        }
        // Geklauter SWAT-Wagen: gehört ab jetzt einem selbst und bleibt auch nach der Jagd ein SWAT-Wagen
        if (role === 'bandit' && extra === 'steal') { setVehicle('swat', '#0b1220', 300, undefined, true); myMesh.visible = true }
        applyRole(role)
        dutyChase = false
        if (role === 'cop' && dutyRef.current === 'p' && (heist || extra)) {
          // Polizist im Dienst: zur Wache gebracht, Streifenwagen aus der Garage, Gangster verfolgen
          const slot = POLICE.slots[POLICE.slots.length - 1 - (Math.max(0, cops.indexOf(online.userId)) % POLICE.slots.length)]
          car = { ...car, x: slot.x, z: slot.z, h: slot.h, v: 0, y: 0, vy: 0, fly: 0, lvl: 0, dmg: 0, hit: 0, steer: 0, slip: 0 }
          intoCar(); dutyChase = true
          say('Einsatz! Du wurdest zur Wache gebracht – verfolge den Gangster, der Pfeil am Tacho zeigt den Weg.')
        }
        if (foot) makeFootMesh()
        if (from === online.userId) pbots = Array.from({ length: extra === 'steal' ? Math.min(4, bots) : Math.min(6, bots) }, (_, i) => mkPbot(i, extra === 'steal'))
        breach = false; copsHere = false; copStart = 0; if (from === online.userId) fromStation(pbots)
        const bn = bandits.filter((b) => b !== online.userId).map((b) => remotes.get(b)?.name ?? 'Bandit').join(', ') || 'den Bandit'
        incoming = null; lobbyCur = null
        setChaseUi({ active: { role, t0: Date.now(), banditName: bn, bots, total: bandits.length, got: 0 } })
        setPanel(false)
      }
      const dropBotRemotes = () => { for (const r of [...remotes.values()]) if (r.id.startsWith('pb-')) { if (r.mesh) scene.remove(r.mesh); remotes.delete(r.id) } }
      const syncActive = () => { const c = chase; if (c) setChaseUi((o) => (o.active ? { ...o, active: { ...o.active, got: c.got.size, caught: iCaught } } : o)) }

      // Besondere Häuser: Leuchtsäule und Schild über der Tür
      const poiMeshes: Array<import('three').Object3D> = []
      if (isCity) for (const p of pois()) {
        const col = new THREE.Color(POI_COLOR[p.kind])
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 40, 8), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, depthWrite: false }))
        beam.position.set(p.x, 20, p.z)
        const sign = new THREE.Mesh(new THREE.BoxGeometry(5, 1.4, 0.3), new THREE.MeshBasicMaterial({ color: col }))
        sign.position.set(p.x, 4.6, p.z)
        rs.scene.add(beam); poiMeshes.push(beam); if (!p.b.shop) { rs.scene.add(sign); poiMeshes.push(sign) }
      }
      cleanups.push(() => { for (const m of poiMeshes) rs.scene.remove(m) })
      // Fahrradlädle und Autohaus: Ausstellung nur aufbauen, solange man in der Nähe ist
      for (const shop of isCity ? pois().filter((p) => p.display) : []) {
        let shown: import('three').Group[] = []
        const dropShown = () => { for (const m of shown) { rs.scene.remove(m); m.traverse((o) => { const q = o as import('three').Mesh; if (q.isMesh) { q.geometry.dispose(); const mt = q.material; if (Array.isArray(mt)) mt.forEach((x) => x.dispose()); else mt.dispose() } }) } shown = [] }
        const iv = shop.display ? window.setInterval(() => {
          const px = foot ? foot.x : car.x, pz = foot ? foot.z : car.z
          const near = Math.hypot(px - shop.b.x, pz - shop.b.z) < 160
          if (near && !shown.length) {
            for (const d of shop.display ?? []) { const m = rs.makeCar(d.kind, d.color, '', true); m.position.set(d.x, d.y, d.z); m.rotation.y = d.h; if (shop.kind === 'bikes') m.scale.setScalar(1.15); { const r = m.userData.rider as import('three').Object3D | undefined; if (r) r.visible = false } rs.scene.add(m); shown.push(m) }
          } else if (!near && shown.length) dropShown()
        }, 900) : 0
        cleanups.push(() => { if (iv) window.clearInterval(iv); dropShown() })
      }
      // ── Zu Fuß (Stadt): aussteigen, in andere Autos einsteigen, Autos spawnen; Autos rollen aus ──
      interface Parked { id: string; car: Car; kind: string; color: string; st: CarStats; top: number | null | undefined; up: typeof me.up; siren: boolean; sp?: boolean; mesh: import('three').Group; /** brennt seit (s) */ fire?: number; /** eigenes Auto */ cid?: string; ug?: string; /** gestohlen: Rudi kauft es */ hot?: boolean; /** fester Platz im Parkhaus: steht bei allen, zählt nicht zum Limit */ fest?: number }
      let parked: Parked[] = []
      let parkN = 0
      let foot: Walker | null = null
      /** Mitfahren: ID des Fahrers, in dessen Auto ich sitze */
      let ride: string | null = null
      const fresh = (r: Remote) => performance.now() - r.seen < 3500
      /** Zu zweit im Panzer oder Kampfhubschrauber: der erste Mitfahrer sitzt am Geschütz, der Fahrer fährt */
      let gunSeat = false
      const gunKind = (r: Remote | undefined): 'tank' | 'heli' | null => (r && (r.kind === 'tank' || (r.kind === 'heli' && r.color !== '#f8fafc')) ? (r.kind as 'tank' | 'heli') : null)
      const gunnerIn = () => (ride && gunSeat ? gunKind(remotes.get(ride)) : null)
      const gunnerOf = (id: string, not = ''): Remote | null => { let g: Remote | null = null; for (const r of remotes.values()) if (r.gs && r.rd === id && r.id !== not && fresh(r) && (!g || r.id < g.id)) g = r; return g }
      /** Wer schießt gerade in meinem Fahrzeug für mich? */
      const crew = () => (online && !foot && !ride && (eff.kind === 'tank' || eff.kind === 'heli') ? gunnerOf(online.userId) : null)
      const occupants = (id: string) => 1 + [...remotes.values()].filter((r) => r.rd === id && fresh(r)).length + (ride === id ? 1 : 0)
      const pkId = (p: Parked) => (p.fest !== undefined ? `pk-park-${p.fest}` : `pk-${online?.userId.slice(0, 6) ?? 'x'}-${p.id}`)
      let footMesh: import('three').Group | null = null
      // Reiten (Pferd) und Traktorfahren (Acker pflügen) auf dem Martinshof
      let mount: { kind: 'horse' | 'tractor'; prev: { walk: number; run: number }; horse?: import('three').Group; plowed: number } | null = null
      const mountStop = (msg?: string) => {
        if (!mount) return
        footConfig.walk = mount.prev.walk; footConfig.run = mount.prev.run
        if (mount.horse) scene.remove(mount.horse)
        mount = null; driveStop()
        if (footMesh) { footMesh.visible = true; footMesh.position.y = foot?.y ?? footMesh.position.y }
        if (msg) say(msg)
      }
      /** Rover oder Traktor: fahren wie ein Auto (wheeled.ts); die Figur sitzt sichtbar im Fahrzeug */
      let drv: { kind: 'rover' | 'tractor'; c: Wheeled; m: import('three').Object3D; man: import('three').Group } | null = null
      const driveStart = (kind: 'rover' | 'tractor', m: import('three').Object3D) => {
        if (!foot || drv) return
        if (ironOn) toggleIron(); if (holeOn) toggleHole()
        const man = dressMe(rs.makeWalker(wcRef.current || eff.color, undefined, undefined, skinNow() || undefined))
        if (suitOn) addSpaceSuit(THREE, man, true); else addGear(THREE, man, myMask() & ~GUN_BITS)
        seatWalker(man, kind === 'rover' ? -0.12 : -0.72, kind === 'rover' ? 0.32 : 0.6); if (kind === 'rover') man.position.x = 0.4; m.add(man); m.visible = true
        drv = { kind, c: wheeledAt(m.position.x, m.position.y, m.position.z, m.rotation.y), m, man }; m.rotation.order = 'YXZ'
        foot = { ...foot, x: drv.c.x, z: drv.c.z, y: drv.c.y, h: drv.c.h, vx: 0, vy: 0, vz: 0, sp: 0 }; flyH = drv.c.h; camResetRef.current()
        if (footMesh) footMesh.visible = false
        setDriveUi({ kmh: 0 })
      }
      const driveStop = (msg?: string) => {
        const d = drv; if (!d) return
        drv = null; d.m.remove(d.man); d.m.rotation.x = 0; d.m.rotation.z = 0; setDriveUi(null)
        if (foot) { const e = exitFromCar({ x: d.c.x, z: d.c.z, h: d.c.h, v: 0, wid: 3.4, y: d.c.y }, 1, foot.hp); foot = { ...foot, x: e.x, z: e.z, y: e.y, vx: 0, vy: 0, vz: 0, sp: 0 } }
        if (footMesh) footMesh.visible = true
        if (msg) say(msg)
      }
      const driveStep = (w: Walker, dt: number): Walker => {
        const d = drv!, m = inp.current, j = joyRef.current
        d.c = stepWheeled(d.c, { gas: m.gas || j.y > 0.3, brake: m.brake || m.jump || j.y < -0.3, turn: Math.max(-1, Math.min(1, (m.left ? 1 : 0) - (m.right ? 1 : 0) - joyTurnCurve(j.x))) }, d.kind === 'rover' ? ROVER_SPEC : TRACTOR_SPEC, dt, { ground: (x, z, y) => groundAt(x, z, y, 0), push: (x, z, px, pz, y) => pushAt(x, z, px, pz, y), g: w.y > SPACE_Y ? gravityAt(w.x, w.y, w.z).g : 24 })
        const c = d.c, wr = d.kind === 'rover' ? 0.62 : 0.8
        d.m.position.set(c.x, c.y, c.z); d.m.rotation.set(c.pitch, c.h, c.roll)
        for (const wh of (d.m.userData.wheels ?? []) as import('three').Object3D[]) { wh.rotation.order = 'YXZ'; wh.rotation.x += c.v * dt / ((wh.userData.r as number | undefined) ?? wr); wh.rotation.y = wh.position.z > 0.8 ? c.steer * 0.45 : wh.position.z < -0.8 && d.kind === 'rover' ? -c.steer * 0.3 : 0 }
        if (Math.abs(c.v) > 6 && Math.random() < 0.5) fx.emit('smoke', c.x - Math.sin(c.h) * 2, c.y + 0.2, c.z - Math.cos(c.h) * 2, 0, 0.8, 0, 0.5)
        return { ...w, x: c.x, y: c.y, z: c.z, h: c.h, sp: Math.abs(c.v), vx: 0, vy: 0, vz: 0, stun: Math.max(0, w.stun - dt), inv: Math.max(0, w.inv - dt) }
      }
      const mountStart = (kind: 'horse' | 'tractor') => {
        if (!rs.farm || !foot) return
        mount = { kind, prev: { walk: footConfig.walk, run: footConfig.run }, plowed: 0 }
        if (kind === 'horse') { mount.horse = rs.farm.makeHorse(); scene.add(mount.horse); footConfig.walk = 9; footConfig.run = 15 }
        else driveStart('tractor', rs.farm.tractor)
      }
      const mountTick = () => {
        if (!mount) return
        if (!foot || footKo > 0) { mountStop(); return }
        if (mount.kind === 'tractor' && foot.sp > 1 && rs.farm) {
          const p = rs.farm.feld(foot.x, foot.z)
          if (p) {
            hof?.ernte(p.phase === 'reif' ? p.p : 0)
            if (p.phase !== 'saat' && p.neu && Math.random() < 0.6) fx.emit('smoke', foot.x - Math.sin(foot.h) * 2.4, 0.6, foot.z - Math.cos(foot.h) * 2.4, 0, 1.2, 0, 0.8)
            const q = Math.floor(p.p * 4)
            if (p.neu && p.p >= 1) { mount.plowed = 0; hof?.geerntet(p.phase) }
            else if (q !== mount.plowed && p.phase !== 'saat') { if (q > mount.plowed) say(`${p.phase === 'reif' ? 'Geerntet' : 'Gepflügt'}: ${q * 25} %`); mount.plowed = q }
          }
        }
      }
      /** Verfolgerkamera beim Kunstflug: fliegt im Looping mit über Kopf, bleibt bei Schrauben aber gerade, damit man das Drehen sieht */
      const kunstCam = (dt: number, back: number, up: number) => {
        if (!air || !foot) return
        const { f, u } = achsen(air); if (!camB || air.ground) camB = { f, u: air.ground ? [0, 1, 0] : u }
        const k = Math.min(1, dt * 5), nrm = (v: number[]): [number, number, number] => { const n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n] }
        const cf = nrm(camB.f.map((q, i) => q + (f[i] - q) * k)), d = camB.u[0] * cf[0] + camB.u[1] * cf[1] + camB.u[2] * cf[2]; let cu = nrm(camB.u.map((q, i) => q - cf[i] * d))
        // wieder zum Himmel ausrichten, solange nicht gezogen wird
        const cl = [cu[1] * cf[2] - cu[2] * cf[1], cu[2] * cf[0] - cu[0] * cf[2], cu[0] * cf[1] - cu[1] * cf[0]], fehl = Math.atan2(cl[1], cu[1]) * (1 - Math.min(1, Math.abs(cf[1]) * 1.05)) * (Math.abs(air.wq ?? 0) > 0.45 ? 0 : 1), a = Math.max(-2.4 * dt, Math.min(2.4 * dt, fehl * dt * 3))
        cu = nrm(cu.map((q, i) => q * Math.cos(a) + cl[i] * Math.sin(a))); camB = { f: cf, u: cu }
        const c = Math.cos(footOrbit), s = Math.sin(footOrbit), cp = Math.cos(lookPitch), sp = Math.sin(lookPitch), b = [0, 1, 2].map((i) => (cf[i] * c + cl[i] * s) * cp + cu[i] * sp), y = foot.y + PLANE_LEG[planeKind()!]
        const x = foot.x - b[0] * back + cu[0] * up, z = foot.z - b[2] * back + cu[2] * up; camera.position.set(x, Math.max(y - b[1] * back + cu[1] * up, flugGrund(x, z) + 1.5), z)
      }
      const hoverOn = () => !!foot && foot.y > groundAt(foot.x, foot.z, foot.y, foot.lvl === -4 ? -4 : 0) + 0.3
      /** Fluglage zeigen: Flugzeug nickt und legt sich in die Kurve; im Anzug liegt der Körper bei Tempo waagerecht in der Luft */
      const flyPose = (dt: number, now: number) => {
        if (!foot || !footMesh) return
        const pg = footMesh.userData.planeG as import('three').Object3D | undefined
        if (pg && planeOn) { const a = air ?? hover; pg.rotation.set(-a.pitch, 0, -a.roll); const hz = horRef.current?.firstElementChild as HTMLElement | null | undefined; if (hz) hz.style.transform = `rotate(${(a.roll * 57.3).toFixed(1)}deg) translateY(${(a.pitch * 57.3 * 0.62).toFixed(1)}px)`; animatePlane(pg, air ? air.gear : 1, air ? air.thr : Math.min(1, foot.sp / 120), now / 1000); footMesh.rotation.x = 0; footMesh.rotation.z = 0; return }
        const f = ironOn && hoverOn(), k = f ? Math.min(1, (foot.sp * Math.sign(hover.vx * Math.sin(foot.h) + hover.vz * Math.cos(foot.h) || 1)) / 55) : 0
        footMesh.rotation.order = 'YXZ'; footMesh.userData.falconFly = f
        const ez = Math.min(1, dt * 5); footMesh.rotation.x += (Math.max(-0.25, k) * 1.25 - footMesh.rotation.x) * ez; footMesh.rotation.z += ((f ? -hover.roll * 1.3 : 0) - footMesh.rotation.z) * ez
        if (!f) return
        const u = footMesh.userData as Record<string, import('three').Group | undefined>, wob = Math.sin(now / 260) * 0.05
        for (const [n, sd] of [['L', 1], ['R', -1]] as const) { const arm = u[`arm${n}`], leg = u[`leg${n}`], kn = u[`knee${n}`], el = u[`elbow${n}`]; if (arm) { arm.rotation.x = 0.35 + wob; arm.rotation.z = sd * 0.28 } if (leg) leg.rotation.x = 0.06 * sd + wob; if (kn) kn.rotation.x = 0.12; if (el) el.rotation.x = -0.12 }
      }
      let horseT = 0, horseAir = 0
      const mountPose = () => {
        if (!mount || !foot || !footMesh) return
        if (mount.kind === 'horse' && mount.horse) { mount.horse.position.set(foot.x, foot.y, foot.z); mount.horse.rotation.y = foot.h; { const dtH = Math.min(0.05, Math.max(0, (performance.now() - horseT) / 1000)); horseT = performance.now(); horseAir += ((foot.y > hillH(foot.x, foot.z) + 0.25 ? 1 : 0) - horseAir) * Math.min(1, dtH * 10); rs.farm?.reitet(mount.horse, foot.sp, dtH, Date.now() / 1000, horseAir) } footMesh.position.y = foot.y + 0.98 }
        else footMesh.visible = false
      }
      let footKo = 0
      /** Geduckt? Dann schützt auch eine niedrige Mauer: Wer auf mich zielt, trifft nur, was tiefer frei liegt */
      let duckt = false
      function shotBlocked(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean { return schussFrei0(ax, ay, az, bx, foot?.du && Math.abs(bx - foot.x) < 0.01 && Math.abs(bz - foot.z) < 0.01 ? Math.min(by, foot.y + 0.65) : by, bz) }
      const setzDuck = (an: boolean) => { if (duckt === an) return; duckt = an; setDuckUi(an) }
      duckRef.current = () => { if (foot) setzDuck(!duckt) }
      /** Ein Treffer lässt kurz stocken – aber höchstens alle 1,6 s, damit viele Schützen einen nicht dauerhaft lähmen */
      let ruckT = -1e9
      function ruck(alt: number, s: number): number { const t = performance.now(); if (alt > 0.6 || t - ruckT < 1600) return alt; ruckT = t; return Math.max(alt, s) }
      let lastPunch = -1e9, combo = 0, shootWas = false, aimT = -1e9, aimH = 0, aimUp = 0, camKick = 0
      let punchN = 0
      let lastBankPoll = 0
      /** Leben der Figur (auch im Auto: Schäden am Auto und Feuer kosten Leben, es gibt dort keine Erholung) */
      let myHp = hpCfg.max
      let prevV = 0, prevDmg = 0, burnT = 0, wreck = 0, swatHurt = 0
      let footMsg = '', footMsgT = 0
      let lastRegenHit = 0, lastPark = 0, lastMen = 0
      const say = (m: string) => { schreiberRef.current?.merke(`„${m}“`); footMsg = m; footMsgT = performance.now() + 3500 }
      const explode = (why: string) => {
        wreck = 3.6; myHp = 0; car = { ...car, v: 0 }
        const y0 = (car.y ?? 0) + 0.8
        autoKnall(car.x, y0, car.z, hasFeel(eff.kind) ? 1.3 : 1.7, false, true); exN++
        if (hasFeel(eff.kind)) { const m = rs.makeCar(eff.kind, eff.color, '', false); copyDents(THREE, myMesh, m); kopierLoecher(THREE, myMesh, m); mkHusk(m, { ...car }, eff.kind) }
        myMesh.visible = false
        say(why)
      }
      const idleIn = { gas: false, brake: false, left: false, right: false }
      const setVehicle = (kind: string, color: string, top: number | null | undefined, up: typeof me.up, siren: boolean) => {
        dropPlane(); mountStop(); driveStop()
        eff.kind = kind; eff.color = color; eff.up = up; topNow = top; eff.id = ''; eff.ug = ''
        setHeliUi(kind === 'heli')
        myStats = mkStats()
        scene.remove(myMesh)
        myMesh = rs.makeCar(kind, color, me.name, true)
        if (siren) rs.addSiren(myMesh)
        if (kind === 'quad') {
          // der Fahrer sitzt mit seinem eigenen Skin und der KSK-Ausrüstung auf dem Quad
          const pr = myMesh.userData.rider as import('three').Group | undefined; if (pr) pr.visible = false
          const w = rs.makeWalker('#1c231a', '#111827', undefined, skinNow() || undefined)
          addGear(THREE, w, 256 | 1 | 2); seatWalker(w, -0.3, 0.36); myMesh.add(w)
          setQuadWeapon(myMesh, loadoutRef.current.weapon)
        }
        // auf den Ski steht die eigene Figur mit dem eigenen Skin
        if (kind === 'ski') putOnSkis(THREE, myMesh, dressMe(rs.makeWalker(wcRef.current || '#c2352b', '#1f2937', undefined, skinNow() || undefined)))
        scene.add(myMesh)
        bike = isBike(kind)
        car = { ...car, fly: 0, cool: 0 }
        setChaseKind(myRole || kind !== me.kind ? kind : null)
      }
      const mkParked = (c: Car, kind: string, color: string, st: CarStats, top: number | null | undefined, up: typeof me.up, siren: boolean, fest?: number): Parked => {
        const mesh = rs.makeCar(kind, color, '', false)
        { const rd = mesh.userData.rider as import('three').Group | undefined; if (rd) rd.visible = false }
        // Ski stecken ohne Fahrer schräg im Schnee (Skier werden angezogen, nicht gefahren)
        if (kind === 'ski') { const ln = mesh.userData.lean as import('three').Group | undefined; if (ln) { ln.rotation.x = -0.95; ln.position.y = 0.72 } }
        if (siren) rs.addSiren(mesh)
        scene.add(mesh)
        const p: Parked = { id: `pk${++parkN}`, car: c, kind, color, st, top, up, siren, mesh, fest }
        parked.push(p)
        const zaehlt = (q: Parked) => !isBoat(q.kind) && q.fest === undefined
        if (parked.filter(zaehlt).length > 8) { const i = parked.findIndex(zaehlt); const o = parked.splice(i, 1)[0]; scene.remove(o.mesh) }
        return p
      }
      /** Auto ohne Fahrer sprengen (mehrere Schüsse): Feuerball, Druckwelle, weg */
      const blowParked = (pk: Parked) => {
        if (!parked.includes(pk)) return
        const y0 = (pk.car.y ?? 0) + 0.8
        parked = parked.filter((q) => q !== pk); if (pk.fest !== undefined) sendCl(pkId(pk)); autoKnall(pk.car.x, y0, pk.car.z, 1.2, true)
        if (hasFeel(pk.kind)) mkHusk(pk.mesh, pk.car, pk.kind); else scene.remove(pk.mesh)
        say('Das Auto ist explodiert!')
      }
      // ---- See: Boote, Schwimmen, Ertrinken und die Seewache ----
      const iceSt = { vx: 0, vz: 0 }
      let swimT = 0, swimWarn = 0, sinkT = 0, lastBoatCheck = 0, lastEject = 0
      let boatPrev = { x: 0, z: 0 }
      interface Drown { t0: number; phase: 'wait' | 'come' | 'lift' | 'back'; boat: import('three').Group | null; x: number; z: number; h: number; v: number; tl: number }
      let drown: Drown | null = null
      /** Die Boote liegen an den Stegen und kommen nach einer Weile wieder, wenn sie fehlen */
      const keepBoats = (nowT: number) => {
        if (!isCity || nowT - lastBoatCheck < 3000) return
        lastBoatCheck = nowT
        const slots: Array<{ kind: string; x: number; z: number; h: number; color: string }> = [...boatSlots(), ...SEA_BOATS]
        for (const sl of slots) {
          if (parked.filter((q) => q.kind === sl.kind).length >= slots.filter((x) => x.kind === sl.kind).length) continue
          if (parked.some((q) => q.kind === sl.kind && Math.hypot(q.car.x - sl.x, q.car.z - sl.z) < 5)) continue
          if (eff.kind === sl.kind && !foot && Math.hypot(car.x - sl.x, car.z - sl.z) < 8) continue
          if (Math.hypot((foot ?? car).x - sl.x, (foot ?? car).z - sl.z) < 12) continue
          mkParked({ ...startCar(track, 0), x: sl.x, z: sl.z, h: sl.h, v: 0, y: 0 }, sl.kind, sl.color, statsFor(sl.kind), undefined, undefined, false)
        }
      }
      /** Wer nicht schwimmen kann (Autos, Bots) wird, falls er im See landet, ans Ufer gesetzt */
      const lakeEjectAll = (nowT: number) => {
        if (!isCity || nowT - lastEject < 600) return
        lastEject = nowT
        for (const pb of pbots) { if (pb.carGone || isBoat(pb.kind)) continue; const e = lakeEject(pb.car.x, pb.car.z); if (e) pb.car = { ...pb.car, x: e.x, z: e.z, v: 0 } }
        for (const pt of patrols) { const e = lakeEject(pt.car.x, pt.car.z); if (e) pt.car = { ...pt.car, x: e.x, z: e.z, v: 0 } }
        for (const p of parked) { if (isBoat(p.kind) || (p.car.y ?? 0) > 2) continue; const e = lakeEject(p.car.x, p.car.z), nt = p.mesh.userData.nassT as number | undefined; if (e && nt && nt < SCHWIMM_ZEIT + 5) continue; if (e) p.car = { ...p.car, x: e.x, z: e.z, v: 0 } }
      }
      const sinkVehicle = () => {
        sinkT = 0
        foot = exitFromCar({ ...car, v: 0, wid: myStats.wid }, 1, myHp)
        if (footMesh) scene.remove(footMesh)
        makeFootMesh(); myMesh.visible = false; footKo = 0
        say('Das Fahrzeug ist versunken – schwimm ans Ufer!')
      }
      /** Fahren im Wasser: Boote bleiben im See (Ufer und Stege sind fest), alles andere sinkt nach ein paar Sekunden */
      const lakeCarTick = (dt: number) => {
        if (!isCity || foot || ride) return
        if (isBoat(eff.kind)) {
          sinkT = 0
          const ka = kanalBoot(car.x, car.z, boatPrev), c = ka ? (ka.hit ? ka : null) : car.x > PORT.x0 ? seaClamp(car.x, car.z) : inLakeArea(car.x, car.z, -14) ? lakeClamp(car.x, car.z, 3) : null
          const hp = car.x > PORT.x0 && !ka ? hullPush(car.x, car.z) ?? bootStoss(car.x, car.z) : null
          if (hp) car = { ...car, x: car.x + hp.nx * hp.depth, z: car.z + hp.nz * hp.depth, v: car.v * 0.4 }
          if (wjagd && car.x > PORT.x0) for (const b of wjagd.liste()) { const ax = car.x - b.x, az = car.z - b.z, e = Math.hypot(ax, az); if (e < 3.4 && e > 0.01) car = { ...car, x: car.x + (ax / e) * (3.4 - e), z: car.z + (az / e) * (3.4 - e) } }
          if (c) car = { ...car, x: c.x, z: c.z, v: car.v * 0.5 }
          if (onPier(car.x, car.z)) car = { ...car, x: boatPrev.x, z: boatPrev.z, v: car.v * -0.3 }
          boatPrev = { x: car.x, z: car.z }
          // Bugwelle und Heckstrahl
          if (Math.abs(car.v) > 7 && Math.random() < dt * Math.abs(car.v) * 1.3) { const L = myStats.len / 2, sh = Math.sin(car.h), ch = Math.cos(car.h), y = waterLevel(car.x, car.z) + 0.15, w = myStats.wid / 2; for (const s of [-1, 1]) wsp.spray(car.x + sh * L * 0.2 + ch * s * w, y, car.z + ch * L * 0.2 - sh * s * w, ch * s * 3.4 + sh * car.v * 0.35, 1.6 + Math.abs(car.v) * 0.03, -sh * s * 3.4 + ch * car.v * 0.35, 3); wsp.spray(car.x - sh * L, y, car.z - ch * L, sh * car.v * 0.25, eff.kind === 'jetski' ? 4.5 : 2.4, ch * car.v * 0.25, 3) }
          return
        }
        if (eff.kind === 'heli' || car.fly > 0 || (car.y ?? 0) > 1.5 || (car.lvl ?? 0) !== 0 || !inWater(car.x, car.z)) { if (sinkT > 0) { sinkT = 0 } return }
        const lv0 = waterLevel(car.x, car.z), sh0 = Math.sin(car.h), ch0 = Math.cos(car.h), L0 = myStats.len / 2
        if (sinkT === 0) { say('Platsch! Dein Auto schwimmt noch kurz. Steig aus (X), bevor es untergeht!'); sfx('splash'); const k = Math.min(2.6, 0.8 + Math.abs(car.v) * 0.06); wsp.hit(car.x + sh0 * L0, lv0, car.z + ch0 * L0, k, sh0 * car.v * 0.3, ch0 * car.v * 0.3); wsp.hit(car.x, lv0, car.z, k * 0.8); camKick = Math.min(1.4, 0.3 + Math.abs(car.v) * 0.03) }
        sinkT += dt
        // Wasser bremst stark (mit dem Quadrat der Geschwindigkeit); der Motor säuft nach einem Moment ab, dann treibt das Auto nur noch
        { const v = car.v, nv = v - Math.sign(v) * Math.min(Math.abs(v), (0.9 * Math.abs(v) + 0.075 * v * v) * dt), gr = sinkT < 1.2 ? 40 : 1.6; car = { ...car, v: Math.max(-1.2, Math.min(gr, nv)), h: car.h + Math.sin(sinkT * 0.9) * 0.05 * dt, x: car.x + Math.sin(sinkT * 0.35) * 0.35 * dt, z: car.z + Math.cos(sinkT * 0.3) * 0.35 * dt, dmg: Math.max(car.dmg, Math.min(35, sinkT * 4)) } }
        if (Math.random() < dt * (3 + sinkT * 2)) wsp.bubbles(car.x + sh0 * L0 * 0.8 + (Math.random() - 0.5), lv0 - 0.5, car.z + ch0 * L0 * 0.8 + (Math.random() - 0.5), 4, lv0)
        if (Math.abs(car.v) > 2 && Math.random() < dt * 30) for (const s of [-1, 1]) wsp.spray(car.x + sh0 * L0 + ch0 * s, lv0 + 0.1, car.z + ch0 * L0 - sh0 * s, ch0 * s * 2 + sh0 * car.v * 0.4, 1.6, -sh0 * s * 2 + ch0 * car.v * 0.4, 3)
        if (sinkT > SCHWIMM_ZEIT + 1.4) sinkVehicle()
      }
      const rescueSlot = () => boatSlots().find((q) => q.dock === 'rescue')!
      const startDrown = (nowT: number) => {
        if (!foot || drown) return
        drown = { t0: nowT, phase: 'wait', boat: null, x: 0, z: 0, h: 0, v: 0, tl: 0 }
        footKo = 1e9
        foot = { ...foot, stun: 99, vx: 0, vz: 0 }
        say('Du gehst unter! Die Seewache ist alarmiert …')
      }
      const endDrown = () => {
        if (drown?.boat) scene.remove(drown.boat)
        drown = null; footKo = 0; swimT = 0; swimWarn = 0
      }
      const tickDrown = (dt: number, nowT: number) => {
        const d = drown
        if (!d || !foot) return
        let f = foot
        const t = (nowT - d.t0) / 1000
        const slot = rescueSlot()
        if (d.phase === 'wait' || d.phase === 'come') {
          if (!inWater(f.x, f.z)) { endDrown(); return }
          f = stepWalker({ ...f, stun: 99 }, { fwd: false, back: false, left: false, right: false }, dt)
          foot = f
          if (d.phase === 'wait' && t > 7) {
            d.phase = 'come'
            const mesh = rs.makeCar('rescueboat', '#dc2626', 'Seewache', false); rs.addSiren(mesh); scene.add(mesh)
            d.boat = mesh; d.x = slot.x; d.z = slot.z; d.h = slot.h; d.v = 0
            { const far = Math.hypot(f.x - slot.x, f.z - slot.z); if (far > 140 && inSea(f.x, f.z)) { d.x = f.x + 85; d.z = f.z; d.h = -Math.PI / 2 } }
            say('Die Seewache ist unterwegs zu dir!')
          }
          if (d.phase === 'come') {
            const dx = f.x - d.x, dz = f.z - d.z, dist = Math.hypot(dx, dz)
            let dh = Math.atan2(dx, dz) - d.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2
            d.h += Math.max(-2 * dt, Math.min(2 * dt, dh))
            d.v = Math.min(dist < 14 ? 5 : 20, d.v + 12 * dt)
            d.x += Math.sin(d.h) * d.v * dt; d.z += Math.cos(d.h) * d.v * dt
            const c = inSea(f.x, f.z) ? null : lakeClamp(d.x, d.z, 3); if (c) { d.x = c.x; d.z = c.z }
            if (dist < 4.5) { d.phase = 'lift'; d.tl = nowT; d.v = 0; say('Die Seewache zieht dich aus dem Wasser.') }
          }
          return
        }
        if (d.phase === 'lift') {
          const k = Math.min(1, (nowT - d.tl) / 2000)
          foot = { ...f, x: f.x + (d.x + Math.sin(d.h) * 1.2 - f.x) * Math.min(1, dt * 4), z: f.z + (d.z + Math.cos(d.h) * 1.2 - f.z) * Math.min(1, dt * 4), y: -0.3 + k * 1.2, stun: 99 }
          if (k >= 1) { d.phase = 'back'; d.tl = nowT }
          return
        }
        // zurück zum Steg der Seewache, der Gerettete liegt an Bord
        const dx = slot.x - d.x, dz = slot.z - d.z, dist = Math.hypot(dx, dz)
        let dh = Math.atan2(dx, dz) - d.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2
        d.h += Math.max(-2 * dt, Math.min(2 * dt, dh))
        d.v = Math.min(dist < 14 ? 5 : 18, d.v + 12 * dt)
        d.x += Math.sin(d.h) * d.v * dt; d.z += Math.cos(d.h) * d.v * dt
        foot = { ...f, x: d.x + Math.sin(d.h) * 0.2, z: d.z + Math.cos(d.h) * 0.2, y: 0.9, stun: 99 }
        if (dist < 4 || t > 90) {
          const land = rescueLanding(), r = dockRoot(DOCKS.find((q) => q.id === 'rescue')!)
          endDrown()
          myHp = Math.max(myHp, Math.round(hpCfg.max * 0.5))
          foot = { ...newWalker(land.x, land.z, Math.atan2(-r.dx, -r.dz), 0), hp: myHp, inv: 2 }
          makeFootMesh(); myMesh.visible = false
          say('Die Seewache hat dich gerettet. Bleib lieber am Ufer!')
        }
      }
      /** Schwimmen kostet Kraft: nach SWIM_SECONDS geht man unter */
      /** Taucherausrüstung an der Figur: Flasche, Maske, Schlauch, Flossen */
      const tickTauch = () => {
        const an = !!meer?.tauchzeug(); if (an !== AIR_S > 40) { AIR_S = an ? 165 : 32; airS = AIR_S }
        const u = footMesh?.userData as Record<string, import('three').Group | undefined> | undefined; if (!footMesh || !u) return; const da = u.tauch as import('three').Group | undefined; if (da) da.visible = an; for (const s of ['L', 'R']) { const f = u[`flosse${s}`]; if (f) f.visible = an } if (!an || da) return
        const M = (c: number, r = 0.5, m = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), gelb = M(0xf2c21a, 0.35), sw = M(0x14171a, 0.7), g = new THREE.Group(), ad = (geo: import('three').BufferGeometry, m: import('three').Material, x: number, y: number, z: number, p: import('three').Object3D = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o }
        for (const s of [-0.1, 0.1]) { ad(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 16), gelb, s, 1.2, -0.26); ad(new THREE.SphereGeometry(0.09, 14, 8), gelb, s, 1.45, -0.26); ad(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 8), M(0xb8c0c6, 0.3, 0.8), s, 1.55, -0.26) } ad(new THREE.BoxGeometry(0.34, 0.42, 0.06), sw, 0, 1.2, -0.17); for (const s of [-0.13, 0.13]) ad(new THREE.BoxGeometry(0.05, 0.44, 0.31), sw, s, 1.24, 0)
        ad(new THREE.BoxGeometry(0.21, 0.11, 0.07), sw, 0, 1.68, 0.13); ad(new THREE.BoxGeometry(0.17, 0.08, 0.02), M(0x7fd3e8, 0.05, 0.3), 0, 1.68, 0.172); ad(new THREE.TorusGeometry(0.17, 0.016, 6, 16, Math.PI), sw, 0.02, 1.52, -0.02).rotation.set(0.2, 1.4, 0)
        footMesh.add(g); u.tauch = g; for (const s of ['L', 'R']) { const k = u[`knee${s}`] ?? u[`leg${s}`]; if (!k) continue; const f = new THREE.Group(); ad(new THREE.BoxGeometry(0.15, 0.03, 0.5), gelb, 0, -0.43, 0.24, f); ad(new THREE.BoxGeometry(0.11, 0.07, 0.2), sw, 0, -0.41, 0.03, f); k.add(f); u[`flosse${s}`] = f }
      }
      const swimTick = (dt: number, nowT: number) => {
        const w = foot
        if (!w) return
        if (isCity && w.sw && !ironOn && (inLake(w.x, w.z) && !isLakeFrozen() || inSea(w.x, w.z))) {
          if (meer?.tauchzeug()) { swimT = 0; return }
          swimT += dt
          const left = SWIM_SECONDS - swimT
          if (left < 12 && swimWarn < 1) { swimWarn = 1; say('Du wirst müde – schwimm zum Ufer oder zu einem Steg!') }
          if (left < 5 && swimWarn < 2) { swimWarn = 2; say('Du gehst gleich unter!') }
          if (left <= 0) startDrown(nowT)
        } else { swimT = Math.max(0, swimT - dt * 3); if (swimT < 8) swimWarn = 0 }
      }
      // ── Weltall: Rakete mit Gitterturm, Mehrspieler-Sitze, Flug zu Stationen; Atmosphäre verglüht Flugzeuge ──
      const worldBefore = new Set<unknown>(scene.children)
      const spaceFx = isCity ? buildSpace(THREE, scene, () => rs.sky) : null
      if (spaceFx) cleanups.push(spaceFx.dispose)
      // Im All (Raumschiff hoch oben) wird die Stadt-Karte ausgeblendet: viel mehr FPS, Sicht unendlich
      const spaceKeep = new Set<unknown>(scene.children.filter((c) => !worldBefore.has(c)))
      const voidHidden: { visible: boolean }[] = []
      let spaceVoid = false
      const setVoid = (on: boolean) => {
        if (on === spaceVoid) return
        spaceVoid = on
        if (on) { for (const c of scene.children) if (c.visible && !spaceKeep.has(c) && c !== rs.follow && !(c as { isLight?: boolean }).isLight) { c.visible = false; voidHidden.push(c) } }
        else { for (const c of voidHidden) c.visible = true; voidHidden.length = 0 }
      }
      cleanups.push(() => setVoid(false))
      let rkLoc = 'erde'
      let rkFly: { t: number; tg: Target; from: { x: number; y: number; z: number }; said: number } | null = null
      let rkSeat = -1
      const rkOthers = new Map<string, { seat: number; loc: string; t: number }>()
      let suitOn = false, suitBurnT = 0
      let rkSend = 0, rkUi = '', rkMini = false, spaceDark = false
      const rkBase = (loc: string) => { const t = targetById(loc); return t && loc !== 'erde' ? { x: t.x, y: t.y + 0.6, z: t.z } : { x: ROCKET.x, y: 0.6, z: ROCKET.z } }
      const rkTaken = (nowT: number) => { const o = new Set<number>(); for (const v of rkOthers.values()) if (nowT - v.t < 4000 && v.loc === rkLoc) o.add(v.seat); return o }
      const rkNear = (f: { x: number; y: number; z: number }) => {
        if (rkFly || rkSeat >= 0) return false
        if (rkLoc === 'erde') return nearCabin(f.x, f.y, f.z)
        const b = rkBase(rkLoc); return Math.hypot(f.x - b.x, f.z - b.z) < 9 && Math.abs(f.y - b.y) < 4
      }
      /** Planetenplatte (Mond, Mars, Venus, Jupiter), auf der die Figur steht – egal ob sie mit Rakete, Raumschiff oder Anzug kam */
      const onPlanet = (f: { x: number; y: number; z: number }) => { const t = planetAt(f.x, f.y, f.z); return t }
      const planetId = (f: { x: number; y: number; z: number }) => planetAt(f.x, f.y, f.z)?.id ?? ''
      const rkFound = new Set<string>()
      let rkTask: { tid: string; i: number; task: ResearchTask } | null = null
      resAnswerRef.current = (v) => {
        const t = rkTask; if (!t) return
        if (v === null) { rkTask = null; setResTask(null); return }
        if (v !== t.task.answer) { setResTask((c) => c && { ...c, wrong: true }); return }
        rkTask = null; setResTask(null)
        const key = `${t.tid}:${t.i}`, inf = researchInfo(t.tid, t.i)
        rkFound.add(key); spaceFx?.setFound(t.tid, t.i, true)
        const n = rkCount(t.tid)
        say(`🔬 ${inf.name} erforscht (${n}/${RESEARCH.length}): ${inf.fact}${n === RESEARCH.length ? ' – Alle Proben gesammelt, Forschung abgeschlossen! 🎉' : ''}`)
      }
      const rkCount = (tid: string) => { let n = 0; for (let i = 0; i < RESEARCH.length; i++) if (rkFound.has(`${tid}:${i}`)) n++; return n }
      const rvNear = (f: { x: number; y: number; z: number }) => { const t = onPlanet(f); const p = t && spaceFx!.rovers[t.id]?.position; return !!p && Math.hypot(f.x - p.x, f.z - p.z) < 5 && Math.abs(f.y - p.y) < 4 }
      spaceHintRef.current = (f) => {
        if (rkSeat >= 0) return null
        const pt = !rkFly ? onPlanet(f) : undefined
        const ri = pt ? researchNear(f.x, f.y, f.z, pt.id) : -1
        if (pt && ri >= 0) return { label: rkFound.has(`${pt.id}:${ri}`) ? `${researchInfo(pt.id, ri).name}: schon erforscht` : `${researchInfo(pt.id, ri).name} erforschen (G)` }
        if (pt && spaceFx && !rkNear(f) && rvNear(f)) return { label: 'ROVER FAHREN (G)' }
        if (rkNear(f)) return { label: 'IN DIE RAKETE EINSTEIGEN (G)' }
        if (!rkFly && nearSuitLocker(f.x, f.y, f.z)) return { label: suitOn ? 'RAUMANZUG AUSZIEHEN (G)' : 'RAUMANZUG ANZIEHEN (G)' }
        if (rkLoc === 'erde' && !rkFly && nearPad(f.x, f.z) && f.y < 3) return { label: 'Raketenrampe: Treppe hoch zur Kabine' }
        return null
      }
      const rkStart = (tg: Target, from: { x: number; y: number; z: number }) => {
        if (rkFly || !spaceFx) return
        rkFly = { t: 0, tg, from, said: 99 }
        rkOthers.forEach((v) => { v.t = 0 })
      }
      /** Raumanzug an- oder ausziehen: die Teile legen sich der Reihe nach an, danach schließt das Visier */
      const wearSuit = (on: boolean) => {
        if (suitOn === on) return
        suitOn = on; setSuitUi(on)
        if (on) { if (ironOn) toggleIron(); if (kskOn) { kskOn = false; setKskUi(false) } if (gunNow()) pickWeapon('fist') }
        if (foot && !planeOn) makeFootMesh()
      }
      suitRef.current = () => {
        if (!isCity) return
        if (!foot || planeOn || rkSeat >= 0) { say('Den Raumanzug ziehst du zu Fuß an. Aus Rakete und Raumschiff steigst du automatisch damit aus.'); return }
        if (suitOn && spaceSuitProgress(footMesh) < 1) return
        if (suitOn && foot.y > SPACE_Y - 100) { say('Hier im Weltall bleibt der Raumanzug an!'); return }
        wearSuit(!suitOn); say(suitOn ? '🧑‍🚀 Raumanzug wird angelegt: Stiefel, Rumpf, Arme, Helm, Visier.' : 'Raumanzug ausgezogen.')
      }
      const rkBoard = () => {
        if (!foot || !isCity) return false
        const pl = !rkNear(foot) && !rkFly && spaceFx ? onPlanet(foot) : undefined
        if (pl && spaceFx) {
          const ri = researchNear(foot.x, foot.y, foot.z, pl.id)
          if (ri >= 0) {
            const inf = researchInfo(pl.id, ri), key = `${pl.id}:${ri}`
            if (rkFound.has(key)) { say(`${inf.name}: schon erforscht.`); return true }
            rkTask = { tid: pl.id, i: ri, task: researchTask(ri * 977 + rkFound.size * 131 + Math.floor(performance.now() / 1000)) }
            setResTask({ name: inf.name, task: rkTask.task, wrong: false })
            say(`🔬 ${inf.name}: Rechne den Messwert aus, um die Probe zu erforschen.`)
            return true
          }
          if (rvNear(foot)) {
            driveStart('rover', spaceFx.rovers[pl.id])
            say('Du sitzt im Rover: Gas, Bremse und Lenken wie im Auto. Aussteigen mit X. Fahre zu den leuchtenden Proben.')
            return true
          }
        }
        if (!rkNear(foot) && !rkFly && nearSuitLocker(foot.x, foot.y, foot.z)) {
          suitRef.current()
          return true
        }
        if (!rkNear(foot)) return false
        const taken = rkTaken(performance.now())
        let i = 0; while (i < SEATS.length && taken.has(i)) i++
        if (i >= SEATS.length) { say('Die Rakete ist voll (4 Sitze).'); return true }
        shed(); wearSuit(true)
        rkSeat = i; rkSend = 0
        say('Du sitzt in der Rakete! Wähle unten ein Ziel zum Starten – jeder an Bord kann starten. Aussteigen: X.')
        return true
      }
      const rkLeave = () => {
        if (rkSeat < 0 || !foot) return
        if (rkFly) { say('Während des Flugs kannst du nicht aussteigen!'); return }
        const b = rkBase(rkLoc)
        if (rkLoc === 'erde') foot = { ...foot, x: ROCKET.x + 3, z: ROCKET.z, y: BRIDGE.y + 0.2, vx: 0, vy: 0, vz: 0, stun: 0 }
        else foot = { ...foot, x: b.x - 7 - rkSeat * 1.2, z: b.z + 3, y: b.y - 0.6, vx: 0, vy: 0, vz: 0, stun: 0 }
        rkSeat = -1; sendSp({ k: 'seat', u: online?.userId, seat: -1, loc: rkLoc }); setSpaceUi(null); rkUi = ''
        say(rkLoc === 'erde' ? 'Ausgestiegen. Die Treppe führt nach unten.' : 'Ausgestiegen auf der Station – du kannst zurück einsteigen (G).')
      }
      const rkGo = (id: string) => {
        const tg = targetById(id); if (!tg || rkSeat < 0 || rkFly || id === rkLoc) return
        const from = rkBase(rkLoc)
        sendSp({ k: 'go', u: online?.userId, tg: id, from: rkLoc }); rkStart(tg, from)
      }
      rkBoardRef.current = rkBoard
      spaceGoRef.current = rkGo; spaceLeaveRef.current = rkLeave
      spaceNet = (p) => {
        if (p.k === 'seat' && typeof p.u === 'string' && typeof p.loc === 'string') {
          rkOthers.set(p.u, { seat: Number(p.seat), loc: p.loc, t: Number(p.seat) < 0 ? 0 : performance.now() })
          if (!rkFly && p.loc !== rkLoc && rkSeat < 0 && Number(p.seat) >= 0 && targetById(p.loc)) { rkLoc = p.loc; const b = rkBase(rkLoc); spaceFx?.park(b.x, b.y, b.z) }
        } else if (p.k === 'go' && typeof p.tg === 'string' && typeof p.from === 'string') {
          const tg = targetById(p.tg); if (!tg || rkFly) return
          if (p.from !== rkLoc && rkSeat < 0) { rkLoc = p.from }
          if (p.from === rkLoc) rkStart(tg, rkBase(rkLoc))
        }
      }
      let stufen: ReturnType<typeof makeBoosters> | null = null
      const spaceAll = (dt: number, nowT: number) => {
        if (!spaceFx) return
        if (!stufen) { const q = (stufen = makeBoosters(THREE, scene, boom)); cleanups.push(() => q.dispose()) }
        { const nah = Math.hypot((foot ?? car).x - ROCKET.x, (foot ?? car).z - ROCKET.z) < 900, vonErde = !!rkFly && rkFly.from.y < 100; stufen.root.visible = nah || vonErde; if (stufen.root.visible) stufen.tick(vonErde ? rkFly!.t + dt : null, vonErde ? rkFly!.tg : null, dt, rkLoc === 'erde' && !rkFly) }
        setVoid(!!foot && planeOn === SHIP_KIND && shipInVoid(foot.y, spaceVoid))
        if (rkFly) {
          rkFly.t += dt
          const pz = rocketPose(rkFly.t, rkFly.tg, rkFly.from)
          spaceFx.setPose(pz)
          const left = Math.ceil(FLIGHT.countdown - rkFly.t)
          if (pz.phase === 'count' && left !== rkFly.said) { rkFly.said = left; if (left > 0) say(`Start in ${left} …`) }
          if (pz.phase === 'lift' && rkFly.said !== -1) { rkFly.said = -1; sfx('bigboom', 20); say('Zündung! Die Rakete hebt ab!') }
          if (rkFly.from.y < 100 && rkFly.t > FLIGHT.countdown + STUFE.ab[0] - 2 && rkFly.t - dt <= FLIGHT.countdown + STUFE.ab[0] - 2) say('Stufentrennung! Die Antriebsstufen fliegen zurück.')
          if (rkFly.from.y < 100 && rkFly.t > FERTIG && rkFly.t - dt <= FERTIG) say('Alle drei Stufen sind gelandet, die letzte hat der Turm gefangen!')
          if (pz.phase === 'lift' || pz.phase === 'cruise') { const q = spaceFx.rocket.position; if (q.y < 2500) boom.smoke(q.x + (Math.random() - 0.5) * 3, q.y - 9, q.z + (Math.random() - 0.5) * 3, 3, 0.95); boom.burn(q.x, q.y - 4, q.z, 2.2, dt) }
          if (pz.phase === 'done') {
            const g = rkFly.tg; rkFly = null; rkLoc = g.id; const b = rkBase(g.id); spaceFx.park(b.x, b.y, b.z)
            if (rkSeat >= 0) say(`${g.name} erreicht – gelandet! Aussteigen mit X oder weiterfliegen.`)
          }
        }
        if (rkSeat >= 0) {
          if (!foot) { rkSeat = -1; setSpaceUi(null) }
          else {
            const v = spaceFx.seatWorld(rkSeat, new THREE.Vector3())
            foot = { ...foot, x: v.x, y: v.y, z: v.z, h: spaceFx.rocket.rotation.y, vx: 0, vy: 0, vz: 0, stun: 99, sp: 0 }
            if (nowT - rkSend > 1000) { rkSend = nowT; sendSp({ k: 'seat', u: online?.userId, seat: rkSeat, loc: rkLoc }) }
            let n = 1; for (const o of rkOthers.values()) if (nowT - o.t < 4000 && o.loc === rkLoc) n++
            const msg = rkFly ? (rkFly.t < FLIGHT.countdown ? `Start in ${Math.max(1, Math.ceil(FLIGHT.countdown - rkFly.t))} …` : `Flug zu ${rkFly.tg.name} …`) : `Du bist an ${rkLoc === 'erde' ? 'der Startrampe' : targetById(rkLoc)?.name ?? 'der Station'}`
            const key = `${rkSeat}|${msg}|${!!rkFly}|${rkLoc}|${n}`
            if (key !== rkUi) { rkUi = key; setSpaceUi({ seat: rkSeat, msg, busy: !!rkFly, loc: rkLoc, n }) }
          }
        }
        if (rkTask && (!foot || rkFly || researchNear(foot.x, foot.y, foot.z, rkTask.tid) !== rkTask.i)) resAnswerRef.current(null)
        if (drv?.kind === 'rover' && (!foot || rkSeat >= 0 || !onPlanet(foot))) driveStop()
        // Zu Fuß im Weltall: ohne Astronautenanzug oder Iron Man verglüht man (in der Rakete ist man geschützt)
        if (foot && rkSeat < 0 && !rkFly && !planeOn && !drv && burnsOnFoot(foot.y, suitOn, ironOn) && performance.now() - suitBurnT > 3000) {
          suitBurnT = performance.now(); driveStop(); forceKillRef.current('Ohne Raumanzug überlebt man im Weltall nicht! Anziehen mit K.')
        }
        const inSp = camera.position.y > 300 || rkLoc !== 'erde' || !!rkFly
        if (inSp !== rkMini) { rkMini = inSp; setSpaceMini(inSp) }
        // Landeplatte: dort, wo die Rakete steht oder wo ich gerade in der Nähe bin
        const nearT = foot && foot.y > 600 ? ALL_TARGETS.find((t) => t.walkR && Math.hypot(foot!.x - t.x, foot!.y - t.y, foot!.z - t.z) < 1500) : undefined
        spaceFx.showPlate(nearT?.id ?? (rkFly && rkFly.t >= FLIGHT.countdown ? '' : rkLoc))
        spaceFx.tick(camera.position, nowT / 1000)
        const dk = spaceFx.dark()
        if (dk !== spaceDark) { spaceDark = dk; if (!dk && dayN >= 0) rs.setNight(dayN) }
        alienTick(dt)
      }
      // ── Aliens: greifen auf den Planeten an; per UFO besuchen sie zufällig dein Haus und verschwinden wieder ──
      interface AlienE { a: Alien; m: import('three').Group; home: boolean; /** Sekunden seit dem Tod (0 = lebt) */ dead: number }
      const aliens: AlienE[] = []
      let ufo: { m: import('three').Group; x: number; z: number; y: number; t: number } | null = null
      let alienPlanetT = ALIEN.planetEvery, visitT = nextVisit(Math.random()), alienLoc = ''
      const dropAlien = (e: AlienE) => { scene.remove(e.m); const i = aliens.indexOf(e); if (i >= 0) aliens.splice(i, 1) }
      const addAlien = (x: number, y: number, z: number, home: boolean) => {
        const m = makeAlienMesh(THREE); m.position.set(x, y, z); scene.add(m)
        aliens.push({ a: newAlien(x, y, z, home ? ALIEN.visitStay : Infinity), m, home, dead: 0 })
      }
      /** Alien getroffen (Schuss, Schlag, Rakete): taumelt, bei 0 Leben bricht es zusammen */
      const hurtAlien = (e: AlienE, dmg: number, dx: number, dz: number) => {
        if (e.dead > 0) return
        e.a = alienHurt(e.a, dmg, dx, dz); fx.emit('smoke', e.a.x, e.a.y + 1.1, e.a.z, dx * 2, 1, dz * 2, 0.35)
        if (e.a.hp <= 0) { e.dead = 0.001; say('👽 Alien besiegt!') }
      }
      alienPunchRef.current = (x, y, z, h, d) => {
        const e = aliens.find((q) => q.dead <= 0 && alienHitBy(q.a, x, y, z, h))
        if (e) { hurtAlien(e, d, Math.sin(h) * 2, Math.cos(h) * 2); return true }
        return false
      }
      const alienTick = (dt: number) => {
        const f = foot
        const pl = f && rkSeat < 0 && !planeOn ? onPlanet(f) : undefined
        // Ort gewechselt (Planet verlassen, Rakete gestartet): Planeten-Aliens verschwinden
        const loc = pl ? pl.id : ''
        if (loc !== alienLoc) { alienLoc = loc; for (const e of [...aliens]) if (!e.home) dropAlien(e); alienPlanetT = ALIEN.planetEvery }
        if (f && pl) {
          // Planeten: Aliens tauchen am Rand der Platte auf und rennen auf dich zu
          alienPlanetT -= dt
          if (alienPlanetT <= 0) {
            alienPlanetT = ALIEN.planetEvery * (0.7 + Math.random() * 0.6)
            if (aliens.filter((e) => !e.home && e.dead <= 0).length < ALIEN.planetMax) {
              const p = spawnAround(f.x, f.z, Math.random(), ALIEN.spawnMin + Math.random() * (ALIEN.spawnMax - ALIEN.spawnMin))
              if (Math.hypot(p.x - pl.x, p.z - pl.z) < (pl.walkR ?? 17) - 3) { addAlien(p.x, pl.y, p.z, false); say('👽 Ein Alien greift an! Schieß oder schlag zu.') }
            }
          }
        } else if (f && !pl) {
          // Hausbesuch per UFO: nur in der Nähe des eigenen Hauses (nicht im Weltall)
          const own = houses.map((h) => houseById(h.bld)).filter((b): b is NonNullable<typeof b> => !!b).find((b) => nearOwnHouse(f.x, f.z, b))
          if (own && f.y < 300 && !ufo) visitT -= dt
          if (visitT <= 0 && own && !ufo) {
            visitT = nextVisit(Math.random())
            const m = makeUfoMesh(THREE), y = Math.max(own.h, f.y) + 14
            m.position.set(own.x, y + 60, own.z); scene.add(m); ufo = { m, x: own.x, z: own.z, y, t: 0 }
            say('🛸 Ein UFO nähert sich deinem Haus!')
          }
        }
        // UFO: sinkt ab, setzt Aliens ab, wartet, fliegt wieder davon
        if (ufo) {
          const u: NonNullable<typeof ufo> = ufo; u.t += dt
          const arrive = Math.min(1, u.t / 4), leave = Math.max(0, (u.t - ALIEN.visitStay) / 4)
          u.m.position.set(u.x + leave * leave * 200, u.y + (1 - arrive) * 60 + leave * leave * 120, u.z)
          u.m.rotation.y += dt * 1.5
          const beam = u.m.getObjectByName('beam'); if (beam) { const bh = Math.max(1, u.m.position.y - (f ? f.y : 0)); beam.scale.set(1, bh, 1); beam.position.y = -bh / 2 }
          if (u.t >= 4 && u.t - dt < 4 && f) for (let i = 0; i < ALIEN.visitCount; i++) { const p = spawnAround(f.x, f.z, Math.random(), 3.5); addAlien(p.x, f.y, p.z, true) }
          if (u.t >= ALIEN.visitStay + 4) { scene.remove(u.m); ufo = null; for (const e of [...aliens]) if (e.home) dropAlien(e) }
        }
        // Aliens bewegen und zuschlagen; Besucher verschwinden nach der Besuchszeit
        for (const e of [...aliens]) {
          if (!f) { dropAlien(e); continue }
          if (e.dead > 0) { e.dead += dt; poseAlien(e.m, e.a.ph, 0, 0, 0, Math.min(1, e.dead / 0.7)); if (e.dead > 3) dropAlien(e); continue }
          if (e.home && e.a.life <= 0) { fx.emit('smoke', e.a.x, e.a.y + 1, e.a.z, 0, 3, 0, 0.7); dropAlien(e); continue }
          if (footKo > 0 || inBunkerNow() || planeOn) continue
          const r = alienStep(e.a, f.x, f.y, f.z, dt, { others: aliens.filter((q) => q !== e && q.dead <= 0).map((q) => q.a), ground: (x, z, y) => groundAt(x, z, y, 0), push: (x, z, y) => pushAt(x, z, x, z, y) })
          e.a = r.a
          e.m.position.set(e.a.x, e.a.y, e.a.z); e.m.rotation.y = e.a.h
          poseAlien(e.m, e.a.ph, e.a.sp, e.a.atk ?? 0, e.a.stun ?? 0, 0)
          if (r.hit) hurtByShot(r.hit, true)
        }
      }
      spaceAllRef.current = spaceAll
      cleanups.push(() => { for (const e of [...aliens]) dropAlien(e); if (ufo) scene.remove((ufo as { m: import('three').Group }).m) })
      /** Kamera beim Flug: von hinten oben auf die Rakete */
      spaceCamRef.current = () => {
        if (!spaceFx || rkSeat < 0 || !rkFly) return
        const p = spaceFx.rocket.position, h = spaceFx.rocket.rotation.y
        const live = rkFly.from.y < 100 && stufen ? stufen.kamera(rkFly.t, rkFly.tg) : null; if (live) { camera.up.set(0, 1, 0); camera.position.copy(live.pos); camera.lookAt(live.ziel); return }
        // Beim Start steht die Kamera am Boden und schaut der Rakete nach, erst danach fliegt sie mit
        if (rkFly.from.y < 100 && rkFly.t < FLIGHT.countdown + 3.4) { const k = Math.max(0, rkFly.t - FLIGHT.countdown); camera.up.set(0, 1, 0); camera.position.set(ROCKET.x + 8, 5 + k * 3, ROCKET.z + 64); camera.lookAt(p.x, p.y + 26 - k * 2, p.z); const w = Math.min(1, k) * 0.12; camera.rotateZ(Math.sin(performance.now() / 23) * w * 0.05); return }
        camera.position.set(p.x - Math.sin(h) * 48, p.y + 22, p.z - Math.cos(h) * 48); camera.lookAt(p.x, p.y + 14, p.z)
        vCamRef.current(p.x, p.y + 14, p.z, -1e9)
      }
      packUse.current = () => {
        if (!isCity || rescue || wreck > 0) return
        const hp = foot ? foot.hp : myHp
        if (packsRef.current <= 0) { say('Kein Gesundheitspaket dabei. Im Shop an der Theke gibt es welche.'); return }
        if (hp >= hpCfg.max - 0.5) { say('Du hast schon volle Leben.'); return }
        if (foot) { if (foot.hp <= 0) return; foot = { ...foot, hp: hpCfg.max } } else myHp = hpCfg.max
        addPacks(-1); sfx('pick'); say(`Leben aufgefüllt! Noch ${packsRef.current} Gesundheitspaket${packsRef.current === 1 ? '' : 'e'}.`)
      }
      const exitCar = () => {
        if (!isCity || finishedMs !== null) return
        if (rkSeat >= 0) { rkLeave(); return }
        if (ride) { leaveRide(); return }
        if (trn) { trainLeave(); return }
        if (foot) { enterCar(); return }
        if ((Math.abs(car.vy ?? 0) > 1.5 && !(eff.kind === 'heli' && (car.y ?? 0) < flugGrund(car.x, car.z) + 1.9)) || car.fly > 0) { say('In der Luft kannst du nicht aussteigen.'); return }
        const nur = nurSitz(), dp = nur && eff.kind !== 'swat' && hasDoor(myMesh) ? doorOf(myPlace()) : null, hinten = nur && eff.kind === 'swat'; rearOff(); platz = 0
        const pk = mkParked({ ...car }, eff.kind, eff.color, myStats, topNow, eff.up, myRole === 'cop'); copyDents(THREE, myMesh, pk.mesh); kopierLoecher(THREE, myMesh, pk.mesh); pk.cid = eff.id; pk.ug = eff.ug; pk.hot = hotCar
        { const hg = eff.kind === 'heli' ? flugGrund(car.x, car.z) : 0; foot = exitFromCar({ ...car, ...(eff.kind === 'heli' && (car.y ?? 0) - hg < 2.4 ? { y: hg } : {}), wid: myStats.wid }, dp?.side ?? 1, myHp) }
        if (hinten && Math.abs(car.v) < 3 && (car.lvl ?? 0) === 0) { const at = besideCar(car, 0, -4.6); if (!pushAt(at.x, at.z, at.x, at.z, car.y ?? 0)) { foot = { ...foot, x: at.x, z: at.z, h: car.h + Math.PI, vx: 0, vz: 0 }; showRear(pk.mesh, 1.3) } }
        if (footMesh) scene.remove(footMesh)
        makeFootMesh()
        myMesh.visible = false
        footKo = 0
        leaveDoor?.rig.drop(); leaveDoor = null
        if (!hinten && Math.abs(car.v) < 3 && toCar(car, foot.x, foot.z).x * (dp?.side ?? 1) > 0) { const rig = openRig(THREE, pk.mesh, false, dp?.side ?? 1, dp?.second); if (rig) { rig.set(1); leaveDoor = { rig, mesh: pk.mesh, t: 0, side: dp?.side ?? 1 }; sfx('open') } }
      }
      remakeFoot.current = () => { if (footMesh) makeFootMesh() }
      /** Eigene Kleidung anziehen – nicht in Uniform */
      const dressMe = (m: import('three').Group) => { const f = fitRef.current; if (f && myRole !== 'cop' && dutyRef.current !== 'f' && dutyRef.current !== 'm') dressFit(THREE, m, f, (myMask() & (2 | 64 | 128 | 256 | SPACE_BIT | FALCON_BIT)) !== 0); return m }
      let anzugSeit: Uhr = {}
      const makeFootMesh = () => {
        const vorher = footMesh
        if (footMesh) scene.remove(footMesh)
        footMesh = rs.makeWalker(myRole === 'cop' ? '#1d4ed8' : myRole === 'bandit' ? '#111827' : dutyRef.current === 'f' ? '#b91c1c' : (wcRef.current || eff.color), undefined, undefined, dutyRef.current === 'm' || dutyRef.current === 'p' ? undefined : skinNow() || undefined, myRole === 'cop' || dutyRef.current === 'p' ? 'polizei' : dutyRef.current === 'm' ? 'medic' : 'zivil')
        if (haveBaton()) addBaton(THREE, footMesh)
        dressMe(footMesh); addGear(THREE, footMesh, myMask()); anzugSeit = ironOn || suitOn ? anzugUhr({ ...anzugSeit, ...uhrVon(vorher) }, footMesh) : {}
        scene.add(footMesh)
      }
      const leaveRide = (m?: string) => {
        rearOff()
        const r = ride ? remotes.get(ride) : undefined, d = r && r.kind !== 'swat' && r.mesh && hasDoor(r.mesh) ? doorOf(myPlace()) : null
        ride = null; gunSeat = false; platz = 0
        foot = exitFromCar({ x: car.x, z: car.z, h: car.h, v: r?.v ?? 0, wid: r ? kindDims(r.kind).wid : 1.8, y: car.y, lvl: car.lvl }, d?.side ?? 1, myHp)
        leaveDoor?.rig.drop(); leaveDoor = null
        if (d && r?.mesh && Math.abs(r.v) < 3 && toCar(car, foot.x, foot.z).x * d.side > 0) { const rig = openRig(THREE, r.mesh, false, d.side, d.second); if (rig) { rig.set(1); leaveDoor = { rig, mesh: r.mesh, t: 0, side: d.side }; sfx('open') } }
        if (r?.kind === 'swat' && r.mesh && Math.abs(r.v) < 3 && (car.lvl ?? 0) === 0) { const at = besideCar(car, 0, -4.6); if (!pushAt(at.x, at.z, at.x, at.z, car.y ?? 0)) { foot = { ...foot, x: at.x, z: at.z, h: car.h + Math.PI, vx: 0, vz: 0 }; showRear(r.mesh, 1.3) } }
        makeFootMesh(); footKo = 0
        if (m) say(m)
      }
      let rideDmg = 0, rideEx = 0, rideBurn = 0
      const tickRide = (dt: number) => {
        const r = ride ? remotes.get(ride) : undefined
        if (!r || !fresh(r) || r.wk || r.rd) { leaveRide('Der Fahrer ist weg – du steigst aus.'); return }
        { const g = gunnerOf(r.id, online?.userId), was = gunSeat; gunSeat = !!gunKind(r) && (!g || (gunSeat && online!.userId < g.id)); if (gunSeat && !was) say(r.kind === 'tank' ? 'Du bist der Schütze! Schau dich um, der Turm folgt dir. Klick, F oder FEUER schießt.' : 'Du bist der Schütze! Ziel mit dem Fadenkreuz. Klick, F oder FEUER schießt.') }
        // Mitfahrer teilen das Schicksal des Autos: Schaden, Feuer und Explosion treffen auch sie
        const dd = r.dmg - rideDmg
        if (dd > 0) myHp -= dd * 0.9 * hpCfg.armor
        rideDmg = r.dmg
        if (r.dmg / DMG_MAX > 0.85) { rideBurn += dt; myHp -= 3.5 * dt * hpCfg.armor } else rideBurn = 0
        if ((r.ex ?? 0) > rideEx) { hospitalRespawn('Das Auto ist explodiert – du hast es nicht überlebt und wachst im Krankenhaus auf.'); return }
        rideEx = r.ex ?? 0
        if (myHp <= 0) { hospitalRespawn('Du hast die Fahrt nicht überlebt – du wachst im Krankenhaus auf.'); return }
        car = { ...car, x: r.x, z: r.z, h: r.h, v: r.v, steer: 0, slip: 0, y: r.yy ?? 0, vy: 0, fly: r.fl, lvl: r.lv ?? 0, dmg: 0, hit: 0, bump: 0 }
      }
      /** Welche Plätze kann ich an dem Auto vor mir wählen? */
      const plaetzeNah = (f: Walker): { kind: string; w: Wahl } | null => {
        const l: Array<{ x: number; z: number; k: string }> = [...parked.filter(pkNah(f)).map((p) => ({ x: p.car.x, z: p.car.z, k: p.kind })), ...[...remotes.values()].filter((r) => !r.wk && !r.rd && !r.id.startsWith('pb-') && !r.id.startsWith('bot-') && fresh(r) && Math.abs((r.yy ?? 0) - f.y) < 2.5).map((r) => ({ x: r.x, z: r.z, k: r.kind }))], n = nearestCar(f, l, 5.5)
        if (!n || (n.k === 'quad' && !adminRef.current)) return null
        const w = wahlVon(n.k); return w ? { kind: n.k, w } : null
      }
      /** Von einem anderen Sitz ans Steuer rutschen */
      const ansSteuer = () => { if (!nurSitz()) return; rearOff(); platz = 0; vOrbit = 0; vPitch = 0; sfx('swing'); say('Du sitzt jetzt am Steuer.') }
      /** Ein Mitspieler setzt sich ans Steuer meines Autos, in dem ich nur mitsitze */
      onSteuer = (p) => {
        const to = String(p.to ?? ''), by = String(p.by ?? ''), r = remotes.get(by); if (!r || !online || by === online.userId) return
        for (const q of remotes.values()) if (q.rd === to) q.rd = by
        if (to === online.userId ? nurSitz() : ride === to) { ride = by; rideDmg = r.dmg; rideEx = r.ex ?? 0; rideBurn = 0; gunSeat = false; myMesh.visible = false; r.wk = false; r.seen = performance.now(); say(`${r.name} setzt sich ans Steuer.`) }
      }
      const enterCar = () => {
        const f = foot, wahl = wunsch; wunsch = 0
        if (!f || footKo > 0 || rescue) return
        if (planeOn) { planeOffRef.current(); return }
        if (!ride && !seat && planeBoard()) return
        { const tj = tJetNear(f); if (tj) { tJetKlau(tj); return } }
        { const asp = airSpotNear(f.x, f.z, f.y); if (asp && /^(jet|xwing|tie)/.test(asp.id)) { airTheft(asp); return } }
        if (jack || board || rear || jail) return
        const pk0 = parked.filter(pkNah(f)); if (!pk0.length && lkw?.einstieg()) return
        { const ai = armyNear(f); if (ai >= 0) { stealArmy(ARMY.vehicles[ai]); return } const tk = tankNear(f); if (tk) { captureTank(tk); return } }
        { const q = copNear(f); if (q && !pk0.some((p) => Math.hypot(p.car.x - f.x, p.car.z - f.z) < Math.hypot(q.x - f.x, q.z - f.z))) { jackCop(q); return } }
        { const nn = npcNear(f); if (nn && !pk0.some((p) => Math.hypot(p.car.x - f.x, p.car.z - f.z) < Math.hypot(nn.car.x - f.x, nn.car.z - f.z))) { jackNpc(nn); return } }
        const cand: Array<{ x: number; z: number; p?: Parked; pb?: PBot; r?: Remote }> = [...pk0.map((p) => ({ x: p.car.x, z: p.car.z, p })), ...pbots.filter((pb) => pb.w && !pb.carGone).map((pb) => ({ x: pb.car.x, z: pb.car.z, pb })), ...[...remotes.values()].filter((r) => !r.wk && !r.rd && !r.id.startsWith('pb-') && fresh(r) && Math.abs((r.yy ?? 0) - f.y) < 2.5).map((r) => ({ x: r.x, z: r.z, r }))]
        const n = nearestCar(f, cand, 5.5)
        if (!n) { say('Kein Auto in der Nähe zum Einsteigen.'); return }
        if ((n.p?.kind ?? n.pb?.kind ?? n.r?.kind) === 'quad' && !(adminRef.current || kskGrantRef.current)) { say('Das Quad ist nur für die KSK.'); return }
        const nk = n.p?.kind ?? n.r?.kind ?? '', pw = n.pb ? 0 : platzVon(nk, wahl)
        // Mitfahren bei Mitspielern
        if (n.r && !n.r.id.startsWith('pk-')) {
          const r = n.r, occ = occupants(r.id)
          // Der Besitzer sitzt nur mit drin und das Steuer ist frei: hinsetzen und losfahren
          if (r.ps && !pw && r.mesh && online) {
            const m = r.mesh, frei = () => remotes.has(r.id) && fresh(r) && !r.wk && !r.rd && !!r.ps
            const nimm = (): boolean => {
              if (!frei()) return false
              void ch?.send({ type: 'broadcast', event: 'fs', payload: { to: r.id, by: online.userId } }).catch(() => undefined)
              car = { ...startCar(track, 0), x: r.x, z: r.z, h: r.h, v: 0, lvl: r.lv ?? 0, y: r.yy ?? 0, dmg: r.dmg }; setVehicle(r.kind, r.color, null, undefined, false); eff.ug = r.ug ?? ''; hotCar = false; platz = 0
              for (const q of remotes.values()) if (q.rd === r.id) q.rd = online.userId
              r.rd = online.userId; m.visible = false; const bis = performance.now() + 5000, pr = window.setInterval(() => { if (dead || foot || ride || performance.now() > bis) { window.clearInterval(pr); if (!dead && !foot && !ride && fresh(r) && r.rd !== online.userId && !r.wk) { foot = exitFromCar({ ...car, wid: myStats.wid }, 1, myHp); makeFootMesh(); myMesh.visible = false; say(`${r.name} fährt schon selbst.`) } } }, 400)
              say(`Du fährst. ${r.name} sitzt neben dir.`); return true
            }
            if (hasDoor(m) && frei() && (f.lvl ?? 0) === 0 && !inWater(f.x, f.z)) { startJack({ vk: r.kind, mesh: m, car: () => ({ x: r.x, z: r.z, h: r.h, v: r.v }), wid: kindDims(r.kind).wid, color: r.color, calm: true, ok: () => frei() && r.mesh === m, free: () => undefined, take: nimm }); return }
            if (nimm()) { myHp = f.hp; prevV = 0; prevDmg = car.dmg; burnT = 0; foot = null; if (footMesh) { scene.remove(footMesh); footMesh = null } myMesh.visible = true }
            return
          }
          if (occ >= seatsOf(r.kind)) { say(`Das Auto ist voll (${occ}/${seatsOf(r.kind)}).`); return }
          const inside = () => {
            ride = r.id; platz = pw; rideDmg = r.dmg; rideEx = r.ex ?? 0; rideBurn = 0; myHp = f.hp; gunSeat = false
            foot = null
            if (footMesh) { scene.remove(footMesh); footMesh = null }
            myMesh.visible = false
            say(`Du fährst bei ${r.name} mit (${occ + 1}/${seatsOf(r.kind)}). X = aussteigen.`)
          }
          const still = () => remotes.has(r.id) && fresh(r) && !r.wk && !r.rd && Math.abs(r.v) < 4 && (r.yy ?? 0) < camGround(r.x, r.z) + 2.5
          if (r.mesh && isBoardKind(r.kind) && openOf(r.mesh) && still() && !inWater(f.x, f.z)) { const m = r.mesh; startBoard({ kind: r.kind, mesh: m, car: () => ({ x: r.x, z: r.z, h: r.h, y: r.yy ?? 0 }), turY: () => (rigOf(m) ? (m.userData.turret as import('three').Object3D).rotation.y : 0), enemy: false, ok: () => still() && r.mesh === m, take: inside }); return }
          // Autos: Beifahrertür, dahinter die hinteren Türen – Tür auf, hinsetzen, Tür zu
          if (r.mesh && r.kind !== 'swat' && hasDoor(r.mesh) && still() && (f.lvl ?? 0) === 0 && !inWater(f.x, f.z)) {
            const m = r.mesh, L = placesOf(r.kind), me = online!.userId, i = seating(r.id, [me, ...[...remotes.values()].filter((q) => q.rd === r.id && fresh(q)).map((q) => q.id)], new Map([...wuensche(), [me, pw]])).find((q) => q.id === me)?.seat ?? 1, d = doorOf(L[Math.min(i, L.length - 1)])
            startJack({ vk: r.kind, mesh: m, car: () => ({ x: r.x, z: r.z, h: r.h, v: r.v }), wid: kindDims(r.kind).wid, color: r.color, calm: true, guest: true, ...d, ok: () => still() && r.mesh === m, free: () => undefined, take: () => { inside(); return true } }); return
          }
          if (r.mesh && r.kind === 'swat' && isSwat(r.mesh) && still() && (f.lvl ?? 0) === 0 && !inWater(f.x, f.z)) { const m = r.mesh; startRear(m, () => ({ x: r.x, z: r.z, h: r.h, y: r.yy ?? 0 }), r.color, pw ? pw - 1 : Math.max(0, occ - 1), () => still() && r.mesh === m, inside); return }
          inside()
          return
        }
        const take = (): boolean => {
          if (n.p) {
            const p = n.p
            if (!parked.includes(p)) return false
            scene.remove(p.mesh); parked = parked.filter((q) => q !== p)
            if (p.fest !== undefined) { sendCl(pkId(p)); parkWeg(pkId(p)); if (P_ALLE[p.fest]?.alarm) { sfx('alarm'); addStar(1); say('Die Alarmanlage geht los! Die Polizei weiß Bescheid.') } else say('Geklaut, und keiner hat es gemerkt. Der Hehler kauft das Auto.') }
            car = { ...p.car }
            setVehicle(p.kind, p.color, p.top, p.up, p.siren); copyDents(THREE, p.mesh, myMesh); kopierLoecher(THREE, p.mesh, myMesh); eff.id = p.cid ?? ''; eff.ug = p.ug ?? ''; hotCar = !!p.hot; if (hotCar && !quest && !userNav && !hunted()) setRoute(HEHLER.stand)
          } else if (n.r) {
            // verlassenes Auto eines Mitspielers: wer zuerst einsteigt, fährt
            const r = n.r
            if (!remotes.has(r.id)) return false
            sendCl(r.id)
            if (r.mesh) scene.remove(r.mesh)
            remotes.delete(r.id)
            car = { ...startCar(track, 0), x: r.x, z: r.z, h: r.h, v: 0, lvl: r.lv ?? 0, y: r.yy ?? 0 }
            setVehicle(r.kind, r.color, null, undefined, false); eff.ug = r.ug ?? ''; hotCar = true
          } else if (n.pb) {
            const pb = n.pb
            pb.carGone = true; scene.remove(pb.mesh); hotCar = true
            car = { ...pb.car, dmg: 0 }
            setVehicle(pb.kind, pb.color, Math.round(pb.st.top * 3.6), undefined, true)
          }
          return true
        }
        // Als Erster auf den Beifahrersitz, die Rückbank oder hinten in den SWAT-Wagen
        const setzen = (): boolean => { if (!take()) return false; platz = pw; if (pw) say(`Du sitzt ${platzName(nk, pw)}. ${matchMedia('(pointer: fine)').matches ? '1 halten und X: ans Steuer. ' : ''}X = aussteigen.`); return true }
        const p0 = n.p, r0 = n.r, b0 = n.pb, mesh = p0?.mesh ?? r0?.mesh ?? b0?.mesh
        const vk = p0?.kind ?? r0?.kind ?? b0?.kind, okV = () => (p0 ? parked.includes(p0) : r0 ? remotes.has(r0.id) && r0.mesh === mesh : !!b0 && !!b0.w && !b0.carGone)
        const seated = () => { myHp = f.hp; prevV = 0; prevDmg = car.dmg; burnT = 0; foot = null; if (footMesh) { scene.remove(footMesh); footMesh = null } myMesh.visible = true }
        if (mesh && isBoardKind(vk) && openOf(mesh) && !inWater(f.x, f.z)) {
          const cr = () => (p0 ? p0.car : b0 ? b0.car : { x: r0!.x, z: r0!.z, h: r0!.h, y: r0!.yy ?? 0 })
          startBoard({ kind: vk, mesh, car: cr, turY: () => (rigOf(mesh) ? (mesh.userData.turret as import('three').Object3D).rotation.y : 0), enemy: false, ok: okV, take: () => { if (take()) seated() } }); return
        }
        if (mesh && pw && vk === 'swat' && isSwat(mesh) && !inWater(f.x, f.z)) { const cr = () => (p0 ? p0.car : { x: r0!.x, z: r0!.z, h: r0!.h, y: r0!.yy ?? 0 }); startRear(mesh, cr, '', pw - 1, okV, () => { if (setzen()) seated() }); return }
        if (mesh && hasDoor(mesh) && (f.lvl ?? 0) === 0 && !inWater(f.x, f.z)) {
          startJack({ ...(pw ? doorOf(placesOf(nk)[pw]) : {}), vk: vk ?? 'kleinwagen', calm: true, mesh, wid: p0?.st.wid ?? b0?.st.wid ?? kindDims(r0!.kind).wid, color: '', car: () => (p0 ? p0.car : b0 ? b0.car : r0!), free: () => undefined, take: setzen, ok: okV })
          return
        }
        if (setzen()) seated()
      }
      /** Nach dem Tod: zu Fuß in einem Bett im Krankenhaus aufwachen (kein neues Auto) */
      const hospitalWake = (msg: string) => {
        const bd = hospitalBed()
        dropPlane(); mountStop(); driveStop()
        ride = null; wreck = 0
        car = { ...car, x: bd.x, z: bd.z, h: bd.h, v: 0, y: 0, vy: 0, fly: 0, lvl: 0, dmg: 0, hit: 0, steer: 0, slip: 0 }
        myHp = hpCfg.max; prevV = 0; prevDmg = 0; burnT = 0
        foot = { ...newWalker(bd.x, bd.z, bd.h), stun: 1.2 }
        footKo = 0
        makeFootMesh(); myMesh.visible = false
        say(msg)
      }

      // ── Tod und Rettung: Krankenwagen (Bot) oder Sanitäter-Spieler holt die Liege, sonst Wiederbelebung für 10 Coins ──
      interface Medic { w: Walker; m: import('three').Group; key: string }
      interface Rescue { t0: number; phase: 'wait' | 'go' | 'park' | 'walk' | 'carry' | 'back' | 'claimed' | 'carried'; amb?: PBot; medics: Medic[]; stretcher?: import('three').Group; body: { x: number; z: number; h: number; y: number }; claimed?: string; msg: string; free: boolean }
      let rescue: Rescue | null = null
      let dutyChase = false
      const hospLot = { x: (HOSPITAL.lot.x0 + HOSPITAL.lot.x1) / 2, z: HOSPITAL.lot.z1 - 12 }
      /** Krankenhausgelände: der Block samt Gehweg (±48 m) und ein Stück Straße davor */
      const inHospGrounds = (x: number, z: number) => Math.hypot(Math.max(Math.abs(x - HOSPITAL.cx) - 48, 0), Math.max(Math.abs(z - HOSPITAL.cz) - 48, 0)) < 20
      let phaseSeen = '', phaseT = 0
      const mkAmb = (): PBot => {
        const slot = HOSPITAL.slots[0]
        const mesh = rs.makeCar('ambulance', '#f8fafc', 'Krankenwagen', false); scene.add(mesh)
        return { id: `pb-amb-${(online?.userId ?? 'x').slice(0, 6)}`, name: 'Krankenwagen', kind: 'ambulance', color: '#f8fafc', car: { ...startCar(track, 0), x: slot.x, z: slot.z, h: slot.h, v: 0 }, st: statsFor('ambulance', 190), mem: { stuck: 0 }, mesh }
      }
      const mkMedHeli = (): PBot => {
        const mesh = rs.makeCar('heli', '#f8fafc', 'Rettungshubschrauber', false); scene.add(mesh)
        return { id: `pb-mheli-${(online?.userId ?? 'x').slice(0, 6)}`, name: 'Rettungshubschrauber', kind: 'heli', color: '#f8fafc', car: { ...startCar(track, 0), x: hospLot.x, z: hospLot.z, h: 0, v: 0, y: 1 }, st: statsFor('heli', 250), mem: { stuck: 0 }, mesh }
      }
      /** Rettungshubschrauber fliegt zu einem Punkt (Reiseflug über den Dächern, am Ziel im Sinkflug) */
      const heliTo = (a: PBot, tx: number, tz: number, dt: number, land: boolean) => {
        const dx = tx - a.car.x, dz = tz - a.car.z, d = Math.hypot(dx, dz)
        let dh = Math.atan2(dx, dz) - a.car.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2
        const cy = a.car.y ?? 0, alt = land && d < 26 ? 0 : Math.max(26, roofH(a.car.x, a.car.z) + 10)
        a.car = stepHeli(a.car, { gas: d > 16 && Math.abs(dh) < 0.8, brake: d < 14 && a.car.v > 5, left: dh > 0.06, right: dh < -0.06, fly: cy < alt - 1 }, cy > alt + 1, dt, camGround)
      }
      const holdCar = (a: PBot, dt: number) => { a.car = a.kind === 'heli' ? { ...stepHeli({ ...a.car, v: 0 }, { gas: false, brake: false, left: false, right: false }, true, dt, camGround), v: 0, x: a.car.x, z: a.car.z, h: a.car.h } : (() => { const c = stepCar(a.car, { ...idleIn, brake: true }, dt, track, a.st, true); return c.v < 0 ? { ...c, v: 0 } : c })() }
      const mkStretcher = (): import('three').Group => {
        const g = new THREE.Group()
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 2.0), new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.6 }))
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 1.9), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.8 })); pad.position.y = 0.1
        const cross = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.1), new THREE.MeshBasicMaterial({ color: 0xffffff })); cross.position.set(0, 0.17, 0.7)
        g.add(frame, pad, cross)
        return g
      }
      const clearRescueMeshes = () => {
        if (!rescue) return
        if (rescue.amb) scene.remove(rescue.amb.mesh)
        for (const m of rescue.medics) scene.remove(m.m)
        if (rescue.stretcher) scene.remove(rescue.stretcher)
        rescue.amb = undefined; rescue.medics = []; rescue.stretcher = undefined
      }
      function rescueClaim(by: string) {
        if (!rescue) return
        rescue.claimed = by; rescue.phase = 'claimed'
        if (rescue.amb) { scene.remove(rescue.amb.mesh); rescue.amb = undefined }
        say('Ein Sanitäter ist auf dem Weg zu dir!')
      }
      const startRescue = (msg: string) => {
        dropPlane(); mountStop(); driveStop()
        setStars(0)
        if (tempVest) { tempVest = false; applyGear({ ...gearRef.current, vest: false }) }
        borrowed.clear(); zoomOn = false; setSniperUi(false); weaponUi()
        if (!hospitalBed || !pois().some((q) => q.kind === 'hospital') || rescue || (foot?.y ?? car.y ?? 0) > SPACE_Y - 100) { hospitalWake(msg); return }
        const bx = foot ? foot.x : car.x, bz = foot ? foot.z : car.z, bh = foot ? foot.h : car.h, by = foot ? foot.y : (car.y ?? 0)
        // Gefangen ist man nur noch, wenn man in der Jagd stirbt
        if (chase && !chase.over && myRole === 'bandit' && !iCaught && online) markCaught(online.userId, true)
        ride = null; wreck = 0; footKo = 0
        myHp = 1; prevV = 0; prevDmg = 0; burnT = 0; swatHurt = 0
        car = { ...car, x: bx, z: bz, v: 0, fly: 0, dmg: 0, hit: 0, steer: 0, slip: 0 }
        foot = { ...newWalker(bx, bz, bh, by), hp: 1, stun: 99 }
        rescue = { t0: performance.now(), phase: 'wait', medics: [], body: { x: bx, z: bz, h: bh, y: by }, msg, free: adminRef.current }
        makeFootMesh(); myMesh.visible = false
        say(msg + ' Hilfe ist unterwegs …')
        if (!iCaught) replayGo(false)
      }
      /** Aufwachen im Krankenhausbett (Rettung abgeschlossen) */
      function finishRescue() {
        const r = rescue
        clearRescueMeshes(); rescue = null
        hospitalWake(r ? 'Du wurdest ins Krankenhaus gebracht und liegst im Bett.' : 'Du wachst im Krankenhaus auf.')
      }
      /** Sofort wiederbeleben, an Ort und Stelle */
      function reviveHere(msg: string) {
        const r = rescue
        if (!r) return
        clearRescueMeshes(); rescue = null
        myHp = hpCfg.max
        const b = r.body
        foot = { ...newWalker(b.x, b.z, b.h, b.y), inv: 2.5 }
        footKo = 0
        makeFootMesh(); myMesh.visible = false
        say(msg)
      }
      reviveRef.current = () => {
        if (!rescue) return
        setReviveUi((o) => ({ ...o, busy: true }))
        void raceRevivePay().then((bal) => { if (dead) return; walletRef.current?.setBalance(bal); reviveHere('Wiederbelebt!') }).catch((e) => say(errorMessage(e))).finally(() => { if (!dead) setReviveUi((o) => ({ ...o, busy: false })) })
      }
      reviveOtherRef.current = (id) => { if (adminRef.current && ready) void ch?.send({ type: 'broadcast', event: 'rv', payload: { to: id } }).catch(() => undefined) }
      const steerTo = (bot: PBot, tx: number, tz: number, dt: number) => {
        const d = copDrive(bot.car, { x: tx, z: tz }, bot.mem, dt)
        if (d.reset) bot.car = { ...bot.car, x: d.reset.x, z: d.reset.z, h: d.reset.h, v: 0, steer: 0, slip: 0, dmg: 0, hold: 0, lvl: 0, y: 0 }
        if (d.repair) bot.car = { ...bot.car, dmg: 0, hold: 0 }
        bot.car = stepCar(bot.car, { ...d.inp, fly: false, chase: true }, dt, track, bot.st, true)
      }
      const walkTo = (m: Medic, tx: number, tz: number, dt: number): number => {
        const nv = navFoot(m.key, { x: m.w.x, z: m.w.z, y: m.w.y }, { x: tx, z: tz, y: rescue?.body.y ?? 0 })
        let dh = Math.atan2(nv.x - m.w.x, nv.z - m.w.z) - m.w.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2
        const d = Math.hypot(tx - m.w.x, tz - m.w.z)
        m.w = stepWalker(m.w, { fwd: d > 1.2 && Math.abs(dh) < 1.3, back: false, left: dh > 0.12, right: dh < -0.12, run: true }, dt)
        return d
      }
      const tickRescue = (dt: number, nowT: number) => {
        const r = rescue
        if (!r || !foot) return
        const b = r.body, t = (nowT - r.t0) / 1000
        foot = { ...foot, stun: 99, hp: 1 }
        if (phaseSeen !== r.phase) { phaseSeen = r.phase; phaseT = nowT }
        const stuckFor = (nowT - phaseT) / 1000
        const hasMedic = [...remotes.values()].some((x) => x.od === 'm' && fresh(x) && !x.dn)
        if (r.phase === 'wait') {
          if (t > (hasMedic ? 14 : 5)) { const far = Math.hypot(b.x - hospLot.x, b.z - hospLot.z) > 260; r.amb = far ? mkMedHeli() : mkAmb(); r.phase = 'go'; say(far ? 'Ein Rettungshubschrauber fliegt zu dir.' : 'Ein Krankenwagen fährt zu dir.') }
        } else if (r.phase === 'go' && r.amb) {
          const a = r.amb, dd = Math.hypot(b.x - a.car.x, b.z - a.car.z)
          const isH = a.kind === 'heli'
          if (isH ? dd < 7 && (a.car.y ?? 0) < 3.5 && Math.abs(a.car.v) < 3 : dd < 20 && Math.abs(a.car.v) < 3) {
            // mit etwas Abstand geparkt: zwei Sanitäter steigen aus und bringen die Trage
            const sx = Math.cos(a.car.h), sz = -Math.sin(a.car.h)
            r.medics = [-1, 1].map((sd) => {
              const w = newWalker(a.car.x + sx * sd * 2.4, a.car.z + sz * sd * 2.4, a.car.h, a.car.y ?? 0)
              const m = makeMedic(THREE); scene.add(m)
              return { w, m, key: `med${sd}` }
            })
            r.stretcher = mkStretcher(); scene.add(r.stretcher)
            r.phase = 'walk'
          } else if (isH) heliTo(a, b.x, b.z, dt, true)
          else if (dd < 20) holdCar(a, dt)
          else {
            steerTo(a, b.x, b.z, dt)
            if (stuckFor > 45) {
              // Notfall: der Krankenwagen steht schon in der Nähe, falls er sich verirrt hat
              for (const [ox, oz] of [[16, 0], [-16, 0], [0, 16], [0, -16], [22, 0], [-22, 0], [0, 22], [0, -22]] as const) if (!cityPush(b.x + ox, b.z + oz) && !buildingAt(b.x + ox, b.z + oz)) { a.car = { ...a.car, x: b.x + ox, z: b.z + oz, v: 0, lvl: 0, y: 0 }; break }
              phaseT = nowT
            }
          }
        } else if (r.phase === 'walk') {
          const a = r.amb
          const d0 = walkTo(r.medics[0], b.x - Math.cos(b.h) * 0.9, b.z + Math.sin(b.h) * 0.9, dt), d1 = walkTo(r.medics[1], b.x + Math.cos(b.h) * 0.9, b.z - Math.sin(b.h) * 0.9, dt)
          if (r.stretcher) { const m0 = r.medics[0].w, m1 = r.medics[1].w; r.stretcher.position.set((m0.x + m1.x) / 2, m0.y + 0.7, (m0.z + m1.z) / 2); r.stretcher.rotation.y = Math.atan2(m1.x - m0.x, m1.z - m0.z) + Math.PI / 2 }
          if (stuckFor > 25) for (const [i, m] of r.medics.entries()) m.w = { ...m.w, x: b.x + (i ? 2 : -2), z: b.z + 0.5, y: b.y }
          if (d0 < 2.2 && d1 < 2.2) { r.phase = 'carry'; say('Die Sanitäter legen dich auf die Trage …') }
          if (a) holdCar(a, dt)
        } else if (r.phase === 'carry' && r.amb) {
          const a = r.amb, bx = a.car.x - Math.sin(a.car.h) * 4.2, bz = a.car.z - Math.cos(a.car.h) * 4.2
          const d0 = walkTo(r.medics[0], bx - Math.cos(a.car.h) * 0.9, bz + Math.sin(a.car.h) * 0.9, dt), d1 = walkTo(r.medics[1], bx + Math.cos(a.car.h) * 0.9, bz - Math.sin(a.car.h) * 0.9, dt)
          const m0 = r.medics[0].w, m1 = r.medics[1].w
          const mx = (m0.x + m1.x) / 2, mz = (m0.z + m1.z) / 2
          if (r.stretcher) { r.stretcher.position.set(mx, m0.y + 0.7, mz); r.stretcher.rotation.y = Math.atan2(m1.x - m0.x, m1.z - m0.z) + Math.PI / 2 }
          foot = { ...foot, x: mx, z: mz, y: m0.y + 0.95, h: Math.atan2(m1.x - m0.x, m1.z - m0.z) + Math.PI / 2 }
          if (stuckFor > 25) for (const [i, m] of r.medics.entries()) m.w = { ...m.w, x: a.car.x - Math.sin(a.car.h) * 3 + (i ? 1 : -1), z: a.car.z - Math.cos(a.car.h) * 3 }
          holdCar(a, dt)
          if (d0 < 2.6 && d1 < 2.6) {
            for (const m of r.medics) scene.remove(m.m)
            if (r.stretcher) scene.remove(r.stretcher)
            r.medics = []; r.stretcher = undefined; r.phase = 'back'
            if (footMesh) footMesh.visible = false
            say('Du liegst im Krankenwagen – es geht ins Krankenhaus.')
          }
        } else if (r.phase === 'back' && r.amb) {
          const a = r.amb
          if (a.kind === 'heli') heliTo(a, hospLot.x, hospLot.z, dt, true); else steerTo(a, hospLot.x, hospLot.z, dt)
          foot = { ...foot, x: a.car.x, z: a.car.z, y: a.car.y ?? 0 }
          if (inHospGrounds(a.car.x, a.car.z)) finishRescue()
        } else if (r.phase === 'carried') {
          const m = r.claimed ? remotes.get(r.claimed) : undefined
          if (m) foot = { ...foot, x: m.x, z: m.z, y: m.yy ?? 0 }
          if (footMesh) footMesh.visible = false
        }
        // Sanitäter zeigen: Figuren setzen, tragen mit nach vorn gestreckten Armen
        for (const m of r.medics) {
          m.m.position.set(m.w.x, m.w.y, m.w.z); m.m.rotation.y = m.w.h
          poseWalker(m.m, m.w.ph, m.w.sp, 0, false)
          const u = m.m.userData as Record<string, import('three').Group>
          if (u.armL && u.armR) { u.armL.rotation.x = -1.0; u.armR.rotation.x = -1.0 }
        }
        // Sanitäter-Spieler ausgefallen oder zu langsam: nach 100 s kommt doch die Rettung
        if (t > 110 && r.phase !== 'back') { finishRescue(); return }
        if (r.phase === 'claimed' && t > 70) { r.claimed = undefined; r.phase = 'go'; r.amb = mkAmb(); say('Der Sanitäter ist nicht angekommen – ein Krankenwagen fährt zu dir.') }
        if (footMesh && r.phase !== 'back' && r.phase !== 'carried') footMesh.visible = true
      }
      const hospitalRespawn = (msg: string) => { startRescue(msg) }

      // ── Dienste: Polizei (Ankleidezimmer in der Wache) und Sanitäter (Ankleidezimmer im Krankenhaus) ──
      // ── Brände und Feuerwehr ──
      // Einsätze (einsatz.ts, einsatzSys.ts): Küchenbrand, Unfall oder Notfall, alle 5 Minuten einer. Fahrzeuge und Leute der Bots folgen nur aus der Uhrzeit.
      const dienstMann = (art: 'f' | 'm') => { if (art === 'm') return makeMedic(THREE); const m = rs.makeWalker('#b91c1c', '#1f2937', undefined, undefined, undefined, Math.floor(Math.random() * 90)); addGear(THREE, m, 128); return m }
      const einsatz = isCity ? makeEinsatz({
        THREE, scene, boom, kanten: kanten(npcFrei), id: online?.userId ?? 'ich', name: () => me.name,
        wagen: (art) => { const m = rs.makeCar(art === 'rtw' ? 'ambulance' : art === 'pol' ? chaseCar('cop', false, true).kind : art === 'kdow' ? 'suv' : 'firetruck', art === 'rtw' ? '#f8fafc' : art === 'pol' ? chaseCar('cop', false, true).color : art === 'kdow' ? '#c9151b' : '#dc2626', '', false); if (art === 'pol' || art === 'kdow') rs.addSiren(m); if (art === 'lf') { const l = m.userData.ladder as { pivot: import('three').Group } | undefined; if (l) l.pivot.visible = false; m.scale.set(0.96, 0.94, 0.88) } return m },
        mann: dienstMann, opfer: (n) => rs.makeWalker(['#7c3aed', '#0f766e', '#be185d', '#a16207'][n % 4], '#1f2937', undefined, undefined, undefined, n % 90), trage: mkStretcher,
        wrack: (kind, color) => { const m = rs.makeCar(kind, color, '', false); for (let i = 0; i < 4; i++) dentCar(THREE, m, (Math.random() - 0.5) * 1.6, 0.7, 2.1 - i * 0.25, 0.5, 1.4); return m },
        leiter: setFireLadder, blau: (g, ms) => rs.tickSiren(g, ms), pose: (m, ph, sp) => poseWalker(m, ph, sp, 0, false), boden: (x, z) => hillHeight(x, z),
        ich: () => { const p = foot ?? car; return { x: p.x, z: p.z, y: p.y ?? 0, h: foot ? foot.h : car.h, fuss: !!foot, v: foot ? foot.sp : car.v, kind: foot ? '' : vehKind(), haus: foot && !(foot.lvl ?? 0) ? buildingAt(foot.x, foot.z) : null, blick: { x: 0, y: 0, z: 1 } } },
        dienst: () => dutyRef.current, helfer: (d) => [...remotes.values()].filter((r) => r.od === d && fresh(r)).length, wer: (id) => { const r = remotes.get(id); return r && fresh(r) ? { x: r.x, z: r.z, y: r.yy ?? 0, h: r.h } : null },
        senden: (p) => { if (online && ready) void ch?.send({ type: 'broadcast', event: 'ei', payload: p }).catch(() => undefined) }, say, ton: (k, d) => sfx(k, d),
        lohn: (d) => { void raceDutyPay(d === 'f' ? 'fire' : d === 'm' ? 'medic' : 'police').then((q) => { if (dead || !q.coins) return; say(`Einsatz abgeschlossen: +${q.coins} Coins`); if (q.koins !== null) walletRef.current?.setBalance(q.koins) }).catch(() => undefined) },
        spiel: (k, ok) => { inp.current = { gas: false, brake: false, left: false, right: false, fly: false, jump: false }; if (document.pointerLockElement) document.exitPointerLock(); setSpielUi({ art: k, ok: (q) => { setSpielUi(null); ok(q) } }) },
        hurt: (d) => { if (foot && foot.inv <= 0) { foot = { ...foot, hp: Math.max(0, foot.hp - d) }; lastRegenHit = performance.now() } }, aendert: () => setEinsatzUi(einsatz?.ui() ?? null),
      }) : null
      if (einsatz) cleanups.push(() => einsatz.dispose())
      einsatzRef.current = { ja: () => { if (!sonder?.im() && !retter?.im()) einsatz?.annehmen() }, nein: () => einsatz?.ablehnen(), stop: () => { if (sonder?.im()) sonder.stop(); else if (retter?.im()) retter.stop(); else if (hof?.im()) hof.stop(); else if (meer?.im()) meer.stop(); else if (insel?.im()) insel.stop(); else if (bauS?.im()) bauS.stop(); else if (kern?.beute()) kern.stop(); else if (mine?.im()) mine.stop(); else if (grube?.im()) grube.stop(); else if (gangS?.im()) gangS.stop(); else einsatz?.aufgeben('Einsatz abgebrochen.') } }
      einsatz?.setRtw((x, z) => parked.some((p) => p.kind === 'ambulance' && Math.hypot(p.car.x - Math.sin(p.car.h) * 3.6 - x, p.car.z - Math.cos(p.car.h) * 3.6 - z) < 3.4))
      // Sonderaufträge der Polizei (sonder.ts), gestartet über die App „Dienst“
      const sonder = isCity ? makeSonder({
        THREE, scene, ich: () => { const p = foot ?? car; return { x: p.x, y: p.y ?? 0, z: p.z, h: p.h, fuss: !!foot, kind: foot ? '' : vehKind(), v: foot ? foot.sp : car.v, mit: ride ?? '' } },
        auto: (k, c) => { const m = rs.makeCar(k, c, '', false); rs.shadow(m); return m }, figur: (art, n) => { const m = rs.makeWalker(art === 'gauner' ? '#18181b' : ['#0ea5e9', '#eab308'][n % 2], art === 'gauner' ? '#27272a' : '#475569', undefined, undefined, 'zivil', 40 + n * 13); if (art === 'gauner') addGear(THREE, m, 1); return m }, pose: (m, ph, sp) => poseWalker(m, ph, sp, 0, false),
        neu: (x, z, h) => newWalker(x, z, h, hillHeight(x, z)), lauf: (w, zx, zz, dt) => { const dh = wrapA(Math.atan2(zx - w.x, zz - w.z) - w.h); return stepWalker({ ...w, h: w.h + dh * Math.min(1, dt * 5) }, { fwd: true, back: false, left: false, right: false, run: false }, dt) },
        van: (p) => {
          const o = remotes.get(VAN_ID); if (!p) { if (o && ride === VAN_ID) leaveRide(); if (o?.mesh) scene.remove(o.mesh); remotes.delete(VAN_ID); return }
          const q: Remote = o ?? { id: VAN_ID, name: 'SWAT', kind: 'swat', color: '#0b1220', x: p.x, z: p.z, h: p.h, v: 0, tx: p.x, tz: p.z, th: p.h, total: 0, ft: null, seen: 0, dmg: 0, slip: 0, fl: 0 }; if (!o) { q.mesh = rs.makeCar('swat', '#0b1220', 'SWAT', false); rs.addSiren(q.mesh); q.mesh.position.set(p.x, 0, p.z); scene.add(q.mesh); remotes.set(VAN_ID, q) }
          Object.assign(q, { x: p.x, z: p.z, h: p.h, tx: p.x, tz: p.z, th: p.h, v: p.v, vx: 0, vz: 0, seen: performance.now(), lv: 0, yy: 0 }); if (q.mesh) rs.tickSiren(q.mesh, performance.now())
        },
        swatParken: (x, z, h) => { mkParked({ ...startCar(track, 0), x, z, h, v: 0 }, 'swat', '#0b1220', statsFor('swat', 220), 220, undefined, true) },
        streifeParken: (x, z, h) => { const cc = chaseCar('cop', false, true); mkParked({ ...startCar(track, 0), x, z, h, v: 0 }, cc.kind, cc.color, statsFor(cc.kind, 260), 260, undefined, true) },
        setFuss: (p) => { if (foot) foot = { ...foot, ...p, vx: 0, vy: 0, vz: 0, ...(p.h === undefined ? { sp: 0 } : { sp: 1.6, ph: foot.ph + 0.09 }), stun: 0 } }, dach: (b, x, z) => roofSurf(b, x, z), leih: (w) => { if (w) { borrowed.add(w); pickWeapon(w) } else { borrowed.delete('scout'); borrowed.delete('rifle'); zoomOn = false; setSniperUi(false); weaponUi() } },
        spur: (ax, ay, az, bx, by, bz) => tracer(ax, ay, az, bx, by, bz), frei: (ax, ay, az, bx, by, bz) => !shotBlocked(ax, ay, az, bx, by, bz), sperren: () => [], funken: (x, y, z, n) => boom.sparks(x, y, z, 0, 3, 0, n), say, ton: (k, d) => sfx(k, d),
        lohn: () => { void raceDutyPay('police').then((q) => { if (dead || !q.coins) return; say(`Auftrag geschafft: +${q.coins} Coins`); if (q.koins !== null) walletRef.current?.setBalance(q.koins) }).catch(() => undefined) }, darfSniper: () => lsGet('vt-sniper', '') === '1', bestanden: () => { lsSet('vt-sniper', '1'); setDutyState({ sniper: true }) },
      }) : null
      if (sonder) cleanups.push(() => sonder.dispose())
      // Sonderaufträge für Feuerwehr und Rettungsdienst (retter.ts)
      const retter = isCity ? makeRetter({
        THREE, scene, boom, kanten: kanten(npcFrei), ich: () => { const p = foot ?? car; return { x: p.x, y: foot ? feetY(p.x, p.z, p.y ?? 0) : p.y ?? 0, z: p.z, h: p.h, fuss: !!foot && !planeOn, kind: foot ? '' : vehKind(), v: foot ? foot.sp : car.v, ok: footKo <= 0 && !rescue && !jail && !chase && !ride } },
        auto: (k, c, w) => { const m = rs.makeCar(k, c, '', false); if (w) for (let i = 0; i < 4; i++) dentCar(THREE, m, (Math.random() - 0.5) * 1.6, 0.7, 2.1 - i * 0.25, 0.5, 1.4); rs.shadow(m); return m }, opfer: (n) => rs.makeWalker(['#7c3aed', '#0f766e', '#be185d', '#a16207'][n % 4], '#1f2937', undefined, undefined, undefined, n % 90), arzt: () => dienstMann('m'), mann: () => dienstMann('f'), trage: mkStretcher, pose: (m, ph, sp) => poseWalker(m, ph, sp, 0, false), blau: (m, ms) => rs.tickSiren(m, ms),
        stelle: (k) => { const p = foot ?? car, q = parkplatzNahe(p); if (q) mkParked({ ...startCar(track, 0), x: q.x, z: q.z, h: q.h, v: 0 }, k, k === 'firetruck' ? '#dc2626' : '#f8fafc', statsFor(k, k === 'firetruck' ? 150 : 170), k === 'firetruck' ? 150 : 170, undefined, false) }, geparkt: (k) => parked.filter((q) => q.kind === k).map((q) => ({ x: q.car.x, z: q.car.z, h: q.car.h })),
        dienst: () => dutyRef.current, spiel: (k, ok) => { inp.current = { gas: false, brake: false, left: false, right: false, fly: false, jump: false }; if (document.pointerLockElement) document.exitPointerLock(); setSpielUi({ art: k, ok: (q) => { setSpielUi(null); ok(q) } }) }, boden: (x, z) => feetY(x, z, hillHeight(x, z)), say, ton: (k, n) => sfx(k, n),
        lohn: (k) => { void raceDutyPay(k === 'f' ? 'fire' : 'medic').then((q) => { if (dead || !q.coins) return; say(`Auftrag geschafft: +${q.coins} Coins`); if (q.koins !== null) walletRef.current?.setBalance(q.koins) }).catch(() => undefined) }, fertig: (k) => { meerFertig.add(k) }, funken: (x, y, z, n) => boom.sparks(x, y, z, 0, 3, 0, n), hurt: (n) => { if (foot && foot.inv <= 0) { foot = { ...foot, hp: Math.max(0, foot.hp - n) }; lastRegenHit = performance.now(); noteHurt('sonst') } }, knall: (x, y, z, n) => blastAt(x, y, z, undefined, n),
      }) : null
      if (retter) cleanups.push(() => retter.dispose())
      const retterStart = (k: RetterJob) => { if (chase || rescue || jail || einsatz?.im() || sonder?.im()) { say('Das geht gerade nicht.'); return false } const w = RETTER_JOBS.find((q) => q.k === k)!.d; if (dutyRef.current !== w) toggleDuty(w); return retter?.start(k) ?? false }
      // Arbeiten auf dem Martinshof (hofSys.ts); der Hof wird erst nach dem Start gebaut
      let meer: ReturnType<typeof makeMeer> | null = null; cleanups.push(() => meer?.dispose())
      /** Polizei, SWAT und Armee auf dem Wasser */
      const wasserBau = () => {
        if (wjagd || !isCity) return
        wjagd = makeWasserjagd({
          scene, id: online?.userId ?? 'ich', sterne: () => (noStar() || jail || rescue || myRole === 'cop' ? 0 : stars),
          ziel: () => { const p = foot ?? car, y = p.y ?? 0, fr = meer?.fracht.steuert(), wasser = foot ? (!!foot.sw || !!fr || (p.x > 838 && y > 1 && !planeOn && !ironOn && y < 40)) && (foot.lvl ?? 0) === 0 : (isBoat(eff.kind) || sinkT > 0) && (car.fly ?? 0) <= 0; return { x: p.x, y: foot ? y : Math.max(0, y), z: p.z, h: p.h, v: fr ? fr.v : foot ? foot.sp : car.v, nass: wasser && !ride, tief: !!foot?.dv && y < -3 } },
          boot: (a, farbe, name) => { const m = rs.makeCar(a, farbe, name, false), n = m.children.length; rs.addSiren(m); m.children.slice(n).forEach((c, i) => { c.position.y = (a === 'armyboat' ? 1.72 : 1.86) + (i ? 0.09 : 0); c.position.z = -0.42 }); rs.shadow(m); return m },
          mann: (a) => { const m = a === 'armyboat' ? figurN('#4d5d3a', '#2f3626', undefined, 81, 'soldat', GUNS.rifle.bit | 1) : a === 'swatboat' ? figurN('#15181d', '#0c0e11', undefined, 82, 'zivil', GUNS.rifle.bit | 1 | 2) : figurN('#1d4ed8', '#111827', undefined, 83, 'polizei', GUNS.pistol?.bit ?? 0); pose0(m, 0, 0); return m }, blau: (m, ms) => rs.tickSiren(m, ms),
          schuss: (ax, ay, az, bx, by, bz) => tracer(ax, ay, az, bx, by, bz), treffer: (n) => hurtByShot(n, !!foot, true), stoss: (nx, nz, dmg) => { sfx('crash', 6); camKick = Math.min(1.4, camKick + 0.5); if (foot) { if (foot.sw) { foot = { ...foot, vx: foot.vx + nx * 4, vz: foot.vz + nz * 4 }; hurtByShot(dmg, true) } } else car = { ...car, x: car.x + nx * 0.6, z: car.z + nz * 0.6, v: car.v * 0.8, dmg: Math.min(DMG_MAX, car.dmg + dmg) } },
          knall: (x, y, z, s) => { blastAt(x, y, z, undefined, s); wsp.hit(x, 0, z, 2.4) }, spritz: (x, z, vx, vz, n) => { if (Math.hypot(x - camera.position.x, z - camera.position.z) < 160) wsp.spray(x, waterLevel(x, z) + 0.15, z, vx, 1.9, vz, n) }, say, frei: (ax, ay, az, bx, by, bz) => !shotBlocked(ax, ay, az, bx, by, bz), punkt: () => { if (!noStar()) addStar(1) },
        })
      }
      const meerBau = () => {
        if (meer || !isCity || !rs.marine) return
        meer = makeMeer({
          THREE, scene, bau: rs.marine.bau, boom, spritz: wsp,
          ich: () => { const p = foot ?? car; return { x: p.x, y: p.y ?? 0, z: p.z, h: p.h, sp: foot ? foot.sp : Math.abs(car.v), fuss: !!foot, boot: !foot && !ride && isBoat(eff.kind), taucht: !!foot?.dv, ok: footKo <= 0 && !rescue && !jail && !gond && (!chase || !!meer?.fracht.im() || (p.y ?? 0) > 8) && (foot?.lvl ?? 0) === 0, fliegt: !!planeOn } },
          setFuss: (p) => { if (foot) foot = { ...foot, ...p, vx: 0, vz: 0, ...(p.y === undefined ? {} : { vy: 0 }), dv: false } },
          eingabe: () => { const m = inp.current, j = joyRef.current, a = (v: number) => (Math.abs(v) < 0.15 ? 0 : v), f = shootKey.current || fireHold || meerFeuer; meerFeuer = false; return { gas: Math.max(-1, Math.min(1, (m.gas ? 1 : 0) - (m.brake ? 1 : 0) + a(j.y))), dreh: Math.max(-1, Math.min(1, (m.left ? 1 : 0) - (m.right ? 1 : 0) - joyTurnCurve(j.x))), tief: (m.fly || m.jump ? 1 : 0) - (heliDown.current ? 1 : 0), feuer: f } },
          blick: () => ({ orbit: footOrbit, pitch: lookPitch, ego: egoOn }), neige: (d) => lookRef.current(d),
          figur: (a) => { if (a === 'wache') return figurN('#1f2937', '#0b0f16', undefined, 90 + Math.floor(Math.random() * 9), 'zivil', GUNS.rifle.bit | 1); if (a === 'schmuggler') return figurN('#3f3f46', '#1c1917', 'Der Kapitän', 71); if (a === 'hafen') return rs.makeWalker('#ea580c', '#1e293b', 'Hafenmeisterin Petersen', undefined, 'zivil', 62); if (a === 'taucher' || a === 'kommandantin') { const m = rs.makeWalker(a === 'taucher' ? '#0f766e' : '#1e3a5f', a === 'taucher' ? '#111827' : '#0f172a', a === 'taucher' ? 'Kai (Tauchen)' : 'Kdt. Brandt', undefined, 'zivil', a === 'taucher' ? 24 : 66); return m } const m = rs.makeWalker(a === 'forscherin' ? '#f1f5f9' : a === 'kapitaen' ? '#f8fafc' : '#1e3a5f', a === 'forscherin' ? '#334155' : a === 'kapitaen' ? '#0f172a' : '#1e293b', a === 'forscherin' ? 'Dr. Meer' : a === 'kapitaen' ? 'Kapitän Jansen' : 'Einsatzleitung', undefined, 'zivil', a === 'forscherin' ? 58 : a === 'kapitaen' ? 91 : 33); return m }, pose: (m, ph, sp) => poseWalker(m, ph, sp, 0, false),
          say, ton: (k, d) => sfx(k, d), knall: (x, y, z, s) => blastAt(x, y, z, undefined, s), spur: (ax, ay, az, bx, by, bz) => tracer(ax, ay, az, bx, by, bz),
          hurt: (d) => { if (foot && foot.inv <= 0) { foot = { ...foot, hp: Math.max(0, foot.hp - d * hpCfg.armor) }; lastRegenHit = performance.now(); noteHurt('sonst') } }, bootTreffer: (d) => { if (!foot && !ride) car = { ...car, dmg: Math.min(DMG_MAX, car.dmg + d) } },
          lohn: (g) => { void raceDutyPay('medic').then((r) => { if (dead || !r.coins) return; say(`${g}: +${r.coins} Coins`); if (r.koins !== null) walletRef.current?.setBalance(r.koins) }).catch(() => undefined) }, heil: () => { if (foot) foot = { ...foot, hp: hpCfg.max } },
          modus: (m) => { setSeeUi(m); footOrbit = 0; lookPitch = 0; egoOn = false; setEgoUi(false); inp.current = { gas: false, brake: false, left: false, right: false, fly: false, jump: false }; heliDown.current = false; meerFeuer = false },
          blende: () => { const b = blendeRef.current; if (!b) return; b.style.transition = 'none'; b.style.opacity = '1'; window.setTimeout(() => { b.style.transition = 'opacity .7s'; b.style.opacity = '0' }, 260) }, fertig: (k) => { meerFertig.add(k) },
          senden: (p) => { if (online && ready) void ch?.send({ type: 'broadcast', event: 'sf', payload: p }).catch(() => undefined) }, stern: (n) => { if (!noStar()) addStar(Math.max(1, n - stars)) }, name: () => me.name,
          poliboot: () => { const m = rs.makeCar('policeboat', '#1e3a8a', '', true); rs.addSiren(m); return m },
          boote: () => [...(!foot && !ride && isBoat(eff.kind) ? [car] : []), ...[...remotes.values()].filter((r) => !r.wk && isBoat(r.kind) && !r.id.startsWith('pk-') && fresh(r))],
          belegt: (b) => { const da = (x: number, z: number) => x > b.x0 - 1.6 && x < b.x1 + 1.6 && z > b.z0 - 1.6 && z < b.z1 + 1.6, p = foot ?? car; return (!isBoat(foot ? '' : eff.kind) && da(p.x, p.z)) || npcs.some((n) => da(n.car.x, n.car.z)) || patrols.some((n) => n.sleep <= 0 && da(n.car.x, n.car.z)) || pbots.some((n) => !n.carGone && da(n.car.x, n.car.z)) || peds.some((n) => da(n.w.x, n.w.z)) || [...remotes.values()].some((r) => fresh(r) && !isBoat(r.kind) && da(r.x, r.z)) },
        })
      }
      // ── Update 224: Insel, Baustellen, Villa ──
      let silv: ReturnType<typeof makeSilvester> | null = null; cleanups.push(() => { silv?.dispose(); silvRef.current = null })
      const silvNacht = () => (silv?.showLaeuft() ? 1 : silvesterNacht(Date.now()))
      let silvKey = ''
      /** Aktionsregal im Supermarkt (einkauf.ts) */
      const einkaufBau = () => { if (einkaufRef.current || !silv) return; const S = silv; einkaufRef.current = makeEinkauf({ THREE, scene, laeden: pois().filter((q) => q.kind === 'shop'), ich: () => { const p = foot ?? car, b = foot ? buildingAt(p.x, p.z) : null; return { x: p.x, y: p.y ?? 0, z: p.z, h: p.h, innen: !!b && (p.y ?? 0) <= b.h, ok: gesund() && !!foot } }, wagen: () => S.wagenBei(), wagenWeg: () => S.wagenDa(), wagenModell: () => S.wagenModell(), packs: () => packsRef.current, say, ton: (k, n) => sfx(k, n), aendert: setKorbUi }) }
      cleanups.push(() => { einkaufRef.current?.dispose(); einkaufRef.current = null })
      const silvBau = () => {
        if (silv || !isCity || !rs.stages.done || !gangS) return
        silv = silvRef.current = makeSilvester({
          THREE, scene, sparsam: tablet || gfxRef.current === 'fluessig' || gfxRef.current === 'niedrig', id: online?.userId ?? 'ich', name: () => online?.name ?? me.name, admin: () => adminRef.current,
          ich: () => { const p = foot ?? car, b = foot ? buildingAt(p.x, p.z) : null; return { x: p.x, y: foot ? feetY(p.x, p.z, p.y ?? 0) : p.y ?? 0, z: p.z, h: p.h, sp: foot ? foot.sp : Math.abs(car.v), fuss: !!foot && !planeOn && !foot.sw && !ironOn && !holeOn, ok: gesund() && !seat && !trick && !slide && !drv && !mount && !fotoS && !bauK.an, innen: !!b && p.y! <= b.h, lvl: p.lvl ?? 0 } },
          setFuss: fussSetzen, ducken: (an) => { setzDuck(an); if (foot) foot = { ...foot, du: an } }, boden: (x, z, y) => (y > 90 ? Math.max(0, hillH(x, z)) : feetY(x, z, Math.max(hillH(x, z), groundAt(x, z, y, foot?.lvl ?? 0)))), frei: (ax, ay, az, bx, by, bz) => !schussFrei0(ax, ay, az, bx, by, bz), nass: (x, z) => inWater(x, z),
          auto: (x, z) => { let b: (typeof parked)[number] | null = null, e = 4.4; for (const q of parked) { if (isZwei(q.kind) || isBike(q.kind) || isBoat(q.kind) || /heli|tank|quad|jet|boot|ski/.test(q.kind)) continue; const l = Math.hypot(q.car.x - x, q.car.z - z); if (l < e && Math.abs((q.car.y ?? 0) - (foot?.y ?? 0)) < 2.5) { e = l; b = q } } return b ? { x: b.car.x, y: carY(b.car), z: b.car.z, h: b.car.h } : null },
          streife: (x, z) => patrols.some((q) => q.sleep <= 0 && Math.hypot(q.car.x - x, q.car.z - z) < 70 && clearLine(q.car.x, q.car.z, x, z)),
          stern: () => { if (hunted() || stars > 0) return; startWanted('boellern', 'Eine Streife hat dich beim Böllern erwischt. Vor Silvester ist das verboten!') },
          treffer: (n, um) => { if (!foot || foot.inv > 0) return; foot = { ...foot, hp: Math.max(0, foot.hp - n * hpCfg.armor) }; lastRegenHit = performance.now(); if (um && foot) foot = { ...foot, stun: ruck(foot.stun, 0.9) } },
          sprengung: (x, y, z, r, n) => {
            const k = (w: { x: number; y: number; z: number }) => { const e = Math.hypot(w.x - x, w.y + 0.9 - y, w.z - z); return e < r && !schussFrei0(x, y, z, w.x, w.y + 0.9, w.z) ? splitter(n, e, r) : 0 }, summe = (o: object, q: number) => { const h = (hitCount.get(o as never) ?? 0) + q; hitCount.set(o as never, h); return h }
            for (const pd of peds) if (pd.st !== 'dead') { const q = k(pd.w); if (q) pedWund(pd, q, true) } for (const pb of [...pbots]) { if (pb.w) { const q = k(pb.w); if (q && summe(pb, q) >= 60) killCop(pb, false, true) } for (const mn of [...(pb.men ?? [])]) { const q = k(mn.w); if (q && summe(mn, q) >= 90) killMan(pb, mn) } } gangS?.druck(x, y, z, r * 0.7); burg?.druck(x, y, z, r * 0.7)
          }, say, ton: (k, dd) => sfx(k, dd), schein: (r, g, b, k) => rs.schein(r, g, b, k),
          senden: (p) => { if (online && ready) void ch?.send({ type: 'broadcast', event: 'sv', payload: { ...p, u: online.userId } }).catch(() => undefined) }, fertig: (k) => { silvFertig.add(k) },
          aendert: () => { const u = silv?.ui() ?? null, k = JSON.stringify(u); if (k !== silvKey) { silvKey = k; setSilvUi(u) } }, figur: (hemd, hose, n) => figurN(hemd, hose, undefined, n), pose: (m, ph, sp) => poseWalker(m, ph, sp, 0, false), hoehe: () => renderer.domElement.height,
        })
      }
      let gangS: ReturnType<typeof makeGang> | null = null; cleanups.push(() => { gangS?.dispose(); gangRef.current = null })
      const gangBau = () => {
        if (gangS || !isCity || !rs.stages.done || !villa) return
        gangS = makeGang({
          THREE, scene, id: online?.userId ?? 'ich', name: () => online?.name ?? me.name,
          ich: () => { const p = foot ?? car; return { x: p.x, y: p.y ?? 0, z: p.z, h: p.h, sp: foot ? foot.sp : Math.abs(car.v), fuss: !!foot, ok: gesund() && !planeOn && !chase, du: !!foot?.du, v: foot ? 0 : car.v } },
          leute: () => [...remotes.values()].filter((r) => realPlayer(r) && !r.rd).map((r) => ({ id: r.id, name: r.name || 'Spieler', x: r.x, y: r.yy ?? 0, z: r.z, sp: r.v, h: r.h, fuss: !!r.wk, du: r.tk?.[0] === 3 })),
          setFuss: fussSetzen, senden: (p) => { if (online && ready) void ch?.send({ type: 'broadcast', event: 'ga', payload: { ...p, u: online.userId } }).catch(() => undefined) },
          figur: (typ, farbe, hose, n, name) => { const m = figurN(farbe, hose, name || undefined, n, 'zivil', typ === 'schlaeger' ? 0 : typ === 'schuetze' ? GUNS.pistol.bit : typ === 'flinte' ? GUNS.shotgun.bit : GUNS.smg.bit | 1); m.userData.punchKind = 1 + (n % 2); return m },
          pose: (m, ph, sp, liegt, schlag) => { poseWalker(m, ph, sp, liegt ? 2 : 0, false, schlag); if (m.userData.gunned && !liegt) armUp(m) },
          frei: (ax, ay, az, bx, by, bz) => !schussFrei0(ax, ay, az, bx, by, bz),
          schuss: (ax, ay, az, bx, by, bz, art) => { gunFx.shot(ax, ay, az, bx, by, bz, true); const p = foot ?? car; sfx(art, Math.hypot(ax - p.x, az - p.z) * 0.7) },
          treffer: (n) => hurtByShot(n, !!foot), heile: (hp) => { if (foot) foot = { ...foot, hp: Math.min(hpCfg.max, hp), stun: 0, inv: 1.5 } }, leben: () => foot?.hp ?? 0, max: () => hpCfg.max,
          munition: () => { for (const k of ['pistol', 'smg', 'shotgun'] as const) borrowed.add(k); mag.stop(); if (!gunNow()) pickWeapon('smg'); weaponUi(); sfx('reload'); say('Pistole, Maschinenpistole und Schrotflinte sind geladen. Sie bleiben bis zu deinem nächsten Tod.') },
          say, ton: (k, dd) => sfx(k, dd), lohn: coins, aendert: () => undefined,
          blende: () => { const b = blendeRef.current; if (!b) return; b.style.transition = 'none'; b.style.opacity = '1'; window.setTimeout(() => { b.style.transition = 'opacity .7s'; b.style.opacity = '0' }, 260) },
        })
        const G = gangS; gangRef.current = { stand: G.stand, gruende: G.gruende, verlasse: G.verlasse, lade: G.lade, antwort: G.antwort, weg: () => { const h = G.huette(); if (h) navSetRef.current({ x: h.x, z: h.z }) } }
      }
      // ── Hochhaus mit Aufzug und Wingsuit, Schloss, Lkw im Hafen ──
      let turm: ReturnType<typeof makeTurm> | null = null, burg: ReturnType<typeof makeBurg> | null = null, lkw: ReturnType<typeof makeLkw> | null = null, wingTrag = false, wing: Wing | null = null, bwT = 0
      cleanups.push(() => { turm?.dispose(); burg?.dispose(); lkw?.dispose() }); liftRef.current = (i) => { setLiftUi(false); turm?.fahre(i) }
      const sendBw = (p: Record<string, unknown>) => { if (online && ready) void ch?.send({ type: 'broadcast', event: 'bw', payload: { ...p, u: online.userId } }).catch(() => undefined) }
      onBw = (p) => { if (typeof p.u !== 'string' || p.u === online?.userId) return; if (p.k === 'l') lkw?.empfang(p); else burg?.empfang(p, p.u) }
      const wingLand = () => { wing = null; if (footMesh) { footMesh.rotation.x = 0; footMesh.rotation.z = 0 } }
      const tickBw = (dt: number, s: number, nowT: number) => {
        const p = foot ?? car, da = { x: p.x, y: p.y ?? 0, z: p.z }; if (nowT - bwT > 200) { bwT = nowT; if (rs.turm || rs.schloss) bwN = Math.max(nightness(Date.now() / 1000 + dayOff), silvNacht()) } rs.turm?.tick(s, bwN, da); rs.schloss?.tick(s, bwN, da)
        if (turm) turm.tick(dt, s); else if (rs.turm && rs.stages.done && villa) turm = makeTurm({ scene, ich: () => { const q = foot ?? car; return { x: q.x, y: q.y ?? 0, z: q.z, h: q.h, fuss: !!foot, ok: gesund() && !seat } }, setFuss: fussSetzen, figur: (i) => figurN(i ? '#111827' : '#7f1d2d', '#111827', i ? 'Barkeeper Milo' : 'Empfang: Clara', 71 + i * 6), pose: pose0, say, ton: (k, dd) => sfx(k, dd), tafel: (o) => { if (o && document.pointerLockElement) document.exitPointerLock(); inp.current = { gas: false, brake: false, left: false, right: false, fly: false, jump: false }; setLiftUi(o) }, anzug: () => wingTrag, setAnzug: (an) => { wingTrag = an; if (!an && footMesh) wingAn(THREE, footMesh, false, false) } })
        if (burg) burg.tick(dt); else if (rs.schloss && rs.stages.done && villa) burg = makeBurg({ THREE, scene, id: online?.userId ?? 'ich', stuecke: rs.schloss.stuecke, ich: () => { const q = foot ?? car; return { x: q.x, y: q.y ?? 0, z: q.z, sp: foot ? foot.sp : Math.abs(car.v), fuss: !!foot, ok: gesund() && !planeOn, ko: footKo > 0 || !!rescue, du: !!foot?.du } },
          leute: () => [...remotes.values()].filter((r) => realPlayer(r) && !r.rd && fresh(r)).map((r) => ({ id: r.id, name: r.name || 'Spieler', x: r.x, y: r.yy ?? 0, z: r.z, sp: r.v, fuss: !!r.wk })),
          figur: (typ, n) => { const m = figurN(typ === 'schwarz' ? '#1a1c20' : typ === 'bogen' ? '#3d4a35' : typ === 'armbrust' ? '#4d4228' : typ === 'garde' ? '#8a7440' : typ === 'vogt' ? '#6a2026' : '#59616b', typ === 'schwarz' ? '#101114' : '#454b54', typ === 'schwarz' ? 'Morgrim' : typ === 'vogt' ? 'Burgvogt' : undefined, n); ruestung(THREE, m, typ); m.userData.punchKind = 1; return m }, pose: (m, ph, sp, liegt, schlag) => poseWalker(m, ph, sp, liegt ? 2 : 0, false, schlag),
          sicht: (ax, ay, az, bx, by, bz) => !shotBlocked(ax, ay, az, bx, by, bz), treffer: (n) => hurtByShot(n, !!foot), hieb: (n) => (foot ? wund(Math.round(n * hpCfg.armor)) : hurtByShot(n, false)), say, ton: (k, dd) => sfx(k === 'wumms' ? 'boom' : k, dd), funken: (x, y, z, n) => boom.sparks(x, y, z, 0, 3, 0, n), lohn: (c) => lootPay('hehler', c, 'Schatz verkauft'), senden: sendBw })
        if (lkw) lkw.tick(dt, s); else if (rs.stages.done && villa) lkw = makeLkw({ THREE, scene, ich: () => { const q = foot ?? car; return { x: q.x, y: q.y ?? 0, z: q.z, h: q.h, fuss: !!foot, ok: gesund() && !planeOn, v: foot ? foot.sp : car.v } },
          wagen: () => { const l: Array<{ m: import('three').Group; x: number; z: number; h: number; v: number }> = []; if (!foot && !ride && eff.kind === 'lkw' && myMesh.userData.gelenk) l.push({ m: myMesh, x: car.x, z: car.z, h: car.h, v: car.v }); for (const q of parked) if (q.kind === 'lkw') l.push({ m: q.mesh, x: q.car.x, z: q.car.z, h: q.car.h, v: q.car.v }); for (const r of remotes.values()) if (r.kind === 'lkw' && !r.wk && r.mesh?.userData.gelenk) l.push({ m: r.mesh, x: r.x, z: r.z, h: r.h, v: r.v }); return l },
          nimm: (q, farbe) => { const c = mkParked({ ...startCar(track, 0), x: q.x, z: q.z, h: q.h, v: 0 }, 'lkw', farbe, statsFor('lkw'), null, undefined, false); c.hot = true; window.setTimeout(() => { if (!dead && foot) enterCar() }, 60) },
          figur: () => figurN('#8a5a2b', '#1f2937', 'Kalle', 83), pose: pose0, say, ton: (k, dd) => sfx(k, dd), funken: (x, y, z, n) => boom.sparks(x, y, z, 0, 3, 0, n), stern: () => { if (!noStar()) addStar(Math.max(1, 1 - stars)) }, lohn: (c) => lootPay('hehler', c, 'Ware verkauft'), senden: sendBw })
        if (rescue || footKo > 0) lkw?.verlier()
      }
      let insel: ReturnType<typeof makeInsel> | null = null, bauS: ReturnType<typeof makeBau> | null = null, villa: ReturnType<typeof makeVilla> | null = null, kern: ReturnType<typeof makeKern> | null = null, mine: ReturnType<typeof makeMine> | null = null; cleanups.push(() => { insel?.dispose(); bauS?.dispose(); villa?.dispose(); kern?.dispose(); mine?.dispose() })
      const figurN = (hemd: string, hose: string, name: string | undefined, n: number, art: 'zivil' | 'soldat' | 'polizei' = 'zivil', gr = 0) => { const m = rs.makeWalker(hemd, hose, name, undefined, art, n); if (gr) addGear(THREE, m, gr); return m }
      const coins = (g: string) => { void raceDutyPay('medic').then((r) => { if (dead || !r.coins) return; say(`${g}: +${r.coins} Coins`); if (r.koins !== null) walletRef.current?.setBalance(r.koins) }).catch(() => undefined) }
      const fussSetzen = (p: { x?: number; y?: number; z?: number; h?: number; sw?: boolean; lvl?: number }) => { if (foot) foot = { ...foot, ...p, vx: 0, vz: 0, ...(p.y === undefined ? {} : { vy: 0 }), dv: false } }
      const steuern = () => { const m = inp.current, j = joyRef.current, a = (v: number) => (Math.abs(v) < 0.15 ? 0 : v); return { gas: Math.max(-1, Math.min(1, (m.gas ? 1 : 0) - (m.brake ? 1 : 0) + a(j.y))), dreh: Math.max(-1, Math.min(1, (m.left ? 1 : 0) - (m.right ? 1 : 0) - joyTurnCurve(j.x))) } }
      const gesundU = () => footKo <= 0 && !rescue && !jail && !gond && ((foot?.lvl ?? 0) === 0 || foot?.lvl === -3 || foot?.lvl === -4)
      const gesund = () => footKo <= 0 && !rescue && !jail && !gond && (foot?.lvl ?? 0) === 0, pose0 = (m: import('three').Group, ph: number, sp: number) => { poseWalker(m, ph, sp, 0, false); if (m.userData.gunned) armUp(m) }
      const wund = (n: number) => { if (foot && footKo <= 0) { foot = { ...foot, hp: Math.max(0, foot.hp - n * (kern?.aktiv() ? KRAFT.schaden : 1)), stun: ruck(foot.stun, 0.1) }; lastRegenHit = performance.now(); noteHurt('sonst') } }
      /** Krater altern; wer darin steht, wird nach der Mulde gezeichnet (sonst verschluckt sie die Füße) */
      let inDelle = false
      const tickDellen = (dt: number) => {
        dellen?.tick(dt); const p = foot ?? car, an = krater.length > 0 && krater.some((k) => Math.hypot(k.x - p.x, k.z - p.z) < k.r + 3); if (an === inDelle) return
        inDelle = an; for (const m of [footMesh, myMesh]) m?.traverse((o) => { if ((o as import('three').Mesh).isMesh) o.renderOrder = an ? 9 : 0 })
      }
      /** Fremdes Haus: abgeschlossen, solange der Besitzer nicht da ist. Durch Loch oder Scheibe ist es Einbruch. */
      const fremdHaus = (b: Bld): string | null => {
        const id = houseId(b); if (houses.some((h) => h.bld === id)) return null
        const o = otherHs.find((h) => h.bld === id); if (o) { const r = o.ownerId ? remotes.get(o.ownerId) : undefined; return r && fresh(r) && Math.hypot(r.x - b.x, r.z - b.z) < 40 ? null : o.owner || 'jemand anderem' }
        return botHs.find((h) => h.bld === id)?.name ?? null
      }
      let zuT = 0, bruchT = -1e9
      const einbruch = (wem: string) => { const t = performance.now(); if (t - bruchT < 45000) return; bruchT = t; sfx('alarm'); if (hunted()) addStar(1); else startWanted('einbruch', `Einbruch bei ${wem}! Die Alarmanlage hat die Polizei gerufen!`) }
      /** nach jedem Schritt: Wer durch die Tür eines fremden Hauses will, bleibt draußen */
      const hausTuer = (alt: Walker, w: Walker): Walker => {
        if (!isCity || planeOn || (w.lvl ?? 0) !== 0) return w; const b = buildingAt(w.x, w.z); if (!b || b === buildingAt(alt.x, alt.z) || onTop(b, w.y)) return w
        const wem = fremdHaus(b); if (!wem) return w; if (durchLoch(b, w.x, w.y, w.z)) { einbruch(wem); return w }
        const t = performance.now(); if (t > zuT) { zuT = t + 4000; say(`Abgeschlossen. Dieses Haus gehört ${wem}.`) } return { ...w, x: alt.x, z: alt.z, vx: 0, vz: 0 }
      }
      /** Kaputte Scheibe: hindurchklettern */
      const fenster = (): { t: string; tu: () => void } | null => {
        if (!foot || planeOn || footKo > 0 || rescue || foot.sw || (foot.lvl ?? 0) !== 0) return null; const f = foot, p = glass?.nah(f.x, f.z, f.y); if (!p) return null
        return { t: 'Durchs Fenster klettern (G)', tu: () => { const s = (f.x - p.x) * p.nx + (f.z - p.z) * p.nz > 0 ? -1 : 1, x = p.x + p.nx * 1.35 * s, z = p.z + p.nz * 1.35 * s, b = buildingAt(p.x - p.nx, p.z - p.nz); foot = { ...f, x, z, y: s < 0 ? f.y : Math.max(hillH(x, z), f.y), vx: 0, vz: 0 }; sfx('glass', 6); const wem = s < 0 && b ? fremdHaus(b) : null; if (wem) einbruch(wem) } }
      }
      /** Die Mine wird erst nach der Villa gebaut (auf langsamen Geräten deutlich später): Ruben und der Job kommen, sobald sie steht */
      const neuMine = () => {
        if (mine || !rs.mine) return
        mine = makeMine({
          THREE, scene, bau: rs.mine, ich: () => { const p = foot ?? car; return { x: p.x, y: p.y ?? 0, z: p.z, h: p.h, sp: foot ? foot.sp : 0, fuss: !!foot && !planeOn && !foot.sw, ok: gesundU() && !insel?.im() && !bauS?.im(), ko: footKo > 0 || !!rescue } }, setFuss: fussSetzen, figur: () => figurN('#d97706', '#1f2937', 'Steiger Ruben', 71), pose: pose0, say, ton: (k, dd) => sfx(k === 'bohren' ? 'drill' : k, dd), lohn: coins, hurt: wund, eingabe: steuern,
          staub: (x, y, z, n, gross) => { for (let i = 0; i < n; i++) fx.emit('smoke', x + (Math.random() - 0.5) * 1.2, y + (Math.random() - 0.5) * 0.8, z + (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 2 - 0.6, Math.random() * 0.9, (Math.random() - 0.5) * 2, gross ? 1.6 : 0.5) }, funken: (x, y, z, n) => boom.sparks(x, y, z, -3, 1.5, 0, n),
          knall: (x, y, z) => { boom.fire(x, y, z, 0.8, 0, 1); sfx('boom', 6) }, wackeln: (n) => { camKick = Math.min(1.6, Math.max(camKick, n)) }, frei: () => shed(),
        })
      }
      /** Erzgrube „Goldader“ (grubeSys.ts) */
      let grube: ReturnType<typeof makeGrube> | null = null, grubePunch = false; cleanups.push(() => grube?.dispose())
      const neuGrube = () => {
        if (grube || !mine) return
        grube = makeGrube({
          THREE, scene, ich: () => { const p = foot ?? car; return { x: p.x, y: p.y ?? 0, z: p.z, h: p.h, sp: foot ? foot.sp : 0, lvl: p.lvl ?? 0, fuss: !!foot && !planeOn, klettert: !!foot && (foot.kl ?? 0) > 0, anzug: ironOn, baut: bauK.an, ok: footKo <= 0 && !rescue && !jail, /* erst bei Bedarf: egoNow fragt nach der Waffe, die Waffe fragt die Grube, und die ruft ich() */ get yaw() { return foot ? foot.h + (egoNow() ? 0 : footOrbit) : p.h }, pitch: lookPitch } }, setFuss: fussSetzen,
          halten: () => { if (bauK.an) { grubePunch = false; return false } const a = shootKey.current || (locked && fireHold) || grubePunch; grubePunch = false; return a }, say, ton: (k, dd) => sfx(k === 'bohren' ? 'drill' : k === 'schuss' ? 'rocket' : k === 'wumms' ? 'boom' : k, dd),
          raeume: () => { const l = [...bkAlle()].filter((p) => { const q = bkMitte(p); return q.x > GR.x0 && q.x < GR.x0 + GR.nx * GR.c && Math.abs(q.z - GR.z) < (GR.nz * GR.c) / 2 && q.y < hillH(q.x, q.z) - 3 }).map((p) => ({ id: p.id, n: 999 })); if (l.length) bauK.schaden(l) },
          staub: (x, y, z, n, gross) => { for (let i = 0; i < n; i++) fx.emit('smoke', x + (Math.random() - 0.5) * (gross ? 1.6 : 0.4), y + (Math.random() - 0.5) * (gross ? 1.6 : 0.4), z + (Math.random() - 0.5) * (gross ? 1.6 : 0.4), (Math.random() - 0.5) * 1.6, Math.random() * 0.7, (Math.random() - 0.5) * 1.6, gross ? 1.1 : 0.35) }, funken: (x, y, z, n) => boom.sparks(x, y, z, 0, 1.6, 0, n), wackeln: (n) => { camKick = Math.min(1.2, Math.max(camKick, n)) },
          zahle: (w) => lootPay('hehler', w, 'Erz verkauft'), fertig: () => { meerFertig.add('erz') }, auge: () => camera.position, figur: () => figurN('#7c4a21', '#26303a', 'Berta', 47), pose: pose0, laden: () => { if (document.pointerLockElement) document.exitPointerLock(); bergRef.current = { tausch: () => { const w = grube?.tausche() ?? 0; sfx('open'); return w }, grube: () => grube?.zurueck(), stollen: () => mine?.zurueck(), sag: (n) => { sfx('pick'); say(`Gekauft: ${n}.`) } }; setBergUi({ erz: grube?.erzWert() ?? 0, stollen: !!mine?.gegraben() }) }, frei: () => { const an = ironOn; ironOn = false; shed(); ironOn = an }, blende: () => { const b = blendeRef.current; if (!b) return; b.style.transition = 'none'; b.style.opacity = '1'; window.setTimeout(() => { b.style.transition = 'opacity .8s'; b.style.opacity = '0' }, 300) },
        })
      }
      const neuBau = () => {
        if (insel || !isCity || !rs.villa) return
        insel = makeInsel({
          THREE, scene, ich: () => { const p = foot ?? car; return { x: p.x, y: p.y ?? 0, z: p.z, h: p.h, sp: foot ? foot.sp : 0, fuss: !!foot && !planeOn, ok: gesund() && !chase, ko: footKo > 0 || !!rescue } }, setFuss: fussSetzen,
          figur: () => figurN('#1d3557', '#2b2d42', "Käpt'n Piet", 77), pose: pose0, heli: () => rs.makeCar('heli', '#dc2626', '', false), say, ton: (k, dd) => sfx(k, dd), hurt: (n) => { if (foot && footKo <= 0) { foot = { ...foot, hp: Math.max(0, foot.hp - n) }; lastRegenHit = performance.now(); noteHurt('sonst') } }, heil: () => { if (foot) foot = { ...foot, hp: hpCfg.max } },
          lohn: coins, blende: () => { const b = blendeRef.current; if (!b) return; b.style.transition = 'none'; b.style.opacity = '1'; window.setTimeout(() => { b.style.transition = 'opacity 1.1s'; b.style.opacity = '0' }, 500) }, fertig: (k: InselJob) => { meerFertig.add(k) },
          entwaffnen: (an) => { waffenWeg = an; if (an) { shed() } weaponUi() }, eingabe: steuern, regen: (x, y, z) => fx.emit('smoke', x, y, z, 0.6, -16, 0.4, 0.12),
        })
        bauS = makeBau({
          THREE, scene, quelle: rs.haus, sparsam: tablet || gfxRef.current === 'fluessig', moebliert: (b) => { const id = houseId(b); return houses.some((h) => h.bld === id) || otherHs.some((h) => h.bld === id) || botHs.some((h) => h.bld === id) }, ich: () => { const p = foot ?? car; return { x: p.x, y: p.y ?? 0, z: p.z, h: p.h, fuss: !!foot && !planeOn && !foot.sw, ok: gesund() && !insel?.im() } }, setFuss: fussSetzen, figur: () => figurN('#f97316', '#1e3a5f', 'Mia (Bau)', 58), pose: pose0, say, ton: (k, dd) => sfx(k, dd), lohn: coins,
          staub: (x, y, z, n, gross) => { for (let i = 0; i < n; i++) fx.emit('smoke', x + (Math.random() - 0.5) * 1.6, y + (Math.random() - 0.5) * 1.4, z + (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * (gross ? 6 : 2), Math.random() * 1.5, (Math.random() - 0.5) * (gross ? 6 : 2), gross ? 2.4 : n > 4 ? 0.9 : 0.3) }, eingabe: steuern, senden: (p) => { if (online && ready) void ch?.send({ type: 'broadcast', event: 'hl', payload: p }).catch(() => undefined) }, boden: (x, z) => groundAt(x, z, 1.2, 0),
        })
        villa = makeVilla({
          THREE, scene, bau: rs.villa, ich: () => { const p = foot ?? car; return { x: p.x, y: p.y ?? 0, z: p.z, h: p.h, v: foot ? foot.sp : car.v, fuss: !!foot, len: myStats.len, ok: gesundU() && !ride && wreck <= 0, ko: footKo > 0 || !!rescue || wreck > 0, hoch: (p.y ?? 0) > 26 } }, admin: () => adminRef.current,
          andere: () => [...remotes.values()].filter((r) => realPlayer(r) && !r.rd).map((r) => ({ id: r.id, name: r.name, x: r.x, y: r.yy ?? 0, z: r.z, auto: !r.wk })),
          polizei: () => {
            if (myRole === 'cop') return []
            const l: VillaZiel[] = [], mann = (o: object, x: number, y: number, z: number, sp: number, weg: () => void) => l.push({ x, y, z, fuss: true, sp, hit: (n) => { const k = (hitCount.get(o) ?? 0) + n / 3; hitCount.set(o, k); if (k >= 12) weg() } })
            for (const pb of pbots) {
              if (!pb.carGone && pb.kind === 'heli') l.push({ x: pb.car.x, y: (pb.car.y ?? 0) + 0.4, z: pb.car.z, fuss: false, sp: pb.car.v, hit: (n) => { const k = (hitCount.get(pb) ?? 0) + n; hitCount.set(pb, k); if (k >= 140) wreckBot(pb) } })
              else if (!pb.carGone && pb.kind !== 'tank') l.push({ x: pb.car.x, y: pb.car.y ?? 0, z: pb.car.z, fuss: false, sp: pb.car.v, hit: (n) => { const k = (pbShot.get(pb) ?? 0) + n * 2; pbShot.set(pb, k); pb.car = { ...pb.car, dmg: Math.min(DMG_MAX, pb.car.dmg + n * 2) }; if (k >= DMG_MAX) blowPbot(pb, false) } })
              if (pb.w) mann(pb, pb.w.x, pb.w.y, pb.w.z, pb.w.sp, () => killCop(pb, false, false))
              for (const mn of pb.men ?? []) mann(mn, mn.w.x, mn.w.y, mn.w.z, mn.w.sp, () => killMan(pb, mn))
            }
            for (const r of remotes.values()) if (r.id.startsWith('pb-') && !r.rd && fresh(r)) l.push({ x: r.x, y: r.yy ?? 0, z: r.z, fuss: !!r.wk, sp: r.v, hit: (n) => copFar(r.id, 'hit', r.wk ? n : n * 2) })
            return l
          },
          schrank: () => { inp.current = { gas: false, brake: false, left: false, right: false, fly: false, jump: false }; runRef.current = false; if (document.pointerLockElement) document.exitPointerLock(); sfx('open'); schrankAuf = true; zeigSchrank() },
          waffen: () => { abgelegt = []; merkSchrank(schrankWer, abgelegt); if (carryRef.current.home) applyCarry(toggleBaton(carryRef.current) ?? carryRef.current); window.setTimeout(() => { if (!dead) zeigSchrank() }, 0); for (const k of GUN_ORDER) borrowed.add(k); mag.stop(); batonRef.current = true; if (!gearRef.current.vest) { tempVest = true; applyGear({ ...gearRef.current, vest: true }) } pickWeapon('rifle'); weaponUi(); sfx('reload'); say('Du hast jetzt alle Waffen und eine Schutzweste. Sie bleiben bis zu deinem nächsten Tod.') },
          figur: (a, i) => (a === 'waerter' ? figurN('#1e3a5f', '#111827', 'Wärter Otto', 63) : figurN('#15181d', '#0c0e11', undefined, 300 + i * 7, 'zivil', a === 'sniper' ? GUNS.sniper.bit | 1 | 2 : GUNS.rifle.bit | 1)), pose: pose0, say, ton: (k, dd) => sfx(k, dd),
          schuss: (ax, ay, az, bx, by, bz, art) => { gunFx.shot(ax, ay, az, bx, by, bz, true); const p = foot ?? car; sfx(art, Math.hypot(ax - p.x, az - p.z) * 0.7) }, treffer: (n) => hurtByShot(n, !!foot), senden: (p) => { if (online && ready) void ch?.send({ type: 'broadcast', event: 'va', payload: { ...p, u: online.userId } }).catch(() => undefined) },
          bremse: (k) => { if (!foot) { car = { ...car, v: car.v * k, dmg: Math.min(DMG_MAX - 5, car.dmg + 12) }; camKick = 1.4 } }, funken: (x, y, z, n) => boom.sparks(x, y, z, 0, 5, 0, n),
        })
        const blende = () => { const b = blendeRef.current; if (!b) return; b.style.transition = 'none'; b.style.opacity = '1'; window.setTimeout(() => { b.style.transition = 'opacity 1.1s'; b.style.opacity = '0' }, 400) }
        kern = makeKern({
          THREE, scene, mich: online?.userId ?? 'ich', name: online?.name ?? 'Du', admin: () => adminRef.current, darf: () => villa!.darf(), ich: () => { const p = foot ?? car; return { x: p.x, y: p.y ?? 0, z: p.z, h: p.h, fuss: !!foot && !planeOn, ok: gesundU() && !ride && wreck <= 0, ko: footKo > 0 || !!rescue || wreck > 0 } }, setFuss: fussSetzen,
          figur: (i) => figurN('#15181d', '#0c0e11', undefined, 340 + i * 5, 'zivil', GUNS.rifle.bit | 1 | 2), pose: pose0, say, ton: (k, dd) => sfx(k, dd), hurt: wund, blende, schuss: (ax, ay, az, bx, by, bz) => { gunFx.shot(ax, ay, az, bx, by, bz, true); sfx('rifle', 8) }, alarm: (t) => villa!.alarmAn(t), alarmLaeuft: () => villa!.laut(),
          senden: (p) => { if (online && ready) void ch?.send({ type: 'broadcast', event: 'ke', payload: { ...p, u: online.userId } }).catch(() => undefined) }, wo: (id) => { const r = remotes.get(id); return r && r.wk && fresh(r) ? { x: r.x, y: r.yy ?? 0, z: r.z } : null }, boden: (x, z) => hillH(x, z),
          schau: (halter) => { inp.current = { gas: false, brake: false, left: false, right: false, fly: false, jump: false }; runRef.current = false; if (document.pointerLockElement) document.exitPointerLock(); schauOn.current = true; setKernUi({ halter }) },
        })
      }
      /** Seltene Autos in der Villa-Garage: fehlt eins und ist niemand da, steht es nach einer Weile wieder dort */
      const V_ALLE = [...V_AUTOS.map((a) => ({ ...a, y: 0 })), { kind: 'heli', color: '#14171c', x: HELIPAD.x, z: HELIPAD.z, h: -Math.PI / 2, y: 0.15 }] // dazu der Privat-Hubschrauber
      const vAutos: Array<{ p: Parked | null; ab: number }> = V_ALLE.map(() => ({ p: null, ab: 0 }))
      const tickVAutos = (nowT: number) => {
        const p = foot ?? car; if (!isCity || !rs.villa || Math.hypot(p.x - VILLA.cx, p.z - VILLA.cz) > 520) return
        vAutos.forEach((q, i) => { const a = V_ALLE[i]; if (q.p && (!parked.includes(q.p) || Math.hypot(q.p.car.x - a.x, q.p.car.z - a.z) > 6)) { q.p = null; q.ab = nowT + 120000 } if (!q.p && nowT > q.ab && Math.hypot(p.x - a.x, p.z - a.z) > (q.ab ? 90 : 12)) q.p = mkParked({ ...startCar(track, 0), x: a.x, z: a.z, h: a.h, v: 0, y: a.y }, a.kind, a.color, statsFor(a.kind), undefined, undefined, false) })
      }
      /** Autos auf dem Parkhaus: stehen bei allen gleich, eins nach dem anderen aufbauen, wenn man in die Nähe kommt */
      const P_ALLE = isCity ? parkAutos() : [], pAuto: Array<{ p: Parked | null; ab: number }> = P_ALLE.map(() => ({ p: null, ab: 0 })); let pAt = 0
      const parkWeg = (id: string) => { const n = /^pk-park-(\d+)$/.exec(id)?.[1], q = n ? pAuto[Number(n)] : undefined; if (q) { q.ab = performance.now() + PARK_LEER; q.p = null } }
      const tickPAutos = (nowT: number) => {
        if (nowT - pAt < 260) return
        pAt = nowT; const w = foot ?? car, e = Math.hypot(w.x - PARK.cx, w.z - PARK.cz)
        if (e > PARK_FERN) { for (const q of pAuto) if (q.p) { const p = q.p; q.p = null; if (parked.includes(p)) { scene.remove(p.mesh); parked = parked.filter((o) => o !== p) } } return }
        let neu = false
        pAuto.forEach((q, i) => {
          const a = P_ALLE[i], p = q.p
          if (p && !parked.includes(p)) { q.p = null; q.ab = nowT + PARK_LEER }
          // weggeschoben: ab jetzt ein gewöhnliches Auto, das alle an seinem neuen Platz sehen
          else if (p && Math.hypot(p.car.x - a.x, p.car.z - a.z) > 1.2) { sendCl(pkId(p)); p.fest = undefined; q.p = null; q.ab = nowT + PARK_LEER }
          else if (!p && !neu && e < PARK_NAH && nowT > q.ab && (!q.ab || Math.hypot(w.x - a.x, w.z - a.z) > 45)) { neu = true; const n = mkParked({ ...startCar(track, 0), x: a.x, z: a.z, h: a.h, v: 0, y: a.y }, a.kind, a.color, statsFor(a.kind), undefined, undefined, false, i); n.hot = true; q.p = n }
        })
      }
      /** In der Höhe erreichbar? Im Parkhaus stehen Autos übereinander. */
      const pkNah = (f: { y: number }) => (p: Parked) => !inParkXZ(p.car.x, p.car.z) || Math.abs((p.car.y ?? 0) - f.y) < 2.5
      // ── Baumodus: Platten, Schrägen und Wände setzen; alle in der Stadt sehen sie, gespeichert wird nichts ──
      let staubAt = -1e9
      const bauK = makeBaumodus({
        THREE, scene, mich: online?.userId ?? 'ich', max: () => bkMax({ admin: adminRef.current, ...stufeRef.current }), lift: (x, z, y) => (isCity ? cityLift(x, z, y) : 0), boden: (x, z, y) => groundAt(x, z, y, foot?.lvl === -4 ? -4 : 0), ui: setBauUi, say,
        ich: () => { const f = foot; return f ? { x: f.x, y: f.y, z: f.z, h: f.h + footOrbit * (locked ? 0 : 1), hoch: lookPitch, ok: calm(f) && !jail && !jack && !board && !rear && !crawl && !ironOn && !holeOn && !f.sw && (((f.lvl ?? 0) === 0 && f.y > -3) || (f.lvl === -4 && f.x > GR.x0)) && f.y < 380 && !hubOn.current } : { x: 0, y: 0, z: 0, h: 0, hoch: 0, ok: false } },
        verboten: (x, y, z) => { if (foot?.lvl !== -4 && (amTurm(x, z, 3) || anBurg(x, z, 3))) return 'Hier darfst du nicht bauen'; if (foot?.lvl === -4) return x < GR.x0 + 1 || fels(x, y + 0.4, z) ? 'Hier ist Fels im Weg' : ''; if (inSchoolArea(x, z, 4)) return 'In der Schule wird nicht gebaut'; const b = buildingAt(x, z); return (b && y < b.h - 0.7 && !(b.lo !== undefined && y < b.lo - 3)) || (inVilla(x, z) && villaRaum(x, y + 1, z)) ? 'Hier ist kein Platz' : '' },
        ton: (k, x, z) => { const p = foot ?? car; sfx(k === 'klick' ? 'pick' : k === 'nein' ? 'empty' : k, x || z ? Math.hypot(x - p.x, z - p.z) : 0) }, staub: (x, y, z, n) => { const t = performance.now(), c = camera.position; if (n < 6 && t - staubAt < 110) return; staubAt = t; if (Math.hypot(x - c.x, y - c.y, z - c.z) < 4) n = Math.min(n, 1); for (let i = 0; i < n; i++) fx.emit('smoke', x + (Math.random() - 0.5) * 2, y, z + (Math.random() - 0.5) * 2, 0, 0.8, 0, 0.35) },
        senden: (p) => { if (!online || !ready) return false; void ch?.send({ type: 'broadcast', event: 'bk', payload: p }).catch(() => undefined); return true },
      }); bauApi.current = bauK; onBau = (p) => bauK.empfang(p); cleanups.push(() => { bauApi.current = null; bauK.dispose(); setBauUi(null) })
      let bauZug = 0; const bauLeer = bkVersion(), rammt = new Map<string, number>()
      const tickBau = (dt: number, nowT: number) => {
        bauK.tick(dt, nowT)
        // Ein Zug fährt durch, was auf den Gleisen steht
        if (nowT - bauZug > 250) { bauZug = nowT; const me = online?.userId ?? 'ich'; if (bkZahl(me)) { const tb = trainBoxes(Date.now()), l: Array<{ id: string; n: number }> = []; for (const p of bkAlle()) if (p.u === me) { const m = bkMitte(p); if (tb.some((b) => { const dx = m.x - b.x, dz = m.z - b.z, s = Math.sin(b.h), c = Math.cos(b.h); return Math.abs(m.y - b.y - 1.5) < 3 && Math.abs(dx * s + dz * c) < b.len / 2 + 2 && Math.abs(dx * c - dz * s) < b.wid / 2 + (p.t === 2 ? 0.6 : 2.2) })) l.push({ id: p.id, n: 999 }) } if (l.length) bauK.schaden(l) } }
        // Polizei und Armee fahren nicht mehr durch Gebautes hindurch: Autos prallen ab, Panzer drücken die Wand nach kurzem Halt ein
        if (bkVersion() !== bauLeer) for (const pb of pbots) {
          if (pb.carGone || pb.kind === 'heli' || isBoat(pb.kind) || (pb.car.y ?? 0) > 60) continue; const c = pb.car, v = c.v, s = v < 0 ? -1 : 1, tank = pb.kind === 'tank', sn = Math.sin(c.h) * s, cs = Math.cos(c.h) * s, rohr = tank ? 3.2 : 0, L = pb.st.len / 2 + rohr + Math.abs(v) * dt * 2 + 0.7, y = (c.y ?? 0) + 0.9; let hit: ReturnType<typeof bkStrahl> = null
          for (const o of [0, -0.9, 0.9]) { const x = c.x + cs * o, z = c.z - sn * o, q = bkStrahl(x, y, z, x + sn * L, y, z + cs * L); if (q && q.p.t === 2) { hit = q; break } }
          if (!hit) continue; const rest = L * hit.t - pb.st.len / 2 - rohr - 0.1, zur = Math.max(tank ? -6 * dt : -9, Math.min(0, rest)); pb.car = { ...c, v: tank ? 0 : -v * 0.2, x: c.x + sn * zur, z: c.z + cs * zur }
          const k = `${pb.id}|${hit.p.id}`, seit = rammt.get(k); if (tank) { if (seit === undefined) rammt.set(k, nowT); else if (nowT - seit > 900) { rammt.delete(k); bauK.schaden([{ id: hit.p.id, n: 999 }]) } } else if (Math.abs(v) > 6 && nowT - (seit ?? -1e9) > 500) { rammt.set(k, nowT); bauK.schaden([{ id: hit.p.id, n: 30 }]) } if (rammt.size > 200) rammt.clear()
        }
        // Mit Tempo durch die Wand
        if (!foot && !ride && (Math.abs(car.v) > 13 || (eff.kind === 'tank' && Math.abs(car.v) > 2)) && car.fly <= 0) { const s = Math.sign(car.v), k = myStats.len / 2 + Math.abs(car.v) * dt * 2 + 0.6, y = (car.y ?? 0) + 0.9, q = bkStrahl(car.x, y, car.z, car.x + Math.sin(car.h) * s * k, y, car.z + Math.cos(car.h) * s * k); if (q && q.p.t === 2) { bauK.schaden([{ id: q.p.id, n: 999 }]); car = { ...car, v: car.v * (eff.kind === 'tank' ? 0.95 : 0.72), dmg: Math.min(DMG_MAX, car.dmg + (eff.kind === 'tank' ? 0 : 4)) }; camKick = 1.2 } }
      }
      let hof: ReturnType<typeof makeHof> | null = null; cleanups.push(() => hof?.dispose())
      const hofBau = () => {
        if (hof || !isCity || !rs.farm) return
        hof = makeHof({
          THREE, scene, farm: rs.farm, ich: () => { const p = foot ?? car; return { x: p.x, y: p.y ?? 0, z: p.z, h: p.h, sp: foot ? foot.sp : Math.abs(car.v), fuss: !!foot, pferd: mount?.kind === 'horse', traktor: mount?.kind === 'tractor', ok: footKo <= 0 && !rescue && !jail && !gond && (foot?.lvl ?? 0) === 0 } },
          bauer: () => rs.makeWalker('#3f6212', '#1e3a5f', 'Bauer Martin', undefined, 'zivil', 71), pose: (m, ph, sp) => poseWalker(m, ph, sp, 0, false), say, ton: (k, d) => sfx(k, d), heil: () => { if (foot) foot = { ...foot, hp: hpCfg.max } },
          lohn: () => { void raceDutyPay('medic').then((r) => { if (dead || !r.coins) return; say(`Hofarbeit geschafft: +${r.coins} Coins`); if (r.koins !== null) walletRef.current?.setBalance(r.koins) }).catch(() => undefined) },
        })
      }
      const einSt: Record<string, CarStats> = {}; let einsatzT = 0, jobTxt = ''; einsatzWagen = () => [...(einsatz?.wagen() ?? []), ...(sonder?.hindernisse() ?? []), ...(retter?.hindernisse() ?? [])]; npcSperre = (a, b) => kanteZu(a, b) || (einsatz?.zu(a, b) ?? false) || (retter?.zu(a, b) ?? false)
      /** Wasser aus Schlauch oder Werfer: in Blickrichtung, sonst waagerecht nach vorn und leicht hoch */
      const sprayAt = (ox: number, oy: number, oz: number, h: number, reach: number, power: number) => { const ray = locked || (lastPtr && performance.now() - lastPtr.t < 400) ? aimRay() : null, L = Math.hypot(1, 0.32), d = ray ? ray.direction : { x: Math.sin(h) / L, y: 0.32 / L, z: Math.cos(h) / L }; const b = retter?.wasser(ox, oy, oz, d.x, d.y, d.z, reach, power, !ray); if (b) { const l = Math.hypot(b.x - ox, b.y - oy, b.z - oz) || 1; einsatz?.wasser(ox, oy, oz, (b.x - ox) / l, (b.y - oy) / l, (b.z - oz) / l, l, power) } else einsatz?.wasser(ox, oy, oz, d.x, d.y, d.z, reach, power, !ray) }
      const sprayTruck = () => {
        const nowT = performance.now(); if (nowT - lastShot < 90) return
        lastShot = nowT
        const tall = Math.abs(car.v) < 4 ? 4.5 : 2.6
        sprayAt(car.x, (car.y ?? 0) + tall, car.z, car.h, 48, 1.6)
      }
      const sprayHose = () => {
        const nowT = performance.now(); if (!foot || nowT - lastShot < 110) return
        lastShot = nowT
        sprayAt(foot.x + Math.sin(foot.h) * 0.6, foot.y + 1.2, foot.z + Math.cos(foot.h) * 0.6, foot.h, 26, 1.7)
      }
      // Rutschstange in der Feuerwache: unten steht man neben den Löschzügen
      let alarm: { t0: number; phase: 'up' | 'slide' | 'board'; x: number; z: number } | null = null
      const poleSpot = () => pois().find((q) => q.kind === 'fire')?.spots.find((q) => q.kind === 'pole')
      const slidePole = () => {
        const sp = poleSpot(); if (!sp || !foot || alarm) return
        foot = { ...foot, x: sp.x, z: sp.z, y: foot.y, vx: 0, vy: 0, vz: 0, stun: 99 }
        alarm = { t0: performance.now(), phase: 'slide', x: sp.x, z: sp.z }
        say('Du rutschst die Stange runter …')
      }
      // Skigebiet: Seilbahn (Gondel fährt mit) sowie Ski und Mountainbike zum Leihen
      let gond: { k: number; to: SkiStation; area: number; seat?: number } | null = null, gondOut = 0
      /** Mein Platz: die anderen in derselben Gondel erkennt man daran, wo sie sich melden */
      const cabinOf = (r: Remote) => cabinAt(r.tx, r.tz, r.yy ?? 0, Date.now() - (performance.now() - r.seen) - 60)
      const gondSeat = (c: Cabin) => { const l: Array<{ id: string; seat: number }> = []; if (gond) for (const r of remotes.values()) { if (!r.wk || !fresh(r) || r.tz < 780) continue; const q = cabinOf(r); if (q && q.k === gond.k && q.area === gond.area) l.push({ id: r.id, seat: q.seat }) } if (gond) gond.seat = pickCabinSeat(gond.seat ?? null, online?.userId ?? 'x', l); return cabinSeat(c, gond?.seat ?? 0) }
      let run: SkiRun | null = null
      const skiAct = (sp: SkiSpot) => {
        const f = foot as Walker | null
        if (!f || gond || chase || rescue || alarm) return
        if (sp.kind === 'gondola') {
          const d = dockedCabin(Date.now(), sp.station, sp.area)
          if ('wait' in d) { say(`Die Gondel kommt in etwa ${d.wait} s – kurz warten.`); return }
          gond = { k: d.k, to: sp.station === 'tal' ? 'berg' : 'tal', area: sp.area }
          const c = cabinState(Date.now(), d.k, sp.area); foot = { ...f, x: c.x, z: c.z, y: cabinFloorY(c), vx: 0, vy: 0, vz: 0, stun: 99 }
          say(sp.station === 'tal' ? 'Die Seilbahn fährt zur Bergstation …' : 'Die Seilbahn fährt ins Tal …')
          return
        }
        const kind = sp.kind === 'ski' ? 'ski' : 'fully'
        car = { ...car, x: f.x, z: f.z, h: f.h, v: 0, y: f.y, vy: 0, fly: 0, lvl: 0, dmg: 0, hit: 0, steer: 0, slip: 0 }
        foot = null; if (footMesh) { scene.remove(footMesh); footMesh = null }
        setVehicle(kind, kind === 'ski' ? '#38bdf8' : '#f97316', null, undefined, false); myMesh.visible = true
        say(kind === 'ski' ? 'Ski geschnallt! Die Piste führt vom Berg ins Tal – W gibt Schub, A/D lenken, S bremst.' : 'Mountainbike geliehen! Der Trail (orange auf der Karte) führt den Berg hinunter. E springt, Leertaste macht einen Wheelie.')
      }
      // Fahrradlädle: Probefahrt – ein Leihrad (abwechselnd alle vier Bauarten) steht vor der Tür
      let testIdx = 0
      const testRide = (pi: { x: number; z: number; nx: number; nz: number }) => {
        const f = foot as Walker | null
        if (!f || chase || rescue || gond || alarm) return
        const kinds = ['rennrad', 'gravel', 'hardtail', 'fully'], cols = ['#dc2626', '#2563eb', '#16a34a', '#facc15']
        const kind = kinds[testIdx % 4], col = cols[Math.floor(testIdx / 4) % 4]; testIdx++
        const x = pi.x + pi.nx * 4, z = pi.z + pi.nz * 4
        car = { ...car, x, z, h: Math.atan2(pi.nx, pi.nz), v: 0, y: hillHeight(x, z), vy: 0, fly: 0, lvl: 0, dmg: 0, hit: 0, steer: 0, slip: 0 }
        foot = null; if (footMesh) { scene.remove(footMesh); footMesh = null }
        setVehicle(kind, col, null, undefined, false); myMesh.visible = true
        say('Probefahrt! Fahr eine Runde – zum Aussteigen X. Kaufen kannst du das Rad an der Theke.')
      }
      // Möbel zum Benutzen: Flügel (spielen), Whirlpool/Badewanne (baden), Bett (schlafen; Nacht wird übersprungen, wenn über die Hälfte schläft)
      type FSpot = { kind: 'sleep' | 'bath' | 'piano'; label: string; x: number; z: number; y: number; bld: number; fh: number; h?: number }
      let seat: (FSpot & { t0: number }) | null = null, stashSleep = false
      const furnSpotNear = (f: Walker): FSpot | null => {
        if (f.x < -1080 && inVilla(f.x, f.z)) { // Betten in der Admin-Villa: für den Admin und seine Gäste
          if (!villa?.darf() || (f.lvl ?? 0) !== 0) return null
          const b = V_MOEBEL.find((m) => m.k === 'kingbed' && Math.hypot(m.x - f.x, m.z - f.z) < 4.3 && Math.abs((m.o ? HAUS.y1 : HAUS.y0) - f.y) < 1.5); return b ? { kind: 'sleep', label: 'Im Bett schlafen (G)', x: b.x, z: b.z, y: (b.o ? HAUS.y1 : HAUS.y0) + 0.62, bld: -4242, fh: 0, h: ((b.r ?? 0) * Math.PI) / 2 } : null
        }
        if (amTurm(f.x, f.z) && f.y > 50) { const b = T_BETTEN.find((m) => Math.hypot(m.x - f.x, m.z - f.z) < 4 && Math.abs(m.y - f.y) < 1.5); return b ? { kind: 'sleep', label: 'Im Hotelbett schlafen (G)', x: b.x, z: b.z, y: b.y + 0.62, bld: -4243, fh: 0, h: ((b.r ?? 0) * Math.PI) / 2 } : null }
        const ib = buildingAt(f.x, f.z); if (!ib) return null
        const id = houseId(ib)
        const h: { furn: Furn[] } | undefined = houses.find((q) => q.bld === id) ?? otherHs.find((q) => q.bld === id) ?? botHs.find((q) => q.bld === id)
        if (!h) return null
        const fh = layoutOf(ib).fh, fl = Math.max(0, Math.floor((f.y + 0.3) / fh))
        let best: FSpot | null = null, bd = 3.2
        for (const it of h.furn) {
          if ((it.f ?? 0) !== fl) continue
          const kind = it.k === 'bed' || it.k === 'kingbed' ? 'sleep' : it.k === 'piano' ? 'piano' : it.k === 'jacuzzi' || it.k === 'bath' ? 'bath' : null
          if (!kind) continue
          const wx = ib.x + it.x, wz = ib.z + it.z, d = Math.hypot(f.x - wx, f.z - wz); if (d >= bd) continue
          const def = furnDef(it.k), base = fl * fh + (fl ? 0.06 : 0.3)
          bd = d
          best = { kind, label: kind === 'sleep' ? (houses.some((q) => q.bld === id) ? 'Bett: schlafen oder Waffen verstecken' : 'Im Bett schlafen') : kind === 'piano' ? 'Klavier spielen' : 'Im Whirlpool baden', x: wx, z: wz, y: base + (kind === 'sleep' ? (def?.h ?? 0.6) * 0.55 : kind === 'bath' ? (def?.h ?? 0.7) * 0.35 : 0), bld: id, fh }
        }
        return best
      }
      const standUp = (msg?: string) => {
        if (!seat || !foot) { seat = null; setSeatUi(null); return }
        const s0 = seat; seat = null; setSeatUi(null)
        if (s0.bld === -4243) { let x = s0.x, z = s0.z; for (let a = 0; a < 16; a++) { x = s0.x + Math.sin(a * 0.393) * 2.3; z = s0.z + Math.cos(a * 0.393) * 2.3; if (!bwPush(x, z, s0.y - 0.6, 0.4)) break } foot = { ...foot, x, z, y: s0.y - 0.6, vx: 0, vy: 0, vz: 0, stun: 0 }; if (ready) void ch?.send({ type: 'broadcast', event: 'zz', payload: { u: online?.userId, on: false, off: dayOff } }).catch(() => undefined); return }
        if (s0.bld === -4242) { let x = s0.x, z = s0.z; for (let a = 0; a < 12; a++) { x = s0.x + Math.sin(a * 0.524) * 2.4; z = s0.z + Math.cos(a * 0.524) * 2.4; if (!villaPush(x, z, HAUS.y1, 0.4)) break } foot = { ...foot, x, z, y: s0.y - 0.6, vx: 0, vy: 0, vz: 0, stun: 0 }; if (ready) void ch?.send({ type: 'broadcast', event: 'zz', payload: { u: online?.userId, on: false, off: dayOff } }).catch(() => undefined); if (msg) say(msg); return }
        const b = houseById(s0.bld), h = houses.find((q) => q.bld === s0.bld) ?? otherHs.find((q) => q.bld === s0.bld) ?? botHs.find((q) => q.bld === s0.bld)
        const rects = b && h ? furnRects(b, h.furn) : []
        let nx = s0.x, nz = s0.z
        out: for (let r = 1.4; r < 4; r += 0.6) for (let a2 = 0; a2 < 8; a2++) {
          const x = s0.x + Math.cos((a2 * Math.PI) / 4) * r, z = s0.z + Math.sin((a2 * Math.PI) / 4) * r
          if (!buildingAt(x, z)) continue
          if (rects.some((q) => x > q.x0 - 0.5 && x < q.x1 + 0.5 && z > q.z0 - 0.5 && z < q.z1 + 0.5)) continue
          nx = x; nz = z; break out
        }
        foot = { ...foot, x: nx, z: nz, y: s0.y - (s0.kind === 'sleep' ? 0 : 0) + 0.5, vx: 0, vy: 0, vz: 0, stun: 0 }
        if (ready) void ch?.send({ type: 'broadcast', event: 'zz', payload: { u: online?.userId, on: false, off: dayOff } }).catch(() => undefined)
        if (msg) say(msg)
      }
      const useFurn = (fs: FSpot) => {
        const f = foot as Walker | null
        if (!f || chase || rescue || gond || alarm) return
        if (fs.kind === 'piano') { setPianoUi(true); return }
        if (fs.kind === 'sleep' && !stashSleep && houses.some((h) => h.bld === fs.bld)) { setStashUi({ place: 'bett', sleep: () => { setStashUi(null); stashSleep = true; const n = foot && furnSpotNear(foot); if (n) useFurn(n); stashSleep = false } }); return }
        seat = { ...fs, t0: performance.now() }
        foot = { ...f, x: fs.x, z: fs.z, y: fs.y, h: fs.h ?? f.h, vx: 0, vy: 0, vz: 0, stun: 99 }
        setSeatUi(fs.kind)
        say(fs.kind === 'sleep' ? 'Du legst dich ins Bett. Schlafen mehr als die Hälfte, wird die Nacht übersprungen. G = aufstehen.' : 'Du badest im Whirlpool – Leben füllt sich auf. G = aufstehen.')
      }
      let lastZz = 0, lastSleepEval = 0
      const tickSeat = (dt: number, nowT: number) => {
        if (dayOff && !seat && nowT - lastZz > 10000) { lastZz = nowT; if (ready) void ch?.send({ type: 'broadcast', event: 'zz', payload: { u: online?.userId, on: false, off: dayOff } }).catch(() => undefined) } // neue Spieler übernehmen die vorgestellte Uhr
        if (!seat || !foot) { if (seat && !foot) { seat = null; setSeatUi(null) } return }
        const i = inp.current
        if (nowT - seat.t0 > 600 && (i.left || i.right || i.gas || i.brake)) { standUp(); return }
        foot = { ...foot, x: seat.x, z: seat.z, y: seat.y, vx: 0, vy: 0, vz: 0, stun: 99, hp: Math.min(hpCfg.max, (foot.hp ?? 1) + dt * hpCfg.max * (seat.kind === 'sleep' ? 0.08 : 0.05)) }
        myHp = foot.hp
        if (seat.kind !== 'sleep') return
        // Schlafende melden (alle 3 s); über 50 % der Spieler im Bett → Nacht überspringen
        if (nowT - lastZz > 3000) { lastZz = nowT; if (ready) void ch?.send({ type: 'broadcast', event: 'zz', payload: { u: online?.userId, on: true, off: dayOff } }).catch(() => undefined) }
        if (nowT - lastSleepEval > 800) {
          lastSleepEval = nowT
          const humans = [...remotes.values()].filter((r) => !r.rd && !r.id.startsWith('pb-') && !r.id.startsWith('pk-') && nowT - r.seen < 6000)
          const total = humans.length + 1, sleepers = humans.filter((r) => r.zz && nowT - r.zz < 8000).length + 1
          const sec = Date.now() / 1000 + dayOff, nn = silvNacht() > 0.5 ? 0 : nightness(sec)
          if (nn > 0.6 && sleepers / total > 0.5) {
            dayOff += dawnDelta(sec)
            if (ready) void ch?.send({ type: 'broadcast', event: 'zz', payload: { u: online?.userId, on: false, off: dayOff } }).catch(() => undefined)
            standUp('Guten Morgen! Mehr als die Hälfte hat geschlafen – die Nacht ist vorbei.')
          }
        }
      }
      // Scheinwerfer: nachts leuchten Lichtkegel nach vorn (eigenes Fahrzeug + die drei nächsten fremden)
      let hlAn: 0 | 1 | 2 = 0
      const tickHeadlights = () => {
        const hl = rs.headlights; if (!hl) return
        const n = dayN < 0 ? 0 : dayN
        // Abends einschalten: erst im Hintergrund übersetzen lassen, dann erst zeigen – sonst stünde das Spiel kurz still
        if (n > 0.2 && !hlAn && gfx !== 'fluessig') { hlAn = 1; hl.an(true); if (booting) hlAn = 2; else { const f = renderer.compileAsync(scene, camera); hl.an(false); void f.catch(() => undefined).then(() => { if (!dead && hlAn === 1) { hlAn = 2; hl.an(true) } }) } } else if ((n < 0.15 || gfx === 'fluessig') && hlAn === 2) { hlAn = 0; hl.an(false) }
        if (n <= 0.25) { hl.update(0, []); return }
        const items: Array<{ x: number; y: number; z: number; h: number }> = []
        const motor = (k: string) => !isBicycle(k) && k !== 'ski' && !isBoat(k)
        if (!foot && myMesh.visible && motor(eff.kind)) items.push({ x: myMesh.position.x, y: myMesh.position.y, z: myMesh.position.z, h: myMesh.rotation.y })
        const o = foot ?? car
        const others = [...remotes.values()].filter((r) => r.mesh?.visible && !r.wk && !r.rd && motor(r.kind) && Math.hypot(r.mesh.position.x - o.x, r.mesh.position.z - o.z) < 160)
          .sort((a, b) => Math.hypot(a.mesh!.position.x - o.x, a.mesh!.position.z - o.z) - Math.hypot(b.mesh!.position.x - o.x, b.mesh!.position.z - o.z)).slice(0, 3 - items.length)
        for (const r of others) items.push({ x: r.mesh!.position.x, y: r.mesh!.position.y, z: r.mesh!.position.z, h: r.mesh!.rotation.y })
        hl.update(n, items)
      }
      const tickGond = () => {
        if (!gond && foot && footKo <= 0 && !rescue && !alarm && !planeOn && foot.z > 880) {
          // einfach hineinlaufen: Kabine mit offener Tür nimmt mich mit
          const w = cabinWalkIn(foot.x, foot.z, foot.y, Date.now())
          if (!w) gondOut = 0
          else if (!gondOut) { gond = { k: w.k, to: w.st === 'tal' ? 'berg' : 'tal', area: w.area }; say(w.st === 'tal' ? 'Eingestiegen – die Gondel fährt zur Bergstation.' : 'Eingestiegen – die Gondel fährt ins Tal.') }
        }
        if (!gond || !foot) { if (gond && !foot) gond = null; return }
        const now = Date.now(), c = cabinState(now, gond.k, gond.area)
        const dock = c.docked
        if (dock === gond.to) {
          const st = stationPos(dock, gond.area), ax = axisOf(gond.area), sg = dock === 'tal' ? 1 : -1
          // aussteigen, sobald die Kabine hinter der Seilscheibe ist: man steht neben ihr auf dem Bahnsteig
          const rx = c.x - st.x, rz = c.z - st.z
          if ((rx * ax.ex + rz * ax.ez) * sg > -2) { const s = gondSeat(c); foot = { ...foot, x: s.x, z: s.z, y: cabinFloorY(c), vx: 0, vy: 0, vz: 0, stun: 0.2 }; return }
          const k = (SKI.loopR + 2.7) / (Math.hypot(rx, rz) || 1), ox = st.x + rx * k, oz = st.z + rz * k
          foot = { ...foot, x: ox, z: oz, y: hillHeight(ox, oz) + 0.5, vx: 0, vy: 0, vz: 0, stun: 0 }
          gond = null; gondOut = 1; say(dock === 'berg' ? 'Bergstation erreicht. Ski anziehen oder Mountainbike leihen und talwärts!' : 'Talstation erreicht.')
          return
        }
        { const s = gondSeat(c); foot = { ...foot, x: s.x, z: s.z, y: cabinFloorY(c), vx: 0, vy: 0, vz: 0, stun: 99 } }
      }
      // Eisenbahn, Straßenbahn, U-Bahn: einsteigen (mitfahren) oder auf einen fahrenden Zug springen (Dach)
      let trn: { line: string; k: number; car: number; mode: 'in' | 'roof'; px: number; pz: number; /** Platz im Wagen (längs, quer), Richtung des Wagens, Fahrtrichtung */ al: number; la: number; ph: number; dir: 1 | -1; ziel: number | null; gesagt: number } | null = null
      const lineById = (id: string) => LINES.find((q) => q.id === id) ?? LINES[0]
      const trainAct = (sp: TransitSpot) => {
        const f = foot as Walker | null
        if (!f || trn || gond || rescue || alarm || footKo > 0) return
        if (chase && sp.kind === 'board') { say('Während der Polizeijagd fährt dich keine Bahn. Auf einen fahrenden Zug springen geht.'); return }
        const l = lineById(sp.line), st = trainAt(l, sp.train, Date.now()), c = carPose(l, st, sp.car), n = { line: l.id, k: sp.train, car: sp.car, px: c.x, pz: c.z, ph: c.h, dir: st.dir, ziel: null, gesagt: st.stop ?? -1 }
        if (sp.kind === 'board') {
          const dx = f.x - c.x, dz = f.z - c.z, al = l.lift < 0 ? 0 : Math.round((dx * Math.sin(c.h) + dz * Math.cos(c.h)) / 4) * 4, p = imWagen(l, sp.car, Math.max(-4, Math.min(4, al)), 0)
          trn = { ...n, mode: 'in', ...p }; foot = { ...f, vx: 0, vy: 0, vz: 0, stun: 99 }; sfx('open'); rearOff()
          say(`Eingestiegen. Du kannst durch den Zug laufen. ${finePointer ? 'X' : 'Aussteigen'} geht, wenn die Türen offen sind.`)
        } else {
          trn = { ...n, mode: 'roof', al: 0, la: 0 }
          foot = { ...f, x: c.x, z: c.z, y: roofY(l, c) + 0.05, vx: 0, vy: 0, vz: 0, stun: 0 }
          say('Du bist auf den Zug gesprungen! Mit X springst du wieder ab.')
        }
      }
      const trainLeave = () => {
        if (!trn || !foot) { trn = null; return }
        const l = lineById(trn.line), st = trainAt(l, trn.k, Date.now()), c = carPose(l, st, trn.car)
        if (trn.mode === 'roof') { trn = null; foot = { ...foot, vx: Math.sin(c.h) * st.v, vz: Math.cos(c.h) * st.v, stun: 0 }; say('Abgesprungen.'); return }
        if (st.stop === null || st.auf < 0.35) { say('Die Türen sind zu. Warte, bis der Zug hält.'); return }
        const h = fahrplan(l, trn.k, Date.now(), 1)[0], sp = stationSpot(l, st.stop, h?.g ?? seiten(l, st.stop)[0]), gy = hillHeight(sp.x, sp.z), e = l.lift < 0 ? 0 : Math.max(-20, Math.min(20, (foot.x - sp.x) * Math.sin(sp.h) + (foot.z - sp.z) * Math.cos(sp.h)))
        const x = sp.x + Math.sin(sp.h) * e, z = sp.z + Math.cos(sp.h) * e
        trn = null; foot = { ...foot, x, z, y: gy + (l.lift < 0 ? 0 : PLATFORM.h), h: Math.atan2(x - c.x, z - c.z), vx: 0, vy: 0, vz: 0, stun: 0, sp: 0 }
        say(`Ausgestiegen: ${l.stations[st.stop].name}.`)
      }
      const zugUi0 = { k: '', at: 0 }, zeigZug = (nowT: number) => {
        if (nowT - zugUi0.at < 220) return; zugUi0.at = nowT; let u: ZugUi | null = null
        if (trn?.mode === 'in') { const l = lineById(trn.line), t = Date.now(), st = trainAt(l, trn.k, t), p = fahrplan(l, trn.k, t, l.stations.length), da = new Set<number>(), hs = p.filter((q) => !da.has(q.station) && !!da.add(q.station)); u = { name: l.name, nach: l.stations[st.stop === null ? (st.dir > 0 ? l.stations.length - 1 : 0) : p[0]?.nach ?? 0].name, steht: st.stop !== null, tempo: Math.round((st.v * 3.6) / 5) * 5, ziel: trn.ziel, halte: hs.map((q) => ({ i: q.station, name: l.stations[q.station].name, zeit: q.in <= 0 ? 'jetzt' : dauer(q.in > 20 ? Math.round(q.in / 5) * 5 : q.in) })) } }
        const k = u ? JSON.stringify(u) : ''; if (k !== zugUi0.k) { zugUi0.k = k; setZugUi(u) }
      }
      zugZiel.current = (i) => { if (trn) trn.ziel = i }
      const tickTrain = (dt: number) => {
        zeigZug(performance.now()); tickZuege(dt)
        if (!trn || !foot || footKo > 0) { trn = null; return }
        const l = lineById(trn.line), t = Date.now(), st = trainAt(l, trn.k, t)
        // Der Zug wendet: vorn und hinten tauschen die Plätze, ich bleibe stehen
        if (st.dir !== trn.dir) { trn.dir = st.dir; trn.car = l.cars - 1 - trn.car; trn.al = -trn.al; trn.la = -trn.la; trn.ph = carPose(l, st, trn.car).h }
        if (st.wrack !== undefined) { const c = carPose(l, st, trn.car), s = trn.car % 2 ? -1 : 1; trn = null; foot = { ...foot, x: c.x + Math.cos(c.h) * 5 * s, z: c.z - Math.sin(c.h) * 5 * s, y: hillHeight(c.x, c.z) + 1.2, vx: Math.cos(c.h) * 6 * s, vz: -Math.sin(c.h) * 6 * s, vy: 5, stun: 0.9, inv: 0 }; hurtByShot(45, true, true); say('Der Zug ist entgleist! Du wurdest hinausgeschleudert.'); return }
        const c = carPose(l, st, trn.car)
        if (trn.mode === 'in') {
          const m = inp.current, j = joyRef.current, dz = (v: number) => (Math.abs(v) < 0.15 ? 0 : v), vor = Math.max(-1, Math.min(1, (m.gas ? 1 : 0) - (m.brake ? 1 : 0) + dz(j.y))), quer = (m.right ? 1 : 0) - (m.left ? 1 : 0)
          const h = foot.h + wrapA(c.h - trn.ph) - (locked ? 0 : (quer + dz(j.x)) * 2.4 * dt), r = h - c.h, v = runRef.current ? 3.6 : 2.2, sv = locked ? quer : 0; trn.ph = c.h
          const p = imWagen(l, trn.car, trn.al + (Math.cos(r) * vor + Math.sin(r) * sv) * v * dt, trn.la + (Math.sin(r) * vor - Math.cos(r) * sv) * v * dt), geht = Math.min(1, Math.hypot(vor, sv)); if (p.car !== trn.car) sfx('pick'); trn.car = p.car; trn.al = p.al; trn.la = p.la
          const q = carPose(l, st, trn.car), sn = Math.sin(q.h), cs = Math.cos(q.h)
          foot = { ...foot, x: q.x + sn * p.al + cs * p.la, z: q.z + cs * p.al - sn * p.la, y: q.y + 0.09, h, vx: 0, vy: 0, vz: 0, stun: 99, sp: geht * v, ph: foot.ph + geht * v * dt * 1.8, inv: 0.3 }
          if (st.stop === null && trn.gesagt !== st.next && st.rest < 14) { trn.gesagt = st.next; sfx('ring', 25); say(`Nächster Halt: ${l.stations[st.next].name}.`) }
          if (st.stop !== null && st.stop === trn.ziel && st.auf > 0.95) trainLeave()
          return
        }
        const nx = foot.x + (c.x - trn.px), nz = foot.z + (c.z - trn.pz); trn.px = c.x; trn.pz = c.z
        const sx = Math.sin(c.h), cz = Math.cos(c.h), along = (nx - c.x) * sx + (nz - c.z) * cz, lat = (nx - c.x) * cz - (nz - c.z) * sx, ry = roofY(l, c)
        if (Math.abs(along) > CAR_LEN / 2 || Math.abs(lat) > 1.3) { trn = null; foot = { ...foot, x: nx, z: nz, vx: sx * st.v, vz: cz * st.v }; return }
        const land = foot.y < ry + 0.3 && foot.vy <= 0
        foot = { ...foot, x: nx, z: nz, y: land ? ry : foot.y, vy: land ? 0 : foot.vy }
      }
      // ── Züge abschießen: Lebenspunkte je Zug, dann entgleist er bei allen Spielern an derselben Stelle ──
      const ZUG_HP = 300, zugHp = new Map<string, number>(), zugSoll = new Map<string, number>(), zugSah = new Set<string>(), zugMein: Array<{ l: string; k: number; t: number; sag: number }> = []; let zugRauch = 0, zugNetz = 0
      const sendZug = (p: Record<string, unknown>) => { if (online && ready) void ch?.send({ type: 'broadcast', event: 'zg', payload: { ...p, u: online.userId } }).catch(() => undefined) }
      const zugTreffer = (id: string, k: number, n: number) => {
        const key = `${id}:${k}`, t = Date.now(); if (zugWeg(id, k, t)) return
        const alt = zugHp.get(key) ?? ZUG_HP, hp = alt - n; if (alt === ZUG_HP && !noStar()) { addStar(1); say('Du schießt auf einen Zug!') } zugHp.set(key, hp); zugSoll.set(key, (zugSoll.get(key) ?? 0) + n)
        if (hp <= 0 && zugBruch(id, k, t)) { zugHp.delete(key); zugSoll.delete(key); zugMein.push({ l: id, k, t, sag: performance.now() + 6000 }); sendZug({ a: 'bruch', l: id, k, t }); if (!noStar()) addStar(1); say(`${lineById(id).name} abgeschossen! In ${Math.round(WRACK_S / 30) * 30} Sekunden sind die Gleise wieder frei.`) }
      }
      /** Trefferpunkte aller Züge in der Nähe */
      const zugZiele = (): Array<{ x: number; y: number; z: number; r: number; id: string; k: number }> => { const p = foot ?? car, o: Array<{ x: number; y: number; z: number; r: number; id: string; k: number }> = []; if ((p.x > -300 && p.z > -300 && p.z < 230) || (p.lvl ?? 0) < 0) return o; for (const b of trainBoxes(Date.now())) if (!b.wrack && Math.abs(b.x - p.x) < 550 && Math.abs(b.z - p.z) < 550) for (const a of [-4.6, 0, 4.6]) o.push({ x: b.x + Math.sin(b.h) * a, y: b.y + 2.2, z: b.z + Math.cos(b.h) * a, r: 2, id: b.id, k: b.k }); return o }
      const zugDruck = (x: number, y: number, z: number, r: number, n: number) => { const da = new Set<string>(); for (const q of zugZiele()) { const key = `${q.id}:${q.k}`; if (!da.has(key) && Math.hypot(q.x - x, q.y - y, q.z - z) < r + 2) { da.add(key); zugTreffer(q.id, q.k, n) } } }
      onZug = (p) => {
        const id = String(p.l ?? ''), k = Number(p.k), t = Date.now(); if (!LINES.some((l) => l.id === id) || !Number.isInteger(k)) return
        if (p.a === 'bruch' && typeof p.t === 'number' && p.t <= t + 4000 && t - p.t < WRACK_S * 1000) { zugBruch(id, k, p.t); zugHp.delete(`${id}:${k}`) }
        else if (p.a === 'hit' && typeof p.n === 'number' && p.n > 0) { const key = `${id}:${k}`; zugHp.set(key, Math.max(1, (zugHp.get(key) ?? ZUG_HP) - Math.min(200, p.n))) }
      }
      const tickZuege = (dt: number) => {
        const nowT = performance.now(), t = Date.now(), me = foot ?? car
        if (nowT - zugNetz > 700) { zugNetz = nowT; for (const [key, n] of zugSoll) { const [l, k] = key.split(':'); sendZug({ a: 'hit', l, k: Number(k), n: Math.round(n) }) } zugSoll.clear(); for (const q of zugMein) if (nowT > q.sag) { q.sag = nowT + 9000; sendZug({ a: 'bruch', l: q.l, k: q.k, t: q.t }) } while (zugMein[0] && t - zugMein[0].t > WRACK_S * 1000) zugMein.shift() }
        zugRauch -= dt; const rauch = zugRauch <= 0; if (rauch) zugRauch = 0.12
        for (const w of wracke(t)) {
          const key = `${w.l.id}:${w.k}:${w.t0}`, st = trainAt(w.l, w.k, t)
          if (!zugSah.has(key)) { zugSah.add(key); if (t - w.t0 < 4000) for (let j = 0; j < w.l.cars; j++) window.setTimeout(() => { if (dead) return; const c = carPose(w.l, trainAt(w.l, w.k, Date.now()), j); if (Math.hypot(c.x - me.x, c.z - me.z) < 900) blastAt(c.x, c.y + 1.5, c.z, undefined, 1.5) }, j * 420) }
          if (rauch) for (let j = 0; j < w.l.cars; j++) { const c = carPose(w.l, st, j); if (Math.hypot(c.x - me.x, c.z - me.z) > 320) continue; const a = (Math.random() - 0.5) * 11, x = c.x + Math.sin(c.h) * a, z = c.z + Math.cos(c.h) * a; if ((st.wrack ?? 0) < 60) fx.emit('fire', x, c.y + 1.2, z, 0, 2.4, 0, 0.8); fx.emit('smoke', x, c.y + 2.4, z, 0, 3, 0, 1.6); if ((st.wrack ?? 9) < 2.4) boom.sparks(x, hillHeight(x, z) + 0.4, z, 0, 3, 0, 5) }
        }
        if (rauch) for (const [key, hp] of zugHp) if (hp < ZUG_HP * 0.55) { const [id, k] = key.split(':'), l = lineById(id), c = carPose(l, trainAt(l, Number(k), t), 1); if (Math.hypot(c.x - me.x, c.z - me.z) < 300) fx.emit('smoke', c.x, c.y + 3, c.z, 0, 2.5, 0, 1.2) }
      }
      const tickAlarm = (nowT: number) => {
        if (!alarm || !foot) { if (alarm && !foot) alarm = null; return }
        const t = (nowT - alarm.t0) / 1000
        if (alarm.phase === 'up') { if (t > 2.2) { alarm.phase = 'slide'; alarm.t0 = nowT } return }
        if (alarm.phase === 'slide') {
          const k = Math.min(1, t / 1.1)
          foot = { ...foot, x: alarm.x, z: alarm.z, y: 5.05 * (1 - k * k), vx: 0, vy: 0, vz: 0, stun: 99 }
          if (k >= 1) {
            const sl = FIRE.slots[0]
            foot = { ...foot, x: sl.x - 4, z: sl.z + 2.5, y: 0, stun: 0 }
            alarm.phase = 'board'; alarm.t0 = nowT
            if (!parked.some((q) => q.kind === 'firetruck' && Math.hypot(q.car.x - sl.x, q.car.z - sl.z) < 8)) mkParked({ ...startCar(track, 0), x: sl.x, z: sl.z, h: sl.h, v: 0 }, 'firetruck', '#dc2626', statsFor('firetruck', 150), 150, undefined, false)
          }
          return
        }
        if (t > 0.5) alarm = null
      }
      // Löschzüge stehen in der Halle der Feuerwache und kommen nach einer Weile wieder
      let lastTruckCheck = 0
      const keepTrucks = (nowT: number) => {
        if (!isCity || nowT - lastTruckCheck < 4000) return
        lastTruckCheck = nowT; keepAmb(); fetchTrucks(nowT)
        for (const sl of FIRE.slots.slice(0, 2)) {
          const busy = parked.some((q) => q.kind === 'firetruck' && Math.hypot(q.car.x - sl.x, q.car.z - sl.z) < 6) || (eff.kind === 'firetruck' && !foot && Math.hypot(car.x - sl.x, car.z - sl.z) < 6)
          if (busy) continue
          if (Math.hypot((foot ?? car).x - sl.x, (foot ?? car).z - sl.z) < 25) continue
          if (parked.filter((q) => q.kind === 'firetruck').length >= 3) break
          mkParked({ ...startCar(track, 0), x: sl.x, z: sl.z, h: sl.h, v: 0 }, 'firetruck', '#dc2626', statsFor('firetruck', 150), 150, undefined, false)
        }
      }
      /** Sanitäter im Dienst finden immer einen Krankenwagen vor dem Krankenhaus */
      const keepAmb = () => { if (dutyRef.current !== 'm' || eff.kind === 'ambulance' && !foot) return; const sl = HOSPITAL.slots[0]; if (parked.some((q) => q.kind === 'ambulance') || Math.hypot((foot ?? car).x - sl.x, (foot ?? car).z - sl.z) < 7) return; mkParked({ ...startCar(track, 0), x: sl.x, z: sl.z, h: sl.h, v: 0 }, 'ambulance', '#f8fafc', statsFor('ambulance', 170), 170, undefined, false) }
      /** Abgestellte Löschzüge, bei denen niemand mehr ist, holt die Wache zurück (nie, wenn man hinschaut) */
      const leftTruck = new WeakMap<object, number>()
      const fetchTrucks = (nowT: number) => {
        for (const q of parked) {
          if (q.kind !== 'firetruck' || FIRE.slots.some((sl) => Math.hypot(q.car.x - sl.x, q.car.z - sl.z) < 6)) continue
          const me1 = foot ?? car; if (Math.hypot(me1.x - q.car.x, me1.z - q.car.z) < 130 || einsatz?.im()) { leftTruck.delete(q); continue }
          const since = leftTruck.get(q); if (since === undefined) { leftTruck.set(q, nowT); continue } if (nowT - since < 15000) continue
          scene.remove(q.mesh); parked = parked.filter((o) => o !== q); return
        }
      }
      /** Slalom: startet von selbst, sobald man mit Ski oben auf der Piste steht */
      const bestRun = (a: number): number => { try { return Number(localStorage.getItem(`vt-ski-${a}`)) || 0 } catch { return 0 } }
      const tickRunSki = (nowT: number) => {
        if (foot || eff.kind !== 'ski') { run = null; return }
        if (!run) { const a = AREAS.findIndex((A) => Math.hypot(car.x - A.piste[2][0], car.z - A.piste[2][1]) < 22); if (a >= 0 && car.v > 2) { run = startRun(a, car.x, car.z, nowT); say(`Slalom! ${skiGates(a).length} Tore bis ins Ziel, jedes verpasste kostet ${GATE_PENALTY} s.${bestRun(a) ? ` Bestzeit: ${bestRun(a).toFixed(1)} s` : ''}`) } return }
        const r = tickRun(run, car.x, car.z); if (!r) { run = null; say('Piste verlassen – Slalom abgebrochen.'); return }
        run = r.r; const n = skiGates(run.a).length
        if (r.ev === 'gate') say(`Tor ${run.next}/${n} ✓ · ${runTime(run, nowT).toFixed(1)} s`); else if (r.ev === 'miss') say(`Tor ${run.next}/${n} verpasst (+${GATE_PENALTY} s)`)
        else if (r.ev === 'finish') { const t = runTime(run, nowT), b = bestRun(run.a), rec = run.hit > n / 2 && (!b || t < b); if (rec) try { localStorage.setItem(`vt-ski-${run.a}`, t.toFixed(1)) } catch { /* egal */ } say(`Ziel! ${t.toFixed(1)} s mit ${run.hit}/${n} Toren.${rec ? ' Neue Bestzeit! 🏆' : b ? ` Bestzeit: ${b.toFixed(1)} s` : ''}`); skiDone = run.miss; run = null }
      }
      const tickFire = (dt: number, nowT: number) => {
        if (rs.wetterFx) { const s = Date.now() / 1000; rs.wetterFx.tick(s, camera.position, foot ? foot.y : car.y ?? 0)
          if (snowW.gewitter > 0.1 || blitzH) { const b = blitzAt(s), h = b && b.alt < 0.5 ? Math.max(0, 1 - b.alt / 0.12) + 0.8 * Math.max(0, 1 - Math.abs(b.alt - 0.22) / 0.1) : 0; if (h !== blitzH) { blitzH = h; rs.setWetter(snowW, wetterFrei ? h : h * 0.3) } rs.wetterFx.blitz(b?.nr ?? 0, b?.a ?? 0, b?.d ?? 1, wetterFrei ? h : 0, camera.position); if (b && b.nr !== donnerNr && b.alt < 1) { donnerNr = b.nr; donnerD = b.d; donnerAt = nowT + (b.d / 340) * 1000 } }
          if (donnerAt && nowT > donnerAt) { donnerAt = 0; sfx('donner', donnerD / 30) } }
        rs.snow?.tick(nowT); rs.farm?.tick(Date.now() / 1000, dt, camera.position); if (hof) hof.tick(dt, Date.now() / 1000); else hofBau(); if (meer) meer.tick(dt, Date.now() / 1000 % 86400); else meerBau(); if (wjagd) wjagd.tick(dt, nowT); else if (stars > 0) wasserBau(); rs.fluss?.tick(dt, Date.now() / 1000 % 86400, camera.position.x, camera.position.z); { const s = Date.now() / 1000 % 86400; if (insel) insel.tick(dt, s, camera.position); else neuBau(); bauS?.tick(dt, s); tickDellen(dt); villa?.tick(dt, s); if (nowT - schrankSah > 700 && foot && Math.hypot(foot.x + 1091, foot.z - 149) < 25) { schrankSah = nowT; if (schrankAuf && Math.hypot(foot.x + 1088, foot.z - 146.5) > 4) schrankAuf = false; zeigSchrank() }; kern?.tick(dt, s); if (gangS) gangS.tick(dt, s); else gangBau(); if (silv) silv.tick(dt, camera, !!foot && (silvKnopf.current || shootKey.current || (locked && fireHold))); else silvBau(); if (einkaufRef.current) einkaufRef.current.tick(dt); else einkaufBau(); if (mine) mine.tick(dt, s); else if (insel) neuMine(); if (grube) grube.tick(dt); else neuGrube(); tickVAutos(nowT); tickPAutos(nowT); tickBau(dt, nowT); tickBw(dt, s, nowT); if (foot && kern?.aktiv() && footKo <= 0 && foot.hp > 0) foot = { ...foot, hp: Math.min(hpCfg.max, foot.hp + KRAFT.heilung * dt) } } if (nowT - menschAt > 180) { menschAt = nowT; tickMenschen(THREE, camera.position, tablet || gfxRef.current === 'fluessig', Math.min(1, camera.fov / 66)) } tickTJets(nowT); tickBordHeli(nowT); tickTauch(); rs.marine?.fx.tick(dt, Date.now() / 1000 % 86400, camera.position); mountTick(); keepTrucks(nowT); tickAlarm(nowT); tickGond(); tickRunSki(nowT); tickTrain(dt); tickSeat(dt, nowT); spaceAllRef.current(dt, nowT); tickHeadlights()
        einsatz?.tick(dt); retter?.tick(dt, nowT); if (sonder?.im()) { if (jail || rescue || chase) sonder.stop(); else sonder.tick(dt) } if (nowT - einsatzT > 400) { einsatzT = nowT; const u = sonder?.ui() ?? retter?.ui() ?? einsatz?.ui() ?? ((q) => (q ? { ...q, frei: true } : null))(hof?.ui() ?? meer?.ui() ?? insel?.ui() ?? bauS?.ui() ?? kern?.ui() ?? mine?.ui() ?? grube?.ui() ?? gangS?.ui() ?? burg?.ui() ?? lkw?.ui() ?? null), k = JSON.stringify(u); setEinsatzUi((o) => (JSON.stringify(o) === k ? o : u)); const j = einsatz?.jetzt(), t = j ? `${TITEL[j.art]}, ${streetAt(j.x, j.z) ?? 'Stadt'}` : ''; if (t !== jobTxt) { jobTxt = t; setDutyState({ job: t }) } }
        // eigener Löschzug: Leiter hoch, wenn er am Brand steht
        if (eff.kind === 'firetruck' && !foot) { const e = einsatz?.jetzt(), near = e?.art === 'kueche' && Math.hypot(e.x - car.x, e.z - car.z) < 30 && Math.abs(car.v) < 1 && einsatz!.im(), k = (myMesh.userData.ladK as number | undefined) ?? 0, nk = near ? Math.min(1, k + dt / 3) : Math.max(0, k - dt / 2); myMesh.userData.ladK = nk; setFireLadder(myMesh, nk, e ? wrapA(Math.atan2(e.b ? e.b.x - car.x : 0, e.b ? e.b.z - car.z : 1) - car.h) : 0) }
      }
      const toggleDuty = (kind: 'p' | 'm' | 'f') => {
        if (chase || rescue) return
        const on = dutyRef.current === kind
        dutyRef.current = on ? '' : kind; setDutyUi(dutyRef.current); setDutyState({ cur: dutyRef.current }); if (foot) makeFootMesh()
        say(on ? 'Du bist nicht mehr im Dienst.' : kind === 'p' ? 'Du bist jetzt Polizist! Bei Bankraub, Autodiebstahl und Waffenkammer-Einbruch wirst du zur Wache gebracht – dafür gibt es Coins.' : kind === 'f' ? 'Du bist jetzt Feuerwehrmann! Bei einem Einsatz kommt der Alarm: Annehmen, Löschzug holen, losfahren. Zu Fuß löschst du mit dem Schlauch (F).' : 'Du bist jetzt Sanitäter! Wenn jemand stirbt, wirst du mit dem Krankenwagen losgeschickt – dafür gibt es Coins.')
      }
      setDutyState({ cur: '', job: '', set: (d) => { if (chase || rescue || jail) { say('Das geht gerade nicht.'); return } if (d === '' ? dutyRef.current : d !== dutyRef.current) toggleDuty((d || dutyRef.current) as 'p' | 'm' | 'f') } }); setDutyState({ sniper: lsGet('vt-sniper', '') === '1', start: (k) => { if (RETTER_JOBS.some((q) => q.k === k)) { if (retterStart(k as RetterJob)) hubShut.current(); return } if (chase || rescue || jail || einsatz?.im() || retter?.im()) { say(einsatz?.im() ? 'Du bist schon in einem Einsatz.' : 'Das geht gerade nicht.'); return } if (dutyRef.current !== 'p') toggleDuty('p'); if (sonder?.start(k as Auftrag)) hubShut.current() } }); cleanups.push(() => setDutyState({ cur: '', job: '', set: undefined, start: undefined }))
      // Wegweiser: berechnet den Weg über die Straßen, gezeigt wird er neben dem Tacho und als Linie auf der kleinen Karte (keine Striche mehr auf der Straße)
      let routeTgt: { x: number; z: number } | null = null, routeAt = 0, routePts: Pt[] = [], navDeg = 0
      let dashKey = ''
      const setRoute = (t: { x: number; z: number } | null) => { if (t && routeTgt && t.x === routeTgt.x && t.z === routeTgt.z) return; routeTgt = t; routeAt = 0; if (!t) routePts = [] }
      /** Luftlinie statt Straßen: im Flug, auf dem Wasser und weit draußen */
      const asCrow = () => { const p = foot ?? car; return !!planeOn || (!!foot && (ironOn || holeOn) && hoverOn()) || (!foot && (vehKind() === 'heli' || isBoat(vehKind()))) || Math.max(Math.abs(p.x), Math.abs(p.z)) > CITY.half + 60 }
      const navUiNow = (): NavUi | null => {
        const T = routeTgt; if (!T || !isCity || jail || rescue || (foot && buildingAt(foot.x, foot.z))) return null
        const rv = meer?.navVon(), p = rv ?? foot ?? car, h = rv ? rv.h : foot ? foot.h + (egoNow() ? 0 : footOrbit) : car.h, air0 = !!rv || asCrow(), d = Math.hypot(T.x - p.x, T.z - p.z)
        const g = air0 ? null : guide([[p.x, p.z], ...routePts.slice(1)], h), want = (((g ? g.ang : -wrapA(Math.atan2(T.x - p.x, T.z - p.z) - h)) * 180) / Math.PI)
        let q = (want - navDeg) % 360; if (q > 180) q -= 360; if (q < -180) q += 360; navDeg += q // kurzer Weg, damit der Pfeil nie einmal ganz herum dreht
        return { deg: Math.round(navDeg / 3) * 3, turn: g ? g.turn : 'luft', at: g ? Math.round(g.at / 5) * 5 : 0, total: g ? Math.round(g.total / 5) * 5 : rv ? Math.round(d) : Math.round(d / 5) * 5, street: folge ? `Live: ${folge.name}` : streetAt(p.x, p.z) ?? '' }
      }
      /** eigenes Ziel von der großen Karte (bleibt, bis man ankommt oder es löscht) */
      let userNav: { x: number; z: number } | null = null
      /** Live verfolgen: das Ziel fährt mit (Mitspieler, Geldtransporter oder Zug) */
      let folge: { id: string; name: string } | null = null
      const folgeOrt = (id: string): { x: number; z: number; name: string } | null => { if (id === 'cv') { if (!cvLive()) return null; const q = cvPose(0); return { x: q.x, z: q.z, name: 'Geldtransporter' } } if (id === 'cvn') return { x: SCHIFFE.traeger.x, z: SCHIFFE.traeger.z, name: 'Flugzeugträger' }; const z = zugOrt(id); if (z) return z; const r = remotes.get(id); return r && performance.now() - r.seen < 9000 && !(r.hd && !adminRef.current) ? { x: r.x, z: r.z, name: r.name } : null }
      folgeRef.current = (id) => { const q = id ? folgeOrt(id) : null; if (!q || !id) { const war = !!folge; folge = null; navSetRef.current(null); if (war) say('Verfolgung beendet.'); return } folge = { id, name: q.name }; userNav = { x: q.x, z: q.z }; navPt.current = userNav; setRoute(userNav); say(`Du verfolgst live: ${q.name}. Der Pfeil am Tacho zeigt immer zu ${id === 'cv' ? 'ihm' : id.startsWith('zug:') ? 'dem Zug' : q.name}.`) }
      const tickFolge = () => { if (!folge) return; const q = folgeOrt(folge.id); if (!q) { say(`${folge.name} ist nicht mehr auf der Karte.`); folge = null; userNav = null; navPt.current = null; setRoute(null); return } if (!userNav || Math.hypot(q.x - userNav.x, q.z - userNav.z) > 3) { userNav = { x: q.x, z: q.z }; navPt.current = userNav } }
      navSetRef.current = (t) => { folge = null; userNav = t; navPt.current = t; setRoute(t); if (t) say('Ziel gesetzt – der Pfeil am Tacho zeigt den Weg.') }
      let qOrte: QuestOrt[] | null = null
      bigDataRef.current = () => {
        const me = foot ?? car, now0 = performance.now()
        const players: BigMapData['players'] = []
        for (const r of remotes.values()) { if (now0 - r.seen > 5000 || r.id.startsWith('pk-') || r.id.startsWith('pb-') || r.id.startsWith('sw-') || r.id.startsWith('bot-') || r.id.endsWith('w') || r.kind === 'swatman') continue; if (r.hd && !adminRef.current) continue; players.push({ id: r.id, x: r.x, z: r.z, name: r.name, color: playerColor(r.id, r.ad) }) }
        if (gold.got.size >= 150) goldCoins().forEach((c, i) => { if (!gold.got.has(i)) players.push({ id: `muenze${i}`, x: c.x, z: c.z, name: '', color: '#ffd23f' }) })
        if (cvLive()) { const q = cvPose(0); players.push({ id: 'cv', x: q.x, z: q.z, name: '💰 Geldtransporter', color: '#facc15' }) }
        if (isCity) players.push({ id: 'cvn', x: SCHIFFE.traeger.x, z: SCHIFFE.traeger.z, name: 'Flugzeugträger', color: '#64748b' })
        const za = questTarget(); qOrte ??= questOrte(QUESTS, { place: placeOf, poi: (k) => { const p = pois().find((q) => q.kind === k); return p ? { x: p.x, z: p.z, name: p.name } : null }, ski: AREAS[0].tal })
        return { me: { x: me.x, z: me.z, h: me.h }, players, folge: folge?.id ?? null, nav: navPt.current, route: routeTgt ? routePts : [], quests: qOrte, aktiv: quest ? { id: quest.id, ...(za ?? qOrte.find((q) => q.ids.includes(quest!.id)) ?? { x: me.x, z: me.z }) } : null }
      }
      const updateRoute = (nowT: number) => {
        if (!routeTgt || nowT - routeAt < 1000) return
        routeAt = nowT
        const src = foot ?? car, P = CITY.pitch, T = routeTgt
        routePts = asCrow() ? [[src.x, src.z], [T.x, T.z]] : streetRoute(src.x, src.z, T.x, T.z, P, 6)
      }
      // Sanitäter-Einsatz (Spieler): zum Krankenhaus teleportiert, im Krankenwagen zum Patienten, dann zurück
      let mission: { victim: string; phase: 'drive' | 'back'; t0: number } | null = null
      let lastDuty = 0
      const endMission = () => { mission = null; setRoute(null) }
      const tickDuty = (nowT: number) => {
        updateRoute(nowT)
        if (nowT - lastDuty < 500) return
        lastDuty = nowT
        { const armed = !ride && ((!foot && (eff.kind === 'heli' || (eff.kind === 'quad' && loadoutRef.current.weapon === 'rocket'))) || (!!foot && ironOn)); setLockShow((o) => (o === armed ? o : armed)) }
        { const mineNow = !!rescue, oth = adminRef.current ? [...remotes.values()].find((x) => x.dn && !gangS?.patient(x.id) && fresh(x) && Math.hypot(x.x - (foot ?? car).x, x.z - (foot ?? car).z) < 90) : undefined
          setReviveUi((o) => (o.mine === mineNow && o.other?.id === oth?.id ? o : { ...o, mine: mineNow, other: oth ? { id: oth.id, name: oth.name } : null })) }
        tickFolge()
        // Polizist im Dienst: Weg zum nächsten Gangster
        if (chase && !chase.over && myRole === 'cop' && dutyRef.current === 'p') {
          let best: Remote | null = null
          for (const bd of chase.bandits) { const rr = remotes.get(bd); if (rr && fresh(rr) && !chase.got.has(bd) && (!best || Math.hypot(rr.x - car.x, rr.z - car.z) < Math.hypot(best.x - car.x, best.z - car.z))) best = rr }
          setRoute(best ? { x: best.x, z: best.z } : chase.from === online?.userId ? null : null)
        } else if (sonder?.im()) setRoute(sonder.ziel()); else if (retter?.im()) setRoute(retter.ziel()); else if (einsatz?.im()) setRoute(einsatz.ziel()); else if (hof?.im()) setRoute(hof.ziel()); else if (meer?.im()) setRoute(meer.ziel()); else if (insel?.im()) setRoute(insel.ziel()); else if (bauS?.im()) setRoute(bauS.ziel()); else if (gangS?.im()) setRoute(gangS.ziel()); else if (mine?.im()) setRoute(mine.ziel()); else if (!mission && !rescue) setRoute(autoNav())
        pilotTick()
        if (userNav && !folge) { const me1 = foot ?? car; if (Math.hypot(me1.x - userNav.x, me1.z - userNav.z) < 18) { userNav = null; navPt.current = null; setRoute(null); say('Ziel erreicht!') } }
        if (!online || dutyRef.current !== 'm' || chase || rescue || einsatz?.im()) { if (mission && dutyRef.current !== 'm') endMission(); return }
        if (!mission) {
          const v = [...remotes.values()].find((x) => x.dn && !x.dc && !gangS?.patient(x.id) && fresh(x) && !x.id.startsWith('pb-') && !x.id.startsWith('pk-'))
          if (!v) return
          mission = { victim: v.id, phase: 'drive', t0: nowT }
          if (ready) void ch?.send({ type: 'broadcast', event: 'mc', payload: { to: v.id, by: online.userId } }).catch(() => undefined)
          say(`${v.name} braucht Hilfe! Hol den Krankenwagen am Krankenhaus und fahr hin (Pfeil am Tacho).`)
          return
        }
        const v = remotes.get(mission.victim)
        if (!v || !fresh(v) || !v.dn || nowT - mission.t0 > 200000) { say('Der Einsatz ist beendet.'); endMission(); return }
        if (mission.phase === 'drive') {
          const mit = !foot && (eff.kind === 'ambulance' || eff.kind === 'heli'), kl = HOSPITAL.slots[0]; setRoute(mit ? { x: v.x, z: v.z } : { x: kl.x, z: kl.z })
          if (mit && Math.hypot(v.x - car.x, v.z - car.z) < 10 && Math.abs(car.v) < 10 && (car.y ?? 0) < 5) {
            if (ready) void ch?.send({ type: 'broadcast', event: 'mp', payload: { to: v.id, by: online.userId } }).catch(() => undefined)
            mission.phase = 'back'; say('Patient aufgeladen! Bring ihn zum Krankenhaus.')
          }
        } else {
          setRoute({ x: hospLot.x, z: hospLot.z })
          if (inHospGrounds(car.x, car.z) && (car.y ?? 0) < 6) {
            if (ready) void ch?.send({ type: 'broadcast', event: 'mh', payload: { to: v.id } }).catch(() => undefined)
            void raceDutyPay('medic').then((r) => { if (dead || !r.coins) return; say(`Einsatz abgeschlossen: +${r.coins} Coins`); if (r.koins !== null) walletRef.current?.setBalance(r.koins) }).catch(() => undefined)
            endMission()
          }
        }
      }
      /** Stehende Autos in der Nähe der Figur: fest und begehbar (carSolid.ts). Zweiräder, Panzer und Hubschrauber zählen nicht. */
      const stands = (v: number) => Math.abs(v) < 0.8
      const solidNow = (w: Walker) => {
        const l: SolidCar[] = []
        const add = (c: { x: number; z: number; h: number; v: number; y?: number; lvl?: number }, kind: string, mesh: import('three').Group | null | undefined) => {
          if (!mesh?.visible || !stands(c.v) || (c.lvl ?? 0) !== 0 || Math.abs(c.x - w.x) > 11 || Math.abs(c.z - w.z) > 11 || Math.abs((c.y ?? 0) - w.y) > 5 || isBike(kind) || isBicycle(kind) || isBoat(kind) || ['heli', 'tank', 'ski', 'horse', 'swatman'].includes(kind)) return
          const u = mesh.userData as { len?: number; wid?: number; kind0?: string }, d = kindDims(kind), hw = (u.wid ?? d.wid) / 2, hl = (u.len ?? d.len) / 2; l.push({ x: c.x, y: c.y ?? 0, z: c.z, h: c.h, hw, hl, top: carTopOf(THREE, `${kind}|${u.kind0 ?? ''}|${hw.toFixed(2)}|${hl.toFixed(2)}`, mesh, hw, hl) })
        }
        if (isCity && (w.lvl ?? 0) === 0 && w.y < 300) {
          for (const p of parked) add(p.car, p.kind, p.mesh); for (const n of npcs) add(n.car, n.kind, n.mesh); for (const p of patrols) if (p.sleep <= 0) add(p.car, 'streife', p.mesh); for (const q of einsatzWagen()) add(q, q.kind, q.mesh); for (const q of wracks()) add({ x: q.x, y: q.y - 0.14, z: q.z, h: q.h, v: 0 }, q.kind, q.mesh); for (const p of pbots) if (!p.carGone) add(p.car, p.kind, p.mesh)
          for (const r of remotes.values()) if (!r.wk && !r.rd && r.mesh && fresh(r)) add({ x: r.x, z: r.z, h: r.h, v: r.v, y: r.yy, lvl: r.lv }, r.kind, r.mesh)
        }
        setSolidCars(l, true)
      }
      const respawnAfterDeath = () => { if (isCity) hospitalRespawn('Dein Auto ist explodiert – du wachst im Krankenhaus auf.'); else { car = startCar(track, 0); myHp = hpCfg.max; prevV = 0; prevDmg = 0; burnT = 0; myMesh.visible = true; say('Dein Auto ist explodiert – du bekommst ein neues.') } }
      /** Autohaus: gekaufte Autos im Hof abholen, höchstens 2 in 10 Minuten (mit Autoschlüssel-Paket 5). Woanders gibt es keine Autos – laufen oder eines klauen. */
      const dealerP = pois().find((q) => q.kind === 'cars'), PICK_MS = 600000
      const pickTimes = (): number[] => { try { return (JSON.parse(localStorage.getItem('vt-race-pickups') ?? '[]') as number[]).filter((t) => Date.now() - t < PICK_MS && t <= Date.now()) } catch { return [] } }
      const atDealer = () => !!foot && !!dealerP?.spots.some((q) => q.kind === 'cars' && Math.hypot(q.x - foot!.x, q.z - foot!.z) < q.r + 1.5)
      const spawnCar = (o?: RaceCarOption) => {
        if (!isCity || rescue || !dealerP) return
        if (!atDealer()) { say('Deine Autos bekommst du nur im Autohaus (A auf der Karte).'); return }
        const cap = adminRef.current ? 50 : Date.now() < perkRef.current.until ? 5 : 2, l = pickTimes()
        if (l.length >= cap) { say(`Du hast schon ${l.length} Autos geholt. Das nächste gibt es in ${Math.ceil((PICK_MS - (Date.now() - l[0])) / 60000)} Min – oder klau dir eins.`); return }
        for (let k = 0; k < 7; k++) {
          const x = dealerP.b.x + [0, 6, -6, 12, -12, 18, -18][k], z = dealerP.b.z - dealerP.b.d / 2 - 11
          if ([...parked.map((q) => q.car), ...[...remotes.values()].filter((q) => fresh(q))].some((q) => Math.hypot(q.x - x, q.z - z) < 5)) continue
          const kd = o?.kind ?? me.kind, mine = !o || o.id === me.id, cid = o?.id ?? me.id ?? '', col = mine ? own.color : o!.color, tp = o ? o.top : userTop, up = mine ? own.up : o!.up
          const np = mkParked({ ...startCar(track, 0), x, z, h: Math.PI, v: 0, lvl: 0, y: 0 }, kd, col, statsFor(kd, tp, up), tp, up, false); np.cid = cid; np.ug = cid ? getGlow(cid) : ''
          try { localStorage.setItem('vt-race-pickups', JSON.stringify([...l, Date.now()])) } catch { /* egal */ }
          setPick(false); say(`Dein Auto steht vor dem Autohaus. Noch ${Math.max(0, cap - l.length - 1)} in den nächsten 10 Minuten.`); return
        }
        say('Der Hof ist voll – fahr erst ein Auto weg.')
      }
      onClaim = (id) => {
        parkWeg(id)
        const r = remotes.get(id)
        if (r) { if (r.mesh) scene.remove(r.mesh); remotes.delete(id) }
        const p = parked.find((q) => pkId(q) === id)
        if (p) { scene.remove(p.mesh); parked = parked.filter((q) => q !== p) }
      }
      spawnRef.current = (o, nth) => { if (!atDealer()) { setPick(false); say('Autos gibt es im Autohaus (A auf der Karte) – oder du klaust dir eins.'); return } if (nth) { const b = bestFirst(garageRef.current)[nth - 1]; if (b) spawnCar(b) } else if (o) spawnCar(o); else if (garageRef.current.length) setPick(true); else say('Du hast noch kein Auto gekauft. Autos kaufst du im Menü unter „Kaufen“.') }
      /** Schritt zu Fuß: laufen, Autos treffen mich, Leben, K.O. und Wiederkehr */
      let bauTaste = false
      const tickFoot = (dt: number, nowT: number) => {
        let w = foot
        if (!w) return
        if (rkSeat >= 0) return
        if (rescue) { tickRescue(dt, nowT); return }
        if (drown) { tickDrown(dt, nowT); return }
        if (tickRear(dt)) return
        if (tickJack(dt)) return
        if (tickBoard(dt)) return
        if (crawl && tickCrawl(dt)) return
        swimTick(dt, nowT)
        if (liftTick(dt, nowT)) return
        if (garageTick(dt)) return
        if (planeTick(dt)) return
        if (chute && foot) { chuteT += dt; if (foot.vy < -6) { foot = { ...foot, vy: -6 }; w = foot } else if (chuteT > 1.5 && foot.vy > -0.6) { chute.parent?.remove(chute); chute = null; say('Gelandet.') } }
        if (footKo > 0) {
          footKo -= dt
          w = stepWalker(w, { fwd: false, back: false, left: false, right: false }, dt)
          if (footKo <= 0) { w = newWalker(0, 0, 0); w.inv = 2; say('Du bist wieder auf den Beinen.') }
          foot = w
          return
        }
        if (gangS?.liegt()) { // verletzt am Boden: warten, bis jemand aus der Gang hilft
          const s = gangS.getragen() ? w : stepWalker(w, { fwd: false, back: false, left: false, right: false }, dt); foot = { ...s, hp: Math.max(1, s.hp), stun: 1, inv: 1, sp: 0, vx: 0, vz: 0, vy: gangS.getragen() ? 0 : s.vy, sw: false, dv: false }; punchReq.current = false; return
        }
        if (planeOn && (footKo > 0 || w.hp <= 0)) { const was = planeOn; dropPlane(); if (was === SHIP_KIND) shipRespawn() }
        if (planeOn !== autoPlane) { autoPlane = planeOn; auto = null; autoMenu = false; autoSync() }
        const m = inp.current
        const suitBusy = ironOn && !suitReady(footMesh); if (silv?.belegt() || silv?.haendeVoll()) punchReq.current = false; if (grube?.im() && punchReq.current) { punchReq.current = false; grubePunch = true }
        if (suitBusy) w = stepWalker(w, { fwd: false, back: false, left: false, right: false, run: false }, dt)
        else if (planeOn) { w = flyStep(w, dt); if (!planeOn) { foot = w; if (w.hp <= 0) hospitalRespawn('Dein Flugzeug ist abgestürzt – du wachst im Krankenhaus auf.'); return } }
        else if (insel?.lenkt() || bauS?.lenkt() || kern?.lenkt() || mine?.lenkt() || silv?.steht()) { punchReq.current = false; w = { ...w, sp: 0, sw: false, dv: false, vx: 0, vy: 0, vz: 0, stun: 0, inv: Math.max(0, w.inv - dt) } }
        else if (meer?.lenkt()) { if (punchReq.current) { punchReq.current = false; meerFeuer = true } w = { ...w, sp: 0, sw: false, dv: false, vx: 0, vy: 0, vz: 0, stun: Math.max(0, w.stun - dt), inv: Math.max(0, w.inv - dt) } }
        else if (drv) w = driveStep(w, dt)
        else if (ironOn && !suitBusy && w.lvl === -4 && (w.y > groundAt(w.x, w.z, w.y, -4) + 0.3 || m.fly || m.jump)) {
          // Fluganzug in der Erzgrube
          const r = grubeFlug(w, hover, { fwd: Math.max(-1, Math.min(1, (m.gas ? 1 : 0) - (m.brake ? 1 : 0) + (Math.abs(joyRef.current.y) > 0.2 ? joyRef.current.y : 0))), turn: Math.max(-1, Math.min(1, (m.left ? 1 : 0) - (m.right ? 1 : 0) - joyTurnCurve(joyRef.current.x))), lift: (m.fly || m.jump ? 1 : 0) - (heliDown.current ? 1 : 0), fast: runRef.current, top: (x, z, y) => (x > GR.x0 ? bkTop(x, z, y) : -Infinity), push: (x, z, y) => (x > GR.x0 ? bkPush(x, z, y) : null) }, dt)
          hover = { ...hover, ...r.v }; w = { ...w, ...r.p, vx: 0, vy: 0, vz: 0, kl: 0, lvl: r.raus ? 0 : -4, sp: Math.hypot(r.v.vx, r.v.vz), stun: Math.max(0, w.stun - dt), inv: Math.max(0, w.inv - dt) }
        }
        else if ((holeOn || ironOn) && (w.lvl ?? 0) === 0 && (adminRef.current || ironGrantRef.current) && (w.y > groundAt(w.x, w.z, w.y, 0) + 0.3 || m.fly || m.jump)) {
          // Fluganzug: schwebt, beschleunigt weich, legt sich in die Kurve; am Boden läuft man ganz normal
          const up = (m.fly || m.jump ? 1 : 0) - (heliDown.current ? 1 : 0), fast = runRef.current, gy = groundAt(w.x, w.z, w.y, 0)
          const lv = lochVoraus(w, hover.vx || Math.sin(w.h), hover.vz || Math.cos(w.h)), inR = !!ruineBei(w.x, w.z) && w.y < (ruineBei(w.x, w.z)?.h ?? 0), eng = inR ? 13 : lv ? Math.max(11, lv.d * 2.1) : 1e9 // vor und in kaputten Häusern langsamer
          const r = hoverStep(w, { fwd: Math.max(-1, Math.min(1, (m.gas ? 1 : 0) - (m.brake ? 1 : 0) + (Math.abs(joyRef.current.y) > 0.2 ? joyRef.current.y : 0))), turn: Math.max(-1, Math.min(1, (m.left ? 1 : 0) - (m.right ? 1 : 0) - joyTurnCurve(joyRef.current.x))) * 1.5, lift: up }, dt, { speed: Math.min(eng, fast ? IRON.boost * (w.y > 150 ? 2.2 : 1.25) : IRON.fly), climb: (inR ? 0.45 : 1) * IRON.climb * (fast && w.y > 150 ? 5 : up < 0 ? Math.min(1.6, 0.35 + (w.y - gy) * 0.08) : 1.25), ceil: SPACE_CEIL })
          if (ruinen.size) { const v = Math.hypot(r.s.vx, r.s.vz); if (v > eng) { const k = Math.max(eng / v, 1 - dt * 9); r.p.x = w.x + (r.p.x - w.x) * k; r.p.z = w.z + (r.p.z - w.z) * k; r.s.vx *= k; r.s.vz *= k }
            if (lv && v > 2 && !up) { const e = Math.min(1, dt * 3), q = Math.max(-1, Math.min(1, lv.quer)) * e; r.p.y += Math.max(-1.2, Math.min(1.2, lv.dy)) * e * 1.6; r.p.x += (r.s.vz / v) * q; r.p.z -= (r.s.vx / v) * q } // hilft beim Einfädeln
            const f = hausFlug(w, r.p); if (f.stoss) { const k = Math.max(0, Math.min(1, Math.hypot(f.p.x - w.x, f.p.z - w.z) / Math.max(0.001, v * dt))); r.s.vx *= k; r.s.vz *= k; if (Math.abs(f.p.y - r.p.y) > 0.01) r.s.vy = 0 } r.p = f.p }
          hover = r.s; if (ironOn && imMund(r.p.x, r.p.y, r.p.z) && r.p.x > GR.x0 - 1) { w = { ...w, lvl: -4 }; r.p.y = Math.min(r.p.y, 2.9) } w = { ...w, ...r.p, vx: 0, vy: 0, vz: 0, sp: Math.hypot(hover.vx, hover.vz), stun: Math.max(0, w.stun - dt), inv: Math.max(0, w.inv - dt) }
        }
        else if (wing) {
          // Wingsuit: gleiten, an Häusern abprallen, kurz über dem Boden den Schirm öffnen
          const j = joyRef.current, a = (v: number) => (Math.abs(v) < 0.15 ? 0 : v), nase = Math.max(-1, Math.min(1, (m.brake ? 1 : 0) - (m.gas ? 1 : 0) - a(j.y) + (locked ? Math.max(-1, Math.min(1, (lookPitch + 0.12) * 1.6)) : 0))), dreh = Math.max(-1, Math.min(1, (m.left ? 1 : 0) - (m.right ? 1 : 0) - joyTurnCurve(j.x)))
          const r = wingStep(wing, w.h, { nase, dreh }, dt), nx = w.x + r.dx, ny = w.y + r.dy, nz = w.z + r.dz, l = Math.hypot(r.dx, r.dy, r.dz) || 1, wand = shotHit(w.x, w.y + 0.6, w.z, nx + (r.dx / l) * 1.2, ny + 0.6 + (r.dy / l) * 1.2, nz + (r.dz / l) * 1.2), boden = Math.max(hillH(nx, nz), roofH(nx, nz) < ny + 2 ? roofH(nx, nz) : 0, groundAt(nx, nz, ny, 0)); wing = r.s; punchReq.current = false
          if (wand.t < Infinity && !wand.ground) { w = { ...w, vx: 0, vz: 0, vy: -3, hp: Math.max(1, w.hp - Math.round(wing.v * 0.7)), sp: 0 }; lastRegenHit = nowT; noteHurt('sonst'); sfx('punch'); camKick = 3; wingLand(); openChute(); say('Autsch! Du bist gegen ein Hindernis geflogen. Der Notschirm ist offen.') }
          else { w = { ...w, x: nx, y: Math.max(boden, ny), z: nz, h: r.h, vx: 0, vz: 0, vy: 0, auf: 0, sp: wing.v, stun: Math.max(0, w.stun - dt), inv: Math.max(0, w.inv - dt) }; if (m.jump || m.fly || ny - boden < WING.schirm) { const v = Math.min(9, wing.v * 0.3); w = { ...w, vx: Math.sin(w.h) * v, vz: Math.cos(w.h) * v, vy: -6, sp: v }; wingLand(); openChute(); sfx('open'); say('Fallschirm offen! Lenk zum Landeplatz.') } }
        }
        else if (trick) w = stepWalker(w, { fwd: trick.go, back: false, left: false, right: false }, dt)
        else { if (w.sw && punchReq.current) { punchReq.current = false; diveT = 0.9; riseOn = false } solidNow(w); const w8 = w; w = stepWalker(w, { dive: w.sw ? (m.jump || riseOn ? 1 : diveKey || diveT > 0 ? -1 : 0) : undefined, look: w.sw ? lookPitch : undefined, fwd: m.gas || joyRef.current.y > 0.3, back: (m.brake && !m.jump) || joyRef.current.y < -0.3, left: m.left && (!locked || mount?.kind === 'horse'), right: m.right && (!locked || mount?.kind === 'horse'), side: mount?.kind === 'horse' ? 0 : locked ? (m.right ? 1 : 0) - (m.left ? 1 : 0) : swipeRef.current && Math.abs(joyRef.current.x) > 0.2 ? joyRef.current.x : 0, turn: swipeRef.current ? 0 : joyTurnCurve(joyRef.current.x) * joyTurnRef.current * 2 * (scoped() ? scopeF / 40 : 1), pace: gangS?.traegt() ? 0.62 : silv?.haendeVoll() ? silv.langsam() : scoped() ? 0.4 : w.sw && meer?.tauchzeug() ? 1.9 : 1, run: !scoped() && ((m.fly && !ironOn && !holeOn) || runRef.current || joyRef.current.y > 0.85), jump: m.jump, duck: duckt && !mount && w.lvl !== -4, kletter: w.lvl === -4 ? (m.jump ? 1 : kletterAb.current || (finePointer && runRef.current) ? -1 : 0) : 0 }, dt); blockCars(false); w = hausTuer(w8, w)
          if (duckt && (m.jump || (runRef.current && joyRef.current.y > 0.85) || w.sw || mount)) setzDuck(false) // springen und schwimmen: aufstehen
          // Sturz aus großer Höhe
          const sturz = !mount && !w.sw && (w.lvl ?? 0) === 0 && w.y < SPACE_Y - 100 ? Math.round(fallSchaden(w.auf ?? 0) * (kern?.aktiv() ? KRAFT.schaden : 1)) : 0
          if (sturz > 0) { w = { ...w, hp: Math.max(0, w.hp - sturz), stun: Math.max(w.stun, Math.min(1.1, sturz / 45)) }; lastRegenHit = nowT; noteHurt('sonst'); sfx('punch'); camKick = Math.min(4, sturz / 14); if (w.hp > 0) say(sturz > 45 ? 'Autsch! Das war viel zu hoch.' : 'Autsch! Harte Landung.') } }
        if (!planeOn && !(ironOn || holeOn)) hover = newHover()
        if (wingTrag && !wing && !chute && !planeOn && !ironOn && !holeOn && !drv && !mount && !turm?.faehrt() && (w.lvl ?? 0) === 0 && !w.sw && w.vy < -4 && w.y < 900 && w.y - Math.max(groundAt(w.x, w.z, w.y, 0), hillH(w.x, w.z)) > WING.schirm + 12) { wing = newWing(w.sp); say('Du fliegst! Vor = stürzen, zurück = abfangen, Leertaste = Fallschirm.') }
        if (!drv && !planeOn) {
          const solid = (q: { x: number; y: number; z: number } | undefined, r: number) => { if (!q || Math.abs(q.y - w!.y) > 2.5) return; const dx = w!.x - q.x, dz = w!.z - q.z, d = Math.hypot(dx, dz); if (d < r && d > 0.01) w = { ...w!, x: q.x + (dx / d) * r, z: q.z + (dz / d) * r } }
          if (w.y > SPACE_Y) solid(spaceFx?.rovers[planetId(w)]?.position, 2.3); else { solid(rs.farm?.tractor.position, 1.9); for (const pp of parkedPlanes) if (pp.kind !== SHIP_KIND) solid(pp, pp.kind === PLANE_BIT.airliner ? 3 : 2) }
        }
        if (ironOn) {
          const gy = groundAt(w.x, w.z, w.y, w.lvl === -4 ? -4 : 0)
          if (!suitBusy && w.y > gy + 0.6) for (let i = 0; i < 2; i++) fx.emit('fire', w.x + (Math.random() - 0.5) * 0.4, w.y + 0.05, w.z + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 2, -7 - Math.random() * 3, (Math.random() - 0.5) * 2, 0.35)
        }
        const hitBy = (cx: number, cz: number, ch: number, cv: number, len: number, wid: number, cy: number, id = '', name = '') => {
          const r = carHit(w!, { x: cx, z: cz, h: ch, v: cv, len, wid, y: cy })
          if (r) { w = r; lastRegenHit = nowT; noteHurt('auto', id, name) }
        }
        for (const b of botList) hitBy(b.car.x, b.car.z, b.car.h, b.car.v, b.st.len, b.st.wid, b.car.y ?? 0)
        for (const pb of pbots) if (!pb.carGone && pb.kind !== 'heli' && pb.kind !== 'tank' && !stands(pb.car.v) && Math.abs((pb.car.y ?? 0) - w.y) < 1.2 && Math.abs(pb.car.x - w.x) < 6 && Math.abs(pb.car.z - w.z) < 6) { const q = obbPush({ x: pb.car.x, z: pb.car.z, h: pb.car.h, hw: pb.st.wid / 2, hl: pb.st.len / 2 }, w.x, w.z, 0.35); if (q) w = { ...w, x: q.x, z: q.z } } // Polizeiautos schieben einen höchstens zur Seite
        for (const n of npcs) hitBy(n.car.x, n.car.z, n.car.h, n.car.v, n.st.len, n.st.wid, 0, npcId(n))
        for (const c of cvCars()) if (w.y < 2.4 && Math.abs(c.x - w.x) < 9 && Math.abs(c.z - w.z) < 9) { const q = obbPush({ x: c.x, z: c.z, h: c.h, hw: PART_SIZE[c.p].wid / 2, hl: PART_SIZE[c.p].len / 2 }, w.x, w.z, 0.35); if (q) w = { ...w, x: q.x, z: q.z } }
        // stehende Armee-Fahrzeuge und Panzer sind fest
        if (w.y < 2.4) { const solid = (o: Obb) => { const q = obbPush(o, w!.x, w!.z, 0.35); if (q) w = { ...w!, x: q.x, z: q.z } }; if (Math.abs(w.x - ARMY.cx) < 60 && Math.abs(w.z - ARMY.cz) < 60) ARMY.vehicles.forEach((_, i) => { if (!armyGone.has(i)) solid(armyBox(i)) }); for (const pb of pbots) if (pb.kind === 'tank' && !pb.carGone) solid({ x: pb.car.x, z: pb.car.z, h: pb.car.h, hw: 1.85, hl: 3.65 }); for (const q of parked) if (q.kind === 'tank') solid({ x: q.car.x, z: q.car.z, h: q.car.h, hw: 1.85, hl: 3.65 }) }
        if (!trn && (w.x < -830 || w.z < -820 || w.z > 730)) for (const tb of trainBoxes(Date.now())) hitBy(tb.x, tb.z, tb.h, tb.v, tb.len, tb.wid, tb.y)
        for (const p of parked) hitBy(p.car.x, p.car.z, p.car.h, p.car.v, p.st.len, p.st.wid, p.car.y ?? 0)
        for (const r of remotes.values()) { if (r.wk || r.rd || nowT - r.seen > 2000) continue; const rd = kindDims(r.kind); hitBy(r.x, r.z, r.h, r.v, rd.len, rd.wid, r.yy ?? 0, r.id, r.name ?? '') }
        const kk = !!kern?.aktiv(); footConfig.speed = (Date.now() < perkRef.current.speed ? 1.4 : 1) * (kk ? KRAFT.tempo : 1)
        footConfig.jump = (Date.now() < perkRef.current.jump ? 1.35 : 1) * (kk ? KRAFT.sprung : 1)
        { const gv = isCity && w.y > SPACE_Y ? gravityAt(w.x, w.y, w.z) : { g: 24, jumpH: 0 }; footConfig.grav = gv.g; footConfig.jumpH = gv.jumpH }
        hpCfg.armor = (Date.now() < perkRef.current.armor ? 0.5 : 1) * (gearRef.current.vest ? 0.55 : 1) * (gearRef.current.helmet ? 0.85 : 1) * (kskOn ? (loadoutRef.current.items.includes('armor') ? 0.28 : 0.4) : 1) * (kern?.aktiv() ? KRAFT.schaden : 1)
        // Q schlägt immer, F schießt – nur im Anzug, im Flugzeug und mit dem Löschschlauch tun beide dasselbe
        const bauAn = bauK.an; if (bauAn) { if (punchReq.current) { punchReq.current = false; bauK.halten(true); bauK.halten(false) } if (shootKey.current !== bauTaste) { bauTaste = shootKey.current; bauK.halten(bauTaste) } }
        if (punchReq.current && !gunNow() && (pistolArmed() || hoseReady())) { punchReq.current = false; fireGun('pistol', false, true) }
        if (jetOn()) { const dn = shootKey.current; if ((dn && !shootWas) || punchReq.current) { punchReq.current = false; dropMissile() } shootWas = dn }
        else { const g = gunNow(), dn = shootKey.current && !bauAn; if (dn && (g || pistolArmed() || hoseReady())) { if (!shootWas || !g || GUNS[g].auto) fireGun('pistol', false, !locked); shootWas = true } else if (dn) { if (!shootWas) punchReq.current = true; shootWas = true } else shootWas = false; if (g && fireHold && GUNS[g].auto) fireGun('pistol') }
        if (punchReq.current) {
          punchReq.current = false
          if (nowT - lastPunch > STRIKE_MS + 20 && w.stun <= 0) {
            combo = nowT - lastPunch < 1500 ? combo + 1 : 0
            lastPunch = nowT; punchN++; sfx('swing'); if (kern?.schlag()) { druck(w.x, w.y + 0.6, w.z, true, false); camKick = 1 } if (footMesh) footMesh.userData.punchKind = strikeWith() === 'baton' ? 4 : gunNow() ? 3 : [0, 1, 2, 3][combo % 4]
            let tgt: Remote | null = null, bd = 2.6
            for (const r of remotes.values()) {
              if (!r.wk || r.rd || nowT - r.seen > 2000 || r.id.endsWith('w') || Math.abs((r.yy ?? 0) - w.y) > 2) continue
              const dx = r.x - w.x, dz = r.z - w.z, d = Math.hypot(dx, dz)
              if (d > bd) continue
              let da = Math.atan2(dx, dz) - w.h; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2
              if (Math.abs(da) < 1.2) { tgt = r; bd = d }
            }
            // Polizisten und SWAT-Männer (laufen bei mir als Bots): ein Schlag schaltet sie aus
            let hitBot = false, quietHit = false
            const w0 = w!
            for (const pb of [...pbots]) {
              const near = (x: number, z: number, y: number) => { const dx = x - w0.x, dz = z - w0.z; if (Math.hypot(dx, dz) > 2.6 || Math.abs(y - w0.y) > 2) return false; let da = Math.atan2(dx, dz) - w0.h; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; return Math.abs(da) < 1.2 }
              if (pb.w && near(pb.w.x, pb.w.z, pb.w.y)) { killCop(pb, strikeWith() === 'baton'); quietHit = strikeWith() === 'baton'; hitBot = true; break }
              const mn = (pb.men ?? []).find((m) => near(m.w.x, m.w.z, m.w.y))
              if (mn) { killMan(pb, mn); if (strikeWith() !== 'baton') addStar(1); hitBot = true; break }
            }
            if (!hitBot) { const sq = soldiers.find((q) => q.dead <= 0 && Math.hypot(q.w.x - w0.x, q.w.z - w0.z) < 2.4 && Math.abs(q.w.y - w0.y) < 2); if (sq) { killSoldier(sq); hitBot = true } }
            if (!hitBot && cs && casP && guards) { const c = csPos(w0), t = guards.targets(cs, c.u, c.v).filter((q) => Math.hypot(q.x - w0.x, q.z - w0.z) < 2.5 && Math.abs(wrapA(Math.atan2(q.x - w0.x, q.z - w0.z) - w0.h)) < 1.2)[0]; if (t) { hitBot = true; if (guards.calm(t.i) || guards.hit(t.i, strikeWith() === 'baton' ? 12 : 6)) csDown(t.i); else say('Treffer! Noch einmal!') } }
            if (!hitBot && gangS?.faust(w0.x, w0.z, w0.h, strikeWith() === 'baton' ? 40 : 22)) hitBot = true; const amRitter = !hitBot && !!burg?.faust(w0.x, w0.z, w0.h, strikeWith() === 'baton' ? 40 : 22)
            if (!hitBot && museum?.faust(w0.x, w0.z, w0.h, strikeWith() === 'baton' ? 12 : 6)) hitBot = true
            if (!hitBot && punchPed(w0, strikeWith() === 'baton' ? 22 : 8)) hitBot = true
            if (!hitBot && alienPunchRef.current(w0.x, w0.y, w0.z, w0.h, strikeWith() === 'baton' ? 22 : 8)) hitBot = true
            if (!hitBot && !tgt) { const bq = bkStrahl(w0.x, w0.y + 1.1, w0.z, w0.x + Math.sin(w0.h) * 2, w0.y + 1.1, w0.z + Math.cos(w0.h) * 2) ?? bkStrahl(w0.x + Math.sin(w0.h) * 0.8, w0.y + 1.6, w0.z + Math.cos(w0.h) * 0.8, w0.x + Math.sin(w0.h) * 1.4, w0.y - 0.4, w0.z + Math.cos(w0.h) * 1.4); if (bq) { bauK.schaden([{ id: bq.p.id, n: strikeWith() === 'baton' ? 60 : 40 }]); sfx('punch') } }
            lootAct(w0, true)
            if (hitBot || tgt || amRitter) sfx('punch')
            if (hitBot && !quietHit && !(cs && casP && Math.hypot(w0.x - casP.b.x, w0.z - casP.b.z) < 60)) say('Treffer – er geht zu Boden!')
            else if (tgt && ready) { void (markHit(tgt.id), ch)?.send({ type: 'broadcast', event: 'pn', payload: { u: online?.userId, to: tgt.id, dx: Math.sin(w.h), dz: Math.cos(w.h), d: strikeWith() === 'baton' ? 22 : 8 } }).catch(() => undefined); say(strikeWith() === 'baton' ? `Schlagstock auf ${tgt.name}!` : `Schlag auf ${tgt.name}!`) }
            
            if (nearFacade(w.x + Math.sin(w.h) * 1.2, w.z + Math.cos(w.h) * 1.2, 4)) smashAt(w.x + Math.sin(w.h) * 1.5, w.z + Math.cos(w.h) * 1.5)
            w = { ...w, ph: w.ph + 2 }
          }
        }
        if (pedHurt > 0) { w = { ...w, hp: Math.max(0, w.hp - pedHurt * hpCfg.armor), stun: ruck(w.stun, 0.2) }; pedHurt = 0; lastRegenHit = nowT }
        if (w.hp <= 0 && gangS?.faellt()) { if (foot) foot = { ...foot, hp: Math.max(1, foot.hp) }; return }
        if (w.hp <= 0) { hospitalRespawn('Du bist gestorben – du wachst im Krankenhaus auf.'); return }
        else if (w.hp < hpCfg.max && w.stun <= 0 && nowT - lastRegenHit > 6000) w = { ...w, hp: Math.min(hpCfg.max, w.hp + 2 * dt) }
        foot = w
      }
      /** Geparkte/ausrollende Autos weiterrollen lassen */
      const tickParked = (dt: number) => {
        if (footMesh && !!footMesh.userData.bt && !haveBaton() && !(myMask() & 4)) makeFootMesh(); if (footMesh && !footMesh.userData.bt && haveBaton()) { addBaton(THREE, footMesh); footMesh.userData.gr = -1 }
        if (footMesh && (footMesh.userData.gr ?? 0) !== myMask()) addGear(THREE, footMesh, myMask())
        tickBank()
        tickLook(dt)
        if (zoomKey.current) { zoomKey.current = false; if (isSniper(gunNow()) && foot) zoomAn(!zoomOn); else if (gunNow() && foot) aimHold = !aimHold }
        // Waffe gewechselt, eingestiegen, umgefallen: Das Fernrohr geht immer von selbst weg
        if (zoomOn && (!foot || !isSniper(gunNow()) || footKo > 0 || !!rescue || !!jack || !!board || !!rear)) zoomAn(false)
        if (zoomOn) { if (zoomRichtung.current) scopeBy(Math.exp(-zoomRichtung.current * dt * 1.7)); scopeF = Math.exp(Math.log(scopeF) + (Math.log(scopeZ) - Math.log(scopeF)) * Math.min(1, dt * 16)) } if (aimHold && !locked && foot && !gunNow()) aimHold = false
        { const o = aimHold && egoOn && !!foot && !!gunNow() ? '0' : ''; if (xhair.current && xhair.current.style.opacity !== o) xhair.current.style.opacity = o }
        tickPatrols(dt); if (isCity) { tickQuests(dt); tickWheelieCops(dt) }
        tickNpcs(dt)
        tickPeds(dt, performance.now())
        keepBoats(performance.now()); lakeEjectAll(performance.now())
        tickStars(performance.now()); tickWanted(dt); tickHeist(dt)
        tickSoldiers(dt)
        tickRockets(dt)
        if (isCity) tickFire(dt, performance.now())
        tickIronBots(dt)
        tickAir(dt)
        tickHole(dt)
        tickHoleBeams(dt)
        tickKskBots(dt)
        tickArmyBase(performance.now())
        tickTracers(dt)
        tickDuty(performance.now())
        for (const p of parked) {
          // auf einem Schiffsdeck: stehen bleiben (stepCar kennt nur das Gelände und zieht alles ins Wasser)
          if (p === bordHeli) continue
          if (p.car.x > 830 && !isBoat(p.kind) && (p.car.y ?? 0) > 2) { const d = deckHoch(p.car.x, p.car.z); if (d > 2 && (p.car.y ?? 0) > d - 1.2 && (p.car.y ?? 0) < d + 1.5) { p.car = { ...p.car, y: d + 0.05, v: 0, vy: 0 }; continue } }
          if (Math.abs(p.car.v) > 0.05 || (p.car.y ?? 0) > hillHeight(p.car.x, p.car.z) + 0.3) p.car = stepCar(p.car, idleIn, dt, track, p.st, true)
          else if (p.car.v !== 0) p.car = { ...p.car, v: 0 }
        }
      }

      // ── Schüsse: sichtbare Leuchtspur, Treffer auf mich, SWAT-Geschütz (Taste Q im SWAT-Wagen) ──
      const holeBeamMat = new THREE.MeshBasicMaterial({ color: 0xe879f9 })
      const tracers: Array<{ m: import('three').Mesh; t: number }> = []
      const gunFx = makeGunFx(THREE, scene); cleanups.push(() => gunFx.dispose())
      /** Jede sichtbare Kugel, auch von Polizei und Mitspielern: trifft sie ein Auto, bleibt dort ein Loch */
      { const spur = gunFx.shot; gunFx.shot = (ax, ay, az, bx, by, bz, ...r) => {
        spur(ax, ay, az, bx, by, bz, ...r); const L = Math.hypot(bx - ax, by - ay, bz - az); if (L < 1 || Math.hypot(ax - camera.position.x, az - camera.position.z) > 700) return
        const dx = (bx - ax) / L, dy = (by - ay) / L, dz = (bz - az) / L; let best: import('three').Object3D | null = null, bt = L + 3.4, mitte = { x: 0, y: 0, z: 0 }
        const see = (m: import('three').Object3D | undefined, x: number, y: number, z: number) => { if (!m?.visible || !m.parent) return; const vx = x - ax, vy = y + 0.9 - ay, vz = z - az, a = vx * dx + vy * dy + vz * dz; if (a < 3.4 || a > bt) return; if (Math.hypot(vx - dx * a, vy - dy * a, vz - dz * a) < 2.9) { bt = a; best = m; mitte = { x, y: y + 0.9, z } } }
        for (const p of parked) see(p.mesh, p.car.x, p.car.y ?? 0, p.car.z); for (const n of npcs) see(n.mesh, n.car.x, n.car.y ?? 0, n.car.z); for (const p of patrols) if (p.sleep <= 0) see(p.mesh, p.car.x, p.car.y ?? 0, p.car.z); for (const p of pbots) if (!p.carGone) see(p.mesh, p.car.x, p.car.y ?? 0, p.car.z)
        for (const q of remotes.values()) if (!q.wk && !q.rd && fresh(q)) see(q.mesh, q.x, q.yy ?? 0, q.z); if (!foot && !ride) see(myMesh, car.x, car.y ?? 0, car.z)
        if (!best) return
        // Zielhilfe: ging die Kugel knapp am Blech vorbei, zählt der Treffer in der Mitte
        if (!einschuss(THREE, best, ax, ay, az, dx, dy, dz)) { const q = mitte, w = () => (Math.random() - 0.5) * 0.5, l = Math.hypot(q.x - ax, q.y - ay, q.z - az); if (Math.hypot(bx - q.x, by - q.y, bz - q.z) < 2.6) einschuss(THREE, best, ax, ay, az, (q.x + w() - ax) / l, (q.y - 0.15 + w() * 0.5 - ay) / l, (q.z + w() - az) / l) }
      } }
      const muzV = new THREE.Vector3(), portV = new THREE.Vector3()
      let shotN = 0
      const tracer = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => { gunFx.shot(ax, ay, az, bx, by, bz, true); { const p = foot ?? car; sfx('rifle', Math.hypot(ax - p.x, az - p.z)) }; noteTrace(ax, ay, az, bx, by, bz) }
      const tickTracers = (dt: number) => { gunFx.tick(dt); for (let i = tracers.length - 1; i >= 0; i--) { const t = tracers[i]; t.t -= dt; if (t.t <= 0) { scene.remove(t.m); t.m.geometry.dispose(); tracers.splice(i, 1) } } }
      cleanups.push(() => { for (const t of tracers) scene.remove(t.m) })
      /** Armee-Hubschrauber abgeschossen / Panzer zerstört */
      const wreckBot = (pb: PBot) => {
        if (!pbots.includes(pb)) return
        const y0 = (pb.car.y ?? 0) + 1.5
        blastAt(pb.car.x, y0, pb.car.z, undefined, 2)
        scene.remove(pb.mesh); if (pb.wm) scene.remove(pb.wm)
        pbots = pbots.filter((q) => q !== pb)
        say(pb.kind === 'heli' ? 'Kampfhubschrauber abgeschossen!' : 'Panzer zerstört!')
      }
      /** Streifen-/SWAT-Wagen explodiert: Feuerball, Wagen weg, ausgestiegene Männer fallen mit */
      const blowPbot = (pb: PBot, byMe: boolean) => {
        if (!pbots.includes(pb) || pb.carGone) return
        pb.carGone = true
        const y0 = (pb.car.y ?? 0) + 1
        autoKnall(pb.car.x, y0 - 0.2, pb.car.z, 1.2, byMe)
        if (hasFeel(pb.kind)) mkHusk(pb.mesh, pb.car, pb.kind); else scene.remove(pb.mesh); if (pb.wm) scene.remove(pb.wm)
        for (const mn of pb.men ?? []) scene.remove(mn.m)
        pb.men = []; pb.w = undefined; pb.wm = undefined; pb.carGone = true
        pbots = pbots.filter((q) => q !== pb)
        if (byMe) { starCd = 0; addStar(1) }
        say(pb.swat ? 'SWAT-Wagen explodiert!' : 'Streifenwagen explodiert!')
      }
      /** Raketen: Lenkraketen des Armee-Helis (ich) und Panzerfäuste der Soldaten */
      type Rocket = { m: import('three').Mesh; x: number; y: number; z: number; dx: number; dy: number; dz: number; t: number; mine: boolean; home: (() => { x: number; y: number; z: number } | null) | null; sp: number; turn: number; /** Verfolger im Weltall: hält sein Ziel nur, bis es ihm ausweicht */ all?: boolean; nah?: number; mega?: boolean; /** Nummer beim Schützen */ n: number; /** Geschoss eines Mitspielers: seine Kennung */ by?: string; /** fällt noch vom Flügel (s) */ fall?: number; vx?: number; vy?: number; vz?: number; h?: number; p?: number }
      const rockets: Rocket[] = []
      let rocketN = 0
      // Zeile unten im Clip: hilft beim Fehlersuchen
      const uhrGpu = makeGpuUhr(renderer.getContext() as WebGL2RenderingContext); let clipFps = 0, clipT = 0, clipN = 0, bildN = 0; const clipZeile = () => { const t = performance.now(), n = bildN; if (t - clipT > 1000) { clipFps = ((n - clipN) * 1000) / (t - clipT); clipT = t; clipN = n } const q = foot ?? car; return `Update ${APP_UPDATE}  ·  x ${Math.round(q.x)}  z ${Math.round(q.z)}  y ${(q.y ?? 0).toFixed(1)}  ·  ${foot ? (planeOn ? 'fliegt' : 'zu Fuß') : eff.kind}  ·  ${stars} Sterne  ·  ${Math.round(clipFps)} Bilder/s (CPU ${Math.round(uhrGpu.cpu)} ms, GPU ${uhrGpu.gpu ? Math.round(uhrGpu.gpu) : '?'} ms, ${gfxRef.current === 'auto' ? 'auto/' : ''}${gfx}, ${renderer.domElement.width}×${renderer.domElement.height})  ·  ${new Date().toLocaleTimeString('de-DE')}` }
      const shots = new ShotBox(), realPlayer = (r: Remote) => !/^(pk-|pb-|sw-|bot-)/.test(r.id) && !r.id.endsWith('w') && r.id !== online?.userId && fresh(r)
      if (online && isCity) {
        gameChat.connect({
          me: online.userId, name: me.name, people: () => [...remotes.values()].filter(realPlayer).map((r) => ({ id: r.id, name: r.name || 'Spieler' })).sort((a, b) => a.name.localeCompare(b.name)),
          send: (to, event, payload) => { if (!ready || !net || !chatOkRef.current) return false; if (to) return net.sendTo(to, event, payload); net.send(event, payload); return true },
          sound: (k) => sfx(k === 'end' ? 'pick' : k),
        }); cleanups.push(() => gameChat.connect(null))
        clips.mitschnitt = new Mitschnitt(sfxPort, sfxSpur, tablet); if (clips.an) { const t = window.setTimeout(() => { if (!dead && clips.an) clips.setAn(true, false) }, 9000); cleanups.push(() => window.clearTimeout(t)) } cleanups.push(() => clips.ende())
        zuschauRef.current = (u, name) => void zuschauer.start(u, name, online.userId, (to, p) => (ready && net ? net.sendTo(to, 'gu', p) : false)); gezeigt.onAn = (an, st) => setZugeschaut(an ? (st ? 'steuert' : 'schaut') : false); cleanups.push(() => { gezeigt.stop(); gezeigt.onAn = () => undefined; zuschauer.stop() })
        const wo = (u: string): Remote | null => { const r = remotes.get(u); return r && realPlayer(r) ? (r.rd && remotes.get(r.rd)) || r : null }
        funk.connect({
          me: online.userId, name: me.name, send: (p) => { if (!ready || !net) return false; net.send('vo', p); return true }, wer: (u) => { const r = remotes.get(u); return r && realPlayer(r) ? r.name || 'Spieler' : null },
          dist: (u) => { const q = wo(u), p = foot ?? car; if (!q) return null; if (q === remotes.get(u) && q.rd === online.userId) return 0; return Math.hypot(q.x - p.x, (q.yy ?? 0) - (foot ? foot.y : (car.y ?? 0)), q.z - p.z) },
          gesicht: () => gesichtRef.current, ton: () => sfx('ring'),
        }); cleanups.push(() => funk.connect(null)); if (chatOkRef.current) funk.weiter()
      }
      const tickShotNet = (now: number) => {
        const p = foot ?? car; let near = false; for (const r of remotes.values()) if (realPlayer(r) && Math.hypot(r.x - p.x, r.z - p.z) < SHOT.near) { near = true; break }
        const m = shots.flush(now, !!net && net.live > 0 && !net.need, near && ready); if (m && online) void ch?.send({ type: 'broadcast', event: 'sh', payload: { u: online.userId, ...m } }).catch(() => undefined)
      }
      /** Schüsse eines Mitspielers: Leuchtspuren zeigen, Granaten hier weiterfliegen lassen */
      onShots = (p) => {
        const by = typeof p.u === 'string' ? p.u : '', r0 = remotes.get(by); if (!r0 || by === online?.userId || !isCity) return
        const q = readShots(p), me = foot ?? car, far = (x: number, z: number) => Math.hypot(x - me.x, z - me.z)
        q.t.forEach((t, i) => { const len = Math.hypot(t[3] - t[0], t[4] - t[1], t[5] - t[2]) || 1; window.setTimeout(() => { if (dead) return; noteTrace(t[0], t[1], t[2], t[3], t[4], t[5]); gunFx.shot(t[0], t[1], t[2], t[3], t[4], t[5], t[6] === 1); gunFx.impact(t[3], t[4], t[5], (t[0] - t[3]) / len, 0.3, (t[2] - t[5]) / len) }, i * 28) })
        if (q.t.length) sfx(q.t[0][6] === 1 ? 'rifle' : 'pistol', far(q.t[0][0], q.t[0][2]))
        for (const l of q.l) {
          if (Math.hypot(l.x - r0.x, l.z - r0.z) > 90 || rockets.some((o) => o.by === by && o.n === l.n)) continue
          const home = l.turn > 0 ? () => { if (l.to === online?.userId) { const m = foot ?? car; return { x: m.x, y: (foot ? foot.y : (car.y ?? 0)) + 1, z: m.z } } const r = l.to ? remotes.get(l.to) : undefined; return r ? { x: r.x, y: (r.yy ?? 0) + 1, z: r.z } : l.at ? { x: l.at[0], y: l.at[1], z: l.at[2] } : null } : null
          launchRocket(l.x, l.y, l.z, l.dx, l.dy, l.dz, false, home, l.sp, l.turn, l.mega, { by, n: l.n }); sfx(l.shell ? 'sniper' : 'rocket', far(l.x, l.z))
          for (let i = 0; i < 12; i++) { const v = 3 + Math.random() * 7, w = () => (Math.random() - 0.5) * 3; fx.emit(i < 5 ? 'fire' : 'smoke', l.x, l.y, l.z, l.dx * v + w(), l.dy * v + w() * 0.6, l.dz * v + w(), 0.4 + Math.random() * 0.4) }
          if (l.shell) { const v = r0.rd ? remotes.get(r0.rd) : r0; if (v) v.kickAt = performance.now(); if (mate(by)) { recoil = 1; camKick = 1.2 } }
        }
        for (const b of q.b) {
          const i = b.n ? rockets.findIndex((o) => o.by === by && o.n === b.n) : -1
          if (i >= 0) { scene.remove(rockets[i].m); rockets.splice(i, 1) } else if (b.n) continue // hier schon explodiert
          foreignBlast(b.x, b.y, b.z, by, b.mega, b.rad)
        }
      }
      /** Explosion eines Mitspieler-Geschosses: getroffen wird nur, wer hier wirklich in der Nähe steht */
      const mate = (by: string) => !!online && remotes.get(by)?.rd === online.userId // mein eigener Schütze trifft mich nicht
      const foreignBlast = (x: number, y: number, z: number, by: string, mega = false, rad = 1) => {
        blastAt(x, y, z); delle(x, y, z, mega ? 2 : 1); if (mate(by)) return
        const m = foot ?? car, my = (foot ? foot.y : (car.y ?? 0)) + 1; if (ride) return
        const k = splash(Math.hypot(m.x - x, my - y, m.z - z), !!foot, rad); if (k <= 0 || shotBlocked(x, y, z, m.x, my, m.z)) return
        if (k === 1) rocketHitMe(mega); else hurtByShot(foot ? 90 * k : 48 * k, !!foot, true, true)
        if (ready) void ch?.send({ type: 'broadcast', event: 'rh', payload: { to: by, by: online?.userId } }).catch(() => undefined)
      }
      /** Warnpfeil: eine Granate kommt auf einen zu, oder jemand schießt auf einen */
      let hurtFrom = { x: 0, z: 0, t: -1e9 }, warnSnd = 0
      const tickWarn = (now: number) => {
        const el = warnEl.current; if (!el) return
        const m = foot ?? car, me = { x: m.x, y: (foot ? foot.y : (car.y ?? 0)) + 1, z: m.z }; let from: { x: number; z: number } | null = null, best = 9
        if (!ride) for (const r of rockets) { if (!r.by || mate(r.by)) continue; const t = shotNear(r, me); if (t !== null && t < best) { best = t; from = r } }
        if (from && now - warnSnd > 700) { warnSnd = now; sfx('alarm', 4) }
        const shell = !!from; if (!from && now - hurtFrom.t < 1300) from = hurtFrom
        el.style.opacity = from ? '1' : '0'; if (!from) return
        const a = Math.atan2(from.x - me.x, from.z - me.z) - viewYaw(); (el.children[0] as HTMLElement).style.transform = `rotate(${-a}rad)`; (el.children[1] as HTMLElement).style.display = shell ? '' : 'none'; (el.children[2] as HTMLElement).style.display = shell ? 'none' : ''
      }
      const rkMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.5 }), rkGeo = rocketGeo(THREE)
      const launchRocket = (x: number, y: number, z: number, dx: number, dy: number, dz: number, mine: boolean, home: Rocket['home'], sp = 64, turn = 3.2, mega = false, from?: { by: string; n: number }) => {
        while (rockets.length >= 24) { const o = rockets.shift(); if (o) scene.remove(o.m) }
        const m = new THREE.Mesh(rkGeo, rkMat); m.position.set(x, y, z); scene.add(m)
        const l = Math.hypot(dx, dy, dz) || 1
        rockets.push({ m, x, y, z, dx: dx / l, dy: dy / l, dz: dz / l, t: 0, mine, home, sp, turn, mega, n: from?.n ?? ++rocketN, by: from?.by })
        if (mine && online) {
          // Mitspieler sehen das Geschoss fliegen; bei Lenkraketen wissen sie, wem es folgt
          const g = home?.() ?? null; let to = ''; if (g) for (const r of remotes.values()) if (realPlayer(r) && Math.hypot(r.x - g.x, r.z - g.z) < 4) { to = r.id; break }
          shots.launch({ n: rocketN, x, y, z, dx: dx / l, dy: dy / l, dz: dz / l, sp, mega, shell: !foot && gk() === 'tank', turn: g ? turn : 0, to, at: g ? [g.x, g.y, g.z] : null })
        }
      }
      /** Iron Man und KSK-Quad halten Raketen aus, aber nicht ewig: Iron Man verliert Lebenspunkte, das Quad Schaden (Salve = mehrere Treffer nötig) */
      let lastRocketOnMe = 0
      const rocketHitMe = (mega = false) => {
        if (inBunkerNow()) return
        const tn = performance.now()
        if (foot && ironOn) {
          if (footKo > 0 || tn - lastRocketOnMe < 400) return
          lastRocketOnMe = tn
          foot = { ...foot, hp: Math.max(0, foot.hp - (mega ? 22 : 14) * hpCfg.armor), stun: ruck(foot.stun, 0.1) }
          lastRegenHit = tn; say('Rakete trifft deinen Anzug!')
          return
        }
        if (!foot && eff.kind === 'quad') {
          if (tn - lastRocketOnMe < 400) return
          lastRocketOnMe = tn
          car = { ...car, dmg: Math.min(DMG_MAX, car.dmg + DMG_MAX * (mega ? 0.28 : 0.18)) }
          say('Rakete trifft dein Quad!')
          return
        }
        hurtByShot(eff.kind === 'tank' && !foot && !mega ? 14 : 9999, !!foot, true, true)
      }
      /** Auto im Verkehr zerstören */
      const blowNpc = (n: Npc, max = 99) => { if (!npcs.includes(n) || n.stop) return; removeNpc(n); autoKnall(n.car.x, 0.8, n.car.z, 1.2, max > 0); mkHusk(n.mesh, n.car, n.kind); if (stars < max) addStar(1); say('Das Auto ist explodiert!') }
      /** Fliegt die Rakete gerade an etwas vorbei oder hinein, das sie zünden lässt? */
      const rocketTouch = (x: number, y: number, z: number): boolean => {
        const at = (px: number, py: number, pz: number, q: number) => Math.abs(px - x) < q && Math.abs(pz - z) < q && Math.hypot(px - x, py - y, pz - z) < q
        return zugZiele().some((q) => at(q.x, q.y, q.z, 2.6)) || convoyTargets().some((q) => at(q.x, q.y, q.z, q.r)) || npcs.some((n) => at(n.car.x, 1, n.car.z, 2.6)) || patrols.some((q) => q.sleep <= 0 && at(q.car.x, (q.car.y ?? 0) + 1, q.car.z, 2.8)) || parked.some((q) => at(q.car.x, (q.car.y ?? 0) + 1, q.car.z, 2.6)) || pbots.some((q) => (!q.carGone && at(q.car.x, (q.car.y ?? 0) + 1.2, q.car.z, 3.2)) || (!!q.w && at(q.w.x, q.w.y + 1, q.w.z, 1.5)) || !!q.men?.some((mn) => at(mn.w.x, mn.w.y + 1, mn.w.z, 1.5)))
          || peds.some((q) => q.st !== 'dead' && at(q.w.x, q.w.y + 1, q.w.z, 1.4)) || soldiers.some((q) => q.dead <= 0 && at(q.w.x, q.w.y + 1, q.w.z, 1.5)) || aliens.some((q) => q.dead <= 0 && at(q.a.x, q.a.y + 1, q.a.z, 1.6)) || airBots.some((q) => q.dead <= 0 && at(q.x, q.y, q.z, 5)) || (kern?.ziele() ?? []).some((q) => at(q.x, q.y, q.z, 1.4))
          || [...remotes.values()].some((q) => !q.rd && q.id !== ride && !q.id.startsWith('pb-') && fresh(q) && at(q.x, (q.yy ?? 0) + 1, q.z, q.wk ? 1.5 : 2.6))
      }
      const rocketBlast = (x: number, y: number, z: number, mine: boolean, mega = false, rad = 1) => {
        blastAt(x, y, z); if (mine) { bauK.druck(x, y, z, 6.5 * rad, 260); zugDruck(x, y, z, 5 * rad, mega ? 400 : 170); meer?.druck(x, y, z, 8 * rad); if (y < 6) wjagd?.druck(x, z, 7 * rad); gangS?.druck(x, y, z, 9 * rad); burg?.druck(x, y, z, 9 * rad); bauS?.treffer(x, y, z, mega ? 1.7 : 1, true) } delle(x, y, z, mega ? 2 : 1)
        const near = (px: number, py: number, pz: number, r = 7) => Math.hypot(px - x, py - y, pz - z) < r * rad
        for (const q of soldiers) if (q.dead <= 0 && near(q.w.x, q.w.y + 0.9, q.w.z)) killSoldier(q)
        for (const pd of peds) if (mine && pd.st !== 'dead' && near(pd.w.x, pd.w.y + 0.9, pd.w.z)) killPed(pd)
        if (mine) for (const pb of [...pbots]) { // eigene Leute trifft die Polizei nicht
          if (!pb.carGone && near(pb.car.x, (pb.car.y ?? 0) + 1, pb.car.z, 8)) { if (pb.kind === 'heli' || pb.kind === 'tank') { if (mine) wreckBot(pb) } else blowPbot(pb, mine) }
          if (pb.w && near(pb.w.x, pb.w.y + 0.9, pb.w.z)) killCop(pb, false, mine)
          for (const mn of pb.men ?? []) if (near(mn.w.x, mn.w.y + 0.9, mn.w.z)) { killMan(pb, mn); if (mine) addStar(1) }
        }
        if (mine) for (const pt of patrols) if (pt.sleep <= 0 && near(pt.car.x, (pt.car.y ?? 0) + 1, pt.car.z, 8)) shotPatrol(pt, DMG_MAX)
        if (mine) for (const n of [...npcs]) if (near(n.car.x, 1, n.car.z, 8)) blowNpc(n)
        if (mine) convoyBlast(x, y, z, rad)
        if (mine && inKeller(x, y)) for (const q of kern?.ziele() ?? []) if (near(q.x, q.y, q.z, 5)) for (let i = 0; i < 3; i++) q.hit()
        for (const pk of [...parked]) if (near(pk.car.x, (pk.car.y ?? 0) + 1, pk.car.z, 8)) blowParked(pk)
        if (mine) for (const ib of [...ironBots]) if (ib.dead <= 0 && near(ib.x, ib.y + 1, ib.z, 8)) { ib.hits += mega ? 12 : 8; if (ib.hits >= 24) killIronBot(ib); else fx.emit('smoke', ib.x, ib.y + 1, ib.z, 0, 1, 0, 0.6) }
        if (mine) for (const ab of [...airBots]) if (ab.dead <= 0 && near(ab.x, ab.y, ab.z, 8 + AIR_SPEC[ab.kind].len / 2.5)) hitAir(ab, mega ? 12 : 8)
        if (mine) for (const kb of [...kskBots]) if (kb.dead <= 0 && near(kb.w.x, kb.w.y + 0.9, kb.w.z, 8)) killKskBot(kb)
        for (const e of aliens) if (near(e.a.x, e.a.y + 1, e.a.z)) hurtAlien(e, 99, 0, 0)
        for (const b of botList) if (near(b.car.x, (b.car.y ?? 0) + 1, b.car.z, 8)) b.car = { ...b.car, dmg: DMG_MAX }
        if (mine) for (const r of remotes.values()) { if (r.rd || !r.id.startsWith('bot-')) continue; if (near(r.x, (r.yy ?? 0) + 1, r.z, 8) && !shotBlocked(x, y, z, r.x, (r.yy ?? 0) + 1, r.z) && ready) void (markHit(r.id), ch)?.send({ type: 'broadcast', event: 'rk', payload: { to: r.id } }).catch(() => undefined) }
        else { const me = foot ?? car; if (near(me.x, (foot ? foot.y : (car.y ?? 0)) + 1, me.z, 6) && !shotBlocked(x, y, z, me.x, (foot ? foot.y : (car.y ?? 0)) + 1, me.z)) rocketHitMe(mega) }
      }
      // ── Kampfjet: Maschinengewehr (Q halten oder Maus) und vier Lenkraketen an den Flügeln (F) ──
      const jetOn = () => planeKind() === 'jet', jetSlots = [0, 0, 0, 0]; let mgT = 0, mgN = 0, mgSnd = 0
      const jetGroup = () => footMesh?.userData.planeG as import('three').Group | undefined
      /** Blickrichtung des Jets bzw. Punkt unter Fadenkreuz oder Finger */
      /** Ziele fürs Fadenkreuz im Jet: alles, was fliegt, schwimmt oder einen jagt */
      type JZ = { x: number; y: number; z: number }
      let kreuzZ: { get: () => JZ | null; d: number } | null = null, kreuzT = 0
      const jetZiele = (): Array<{ get: () => JZ | null }> => [
        ...(meer?.ziele() ?? []).map((q) => ({ get: () => (meer?.ziele() ?? []).reduce<{ q: JZ | null; e: number }>((b, k) => { const e = Math.hypot(k.x - q.x, k.z - q.z); return e < b.e ? { q: k, e } : b }, { q: null, e: 60 }).q })),
        ...airBots.map((q) => ({ get: () => (q.dead <= 0 && airBots.includes(q) ? q : null) })), ...pbots.map((q) => ({ get: () => (!q.carGone && pbots.includes(q) ? { x: q.car.x, y: (q.car.y ?? 0) + 1.2, z: q.car.z } : null) })),
        ...[...remotes.values()].filter((q) => realPlayer(q) && !q.rd && !mate(q.id)).map((q) => ({ get: () => (fresh(q) ? { x: q.x, y: (q.yy ?? 0) + 1, z: q.z } : null) })),
      ]
      /** Richtung, in die der Jet gerade schießt (ohne Zielhilfe) */
      const jetNase = (): JZ => { const ray = locked || (lastPtr && performance.now() - lastPtr.t < 400) ? aimRay() : null; if (ray) return { x: ray.direction.x, y: ray.direction.y, z: ray.direction.z }; const p = air?.pitch ?? 0, h = foot!.h; return { x: Math.sin(h) * Math.cos(p), y: Math.sin(p), z: Math.cos(h) * Math.cos(p) } }
      /** mit Zielhilfe: was im Kreis liegt, wird getroffen */
      const jetAim = (): JZ => { const q = kreuzZ?.get(); if (!q || !foot) return jetNase(); const x = q.x - foot.x, y = q.y - foot.y - 1.6, z = q.z - foot.z, l = Math.hypot(x, y, z) || 1; return { x: x / l, y: y / l, z: z / l } }
      const tickKreuz = (now: number) => {
        const el = kreuzRef.current; if (!el) return; const an = jetOn() && !!foot && !!air && !air.ground && footKo <= 0 && !hubOn.current && !replay; el.style.display = an ? '' : 'none'; if (!an || !foot) { kreuzZ = null; return }
        const n = jetNase(), o = { x: foot.x, y: foot.y + 1.6, z: foot.z }
        if (now > kreuzT) { kreuzT = now + 120; let bd = 0.13; kreuzZ = null; for (const q of jetZiele()) { const t = q.get(); if (!t) continue; const x = t.x - o.x, y = t.y - o.y, z = t.z - o.z, l = Math.hypot(x, y, z); if (l < 25 || l > 1100) continue; const w = Math.acos(Math.max(-1, Math.min(1, (x * n.x + y * n.y + z * n.z) / l))); if (w < bd) { bd = w; kreuzZ = { get: q.get, d: l } } } }
        const zeig = (e: HTMLElement, x: number, y: number, z: number) => { const v = new THREE.Vector3(x, y, z).project(camera), ok = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1; e.style.opacity = ok ? '1' : '0'; if (ok) e.style.transform = `translate(${((v.x + 1) / 2) * el.clientWidth}px, ${((1 - v.y) / 2) * el.clientHeight}px)` }
        const [k, m] = el.children as unknown as [HTMLElement, HTMLElement], t = kreuzZ?.get() ?? null; zeig(k, o.x + n.x * 420, o.y + n.y * 420, o.z + n.z * 420); if (t) { zeig(m, t.x, t.y, t.z); const l = m.querySelector('span'); if (l) l.textContent = `${Math.round(Math.hypot(t.x - o.x, t.y - o.y, t.z - o.z))} m` } else m.style.opacity = '0'
      }
      const dropMissile = () => {
        const pg = jetGroup(); if (!foot || !pg || inSchoolArea(foot.x, foot.z, 6)) return
        const now = performance.now(), list = pg.userData.missiles as import('three').Object3D[] | undefined, i = jetSlots.findIndex((t) => now >= t); if (!list) return
        if (i < 0) { say(`Raketen werden nachgeladen: ${Math.ceil((Math.min(...jetSlots) - now) / 1000)} s`); return }
        jetSlots[i] = now + 9000; list[i].visible = false; pg.updateWorldMatrix(true, true); const p = list[i].getWorldPosition(new THREE.Vector3()), d = jetAim(), v = air?.v ?? 0, h = foot.h, pt = air?.pitch ?? 0
        const kz = kreuzZ, lock = kz ? () => { const q = kz.get(); return q ? { x: q.x, y: q.y, z: q.z } : null } : rocketTarget(foot.x, foot.z, Math.atan2(d.x, d.z), 0.35, true); launchRocket(p.x, p.y, p.z, d.x, d.y, d.z, true, lock, Math.max(150, v + 90), 2.6)
        const k = rockets[rockets.length - 1]; k.fall = 0.55; k.vx = Math.sin(h) * Math.cos(pt) * v; k.vz = Math.cos(h) * Math.cos(pt) * v; k.vy = Math.sin(pt) * v - 2; k.h = h; k.p = pt; k.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(h) * Math.cos(pt), Math.sin(pt), Math.cos(h) * Math.cos(pt))); sfx('rack')
      }
      const jetGun = (dt: number) => {
        const pg = jetGroup(); if (!foot || !pg || inSchoolArea(foot.x, foot.z, 6)) return
        mgT += dt; pg.updateWorldMatrix(true, false); let shotsNow = 0
        while (mgT > 0.045 && shotsNow++ < 4) {
          mgT -= 0.045; const o = pg.localToWorld(new THREE.Vector3(mgN++ % 2 ? 0.62 : -0.62, -0.1, 4.6)), d = jetAim(), s = 0.006, dx = d.x + (Math.random() - 0.5) * s, dy = d.y + (Math.random() - 0.5) * s, dz = d.z + (Math.random() - 0.5) * s
          let t = Math.min(700, shotWallT(o.x, o.y, o.z, o.x + dx * 700, o.y + dy * 700, o.z + dz * 700)), hit: (() => void) | null = null
          const see = (x: number, y: number, z: number, r: number, f: () => void) => { const vx = x - o.x, vy = y - o.y, vz = z - o.z, a = vx * dx + vy * dy + vz * dz; if (a < 2 || a > t) return; if (Math.hypot(vx - dx * a, vy - dy * a, vz - dz * a) < r + 0.6 + a * 0.008) { t = a; hit = f } }
          const worn = (q: object, n: number, f: () => void) => { const k = (hitCount.get(q) ?? 0) + 1; hitCount.set(q, k); if (k >= n) f() }
          for (const q of [...(meer?.ziele() ?? []), ...(wjagd?.ziele() ?? []), ...(villa?.ziele() ?? []), ...(kern?.ziele() ?? [])]) see(q.x, q.y, q.z, q.r, q.hit); for (const q of [...(gangS?.ziele() ?? []), ...(burg?.ziele() ?? [])]) see(q.x, q.y, q.z, q.r, () => q.hit(18))
          for (const q of zugZiele()) see(q.x, q.y, q.z, 2.4, () => zugTreffer(q.id, q.k, 7))
          for (const q of npcs) see(q.car.x, 1, q.car.z, 2, () => worn(q, 9, () => blowNpc(q))); for (const q of patrols) if (q.sleep <= 0) see(q.car.x, (q.car.y ?? 0) + 1, q.car.z, 2.2, () => shotPatrol(q, 12)); for (const q of [...pbots]) if (!q.carGone) see(q.car.x, (q.car.y ?? 0) + 1.2, q.car.z, 2.6, () => { if (q.kind === 'tank') return; worn(q, q.kind === 'heli' ? 26 : 14, () => (q.kind === 'heli' ? wreckBot(q) : blowPbot(q, true))) }); for (const q of [...parked]) see(q.car.x, (q.car.y ?? 0) + 1, q.car.z, 2, () => worn(q, 10, () => blowParked(q)))
          for (const q of airBots) if (q.dead <= 0) see(q.x, q.y, q.z, AIR_SPEC[q.kind].len / 2.6, () => hitAir(q, 0.7)); for (const q of ironBots) if (q.dead <= 0) see(q.x, q.y + 1, q.z, 1.4, () => { q.hits += 1; if (q.hits >= 24) killIronBot(q) }); for (const q of soldiers) if (q.dead <= 0) see(q.w.x, q.w.y + 1, q.w.z, 0.8, () => killSoldier(q)); for (const q of kskBots) if (q.dead <= 0) see(q.w.x, q.w.y + 1, q.w.z, 0.8, () => killKskBot(q)); for (const q of peds) if (q.st !== 'dead') see(q.w.x, q.w.y + 1, q.w.z, 0.7, () => killPed(q))
          for (const q of remotes.values()) if (fresh(q) && !q.rd && !q.id.startsWith('pk-') && !q.id.startsWith('pb-') && !mate(q.id)) see(q.x, (q.yy ?? 0) + 1, q.z, q.wk ? 0.9 : 2.2, () => { if (ready) void (markHit(q.id), ch)?.send({ type: 'broadcast', event: 'sd', payload: { to: q.id, d: q.wk ? 9 : 5, k: q.wk ? 'f' : 'c', u: online?.userId } }).catch(() => undefined) })
          const e = { x: o.x + dx * t, y: o.y + dy * t, z: o.z + dz * t }; if (mgN % 2) gunFx.shot(o.x, o.y, o.z, e.x, e.y, e.z, t < 690); if (t < 690 && mgN % 3 === 0) { const g = e.y < camGround(e.x, e.z) + 1; boom.sparks(e.x, e.y, e.z, 0, 3, 0, 2); if (g) boom.smoke(e.x, e.y + 0.3, e.z, 0.7, 0.7) }; (hit as (() => void) | null)?.()
        }
        const nt = performance.now(); if (shotsNow && nt - mgSnd > 85) { mgSnd = nt; sfx('smg'); sfx('rifle', 12) } camKick = Math.min(0.6, camKick + dt * 5)
      }
      /** Nachgeladene Raketen tauchen wieder unter dem Flügel auf */
      const jetTick = () => { const list = jetGroup()?.userData.missiles as import('three').Object3D[] | undefined; if (list) list.forEach((m, i) => { const v = performance.now() >= jetSlots[i]; if (m.visible !== v) m.visible = v }) }
      const tickRockets = (dt: number) => {
        tickEject(dt); if (jetOn()) { jetTick(); if (foot && footKo <= 0 && !hubOn.current && (mgHold.current || (locked && fireHold))) jetGun(dt); else mgT = 0 }
        tickBombs(dt); { const now = performance.now(); if (online) tickShotNet(now); tickWarn(now) }
        for (let i = rockets.length - 1; i >= 0; i--) {
          const r = rockets[i]
          if (r.fall) { // vom Flügel gelöst: fällt erst, dann zündet das Triebwerk
            r.fall -= dt; r.vy = (r.vy ?? 0) - 15 * dt; r.x += (r.vx ?? 0) * dt; r.y += r.vy * dt; r.z += (r.vz ?? 0) * dt; r.m.position.set(r.x, r.y, r.z)
            if (r.fall <= 0 || r.y < camGround(r.x, r.z) + 0.6) { r.fall = 0; r.sp = Math.max(r.sp, Math.hypot(r.vx ?? 0, r.vz ?? 0) + 60); sfx('rocket', Math.hypot(r.x - camera.position.x, r.z - camera.position.z)); boom.burn(r.x, r.y, r.z, 0.8, 0.3) } continue
          }
          r.t += dt
          let tp = r.home?.()
          if (r.all && tp) { // Tempo richtet sich nach dem Ziel; nach dem Vorbeiflug ist die Spur verloren
            const e = Math.hypot(tp.x - r.x, tp.y - r.y, tp.z - r.z), v = foot ? Math.max(foot.sp, Math.hypot(hover.vx, hover.vy, hover.vz)) : Math.abs(car.v); r.sp += (Math.max(95, Math.min(620, v * 1.22 + 25)) - r.sp) * Math.min(1, dt * 1.5); r.nah = Math.min(r.nah ?? 1e9, e)
            if (r.nah < 70 && e > r.nah + 28) { r.home = null; tp = null; r.t = 25; say('Abgeschüttelt! Die Rakete hat dich verloren.') } else if (e < Math.max(7, r.sp * dt * 0.8)) tp = { ...tp, x: r.x + r.dx * r.sp * dt, y: r.y + r.dy * r.sp * dt, z: r.z + r.dz * r.sp * dt }
          }
          if (tp) {
            let vx = tp.x - r.x, vy = tp.y - r.y, vz = tp.z - r.z; const l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l
            const k = Math.min(1, dt * r.turn); r.dx += (vx - r.dx) * k; r.dy += (vy - r.dy) * k; r.dz += (vz - r.dz) * k
            const n = Math.hypot(r.dx, r.dy, r.dz) || 1; r.dx /= n; r.dy /= n; r.dz /= n
          }
          const nx = r.x + r.dx * r.sp * dt, ny = r.y + r.dy * r.sp * dt, nz = r.z + r.dz * r.sp * dt
          let hitNow = r.t > (r.all ? 27 : 8) || (ny < 0.3 && !inKeller(nx, ny)) || shotWallT(r.x, r.y, r.z, nx, ny, nz) < Infinity
          if (tp && Math.hypot(tp.x - nx, tp.y - ny, tp.z - nz) < 3.2) hitNow = true
          let voll = false; if (r.all && r.home) { const q = r.home(); if (q && Math.hypot(q.x - nx, q.y - ny, q.z - nz) < 9) hitNow = voll = true }
          // schnelle Raketen in halben Schritten prüfen, damit keine durch ein Auto hindurchfliegt
          if (!hitNow && r.mine && r.t > 0.05 && (rocketTouch(nx, ny, nz) || rocketTouch((r.x + nx) / 2, (r.y + ny) / 2, (r.z + nz) / 2))) hitNow = true
          r.x = nx; r.y = ny; r.z = nz
          r.m.position.set(nx, ny, nz); r.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(r.dx, r.dy, r.dz))
          { const n = Math.min(3, Math.ceil((r.sp * dt) / 1.6)); for (let k = 0; k < n; k++) { const q = 1.1 + (k * r.sp * dt) / n; boom.smoke(nx - r.dx * q, ny - r.dy * q, nz - r.dz * q, 0.42, 0.75) } boom.burn(nx - r.dx * 1.15, ny - r.dy * 1.15, nz - r.dz * 1.15, 0.34, dt * 1.6) }
          // Geschoss eines Mitspielers: zündet, wenn es mich hier wirklich berührt
          if (!hitNow && r.by && !ride && !mate(r.by)) { const m = foot ?? car, my = (foot ? foot.y : (car.y ?? 0)) + 1, q = foot ? 1.4 : eff.kind === 'tank' ? 3.2 : 2.6; for (let k = 1; k <= 3 && !hitNow; k++) if (Math.hypot(r.x - r.dx * r.sp * dt * (1 - k / 3) - m.x, r.y - r.dy * r.sp * dt * (1 - k / 3) - my, r.z - r.dz * r.sp * dt * (1 - k / 3) - m.z) < q) hitNow = true }
          if (hitNow) { scene.remove(r.m); rockets.splice(i, 1); if (voll) { const m = foot ?? car; blastAt(m.x, (foot ? foot.y : (car.y ?? 0)) + 2, m.z); if (ironOn) rocketHitMe(); else hurtByShot(60, !!foot, true, true); say('Treffer! Dreh das nächste Mal früher scharf ab.') } else if (r.by) foreignBlast(nx, ny, nz, r.by, r.mega); else { rocketBlast(nx, ny, nz, r.mine, r.mega); if (r.mine) shots.burst({ n: r.n, x: nx, y: ny, z: nz, rad: 1, mega: !!r.mega }) } }
        }
      }
      cleanups.push(() => { for (const r of rockets) scene.remove(r.m) })
      /** Iron-Man-Bombe von der Minimap: fällt vom Himmel, Riesen-Explosion (Radius ×4) */
      const bombs: { m: import('three').Mesh; x: number; y: number; z: number; gy: number }[] = []
      let lastBomb = 0
      const bombGeo = new THREE.SphereGeometry(0.7, 12, 10), bombMat = new THREE.MeshStandardMaterial({ color: 0x222831, metalness: 0.7, roughness: 0.4, emissive: 0xff2200, emissiveIntensity: 0.6 })
      const dropBomb = (x: number, z: number) => {
        if (!ironOn || !isCity) return
        const now = performance.now()
        if (now - lastBomb < 4000) { say('Bombe lädt nach …'); return }
        lastBomb = now
        const gy = Math.max(0, camGround(x, z))
        const m = new THREE.Mesh(bombGeo, bombMat); m.position.set(x, gy + 90, z); scene.add(m)
        bombs.push({ m, x, y: gy + 90, z, gy })
        say('Bombe unterwegs!')
      }
      bombRef.current = dropBomb
      const tickBombs = (dt: number) => {
        for (let i = bombs.length - 1; i >= 0; i--) {
          const b = bombs[i]
          b.y -= 55 * dt; b.m.position.y = b.y
          fx.emit('smoke', b.x, b.y + 0.8, b.z, 0, 1, 0, 1.4)
          if (b.y <= b.gy + 0.6) {
            scene.remove(b.m); bombs.splice(i, 1)
            rocketBlast(b.x, b.gy + 1, b.z, true, true, 4); shots.burst({ n: 0, x: b.x, y: b.gy + 1, z: b.z, rad: 4, mega: true })
            for (let k = 0; k < 4; k++) rocketBlast(b.x + (Math.random() - 0.5) * 22, b.gy + 1, b.z + (Math.random() - 0.5) * 22, true, true, 1.2)
          }
        }
      }
      cleanups.push(() => { for (const b of bombs) scene.remove(b.m) })
      let lastRocket = 0
      /** Lenkrakete des Armee-Helis: sucht das Ziel, das am besten vor dem Heli liegt (±30°, bis 520 m) */
      type RC = { x: number; y: number; z: number }
      /** Bestes Ziel vor (px, pz) in Blickrichtung h (±cone, bis 520 m): Getter, der die aktuelle Position liefert */
      const pickRocketTarget = (px: number, pz: number, h: number, cone: number, humans = false): (() => RC | null) | null => {
        const pick: { get: (() => RC | null) | null; sc: number } = { get: null, sc: 1e9 }
        const consider = (get: () => RC | null) => {
          const p = get(); if (!p) return
          const dx = p.x - px, dz = p.z - pz, d = Math.hypot(dx, dz)
          if (d < 8 || d > 520) return
          let da = Math.atan2(dx, dz) - h; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2
          if (Math.abs(da) > cone) return
          const sc = d * (1 + Math.abs(da) * 3)
          if (sc < pick.sc) { pick.sc = sc; pick.get = get }
        }
        for (const pb of pbots) {
          if (humans && pb.w) consider(() => pb.w && pbots.includes(pb) ? { x: pb.w.x, y: pb.w.y + 1, z: pb.w.z } : null)
          if (!pb.carGone) consider(() => pbots.includes(pb) ? { x: pb.car.x, y: (pb.car.y ?? 0) + 1, z: pb.car.z } : null)
          for (const mn of pb.men ?? []) consider(() => mn.w.hp > 0 ? { x: mn.w.x, y: mn.w.y + 1, z: mn.w.z } : null)
        }
        for (const b of botList) consider(() => ({ x: b.car.x, y: (b.car.y ?? 0) + 1, z: b.car.z }))
        for (const r of remotes.values()) { if (r.rd || r.id.startsWith('pb-') || r.id === online?.userId) continue; consider(() => performance.now() - r.seen < 2500 ? { x: r.x, y: (r.yy ?? 0) + 1, z: r.z } : null) }
        for (const q of soldiers) consider(() => q.dead <= 0 ? { x: q.w.x, y: q.w.y + 1, z: q.w.z } : null)
        if (!humans) for (const pd of peds) consider(() => pd.st !== 'dead' ? { x: pd.w.x, y: pd.w.y + 1, z: pd.w.z } : null)
        if (!humans) for (const pk of parked) consider(() => parked.includes(pk) ? { x: pk.car.x, y: (pk.car.y ?? 0) + 1, z: pk.car.z } : null)
        for (const kb of kskBots) consider(() => kb.dead <= 0 ? { x: kb.w.x, y: kb.w.y + 1, z: kb.w.z } : null)
        for (const ib of ironBots) consider(() => ib.dead <= 0 ? { x: ib.x, y: ib.y + 1, z: ib.z } : null)
        for (const e of aliens) consider(() => e.dead <= 0 ? { x: e.a.x, y: e.a.y + 1, z: e.a.z } : null)
        for (const ab of airBots) consider(() => ab.dead <= 0 ? { x: ab.x, y: ab.y, z: ab.z } : null)
        return pick.get
      }
      // Zielwahl für Lenkraketen: Knopf/Taste Y wechselt zwischen „automatisch“ und den Zielen in Reichweite (Spieler, Bots, Fahrzeuge)
      let lock: { key: string; name: string } | null = null
      const lockList = (): Array<{ key: string; name: string; get: () => RC | null; d: number }> => {
        const me = foot ?? car, out: Array<{ key: string; name: string; get: () => RC | null; d: number }> = []
        const add = (key: string, name: string, get: () => RC | null) => { const p = get(); if (!p) return; const d = Math.hypot(p.x - me.x, p.z - me.z); if (d < 8 || d > 600) return; out.push({ key, name, get, d }) }
        for (const r of remotes.values()) { if (r.rd || r.id.startsWith('pb-') || r.id.startsWith('pk-') || r.id === online?.userId) continue; add(r.id, r.name, () => (performance.now() - r.seen < 2500 && remotes.has(r.id) ? { x: r.x, y: (r.yy ?? 0) + 1, z: r.z } : null)) }
        for (const pb of pbots) { if (pb.carGone) continue; add(pb.id, pb.name, () => (pbots.includes(pb) ? { x: pb.car.x, y: (pb.car.y ?? 0) + 1, z: pb.car.z } : null)) }
        for (const b of botList) add(`bot:${b.name}`, b.name, () => ({ x: b.car.x, y: (b.car.y ?? 0) + 1, z: b.car.z }))
        return out.sort((a, b) => a.d - b.d).slice(0, 12)
      }
      lockRef.current = () => {
        const l = lockList(), i = lock ? l.findIndex((c) => c.key === lock?.key) : -1
        const next = l[i + 1]
        lock = next ? { key: next.key, name: next.name } : null
        setLockUi(lock ? lock.name : null)
        say(lock ? `Raketen-Ziel: ${lock.name}` : 'Raketen-Ziel: automatisch')
      }
      /** gewähltes Ziel (falls noch in Reichweite), sonst das automatisch beste */
      const rocketTarget = (px: number, pz: number, h: number, cone: number, humans = false): (() => RC | null) | null => {
        if (lock) {
          const c = lockList().find((x) => x.key === lock?.key)
          if (c) return c.get
          say('Ziel verloren – Raketen suchen automatisch.'); lock = null; setLockUi(null)
        }
        return pickRocketTarget(px, pz, h, cone, humans)
      }
      const fireRocket = () => {
        if (foot || ride || eff.kind !== 'heli' || eff.color === '#f8fafc') return
        const nowT = performance.now()
        if (nowT - lastRocket < 3500) { say('Raketen laden nach …'); return }
        const tg = rocketTarget(car.x, car.z, car.h, 0.55)
        lastRocket = nowT
        launchRocket(car.x + Math.sin(car.h) * 3, (car.y ?? 0) + 0.6, car.z + Math.cos(car.h) * 3, Math.sin(car.h), -0.14, Math.cos(car.h), true, tg, 72, 3.6)
        say(tg ? 'Lenkrakete gestartet!' : 'Rakete ohne Ziel gestartet.')
      }
      /** Iron Man: Lenkrakete aus der Handfläche, ohne Wartezeit; Q zielt aufs nächste Ziel vor mir, Tippen in die Zielrichtung des Fingers */
      let lastIronRk = 0
      const fireIronRocket = (auto: boolean) => {
        if (ironOn && foot?.lvl === -4) { const r = locked ? null : aimRay(); grube?.schiess(r ? r.direction : undefined); return }
        if (!foot || !(ironOn || planeOn)) return
        if (inSchoolArea(foot.x, foot.z, 6)) return
        if (jetOn()) { if (!locked || auto) dropMissile(); return }
        const nowT = performance.now(); if (nowT - lastIronRk < 130) return
        lastIronRk = nowT
        let h = foot.h
        const ray = auto ? null : aimRay()
        if (ray) h = Math.atan2(ray.direction.x, ray.direction.z)
        const o = foot.y + 1.2, sx = foot.x + Math.sin(h) * 0.7, sz = foot.z + Math.cos(h) * 0.7
        // Mit Fadenkreuz (Maus): Die Rakete fliegt genau dorthin, wohin die Bildmitte zeigt; sie lenkt nur nach, wenn das Ziel fast im Kreuz ist
        if (ray && locked) {
          const p = rayPoint(ray.origin, ray.direction); let best: { g: () => RC | null; a: number } | null = null
          for (const c of lockList()) { const q = c.get(); if (!q) continue; const vx = q.x - ray.origin.x, vy = q.y - ray.origin.y, vz = q.z - ray.origin.z, l = Math.hypot(vx, vy, vz) || 1, a = Math.acos(Math.min(1, (vx * ray.direction.x + vy * ray.direction.y + vz * ray.direction.z) / l)); if (a < 0.045 + 1.2 / l && (!best || a < best.a)) best = { g: c.get, a } }
          launchRocket(sx, o, sz, p.x - sx, p.y - o, p.z - sz, true, best?.g ?? null, 110, best ? 5 : 0); return
        }
        const tg = rocketTarget(foot.x, foot.z, h, auto ? 0.95 : 0.45, true)
        launchRocket(sx, o, sz, Math.sin(h), ray ? Math.max(-0.5, Math.min(0.4, ray.direction.y)) : 0.02, Math.cos(h), true, tg, 82, 4.4)
      }
      rocketRef.current = fireRocket
      function hurtByShot(d: number, onFootHit: boolean, army = false, rocket = false) {
        if (inBunkerNow()) return // im Bunker wird nicht hineingeschossen
        if (now0() - snipedHit > 60) noteHurt(rocket || now0() - trace.t > 450 ? 'sonst' : 'schuss', hurtName[0], hurtName[1])
        if (foot) {
          if (foot.du && !rocket && Math.random() < 0.3) return // geduckt ist man schwerer zu treffen
          if (ironOn || planeOn) d *= 0.5 // Iron-Man-Anzug: halber Schaden
          if (footKo > 0 || foot.inv > 0.2) return
          foot = { ...foot, hp: Math.max(0, foot.hp - d * (d >= 100 ? 1 : hpCfg.armor)), stun: ruck(foot.stun, 0.12), vx: foot.vx + (Math.random() - 0.5) * 0.8, vz: foot.vz + (Math.random() - 0.5) * 0.8 }
          lastRegenHit = performance.now(); say('Du wirst beschossen!')
        } else if (!ride && !onFootHit) {
          if (eff.kind === 'swat') swatHurt += d * 0.55
          else if (eff.kind === 'tank') { if (!rocket) return; swatHurt += d * 0.55 } // Panzer: Schüsse prallen ab, nur Panzerfaust/Raketen wirken
          else if (eff.kind === 'heli') { if (!army) return; swatHurt += d * 0.55 }
          else car = { ...car, dmg: Math.min(DMG_MAX, car.dmg + d * shotTough(eff.kind)) }
          say('Dein Auto wird beschossen!')
        }
      }
      let lastShot = 0
      let lastPassSend = 0
      let lastQuadRk = 0
      /** Raketenwerfer auf dem Quad: Lenkraketen, Halten = Salve alle 0,6 s */
      const quadRocket = (aim: { x: number; y: number; z: number } | null, auto: boolean, nowT: number) => {
        if (nowT - lastQuadRk < 600) return
        let h = car.h, dy = 0.04
        if (aim) { h = Math.atan2(aim.x - car.x, aim.z - car.z); dy = Math.max(-0.4, Math.min(0.4, (aim.y - ((car.y ?? 0) + 2)) / (Math.hypot(aim.x - car.x, aim.z - car.z) || 1))) }
        else if (!auto) { const ray = aimRay(); if (ray) { h = Math.atan2(ray.direction.x, ray.direction.z); dy = Math.max(-0.4, Math.min(0.4, ray.direction.y)) } }
        const tg = rocketTarget(car.x, car.z, h, auto ? Math.PI : 0.5, true)
        if (auto && !tg) return
        lastQuadRk = nowT
        quadDir = { h, t: nowT }
        launchRocket(car.x + Math.sin(h) * 1.4, (car.y ?? 0) + 2.1, car.z + Math.cos(h) * 1.4, Math.sin(h), dy, Math.cos(h), true, tg, 84, 4.2, true)
      }
      const tickQuad = (dt: number, nowT: number) => {
        // fremde Quads: Fahrer nur sichtbar, solange jemand drauf sitzt; Beifahrer, wenn mitgefahren wird
        for (const r of remotes.values()) {
          if (r.mesh && (r.kind === 'ski' || r.kind === 'jetski' || isBike(r.kind)) && r.id.startsWith('pk-')) { const rd0 = r.mesh.userData.rider as import('three').Group | undefined; if (rd0) rd0.visible = false }
          if (!r.mesh || r.kind !== 'quad') continue
          const rd = r.mesh.userData.rider as import('three').Group | undefined, r2 = r.mesh.userData.rider2 as import('three').Group | undefined
          if (rd) rd.visible = !r.id.startsWith('pk-')
          if (r2) r2.visible = [...remotes.values()].some((o) => o.rd === r.id && fresh(o)) || ride === r.id
        }
        // Beifahrer auf einem Quad: Halten = Dauerfeuer, der Fahrer schießt für ihn (Zielpunkt per Funk)
        if (ride) {
          const r = remotes.get(ride)
          if (r && r.kind === 'quad' && fireHold && ready && nowT - lastPassSend > 90) {
            lastPassSend = nowT
            const ray = aimRay()
            if (ray) {
              const t = ray.direction.y < -0.01 ? Math.min(220, Math.max(8, (1.2 - ray.origin.y) / ray.direction.y)) : 120
              void ch?.send({ type: 'broadcast', event: 'qa', payload: { to: ride, x: ray.origin.x + ray.direction.x * t, y: ray.origin.y + ray.direction.y * t, z: ray.origin.z + ray.direction.z * t } }).catch(() => undefined)
            }
          }
          return
        }
        if (foot || eff.kind !== 'quad') return
        // unzerstörbar: weder Auto noch Fahrer nehmen Schaden
        if (car.dmg > 0) car = { ...car, dmg: 0 }
        myHp = hpCfg.max
        const mine = online?.userId
        const pass = !!mine && [...remotes.values()].some((r) => r.rd === mine && fresh(r))
        const r2 = myMesh.userData.rider2 as import('three').Group | undefined
        if (r2) r2.visible = pass
        const rocket = loadoutRef.current.weapon === 'rocket'
        if (pass) {
          // zu zweit: der Beifahrer schießt, ich fahre
          if (quadPass && nowT - quadPass.t < 260) { if (rocket) quadRocket(quadPass, false, nowT); else { quadAimPt = quadPass; fireGun('swat'); quadAimPt = null } }
        } else if (fireHold) { if (rocket) quadRocket(null, false, nowT); else fireGun('swat') }
        else if (quadAutoOn && rocket) quadRocket(null, true, nowT)
        else if (quadAutoOn) { quadAuto = true; fireGun('swat', false, true); quadAuto = false } // allein, nur wenn aktiviert: schießt automatisch auf alles in der Umgebung
        // Geschütz dreht zum Ziel, Rohre rotieren beim Feuern, Mündungsfeuer
        const gy = myMesh.userData.gunYaw as import('three').Group | undefined, br = myMesh.userData.barrels as import('three').Group | undefined, mz = myMesh.userData.muzzle as import('three').Mesh | undefined
        const firing = nowT - quadDir.t < 220
        if (gy) { let want = firing ? quadDir.h - car.h : 0; while (want > Math.PI) want -= Math.PI * 2; while (want < -Math.PI) want += Math.PI * 2; gy.rotation.y += (want - gy.rotation.y) * Math.min(1, dt * 14) }
        if (br && firing) br.rotation.z += dt * 55
        if (mz) mz.visible = firing && Math.random() < 0.7
      }
      // Zielpunkt: letzte Mausposition / Fingertipp auf dem Bild, als Richtung vom Geschütz aus auf der Bodenebene
      let lastPtr: { x: number; y: number; t: number } | null = null
      /** Anhebung der Verfolgerkamera auf den Straßenwellen, Rest des Wackelns nach einem Aufprall */
      let carLift = 0, chaseLift: number | null = null, shakeK = 0
      /** Blick durchs Zielfernrohr (nur zu Fuß mit dem Scharfschützengewehr) */
      const scoped = () => zoomOn && !!foot && isSniper(gunNow())
      const aimRay = () => {
        // Zielt man mit der Bildmitte, bleibt `lastPtr` unberührt: Der Finger rechnet damit seine Bewegung aus (sonst springt der Blick)
        const mitte = midAim() || scoped() || heliGun(), r0 = renderer.domElement.getBoundingClientRect(), zp = mitte ? { x: r0.left + r0.width / 2, y: r0.top + r0.height / 2, t: performance.now() } : lastPtr
        if (!zp || performance.now() - zp.t > 10000 || (touchMode && !foot && !midAim() && driveArmed() && performance.now() - tapAt > 2500)) return null
        const rc = new THREE.Raycaster(), r = renderer.domElement.getBoundingClientRect()
        const back = isCity ? liftCamera(THREE, camera, chaseLift) : null
        rc.setFromCamera(new THREE.Vector2(((zp.x - r.left) / r.width) * 2 - 1, -(((zp.y - r.top) / r.height) * 2 - 1)), camera)
        back?.()
        return rc.ray // (in angehobenen Höhen, siehe gfx/lift.ts)
      }
      /** Maussteuerung am PC: Zeiger gefangen und unsichtbar, die Maus dreht Figur und Kamera, gezielt wird mit dem Fadenkreuz in der Bildmitte */
      let locked = false, aimHold = false, lookT = 0, aimBack = 3.7, aimSide = 0.6
      let zoomOn = false, /** Bildwinkel jetzt und Ziel, bei jedem Gewehr bleibt der letzte Zoom */ scopeF = 16, scopeZ = 16; const scopeMerk = new Map<string, number>()
      let fussFov = 66, fussFovAt = -1e9
      const zoomAn = (an: boolean) => { if (an === zoomOn) return; zoomOn = an; zoomRichtung.current = 0; if (!an) return; scopeZ = scopeMerk.get(gunNow() ?? '') ?? 16; scopeF = Math.min(40, scopeZ * 1.8); lastPtr = null; ptrs.clear() }
      /** Zielfernrohr näher (kleiner Winkel) oder weiter; bessere Gewehre vergrößern stärker */
      const scopeBy = (k: number) => { const g = gunNow(); scopeZ = Math.max(g ? GUNS[g].zoom ?? 5 : 5, Math.min(24, scopeZ * k)); if (g) scopeMerk.set(g, scopeZ) }
      /** Iron-Man-Anzug (nur Admin): zu Fuß fliegen und mit den Handflächen schießen */
      let ironOn = false
      let kskOn = false
      let quadPass: { t: number; x: number; y: number; z: number } | null = null
      let quadAimPt: { x: number; y: number; z: number } | null = null
      let quadAuto = false
      let quadAutoOn = false
      let quadDir = { h: 0, t: -1e9 }
      let fireHold = false
      /** Ich-Perspektive zu Fuß (V); mit Scharfschützengewehr im Zoom immer */
      let egoOn = false
      /** Blick hoch/runter zu Fuß (Bogenmaß; + = nach oben): Touch rechts wischen, Maus mit rechter Taste ziehen, Bild↑/Bild↓ */
      let lookPitch = 0
      const LOOK_MAX = 1.25
      lookRef.current = (d) => { const lm = planeOn === SHIP_KIND ? 1.54 : LOOK_MAX; lookPitch = Math.max(-lm, Math.min(lm, lookPitch + d)) }
      /** Kamera kreist zu Fuß um die Figur (Bogenmaß relativ zur Blickrichtung der Figur; 0 = hinter ihr, π = von vorn). Gelaufen wird immer dorthin, wohin die Figur schaut. */
      let footOrbit = 0, meerFeuer = false
      /** Zoom zu Fuß (Faktor auf den Kameraabstand): Zwei-Finger-Pinch bzw. Mausrad; größer = Figur kleiner */
      let footZoom = 1
      /** Fahrzeug-/Raketen-Kamera: Orbit (Bogenmaß, 0 = hinten), Hoch/Runter (+ = Kamera höher) und Zoom (Faktor auf den Abstand). Rechte Maustaste ziehen / zwei Finger ziehen, Mausrad / Pinch. */
      let vOrbit = 0
      let vPitch = 0
      let vZoom = 1
      const vehCam = () => (!foot || (rkSeat >= 0 && !!rkFly))
      camResetRef.current = () => { vOrbit = 0; vPitch = 0; vZoom = 1; footOrbit = 0; footZoom = 1; lookPitch = 0 }
      /** Finger statt Maus: eigene Kamera beim Umschauen, Mitte = Ziel, wenn man nicht gerade tippt */
      let touchMode = false, tapAt = -1e9
      const touchAim = () => touchMode && !foot && driveArmed() && (!!ride || performance.now() - lookT < 4000)
      const midAim = () => locked || (touchAim() && performance.now() - tapAt > 300)
      const vCustom = () => vOrbit !== 0 || vPitch !== 0 || vZoom !== 1
      const vDrag = (dx: number, dy: number) => {
        vOrbit = wrapA(vOrbit - dx * 0.006) // kurzer Weg zurück nach vorn, nie einmal ganz herum
        vPitch = Math.max(-1.3, Math.min(1.45, vPitch - dy * 0.005))
      }
      /** Kamera um den Punkt (px,py,pz) drehen/neigen/zoomen, ausgehend von der aktuellen Kameraposition */
      vCamRef.current = (px, py, pz, minY) => {
        if (!vCustom()) return
        const dx = camera.position.x - px, dy = camera.position.y - py, dz = camera.position.z - pz
        const r = Math.hypot(dx, dy, dz) * vZoom
        const az = Math.atan2(dx, dz) + vOrbit
        const el = Math.max(-1.4, Math.min(1.45, Math.atan2(dy, Math.hypot(dx, dz)) + vPitch))
        camera.position.set(px + r * Math.cos(el) * Math.sin(az), Math.max(minY, py + r * Math.sin(el)), pz + r * Math.cos(el) * Math.cos(az))
        camera.up.set(0, 1, 0); camera.lookAt(px, py, pz)
      }
      let eyeUp = 1.62, duckCam = 0; const egoBody = new EgoBody(THREE); cleanups.push(() => egoBody.dispose())
      const ptrs =new Map<number, { x: number; y: number }>()
      const silvK = { frei: null as { l: [number, number, number] | null; r: [number, number, number] | null } | null }
      const viewGun = makeViewGun(THREE, scene); cleanups.push(() => viewGun.dispose())
      /** Nachladen: Geräusche passend zur Bewegung */
      let loadWas = 0
      const tickLoad = (now: number) => { const k = gunNow(), p = k ? mag.loading(k, now) : null; if (p === null || !k) { loadWas = 0; return } for (const q of reloadSounds(k, loadWas, p)) sfx(q); loadWas = p }
      const egoNow = () => ((egoOn || slide?.id === 'roehre' || trn?.mode === 'in') && !drv) || (zoomOn && isSniper(gunNow()))
      egoRef.current = () => { egoOn = !egoOn; setEgoUi(egoOn); if (jetOn()) try { localStorage.setItem('vt-jet-ego', egoOn ? '1' : '0') } catch { /* egal */ } }
      /** Waffe in der Hand: gewählt über die Leiste (1–9) – ohne Wahl die Pistole, sonst Schlagstock, sonst Fäuste. `borrowed` = aus der Kaserne genommen (bis zum nächsten Tod) */
      type Weapon = 'fist' | 'baton' | GunKind
      let sel0: Weapon | 'auto' = 'auto'
      const borrowed = new Set<GunKind>(), mag = new Magazine()
      // ── Waffenschrank in der Villa ──
      let schrankSah = -1e9; const schrankWer = online?.userId ?? 'ich'; let abgelegt = ladeSchrank(schrankWer), schrankAuf = false
      const zeigSchrank = () => {
        const c = carryRef.current, eigen = c.known.filter((k) => gearRef.current[k]), drin: SchrankDing[] = [...imSchrank({ traegt: haveGun, eigen, weg: c.held?.guns ?? [], abgelegt }), ...(batonRef.current && c.home ? ['baton' as const] : [])]
        villa?.schrank(drin, schrankAuf); if (schrankAuf) { const w = inHand(); setSchrankUi({ an: [...GUN_ORDER.filter(haveGun), ...(haveBaton() && batonRef.current ? ['baton' as const] : [])], drin, hand: w === 'fist' ? null : w }) } else setSchrankUi(null)
      }
      const inSchrank = (k: SchrankDing) => { if (k === 'baton') { if (!carryRef.current.home) applyCarry({ ...carryRef.current, home: true }); return } borrowed.delete(k); const c = carryRef.current; if (c.on.includes(k)) applyCarry({ ...c, on: c.on.filter((q) => q !== k) }); else if (!abgelegt.includes(k)) abgelegt = [...abgelegt, k]; merkSchrank(schrankWer, abgelegt) }
      const nachSchrank = () => { zoomOn = false; setSniperUi(false); mag.stop(); weaponUi(); zeigSchrank() }
      schrankApi.current = {
        wechsel: (k) => {
          if (k === 'baton' ? haveBaton() : haveGun(k)) inSchrank(k)
          else if (k === 'baton') { const n = toggleBaton(carryRef.current); if (n) applyCarry(n); else { say('Leg erst eine Waffe weg, dann passt der Schlagstock wieder an den Gürtel.'); return } }
          else { const n = carryRef.current.known.includes(k) ? toggleCarry(carryRef.current, k) : null; if (n) applyCarry(n); else borrowed.add(k); abgelegt = abgelegt.filter((q) => q !== k); merkSchrank(schrankWer, abgelegt); pickWeapon(k) }
          sfx('pick'); nachSchrank()
        },
        alle: () => { for (const k of GUN_ORDER) if (haveGun(k)) inSchrank(k); if (haveBaton() && batonRef.current) inSchrank('baton'); sfx('reload'); nachSchrank() },
        zu: () => { schrankAuf = false; sfx('open'); zeigSchrank() },
      }; cleanups.push(() => { schrankApi.current = null; setSchrankUi(null) })
      const haveBaton = () => (batonRef.current && !carryRef.current.home && !carryRef.current.held?.baton) || myRole === 'cop'
      const haveGun = (k: GunKind) => (gearRef.current[k] && carryRef.current.on.includes(k)) || borrowed.has(k)
      /** Hände voll? Geliehene zählen mit */
      const gunsFull = (k?: GunKind) => (!k || !haveGun(k)) && GUN_ORDER.filter(haveGun).length >= gunRoom(carryRef.current)
      const inHand = (): Weapon => { if (gunsOff || waffenWeg || silv?.belegt() || silv?.haendeVoll() || mine?.traegt() || mine?.lenkt() || grube?.traegt()) return 'fist'; const w = sel0 === 'auto' ? (haveGun('pistol') ? 'pistol' : haveBaton() ? 'baton' : 'fist') : sel0; return w === 'fist' ? 'fist' : w === 'baton' ? (haveBaton() ? 'baton' : 'fist') : haveGun(w) ? w : 'fist' }
      /** Schusswaffe in der Hand (nicht im Anzug, im Flugzeug …) */
      const gunNow = (): GunKind | null => { if (ironOn || holeOn || planeOn) return null; if (kskOn) return 'rifle'; const w = inHand(); return w === 'fist' || w === 'baton' ? null : w }
      const strikeWith = (): 'fist' | 'baton' => (inHand() === 'baton' && !kskOn ? 'baton' : 'fist')
      const myMask = (): number => planeOn ? planeOn : holeOn ? 512 : ironOn ? (falconRef.current ? FALCON_BIT : 64) : (suitOn ? SPACE_BIT : kskOn ? 256 | 1 | 2 : (gearMask(gearRef.current) & 3) | (dutyRef.current === 'f' ? 128 : 0)) | (gunNow() ? GUNS[gunNow()!].bit : inHand() === 'baton' && !suitOn ? 4 : 0)
      const toggleIron = () => {
        if (!(adminRef.current || ironGrantRef.current) || !isCity) return
        if (waffenWeg && !ironOn) { say('Auf der einsamen Insel gibt es keinen Anzug.'); return }
        if (planeOn || drv || rkSeat >= 0) { say('Erst aussteigen, dann den Anzug anziehen.'); return }
        if (!ironOn && kskOn) { kskOn = false; setKskUi(false) }
        ironOn = !ironOn; setIronUi(ironOn)
        if (ironOn && suitOn) { suitOn = false; setSuitUi(false) }
        hover = newHover()
        if (foot) { makeFootMesh(); if (!ironOn && foot.y > groundAt(foot.x, foot.z, foot.y, 0) + 8) { if (foot.y > SPACE_Y - 100) wearSuit(true); else openChute() } }
        say(ironOn ? 'Fluganzug an! E = abheben und steigen, W = fliegen, Shift = Turbo, R = sinken, Klick/Tippen schießt. Am Boden läufst du normal. Tippe auf die Minimap: Bombe!' : 'Anzug aus.')
      }
      ironRef.current = toggleIron
      const toggleKsk = () => {
        if (!(adminRef.current || kskGrantRef.current) || !isCity) return
        if (waffenWeg && !kskOn) { say('Auf der einsamen Insel gibt es keinen Anzug.'); return }
        if (!kskOn && ironOn) toggleIron()
        kskOn = !kskOn; setKskUi(kskOn)
        if (foot) { const f = foot; makeFootMesh(); foot = f }
        say(kskOn ? 'KSK-Spezialausrüstung an: Sturmgewehr, Spezialpanzerung, Nachtsicht. Knopf „Quad rufen“ holt dein Quad.' : 'KSK-Ausrüstung aus.')
      }
      kskRef.current = toggleKsk
      kskOffRef.current = () => { if (kskOn) toggleKsk() }
      // ── KSK-Bunker: Luke, Fahrstuhl, Halle ──
      const bunker = isCity ? buildBunker(THREE, scene) : null
      if (bunker) {
        cleanups.push(() => bunker.dispose())
        bunkerQuadRef.current = (l) => bunker.setQuad(l.color, l.weapon)
        bunker.setQuad(loadoutRef.current.color, loadoutRef.current.weapon)
      }
      let hatchP = 0, hatchWant = 0, liftP = 0, liftDir = 0, hatchOpenT = 0, bunkerT = 0, carryQuad = false
      const isKsk = () => adminRef.current || kskGrantRef.current
      // ═══ Häuser, Garage, Wandkameras, KSK-Aufträge, Flugzeug (Update 155) ═══
      const houseWorld = makeHouseWorld(THREE, scene, { hide: (b, on) => rs.hideBuilding(b, on), decor: (b, on) => rs.decorHide(b, on), refresh: () => rs.refreshInterior() })
      cleanups.push(() => houseWorld.dispose())
      let houses: HouseData[] = []
      // — Bot-Häuser (alle Clients zeichnen sie; Daten kommen per 'bh' vom Admin-Client) —
      interface BotHouse { id: string; name: string; bld: number; col: string; furn: Furn[]; wall: string | null }
      let botHs: BotHouse[] = []
      const parseBotHouses = (j: unknown): BotHouse[] => {
        if (!Array.isArray(j)) return []
        const out: BotHouse[] = []
        for (const o of j.slice(0, MAX_BOTS) as Array<Record<string, unknown>>) {
          const b = houseById(Number(o.bld)); if (!b || typeof o.id !== 'string') continue
          out.push({ id: o.id, name: String(o.n ?? '').slice(0, 24), bld: Number(o.bld), col: /^#[0-9a-f]{6}$/i.test(String(o.col)) ? String(o.col) : '#94a3b8', furn: sanitizeFurn(o.furn, b), wall: typeof o.wall === 'string' ? sanitizeWall(o.wall) : null })
        }
        return out
      }
      let otherHs: HouseData[] = []
      const refreshHouseWorld = () => houseWorld.setHouses([...houses, ...otherHs.filter((oh) => !houses.some((h) => h.bld === oh.bld)), ...botHs.filter((bh) => !houses.some((h) => h.bld === bh.bld) && !otherHs.some((oh) => oh.bld === bh.bld)).map((bh) => ({ bld: bh.bld, furn: bh.furn, garage: [], wall: bh.wall, style: 'standard' as const }))])
      const setBotHouses = (l: BotHouse[]) => { botHs = l; syncWalls(); refreshHouseWorld() }
      const houseOf = (id: number) => houses.find((h) => h.bld === id)
      const setHouse = (h: HouseData) => { houses = houses.some((o) => o.bld === h.bld) ? houses.map((o) => (o.bld === h.bld ? h : o)) : [...houses, h] }
      const saveHouse = (h: HouseData) => { void raceHouseSave(h.bld, h.furn, h.garage, h.wall, h.style).catch((e) => say(errorMessage(e))) }
      const syncWalls = () => { wallColors.clear(); for (const h of [...otherHs, ...botHs, ...houses]) if (h.wall) wallColors.set(h.bld, h.wall) }
      /** Haus mit eigenem Raumschiff (Dach, Rampe) */
      let shipBld: number | null = null
      let shipRamp: import('three').Group | null = null
      const applyShip = () => {
        if (shipRamp) { scene.remove(shipRamp); shipRamp = null }
        const b = shipBld === null ? null : houseById(shipBld)
        if (!b) { setShipHouses([]); return }
        const sh = { x: b.x, z: b.z, w: b.w, d: b.d, h: b.h }
        setShipHouses([sh]); shipRamp = makeRamp(THREE, sh); scene.add(shipRamp)
        shipRespawn()
      }
      shipRespawn = () => {
        const b = shipBld === null ? null : houseById(shipBld)
        if (!b || planeOn === SHIP_KIND || parkedPlanes.some((q) => q.kind === SHIP_KIND)) return
        const pad = shipPad(b), mesh = makeAircraft(THREE, 'ship'); mesh.position.set(pad.x, pad.y + 0.2, pad.z); scene.add(mesh)
        parkedPlanes.push({ kind: SHIP_KIND, x: pad.x, y: pad.y + 0.2, z: pad.z, h: 0, mesh })
      }
      cleanups.push(() => { if (shipRamp) scene.remove(shipRamp); setShipHouses([]) })
      if (online && isCity) void raceShipGet().then((j) => { if (dead || !j) return; shipBld = j.bld; applyShip() }).catch(() => undefined)
      let furnOpen: { b: Bld; furn: Furn[]; wall: string | null; style: HouseStyle; villaOk: boolean } | null = null
      if (online && isCity) {
        const loadOthers = () => void raceHousesPublic().then((j) => { if (dead) return; otherHs = parseHouses(j).map((h) => ({ ...h, garage: [] })); syncWalls(); refreshHouseWorld(); rs.refreshInterior() }).catch(() => undefined)
        loadOthers()
        const ivO = window.setInterval(loadOthers, 45000)
        cleanups.push(() => window.clearInterval(ivO))
      }
      // Spielstart: wer ein Haus hat, beginnt zu Fuß in seinem Haus (das Auto parkt vor der Garage)
      const c0 = { x: car.x, z: car.z }
      let homeStarted = false
      /** Der Admin wacht in seiner Villa auf, das Auto steht im Hof */
      const startInVilla = () => {
        if (homeStarted || dead || foot || ride || chase || rescue || myRole || Math.hypot(car.x - c0.x, car.z - c0.z) > 8 || Math.abs(car.v) > 1) return
        homeStarted = true; mkParked({ ...car, x: -1072, z: 108, h: Math.PI / 2, v: 0, lvl: 0, y: 0 }, eff.kind, eff.color, myStats, topNow, eff.up, false)
        foot = newWalker(-1112, 90.4, 0, HAUS.y1 + 0.02); makeFootMesh(); myMesh.visible = false; footKo = 0; car = { ...car, x: -1072, z: 108 }; say('Guten Morgen, Chef! Willkommen in deiner Villa.')
      }
      const startAtHome = () => {
        if (adminRef.current) { startInVilla(); return }
        if (homeStarted || dead || foot || ride || chase || rescue || myRole || !houses.length) return
        if (Math.hypot(car.x - c0.x, car.z - c0.z) > 8 || Math.abs(car.v) > 1) return
        const h = houses[0], b = houseById(h.bld); if (!b) return
        homeStarted = true
        // Bett ist Pflicht: fehlt es (alte Häuser), wird eines ergänzt und gespeichert
        if (!hasBed(h.furn)) { const f2 = ensureBed(b, h.furn); if (f2 !== h.furn) { const h2 = { ...h, furn: f2 }; setHouse(h2); houseWorld.setFurn(h.bld, f2); saveHouse(h2); h.furn = f2 } }
        const rects = furnRects(b, h.furn), g = garageDoor(b), o = garageOut(g, 3.5)
        let sx = b.x, sz = b.z
        const wake = bedWake(b, h.furn)
        if (wake) { sx = wake.x; sz = wake.z }
        else search: for (let r = 0; r <= 14; r += 1.5) for (let a = 0; a < 8; a++) {
          const x = b.x + Math.cos((a * Math.PI) / 4) * r, z = b.z + Math.sin((a * Math.PI) / 4) * r
          if (Math.abs(x - b.x) > b.w / 2 - 3 || Math.abs(z - b.z) > b.d / 2 - 3) continue
          if (rects.some((q) => x > q.x0 - 0.9 && x < q.x1 + 0.9 && z > q.z0 - 0.9 && z < q.z1 + 0.9)) continue
          sx = x; sz = z; break search
        }
        mkParked({ ...car, x: o.x, z: o.z, h: Math.atan2(g.nx, g.nz), v: 0, lvl: 0, y: 0 }, eff.kind, eff.color, myStats, topNow, eff.up, false)
        foot = newWalker(sx, sz, wake ? Math.atan2(wake.bedX - sx, wake.bedZ - sz) + Math.PI : Math.atan2(g.x - sx, g.z - sz), 0.3)
        makeFootMesh(); myMesh.visible = false; footKo = 0
        car = { ...car, x: sx, z: sz }
        say(wake ? 'Du wachst neben deinem Bett auf. Dein Auto steht vor der Garage.' : 'Du startest in deinem Haus. Dein Auto steht vor der Garage.')
      }
      if (online && isCity) void raceHouseList().then((j) => { if (dead) return; houses = parseHouses(j); syncWalls(); refreshHouseWorld(); startAtHome() }).catch(() => { if (!dead && adminRef.current) startInVilla() })
      let homeCache: Bld[] | null = null
      const homes = () => (homeCache ??= city().buildings.filter(houseEligible))
      let inGarage: { bld: number } | null = null
      let garageStar = 0, garageAt = 0

      const computeActs = (): Array<{ k: string; label: string }> => [...(foot && isCity && !slide && (trick || trickSpot(foot)) ? [{ k: 'trk:vor', label: 'Salto (W)' }, { k: 'trk:rueck', label: 'Rückwärtssalto (S)' }, { k: 'trk:schraube', label: 'Schraube (D)' }, { k: 'trk:bombe', label: 'Arschbombe (Leertaste)' }, { k: 'trk:koepper', label: 'Kopfsprung (Q)' }] : []), ...(foot?.sw && !drown && !ironOn ? [{ k: 'dive:0', label: foot.dv ? 'Auftauchen (Leertaste)' : 'Abtauchen (Q)' }] : []), ...(canRear() ? [{ k: 'rear:0', label: rearGun ? 'Wieder hinsetzen (G)' : 'Hecktür auf und rausschießen (G)' }] : []), ...(eff.kind === 'quad' && !foot && !ride ? [{ k: 'qauto:0', label: quadAutoOn ? 'Auto-Schuss: AN (tippen = aus)' : 'Auto-Schuss: AUS (tippen = an)' }] : []), ...computeActs0()]
      const computeActs0 = (): Array<{ k: string; label: string }> => {
        if (!isCity || rescue || footKo > 0 || inGarage || planeS || camS || ride) return []
        const f = foot as Walker | null
        // Unter der Erde gibt es keine Türen und Läden, aber die Arbeit dort (Waage, Leiter, Bohren) braucht am Tablet ihren Knopf
        if (f && (f.lvl ?? 0) !== 0) { const h = f.lvl === -4 ? grube?.hinweis() : f.lvl === -3 ? (kern?.hinweis() ?? mine?.hinweis() ?? villa?.hinweis()) : null; return h ? [{ k: 'einsatz', label: h }] : [] }
        const px = f ? f.x : car.x, pz = f ? f.z : car.z
        for (const h of houses) { const b = houseById(h.bld); if (b) { const g = garageDoor(b); houseWorld.setDoor(h.bld, Math.hypot(px - g.x, pz - g.z) < 11) } }
        const out: Array<{ k: string; label: string }> = []; { const h = sonder?.hinweis() ?? retter?.hinweis() ?? einsatz?.hinweis() ?? hof?.hinweis() ?? meer?.hinweis() ?? insel?.hinweis() ?? bauS?.hinweis() ?? kern?.hinweis() ?? mine?.hinweis() ?? grube?.hinweis() ?? gangS?.hinweis() ?? burg?.hinweis() ?? turm?.hinweis() ?? lkw?.hinweis() ?? einkaufRef.current?.hinweis() ?? silv?.hinweis() ?? villa?.hinweis() ?? fenster()?.t; if (h) out.push({ k: 'einsatz', label: h }) }
        if (inTuner() && !tuneOn) out.push({ k: 'tune:0', label: 'Tuner-Box öffnen (G)' })
        if (canSell()) out.push({ k: 'sell:0', label: `An den Hehler verkaufen: ${fencePrice(eff.kind, (car.dmg / DMG_MAX) * 100)} Coins (G)` })
        for (const b of homes()) {
          if (Math.abs(b.x - px) > b.w / 2 + 14 || Math.abs(b.z - pz) > b.d / 2 + 14) continue
          const id = houseId(b), mine = houseOf(id), d = layoutOf(b).door
          if (f) {
            const inside = buildingAt(f.x, f.z) === b, dd = Math.hypot(f.x - d.x, f.z - d.z)
            if (!mine && rkSeat < 0 && !(f && f.y > b.h + 1.5) && !botHs.some((bh) => bh.bld === id) && (inside || dd < 4.5)) out.push({ k: `buy:${id}`, label: isAdmin ? 'Haus nehmen (Admin: gratis)' : `Haus kaufen (${HOUSE_PRICE} Coins)` })
            if (mine && (inside || dd < 4.5)) out.push({ k: `furn:${id}`, label: 'Haus einrichten' })
            if (mine && shipBld === null && (inside || dd < 4.5)) out.push({ k: `ship:${id}`, label: isAdmin ? 'Raumschiff aufs Dach (Admin: gratis)' : `Raumschiff aufs Dach bauen (${SHIP_PRICE.toLocaleString('de-DE')} Coins)` })
            if (mine) { const g = garageDoor(b); if (Math.hypot(f.x - g.x, f.z - g.z) < 5) out.push({ k: `gin:${id}`, label: spotHint(f) ? 'Garage betreten' : 'Garage betreten (G)' }) }
          } else if (mine) {
            const g = garageDoor(b), o = garageOut(g, 3)
            if (Math.hypot(car.x - o.x, car.z - o.z) < 8 && Math.abs(car.v) < 15) out.push({ k: `gin:${id}`, label: 'In die Garage fahren (G)' })
          }
        }
        return out
      }

      // — Garage: versteckt vor der Polizei —
      const enterGarage = (id: number) => {
        const h = houseOf(id), b = houseById(id)
        if (!h || !b) return
        if (!foot) {
          if ((Math.abs(car.vy ?? 0) > 1.5 && !(eff.kind === 'heli' && (car.y ?? 0) < flugGrund(car.x, car.z) + 1.9)) || car.fly > 0) { say('In der Luft geht das nicht.'); return }
          if (h.garage.length >= MAX_GARAGE) { say('Die Garage ist voll.'); return }
          const nh: HouseData = { ...h, garage: [...h.garage, { kind: eff.kind, color: eff.color }] }
          setHouse(nh); saveHouse(nh)
          foot = exitFromCar({ ...car, wid: myStats.wid }, 1, myHp)
          if (footMesh) scene.remove(footMesh)
          makeFootMesh(); myMesh.visible = false; footKo = 0
        }
        inGarage = { bld: id }; safe.garage = true; garageStar = 0; garageAt = performance.now()
        houseWorld.setDoor(id, true); window.setTimeout(() => houseWorld.setDoor(id, false), 2600)
        setGarageUi(houseOf(id)?.garage ?? [])
        say('Das Tor schließt sich – hier findet dich die Polizei nicht.')
      }
      const leaveGarage = (carIdx: number | null) => {
        const g0 = inGarage; if (!g0) return
        const b = houseById(g0.bld), h = houseOf(g0.bld); if (!b || !h) { inGarage = null; safe.garage = false; setGarageUi(null); return }
        const gd = garageDoor(b), hh = Math.atan2(gd.nx, gd.nz)
        if (carIdx !== null && h.garage[carIdx]) {
          const c = h.garage[carIdx], o = garageOut(gd, 5.5)
          const nh: HouseData = { ...h, garage: h.garage.filter((_, i) => i !== carIdx) }
          setHouse(nh); saveHouse(nh)
          mkParked({ ...car, x: o.x, z: o.z, h: hh, v: 0, steer: 0, slip: 0, y: 0, vy: 0, fly: 0, lvl: 0, dmg: 0, hit: 0, bump: 0 }, c.kind, c.color, statsFor(c.kind), undefined, undefined, false)
        }
        const o2 = garageOut(gd, 2.6)
        foot = newWalker(o2.x + gd.tx * 3.2, o2.z + gd.tz * 3.2, hh)
        if (footMesh) footMesh.visible = true
        inGarage = null; safe.garage = false; setGarageUi(null)
        houseWorld.setDoor(g0.bld, true)
        say(carIdx !== null ? 'Dein Auto steht vor der Garage – steig ein.' : 'Du verlässt die Garage.')
      }
      const garageTick = (dt: number): boolean => {
        if (!inGarage || !foot) return false
        foot = { ...foot, vx: 0, vz: 0, vy: 0, sp: 0 }
        if (footMesh) footMesh.visible = false
        garageStar += dt
        if (garageStar > 3) { garageStar = 0; if (stars > 0) setStars(stars - 1) }
        return true
      }

      // — Admin-Bots: der Admin-Client simuliert sie und sendet sie wie echte Spieler (Id bot-N) —
      let botSys: ReturnType<typeof makeBots> | null = null
      let botCfg = { n: 0, skill: 3 }
      let botSendT = 0, botHouseT = 0
      const botHitLocal = (ev: string, to: string, d: number) => { if (!botSys) return; if (ev === 'sd') botSys.hit(to, d || 5, Date.now()); else if (ev === 'rk') botSys.hit(to, 80, Date.now()) }
      botPulledRef.current = (id, by) => {
        const b = botSys?.bots.find((q) => q.id === id); if (!b || b.wk || !PULLABLE(b.kind)) return
        b.wk = true; b.v = 0; b.x += Math.cos(b.h) * 2; b.z -= Math.sin(b.h) * 2; b.y = 0; b.act = 'idle'; b.ph = 0; b.t = Date.now(); b.route = []; b.ri = 0
        if (by === online?.userId) pullAckRef.current(id); else if (ready) void ch?.send({ type: 'broadcast', event: 'jo', payload: { to: by, by: id } }).catch(() => undefined)
      }
      const syncBotHouses = () => {
        const l = (botSys?.bots ?? []).filter((b) => b.home >= 0).map((b) => ({ id: b.id, n: b.name, bld: b.home, col: b.color, furn: b.furn, wall: b.wall }))
        setBotHouses(parseBotHouses(l))
        if (ready) void ch?.send({ type: 'broadcast', event: 'bh', payload: { l } }).catch(() => undefined)
      }
      const botEmit = (ev: string, p: Record<string, unknown>) => {
        if (ev === 'bh') { syncBotHouses(); return }
        if (ready) void ch?.send({ type: 'broadcast', event: ev, payload: p }).catch(() => undefined)
        const me = online?.userId
        if (ev === 'fo' && Number(p.s) === einsatz?.jetzt()?.slot) einsatz?.hilf()
        else if (ev === 'bn') { if (!p.to || p.to === me) say(String(p.t)) }
        else if (p.to === me) {
          if (ev === 'sd') hurtByShot(Math.max(1, Math.min(40, Number(p.d) || 5)), p.k === 'f', true)
          else if (ev === 'mc') { if (rescue && !rescue.claimed && typeof p.by === 'string') rescueClaim(p.by) }
          else if (ev === 'mp') { if (rescue && rescue.claimed === p.by) { rescue.phase = 'carried'; say('Die Sanitäter haben dich aufgeladen – ab ins Krankenhaus!') } }
          else if (ev === 'mh') { if (rescue) finishRescue() }
        }
      }
      const isRealRemote = (r: Remote) => !r.id.startsWith('pb-') && !r.id.startsWith('pk-') && !r.id.startsWith('bot-') && !r.id.endsWith('w') && !r.id.startsWith('sw') && r.kind !== 'swatman' && fresh(r)
      const botCtx: BotCtx = {
        route: (a, b, c, d) => streetRoute(a, b, c, d),
        poi: (k) => { const q = pois().find((o) => o.kind === k); return q ? { x: q.x, z: q.z } : null },
        fire: () => { const f = einsatz?.jetzt(); return f?.art === 'kueche' ? { slot: f.slot, x: f.x, z: f.z, spot: { x: f.x - Math.sin(f.h) * 24, z: f.z - Math.cos(f.h) * 24 } } : null },
        victims: () => {
          const out: Array<{ id: string; x: number; z: number; claimed: string }> = []
          for (const r of remotes.values()) if (r.dn && !gangS?.patient(r.id) && isRealRemote(r)) out.push({ id: r.id, x: r.x, z: r.z, claimed: r.dc ?? '' })
          if (rescue && online) out.push({ id: online.userId, x: (foot ?? car).x, z: (foot ?? car).z, claimed: rescue.claimed ?? '' })
          return out
        },
        humans: () => {
          const out: Array<{ id: string; x: number; z: number; safe: boolean; foot: boolean }> = []
          for (const r of remotes.values()) if (isRealRemote(r) && !r.rd) out.push({ id: r.id, x: r.x, z: r.z, safe: !!r.hd || !!r.dn, foot: !!r.wk })
          if (online) out.push({ id: online.userId, x: (foot ?? car).x, z: (foot ?? car).z, safe: hiddenNow || inBunkerNow() || footKo > 0 || !!rescue || !!planeS || !!camS, foot: !!foot })
          return out
        },
        pickHouse: (taken) => { const hs = homes().filter((b) => !taken.includes(houseId(b)) && !houses.some((h) => h.bld === houseId(b))); return hs.length ? hs[Math.floor(Math.random() * hs.length)] : null },
        houseId,
        houseOut: (id) => { const b = houseById(id); return b ? garageOut(garageDoor(b), 6) : null },
        houseBld: (id) => houseById(id) ?? null,
        emit: botEmit,
        say: (t) => botEmit('bn', { t }),
        armyVehicles: () => ARMY.vehicles.filter((v) => v.kind !== 'armycar').map((v) => ({ kind: v.kind as 'tank' | 'heli', x: v.x, z: v.z })),
        armyGate: () => ({ x: ARMY.cx, z: ARMY.cz - ARMY.half - 6 }),
        blocked: (ax, ay, az, bx, by, bz) => shotBlocked(ax, ay, az, bx, by, bz),
      }
      const applyBots = () => {
        if (!botSys) botSys = makeBots(botCtx)
        const bs = botSys
        while (bs.bots.length < botCfg.n && bs.bots.length < MAX_BOTS) bs.spawn(botCfg.skill)
        while (bs.bots.length > botCfg.n) { const b = bs.bots[bs.bots.length - 1]; const r = remotes.get(b.id); if (r?.mesh) scene.remove(r.mesh); remotes.delete(b.id); bs.remove(b) }
        for (const b of bs.bots) { b.skill = botCfg.skill; b.hp = SKILLS[botCfg.skill - 1].hp }
        syncBotHouses()
      }
      const tickBots = (dt: number, now: number) => {
        if (!botSys || !botSys.bots.length || !online || !adminRef.current) return
        botSys.tick(dt, Date.now())
        if (now - botSendT > 100) { botSendT = now; for (const b of botSys.bots) { const pl = botSys.payload(b); onRLocal?.(pl); outbox.put(pl) } }
        if (now - botHouseT > 12000) { botHouseT = now; syncBotHouses() }
      }

      // — KSK-Aufträge —
      interface KMission { kind: 'kill' | 'car'; ped?: Ped; pk?: Parked; x: number; z: number; t0: number; text: string; beam: import('three').Mesh }
      let kmission: KMission | null = null
      const beamGeo = new THREE.CylinderGeometry(0.4, 0.4, 180, 8, 1, true)
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.5, depthWrite: false })
      cleanups.push(() => { beamGeo.dispose(); beamMat.dispose() })
      const endKMission = () => { const m = kmission; if (!m) return; if (m.ped) m.ped.keep = false; m.beam.parent?.remove(m.beam); kmission = null; setMissionTxt('') }
      const failKMission = (why: string) => { endKMission(); say(`Auftrag gescheitert: ${why}`) }
      const completeKMission = () => {
        const m = kmission; if (!m) return
        const kind = m.kind
        endKMission(); say('Auftrag erfüllt! Der Auftraggeber überweist …')
        void raceKskMissionPay(kind).then((r) => { if (dead) return; walletRef.current?.setBalance(r.koins); say(`Auftrag erfüllt: +${r.coins} Coins`) }).catch((e) => say(errorMessage(e)))
      }
      const startKMission = (kind: 'kill' | 'car') => {
        if (kmission) return
        const me2 = foot ?? car, L = CITY.half - 60
        const beam = new THREE.Mesh(beamGeo, beamMat); beam.position.y = 90
        const far = () => { for (let t = 0; t < 60; t++) { const x = (Math.random() * 2 - 1) * L, z = (Math.random() * 2 - 1) * L; if (Math.hypot(x - me2.x, z - me2.z) > 160) return { x, z } } return { x: -me2.x, z: -me2.z } }
        if (kind === 'kill') {
          let ped: Ped | undefined
          for (let t = 0; t < 40 && !ped; t++) { const q = far(); ped = spawnPed(q.x, q.z) }
          if (!ped) { say('Gerade lässt sich keine Zielperson finden – versuch es gleich nochmal.'); return }
          ped.keep = true; ped.m.add(beam)
          kmission = { kind, ped, x: ped.w.x, z: ped.w.z, t0: performance.now(), text: 'Schalte die rot markierte Person aus', beam }
        } else {
          const P = CITY.pitch
          let x = 0, z = 0, ok = false
          for (let t = 0; t < 60 && !ok; t++) { const q = far(); x = Math.round(q.x / P) * P + 5; z = q.z; ok = !buildingAt(x, z) }
          const pk = mkParked({ ...car, x, z, h: 0, v: 0, steer: 0, slip: 0, y: 0, vy: 0, fly: 0, lvl: 0, dmg: 0, hit: 0, bump: 0 }, 'supercar', '#facc15', statsFor('supercar'), undefined, undefined, false)
          pk.mesh.add(beam)
          kmission = { kind, pk, x, z, t0: performance.now(), text: 'Klaue den gelben Supercar (roter Strahl)', beam }
        }
        say('Auftrag angenommen – das Ziel ist auf der Karte (blinkender Punkt).')
      }
      const kmissionText = (): string => { const m = kmission; if (!m) return ''; const me2 = foot ?? car; return `${m.text} · ${Math.round(Math.hypot(m.x - me2.x, m.z - me2.z))} m` }
      const tickKMission = (now: number) => {
        const m = kmission; if (!m) return
        if (now - m.t0 > 360000) { failKMission('Die Zeit ist abgelaufen.'); return }
        if (m.kind === 'kill' && m.ped) {
          if (m.ped.st === 'dead') { completeKMission(); return }
          if (!peds.includes(m.ped)) { failKMission('Die Zielperson ist verschwunden.'); return }
          m.x = m.ped.w.x; m.z = m.ped.w.z
        } else if (m.pk) {
          if (parked.includes(m.pk)) { m.x = m.pk.car.x; m.z = m.pk.car.z }
          else if (!foot && !ride && eff.kind === 'supercar' && eff.color === '#facc15') completeKMission()
          else failKMission('Das Zielauto ist weg.')
        }
      }

      // — Flugzeug und Fallschirm —
      interface PlaneS { x: number; z: number; tx: number; tz: number; h: number; mesh: import('three').Group; phase: 'fly' | 'away'; t: number }
      let planeS: PlaneS | null = null
      let chute: import('three').Group | null = null
      let chuteT = 0
      const PLANE_Y = 150
      const mkChute = () => {
        const cg = new THREE.Group(), can = new THREE.Mesh(new THREE.SphereGeometry(2.7, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2.4), new THREE.MeshStandardMaterial({ color: 0xea580c, side: THREE.DoubleSide, roughness: 0.8 }))
        can.position.y = 3.1; can.castShadow = true; cg.add(can)
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, ln = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 3.4, 4), new THREE.MeshBasicMaterial({ color: 0xe5e7eb })); ln.position.set(Math.sin(a) * 1.25, 2.4, Math.cos(a) * 1.25); ln.rotation.set(Math.cos(a) * 0.72, 0, -Math.sin(a) * 0.72); cg.add(ln) }
        return cg
      }
      const openChute = () => { if (!footMesh || chute) return; chute = mkChute(); footMesh.add(chute); chuteT = 0 }
      const mkPlane = () => {
        const g = new THREE.Group()
        const mat = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.2 })
        const add = (geo: import('three').BufferGeometry, c: number, x: number, y: number, z: number, rx = 0) => { const m = new THREE.Mesh(geo, mat(c)); m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return m }
        add(new THREE.CylinderGeometry(1.4, 1.0, 12, 12), 0x4b5320, 0, 0, 0, Math.PI / 2)
        add(new THREE.ConeGeometry(1.4, 2.6, 12), 0x374151, 0, 0, 7.3, Math.PI / 2)
        add(new THREE.BoxGeometry(20, 0.3, 3.2), 0x3d4a32, 0, 0.35, 0.6)
        add(new THREE.BoxGeometry(6.4, 0.25, 1.8), 0x3d4a32, 0, 0.9, -5.6)
        add(new THREE.BoxGeometry(0.25, 2.6, 1.8), 0x3d4a32, 0, 2, -5.6)
        for (const sx of [-5, 5]) add(new THREE.CylinderGeometry(0.5, 0.5, 2, 10), 0x1f2937, sx, 0.1, 1.4, Math.PI / 2)
        const prop = add(new THREE.BoxGeometry(0.2, 5, 0.25), 0x111827, 0, 0, 8.7)
        g.userData.prop = prop
        return g
      }
      const disposeTree = (o: import('three').Object3D) => o.traverse((c) => { const m = c as import('three').Mesh; if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose(); const mt = m.material as import('three').Material | undefined; if (mt && 'dispose' in mt && !mt.userData.shared) mt.dispose() })
      cleanups.push(() => { if (planeS) { scene.remove(planeS.mesh); disposeTree(planeS.mesh) } })
      const startPlane = (tx: number, tz: number) => {
        const f = foot as Walker | null
        if (!f || (f.lvl ?? 0) !== -2 || liftDir !== 0 || planeS) return
        if (!isKsk()) { say('Das Flugzeug ist nur für die KSK.'); return }
        const h = Math.atan2(tx - BUNKER.ex, tz - BUNKER.ez)
        const mesh = mkPlane(); mesh.position.set(BUNKER.ex, PLANE_Y, BUNKER.ez); mesh.rotation.y = h; scene.add(mesh)
        planeS = { x: BUNKER.ex, z: BUNKER.ez, tx, tz, h, mesh, phase: 'fly', t: 0 }
        safe.plane = true
        foot = { ...f, x: BUNKER.ex, z: BUNKER.ez, y: PLANE_Y + 1, lvl: 0, vx: 0, vz: 0, vy: 0, sp: 0, h }
        if (footMesh) footMesh.visible = false
        say('Du bist im Flugzeug über dem Bunker – es fliegt zum Ziel und wirft dich mit dem Fallschirm ab.')
      }
      const planeTick = (dt: number): boolean => {
        const p = planeS
        if (!p || p.phase !== 'fly' || !foot) return false
        const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz)
        if (d < 25) {
          p.phase = 'away'; p.t = 0; safe.plane = false
          foot = { ...foot, y: PLANE_Y - 2, vy: -2, vx: 0, vz: 0 }
          if (footMesh) {
            footMesh.visible = true
            openChute()
          }
          say('Absprung! Der Fallschirm öffnet sich – steuere zum Ziel.')
          return false
        }
        const k = Math.min(1, (80 * dt) / d)
        p.x += dx * k; p.z += dz * k
        foot = { ...foot, x: p.x, z: p.z, y: PLANE_Y + 1, vx: 0, vz: 0, vy: 0, sp: 0, h: p.h, lvl: 0 }
        if (footMesh) footMesh.visible = false
        return true
      }
      const tickPlaneMesh = (dt: number) => {
        const p = planeS; if (!p) return
        const prop = p.mesh.userData.prop as import('three').Object3D | undefined
        if (prop) prop.rotation.z += dt * 45
        if (p.phase === 'away') { p.t += dt; p.x += Math.sin(p.h) * 80 * dt; p.z += Math.cos(p.h) * 80 * dt; if (p.t > 12) { scene.remove(p.mesh); disposeTree(p.mesh); planeS = null; return } }
        p.mesh.position.set(p.x, PLANE_Y, p.z)
      }

      // — Wandkameras ansehen (vom Drohnen-Computer im Bunker) —
      const wcs = wallCams()
      cleanups.push(makeWallCamMeshes(THREE, scene, wcs))
      type CamPick = { x: number; y: number; z: number; name: string }
      interface CamEntry { cam: WallCam; find: () => CamPick | null }
      let camS: { list: CamEntry[]; i: number } | null = null
      let camUiT = 0
      let dayT = 0, dayN = -1, snowW = weatherAt(0), wetterFrei = true, donnerNr = -1, donnerAt = 0, donnerD = 0, blitzH = 0
      const openCams = () => {
        const persons: Array<{ x: number; y: number; z: number; name: string; w: number; find: () => CamPick | null }> = []
        for (const r of remotes.values()) if (!r.id.startsWith('pb-') && !r.id.startsWith('pk-') && !r.id.endsWith('w') && !r.rd && fresh(r) && !r.hd) { const id = r.id; persons.push({ x: r.x, y: 1.2, z: r.z, name: r.name, w: 0, find: () => { const q = remotes.get(id); return q ? { x: q.x, y: (q.yy ?? 0) + 1.2, z: q.z, name: q.name } : null } }) }
        for (const pd of peds) if (pd.st !== 'dead') persons.push({ x: pd.w.x, y: 1.2, z: pd.w.z, name: 'Passant', w: 1, find: () => (pd.st === 'dead' ? null : { x: pd.w.x, y: pd.w.y + 1.2, z: pd.w.z, name: 'Passant' }) })
        const list: CamEntry[] = []
        for (const cam of wcs) {
          const dx0 = Math.sin(cam.yaw), dz0 = Math.cos(cam.yaw)
          let best: (typeof persons)[number] | null = null, bs = 1e9
          for (const q of persons) {
            const dx = q.x - cam.x, dz = q.z - cam.z, d = Math.hypot(dx, dz)
            if (d < 3 || d > 80 || (dx * dx0 + dz * dz0) / d < 0.34) continue
            const sc = d + q.w * 300
            if (sc < bs) { bs = sc; best = q }
          }
          if (best) list.push({ cam, find: best.find })
        }
        list.sort((a, b) => (a.find()?.name === 'Passant' ? 1 : 0) - (b.find()?.name === 'Passant' ? 1 : 0))
        if (list.length === 0) { const me2 = foot ?? car; for (const cam of [...wcs].sort((a, b) => Math.hypot(a.x - me2.x, a.z - me2.z) - Math.hypot(b.x - me2.x, b.z - me2.z)).slice(0, 8)) list.push({ cam, find: () => null }); say('Gerade sieht keine Kamera jemanden – du siehst die nächsten Kameras.') }
        camS = { list: list.slice(0, 40), i: 0 }
        setCamUi({ n: camS.list.length, i: 0, who: camS.list[0].find()?.name ?? 'niemand im Bild' })
      }
      const tickExtras = (dt: number, now: number) => {
        tickBots(dt, now); tickConvoy(dt, now)
        houseWorld.tick((foot ?? car).x, (foot ?? car).z, dt)
        if (isCity && now - dayT > 500) {
          dayT = now
          const ib0 = foot ? buildingAt(foot.x, foot.z) : null, ib = ib0 && foot && foot.y <= ib0.h + 0.3 ? ib0 : null
          houseWorld.setInside(ib ? houseId(ib) : -1)
          // Tag/Nacht: alle 5 Minuten Wechsel (für alle Spieler gleich, nach Uhrzeit), mit kurzem sanftem Übergang
          const n = Math.max(nightness(Date.now() / 1000 + dayOff), silvNacht())
          if (Math.abs(n - dayN) > 0.004) { dayN = n; rs.setNight(n) }
          { const w0 = weatherAt(Date.now() / 1000), w = silvNacht() > 0.5 ? { ...w0, snowing: 0, regen: 0, gewitter: 0, nebel: 0, grau: 0 } : w0; if (w.snowing > 0.5 && snowW.snowing <= 0.5) say('❄ Es schneit! Der Schnee bleibt eine Weile liegen.'); else if (snowW.cover > 0.5 && w.cover <= 0.5) say('Der Schnee ist weggetaut.'); else if (w.gewitter > 0.5 && snowW.gewitter <= 0.5) say('⛈ Ein Gewitter zieht auf!'); else if (w.regen > 0.3 && snowW.regen <= 0.3) say('🌧 Es regnet. Vorsicht, die Straßen sind rutschig.'); else if (w.nebel > 0.5 && snowW.nebel <= 0.5) say('🌫 Dichter Nebel in der Stadt.'); snowW = w; rs.snow?.set(w.cover, w.snowing, !ib)
            // im Haus, im Bunker, im Tunnel und hoch über den Wolken bleibt es trocken
            wetterFrei = !ib && !(foot && drinnenBw(foot.x, foot.y, foot.z)) && !inBunkerNow() && (foot?.lvl ?? car.lvl ?? 0) === 0 && camera.position.y < 700 && !activeCrane(); rs.wetterFx?.setze(w.regen, wetterFrei); rs.setWetter(camera.position.y > 900 ? { ...w, nebel: 0, grau: 0, regen: 0 } : w, blitzH); strasse.haftung = haftung(w)
            { const fz = lakeFrozenFor(w.cover, isLakeFrozen()); if (fz !== isLakeFrozen()) { setLakeFrozen(fz); say(fz ? '❄ Der See ist zugefroren – Schlittschuhlaufen und Schliddern!' : 'Das Eis schmilzt – runter vom See!') } } }
        }
        tickKMission(now)
        tickPlaneMesh(dt)
        if (camS && now - camUiT > 300) { camUiT = now; const cs = camS; const who = cs.list[cs.i].find()?.name ?? 'niemand im Bild'; setCamUi((o) => (o && o.i === cs.i && o.who === who && o.n === cs.list.length ? o : { n: cs.list.length, i: cs.i, who })) }
      }
      xRef.current = (cmd, a) => {
        if (cmd === 'bots') { const o = a as { n: number; skill: number }; botCfg = { n: Math.max(0, Math.min(MAX_BOTS, o.n)), skill: Math.max(1, Math.min(5, o.skill)) }; applyBots(); return }
        if (cmd === 'act' && a === 'einsatz') { if (!sonder?.taste() && !retter?.taste() && !einsatz?.taste() && !hof?.taste() && !meer?.taste() && !insel?.taste() && !bauS?.taste() && !kern?.taste() && !mine?.taste() && !grube?.taste() && !gangS?.taste() && !burg?.taste() && !turm?.taste() && !lkw?.taste() && !einkaufRef.current?.taste() && !silv?.taste() && !villa?.taste()) fenster()?.tu(); return }
        if (cmd === 'act') {
          if (a === 'sell:0') { sellCar(); return }
          if (a === 'tune:0') { tuneOpen(); return }
          const [kind, ids] = String(a).split(':'), id = Number(ids), b = houseById(id)
          if (kind === 'rear') { rearToggle(); return }
          if (kind === 'trk') { trickGo(ids as TrickKey); return }
          if (kind === 'dive') { if (foot?.dv) { riseOn = true; diveT = 0 } else { diveT = 0.9; riseOn = false } return }
          if (kind === 'qauto') { quadAutoOn = !quadAutoOn; say(quadAutoOn ? 'Quad: Auto-Schuss an.' : 'Quad: Auto-Schuss aus – schieße selbst mit der Schuss-Taste.'); return }
          if (!b) return
          if (kind === 'buy') void raceHouseBuy(id).then((r) => { if (dead) return; walletRef.current?.setBalance(r.koins); const hf = ensureBed(b, []), nh = { bld: id, furn: hf, garage: [], wall: null, style: 'standard' as HouseStyle }; setHouse(nh); saveHouse(nh); refreshHouseWorld(); say('Das Haus gehört jetzt dir – mit einem Bett, in dem du aufwachst. Du kannst es einrichten und hast eine Garage.') }).catch((e) => say(errorMessage(e)))
          else if (kind === 'ship') { if (houseOf(id) && shipBld === null) void raceShipBuy(id).then((r) => { if (dead) return; walletRef.current?.setBalance(r.koins); shipBld = id; applyShip(); say('Dein Raumschiff steht auf dem Dach! Laufe die Rampe außen am Haus hoch und steige mit X ein.') }).catch((e) => say(errorMessage(e))) }
          else if (kind === 'furn') { const h = houseOf(id); if (h) { furnOpen = { b, furn: h.furn, wall: h.wall, style: h.style, villaOk: villaAllowed(walletRef.current?.total ?? 0n, adminRef.current) }; setFurnUi(furnOpen) } }
          else if (kind === 'gin') enterGarage(id)
        } else if (cmd === 'furnChange') {
          const fu = furnOpen; if (!fu) return
          const id = houseId(fu.b), h = houseOf(id); if (!h) return
          const f = a as Furn[]; setHouse({ ...h, furn: f }); houseWorld.setFurn(id, f); furnOpen = { ...fu, furn: f }; setFurnUi(furnOpen)
        } else if (cmd === 'wallChange') {
          const fu = furnOpen; if (!fu) return
          const id = houseId(fu.b), h = houseOf(id); if (!h) return
          const c = a as string | null; setHouse({ ...h, wall: c }); syncWalls(); houseWorld.setWall(id, c); rs.refreshInterior(); furnOpen = { ...fu, wall: c }; setFurnUi(furnOpen)
        } else if (cmd === 'styleChange') {
          const fu = furnOpen; if (!fu) return
          const id = houseId(fu.b), h = houseOf(id); if (!h) return
          const st = a as HouseStyle
          if (st === 'villa' && !villaAllowed(walletRef.current?.total ?? 0n, adminRef.current)) { say('Die Glas-Villa gibt es ab 1 Billion Koins.'); return }
          setHouse({ ...h, style: st }); houseWorld.setStyle(id, st); furnOpen = { ...fu, style: st }; setFurnUi(furnOpen)
          say(st === 'villa' ? 'Deine Glas-Villa mit Pool steht!' : st === 'landhaus' ? 'Dein Landhaus steht.' : 'Wieder ein Stadthaus.')
        } else if (cmd === 'furnDone') {
          const fu = furnOpen; if (fu) { const h = houseOf(houseId(fu.b)); if (h) { if (!hasBed(h.furn)) { const f2 = ensureBed(fu.b, h.furn); setHouse({ ...h, furn: f2 }); houseWorld.setFurn(houseId(fu.b), f2); saveHouse({ ...h, furn: f2 }) } else saveHouse(h) } }
          furnOpen = null; setFurnUi(null)
        } else if (cmd === 'take') leaveGarage(Number(a))
        else if (cmd === 'gfoot') leaveGarage(null)
        else if (cmd === 'mstart') startKMission(a as 'kill' | 'car')
        else if (cmd === 'mcancel') { endKMission(); say('Auftrag abgebrochen.') }
        else if (cmd === 'plane') { const t = a as { x: number; z: number }; startPlane(t.x, t.z) }
        else if (cmd === 'cam') {
          if (a === 'open') openCams()
          else if (a === 'close') { camS = null; setCamUi(null) }
          else if (camS) { const n = camS.list.length; camS = { ...camS, i: (camS.i + (a === 'next' ? 1 : n - 1)) % n }; setCamUi({ n, i: camS.i, who: camS.list[camS.i].find()?.name ?? 'niemand im Bild' }) }
        }
      }
      const bunkerAct = (kind: string) => {
        const f = foot as Walker | null
        if (!f || liftDir !== 0) return
        if (kind === 'keypad') {
          if (!isKsk()) { say('Zugang nur für die KSK.'); return }
          hatchWant = hatchWant > 0.5 ? 0 : 1; hatchOpenT = performance.now()
          say(hatchWant ? 'Die Bunker-Luke fährt auf …' : 'Die Bunker-Luke schließt sich.')
        } else if (kind === 'lift_down') {
          if (hatchP < 0.9) { say('Die Luke ist noch nicht offen.'); return }
          carryQuad = false; liftDir = 1; liftP = 0; foot = { ...f, x: BUNKER.ex, z: BUNKER.ez, vx: 0, vz: 0, lvl: 0 }
          say('Der Fahrstuhl fährt nach unten …')
        } else if (kind === 'lift_up') {
          carryQuad = true; liftDir = -1; liftP = 1; hatchWant = 1; hatchOpenT = performance.now(); foot = { ...f, x: BUNKER.ex, z: BUNKER.ez, vx: 0, vz: 0, lvl: -2, y: BUNKER.y }
          say('Der Fahrstuhl fährt nach oben …')
        } else if (kind === 'tune') setBunkerUi('tune')
        else if (kind === 'drone') setBunkerUi('drone')
        else if (kind === 'armory') { if (!isKsk()) { say('Waffen gibt es hier nur für die KSK.'); return } for (const k of ['rifle', 'sniper', 'rocket'] as const) borrowed.add(k); mag.stop(); pickWeapon('rifle'); sfx('reload'); say('Ausgerüstet: Sturmgewehr, Scharfschütze und Raketenwerfer – bis zu deinem nächsten Tod.') }
        else if (kind === 'rest') { foot = { ...f, hp: hpCfg.max }; myHp = hpCfg.max; say('Kurz ausgeruht – volle Leben.') }
        else if (kind === 'forge') say('Der Bauarm setzt hier die Iron-Man-Anzüge zusammen – alle 16 Sekunden ein neuer.')
        else if (kind === 'table') { if (!isKsk()) { say('Aufträge gibt es nur für die KSK.'); return } setBunkerUi('mission') }
        else if (kind === 'plane') { if (!isKsk()) { say('Das Flugzeug ist nur für die KSK.'); return } setBunkerUi('plane') }
      }
      /** Fahrstuhlfahrt: Figur bleibt in der Kabine, Kabine folgt liftY */
      const liftTick = (dt: number, nowT: number): boolean => {
        if (liftDir === 0 || !foot) return false
        liftP = Math.max(0, Math.min(1, liftP + (liftDir * dt * 1000) / LIFT_MS))
        if (liftDir > 0) hatchWant = liftP > 0.25 ? 0 : 1
        foot = { ...foot, x: BUNKER.ex, z: BUNKER.ez, y: liftY(liftP), vy: 0, vx: 0, vz: 0, sp: 0, lvl: 0 }
        if (liftDir > 0 && liftP >= 1) { foot = { ...foot, lvl: -2, y: BUNKER.y }; liftDir = 0; say('Willkommen im KSK-Bunker! Computer, Quad-Schmiede und Iron-Man-Werkstatt.') }
        else if (liftDir < 0 && liftP <= 0) {
          foot = { ...foot, lvl: 0, y: 0, z: BUNKER.ez - 4.2 }; liftDir = 0; hatchOpenT = nowT
          if (carryQuad && isKsk()) { spawnQuad(BUNKER.ex + 9, BUNKER.ez - 3, 0, 0); say('Du bist oben. Dein Quad steht neben der Luke bereit.') } else say('Du bist wieder oben.')
          carryQuad = false
        }
        return true
      }
      const bunkerFrame = (dt: number, nowT: number) => {
        if (!bunker) return
        bunkerT += dt
        const d = hatchWant - hatchP
        hatchP += Math.sign(d) * Math.min(Math.abs(d), (dt * 1000) / HATCH_MS)
        // Luke schließt sich von selbst, wenn niemand mehr in der Nähe ist
        if (hatchWant > 0.5 && liftDir === 0 && nowT - hatchOpenT > 25000 && !(foot && Math.hypot(foot.x - BUNKER.ex, foot.z - BUNKER.ez) < 12) && (foot?.lvl ?? 0) !== -2) hatchWant = 0
        const inHall = !!foot && (foot.lvl ?? 0) === -2
        const nearPit = hatchP > 0.02 && Math.hypot(car.x - BUNKER.ex, car.z - BUNKER.ez) < 80
        bunker.update({ hatch: hatchP, lift: liftP, moving: liftDir !== 0 || Math.abs(hatchWant - hatchP) > 0.01, showHall: inHall || liftDir !== 0 || nearPit, t: bunkerT, dt })
      }
      droneRef.current = () => ({ me: { x: car.x, z: car.z, h: car.h }, players: [...remotes.values()].filter((r) => !r.id.startsWith('pb-') && !r.id.startsWith('pk-') && !r.id.endsWith('w') && !r.rd && fresh(r) && r.id !== online?.userId).map((r) => ({ id: r.id, name: r.name || 'Spieler', x: r.x, z: r.z, kind: r.kind, wk: !!r.wk })) })
      if (online) {
        const loadRoles = () => void raceMyRoles().then((r) => {
          if (dead) return
          if (r.ksk !== kskGrantRef.current) { kskGrantRef.current = r.ksk; setKskOk(r.ksk); if (!r.ksk && !adminRef.current) kskOffRef.current(); else if (r.ksk) say('Du bist jetzt KSK! Knopf „KSK“, dann Quad rufen.') }
          if (!!r.nostar !== noStarRef.current) { noStarRef.current = !!r.nostar; if (r.nostar) { setStars(0); pbots.filter(() => hunted() && chase!.bandits.length === 1).forEach((b) => { scene.remove(b.mesh); if (b.wm) scene.remove(b.wm); pbots = pbots.filter((q) => q !== b) }) } say(r.nostar ? 'Für dich sind die Sterne aus: Die Polizei verfolgt dich nicht.' : 'Die Sterne sind für dich wieder an.') }
          if (r.iron !== ironGrantRef.current) { ironGrantRef.current = r.iron; setIronOk(r.iron); if (!r.iron && !adminRef.current) ironOffRef.current(); else if (r.iron) say('Du hast jetzt den Iron-Man-Anzug! (I)') }
        }).catch(() => undefined)
        loadRoles()
        const ivR = window.setInterval(loadRoles, 60000)
        cleanups.push(() => window.clearInterval(ivR))
      }
      if (online && isCity) void raceKskGet().then((j) => { if (!dead) applyLoadout(parseLoadout(j)) }).catch(() => undefined)
      let myQuad: Parked | null = null
      const spawnQuad = (x: number, z: number, h: number, y: number) => {
        if (myQuad && parked.includes(myQuad)) { scene.remove(myQuad.mesh); parked = parked.filter((q) => q !== myQuad) }
        const lo = loadoutRef.current
        myQuad = mkParked({ ...car, x, z, h, v: 0, y, vy: 0, fly: 0, lvl: 0, dmg: 0, hit: 0, steer: 0, slip: 0 }, 'quad', lo.color, statsFor('quad', 130), 130, undefined, false)
        setQuadWeapon(myQuad.mesh, lo.weapon)
      }
      quadCallRef.current = () => {
        if (!kskOn || !foot || !isCity || rescue || footKo > 0 || (foot.lvl ?? 0) !== 0) return
        spawnQuad(foot.x + Math.sin(foot.h) * 4, foot.z + Math.cos(foot.h) * 4, foot.h, foot.y)
        say('Dein Quad steht bereit. X = aufsteigen (nur KSK, höchstens 2 Personen).')
      }
      ironOffRef.current = () => { if (ironOn) toggleIron() }
      // ── Lumi: Ansagen, Helm-Anzeige und Sprachbefehle ──
      if (isCity) {
        let vorher: Lage = LAGE0, scanAb = -1e9, senkt = false, hoeheAlt = 0, steigt = 0; const vek = new THREE.Vector3()
        const boden = () => (foot ? Math.max(0, foot.y - groundAt(foot.x, foot.z, foot.y, 0)) : 0)
        const feinde = (): Array<{ x: number; y: number; z: number; art: HelmZiel['art']; name: string }> => [
          ...(hunted() ? patrols.filter((q) => q.sleep <= 0).map((q) => ({ x: q.car.x, y: (q.car.y ?? 0) + 1, z: q.car.z, art: 'polizei' as const, name: 'Streife' })) : []),
          ...pbots.flatMap((q) => [...(q.carGone ? [] : [{ x: q.car.x, y: (q.car.y ?? 0) + 1, z: q.car.z, art: 'polizei' as const, name: q.kind === 'heli' ? 'Heli' : q.kind === 'tank' ? 'Panzer' : 'Polizei' }]), ...(q.men ?? []).map((n) => ({ x: n.w.x, y: n.w.y + 1, z: n.w.z, art: 'polizei' as const, name: 'SWAT' }))]),
          ...airBots.filter((q) => q.dead <= 0).map((q) => ({ x: q.x, y: q.y, z: q.z, art: 'heli' as const, name: 'Jet' }))]
        const lageJetzt = (): Lage => { const p = foot ?? car, y = foot?.y ?? car.y ?? 0; return { sterne: stars, sucht: hunted() && wanted.searching, hp: foot ? foot.hp : 100, anzug: ironOn, bereit: ironOn && suitReady(footMesh), hoehe: boden(), rakete: rockets.some((r) => !r.mine && Math.hypot(r.x - p.x, r.y - y - 1, r.z - p.z) < 90 && (p.x - r.x) * r.dx + (y + 1 - r.y) * r.dy + (p.z - r.z) * r.dz > 0), ko: footKo > 0 || !!rescue, knast: !!jail } }
        const nah = (r: number) => { const p = foot ?? car; return feinde().filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < r).length }
        scanRef.current = () => { scanAb = performance.now(); sfx('pick'); const n = nah(500); lumi.frei('scan', n ? `Scan läuft. ${n} Verfolger im Umkreis.` : 'Scan läuft. Keine Verfolger im Umkreis.', 2) }
        helmRef.current = () => {
          if (!ironOn || !foot || !suitReady(footMesh) || footKo > 0 || rescue || replay) return null; const f = foot, jetzt = performance.now(), sc = (jetzt - scanAb) / 1000, weit = sc < 12 ? 500 : 110, ziele: HelmZiel[] = []
          const rein = (x: number, y: number, z: number, art: HelmZiel['art'], name: string, r: number) => { const d = Math.hypot(x - f.x, y - f.y, z - f.z); if (d > r || d < 2) return; vek.set(x, y, z).project(camera); if (vek.z > 1 || Math.abs(vek.x) > 0.98 || Math.abs(vek.y) > 0.98) return; ziele.push({ x: (vek.x + 1) / 2, y: (1 - vek.y) / 2, d, art, name }) }
          for (const q of feinde()) rein(q.x, q.y, q.z, q.art, q.name, weit); for (const r of remotes.values()) if (realPlayer(r) && !r.rd) rein(r.x, (r.yy ?? 0) + 1, r.z, 'person', r.name || 'Spieler', sc < 12 ? 900 : 260)
          const hh = boden(); steigt += ((hh - hoeheAlt) * 20 - steigt) * 0.2; hoeheAlt = hh
          return { h: -f.h, pitch: lookPitch, kmh: (hoverOn() ? Math.hypot(hover.vx, hover.vz) : f.sp) * 3.6, hoehe: hh, steigt, hp: f.hp, sterne: stars, sucht: hunted() && wanted.searching, ziele: ziele.sort((a, b) => a.d - b.d).slice(0, 14), scan: sc < 1.6 ? sc / 1.6 : -1, meldung: jetzt < footMsgT ? footMsg : '', zeit: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) }
        }
        const ansager = makeAnsager()
        const uhrL = window.setInterval(() => {
          if (dead || booting || document.hidden) return; const l = lageJetzt(); if (sfxOn()) lumi.sieh(vorher, l); vorher = l
          if (isCity && lumi.an && sfxOn() && !hunted() && !jail) { const p = foot ?? car, t = (p.y ?? 0) < 25 && (p.lvl ?? 0) === 0 ? ansager(p.x, p.z, performance.now() / 1000) : null; if (t && lumi.sag({ k: 'bahn', t, p: 1, pause: 3 })) say(t) }
          if (senkt) { if (!ironOn || !hoverOn() || boden() < 1) { senkt = false; heliDown.current = false } else heliDown.current = true }
        }, 250)
        const tuBefehl = (b: Befehl) => {
          const ok = (t: string) => lumi.frei(`b-${b}`, t, 2)
          if (b === 'stumm') { void funk.setMic(false); ok('Du bist stumm.') } else if (b === 'mikro') { if (funk.an) { void funk.setMic(true); ok('Dein Mikrofon ist an.') } else ok('Schalte zuerst oben rechts das Sprechen ein.') }
          else if (b === 'clip') { ok('Clip wird gespeichert.'); void clips.knipsen() } else if (b === 'clipsenden') { void clips.knipsen().then(() => (clips.offen?.blob ? clips.senden() : false)).then((g) => { if (g) { clips.zu(); ok('Clip ist im Stadt-Chat.') } else ok('Das hat nicht geklappt.') }) }
          else if (b === 'karte') { setBigMap((o) => !o); ok('Karte.') } else if (b === 'scan') { if (ironOn) scanRef.current(); else ok('Dafür brauchst du den Anzug.') } else if (b === 'status') ok(bericht(lageJetzt(), nah(150)))
          else if (b === 'anzug') { if (ironOn) ok('Du trägst ihn schon.'); else ironRef.current() } else if (b === 'anzugaus') { if (ironOn) ironRef.current() } else if (b === 'landen') { if (ironOn && hoverOn()) { senkt = true; ok('Ich bringe dich runter.') } else ok('Du bist schon am Boden.') }
          else if (b === 'ruhe') lumi.still(); else ok('Sag zum Beispiel: Lumi, Status. Lumi, scannen. Lumi, landen. Lumi, Clip senden. Oder: Lumi, stumm.')
        }
        lumi.onBefehl = (b) => { if (!dead) tuBefehl(b) }; lumi.onHinweis = (t) => say(t)
        cleanups.push(() => { window.clearInterval(uhrL); lumi.ende(); helmRef.current = () => null })
      }
      let tpIdx = 0
      ironTpRef.current = () => {
        if (!ironOn || !foot || !suitReady(footMesh)) return
        const list = [...remotes.values()].filter((r) => !r.rd && !r.id.startsWith('pb-') && !r.id.startsWith('pk-') && r.id !== online?.userId && fresh(r) && (r.lv ?? 0) === 0)
        if (!list.length) { say('Niemand sonst ist gerade in der Stadt.'); return }
        const r = list[tpIdx++ % list.length]
        const a = Math.random() * Math.PI * 2, ty = Math.max(r.yy ?? 0, roofH(r.x, r.z)) + 2
        foot = { ...foot, x: r.x + Math.sin(a) * 3, z: r.z + Math.cos(a) * 3, y: ty, vx: 0, vy: 0, vz: 0, lvl: 0 }
        say(`Teleport zu ${r.name}!`)
      }
      const takeGun = (k: 'rifle' | 'sniper') => { if (gunsFull(k)) { say(`Du trägst schon ${gunRoom(carryRef.current)} Waffen. Versteck erst eine unter deinem Bett.`); return } borrowed.add(k); pickWeapon(k) }
      const weapons = (): Weapon[] => ['fist', ...(haveBaton() ? ['baton' as const] : []), ...GUN_ORDER.filter(haveGun)]
      const weaponName = (w: Weapon) => (w === 'fist' ? 'Fäuste' : w === 'baton' ? 'Schlagstock' : GUNS[w].name)
      weaponInfoRef.current = () => {
        const g = gunNow(), am = { ammo: g ? mag.count(g) : -1, mag: g ? GUNS[g].mag : 0, load: !!g && mag.loading(g, performance.now()) !== null }
        if (ironOn || kskOn || holeOn || planeOn) return { list: [], cur: '', ...am }
        return { list: weapons().map((w) => ({ id: w, icon: w === 'fist' ? '👊' : w === 'baton' ? '🏏' : GUNS[w].icon, name: weaponName(w) })), cur: inHand(), ...am }
      }
      let wuiKey = ''
      /** Waffenleiste nachführen (nur bei Änderungen) */
      const weaponUi = () => { const on = isCity && !planeOn && !ironOn && !holeOn && !kskOn && (foot ? !drv : carGuns() && weapons().length > (haveBaton() ? 2 : 1)), w = on ? weaponInfoRef.current() : null, k = JSON.stringify(w); if (k !== wuiKey) { wuiKey = k; setWheelUi(w) } }
      function pickWeapon(id: string) {
        const w = id as Weapon; if (!weapons().includes(w)) return
        if (w !== inHand()) mag.stop()
        sel0 = w; zoomOn = false; setSniperUi(isSniper(w))
        if (footMesh) footMesh.userData.gr = -1
        say(w === 'fist' ? 'Fäuste: Q schlägt.' : w === 'baton' ? 'Schlagstock: Q schlägt, dreimal so viel Schaden.' : `${GUNS[w].name}: ${GUNS[w].plus}. F oder Klick schießt${isSniper(w) ? ', Z = Zielfernrohr, Mausrad oder zwei Finger zoomen' : ''}.`)
        weaponUi()
      }
      weaponPickRef.current = pickWeapon
      const gunCar = () => eff.kind === 'quad' || eff.kind === 'firetruck' || eff.kind === 'swat' || eff.kind === 'tank' || (eff.kind === 'heli' && eff.color !== '#f8fafc')
      /** Fahrzeugart, deren Geschütz ich gerade bediene */
      const gk = (): string => gunnerIn() ?? eff.kind
      const swatArmed = () => !foot && (ride ? !!gunnerIn() : gunCar() && !crew() && !nurSitz())
      /** Feuerwehrmann im Dienst zu Fuß: Q/Tippen spritzt mit dem Schlauch (statt zu schießen) */
      const hoseReady = () => !!foot && !rescue && footKo <= 0 && !alarm && dutyRef.current === 'f' && !gunNow() && !ironOn
      const pistolArmed = () => !!foot && !rescue && footKo <= 0 && (!!gunNow() || ironOn || holeOn || !!planeOn)
      const hitCount = new WeakMap<object, number>()
      /** Aus dem Auto schießen: Fahrer oder Mitfahrer lehnt sich aus dem Fenster (nicht in Fahrzeugen mit eigenem Geschütz) */
      const carGuns = () => rearGun || (isCity && !foot && wreck <= 0 && !rescue && !['quad', 'firetruck', 'swat', 'tank', 'heli', 'ski'].includes((ride ? remotes.get(ride)?.kind : eff.kind) ?? 'quad'))
      // ── SWAT-Mitfahrer: Hecktüren auf, hinknien, hinausschießen (G) ──
      const rearCrew = new RearCrew(THREE); cleanups.push(() => rearCrew.drop())
      const canRear = () => (ride ? remotes.get(ride)?.kind === 'swat' : nurSitz() && eff.kind === 'swat') && !rescue && !jail
      const rearOff = () => { if (!rearGun) return; rearGun = false; vOrbit = 0; vPitch = 0; sfx('open'); weaponUi() }
      const rearToggle = () => {
        if (rearGun) { rearOff(); say('Du setzt dich wieder auf die Bank.'); return }
        if (!canRear()) return
        if (rearIds().size >= 2) { say('An der Hecktür knien schon zwei.'); return }
        if (!gunNow()) { const w = weapons().find((q) => q !== 'fist' && q !== 'baton'); if (!w) { say('Du brauchst eine Schusswaffe. Die gibt es im Waffenladen.'); return } pickWeapon(w) }
        if (!gunNow()) return
        rearGun = true; vOrbit = 0; vPitch = 0; sfx('open'); weaponUi(); say('Hecktüren auf! Umschauen und schießen wie zu Fuß, R lädt nach, G setzt dich wieder hin.')
      }
      const tickRearGun = (dt: number) => {
        if (rearGun && (!canRear() || !gunNow())) rearOff(); if (rearGun) weaponUi()
        rearDoor = Math.max(0, Math.min(1, rearDoor + (rearGun || rearIds().size ? dt * 3 : -dt * 2.4)))
      }
      const driveArmed = () => carGuns() && !!gunNow()
      const lean = new LeanRig(THREE, () => { const m = rs.makeWalker(myRole === 'cop' ? '#1d4ed8' : myRole === 'bandit' ? '#111827' : (wcRef.current || eff.color), undefined, undefined, skinNow() || undefined, myRole === 'cop' ? 'polizei' : 'zivil'); addGear(THREE, m, myMask()); return dressMe(m) })
      const rideMesh = () => (ride ? remotes.get(ride)?.mesh ?? null : myMesh)
      // ── Panzer: Turm folgt der Kamera, die Granate fliegt dorthin, wohin das Rohr zeigt ──
      const tankOn = () => !foot && isCity && (ride ? gunnerIn() === 'tank' : eff.kind === 'tank' && wreck <= 0)
      /** Kamera zum Zielen: im Panzer und als Schütze im Hubschrauber */
      const heliGun = () => !foot && isCity && gunnerIn() === 'heli', swatOn = () => !foot && !ride && isCity && eff.kind === 'swat' && wreck <= 0 && !rescue, gunView = () => tankOn() || heliGun() || swatOn()
      let tur: Aim = { y: 0, p: 0 }, tapAim: { x: number; y: number; z: number; until: number } | null = null, tankWas = false, tankCd = 0, tankPend = 0, tankHold = 0, recoil = 0, tankCamH = 0, burst = 0
      const tzV = new THREE.Vector3(), tzD = new THREE.Vector3(), tzQ = new THREE.Quaternion()
      const rayPoint = (o: import('three').Vector3, d: import('three').Vector3) => { const t = Math.min(260, shotWallT(o.x + d.x * 12, o.y + d.y * 12, o.z + d.z * 12, o.x + d.x * 260, o.y + d.y * 260, o.z + d.z * 260) + 12); return { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t } }
      /** Worauf zeigt die Bildmitte? Fahrzeug oder Mensch in der Nähe des Blicks, sonst Hauswand oder Boden */
      let swatLock = false, swatDist = 60
      const swatLook = (o: import('three').Vector3, d: import('three').Vector3) => {
        const own = Math.hypot(o.x - car.x, o.z - car.z), end = rayPoint(o, d), max = Math.min(Math.hypot(end.x - o.x, end.y - o.y, end.z - o.z), shotWallT(o.x + d.x * own, o.y + d.y * own, o.z + d.z * own, end.x, end.y, end.z) + own), l: Array<{ x: number; y: number; z: number; r: number }> = []
        const add = (x: number, y: number, z: number, r: number) => { if (Math.abs(x - car.x) < 260 && Math.abs(z - car.z) < 260) l.push({ x, y, z, r }) }
        for (const pb of pbots) { if (!pb.carGone) add(pb.car.x, (pb.car.y ?? 0) + 1.1, pb.car.z, pb.kind === 'heli' ? 3 : 1.9); if (pb.w) add(pb.w.x, pb.w.y + 1.1, pb.w.z, 0.7); for (const m of pb.men ?? []) add(m.w.x, m.w.y + 1.1, m.w.z, 0.7) }
        for (const q of patrols) if (q.sleep <= 0) add(q.car.x, (q.car.y ?? 0) + 1, q.car.z, 1.9)
        for (const q of remotes.values()) if (fresh(q) && !q.rd && !q.hd) add(q.x, (q.yy ?? 0) + 1.1, q.z, q.wk ? 0.7 : 1.9)
        for (const q of convoyTargets()) add(q.x, q.y, q.z, q.r)
        const hit = pickTarget(o, d, l, own + 2, max + 3), p = hit ?? { x: o.x + d.x * max, y: o.y + d.y * max, z: o.z + d.z * max }; swatLock = !!hit; swatDist = Math.hypot(p.x - car.x, p.z - car.z); return p
      }
      const tankGun = () => {
        const now = performance.now(); if (now < tankCd) return
        // ohne gefangene Maus: dorthin zielen, wo man tippt; geschossen wird, sobald der Turm da ist
        if (!locked && lastPtr && now - lastPtr.t < 250) { const ray = aimRay(); if (ray) { tapAim = { ...rayPoint(ray.origin, ray.direction), until: now + 5000 }; tankPend = now + 3500; tankHold = now + 170; return } }
        tankShot()
      }
      const tankShot = () => {
        const rig = rigOf(rideMesh()), now = performance.now(); if (!rig || now < tankCd) return
        tankPend = 0; tankCd = now + 1700; recoil = 1; lastShot = now; aimT = now; camKick = 1.4
        rideMesh()!.updateMatrixWorld(true); rig.muzzle.getWorldPosition(tzV); rig.muzzle.getWorldQuaternion(tzQ); tzD.set(0, 0, 1).applyQuaternion(tzQ)
        launchRocket(tzV.x + tzD.x * 0.6, tzV.y + tzD.y * 0.6, tzV.z + tzD.z * 0.6, tzD.x, tzD.y, tzD.z, true, null, 130, 0); sfx('sniper'); sfx('rocket')
        for (let i = 0; i < 16; i++) { const v = 4 + Math.random() * 9, w = () => (Math.random() - 0.5) * 3; fx.emit(i < 7 ? 'fire' : 'smoke', tzV.x, tzV.y, tzV.z, tzD.x * v + w(), tzD.y * v + w() * 0.6, tzD.z * v + w(), 0.35 + Math.random() * 0.5) }
        for (let i = 0; i < 10; i++) { const a = i * 0.63; fx.emit('smoke', car.x + Math.cos(a) * 2.4, (car.y ?? 0) + 0.3, car.z + Math.sin(a) * 2.4, Math.cos(a) * 3, 0.4, Math.sin(a) * 3, 0.5) }
      }
      const tickTurret = (dt: number, now: number) => {
        const on = gunView(), el = gunEl.current, mate = crew(), ui = on && !mate; setTankUi((o) => (o === ui ? o : ui))
        if (!on) { if (tankWas) { tankWas = false; vOrbit = 0; vPitch = 0; tapAim = null; tankPend = 0 } return }
        if (!tankWas) { tankWas = true; tankCamH = camH; vOrbit = wrapA(car.h + (ride ? 0 : tur.y) - camH); vPitch = 0; if (ride) { const tw = remotes.get(ride)?.tw; tur = tw ? { y: tw[0], p: tw[1] } : { y: 0, p: 0 }; tankCd = 0; tankPend = 0; tapAim = null } else if (swatOn()) { tur = { y: 0, p: 0 }; vOrbit = 0; burst = 0; tapAim = null } }
        // Schütze im Hubschrauber: nur die Kanone unter der Nase schwenkt mit
        if (heliGun()) { camera.getWorldDirection(tzD); const c = rideMesh()?.userData.chin as import('three').Object3D | undefined; if (c) { c.rotation.order = 'YXZ'; c.rotation.y = wrapA(Math.atan2(tzD.x, tzD.z) - car.h); c.rotation.x = Math.max(-0.4, Math.min(1.1, -Math.asin(tzD.y))) } if (el) el.style.opacity = '0'; return }
        // SWAT-Wagen: das Geschütz dreht rundum mit dem Blick; Halten = Dauerfeuer, Tippen = kurzer Feuerstoß auf die Stelle
        if (swatOn()) {
          if (tapAim && now > tapAim.until) tapAim = null
          camera.getWorldDirection(tzD); const c = { x: car.x, y: carY(car), z: car.z, h: car.h }, want = gunAim(c, tapAim ?? swatLook(camera.position, tzD)); tur = stepAim(tur, want.y, want.p, dt, SWAT_GUN.rate, SWAT_GUN); recoil = Math.max(0, recoil - dt * 12); aimRig(myMesh)?.aim(tur.y, tur.p + pitchOf(car), recoil)
          if ((locked && fireHold) || shootKey.current || (now < burst && aimOff(tur, want) < 0.06)) fireGun('swat', true)
          if (el) { const o = gunPivot(c), d = gunDir(c.h, tur), g = Math.max(12, tapAim ? Math.hypot(tapAim.x - o.x, tapAim.z - o.z) : swatDist), v = tzV.set(o.x + d.x * g, o.y + d.y * g, o.z + d.z * g).project(camera), ok = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1; el.style.opacity = ok ? '1' : '0'; el.style.left = `${(v.x * 0.5 + 0.5) * 100}%`; el.style.top = `${(-v.y * 0.5 + 0.5) * 100}%`; el.style.borderColor = swatLock ? '#f87171' : '#4ade80' }
          return
        }
        // ich fahre, ein Mitspieler schießt: der Turm gehört ihm
        if (mate) { if (mate.tw) tur = stepAim(tur, mate.tw[0], mate.tw[1], dt, 2.4); recoil = Math.max(0, recoil - dt * 2.6); rigOf(myMesh)?.aim(tur.y, tur.p, recoil * recoil); tankPend = 0; tapAim = null; if (el) el.style.opacity = '0'; return }
        if (tapAim && now > tapAim.until) tapAim = null
        camera.getWorldDirection(tzD); const tgt = tapAim ?? rayPoint(camera.position, tzD), want = aimAt({ x: car.x, y: car.y ?? 0, z: car.z, h: car.h }, tgt)
        tur = stepAim(tur, want.y, want.p + pitchOf(car), dt); recoil = Math.max(0, recoil - dt * 2.6); rigOf(rideMesh())?.aim(tur.y, tur.p, recoil * recoil)
        if (tankPend && now > tankHold && (now > tankPend || (aimOff(tur, want) < 0.03 && Math.abs(tur.p - Math.max(-0.13, Math.min(0.34, want.p))) < 0.05))) tankShot()
        // Kreis: Auftreffpunkt des Rohrs auf dem Bildschirm
        const rig = rigOf(rideMesh()); if (!el || !rig) return
        rideMesh()!.updateMatrixWorld(true); rig.muzzle.getWorldPosition(tzV); rig.muzzle.getWorldQuaternion(tzQ); tzD.set(0, 0, 1).applyQuaternion(tzQ); const hp = rayPoint(tzV, tzD), v = tzV.set(hp.x, hp.y, hp.z).project(camera), ok = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1
        el.style.opacity = ok ? '1' : '0'; el.style.left = `${(v.x * 0.5 + 0.5) * 100}%`; el.style.top = `${(-v.y * 0.5 + 0.5) * 100}%`; el.style.borderColor = now < tankCd ? '#fb923c' : '#4ade80'
      }
      /** Blickrichtung der Kamera im Auto (Weltwinkel) */
      const viewYaw = () => { const d = camera.getWorldDirection(new THREE.Vector3()); return Math.atan2(d.x, d.z) }
      /** Schulter der Figur am Fenster (Welt) */
      const windowPos = (yaw: number) => { if (rearGun) { const sl = rearSlot() ? -REAR_POST.x : REAR_POST.x, z = REAR_POST.z - 0.55; return { x: car.x + Math.cos(car.h) * sl + Math.sin(car.h) * z, y: carY(car) + REAR_POST.floor + 1.05, z: car.z - Math.sin(car.h) * sl + Math.cos(car.h) * z } } const w = winOf(rideMesh(), myStats.wid), sd = leanSide(wrapA(yaw - car.h), lean.side), sx = sd * (w.x + 0.45); return { x: car.x + Math.cos(car.h) * sx + Math.sin(car.h) * w.z, y: carY(car) + w.y + 0.5, z: car.z - Math.sin(car.h) * sx + Math.cos(car.h) * w.z } }
      let dbWas = false
      const tickDriveBy = (dt: number, nowT: number) => {
        if (!foot) weaponUi()
        const can = driveArmed(), g = gunNow(), held = fireHold || shootKey.current
        if (can && held && g && (GUNS[g].auto || (shootKey.current && !dbWas))) fireGun('pistol')
        dbWas = shootKey.current
        tickRearGun(dt); rearCrew.begin()
        const out = !rearGun && can && !(bike && !ride) && (held || aimHold || nowT - aimT < 3200), free = nowT - aimT > 500 && midAim()
        lean.tick(can || lean.k > 0 ? rideMesh() : null, `${myMask()}|${skinNow().length}|${wcRef.current}|${packFit(fitRef.current)}|${myRole ?? ''}`, { on: out, yaw: wrapA((free ? viewYaw() : aimH) - car.h), pitch: free ? camera.getWorldDirection(new THREE.Vector3()).y : aimUp, load: g ? mag.loading(g, nowT) : null, now: nowT, dt })
        leanOut = out ? [Math.round(wrapA((free ? viewYaw() : aimH)) * 100) / 100, Math.round((free ? 0 : aimUp) * 100) / 100, myMask()] : rearGun ? [Math.round(viewYaw() * 100) / 100, Math.round(camera.getWorldDirection(new THREE.Vector3()).y * 100) / 100, myMask()] : null
        // Mitspieler, die sich gerade aus dem Fenster lehnen
        for (const q of remotes.values()) {
          if (!q.lw && !q.lean) continue
          const host = q.rd ? (q.rd === online?.userId ? myMesh : remotes.get(q.rd)?.mesh ?? null) : q.mesh ?? null
          // im SWAT-Wagen: kniet an der offenen Hecktür
          if (q.rd && host && isSwat(host)) {
            if (q.lean) { q.lean.drop(); q.lean = undefined } if (!q.lw || !fresh(q)) continue
            const mineCar = q.rd === (ride ?? online?.userId), ins = mineCar && cockOn && lastCamEff === 1, sp = cabSpec('swat'), hh = q.rd === online?.userId ? car.h : remotes.get(q.rd)?.h ?? q.h, before = [...remotes.values()].filter((o) => o.rd === q.rd && o.lw && fresh(o) && o.id < q.id).length + (rearGun && mineCar && (online?.userId ?? '') < q.id ? 1 : 0)
            try { rearCrew.put(q.id, host, ins ? { root: cock.root, side: sp.side, eye: sp.eye, fwd: sp.fwd } : null, Math.min(1, before), wrapA(q.lw[0] - hh), q.lw[1], `${q.lw[2]}|${q.wc ?? ''}|${skins.get(q.id)?.length ?? 0}`, () => { const m = rs.makeWalker(q.ro === 'c' ? '#1d4ed8' : q.ro === 'b' ? '#111827' : (q.wc || q.color), undefined, undefined, skins.get(q.id)); addGear(THREE, m, (q.lw ?? [0, 0, 0])[2]); return m }) } catch (e) { console.warn('Hecktür', e) }
            continue
          }
          q.lean ??= new LeanRig(THREE, () => { const m = rs.makeWalker(q.ro === 'c' ? '#1d4ed8' : q.ro === 'b' ? '#111827' : (q.wc || q.color), undefined, undefined, skins.get(q.id)); addGear(THREE, m, (q.lw ?? [0, 0, 0])[2]); return m })
          const on = !!q.lw && fresh(q) && !q.wk && !!host, hh = q.rd ? (q.rd === online?.userId ? car.h : remotes.get(q.rd)?.h ?? q.h) : q.h
          q.lean.tick(host, `${q.lw?.[2] ?? 0}|${skins.get(q.id)?.length ?? 0}`, { on, yaw: q.lw ? wrapA(q.lw[0] - hh) : 0, pitch: q.lw?.[1] ?? 0, load: null, now: nowT, dt })
          if (!q.lw && q.lean.k <= 0) { q.lean.drop(); q.lean = undefined }
        }
        rearCrew.end(dt)
      }
      let leanOut: [number, number, number] | null = null
      cleanups.push(() => lean.drop())
      let tankDrag: { id: number; x: number; y: number; t: number } | null = null
      const onPtrRot = (e: PointerEvent) => { if (!locked && gunView() && (e.buttons & 1 || e.pointerType === 'touch')) { const d = tankDrag, t = performance.now(); if (d && d.id === e.pointerId && t - d.t < 250) { vDrag((e.clientX - d.x) * 0.9, -(e.clientY - d.y) * 0.6); if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 2) { tapAim = null; tankPend = 0 } } tankDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, t }; return }; if (!locked && lastPtr && (e.buttons & 1 || e.pointerType === 'touch') && !foot && !ride && eff.kind === 'heli' && performance.now() - lastPtr.t < 120) car = { ...car, h: car.h - (e.clientX - lastPtr.x) * 0.006 } }
      /** Zu Fuß: rechte Bildschirmhälfte (Touch) bzw. rechte Maustaste zieht den Blick hoch/runter */
      /** Fahrzeuge, bei denen Halten schießt oder spritzt (Quad, Löschzug) oder lenkt (Hubschrauber) */
      const handGun = () => !foot && !ride && (swatArmed() || eff.kind === 'heli')
      const lookSide = (e: PointerEvent) => !!foot && !ride && (e.pointerType === 'touch' ? scoped() || e.clientX > window.innerWidth * (swipeRef.current ? 0.36 : 0.5) : (e.buttons & 2) !== 0)
      const onPtrLook = (e: PointerEvent) => {
        if (locked) return
        if (e.pointerType === 'touch' && ptrs.has(e.pointerId)) {
          const old = ptrs.get(e.pointerId)!
          if (ptrs.size >= 2) {
            const other = [...ptrs.entries()].find(([id]) => id !== e.pointerId)![1]
            const d0 = Math.hypot(old.x - other.x, old.y - other.y), d1 = Math.hypot(e.clientX - other.x, e.clientY - other.y)
            ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY })
            if (scoped()) { if (d0 > 8 && d1 > 8) scopeBy(d0 / d1); return }
            if (foot && !vehCam() && !ride && d0 > 8 && d1 > 8 && !egoNow()) { // zwei Finger: um die Figur herum schauen, ohne sie zu drehen, und zoomen
              footZoom = Math.max(0.45, Math.min(4, footZoom * (d0 / d1))); footOrbit = (footOrbit - (e.clientX - old.x) * 0.004) % (Math.PI * 2); lookRef.current((old.y - e.clientY) * 0.003); lookT = performance.now()
            }
            else if (vehCam() && d0 > 8 && d1 > 8) { vZoom = Math.max(0.35, Math.min(4, vZoom * (d0 / d1))); vDrag((e.clientX - old.x) / 2, (e.clientY - old.y) / 2) }
            return
          }
          ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY })
        }
        if (vehCam() && e.pointerType !== 'touch' && (e.buttons & 2) && lastPtr && performance.now() - lastPtr.t < 150) vDrag(e.clientX - lastPtr.x, e.clientY - lastPtr.y)
        // Im Fahrzeug (auch als Mitfahrer): ein Finger schaut sich um
        if (e.pointerType === 'touch' && ptrs.size < 2 && lastPtr && vehCam() && !gunView() && !handGun() && performance.now() - lastPtr.t < 200) { vDrag(e.clientX - lastPtr.x, (lastPtr.y - e.clientY) * 0.8); lookT = performance.now(); return }
        if (ptrs.size < 2 && lastPtr && lookSide(e) && performance.now() - lastPtr.t < 150) {
          const slow = scoped() ? scopeF / 60 : 1; lookRef.current((lastPtr.y - e.clientY) * 0.005 * slow); lookT = performance.now()
          // Im Ego-Blick dreht seitliches Ziehen nicht; sonst kreist die Kamera um die Figur
          const dx = e.clientX - lastPtr.x, f = foot as Walker | null
          // Einstellung „Rechts wischen dreht die Figur“: Figur und Blick drehen gemeinsam, der Joystick läuft dann auch seitwärts
          if ((swipeRef.current || egoNow()) && e.pointerType === 'touch' && f && !planeOn && !(meer?.lenkt() && meer.modus() !== 'geschuetz') && !drv && !mount && !seat && !gond && !jack && !board && footKo <= 0 && !rescue && !table) { foot = { ...f, h: wrapA(f.h - dx * 0.0062 * slow) }; footOrbit *= 0.8; if (Math.abs(footOrbit) < 0.02) footOrbit = 0 }
          else if (!egoNow()) footOrbit = (footOrbit - dx * 0.006) % (Math.PI * 2)
          else if (jetOn()) footOrbit = Math.max(-2.6, Math.min(2.6, footOrbit - dx * 0.005))
        }
      }
      let bauRad = 0
      const onWheelZoom = (e: WheelEvent) => { if (bauK.an) { e.preventDefault(); const t = performance.now(); if (Math.abs(e.deltaY) > 3 && t - bauRad > 160) { bauRad = t; bauK.form(((bauK.stand().form + (e.deltaY > 0 ? 1 : 3)) % 4) as BauTeil) } } else if (scoped()) { scopeBy(Math.exp(Math.max(-120, Math.min(120, e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY)) * 0.0022)); e.preventDefault() } else if (vehCam() && foot) { vZoom = Math.max(0.35, Math.min(4, vZoom * Math.exp(e.deltaY * 0.001))); e.preventDefault() } else if (foot && !ride && !egoNow()) { footZoom = Math.max(0.45, Math.min(4, footZoom * Math.exp(e.deltaY * 0.001))); e.preventDefault() } else if (vehCam()) { vZoom = Math.max(0.35, Math.min(4, vZoom * Math.exp(e.deltaY * 0.001))); e.preventDefault() } }
      const onPtrTrack = (e: PointerEvent) => { if (e.pointerType === 'touch') ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }) }
      const onPtrUntrack = (e: PointerEvent) => { ptrs.delete(e.pointerId); if (ptrs.size && e.pointerType === 'touch') lastPtr = null }
      let tapStart: { x: number; y: number; t: number } | null = null
      const onPtrMove = (e: PointerEvent) => { if (locked) return; lastPtr = { x: e.clientX, y: e.clientY, t: performance.now() } }
      const shootNow = () => { if (foot && (silv?.belegt() || silv?.haendeVoll())) return; if (bauK.an) { bauK.halten(true); bauK.halten(false); return } if (meer?.lenkt()) { punchReq.current = true; return } if (swatArmed()) fireGun('swat'); else if (driveArmed()) fireGun('pistol'); else if (pistolArmed() || hoseReady()) fireGun('pistol'); else if (foot && !drv && !seat && footKo <= 0 && !rescue) punchReq.current = true }
      const onPtrDown = (e: PointerEvent) => { if (locked) return; touchMode = e.pointerType === 'touch'; if (e.pointerType === 'mouse' && e.button === 0 && grabMouse()) return; onPtrTrack(e); onPtrMove(e); if (ptrs.size >= 2) { fireHold = false; tapStart = null; return } if (e.pointerType === 'touch' && (lookSide(e) || (vehCam() && !gunView() && !handGun()))) { tapStart = { x: e.clientX, y: e.clientY, t: performance.now() }; return } fireHold = true; shootNow() }
      let lockBad = false
      const canGrab = () => isCity && !lockBad && !rescue && footKo <= 0 && !drown && !holeOn && !camS && !activeCrane() && !activeForklift() && typeof renderer.domElement.requestPointerLock === 'function'
      /** Klick ins Bild fängt die Maus; klappt das nicht (alter Browser), bleibt die bisherige Steuerung */
      const grabMouse = (): boolean => {
        if (!canGrab()) return false
        try { const p = renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.((err: unknown) => { if ((err as { name?: string })?.name === 'NotSupportedError') lockBad = true }) } catch { lockBad = true; return false }
        return true
      }
      const onLock = () => { locked = document.pointerLockElement === renderer.domElement; setMouseLock(locked); if (locked) setMouseSeen(true); fireHold = false; aimHold = false; if (locked) { footOrbit = 0; vOrbit = 0; vPitch = 0 } }
      const onLockFail = () => { if (!document.pointerLockElement) setMouseLock(false) }
      const onMouseLook = (e: { movementX: number; movementY: number }, fern = false) => {
        if (!locked && !fern) return
        // Manche Browser melden bei gefangener Maus einzelne Riesen-Sprünge: verwerfen
        if (Math.abs(e.movementX) > 500 || Math.abs(e.movementY) > 500) return
        const k = mouseSpeedRef.current * (zoomOn ? scopeF / 53 : aimHold ? 0.6 : 1), dx = Math.max(-160, Math.min(160, e.movementX)) * k, dy = Math.max(-160, Math.min(160, e.movementY)) * k
        lookT = performance.now()
        if (silv?.zuendet() && foot) { silv.schieb(e.movementX, e.movementY); return }
        const f = foot as Walker | null
        if (f && !ride && rkSeat < 0 && !planeOn && !drv && mount?.kind !== 'tractor' && !(meer?.lenkt() && meer.modus() !== 'geschuetz')) {
          if (rescue || footKo > 0 || (seat && !gond)) footOrbit = (footOrbit - dx * 0.0026) % (Math.PI * 2); else if (!jack) { foot = { ...f, h: f.h - dx * 0.0026 }; footOrbit = 0 }
          lookRef.current(-dy * 0.0023)
        } else if (f && rkSeat < 0) { footOrbit = Math.max(-2.6, Math.min(2.6, footOrbit - dx * 0.0026)); lookRef.current(-dy * 0.0023) }
        else vDrag(dx * 0.45, -dy * 0.45)
      }
      const onMouseBtn = (e: { type: string; button: number }, fern = false) => {
        if (!locked && !fern) return
        const on = e.type === 'mousedown'
        if (bauK.an) { if (e.button === 0) bauK.halten(on); else if (e.button === 2 && on) bauK.form(); fireHold = aimHold = false; return }
        if (e.button === 0) { fireHold = on; if (on) shootNow() }
        else if (e.button === 2) { if (isSniper(gunNow()) && foot) zoomAn(on); aimHold = on }
      }
      const hoerBlick = (e: MouseEvent) => onMouseLook(e), hoerKnopf = (e: MouseEvent) => onMouseBtn(e)
      gezeigt.ziel = { blick: (dx, dy) => onMouseLook({ movementX: dx, movementY: dy }, true), knopf: (b, an) => onMouseBtn({ type: an ? 'mousedown' : 'mouseup', button: b }, true) }
      /** Im Fahrzeug schwenkt die Kamera nach kurzer Zeit von selbst wieder nach vorn */
      const tickLook = (dt: number) => {
        if (!locked && (!touchMode || ptrs.size > 0) && !(egoOn && planeOn && !touchMode)) return
        // zu Fuß per Finger: Sobald man losläuft, schwenkt die Kamera wieder hinter die Figur
        if (!locked && foot && swipeRef.current && !zoomOn && footOrbit !== 0 && foot.sp > 1 && performance.now() - lookT > 600) { footOrbit *= Math.exp(-dt * 3.5); if (Math.abs(footOrbit) < 0.01) footOrbit = 0 }
        const k = Math.exp(-dt * 2.6), idle = performance.now() - lookT > 1300
        if (!foot && eff.kind !== 'tank' && idle && Math.abs(car.v) > 4 && !aimHold && !fireHold && performance.now() - aimT > 3500) { vOrbit *= k; vPitch *= k; if (Math.abs(vOrbit) < 0.004) vOrbit = 0; if (Math.abs(vPitch) < 0.004) vPitch = 0 }
        else if (foot && idle && (planeOn || drv || mount?.kind === 'tractor' || (meer?.lenkt() && meer.modus() !== 'geschuetz'))) { footOrbit *= k; lookPitch *= k }
      }
      document.addEventListener('pointerlockchange', onLock); document.addEventListener('pointerlockerror', onLockFail); document.addEventListener('mousemove', hoerBlick); document.addEventListener('mousedown', hoerKnopf); document.addEventListener('mouseup', hoerKnopf)
      cleanups.push(() => { document.removeEventListener('pointerlockchange', onLock); document.removeEventListener('pointerlockerror', onLockFail); document.removeEventListener('mousemove', hoerBlick); document.removeEventListener('mousedown', hoerKnopf); document.removeEventListener('mouseup', hoerKnopf); if (document.pointerLockElement === renderer.domElement) document.exitPointerLock() })
      const onPtrTapUp = (e: PointerEvent) => { const t0 = tapStart; tapStart = null; if (t0 && Math.hypot(e.clientX - t0.x, e.clientY - t0.y) < 12 && performance.now() - t0.t < 400) { tapAt = performance.now(); lastPtr = { x: e.clientX, y: e.clientY, t: tapAt }; shootNow() } }
      const onCtx = (e: Event) => { if (!ride) e.preventDefault() }
      renderer.domElement.addEventListener('pointermove', onPtrLook); renderer.domElement.addEventListener('contextmenu', onCtx); window.addEventListener('pointerup', onPtrTapUp)
      renderer.domElement.addEventListener('wheel', onWheelZoom, { passive: false }); window.addEventListener('pointerup', onPtrUntrack); window.addEventListener('pointercancel', onPtrUntrack)
      cleanups.push(() => { renderer.domElement.removeEventListener('wheel', onWheelZoom); window.removeEventListener('pointerup', onPtrUntrack); window.removeEventListener('pointercancel', onPtrUntrack) })
      cleanups.push(() => { renderer.domElement.removeEventListener('pointermove', onPtrLook); renderer.domElement.removeEventListener('contextmenu', onCtx); window.removeEventListener('pointerup', onPtrTapUp) })
      renderer.domElement.addEventListener('pointermove', onPtrRot); renderer.domElement.addEventListener('pointermove', onPtrMove); renderer.domElement.addEventListener('pointerdown', onPtrDown)
      const onPtrUp = () => { fireHold = false }
      window.addEventListener('pointerup', onPtrUp); window.addEventListener('pointercancel', onPtrUp)
      cleanups.push(() => { window.removeEventListener('pointerup', onPtrUp); window.removeEventListener('pointercancel', onPtrUp) })
      cleanups.push(() => { renderer.domElement.removeEventListener('pointermove', onPtrRot); renderer.domElement.removeEventListener('pointermove', onPtrMove); renderer.domElement.removeEventListener('pointerdown', onPtrDown) })
      /** SWAT-Geschütz (jeder im SWAT-Wagen, 400 m, auch nach oben/unten) und Pistole zu Fuß (150 m). Zielt dorthin, wo man auf den Bildschirm tippt – inkl. Höhe. */
      const fireGun = (gun: 'swat' | 'pistol', straight = false, auto = false) => {
        if (scoped()) auto = straight = false // im Zielfernrohr zielt niemand für einen: es zählt nur das Fadenkreuz
        if (jail || jack || board || rear || crawl || meer?.lenkt()) return
        if (gun === 'swat' && crew()) { if (nowMs() - bunkerNoFire > 3000) { bunkerNoFire = nowMs(); say('Dein Schütze schießt – du fährst.') } return }
        const K = gk(), drives = !foot && !ride
        { const pp = foot ?? car; if (pp && inSchoolArea(pp.x, pp.z, 6)) { if (!auto && nowMs() - bunkerNoFire > 3000) { bunkerNoFire = nowMs(); say('In der Schule wird nicht geschossen.') } return } }
        const rng = !!foot && gun === 'pistol' && (foot.lvl ?? 0) === -2 && atRange(foot.x, foot.z) && gunNow() !== 'rocket'
        if (ironOn && foot?.lvl === -4 && gun === 'pistol') { if (suitReady(footMesh)) fireIronRocket(auto); return }
        if (inBunkerNow() && !rng && !(foot && inKeller(foot.x, foot.y))) { if (!auto && nowMs() - bunkerNoFire > 3000) { bunkerNoFire = nowMs(); say('Im Bunker wird nur am Schießstand geschossen.') } return }
        if (K === 'quad' && drives && loadoutRef.current.weapon === 'rocket') return // Raketen feuert tickQuad
        if (gun === 'swat' && eff.kind === 'firetruck' && drives) { sprayTruck(); return }
        if (gun === 'pistol' && hoseReady()) { sprayHose(); return }
        if (gun === 'swat' ? !swatArmed() : !pistolArmed() && !driveArmed()) return
        if (gun === 'swat' && swatOn() && !straight) {
          // ohne gefangene Maus: dorthin drehen, wo man tippt, dann ein Feuerstoß
          const now = performance.now(); if (!locked && lastPtr && now - lastPtr.t < 250) { const ray = aimRay(); if (ray) { tapAim = { ...swatLook(ray.origin, ray.direction), until: now + 1500 }; burst = now + 1100; return } }
        }
        if (gun === 'swat' && tankOn()) { if (straight) tankShot(); else tankGun(); return }
        if (gun === 'pistol' && holeOn) { fireHole(auto); return }
        if (gun === 'pistol' && planeOn) { fireIronRocket(auto); return }
        if (gun === 'pistol' && ironOn) { if (suitReady(footMesh)) fireIronRocket(auto); return }
        const nowT = performance.now()
        const G = GUNS[gunNow() ?? 'pistol'], onFoot = gun === 'pistol'
        if (nowT - lastShot < (onFoot ? G.cd : K === 'heli' ? 170 : K === 'tank' ? 800 : K === 'quad' ? (loadoutRef.current.items.includes('rate') ? 46 : 70) : SWAT_GUN.cd)) return
        if (onFoot) { const was = mag.count(G.kind), busy = mag.loading(G.kind, nowT) !== null; if (!mag.take(G.kind, nowT)) { if (!busy && was <= 0) sfx('empty'); return } weaponUi() }
        lastShot = nowT
        // im Auto: aus dem Fenster heraus, Richtung = Blick der Kamera
        const vy = foot ? 0 : viewYaw(), wp = onFoot && !foot ? windowPos(aimRay() ? Math.atan2(aimRay()!.direction.x, aimRay()!.direction.z) : vy) : null
        const sg = gun === 'swat' && K === 'swat' ? gunPivot({ x: car.x, y: carY(car), z: car.z, h: car.h }) : null
        const ox = sg ? sg.x : gun === 'swat' ? car.x : wp?.x ?? foot!.x, oz = sg ? sg.z : gun === 'swat' ? car.z : wp?.z ?? foot!.z, hd = gun === 'swat' ? car.h : foot ? foot.h : vy
        const big = gun === 'swat' && K !== 'swat'
        const oy = sg ? sg.y : gun === 'swat' ? (car.y ?? 0) + (K === 'heli' ? 1.2 : K === 'tank' ? 2.6 : K === 'quad' ? 1.9 : 2.1) : wp?.y ?? foot!.y + 1.42
        const RANGE = onFoot ? G.range : K === 'heli' ? 260 : K === 'tank' ? 320 : K === 'quad' ? 180 : 400, MUZ = gun === 'pistol' ? 0.9 : K === 'tank' ? 5 : K === 'heli' ? 4.5 : K === 'quad' ? 1.6 : SWAT_GUN.muzzle
        const RANGE_M = Math.max(60, RANGE)
        type Tg = { x: number; y: number; z: number; r: number; apply: () => void }
        const tgs: Tg[] = []
        const dmgCar = (b: { car: Car; kind: string }, k: number) => { b.car = { ...b.car, dmg: Math.min(DMG_MAX, b.car.dmg + k * shotTough(b.kind)) } }
        /** Kraft der gerade fliegenden Kugel (nach Entfernung), erledigte Ziele dieses Schusses, Treffer auf Mitspieler (gesammelt gesendet) */
        let mul = 1; const downed = new Set<object>(), out = new Map<string, { d: number; k: string }>()
        const hits = (o: object, need0: number, kill: () => void) => { if (downed.has(o)) return; if (gun === 'swat') { downed.add(o); kill(); return } const n = (hitCount.get(o) ?? 0) + G.man * mul; hitCount.set(o, n); if (n >= need0 * 4 - 0.01) { downed.add(o); kill() } }
        for (const b of botList) tgs.push({ x: b.car.x, y: (b.car.y ?? 0) + 1, z: b.car.z, r: 2.4, apply: () => dmgCar(b, gun === 'swat' ? (big ? 24 : SWAT_GUN.car) : G.car * mul) })
        for (const pt of patrols) if (pt.sleep <= 0) tgs.push({ x: pt.car.x, y: (pt.car.y ?? 0) + 1, z: pt.car.z, r: 2.6, apply: () => shotPatrol(pt, (gun === 'swat' ? (big ? 24 : SWAT_GUN.car) : G.car * mul) * shotTough('streife')) })
        for (const pb of pbots) {
          if (!pb.carGone && pb.kind === 'tank') tgs.push({ x: pb.car.x, y: (pb.car.y ?? 0) + 1.4, z: pb.car.z, r: 3, apply: () => { fx.emit('smoke', pb.car.x, (pb.car.y ?? 0) + 2.4, pb.car.z, 0, 1, 0, 0.3) } })
          else if (!pb.carGone && pb.kind === 'heli') tgs.push({ x: pb.car.x, y: (pb.car.y ?? 0) + 1.2, z: pb.car.z, r: 3.2, apply: () => {
            const n = (hitCount.get(pb) ?? 0) + (gun === 'swat' ? (K === 'quad' ? 3 : K === 'swat' ? SWAT_GUN.heli : 14) : G.heli * mul)
            hitCount.set(pb, n)
            if (n >= 140) wreckBot(pb); else fx.emit('smoke', pb.car.x, (pb.car.y ?? 0) + 1.5, pb.car.z, 0, 2, 0, 0.8)
          } })
          else if (!pb.carGone) tgs.push({ x: pb.car.x, y: (pb.car.y ?? 0) + 1, z: pb.car.z, r: 2.6, apply: () => { const k = gun === 'swat' ? (big ? 24 : SWAT_GUN.car) : G.car * mul; dmgCar(pb, k); const n = (pbShot.get(pb) ?? 0) + k * shotTough(pb.kind); pbShot.set(pb, n); if (n >= DMG_MAX) blowPbot(pb, true) } })
          if (pb.w) tgs.push({ x: pb.w.x, y: pb.w.y + 0.9, z: pb.w.z, r: 0.9, apply: () => hits(pb, 3, () => killCop(pb)) })
          for (const mn of pb.men ?? []) tgs.push({ x: mn.w.x, y: mn.w.y + 0.9, z: mn.w.z, r: 0.9, apply: () => hits(mn, 3, () => { killMan(pb, mn); addStar(1) }) })
        }
        for (const r of remotes.values()) {
          if (r.rd || nowT - r.seen > 2500 || r.id === online?.userId || r.id === ride) continue
          if (r.id.startsWith('pb-')) { tgs.push({ x: r.x, y: (r.yy ?? 0) + (r.wk ? 0.9 : 1), z: r.z, r: r.wk ? 0.9 : 2.6, apply: () => { copFar(r.id, 'hit', (gun === 'swat' ? (big ? 24 : SWAT_GUN.car) : r.wk ? G.pf : G.car) * mul); if (!noStar() && Math.random() < 0.25) addStar(1) } }); continue }
          const dm = gun === 'swat' && K === 'quad' ? (r.wk ? 5 : 4) : gun === 'swat' ? (big ? (r.wk ? 28 : 22) : r.wk ? SWAT_GUN.foot : SWAT_GUN.car) : (r.wk ? G.pf : G.pc)
          tgs.push({ x: r.x, y: (r.yy ?? 0) + (r.wk ? 0.9 : 1), z: r.z, r: r.wk ? 0.9 : 2.4, apply: () => { const o = out.get(r.id) ?? { d: 0, k: r.wk ? 'f' : 'c' }; o.d += dm * mul; out.set(r.id, o) } })
        }
        // Autos im Verkehr: beschossene Fahrer geben Gas, nach vielen Treffern explodiert der Wagen
        for (const n of npcs) if (!n.stop) tgs.push({ x: n.car.x, y: 1, z: n.car.z, r: 2.2, apply: () => {
          const k = (hitCount.get(n) ?? 0) + (gun === 'swat' ? (big ? 3 : 1) : (G.car * mul) / 5); hitCount.set(n, k); n.vmax = Math.min(24, n.vmax + 3)
          if (k >= 8) blowNpc(n); else fx.emit('smoke', n.car.x, 1.2, n.car.z, 0, 2, 0, 0.6)
        } })
        // Autos ohne Fahrer: nach mehreren Treffern explodieren sie (Panzer/Heli-Geschütz schneller)
        for (const pk of parked) {
          if (isArmored(pk.kind)) continue
          tgs.push({ x: pk.car.x, y: (pk.car.y ?? 0) + 1, z: pk.car.z, r: 2.4, apply: () => {
            const n = (hitCount.get(pk) ?? 0) + (gun === 'swat' ? (big ? 3 : 1) : (G.car * mul) / 5)
            hitCount.set(pk, n)
            if (n >= 7) blowParked(pk); else fx.emit('smoke', pk.car.x, (pk.car.y ?? 0) + 1.2, pk.car.z, 0, 2, 0, 0.8)
          } })
        }
        if (cs && casP && guards && foot) { const c = csPos(foot); for (const q of guards.targets(cs, c.u, c.v)) tgs.push({ x: q.x, y: 1.25, z: q.z, r: 0.8, apply: () => { if (guards.hit(q.i, gun === 'swat' ? 12 : G.man * mul)) csDown(q.i) } }); if (zoneOf(c.u, c.v) !== '' && Math.abs(c.v) < 60) guards.alert(c.u, c.v) }
        for (const q of [...(gangS?.ziele() ?? []), ...(burg?.ziele() ?? [])]) tgs.push({ x: q.x, y: q.y, z: q.z, r: q.r, apply: () => q.hit(gun === 'swat' ? 30 : G.pf * 1.7 * mul) })
        for (const q of museum?.ziele() ?? []) tgs.push({ x: q.x, y: q.y, z: q.z, r: q.r, apply: () => q.hit(gun === 'swat' ? 12 : G.man * mul) })
        for (const q of zugZiele()) tgs.push({ x: q.x, y: q.y, z: q.z, r: q.r, apply: () => zugTreffer(q.id, q.k, gun === 'swat' ? (big ? 45 : 14) : G.car * 1.4 * mul) })
        for (const q of convoyTargets()) tgs.push({ x: q.x, y: q.y, z: q.z, r: q.r, apply: () => q.hit(gun === 'swat' ? (K === 'heli' ? 7 : K === 'quad' ? 3 : SWAT_GUN.car) : q.r < 1 ? G.man * mul : G.car * mul) })
        for (const ib of ironBots) if (ib.dead <= 0) tgs.push({ x: ib.x, y: ib.y + 1, z: ib.z, r: 1.3, apply: () => {
          ib.hits += gun === 'swat' ? (K === 'quad' ? 2 : K === 'swat' ? 1.5 : 4) : (G.heli * mul) / 4
          if (ib.hits >= 24) killIronBot(ib); else fx.emit('smoke', ib.x, ib.y + 1, ib.z, 0, 1, 0, 0.4)
        } })
        for (const ab of airBots) if (ab.dead <= 0) tgs.push({ x: ab.x, y: ab.y, z: ab.z, r: Math.max(2, AIR_SPEC[ab.kind].len / 3.5), apply: () => hitAir(ab, gun === 'swat' ? (K === 'quad' ? 2 : K === 'swat' ? 1.5 : 4) : (G.heli * mul) / 4) })
        for (const q of soldiers) if (q.dead <= 0) tgs.push({ x: q.w.x, y: q.w.y + 0.9, z: q.w.z, r: 0.9, apply: () => hits(q, 3, () => killSoldier(q)) })
        for (const kb of kskBots) if (kb.dead <= 0) tgs.push({ x: kb.w.x, y: kb.w.y + 0.9, z: kb.w.z, r: 0.9, apply: () => hits(kb, 7, () => killKskBot(kb)) })
        for (const e of aliens) if (e.dead <= 0) tgs.push({ x: e.a.x, y: e.a.y + 0.95, z: e.a.z, r: 0.95, apply: () => { const l = Math.hypot(e.a.x - ox, e.a.z - oz) || 1; hurtAlien(e, gun === 'swat' ? 20 : G.alien * mul, (e.a.x - ox) / l, (e.a.z - oz) / l) } })
        for (const q of [...(meer?.ziele() ?? []), ...(wjagd?.ziele() ?? []), ...(villa?.ziele() ?? []), ...(kern?.ziele() ?? [])]) tgs.push({ x: q.x, y: q.y, z: q.z, r: q.r, apply: q.hit })
        for (const q of sonder?.ziele() ?? []) tgs.push({ x: q.x, y: q.y, z: q.z, r: q.r, apply: () => { if (!downed.has(q)) { downed.add(q); q.hit() } } })
        for (const pd of peds) if (pd.st !== 'dead') tgs.push({ x: pd.w.x, y: pd.w.y + 0.9, z: pd.w.z, r: 0.9, apply: () => hits(pd, 2, () => killPed(pd)) })
        if (rng) { tgs.length = 0; TARGETS.targets.forEach(([x, z], i) => { if (bunker?.range.up(i)) tgs.push({ x, y: BUNKER.y + 1.2, z, r: 0.55, apply: () => { if (!bunker?.range.up(i)) return; bunker.range.hit(i); sfx('pick'); rangeN = nowT - rangeT < 12000 ? rangeN + 1 : 1; rangeT = nowT; say(`Treffer! ${rangeN} in Folge.`) } }) }) }
        let dx = Math.sin(hd), dy = 0, dz = Math.cos(hd), eye: { x: number; y: number; z: number } | null = null
        if (auto) {
          // Q: nächste Person vor mir (±55°), sonst nächstes Ziel; unmittelbar auf sie zielen
          let pk: Tg | null = null, pd = 1e9
          for (const pass of [0, 1]) {
            for (const t of tgs) {
              if (pass === 0 && t.r >= 1) continue
              const vx = t.x - ox, vz = t.z - oz, dd = Math.hypot(vx, vz)
              if (dd < 1.5 || dd > RANGE) continue
              let da = Math.atan2(vx, vz) - hd; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2
              if (Math.abs(da) > (quadAuto ? 9 : 0.95) || shotBlocked(ox, oy, oz, t.x, t.y, t.z)) continue
              if (dd < pd) { pd = dd; pk = t }
            }
            if (pk) break
          }
          if (quadAuto && !pk) return
          // steht direkt vor mir ein gebautes Teil, geht der Schuss dorthin und nicht auf ein fernes Ziel daneben
          if (pk && onFoot && foot && pd > 6) { const bq = bkStrahl(ox, oy, oz, ox + dx * 14, oy, oz + dz * 14); if (bq && bq.t * 14 < pd) pk = null }
          if (pk) { const l = Math.hypot(pk.x - ox, pk.y - oy, pk.z - oz) || 1; dx = (pk.x - ox) / l; dy = (pk.y - oy) / l; dz = (pk.z - oz) / l }
        }
        /** Laufen, Rennen und Springen verwackeln die Waffe (0 = ruhig, 1 = im Sprung) */
        const wob = onFoot && foot ? shake(foot) : 0
        if (sg) { const d = gunDir(car.h, tur), u = (Math.random() - 0.5) * 0.012, v = (Math.random() - 0.5) * 0.012; dx = d.x + d.z * u; dy = d.y + v; dz = d.z - d.x * u; recoil = 1 }
        const ray = straight || auto || quadAimPt || sg ? null : aimRay()
        if (ray) {
          const ro = ray.origin, rd = ray.direction, sc = onFoot && scoped()
          let pick: Tg | null = null, pa = 1e9
          for (const t of tgs) {
            const vx = t.x - ro.x, vy = t.y + (isCity ? cityLift(t.x, t.z, t.y) : 0) - ro.y, vz = t.z - ro.z, al = vx * rd.x + vy * rd.y + vz * rd.z
            if (al < 1 || al >= pa) continue
            const px = vx - rd.x * al, py = vy - rd.y * al, pz = vz - rd.z * al
            if (!sc && Math.hypot(px, py, pz) < t.r * (1.6 - wob) + al * (auto ? 0.12 : 0.025 * (1 - wob)) && !shotBlocked(ox, oy, oz, t.x, t.y, t.z)) { pick = t; pa = al }
          }
          let tx: number, ty: number, tz: number
          if (pick) { tx = pick.x; ty = pick.y; tz = pick.z }
          else if (midAim() || (onFoot && G.kind === 'rocket') || hillHeight(ox, oz) > 0.5) {
            // dorthin zielen, wo der Blick auf Haus, Hang oder Boden trifft (am Berg liegt der Boden nicht auf Fußhöhe)
            const li = isCity ? cityLift(ox, oz, oy) : 0, own = Math.hypot(ro.x - ox, ro.y - li - oy, ro.z - oz) + 0.3, x0 = ro.x + rd.x * own, y0 = ro.y - li + rd.y * own, z0 = ro.z + rd.z * own, t = Math.min(RANGE_M, shotWallT(x0, y0, z0, x0 + rd.x * RANGE_M, y0 + rd.y * RANGE_M, z0 + rd.z * RANGE_M))
            tx = x0 + rd.x * t; ty = y0 + rd.y * t; tz = z0 + rd.z * t
          }
          else if (rd.y < -0.01) { const t = (oy + (isCity ? cityLift(ox, oz, oy) : 0) - ro.y) / rd.y; tx = ro.x + rd.x * t; ty = oy; tz = ro.z + rd.z * t }
          else { tx = ro.x + rd.x * 200; ty = ro.y + rd.y * 200 - (isCity ? cityLift(ox, oz, oy) : 0); tz = ro.z + rd.z * 200 }
          const l = Math.hypot(tx - ox, ty - oy, tz - oz)
          if (l > 2) { dx = (tx - ox) / l; dy = (ty - oy) / l; dz = (tz - oz) / l }
          if (sc) { dx = rd.x; dy = rd.y; dz = rd.z; eye = { x: ro.x, y: ro.y - (isCity ? cityLift(ro.x, ro.z, ro.y) : 0), z: ro.z } } // Zielfernrohr: die Kugel fliegt genau durch das Fadenkreuz
        }
        if (quadAimPt && gun === 'swat') { const l = Math.hypot(quadAimPt.x - ox, quadAimPt.y - oy, quadAimPt.z - oz); if (l > 2) { dx = (quadAimPt.x - ox) / l; dy = (quadAimPt.y - oy) / l; dz = (quadAimPt.z - oz) / l } }
        if (K === 'quad' && gun === 'swat') quadDir = { h: Math.atan2(dx, dz), t: nowT }
        const ax = (eye?.x ?? ox) + dx * MUZ, ay = (eye?.y ?? oy) + dy * MUZ, az = (eye?.z ?? oz) + dz * MUZ
        let mx = ax, my = ay, mz = az, struck = false
        const holder = foot ? footMesh : lean.man
        if (onFoot && !holder) { aimT = nowT; aimH = Math.atan2(dx, dz); aimUp = Math.asin(Math.max(-0.9, Math.min(0.9, dy))); sfx(G.kind); shotN++ }
        else if (onFoot && holder) {
          // Waffe hoch, in Schussrichtung drehen, Rückstoß, Hülse; die Leuchtspur beginnt an der Mündung
          aimT = nowT; aimH = Math.atan2(dx, dz); aimUp = Math.asin(Math.max(-0.9, Math.min(0.9, dy))); camKick = Math.min(1.6, camKick + G.kick)
          holder.userData.aim = 1; if (foot) { holder.userData.aimP = aimUp; holder.rotation.y = aimH } kickGun(holder, nowT); if (foot) armUp(holder)
          const mu = (foot && egoNow()) || rearGun ? viewGun.muzzle(muzV) : muzzleOf(holder, muzV); if (mu && (foot || rearGun || lean.k > 0.8)) { mx = mu.x; my = mu.y; mz = mu.z }
          const po = egoNow() || (!foot && lean.k < 0.8) ? null : portOf(holder, portV); if (po && G.kind !== 'revolver' && G.kind !== 'rocket') gunFx.shell(po.x, po.y, po.z, aimH, foot?.y ?? car.y ?? 0)
          sfx(G.kind); shotN++
        } else sfx(K === 'tank' ? 'shotgun' : 'rifle')
        if (onFoot && G.kind === 'rocket') { launchRocket(ax, ay, az, dx, dy, dz, true, null, 92, 0); fx.emit('smoke', ox - dx * 0.8, oy, oz - dz * 0.8, -dx * 5, 1, -dz * 5, 0.9); return }
        for (let pel = 0; pel < (onFoot ? G.pellets : 1); pel++) {
          let ex = dx, ey = dy, ez = dz
          if (onFoot && (G.spread > 0 || wob > 0)) { const sp = G.spread * (zoomOn ? 0.3 : !foot ? 1.6 : 1) + wob * WOBBLE, u = (Math.random() + Math.random() - 1) * sp, v = (Math.random() + Math.random() - 1) * sp, hl = Math.hypot(dx, dz) || 1; ex += (dz / hl) * u; ez -= (dx / hl) * u; ey += v; const l = Math.hypot(ex, ey, ez); ex /= l; ey /= l; ez /= l }
          let best: Tg | null = null, bt = RANGE
          for (const t of tgs) {
            const vx = t.x - ax, vy = t.y - ay, vz = t.z - az, al = vx * ex + vy * ey + vz * ez
            if (al < (onFoot ? 0 : 1) || al > bt) continue
            if (Math.hypot(vx - ex * al, vy - ey * al, vz - ez * al) > t.r) continue
            if (!eye && shotBlocked(ax, ay, az, t.x, t.y, t.z)) continue
            best = t; bt = al
          }
          // Wände, Dächer und Hänge halten Kugeln auf (Bank-Glas und Zaun nicht); gemessen ab dem Schützen, damit das Rohr nicht durch die Wand ragt
          const back = eye ? 0 : MUZ, wh = shotHit(ax - dx * back, ay - dy * back, az - dz * back, ax + ex * bt, ay + ey * bt, az + ez * bt), wallHit = wh.t - back < bt - (best ? 0.8 : 0)
          if (wallHit) { bt = Math.max(0, wh.t - back); best = null; const bq = bkStrahl(ax - dx * back, ay - dy * back, az - dz * back, ax + ex * (bt + 0.2), ay + ey * (bt + 0.2), az + ez * (bt + 0.2)); if (bq && Math.abs(bq.t * (bt + 0.2 + back) - wh.t) < 0.4) { bauK.schaden([{ id: bq.p.id, n: gun === 'swat' ? (big ? 80 : 26) : G.car * 6 * falloff(G, bt) }]); struck = true } }
          if (best) { mul = onFoot ? falloff(G, bt) : 1; best.apply(); struck = true }
          if (wallHit) gunFx.impact(ax + ex * bt + wh.n[0] * 0.03, ay + ey * bt + wh.n[1] * 0.03, az + ez * bt + wh.n[2] * 0.03, wh.n[0], wh.n[1] || 0.2, wh.n[2], wh.ground); else if (best) gunFx.impact(ax + ex * bt, ay + ey * bt, az + ez * bt, -ex, 0.4, -ez, best.r < 1)
          // Kugeln durchschlagen Bankscheiben (erste Scheibe entlang der Schusslinie)
          if (bankP && Math.hypot(ax - bankP.b.x, az - bankP.b.z) < bt + 60) {
            const bb = bankP.b
            for (let t = 0; t < bt; t += 1.2) {
              const px = ax + ex * t, pz = az + ez * t, py = ay + ey * t
              if (Math.abs(px - bb.x) < bb.w / 2 + 0.8 && Math.abs(pz - bb.z) < bb.d / 2 + 0.8 && py < 16) { if (rs.smashGlass(px, pz, 3.6, py) > 0) { sfx('glass'); say('Klirr! Die Scheibe ist kaputt.') } break }
            }
          }
          if (isCity && onFoot && !rng) { let n = 0; for (const p of panesHit(ax, ay, az, ax + ex * bt, ay + ey * bt, az + ez * bt)) if (glass.smash(p, nowT) && !n++) sfx('glass') }
          gunFx.shot(mx, my, mz, ax + ex * bt, ay + ey * bt, az + ez * bt, gun === 'swat' || isSniper(G.kind)); if (online && !rng) shots.trace(mx, my, mz, ax + ex * bt, ay + ey * bt, az + ez * bt, gun === 'swat' || isSniper(G.kind) ? 1 : 0)
        }
        for (const [id, o] of out) if (ready && o.d > 0) void (markHit(id), ch)?.send({ type: 'broadcast', event: 'sd', payload: { to: id, d: Math.round(o.d), k: o.k, u: online?.userId } }).catch(() => undefined)
        if (struck && onFoot) hitMark()
      }
      /** Treffer-Kreuz kurz am Zielpunkt zeigen */
      let rangeN = 0, rangeT = 0
      const hitMark = () => { const el = hitEl.current; if (!el) return; const r = renderer.domElement.getBoundingClientRect(), own = !midAim() && !scoped() && lastPtr && performance.now() - lastPtr.t < 1500; el.style.left = `${own ? lastPtr!.x - r.left : r.width / 2}px`; el.style.top = `${own ? lastPtr!.y - r.top : r.height * 0.42}px`; el.style.transition = 'none'; el.style.opacity = '1'; window.setTimeout(() => { el.style.transition = 'opacity .25s'; el.style.opacity = '0' }, 60) }

      const markCaught = (u: string, announce: boolean) => {
        if (!chase || chase.over || chase.got.has(u) || (u === online?.userId && noStar())) return
        chase.got.add(u)
        if (u === online?.userId) { seize(); lootN = 0; lootV = 0; iCaught = true; disarm(); window.setTimeout(() => { if (!dead) goJail() }, 0) }
        if (announce) { const cid = chase.id; for (const dl of [0, 500, 1200]) window.setTimeout(() => { if (!dead) sendCh({ t: 'cau', id: cid, u }) }, dl) }
        syncActive()
        if (chase.got.size >= chase.bandits.length) finishChase('police', announce)
      }
      const finishChase = (win: 'police' | 'bandit', announce: boolean) => {
        if (!chase || chase.over) return
        chase.over = true; lastChaseEnd = performance.now()
        if (chase.heist && chase.from === online?.userId) window.setTimeout(() => { void raceBankEnd().catch(() => undefined) }, 4000)
        const lootGot = lootN, lootVal = bankShare(lootV, chase.bandits.length); lootN = 0; lootV = 0; drill = null; rs.shops?.drill(null, false, 0); lootReset = true
        if (win === 'bandit' || iCaught) { setStars(0); if (win === 'bandit' && myRole === 'bandit' && !iCaught) say('Entkommen! Die Polizei sucht dich nicht mehr.') }
        endInfo = { id: chase.id, win, until: performance.now() + 20000 }
        if (announce) { const eid = chase.id; for (const dl of [0, 500, 1200, 2500]) window.setTimeout(() => { if (!dead) sendCh({ t: 'end', id: eid, win }) }, dl) }
        const mine = (myRole === 'cop') === (win === 'police')
        if (dutyChase && myRole === 'cop') { dutyChase = false; void raceDutyPay('police').then((r) => { if (dead || !r.coins) return; say(`Einsatz beendet: +${r.coins} Coins`); if (r.koins !== null) walletRef.current?.setBalance(r.koins) }).catch(() => undefined) }
        const humansOther = chase.cops.length, chaseSolo = humansOther === 0 && chase.bandits.length === 1, botsN = chase.bots, secs = Math.round((performance.now() - chase.t0) / 1000)
        const heist = !!chase.heist, heistWin = heist && win === 'bandit' && myRole === 'bandit' && !iCaught, extra = chase.extra ?? '', crimeWin = win === 'bandit' && myRole === 'bandit' && !iCaught
        for (const b of pbots) { scene.remove(b.mesh); if (b.wm) scene.remove(b.wm) }
        pbots = []
        dropBotRemotes()
        applyRole(null)
        chase = null
        // Allein entkommen: kein großes Fenster mehr, die kurze Meldung oben reicht
        const calm = win === 'bandit' && mine && chaseSolo; setChaseUi(calm ? {} : { over: { win, mine, solo: !!extra || heist } })
        if (extra === 'armory' && crimeWin && !batonRef.current) { batonRef.current = true; try { localStorage.setItem('vt-baton', '1') } catch { /* egal */ }; say('Geschafft! Der Schlagstock gehört jetzt dir: Er haut Polizisten lautlos um, ohne neuen Stern (Q).') }
        if (extra === 'ausbruch' && crimeWin) flightPaid()
        if (extra === 'laden') {
          if (crimeWin) say('Du bist mit der Beute entkommen!')
        } else if (extra === 'jewel') {
          if (crimeWin && lootGot >= LOOT_MIN.jewel) void raceAtmPay().then((r) => { if (dead) return; payAt = now0() + 41000; setChaseUi((o) => (o.over ? { ...o, over: { ...o.over, coins: r.coins } } : o)); say(`Schmuck verkauft: +${r.coins} Coins!`); if (r.koins !== null) walletRef.current?.setBalance(r.koins) }).catch(() => undefined)
          else if (crimeWin) say(`Zu wenig Schmuck: Du brauchst mindestens ${LOOT_MIN.jewel} Stücke.`)
        } else if (extra === 'casino') { /* Auszahlung beim Hehler */ } else if (extra === 'konvoi') { if (crimeWin && cvBag) say('Entkommen! Das Geld aus den Taschen kommt gleich.') } else if (extra) { /* Einbruch/Diebstahl: kein Kopfgeld */ } else if (heist) {
          if (heistWin && !lootVal) say('Entkommen, aber ohne Beute.')
          else if (heistWin) void raceBankPay(lootVal).then((r) => { if (dead) return; if (r.coins) say(`Bankbeute: +${r.coins} Coins!`); setChaseUi((o) => (o.over ? { ...o, over: { ...o.over, coins: r.coins } } : o)); if (r.koins !== null) walletRef.current?.setBalance(r.koins) }).catch(() => undefined)
        } else void raceChaseReward(humansOther, botsN, mine, secs).then((r) => { if (dead) return; setChaseUi((o) => (o.over ? { ...o, over: { ...o.over, coins: r.coins, capped: r.capped } } : o)); if (r.koins !== null) walletRef.current?.setBalance(r.koins) }).catch(() => undefined)
        window.setTimeout(() => { if (!dead) setChaseUi((o) => (o.over ? {} : o)) }, crimeWin || !iCaught ? 6000 : 2200)
      }
      onCh = (p) => {
        if (!chaseOn || !online) return
        const id = String(p.id ?? '')
        if (p.t === 'inv') {
          if (chase || p.from === online.userId) return
          const bl = Array.isArray(p.bandits) ? (p.bandits as string[]) : typeof p.bandit === 'string' ? [p.bandit] : []
          const role = bl.includes(online.userId) ? 'bandit' : Array.isArray(p.cops) && (p.cops as string[]).includes(online.userId) ? 'cop' : null
          if (!role) return
          incoming = { id, from: String(p.from), fn: String(p.fn ?? 'Jemand').slice(0, 24), role, bots: Number(p.bots) || 0 }
          const inc = incoming
          setChaseUi((o) => ({ ...o, incoming: { id: inc.id, fn: inc.fn, role: inc.role, bots: inc.bots } }))
          window.setTimeout(() => { if (!dead && incoming?.id === id) { incoming = null; setChaseUi((o) => (o.incoming?.id === id ? { ...o, incoming: undefined } : o)) } }, 60000)
        } else if (p.t === 'ans') {
          if (lobbyCur && lobbyCur.id === id && typeof p.u === 'string' && p.u in lobbyCur.invited) { lobbyCur.invited[p.u] = p.ok ? 'yes' : 'no'; syncLobby() }
        } else if (p.t === 'go') {
          const cops = Array.isArray(p.cops) ? (p.cops as string[]) : []
          const bl = Array.isArray(p.bandits) ? (p.bandits as string[]) : typeof p.bandit === 'string' ? [p.bandit] : []
          if (bl.includes(online.userId)) { if (p.hz === 1) void raceBankClaim().catch(() => undefined); startChase(id, bl, cops, Number(p.bots) || 0, String(p.from), 'bandit', p.hz === 1, String(p.ex ?? '')) }
          else if (cops.includes(online.userId)) startChase(id, bl, cops, Number(p.bots) || 0, String(p.from), 'cop', p.hz === 1, String(p.ex ?? ''))
        } else if (p.t === 'cau') {
          if (chase && chase.id === id && typeof p.u === 'string') markCaught(p.u, false)
        } else if (p.t === 'brc') {
          if (chase && chase.id === id) breach = true
        } else if (p.t === 'vlt') {
          if (chase && chase.id === id && chase.heist && !vaultOpen) { drill = null; vaultSet(true) }
        } else if (p.t === 'end') {
          dropBotRemotes()
          if (chase && chase.id === id) finishChase(p.win === 'police' ? 'police' : 'bandit', false)
        }
      }
      const dutyCops = (solo = true) => (solo && noStar() ? [] : [...remotes.values()].filter((r) => r.od === 'p' && fresh(r) && !r.ro && !r.rd && !r.id.startsWith('pb-') && !r.id.startsWith('pk-')).map((r) => r.id))
      let armoryUntil = 0
      crimeRef.current = (what) => {
        const f = foot as Walker | null
        if (!f || chase) return
        if (!online) { say('Das geht nur im Online-Spiel.'); return }
        if (what === 'armory' && Date.now() < armoryUntil) { say('Die Waffenkammer ist leer – komm später wieder.'); return }
        if (what === 'armory') armoryUntil = Date.now() + 8 * 60 * 1000
        const id = `${what}-${online.userId}-${Date.now()}`
        const dc = dutyCops()
        if (dc.length) { const msg = { t: 'go', id, bandits: [online.userId], cops: dc, bots: what === 'steal' ? 4 : 6, from: online.userId, ex: what }; for (const dl of [0, 600, 1500]) window.setTimeout(() => { if (!dead) sendCh(msg) }, dl) }
        startChase(id, [online.userId], dc, what === 'steal' ? 4 : 6, online.userId, 'bandit', false, what)
        if (what === 'armory') { takeVest(); if (!gunsFull('rifle')) { borrowed.add('rifle'); weaponUi() } sfx('open') }
        say(what === 'armory' ? `Waffenkammer offen! Du hast eine Schutzweste${borrowed.has('rifle') ? ' und ein Sturmgewehr' : ''}.${batonRef.current ? '' : ' Entkomme, dann gehört dir auch der Schlagstock.'}` : 'Du sitzt im SWAT-Wagen! Häng die Polizei ab – die SWAT-Wagen fliegen auch.')
      }
      let atmNext = 0
      const atmRob = () => {
        const nowT = performance.now()
        if (!online) { say('Geldautomaten knacken geht nur im Online-Spiel.'); return }
        if (nowT < atmNext) { say(`Der Automat ist noch leer – warte ${Math.ceil((atmNext - nowT) / 1000)} s.`); return }
        atmNext = nowT + 40000
        void raceAtmPay().then((r) => { if (dead) return; say(r.coins > 0 ? `Geldautomat geknackt: +${r.coins} Coins!` : 'Der Automat war leer.'); if (r.koins !== null) walletRef.current?.setBalance(r.koins) }).catch((e) => { atmNext = 0; say(errorMessage(e)) })
      }
      /** Bankfenster: Schlag oder schnelles Auto an der Fassade lässt das Glas klirren */
      const bankP = pois().find((q) => q.kind === 'bank')
      let glassT = 0
      const nearFacade = (x: number, z: number, reach: number) => {
        if (!bankP) return false
        const dx = x - bankP.x, dz = z - bankP.z
        return Math.abs(dx * bankP.nz - dz * bankP.nx) < 32 && dx * bankP.nx + dz * bankP.nz > -1 && dx * bankP.nx + dz * bankP.nz < reach
      }
      const smashAt = (x: number, z: number) => { const n = rs.smashGlass(x, z, 5); if (n > 0) say('Klirr! Die Scheibe ist kaputt.'); return n }
      const tickBank = () => {
        if (foot || ride || !bankP) return
        const nowT = performance.now()
        if (nowT - glassT < 250) return
        if (Math.abs(car.v) > 9 && nearFacade(car.x, car.z, 5.5)) { glassT = nowT; smashAt(car.x + Math.sin(car.h) * 2.5, car.z + Math.cos(car.h) * 2.5) }
      }
      /** Tresorbohrer, Beute in Bank und Juwelier */
      let drill: { t: number; jam: boolean; jamAt: number; snd: number; /** im Tunnel statt an der Tresortür */ tun?: boolean } | null = null, lootN = 0, lootV = 0, lootReset = false, vaultOpen = false, alarmT = 0
      /** Heimlicher Weg: aus dem Tunnel hinter der Bank durch die Lüftung in den Tresorraum */
      const vent = bankP?.vent, ventFx = vent ? buildVent(THREE, vent) : null
      let ventOpen = false, crawl: { s: number; dir: 1 | -1 } | null = null
      if (ventFx) { scene.add(ventFx.group); cleanups.push(() => { scene.remove(ventFx.group) }) }
      /** Innenraum des Tresors (Bank steht mit der Tür nach −z) */
      const vaultBox = bankP ? { x0: bankP.b.x + bankP.b.w / 2 - 14.6, x1: bankP.b.x + bankP.b.w / 2 - 1.3, z0: bankP.b.z + bankP.b.d / 2 - 13.8, z1: bankP.b.z + bankP.b.d / 2 - 1.3 } : null
      const inVault = (x: number, z: number) => !!vaultBox && x > vaultBox.x0 && x < vaultBox.x1 && z > vaultBox.z0 && z < vaultBox.z1
      const tunSpot = (f: Walker) => (vent && (f.lvl ?? 0) === -1 && Math.hypot(f.x - vent.stand.x, f.z - vent.stand.z) < 4 ? 'tunnel' : vent && ventOpen && (f.lvl ?? 0) === 0 && f.y < 2 && Math.hypot(f.x - vent.out.x, f.z - vent.out.z) < 1.7 ? 'tresor' : null)
      const tunAct = (f: Walker) => {
        const w = tunSpot(f); if (!w || !vent) return
        if (w === 'tresor') { crawl = { s: ventLen(vent), dir: -1 }; sfx('open'); return }
        if (drill?.tun) { if (drill.jam) { drill.jam = false; sfx('reload'); say('Der Bohrer läuft wieder.') } return }
        if (ventOpen) { crawl = { s: 0, dir: 1 }; sfx('open'); say('Du kriechst durch den Lüftungsschacht …'); return }
        if (!online) { say('Die Bank kann nur im Online-Spiel ausgeraubt werden.'); return }
        if (chase || drill || vaultOpen) { say('Gerade geht das nicht.'); return }
        void raceBankClaim().then(() => { if (dead || drill) return; lootClear(); drill = { t: 0, jam: false, jamAt: DRILL_S * (0.35 + Math.random() * 0.35), snd: 0, tun: true }; say('Du bohrst dich leise zum Lüftungsschacht durch. Hier unten hört dich niemand.') }).catch((e) => say(errorMessage(e)))
      }
      /** Kriechen durch den Schacht: Kamera und Figur folgen dem Weg */
      const tickCrawl = (dt: number): boolean => {
        if (!crawl || !vent || !foot) { crawl = null; return false }
        const L = ventLen(vent); crawl.s += crawl.dir * dt * VENT.speed
        const done = crawl.dir > 0 ? crawl.s >= L : crawl.s <= 0, [x, y, z] = ventAt(vent, crawl.s)
        if (!done) { foot = { ...foot, x, y: y - 0.7, z, vx: 0, vy: 0, vz: 0, stun: 0, sp: 1.5, ph: foot.ph + dt * 6, inv: 0.5, lvl: 0 }; return true }
        const d = crawl.dir; crawl = null
        foot = d > 0 ? { ...foot, x: vent.out.x, z: vent.out.z, y: 0.35, h: Math.PI / 2, lvl: 0, vx: 0, vy: 0, vz: 0 } : { ...foot, x: vent.stand.x, z: vent.stand.z, y: -tunnelD(vent.stand.x, vent.stand.z), h: Math.PI / 2, lvl: -1, vx: 0, vy: 0, vz: 0 }
        say(d > 0 ? 'Du bist im Tresorraum! Der Alarm geht erst los, wenn du etwas nimmst.' : 'Zurück im Tunnel. Unten entlang kommst du unbemerkt weg.')
        return true
      }
      const heistGo = () => {
        if (!online || chase) return
        const id = `bank-${online.userId}-${Date.now()}`, dc = dutyCops(), msg = { t: 'go', id, bandits: [online.userId], cops: dc, bots: 6, from: online.userId, hz: 1 }
        for (const dl of [0, 600, 1500]) window.setTimeout(() => { if (!dead) sendCh(msg) }, dl)
        startChase(id, [online.userId], dc, 6, online.userId, 'bandit', true)
      }
      const lootSt = new Map<string, 'offen' | 'weg'>(), gate = bankP?.gate, gateH = gate?.h ?? 0
      const vaultSet = (open: boolean) => { vaultOpen = open; if (gate) gate.h = open ? 0 : gateH; rs.setVault(open); if (open) { sfx('open'); say('Der Tresor ist offen! Schnapp dir Gold, Geld und den Schmuck aus den Vitrinen.') } }
      const lootClear = () => { ventOpen = false; ventFx?.open(false); lootReset = false; lootN = 0; lootV = 0; lootSt.clear(); rs.shops?.loot(null, 'da'); if (vaultOpen) vaultSet(false) }
      const tickHeist = (dt: number) => {
        const p = foot ?? car, nowT = performance.now(); rs.shops?.tick(nowT, dt)
        // Tür zu und Auslagen auffüllen erst, wenn man weit genug weg ist
        if (ventOpen && !chase && !crawl && vent && Math.hypot(vent.stand.x - p.x, vent.stand.z - p.z) > 190) { lootClear(); void raceBankEnd().catch(() => undefined) }
        if (lootReset && [bankP, jewelP].every((q) => !q || Math.hypot(q.b.x - p.x, q.b.z - p.z) > 75)) lootClear()
        if (hunted() && (chase!.heist || chase!.extra === 'jewel') && nowT - alarmT > 1000 && nowT - chase!.t0 < 45000) { const q = chase!.heist ? bankP : jewelP; alarmT = nowT; if (q) sfx('alarm', Math.hypot(q.b.x - p.x, q.b.z - p.z)) }
        if (!drill || !bankP?.vault) return
        const tn = drill.tun && vent ? { x: vent.stand.x, z: vent.wall + 0.3, nx: 0, nz: 1 } : null, v = tn ?? bankP.vault, d = Math.hypot(v.x - p.x, v.z - p.z), dy = tn ? VENT.y0 : 1.38
        if (!drill.jam) {
          drill.t += dt; drill.snd -= dt
          if (drill.snd <= 0) { drill.snd = 0.24; sfx('drill', d); gunFx.impact(v.x + v.nx * 0.35, dy, v.z + v.nz * 0.35, v.nx, 0.5, v.nz) }
          if (drill.jamAt > 0 && drill.t >= drill.jamAt) { drill.jam = true; drill.jamAt = 0; sfx('jam', d); say(tn ? 'Der Bohrer klemmt! Drück G an der Wand, damit er weiterläuft.' : 'Der Bohrer klemmt! Drück G am Tresor, damit er weiterläuft.') }
        }
        if (tn) { ventFx?.rig(true, drill.jam ? 0 : nowT); if (drill.t >= DRILL_S) { drill = null; ventOpen = true; ventFx?.rig(false, 0); ventFx?.open(true); sfx('open'); say('Durchbruch! Klettere durch die Lüftung in den Tresor (G).') } return }
        rs.shops?.drill(drill.t / DRILL_S, drill.jam, nowT)
        if (drill.t >= DRILL_S) { drill = null; rs.shops?.drill(null, false, nowT); vaultSet(true); if (chase) { const id = chase.id; sendCh({ t: 'vlt', id }) } }
      }
      const jewelP = pois().find((q) => q.kind === 'jewel')
      const lootNear = (f: Walker, reach = 1.9) => {
        if (f.y > 3) return null
        let best: { id: string; kind: keyof typeof LOOT_NAME; glass: boolean; shop: 'bank' | 'jewel' } | null = null, bd = reach
        for (const q of [bankP, jewelP]) { if (!q?.loot || Math.hypot(q.b.x - f.x, q.b.z - f.z) > 60 || (q === bankP && !(ventOpen ? !chase || hunted() : vaultOpen && hunted()))) continue; for (const l of q.loot) { const st = lootSt.get(l.id), d = Math.hypot(l.x - f.x, l.z - f.z); if (st !== 'weg' && d < bd) { bd = d; best = { id: l.id, kind: l.kind, glass: l.glass && st !== 'offen', shop: q === bankP ? 'bank' : 'jewel' } } } }
        return best
      }
      /** Vitrine einschlagen bzw. Beute einstecken */
      const lootAct = (f: Walker, smashOnly = false): boolean => {
        const l = lootNear(f); if (!l || (smashOnly && !l.glass)) return false
        if (l.shop === 'bank' && !hunted()) { heistGo(); say('Stiller Alarm! Die Polizei fährt an der Wache los – pack ein und verschwinde.') }
        if (l.shop === 'bank' && !breach) { breach = true; if (chase) sendCh({ t: 'brc', id: chase.id }) }
        if (l.shop === 'jewel' && !online) { say('Den Juwelier kann man nur im Online-Spiel ausrauben.'); return true }
        if (l.shop === 'jewel' && !hunted()) {
          if (performance.now() < jewelNext) { say(`Der Juwelier hat gerade zu wenig Ware – warte ${Math.ceil((jewelNext - performance.now()) / 1000)} s.`); return true }
          if (chase && !chase.over) { say('Während der Jagd geht das nicht.'); return true }
          lootClear(); jewelNext = performance.now() + 150000; setStars(Math.max(stars, 2)); startWanted('jewel', 'Alarm beim Juwelier! Pack den Schmuck ein und hau ab, bevor die Polizei da ist.')
        }
        if (l.glass) { lootSt.set(l.id, 'offen'); rs.shops?.loot(l.id, 'offen'); sfx('glass'); if (!smashOnly) punchReq.current = true; return true }
        lootSt.set(l.id, 'weg'); rs.shops?.loot(l.id, 'weg'); lootN++; if (l.shop === 'bank') lootV += BANK_VALUE[l.kind]; sfx('pick')
        if (l.shop === 'bank') { say(`${LOOT_NAME[l.kind]} eingesteckt: +${BANK_VALUE[l.kind]} Coins.`); return true }
        const need = LOOT_MIN[l.shop]; say(lootN < need ? `${LOOT_NAME[l.kind]} eingesteckt (${lootN} von ${need}).` : `${LOOT_NAME[l.kind]} eingesteckt – ${lootN} Stücke, das lohnt sich. Raus hier!`)
        return true
      }
      let jewelNext = 0
      heistRef.current = () => {
        const f = foot as Walker | null
        if (f && drill?.jam) { drill.jam = false; sfx('reload'); say('Der Bohrer läuft wieder.'); return }
        if (!f || chase || vaultOpen) return
        if (!online) { say('Die Bank kann nur im Online-Spiel ausgeraubt werden.'); return }
        const sn = spotNear(f.x, f.z, f.y)
        const p = sn && sn.spot.kind === 'vault' ? sn.poi : null
        if (!p) return
        void raceBankClaim().then(() => {
          if (dead || chase) return
          const mates = [...remotes.values()].filter((r) => r.wk && !r.rd && !r.ro && !r.id.startsWith('pb-') && !r.id.endsWith('w') && fresh(r) && buildingAt(r.x, r.z) === p.b).slice(0, 3).map((r) => r.id)
          const id = `bank-${online.userId}-${Date.now()}`
          const bandits = [online.userId, ...mates]
          const dc = dutyCops(bandits.length === 1).filter((i) => !bandits.includes(i))
          const msg = { t: 'go', id, bandits, cops: dc, bots: 6, from: online.userId, hz: 1 }
          for (const dl of [0, 600, 1500]) window.setTimeout(() => { if (!dead) sendCh(msg) }, dl)
          lootClear(); startChase(id, bandits, dc, 6, online.userId, 'bandit', true)
          drill = { t: 0, jam: false, jamAt: DRILL_S * (0.35 + Math.random() * 0.35), snd: 0 }; sfx('alarm')
          say('Der Bohrer läuft. Die Polizei kommt, wartet aber vor der Bank, bis du etwas nimmst.')
        }).catch((e) => say(errorMessage(e)))
      }
      const spotAct = () => {
        const f = foot as Walker | null
        if (jail) { jailAct(); return }
        if (calm(f) && fabAct(f)) return
        if (calm(f) && cvBagSpot(f)) { cvTake(); return }
        if (calm(f) && csAct(f)) return
        if (calm(f) && museum?.taste()) return
        if (calm(f) && badAct(f)) return
        if (calm(f) && seatPlay(f)) return
        if (calm(f) && tunSpot(f)) { tunAct(f); return }
        if (calm(f) && pullNear(f)) { pullOut(f); return }
        if (calm(f)) { const t = placeOf('toni'); if (Math.hypot(t.x - f.x, t.z - f.z) < 3.4 && f.y < 2) { setQuestOpen(true); return } const rb = robSpot(f); if (rb) { robStart(rb); return } }
        if (f && isCity && footKo <= 0 && !rescue && !gond && rkBoardRef.current()) return
        const as0 = f && footKo <= 0 && !rescue && !gond && isCity ? airSpotNear(f.x, f.z, f.y) : null
        if (as0 && !/^(jet|xwing|tie)/.test(as0.id)) { airTheft(as0); return }
        const pl0 = f && footKo <= 0 && !rescue && !gond && isCity ? pilotSpotNear(f.x, f.z, f.y) : null
        if (pl0 && !planeOn) { pilotAct(pl0.kind); return }
        const fm0 = f && footKo <= 0 && !rescue && !gond && isCity ? farmSpotNear(f.x, f.z, f.y, Date.now() / 1000) : null
        const tr0 = f && footKo <= 0 && !rescue && !gond && isCity ? rs.farm?.tractor : null
        if (tr0 && Math.hypot(f!.x - tr0.position.x, f!.z - tr0.position.z) < 4 && Math.abs(f!.y - tr0.position.y) < 3) {
          mountStart('tractor'); say('Du sitzt auf dem Traktor! Gas, Bremse und Lenken wie im Auto, X steigt ab. Fahr über den Acker: erst ernten, dann pflügen.'); return
        }
        if (fm0) {
          if (fm0.kind === 'horse') { mountStart('horse'); say(fm0.verb); return }
          if (hof?.anfangen(fm0.i)) return
          const nowF = performance.now()
          if (nowF - farmCd < 15000) { say('Das Tier braucht eine Pause.'); return }
          farmCd = nowF; const farm = rs.farm
          if (farm) { farm.halte(fm0.i, true, true); window.setTimeout(() => farm.halte(fm0.i, false), 7000) }
          // Füttern gibt einen kleinen Vorteil
          const until = Date.now() + 60000
          if (fm0.kind === 'pig') { perkRef.current.speed = Math.max(perkRef.current.speed, until); say(fm0.verb + ' (1 Minute schneller laufen)') }
          else { perkRef.current.armor = Math.max(perkRef.current.armor, until); say(fm0.verb + ' (1 Minute weniger Schaden)') }
          return
        }
        const pt0 = f && footKo <= 0 && !rescue && !gond && isCity ? portSpotNear(f.x, f.z, f.y) : null
        if (pt0) { const leer = pt0.kind === 'crane' ? meer?.fracht.kranFrei(pt0.ship.id) : null; if (leer) { say(leer); return } if (pt0.kind === 'forklift') setForkUi(pt0.ship.id); else setCraneUi(pt0.ship.id); return }
        const sc0 = f && footKo <= 0 && !rescue && !gond && isCity ? schoolSpotNear(f.x, f.z, f.y) : null
        if (sc0) { hubAsk.current('/boss'); return }
        const ln0 = f && footKo <= 0 && !rescue && !gond && isCity ? lernSpotNear(f.x, f.z, f.y) : null
        if (ln0) { hubAsk.current('/boss'); return }
        const ks = f && footKo <= 0 && !rescue && !gond && isCity ? skiSpotNear(f.x, f.z, f.y) : null
        if (ks) { skiAct(ks); return }
        const ts0 = f && footKo <= 0 && !rescue && !gond && isCity ? transitSpotNear(f.x, f.z, f.y, Date.now()) : null
        if (ts0) { if (ts0.kind === 'wait') say('Der Zug kommt gleich – kurz warten.'); else trainAct(ts0); return }
        const fsn = f && footKo <= 0 && !rescue && !gond && isCity ? furnSpotNear(f) : null
        if (fsn) { useFurn(fsn); return }
        const bs = f && footKo <= 0 && !rescue && isCity ? bunkerSpotNear(f.x, f.z, f.lvl ?? 0, hatchP > 0.9) : null
        if (bs) { bunkerAct(bs.kind); return }
        if (f && footKo <= 0 && !rescue && lootAct(f)) return
        const sn = f && footKo <= 0 && !rescue ? spotNear(f.x, f.z, f.y) : null
        if (!sn) return
        if (sn.spot.kind === 'vault') heistRef.current()
        else if (sn.spot.kind === 'dress') toggleDuty(sn.poi.kind === 'police' ? 'p' : sn.poi.kind === 'fire' ? 'f' : 'm')
        else if (sn.spot.kind === 'armory' || sn.spot.kind === 'steal') crimeRef.current(sn.spot.kind === 'armory' ? 'armory' : 'steal')
        else if (sn.spot.kind === 'tank' || sn.spot.kind === 'heli' || sn.spot.kind === 'armycar') stealArmy(sn.spot)
        else if (sn.spot.kind === 'vest') takeVest()
        else if (sn.spot.kind === 'rifle' || sn.spot.kind === 'sniper') takeGun(sn.spot.kind)
        else if (sn.spot.kind === 'climb') climbFence(sn.spot)
        else if (sn.spot.kind === 'pole') slidePole()
        else if (sn.spot.kind === 'rest' || sn.spot.kind === 'kitchen') { if (foot) { foot = { ...foot, hp: hpCfg.max }; myHp = 1 }; say(sn.spot.kind === 'rest' ? 'Du ruhst dich aus – volle Leben.' : 'Du isst etwas – volle Leben.') }
        else if (sn.spot.kind === 'file') eraseStart()
        else if (sn.spot.kind === 'kraft') { if (footConfig.kraft > 1) { say('Du bist schon aufgewärmt.'); return } footConfig.kraft = 1.22; const id = window.setTimeout(() => { footConfig.kraft = 1; say('Der Trainings-Schub ist vorbei.') }, 90000); cleanups.push(() => { window.clearTimeout(id); footConfig.kraft = 1 }); say('Gut trainiert! 90 Sekunden rennst du schneller.') }
        else if (sn.spot.kind === 'clothes') setShopUi('clothes')
        else if (sn.spot.kind === 'hub') hubAsk.current(sn.spot.to ?? '/handy')
        else if (sn.spot.kind === 'bag') { if (bagHere()) takeBag() }
        else if (sn.spot.kind === 'atm') atmRob()
        else if (sn.spot.kind === 'cars') spawnRef.current()
        else if (sn.spot.kind === 'testride') testRide(sn.poi)
        else setShopUi(sn.spot.kind === 'weapons' ? 'weapons' : sn.spot.kind === 'bikes' ? 'bikes' : sn.spot.kind === 'counter' ? 'shop' : 'gym')
      }
      /** Was gerade verlassen werden kann (Auto, Flugzeug, Rover, Pferd, Zug, Sitz …) – sonst null */
      const leaveHint = (): string | null => {
        if (rkSeat >= 0) return rkFly ? null : 'Aussteigen (X)'
        if (ride || !foot) return 'Aussteigen (X)'
        if (bauS?.lenkt()) return 'Vom Gerüst steigen (X)'
        if (insel?.lenkt() || kern?.lenkt()) return null
        if (mine?.lenkt()) return 'Aussteigen (X)'
        if (meer?.lenkt()) return meer.modus() === 'rov' ? null : meer.modus() === 'uboot' ? 'U-Boot verlassen (X)' : meer.modus() === 'stille' ? 'Auftrag abbrechen (X)' : 'Platz verlassen (X)'
        if (planeOn) return air && !air.ground ? 'Schleudersitz (X)' : hoverOn() ? null : 'Aussteigen (X)'
        if (trn) return trn.mode === 'in' ? 'Aussteigen (X)' : 'Abspringen (X)'
        if (drv || mount) return 'Absteigen (X)'
        return seat ? 'Aufstehen (X)' : null
      }
      const leaveNow = () => {
        if (drv || mount) { const horse = mount?.kind === 'horse'; mountStop(); driveStop(); say(horse ? 'Du steigst vom Pferd ab.' : 'Ausgestiegen.'); return }
        if (seat) { standUp(); return }
        if (planeOn) { planeOffRef.current(); return }
        exitCar()
      }
      const calm = (f: Walker | null): f is Walker => !!f && isCity && footKo <= 0 && !rescue && !gond && !planeOn && !drv && !mount && !trn && !seat && rkSeat < 0
      /** Fahrzeug in Reichweite zum Einsteigen */
      const vehHint = (f: Walker | null): string | null => {
        if (f?.lvl === -3 || f?.lvl === -4) return null // im Bunker und in der Mine: Autos oben zählen nicht
        if (!calm(f)) return null
        if (jail || jack || board || rear || crawl) return null
        { const ai = armyNear(f); if (ai >= 0) return `${{ tank: 'Panzer', heli: 'Hubschrauber', armycar: 'Waffenauto' }[ARMY.vehicles[ai].kind]} klauen (X)`; if (tankNear(f)) return 'Panzer kapern (X)' }
        const pl = planeHint(f.x, f.z, f.y); if (pl) return pl.label
        if (copNear(f)) return 'Polizisten rausziehen (X)'
        if (tJetNear(f)) return meer?.job() === 'drogen' ? 'Mit dem Jet starten (X)' : 'Marine-Jet klauen (X)'
        const as = airSpotNear(f.x, f.z, f.y); if (as && /^(jet|xwing|tie)/.test(as.id)) return `${planeName(as.id.startsWith('jet') ? 1024 : as.id.startsWith('xwing') ? 2048 : 4096)} klauen (X)`
        const fr = nearestCar(f, [...remotes.values()].filter((r) => !r.wk && !r.rd && !/^(pb-|pk-|bot-)/.test(r.id) && fresh(r) && !!gunKind(r) && Math.abs((r.yy ?? 0) - f.y) < 2.5).map((r) => ({ x: r.x, z: r.z, r })), 5.5)
        if (fr && !parked.some((p) => Math.hypot(p.car.x - f.x, p.car.z - f.z) < Math.hypot(fr.x - f.x, fr.z - f.z))) return gunnerOf(fr.r.id) ? 'Einsteigen (X)' : 'Als Schütze einsteigen (X)'
        const pk0 = parked.filter(pkNah(f)), fest = nearestCar(f, pk0.map((p) => ({ x: p.car.x, z: p.car.z, p })), 5.5); if (fest?.p.fest !== undefined) return 'Auto klauen (X)'
        return nearestCar(f, [...pk0.map((p) => ({ x: p.car.x, z: p.car.z })), ...pbots.filter((pb) => pb.w && !pb.carGone).map((pb) => ({ x: pb.car.x, z: pb.car.z })), ...[...remotes.values()].filter((r) => !r.wk && !r.rd && !r.id.startsWith('pb-') && fresh(r) && Math.abs((r.yy ?? 0) - f.y) < 2.5).map((r) => ({ x: r.x, z: r.z }))], 5.5) ? 'Einsteigen (X)' : npcNear(f) ? 'Auto klauen (X)' : null
      }
      /** Sonstige Aktion an dieser Stelle (Tür, Schalter, Tier, Zug, Rakete, Rover …) */
      const spotHint = (f: Walker | null): { kind: 'bunker' | SpotKind; label: string } | null => {
        if (!calm(f) || jack || board || rear) return null
        if (jail) return { kind: 'bunker', label: guardState(jail.t) === 'schaut' ? 'Warte, der Wärter! (G)' : 'Stift setzen (G)' }
        { const h = fabHint(f); if (h) return { kind: 'fab', label: h } }
        { const h = museum?.hinweis(); if (h) return { kind: 'bunker', label: h } }
        { const q = csSpot(f) ?? (slide ? null : badSpot(f.x, f.z, f.y)); if (q) return { kind: 'bunker', label: q.label } }
        { const q = seatAt(f); if (q) return { kind: 'bunker', label: `${GAME_NAME[q.game]} spielen (G)` } }
        if (robbery || crawl) return null
        if (cvBagSpot(f)) { const n = CONVOY.bags - count(heist.bags); return n ? { kind: 'bunker', label: cvBag >= CONVOY.carry ? 'Zwei Taschen – hau ab!' : `Geldtasche nehmen (noch ${n}) (G)` } : null }
        { const w = tunSpot(f); if (w) return { kind: 'bunker', label: w === 'tresor' ? 'Durch die Lüftung zurück (G)' : drill?.tun ? (drill.jam ? 'Bohrer klemmt – weiter (G)' : `Bohrer läuft: ${Math.round((drill.t / DRILL_S) * 100)} %`) : ventOpen ? 'In die Lüftung klettern (G)' : 'Wand zum Tresor anbohren (G)' } }
        if (pullNear(f)) return { kind: 'bunker', label: 'Fahrer rausziehen (G)' }
        { const t = placeOf('toni'); if (Math.hypot(t.x - f.x, t.z - f.z) < 3.4 && f.y < 2) return { kind: 'bunker', label: 'Mit Toni reden (G)' } }
        if (robSpot(f)) return { kind: 'bunker', label: 'Laden ausrauben (G)' }
        const sp = spaceHintRef.current(f); if (sp) return { kind: 'bunker', label: sp.label }
        const as = airSpotNear(f.x, f.z, f.y); if (as && !/^(jet|xwing|tie)/.test(as.id)) return { kind: 'bunker', label: as.label }
        const tr = rs.farm?.tractor, ln = lernSpotNear(f.x, f.z, f.y)
        const h = pilotHint(f.x, f.z, f.y) ?? (tr && Math.hypot(f.x - tr.position.x, f.z - tr.position.z) < 4 && Math.abs(f.y - tr.position.y) < 3 ? { label: 'TRAKTOR FAHREN (G)' } : null) ?? (hof?.arbeitet() || mount ? null : farmSpotNear(f.x, f.z, f.y, Date.now() / 1000)) ?? portSpotNear(f.x, f.z, f.y) ?? schoolSpotNear(f.x, f.z, f.y) ?? (ln ? { label: `${ln.name}: Vokabeln lernen (G)` } : null) ?? skiSpotNear(f.x, f.z, f.y) ?? transitSpotNear(f.x, f.z, f.y, Date.now()) ?? furnSpotNear(f) ?? (liftDir === 0 ? bunkerSpotNear(f.x, f.z, f.lvl ?? 0, hatchP > 0.9) : null)
        if (h) return { kind: 'bunker', label: h.label }
        const lo = lootNear(f); if (lo) return { kind: 'bunker', label: lo.glass ? 'Glas einschlagen (G)' : `${LOOT_NAME[lo.kind]} nehmen (G)` }
        const pn = spotNear(f.x, f.z, f.y)
        if (pn?.spot.kind === 'vault' && (drill || vaultOpen)) return drill ? { kind: 'bunker', label: drill.jam ? 'Bohrer klemmt – weiter (G)' : `Bohrer läuft: ${Math.round((drill.t / DRILL_S) * 100)} %` } : null
        if (pn?.spot.kind === 'bag') return bagHere() ? { kind: 'bag', label: 'Deine Tasche holen (G)' } : null
        if (pn && (pn.spot.kind === 'tank' || pn.spot.kind === 'heli' || pn.spot.kind === 'armycar') && !buildingAt(f.x, f.z)) return null // draußen zeigt schon der X-Knopf das Fahrzeug
        return pn ? { kind: pn.spot.kind, label: pn.spot.label } : null
      }
      // X und G tun beide das, was der Knopf sagt: verlassen, sonst einsteigen bzw. benutzen (X nimmt zuerst Fahrzeuge, G zuerst Orte)
      const act = (first: 'veh' | 'spot') => {
        if (!isCity || finishedMs !== null || rescue || drown || inGarage) return
        if (bauS?.lenkt()) { if (first === 'veh') bauS.raus(); return }
        if (insel?.lenkt() || kern?.lenkt()) return
        if (mine?.lenkt()) { if (first === 'veh') mine.raus(); return }
        if (meer?.lenkt()) { if (first === 'veh') meer.raus(); return }
        if (leaveHint()) { leaveNow(); return }
        if (planeOn || rkSeat >= 0) { planeOffRef.current(); return }
        const f = foot as Walker | null, v = vehHint(f), p = spotHint(f)
        if (v && (first === 'veh' || !p)) enterCar(); else if (p) spotAct(); else if (first === 'veh' && !lkw?.einstieg()) say('Hier ist nichts zum Einsteigen.')
      }
      platzApi.current = (t) => { if (t === 1) ansSteuer(); else { wunsch = t; exitRef.current(); wunsch = 0 } }
      exitRef.current = () => act('veh')
      poiKey.current = () => {
        if (sonder?.taste() || retter?.taste() || einsatz?.taste() || hof?.taste() || meer?.taste() || insel?.taste() || bauS?.taste() || kern?.taste() || mine?.taste() || grube?.taste() || gangS?.taste() || burg?.taste() || turm?.taste() || lkw?.taste() || einkaufRef.current?.taste() || silv?.taste() || villa?.taste()) return
        { const q = fenster(); if (q) { q.tu(); return } }
        if (rescue && !rescue.claimed) { reviveRef.current(); return }
        if (inGarage) { if (performance.now() - garageAt > 700) leaveGarage(null); return }
        const gin = computeActs().find((a) => a.k.startsWith('gin:')), intoGarage = () => enterGarage(Number(gin!.k.slice(4)))
        if (foot) { if (gin && !leaveHint() && !spotHint(foot)) intoGarage(); else act('spot') } else if (canRear()) rearToggle(); else if (canSell()) sellCar(); else if (inTuner()) tuneOpen(); else if (gin) intoGarage()
      }
      chaseApi.current = {
        invite: (ids, banditSel, bots) => {
          if (!online || chase) return
          const bandits = banditSel.map((b) => (b === 'me' ? online.userId : b))
          const id = `${online.userId}-${Date.now()}`
          lobbyCur = { id, bandits, invitees: ids, invited: Object.fromEntries(ids.map((i) => [i, 'wait' as const])), bots }
          if (ids.length === 0) { chaseApi.current.start(); return }
          sendCh({ t: 'inv', id, from: online.userId, fn: online.name ?? me.name, bandits, cops: ids.filter((i) => !bandits.includes(i)), bots })
          syncLobby()
        },
        start: () => {
          const l = lobbyCur
          if (!l || !online) return
          const yes = l.invitees.filter((i) => l.invited[i] === 'yes')
          const bandits = l.bandits.filter((b) => b === online.userId || yes.includes(b))
          if (bandits.length === 0) return
          const cops = yes.filter((i) => !bandits.includes(i))
          if (!bandits.includes(online.userId)) cops.push(online.userId)
          if (cops.length === 0 && l.bots === 0) return
          const goMsg = { t: 'go', id: l.id, bandits, cops, bots: l.bots, from: online.userId }
          for (const dl of [0, 600, 1500]) window.setTimeout(() => { if (!dead) sendCh(goMsg) }, dl)
          startChase(l.id, bandits, cops, l.bots, online.userId, bandits.includes(online.userId) ? 'bandit' : 'cop')
        },
        cancel: () => { lobbyCur = null; syncLobby() },
        answer: (ok) => {
          const inc = incoming
          if (!inc || !online) return
          sendCh({ t: 'ans', id: inc.id, u: online.userId, ok })
          incoming = ok ? inc : null
          setChaseUi((o) => ({ ...o, incoming: undefined, waiting: ok }))
        },
      }
      // Übungsfeld: Drift-Punkte (Serie zählt, solange man quer fährt; nach kurzer Pause wird sie gutgeschrieben)
      let dTotal = 0, dCombo = 0, dBest = (() => { try { return Number(localStorage.getItem('vt-race-driftbest')) || 0 } catch { return 0 } })(), dIdle = 0
      let prev = performance.now()
      const mmPts: Array<[number, number]> = []
      let mmMin = [Infinity, Infinity], mmMax = [-Infinity, -Infinity]
      for (let i = 0; i < track.n; i += 4) { mmPts.push([track.x[i], track.z[i]]); mmMin = [Math.min(mmMin[0], track.x[i]), Math.min(mmMin[1], track.z[i])]; mmMax = [Math.max(mmMax[0], track.x[i]), Math.max(mmMax[1], track.z[i])] }
      const drawMini = () => {
        const c = mini.current
        const g = c?.getContext('2d')
        if (!c || !g) return
        const W = c.width, H = c.height, pad = 10
        const sc = Math.min((W - pad * 2) / (mmMax[0] - mmMin[0]), (H - pad * 2) / (mmMax[1] - mmMin[1]))
        const ox = (W - (mmMax[0] - mmMin[0]) * sc) / 2, oy = (H - (mmMax[1] - mmMin[1]) * sc) / 2
        const P = (x: number, z: number): [number, number] => [ox + (x - mmMin[0]) * sc, oy + (z - mmMin[1]) * sc]
        g.clearRect(0, 0, W, H)
        g.lineJoin = 'round'; g.lineCap = 'round'
        g.strokeStyle = '#0008'; g.lineWidth = 9
        g.beginPath(); mmPts.forEach(([x, z], i) => { const [a, b] = P(x, z); if (i) g.lineTo(a, b); else g.moveTo(a, b) }); g.closePath(); g.stroke()
        g.strokeStyle = '#e2e8f0'; g.lineWidth = 5; g.stroke()
        const [sx, sz] = P(track.x[0], track.z[0]); g.fillStyle = '#fff'; g.fillRect(sx - 4, sz - 1.5, 8, 3)
        const dot = (x: number, z: number, col: string, r: number) => { const [a, b] = P(x, z); g.fillStyle = '#000'; g.beginPath(); g.arc(a, b, r + 1.5, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(a, b, r, 0, 7); g.fill() }
        for (const b of botList) dot(b.car.x, b.car.z, b.color, 3.5)
        for (const r of remotes.values()) if (performance.now() - r.seen < 4000) dot(r.x, r.z, r.color, 3.5)
        dot(car.x, car.z, '#22d3ee', 5)
      }

      // Stadtkarte: runder Ausschnitt um das eigene Auto, dreht sich mit (Fahrtrichtung = oben); Leute außerhalb als Punkt am Rand
      const drawCityMap = () => {
        const c = cmini.current
        const g = c?.getContext('2d')
        const cfg = mapCfg.current
        if (!isCity || !c || !g || !cfg.on) return
        const S = c.width, cx = S / 2, rad = S / 2 - 3, R = MAP_RANGES[cfg.r], k = rad / R
        // Auf anderen Planeten (und der Raumstation) zeigt die Karte den Planeten um die Figur
        const issT = targetById('iss')!
        const pmT = foot ? (planetAt(foot.x, foot.y, foot.z) ?? (Math.hypot(foot.x - issT.x, foot.z - issT.z) < (issT.walkR ?? 30) + 10 && Math.abs(foot.y - issT.y) < 40 ? issT : undefined)) : undefined
        const me = foot ?? car
        const ch = Math.cos(me.h), sh = Math.sin(me.h)
        mapPos.current = { x: me.x, z: me.z, h: me.h }
        // Welt (x, z) -> Karte: rechts = (−cos h, sin h), oben = Fahrtrichtung (sin h, cos h)
        const sx = (x: number, z: number) => cx + k * (-ch * (x - me.x) + sh * (z - me.z))
        const sy = (x: number, z: number) => cx - k * (sh * (x - me.x) + ch * (z - me.z))
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.clearRect(0, 0, S, S)
        g.save()
        g.beginPath(); g.arc(cx, cx, rad, 0, 7); g.clip()
        g.fillStyle = '#1f2937'; g.fillRect(0, 0, S, S)
        g.setTransform(-k * ch, -k * sh, k * sh, -k * ch, cx + k * (ch * me.x - sh * me.z), cx + k * (sh * me.x + ch * me.z))
        if (pmT) {
          // Planetenkarte: Planetenfarbe als Grund, Platte als Scheibe, Landeplatz, Proben und Rover
          const pl = PLANETS.find((q) => q.id === pmT.planet)
          const col = pmT.id === 'iss' ? 0x1e40af : pl?.color ?? 0x888888
          g.fillStyle = '#' + col.toString(16).padStart(6, '0'); g.fillRect(pmT.x - 2000, pmT.z - 2000, 4000, 4000)
          const wr = pmT.walkR ?? 30
          g.fillStyle = pmT.id === 'iss' ? '#94a3b8' : '#00000040'; g.beginPath(); g.arc(pmT.x, pmT.z, wr, 0, 7); g.fill()
          g.strokeStyle = pmT.id === 'iss' ? '#facc15' : '#38bdf8'; g.lineWidth = Math.max(3, 2 / k); g.stroke()
          g.fillStyle = '#94a3b8'; g.beginPath(); g.arc(pmT.x, pmT.z, 16, 0, 7); g.fill()
          g.strokeStyle = '#facc15'; g.lineWidth = Math.max(2, 1.5 / k); g.beginPath(); g.arc(pmT.x, pmT.z, 10, 0, 7); g.stroke()
          if (pmT.id !== 'iss') {
            RESEARCH.forEach((_, i) => { const rp = researchPos(i, pmT.id); g.fillStyle = rkFound.has(`${pmT.id}:${i}`) ? '#22c55e' : '#f59e0b'; g.beginPath(); g.arc(rp.x, rp.z, Math.max(5, 4 / k), 0, 7); g.fill() })
            const rvp = spaceFx?.rovers[pmT.id]?.position; if (rvp) { g.fillStyle = '#f1f5f9'; g.fillRect(rvp.x - Math.max(4, 3 / k), rvp.z - Math.max(4, 3 / k), Math.max(8, 6 / k), Math.max(8, 6 / k)) }
          }
        } else {
        paintWorld(g, k)
        // Tunnel-Einfahrten (Garagen): auffällige orange Punkte mit weißem Rand und Pfeil in Fahrtrichtung nach unten
        const gr = Math.max(14, 7 / k)
        for (const ga of GARAGES) {
          g.fillStyle = '#f97316'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(3, 2 / k)
          g.beginPath(); g.arc(ga.door.x, ga.door.z, gr, 0, 7); g.fill(); g.stroke()
          const dx = ga.inn.x - ga.out.x, dz = ga.inn.z - ga.out.z, dl = Math.hypot(dx, dz)
          g.strokeStyle = '#fff'; g.lineWidth = Math.max(3, 2 / k); g.beginPath()
          g.moveTo(ga.door.x - (dx / dl) * gr * 0.5, ga.door.z - (dz / dl) * gr * 0.5); g.lineTo(ga.door.x + (dx / dl) * gr * 0.5, ga.door.z + (dz / dl) * gr * 0.5); g.stroke()
        }
        }
        g.setTransform(1, 0, 0, 1, 0, 0)
        if (!pmT) paintStreets(g, k, (x, z) => [sx(x, z), sy(x, z)], S, S)
        // Punkte: innerhalb des Kreises an der Stelle, sonst klein am Rand
        const dot = (x: number, z: number, col: string, r: number) => {
          let px = sx(x, z), py = sy(x, z)
          const dx = px - cx, dy = py - cx, dl = Math.hypot(dx, dy)
          let rr = r
          if (dl > rad - 4) { px = cx + (dx / dl) * (rad - 4); py = cx + (dy / dl) * (rad - 4); rr = Math.max(2, r * 0.6) }
          g.fillStyle = '#000'; g.beginPath(); g.arc(px, py, rr + 1.2, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(px, py, rr, 0, 7); g.fill()
        }
        for (const p of pmT ? [] : PLACES) {
          let px = sx(p.x, p.z), py = sy(p.x, p.z); const dx = px - cx, dy = py - cx, dl = Math.hypot(dx, dy), far = dl > rad - 22
          if (far && dl * (1 / k) > 1500) continue
          if (far) { px = cx + (dx / dl) * (rad - 22); py = cx + (dy / dl) * (rad - 22) }
          g.font = `bold ${far ? 9 : 11}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeText(p.name, px, py); g.fillStyle = p.name === 'Schule' ? '#fcd34d' : '#fff'; g.fillText(p.name, px, py)
        }
        for (const p of pmT ? [] : pois()) {
          let px = sx(p.x, p.z), py = sy(p.x, p.z)
          const dx = px - cx, dy = py - cx, dl = Math.hypot(dx, dy)
          if (dl > rad - 8) { px = cx + (dx / dl) * (rad - 8); py = cx + (dy / dl) * (rad - 8) }
          g.fillStyle = '#000'; g.beginPath(); g.arc(px, py, 8, 0, 7); g.fill()
          g.fillStyle = POI_COLOR[p.kind]; g.beginPath(); g.arc(px, py, 6.5, 0, 7); g.fill()
          g.fillStyle = '#0f172a'; g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(POI_LETTER[p.kind], px, py + 0.5)
        }
        { const nv = navPt.current; if (nv) { let px = sx(nv.x, nv.z), py = sy(nv.x, nv.z); const dx = px - cx, dy = py - cx, dl = Math.hypot(dx, dy); if (dl > rad - 10) { px = cx + (dx / dl) * (rad - 10); py = cx + (dy / dl) * (rad - 10) }
          g.strokeStyle = '#000'; g.lineWidth = 4; g.beginPath(); g.moveTo(px, py); g.lineTo(px, py - 16); g.stroke(); g.strokeStyle = '#38bdf8'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#38bdf8'; g.beginPath(); g.moveTo(px, py - 16); g.lineTo(px + 10, py - 12); g.lineTo(px, py - 8); g.closePath(); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1; g.stroke() } }
        const nowT = performance.now()
        for (const b of botList) dot(b.car.x, b.car.z, b.color, 3)
        if (!pmT) { const qt = questTarget(), t0 = placeOf('toni'); if (qt) dot(qt.x, qt.z, '#fde047', Math.floor(nowT / 400) % 2 ? 7 : 5.5); else if (!quest) dot(t0.x, t0.z, '#fde047', 4.5) }
        if (!pmT) { const h = HEHLER.garage; dot(h.x, h.z, hotCar || csN ? (Math.floor(nowT / 400) % 2 ? '#fde047' : '#b45309') : '#b45309', hotCar || csN ? 7 : 4.5); const L = goldCoins(), all = gold.got.size >= 150; L.forEach((c, i) => { if (!gold.got.has(i) && (all || Math.hypot(c.x - me.x, c.z - me.z) < 55)) dot(c.x, c.z, '#ffd23f', 2.6) }) }
        if (!pmT && cvLive()) { const q = cvPose(0); dot(q.x, q.z, '#facc15', Math.floor(nowT / 500) % 2 ? 6.5 : 5) }
        if (kmission) dot(kmission.x, kmission.z, Math.floor(nowT / 400) % 2 ? '#ff2d2d' : '#ffffff', 6.5)
        if (routeTgt && routePts.length > 1) { // Weg zum Ziel
          g.beginPath(); routePts.forEach(([x, z], i) => { const a = sx(i ? x : me.x, i ? z : me.z), b = sy(i ? x : me.x, i ? z : me.z); if (i) g.lineTo(a, b); else g.moveTo(a, b) }); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#0c4a6e'; g.lineWidth = 6; g.stroke(); g.strokeStyle = '#38bdf8'; g.lineWidth = 3.5; g.stroke()
        }
        if (hunted()) { // Suchgebiet der Polizei um den letzten bekannten Ort
          const a = sx(wanted.x, wanted.z), b = sy(wanted.x, wanted.z), e = Math.hypot(sx(wanted.x + 100, wanted.z) - a, sy(wanted.x + 100, wanted.z) - b) / 100
          g.beginPath(); g.arc(a, b, searchRadius(stars) * e, 0, 7); g.fillStyle = wantSeen ? 'rgba(239,68,68,.22)' : 'rgba(59,130,246,.22)'; g.fill(); g.strokeStyle = wantSeen ? '#ef4444' : '#60a5fa'; g.lineWidth = 1.5; g.stroke()
        }
        for (const b of pbots) dot(b.car.x, b.car.z, Math.floor(nowT / 300) % 2 && hunted() ? '#ef4444' : '#3b82f6', 3.5)
        for (const r of remotes.values()) if (nowT - r.seen < (r.ro === 'b' ? 9000 : 4000) && !r.id.startsWith('pk-') && !r.id.endsWith('w')) {
          const isPl = !r.id.startsWith('pb-') && !r.id.startsWith('sw-') && r.kind !== 'swatman'
          if (r.ro === 'b') dot(r.x, r.z, chase?.got.has(r.id) ? '#6b7280' : '#ef4444', 5.5)
          else if (isPl && (!r.hd || adminRef.current)) dot(r.x, r.z, r.hd ? '#a78bfa' : r.id.startsWith('bot-') ? r.color : playerColor(r.id, r.ad), 4)
          else if (!isPl && !r.hd) dot(r.x, r.z, r.color, 3.5)
          if (isPl && (!r.hd || adminRef.current)) { let px = sx(r.x, r.z), py = sy(r.x, r.z); const dx = px - cx, dy = py - cx, dl = Math.hypot(dx, dy); if (dl < rad - 24) { g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeText(r.name, px, py - 6); g.fillStyle = '#fff'; g.fillText(r.name, px, py - 6) } }
        }
        // Bot-Häuser (in der Farbe des Bots) und eigene Häuser auf der Karte
        const label = (t: string, px: number, py: number) => { g.lineWidth = 3; g.strokeStyle = '#000'; g.font = 'bold 8px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.strokeText(t, px, py - 7); g.fillStyle = '#fff'; g.fillText(t, px, py - 7) }
        for (const bh of botHs) { const hb = houseById(bh.bld); if (!hb) continue; const px = sx(hb.x, hb.z), py = sy(hb.x, hb.z), dl = Math.hypot(px - cx, py - cx); if (dl > rad - 6) continue; g.fillStyle = '#000'; g.fillRect(px - 6, py - 6, 12, 12); g.fillStyle = bh.col; g.fillRect(px - 4.5, py - 4.5, 9, 9); g.fillStyle = '#0f172a'; g.font = 'bold 8px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', px, py + 0.5); label(bh.name, px, py) }
        for (const oh of otherHs) { const hb = houseById(oh.bld); if (!hb) continue; const px = sx(hb.x, hb.z), py = sy(hb.x, hb.z), dl = Math.hypot(px - cx, py - cx); if (dl > rad - 6) continue; g.fillStyle = '#000'; g.fillRect(px - 6, py - 6, 12, 12); g.fillStyle = oh.ownerId ? playerColor(oh.ownerId, false) : '#94a3b8'; g.fillRect(px - 4.5, py - 4.5, 9, 9); g.fillStyle = '#0f172a'; g.font = 'bold 8px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', px, py + 0.5); if (oh.owner) label(oh.owner, px, py) }
        for (const h of houses) { const hb = houseById(h.bld); if (!hb) continue; const px = sx(hb.x, hb.z), py = sy(hb.x, hb.z), dl = Math.hypot(px - cx, py - cx); if (dl > rad - 6) continue; g.fillStyle = '#000'; g.fillRect(px - 6, py - 6, 12, 12); g.fillStyle = '#facc15'; g.fillRect(px - 4.5, py - 4.5, 9, 9); g.fillStyle = '#0f172a'; g.font = 'bold 8px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', px, py + 0.5); label('Mein Haus', px, py) }
        g.restore()
        // Rand und Nordmarke
        g.strokeStyle = '#ffffffaa'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cx, rad, 0, 7); g.stroke()
        // Norden (+z): rechts-Anteil sh, oben-Anteil ch
        const nrx = sh, nry = -ch
        g.fillStyle = '#fff'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
        g.fillText('N', cx + nrx * (rad - 9), cx + nry * (rad - 9))
        // Ich: Pfeil nach oben
        const mine = myRole === 'bandit' ? (iCaught ? '#6b7280' : '#ef4444') : hiddenNow ? '#a78bfa' : playerColor(online?.userId ?? 'me', adminRef.current)
        g.fillStyle = '#000'; g.beginPath(); g.moveTo(cx, cx - 9); g.lineTo(cx + 6.5, cx + 6); g.lineTo(cx, cx + 2); g.lineTo(cx - 6.5, cx + 6); g.closePath(); g.fill()
        g.fillStyle = mine; g.beginPath(); g.moveTo(cx, cx - 7); g.lineTo(cx + 5, cx + 4.5); g.lineTo(cx, cx + 1.5); g.lineTo(cx - 5, cx + 4.5); g.closePath(); g.fill()
      }

      const total = laps * track.length
      const rankNow = () => {
        const all: Array<{ t: number; ft: number | null; me?: boolean }> = [{ t: car.total, ft: finishedMs, me: true }]
        for (const b of botList) all.push({ t: b.car.total, ft: b.finished })
        for (const r of remotes.values()) if (!r.id.startsWith('pk-') && !r.id.startsWith('pb-')) all.push({ t: r.total, ft: r.ft })
        all.sort((a, b) => (a.ft !== null && b.ft !== null ? a.ft - b.ft : a.ft !== null ? -1 : b.ft !== null ? 1 : b.t - a.t))
        return all.findIndex((a) => a.me) + 1
      }

      const hitAt = new WeakMap<object, number>()
      let fpsN = 0, fpsT0 = performance.now(), fpsNow = 0
      // Ein Fehler in einem Bild darf das Spiel nicht einfrieren: weitermachen und notfalls die Mitspieler kurz ausblenden, bei denen es hakt
      let schreiber: Fahrtenschreiber | null = null, letzterB: Bericht | null = null
      if (isCity) {
        schreiber = schreiberRef.current = new Fahrtenschreiber(APP_UPDATE, `${navigator.userAgent.replace(/Mozilla\/5.0 |\(KHTML, like Gecko\) /g, '').slice(0, 110)} · ${window.innerWidth}×${window.innerHeight} · ${gfxRef.current}`, () => { const q = foot ?? car, r1 = (v: number) => Math.round(v * 100) / 100; return { x: r1(q.x), y: r1(q.y ?? 0), z: r1(q.z), h: r1(q.h), lvl: q.lvl ?? 0, wie: foot ? `${planeOn ? 'fliegt' : foot.sw ? 'schwimmt' : 'Fuß'} ${gunNow() ?? ''} hp${Math.round(foot.hp)} v${r1(foot.sp)}` : `${eff.kind} v${r1(car.v)}`, fps: Math.round(fpsNow), msg: '' } }, (b) => setBericht(b))
        if (schreiber.vorher) setBericht(schreiber.vorher); cleanups.push(() => { schreiber?.ende(); schreiberRef.current = null })
        // Festgesteckt: heraus aus Grube, Stollen und Wänden auf die nächste Straße
        freiRef.current = () => { if (!foot) { say('Steig erst aus.'); return } if (jail || wanted.cuff) { say('Du bist gerade festgenommen.'); return } const f = foot, stadt = Math.abs(f.x) < 700 && Math.abs(f.z) < 700; let x = f.lvl === -4 || f.lvl === -3 ? (f.x < -900 ? f.x : 226) : stadt ? Math.round(f.x / CITY.pitch) * CITY.pitch : f.x, z = f.lvl === -4 || f.lvl === -3 ? (f.x < -900 ? f.z : 1416) : f.z; if (!stadt && (f.lvl ?? 0) === 0) for (let a = 0; a < 24; a++) { const e = 2 + a * 0.6, X = f.x + Math.sin(a * 2.4) * e, Z = f.z + Math.cos(a * 2.4) * e; if (!buildingAt(X, Z) && !inWater(X, Z)) { x = X; z = Z; break } } foot = { ...newWalker(x, z, f.h, f.x < -900 && f.lvl === -3 ? f.y : hillH(x, z) + 0.3), hp: f.hp, lvl: f.x < -900 ? f.lvl : 0 }; pannen = 0; say('Du bist wieder frei.') }
      }
      let pannen = 0, panneEl: HTMLElement | null = null; cleanups.push(() => panneEl?.remove()); const panneText = new Set<string>()
      const panne = (e: unknown) => {
        const t = String((e as Error)?.message ?? e).slice(0, 160); if (!panneText.has(t) && panneText.size < 20) { panneText.add(t); console.error('Spielfehler', e) }
        const neuB = schreiber?.fehler(e); if (neuB) letzterB = neuB
        if (++pannen === 8) { for (const r of remotes.values()) { if (r.mesh) scene.remove(r.mesh); r.mesh = undefined; remoteZu.set(r.id, performance.now() + 20000) } remotes.clear(); say(`Spielfehler: ${t}. Mitspieler sind für 20 Sekunden ausgeblendet.`) }
        // Hängt es weiter, stehen Figuren vielleicht genau an einer Stelle, die eine Rechnung nicht verträgt: alle ein Stück versetzen, danach die Polizei nach Hause schicken
        if (pannen % 15 === 0 && pannen <= 90) { const r = () => (Math.random() - 0.5) * 0.5; if (foot) foot = { ...foot, x: foot.x + r(), z: foot.z + r() }; for (const pb of pbots) { if (pb.w) pb.w = { ...pb.w, x: pb.w.x + r(), z: pb.w.z + r() }; for (const mn of pb.men ?? []) mn.w = { ...mn.w, x: mn.w.x + r(), z: mn.w.z + r() } } }
        // Die normale Anzeige kommt im Bild erst nach der Fehlerstelle dran, deshalb steht der Text hier direkt in der Seite
        if (pannen === 8 && letzterB) setBericht(letzterB); else if (pannen === 8 && !panneEl) { panneEl = document.createElement('div'); panneEl.setAttribute('role', 'status'); panneEl.style.cssText = 'position:absolute;left:50%;top:22%;transform:translateX(-50%);z-index:60;max-width:80%;padding:8px 14px;border-radius:12px;background:rgba(127,29,29,.92);color:#fff;font:600 13px system-ui;text-align:center'; panneEl.textContent = `Spielfehler: ${t}. Das Spiel versucht, sich zu befreien. `; renderer.domElement.parentElement?.appendChild(panneEl); window.setTimeout(() => { panneEl?.remove(); panneEl = null }, 12000) }
        if (!covered.current) try { renderer.render(scene, camera) } catch { /* dann eben kein Bild */ }
      }
      const loop = () => { raf = requestAnimationFrame(loop); try { bild(); pannen = 0 } catch (e) { panne(e) } }
      const bild = () => {
        const now = performance.now(); schreiber?.bild(now)
        levelAir = isCity // ein Rennen in einem Fenster der Stadt stellt diese Weiche um
        // Fenster offen: Die Stadt läuft sparsam weiter (Verbindung, Mitspieler), gezeichnet wird nichts. Neben dem Handy sieht man sie mit etwa 30 Bildern je Sekunde.
        if (hubOn.current && now - prev < (phoneLive.current ? 30 : 110)) return
        const now0 = performance.now(), rawDt = (now - prev) / 1000, dt = Math.min(0.05, rawDt)
        prev = now
        fpsN++; if (now - fpsT0 >= 500) { fpsNow = (fpsN * 1000) / (now - fpsT0); if (fpsOnRef.current) setFpsVal(Math.round((fpsN * 1000) / (now - fpsT0))); fpsN = 0; fpsT0 = now }
        const go = now >= startAt
        const raceMs = Math.max(0, now - startAt)
        tickTraeger(); tickBlasts(dt)

        if (resetReq.current) {
          resetReq.current = false
          if (isFree) {
            // Offene Spielfelder: Reparatur auf der Stelle (Auto bleibt stehen, wo es ist), danach Wartezeit bis zur nächsten
            const kit = !foot && !ride && toolsRef.current.reparatur > 0 && car.dmg > 0 && car.dmg < 100 && now - lastRepair < REPAIR_CD_MS
            if (kit) { addTool('reparatur', -1); sfx('reload'); car = { ...car, dmg: 0, hit: 0 }; say(`Reparatur-Set benutzt, noch ${toolsRef.current.reparatur}.`) }
            else if (car.dmg >= 100 || now - lastRepair >= REPAIR_CD_MS) {
              lastRepair = now
              car = { ...car, v: 0, steer: 0, slip: 0, dmg: 0, hold: 3, hit: 0 }
            }
          } else {
            const p = pointAt(track, track.s[car.idx], 0)
            // Zurücksetzen = Werkstatt: Auto wird repariert, steht aber 3 Sekunden
            car = { ...car, x: p.x, z: p.z, h: Math.atan2(p.hx, p.hz), v: 0, steer: 0, slip: 0, dmg: 0, hold: go ? 3 : 0, hit: 0 }
          }
        }
        hiddenNow = isCity && (safe.garage || (!myRole && (hiddenRef.current || inPark(car.x, car.z))))
        if (chase && !chase.over && online) {
          const nowT = performance.now()
          // Positionen der noch freien Banditen
          const bands: Array<{ id: string; x: number; z: number; lvl: number; fly: number; y?: number; wk?: boolean }> = []
          for (const bid of chase.bandits) {
            if (chase.got.has(bid)) continue
            if (bid === online.userId) { if (!noStar()) bands.push({ id: bid, x: car.x, z: car.z, lvl: car.lvl ?? 0, fly: car.fly, y: car.y, wk: !!foot }); continue }
            const br = remotes.get(bid)
            if (br && !br.ns && nowT - br.seen < 6000) bands.push({ id: bid, x: br.x, z: br.z, lvl: br.lv ?? 0, fly: br.fl, y: br.yy, wk: br.wk })
          }
          for (const pb of pbots) {
            if (bands.length && go) {
              let tg = bands[0]
              for (const bd of bands) if (Math.hypot(bd.x - pb.car.x, bd.z - pb.car.z) < Math.hypot(tg.x - pb.car.x, tg.z - pb.car.z)) tg = bd
              // außer Sicht: die Polizei weiß nicht, wo man ist, und sucht das Gebiet ab
              if (tg.id === online.userId && hunted() && wanted.searching) { let n = 0; for (let k = 0; k < pb.id.length; k++) n = (n * 31 + pb.id.charCodeAt(k)) % 97; const sp = wanted.searchPoint(n, nowT, stars); tg = { ...tg, id: '?', x: sp.x, z: sp.z, y: 0, lvl: 0, wk: false } }
              if (pb.go && nowT < pb.go) { pb.car = stepCar(pb.car, idleIn, dt, track, pb.st, true); continue }
              // Bankraub: Wagen halten vor der Bank, die Polizisten steigen aus und gehen langsam in Stellung – hinein erst, wenn Beute genommen wurde
              if (bankP && bankHold(tg)) {
                let n = 0; for (let k = 0; k < pb.id.length; k++) n = (n * 31 + pb.id.charCodeAt(k)) % 97
                const slot = pbots.indexOf(pb) % 7, gx = bankP.b.x - 42 + slot * 6.4, gz = bankP.b.z - 57
                if (pb.kind === 'heli') { pb.fcd = 2; heliAI(pb, { id: '?', x: bankP.b.x, z: bankP.b.z, y: 16 }, dt); continue }
                const post = (w: Walker, k: number): Walker => {
                  const px = bankP.b.x - 40 + (k % 11) * 4, pz = bankP.b.z - bankP.b.d / 2 - 14 - (k % 3) * 3.2, d = Math.hypot(px - w.x, pz - w.z), nv = d > 1.2 ? navFoot(`h${pb.id}${k}`, { x: w.x, z: w.z, y: w.y }, { x: px, z: pz, y: 0 }) : { x: bankP.x, z: bankP.z }
                  const dh = wrapA(Math.atan2(nv.x - w.x, nv.z - w.z) - w.h); return stepWalker({ ...w, h: w.h + dh * Math.min(1, dt * 6) }, { fwd: d > 1.2 && Math.abs(dh) < 1.2, back: false, left: false, right: false, run: false }, dt)
                }
                if (pb.w || pb.men?.length) { if (pb.w) pb.w = post(pb.w, n % 11); (pb.men ?? []).forEach((mn, k) => { mn.w = post(mn.w, k + n) }); if (!pb.carGone) pb.car = stepCar(pb.car, idleIn, dt, track, pb.st, true); continue }
                const dg = Math.hypot(gx - pb.car.x, gz - pb.car.z), front = bankP.b.z - 85, onLot = pb.car.z < bankP.b.z - 40 && Math.abs(pb.car.x - bankP.b.x + 25) < 26, wpB = onLot || (pb.car.z < front + 14 && Math.abs(pb.car.x - gx) < 10) ? { x: gx, z: gz } : pb.car.z < front + 14 && Math.abs(pb.car.x - bankP.b.x) < 75 ? { x: gx, z: front } : { x: bankP.b.x + (pb.car.x > bankP.b.x ? 60 : -60), z: front } // erst zur Kreuzung vor der Bank, dann auf den Parkplatz
                if (!pb.carGone && (dg < 9 || (dg < 30 && Math.abs(pb.car.v) < 3)) && pb.kind !== 'tank') { if (pb.car.v > 3) { pb.car = stepCar(pb.car, { ...idleIn, brake: true }, dt, track, pb.st, true); continue } if (pb.swat) deploySwat(pb); else { pb.w = exitFromCar({ ...pb.car, wid: pb.st.wid }, 1); pb.wm = rs.makeWalker('#1d4ed8', '#0f172a', pb.name, undefined, 'polizei'); addBaton(THREE, pb.wm); scene.add(pb.wm) } continue }
                if (pb.carGone || (pb.kind === 'tank' && dg < 40)) { pb.car = stepCar(pb.car, idleIn, dt, track, pb.st, true); continue }
                for (let rep = 0; rep < (dg > 160 ? 2 : 1); rep++) { const d = copDrive(pb.car, wpB, pb.mem, dt, hind, pb); if (d.reset) pb.car = { ...pb.car, x: d.reset.x, z: d.reset.z, h: d.reset.h, v: 0, steer: 0, slip: 0, dmg: 0, hold: 0, lvl: 0, y: 0 }; if (d.repair) pb.car = { ...pb.car, dmg: 0, hold: 0 }; pb.car = stepCar(pb.car, { ...d.inp, gas: d.inp.gas && pb.car.v < (dg < 45 ? 9 : dg < 110 ? 18 : 32), brake: d.inp.brake || (dg < 45 && pb.car.v > 13), fly: false, chase: true }, dt, track, pb.st, true) }
                continue
              }
              if (board?.mesh === pb.mesh) { pb.car = stepCar(pb.car, { ...idleIn, brake: Math.abs(pb.car.v) > 0.3 }, dt, track, pb.st, true); continue } // jemand klettert gerade hinauf
              if (pb.sn) { sniperAI(pb, tg, dt); continue }
              if (pb.kind === 'heli') { heliAI(pb, tg, dt); continue }
              if (pb.swat && pb.men?.length) { swatMen(pb, tg, dt); pb.car = stepCar(pb.car, idleIn, dt, track, pb.st, true); continue }
              if (pb.w) {
                // Polizist zu Fuß: läuft zum Bandit (wenn der zu Fuß ist oder das Auto weg ist), sonst zurück zu seinem Auto
                const onFoot = !!tg.wk || !!pb.carGone
                // Absprache: Deckungs-Schützen halten ~12 m Abstand und schießen, die Nahkämpfer umkreisen das Ziel aus anderem Winkel (jeder hat seinen eigenen Winkel – kein Haufen)
                let hs = 0; for (let k = 0; k < pb.id.length; k++) hs = (hs * 31 + pb.id.charCodeAt(k)) % 1009
                const footCops = pbots.flatMap((q) => (q.w ? [q.w] : [])), cov = rankOf(pb.w, footCops, tg) >= COP_RUSH, ang = (hs / 1009) * Math.PI * 2
                const dT = Math.hypot(tg.x - pb.w.x, tg.z - pb.w.z), seesT = onFoot && dT < 30 && clearLine(pb.w.x, pb.w.z, tg.x, tg.z) && !shotBlocked(pb.w.x, pb.w.y + 1.3, pb.w.z, tg.x, (tg.y ?? 0) + 1, tg.z)
                const ringR = cov ? 9 : dT > 14 ? 6 : 0
                const [rx, rz] = bkUnter(tg.x, tg.z, tg.y ?? 0) ? [tg.x, tg.z] : ringAt(tg.x, tg.z, ang, ringR), tx = onFoot ? rx : pb.car.x, tz = onFoot ? rz : pb.car.z
                const fireC = seesT && dT > 4.5, nearT = onFoot && dT < COP_GAP + 0.3 && Math.abs((tg.y ?? 0) - pb.w.y) < 2.5, holdC = cov && seesT && dT < 14, calmIn = !!chase.heist && !!bankP && buildingAt(pb.w.x, pb.w.z) === bankP.b // in der Bank rücken sie im Schritt vor und treffen schlechter
                const nv = navFoot(pb.id, { x: pb.w.x, z: pb.w.z, y: pb.w.y }, { x: tx, z: tz, y: onFoot ? tg.y : pb.car.y }); let dh = Math.atan2(holdC || nearT ? tg.x - pb.w.x : nv.x - pb.w.x, holdC || nearT ? tg.z - pb.w.z : nv.z - pb.w.z) - pb.w.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2
                pb.w = stepWalker(holdC ? { ...pb.w, h: pb.w.h + dh * Math.min(1, dt * 8) } : pb.w, { pace: COP_PACE, fwd: !holdC && !nearT && Math.abs(dh) < 1.3, back: false, left: !holdC && dh > 0.12, right: !holdC && dh < -0.12, run: !calmIn }, dt)
                if (onFoot && !seesT) pb.scd = bauFeuer(pb.id, pb.w, tg, (pb.scd ?? 1) - dt)
                if (holdC || fireC) {
                  pb.scd = (pb.scd ?? 1) - dt * (holdC ? 1 : 0.7)
                  if (pb.scd <= 0) {
                    pb.scd = (calmIn ? 2 : 1.2) + Math.random() * 0.8
                    const hit = Math.random() < (calmIn ? 0.3 : holdC ? 0.5 : 0.3) // im Laufen trifft er schlechter
                    tracer(pb.w.x, pb.w.y + 1.3, pb.w.z, tg.x + (hit ? 0 : (Math.random() - 0.5) * 3), (tg.y ?? 0) + 1.1, tg.z + (hit ? 0 : (Math.random() - 0.5) * 3))
                    if (hit) { if (tg.id === online.userId) hurtByShot(4, true); else if (ready) void ch?.send({ type: 'broadcast', event: 'sd', payload: { to: tg.id, d: 4, k: 'f' } }).catch(() => undefined) }
                  }
                }
                if (!onFoot && Math.hypot(tx - pb.w.x, tz - pb.w.z) < 2.8) { pb.w = undefined; if (pb.wm) { scene.remove(pb.wm); pb.wm = undefined } }
                pb.pcd = (pb.pcd ?? 0) - dt
                if (pb.w && onFoot && Math.hypot(tg.x - pb.w.x, tg.z - pb.w.z) < COP_GAP + 0.5 && pb.w.stun <= 0 && Math.abs((tg.y ?? 0) - pb.w.y) < 2.5 && pb.pcd <= 0) {
                  // Polizist schlägt zu (der Bandit stirbt erst durch Lebenspunkte)
                  pb.pcd = 0.8; pb.pa = nowT
                  const sx = Math.sin(pb.w.h), sz = Math.cos(pb.w.h)
                  if (tg.id === online.userId) { if (foot && !inBunkerNow()) { foot = { ...foot, vx: foot.vx + sx * 8, vz: foot.vz + sz * 8, hp: Math.max(0, foot.hp - 10 * hpCfg.armor), stun: ruck(foot.stun, 0.45) }; lastRegenHit = nowT; noteHurt('sonst', `${pb.id}w`); say('Ein Polizist schlägt dich!') } }
                  else if (ready) void ch?.send({ type: 'broadcast', event: 'pn', payload: { to: tg.id, dx: sx, dz: sz, d: 10 } }).catch(() => undefined)
                }
                if (!pb.carGone) pb.car = stepCar(pb.car, idleIn, dt, track, pb.st, true)
                continue
              }
              if (pb.carGone) continue
              const dF = Math.hypot(tg.x - pb.car.x, tg.z - pb.car.z)
              // Verfolgter ist zu Fuß: rechtzeitig bremsen (nie überfahren), aussteigen und schießen
              if (tg.wk && pb.kind !== 'tank' && (Math.abs((tg.y ?? 0) - (pb.car.y ?? 0)) < 6 || !!bkUnter(tg.x, tg.z, tg.y ?? 0)) && pb.car.v >= 5 && dF < stopDist(pb.car.v)) { pb.car = stepCar(pb.car, { ...idleIn, brake: true, chase: true }, dt, track, pb.st, true); continue }
              if (tg.wk && pb.car.v < 5.5 && pb.kind !== 'tank' && dF < 30) {
                if (pb.swat) { deploySwat(pb); continue }
                pb.w = exitFromCar({ ...pb.car, wid: pb.st.wid }, 1)
                pb.wm = rs.makeWalker('#1d4ed8', '#0f172a', pb.name, undefined, 'polizei'); addBaton(THREE, pb.wm); scene.add(pb.wm)
                continue
              }
              pb.mem.off ??= Math.random() * 4 - 1.5; pb.mem.sicht = Math.hypot(pb.car.x - camera.position.x, pb.car.z - camera.position.z) < 130 && npcSeen(pb)
              const d = copDrive(pb.car, tg, pb.mem, dt, hind, pb)
              // nicht in Kollegen oder den Verkehr vor sich fahren
              if (pb.kind !== 'tank' && !(pb.mem.back! > 0)) { const lim = packLimit(pb.car, [...pbots.filter((q) => q !== pb && !q.carGone && (q.car.y ?? 0) < 4).map((q) => q.car), ...npcs.map((q) => q.car), ...patrols.filter((q) => q.sleep <= 0).map((q) => q.car)], 2.1); if (pb.car.v > lim) d.inp = { ...d.inp, gas: false, brake: d.inp.brake || pb.car.v > Math.max(0, lim) + 5 } }
              if (d.reset) pb.car = { ...pb.car, x: d.reset.x, z: d.reset.z, h: d.reset.h, v: 0, steer: 0, slip: 0, dmg: 0, hold: 0, lvl: 0, y: 0 }
              if (d.repair) pb.car = { ...pb.car, dmg: 0, hold: 0 }
              // Bots fliegen hoch, wenn der Bandit höher ist, und lassen sich sinken, wenn er tiefer ist
              // Ziel im Parkhaus: außen nahe dran hochfliegen (aufs Dach), über dem Parkhaus sinken lassen und die Rampen hinunterfahren
              const botIn = inParkXZ(pb.car.x, pb.car.z, 0)
              const want = inParkXZ(tg.x, tg.z, 8) ? !botIn && inParkXZ(pb.car.x, pb.car.z, 45) : (tg.y ?? 0) > (pb.car.y ?? 0) + 2.5 && !botIn && !(tg.wk && bkUnter(tg.x, tg.z, tg.y ?? 0))
              const farC = Math.hypot(tg.x - pb.car.x, tg.z - pb.car.z) > 170
              pb.car = stepCar(pb.car, { ...d.inp, gas: d.inp.gas && !(farC && pb.car.v > 32), fly: want, chase: true }, dt, track, pb.st, true)
              if (farC && pb.kind !== 'tank') { const d2 = copDrive(pb.car, tg, pb.mem, dt, hind, pb); if (!d2.reset) pb.car = stepCar(pb.car, { ...d2.inp, gas: d2.inp.gas && pb.car.v < 32, fly: false, chase: true }, dt, track, pb.st, true) } // weit weg: Anfahrt doppelt so schnell
              if (pb.swat && !tg.wk && tg.id !== '?') swatTruckFire(pb, tg, dt)
              if (pb.kind === 'tank') { botTurret(pb, tg.id === '?' ? null : tg, dt); if (tg.id !== '?') tankFire(pb, tg, dt) }
            }
          }
          { // Abstand halten: zwei Meter zum Verfolgten und untereinander
            const all = pbots.flatMap((q) => [...(q.w ? [q.w] : []), ...(q.men ?? []).map((m) => m.w)]), free = (y: number) => (x: number, z: number) => !pushAt(x, z, x, z, y), me1 = bands.find((q) => q.id === online.userId && q.wk)
            const go2 = <W extends Walker>(w: W): W => keepGap(w, all.filter((o) => Math.abs(o.y - w.y) < 2), bands.find((q) => q.wk && Math.abs((q.y ?? 0) - w.y) < 2 && Math.hypot(q.x - w.x, q.z - w.z) < COP_GAP) ?? me1 ?? null, dt * 3.2, free(w.y))
            for (const pb of pbots) { if (pb.w) pb.w = go2(pb.w); for (const mn of pb.men ?? []) mn.w = go2(mn.w) }
          }
          if (chase && !chase.heist && !chase.extra && nowT - chase.t0 > CHASE_MAX_MS) finishChase('bandit', chase.from === online.userId)
        }
        const prevTotal = car.total
        const canDrive = go && finishedMs === null
        let input: Input = finishedMs === null ? inp.current : { gas: car.v < 25, brake: false, left: false, right: false }
        const assisting = assistRef.current && finishedMs === null && go
        if (assisting) {
          usedAssist = true
          const m = inp.current, ai = assistSteer(car, myStats, line), hand = m.left || m.right
          input = { left: hand ? m.left : ai.left, right: hand ? m.right : ai.right, gas: m.gas || m.brake ? m.gas : ai.gas, brake: m.gas || m.brake ? m.brake : ai.brake, fly: m.fly, drift: !hand, turn: ai.turn }
        }
        if (foot && !jack && !rear) platz = 0
        if (nurSitz()) input = { gas: false, brake: Math.abs(car.v) > 0.2, left: false, right: false }
        // Bei hohem Tempo in kleinen Teilschritten fahren (höchstens ~1,6 m pro Schritt) und nach jedem Schritt Zusammenstöße prüfen:
        // so rast man nicht durch andere Autos hindurch, und der Aufprall wird richtig erkannt.
        let bumped = false
        if (wreck > 0) {
          wreck -= dt
          if (wreck <= 0) respawnAfterDeath()
        } else if (!foot && !ride) {
        const nSub = Math.max(1, Math.min(240, Math.ceil(Math.abs(car.v) * dt / 1.6)))
        for (let k = 0; k < nSub; k++) {
          const heli0 = { x: car.x, z: car.z, y: car.y ?? 0 }
          if (eff.kind === 'heli') car = stepHeli(car, input, heliDown.current, dt / nSub, flugGrund)
          else {
            for (const pp of parkedPlanes) { // abgestellte Flugzeuge sind auch für Autos fest
              if (pp.kind === SHIP_KIND || Math.abs(pp.y - (car.y ?? 0)) > 5) continue
              const L = pp.kind === PLANE_BIT.airliner ? 18 : 6.5, W = pp.kind === PLANE_BIT.airliner ? 2.4 : 1.4, sh = Math.sin(pp.h), ch = Math.cos(pp.h), rx = car.x - pp.x, rz = car.z - pp.z, al = Math.max(-L, Math.min(L, rx * sh + rz * ch)), qx = rx - sh * al, qz = rz - ch * al, d = Math.hypot(qx, qz), R = W + myStats.wid / 2 + 0.4
              if (d < R && d > 0.01) car = { ...car, x: car.x + (qx / d) * (R - d), z: car.z + (qz / d) * (R - d), v: car.v * 0.6 }
            }
            if (eff.kind === 'tank' && Math.abs(car.v) < 3) { const tr = (input.left ? 1 : 0) - (input.right ? 1 : 0); if (tr) car = { ...car, h: car.h + tr * 1.25 * dt / nSub } }
            { const d0 = car.dmg, pxz = { x: car.x, z: car.z }; car = stepCar(car, chase && !chase.over ? { ...input, chase: true } : input, dt / nSub, track, zw.on && zweiOn() ? { ...myStats, top: myStats.top * 1.45, acc: myStats.acc * 2.6 } : myStats, go && !tuneOn, true); if (car.fly <= 0 && (car.y ?? 0) < 1) { const q = iceSlide(pxz, car, iceSt, dt / nSub); car = { ...car, x: q.x, z: q.z } }; if (car.dmg > d0 && !crashDmgOn(eff.kind)) car = { ...car, dmg: d0 } }
          }
          if (eff.kind === 'heli' && isCity) {
            // seitlich gegen ein Hochhaus: abprallen statt aufs Dach springen
            const y = car.y ?? 0; if (roofH(heli0.x, heli0.z) <= heli0.y + 0.6 && roofH(car.x, car.z) > heli0.y + 1.2) { if (Math.abs(car.v) > 14) { myHp -= Math.abs(car.v) * 0.5; say('Der Hubschrauber streift ein Haus!') } car = { ...car, x: heli0.x, z: heli0.z, y: Math.min(y, heli0.y + 0.5), v: car.v * -0.25 } }
          }
          if (isCity && car.fly <= 0 && eff.kind !== 'heli' && (car.y ?? 0) < 6 && Math.abs(car.v) > 0.6) car = { ...car, v: car.v - 9.8 * 0.8 * liftSlope(car.x, car.z, car.h) * (dt / nSub) } // Gefälle der Stadtstraßen
          if (car.fly > 0 || eff.kind === 'heli') continue
          if (isCity && (car.x < -830 || car.z < -820 || car.z > 730)) for (const tb of trainBoxes(Date.now())) if (Math.abs(tb.y - (car.y ?? 0)) < 3) { const c1 = crash(car, myStats, { x: tb.x, z: tb.z, h: tb.h, v: tb.v }, { len: tb.len, wid: tb.wid }, 1, DMG_MAX, 1); if (c1) { car = c1; if (Math.abs(tb.v) > 6) say('Vom Zug erfasst!') } }
          for (const b of botList) {
            const pre = car
            const sc = now - (hitAt.get(b) ?? -1e9) < 250 ? 0 : 1
            const c1 = crash(pre, myStats, { x: b.car.x, z: b.car.z, h: b.car.h, v: b.car.v }, b.st, 0.5, DMG_MAX, sc)
            if (!c1) continue
            car = c1; bumped = true
            // gleicher Aufprall für den Bot, aus dem Zustand VOR dem Wegschieben – so bekommen beide Schaden
            const c2 = crash(b.car, b.st, { x: pre.x, z: pre.z, h: pre.h, v: pre.v, slip: pre.slip }, myStats, 0.5, 85, sc)
            if (c2) b.car = c2
            if (sc) hitAt.set(b, now)
          }
          // Der Panzer ist zu schwer: Andere prallen ab und werden weggeschoben, er rollt weiter. Schuld (Sterne) hat er nur, wenn er selbst draufrollt.
          const tank = eff.kind === 'tank', hull: Obb = { x: car.x, z: car.z, h: car.h, hw: 1.85, hl: 3.7 }
          const rolls = (o: { x: number; z: number }) => Math.abs(car.v) > 2.5 && ((o.x - car.x) * Math.sin(car.h) + (o.z - car.z) * Math.cos(car.h)) * Math.sign(car.v) > 1.5
          const shove = (c: Car, st: CarStats): Car | null => { const q = crash(c, st, { x: car.x, z: car.z, h: car.h, v: car.v }, myStats, 1, 85, 0.5); return q && { ...q, v: q.v * 0.35 } }
          for (const pb of [...pbots]) {
            if (pb.carGone || (pb.car.lvl ?? 0) !== (car.lvl ?? 0) || Math.abs((pb.car.y ?? 0) - (car.y ?? 0)) > 2.5) continue
            if (tank && pb.kind !== 'tank') { if (rolls(pb.car) && obbDist(hull, pb.car.x, pb.car.z) < 2) { blowPbot(pb, false); if (stars < 3) addStar(1) } else { const q = shove(pb.car, pb.st); if (q) pb.car = q } continue }
            const pre = car
            const sc = now - (hitAt.get(pb) ?? -1e9) < 250 ? 0 : 1
            const c1 = crash(pre, myStats, { x: pb.car.x, z: pb.car.z, h: pb.car.h, v: pb.car.v }, pb.st, 0.5, DMG_MAX, sc)
            if (!c1) continue
            if (sc && !pb.swat && Math.abs(pre.v) > 10 && Math.abs(pre.v) > Math.abs(pb.car.v)) { callSwat(); addStar(1) }
            if (eff.kind === 'swat' && sc && Math.abs(pb.car.v) > Math.abs(pre.v)) swatHurt += Math.max(0, c1.dmg - pre.dmg) * 3
            car = c1; bumped = true
            const c2 = crash(pb.car, pb.st, { x: pre.x, z: pre.z, h: pre.h, v: pre.v, slip: pre.slip }, myStats, 0.5, 85, sc)
            if (c2) pb.car = c2
            if (sc) hitAt.set(pb, now)
          }
          for (const pt of patrols) {
            if (pt.sleep > 0 || (pt.car.lvl ?? 0) !== (car.lvl ?? 0) || Math.abs((pt.car.y ?? 0) - (car.y ?? 0)) > 2.5) continue
            if (tank) { const q = shove(pt.car, pt.st); if (q) { pt.car = q; if (rolls(pt.car)) ramPatrol(pt) } continue }
            const pre = car
            const c1 = crash(pre, myStats, { x: pt.car.x, z: pt.car.z, h: pt.car.h, v: pt.car.v }, pt.st, 0.5, DMG_MAX, 1)
            if (!c1) continue
            car = c1; bumped = true
            const c2 = crash(pt.car, pt.st, { x: pre.x, z: pre.z, h: pre.h, v: pre.v, slip: pre.slip }, myStats, 0.5, 85, 0)
            if (c2) pt.car = c2
            if (Math.abs(pre.v) > 3 && Math.abs(pre.v) > Math.abs(pt.car.v) && (eff.kind !== 'swat' || Math.abs(pre.v) > 8)) ramPatrol(pt)
          }
          for (const n of [...npcs]) {
            if ((car.lvl ?? 0) !== 0 || Math.abs((car.y ?? 0) - 0) > 2.5) continue
            const pre = car
            if (tank) { if (rolls(n.car) && obbDist(hull, n.car.x, n.car.z) < 2.2) blowNpc(n, 3); else { const q = shove(n.car, n.st); if (q) n.car = q } continue }
            const c1 = crash(pre, myStats, { x: n.car.x, z: n.car.z, h: n.car.h, v: n.car.v }, n.st, 0.5, DMG_MAX, 1)
            if (!c1) continue
            car = c1; bumped = true
            const c2 = crash(n.car, n.st, { x: pre.x, z: pre.z, h: pre.h, v: pre.v, slip: pre.slip }, myStats, 0.5, 85, 0.6)
            if (c2) n.car = c2
          }
          if ((car.y ?? 0) < 2.5) for (const q of einsatzWagen()) if (Math.abs(q.x - car.x) < 14 && Math.abs(q.z - car.z) < 14) { const c1 = crash(car, myStats, q, einSt[q.kind] ??= statsFor(q.kind, 100), 0.4, 60, 1); if (c1) { car = c1; bumped = true } }
          // Wracks sind schwer: Man prallt ab und schiebt sie nur ein Stück; ein Panzer räumt sie weg
          for (const q of wracks()) if (Math.abs(q.x - car.x) < 14 && Math.abs(q.z - car.z) < 14 && Math.abs((car.y ?? 0) - q.g) < 2.2) { const vor = car, c1 = crash(vor, myStats, q, einSt[q.kind] ??= statsFor(q.kind, 100), 0.8, 60, 1); if (!c1) continue; car = tank ? vor : c1; bumped = true; const s = Math.sign(vor.v || 1), k = Math.min(tank ? 0.6 : 0.16, Math.abs(vor.v) * dt * (tank ? 1.2 : 0.3)), nx = q.x + Math.sin(vor.h) * s * k, nz = q.z + Math.cos(vor.h) * s * k; if (!buildingAt(nx, nz)) { q.x = nx; q.z = nz } }
          if ((car.y ?? 0) < 2.5 && Math.abs(car.x - ARMY.cx) < 60 && Math.abs(car.z - ARMY.cz) < 60) ARMY.vehicles.forEach((v, i) => { if (armyGone.has(i)) return; const c1 = crash(car, myStats, { x: v.x, z: v.z, h: v.h, v: 0 }, armySt[v.kind] ??= statsFor(v.kind, 70), 0.5, 60, 1); if (c1) { car = c1; bumped = true } })
          // Geldtransporter und Begleitwagen: schwer, sie schieben mich weg; Rammen macht Schaden
          if ((car.lvl ?? 0) === 0 && (car.y ?? 0) < 2.5) for (const c of cvCars()) {
            const pre = car; if (Math.hypot(c.x - pre.x, c.z - pre.z) > 14) continue
            const c1 = crash(pre, myStats, c, PART_SIZE[c.p], 1, DMG_MAX, tank ? 0 : 0.6); if (!c1) continue
            car = c1; bumped = true
            const into = ((c.x - pre.x) * Math.sin(pre.h) + (c.z - pre.z) * Math.cos(pre.h)) * Math.sign(pre.v) > 0, k = now - (hitAt.get(cvKey) ?? -1e9)
            if (into && Math.abs(pre.v) > 7 && Math.abs(pre.v) > c.v * 0.8 && k > 500) { hitAt.set(cvKey, now); cvHit(c.p, Math.min(130, Math.abs(pre.v) * (tank ? 9 : 1.6))) }
          }
          for (const p of parked) {
            if (Math.abs((p.car.y ?? 0) - (car.y ?? 0)) > 2.6) continue
            if (tank && !isArmored(p.kind)) { const q = shove(p.car, p.st); if (q) p.car = q; continue }
            const c1 = crash(car, myStats, { x: p.car.x, z: p.car.z, h: p.car.h, v: p.car.v }, p.st, 0.5, 60, 1)
            if (!c1) continue
            const pre = car
            car = c1; bumped = true
            const c2 = crash(p.car, p.st, { x: pre.x, z: pre.z, h: pre.h, v: pre.v, slip: pre.slip }, myStats, 0.5, 60, 0)
            if (c2) p.car = c2
          }
          for (const r of remotes.values()) {
            if (r.wk || r.rd || (r.hd && !adminRef.current && r.ro !== 'b') || now - r.seen > (r.id.startsWith('pk-') ? 14000 : 3000) || r.fl > 0 || (r.lv ?? 0) !== (car.lvl ?? 0) || Math.abs((r.yy ?? 0) - (car.y ?? 0)) > 2) continue
            if (tank && r.kind !== 'tank') continue
            const age = Math.min(0.25, (now - r.seen) / 1000), rd = kindDims(r.kind)
            const sc = now - (hitAt.get(r) ?? -1e9) < 250 ? 0 : 1
            const c1 = crash(car, myStats, { x: r.x + Math.sin(r.h) * r.v * age, z: r.z + Math.cos(r.h) * r.v * age, h: r.h, v: r.v, slip: r.slip }, { len: rd.len + 0.5, wid: rd.wid + 0.4 }, r.kind === 'tank' && !tank ? 1 : 0.5, DMG_MAX, sc)
            if (c1) { car = c1; bumped = true; if (sc) hitAt.set(r, now) }
          }
        }
        if (!canDrive && go) car = { ...car, v: Math.min(car.v, 30) }
        lakeCarTick(dt)
        } else if (ride) {
          tickRide(dt)
        } else {
          tickFoot(dt, now)
          const f = foot as Walker | null
          if (f) car = { ...car, x: f.x, z: f.z, h: f.h, v: 0, steer: 0, slip: 0, y: f.y, vy: 0, fly: 0, lvl: f.lvl ?? 0, dmg: 0, hit: 0, bump: 0 }
        }
        // mein Auto überfährt Polizisten zu Fuß
        if (!foot && Math.abs(car.v) > 3) for (const pb of pbots) if (pb.w) { const r = carHit(pb.w, { x: car.x, z: car.z, h: car.h, v: car.v, len: myStats.len, wid: myStats.wid, y: car.y ?? 0 }); if (r) pb.w = r }
        if (shootKey.current && !foot && (swatArmed() || crew()) && ['tank', 'heli', 'swat'].includes(gk())) fireGun('swat', !heliGun())
        if (!foot && punchReq.current) { punchReq.current = false; if (driveArmed()) fireGun('pistol', false, true); else if (!ride || gunnerIn()) fireGun('swat', !heliGun()) }
        if (isCity) tickDriveBy(dt, now)
        tickQuad(dt, now)
        bunkerFrame(dt, now)
        tickExtras(dt, now)
        tickParked(dt)
        if (isCity && husks.length) for (const o of [...pbots.filter((q) => !q.carGone), ...patrols.filter((q) => q.sleep <= 0)]) for (const q of wracks()) if (Math.abs(q.x - o.car.x) < 10 && Math.abs(q.z - o.car.z) < 10) { const c1 = crash(o.car, o.st, q, einSt[q.kind] ??= statsFor(q.kind, 100), 1, 85, 0.3); if (c1) o.car = c1 }
        if (isCity) { copsApart(dt); glass.tick(now, dt) }

        // Bots
        for (const b of botList) {
          b.limit = packLimit(b.car, [car, ...botList.filter((o) => o !== b).map((o) => o.car)])
          const bi = go ? botInput(b, line, now / 1000) : { gas: false, brake: false, left: false, right: false }
          b.car = stepCar(b.car, bi, dt, track, b.st, go, false)
          if (b.finished === null && b.car.total >= total) b.finished = raceMs
        }
        // Zusammenstöße der Bots untereinander (Auto-gegen-Auto-Schaden gleich für beide)
        for (let i = 0; i < botList.length; i++) for (let j = i + 1; j < botList.length; j++) {
          const A = botList[i], B = botList[j]
          const sc = now - (hitAt.get(A) ?? -1e9) < 250 || now - (hitAt.get(B) ?? -1e9) < 250 ? 0 : 1
          const c1 = crash(A.car, A.st, { x: B.car.x, z: B.car.z, h: B.car.h, v: B.car.v }, B.st, 0.5, 85, sc)
          const c2 = crash(B.car, B.st, { x: A.car.x, z: A.car.z, h: A.car.h, v: A.car.v }, A.st, 0.5, 85, sc)
          if (c1) A.car = c1
          if (c2) B.car = c2
          if (sc && (c1 || c2)) { hitAt.set(A, now); hitAt.set(B, now) }
        }

        // Runden / Ziel
        const lapNow = Math.floor(car.total / track.length)
        if (go && lapNow > lastLap && finishedMs === null && lapNow >= 1) {
          const lt = raceMs - lapStart
          if (lt > 8000 && (raceBest === 0 || lt < raceBest)) raceBest = lt
          if (lt > 8000 && (bestLap === 0 || lt < bestLap)) { bestLap = lt; try { localStorage.setItem(lapKey(trackKey(def)), String(Math.round(lt))) } catch { /* ignorieren */ } }
          lapStart = raceMs; lastLap = lapNow
        }
        if (go && finishedMs === null && car.total >= total && prevTotal < total + 1) {
          finishedMs = Math.round(raceMs)
          finishCb.current?.(finishedMs + COUNT_MS)
          const st: RaceStanding[] = [{ name: me.name, ms: finishedMs, me: true }]
          for (const b of botList) st.push({ name: b.name, ms: b.finished })
          for (const r of remotes.values()) st.push({ name: r.name, ms: r.ft })
          setDone({ ms: finishedMs, best: bestLap, standings: st })
          if (me.id !== 'supercar' && !usedAssist) {
            const place = 1 + st.filter((x) => !x.me && x.ms !== null && x.ms < finishedMs!).length
            void raceReward(place, st.length, finishedMs, !!online).then((r) => { setReward({ coins: r.coins, capped: r.capped }); if (r.koins !== null) walletRef.current?.setBalance(r.koins) }).catch(() => undefined)
          }
          if (me.id && raceBest > 0 && !usedAssist) void raceSubmit(trackKey(def), me.id, Math.round(raceBest)).catch(() => undefined)
        }

        // Modelle
        const place = (m: import('three').Group, x: number, z: number, h: number, v: number, steer: number, dmg = 0, slip = 0, fly = 0, lv = 0, yy = 0, pitch = 0) => {
          rs.damageCar(m, dmg)
          { const u = m.userData as { dents?: number; wl?: number; wlSeen?: number; wheels?: import('three').Group[]; len?: number; wid?: number }, near = Math.hypot(x - camera.position.x, z - camera.position.z), d = dmg / 100
            if (u.dents && dmg < 5) undent(m); { const w = m.userData; if (w.loecher && dmg < 2 && (w.dmgHoch ?? 0) > 3) ohneLoecher(m); w.dmgHoch = dmg < 2 ? 0 : Math.max(dmg, w.dmgHoch ?? 0) }
            const wl = u.wl ?? 0; if (wl !== (u.wlSeen ?? 0)) { u.wlSeen = wl; for (const w of u.wheels ?? []) w.visible = !(wl & wheelBit(w.position.x, w.position.z)) }
            if (near < 190 && !m.userData.boat) {
              const sh = Math.sin(h), ch = Math.cos(h), L = u.len ?? 4.5, W = u.wid ?? 1.9
              if (d > 0.4) { const fx1 = x + sh * L * 0.36, fz1 = z + ch * L * 0.36, up = yy + 0.95; if (d > 0.85) boom.burn(fx1, up, fz1, 0.75, dt * 0.7); else if (Math.random() < dt * (4 + d * 14)) boom.smoke(fx1, up, fz1, 0.22 + d * 0.5, d < 0.6 ? 0.7 : 0.2) }
              if (Math.abs(slip) > 0.16 && Math.abs(v) > 9 && fly <= 0 && Math.random() < dt * 26) { const e = Math.random() < 0.5 ? -1 : 1; boom.smoke(x - sh * L * 0.34 + ch * e * W * 0.44, yy + 0.3, z - ch * L * 0.34 - sh * e * W * 0.44, 0.75, 1) }
              if (wl && Math.abs(v) > 3 && Math.random() < dt * 40) for (const w of u.wheels ?? []) if (!w.visible) boom.sparks(x + sh * w.position.z + ch * w.position.x, yy + 0.12, z + ch * w.position.z - sh * w.position.x, sh * v * 0.4, 1, ch * v * 0.4, 1)
            } }
          // am Hang: Nase und Seite folgen dem Gelände; beim Gasgeben hebt sich die Nase, beim Bremsen taucht sie ein
          const onGround = levelAir && lv === 0 && fly <= 0 && yy <= hillH(x, z) + 0.35, ud = m.userData as { pv?: number; sq?: number; ro2?: number }
          if (onGround && pitch === 0) pitch = -Math.atan(hillSlope(x, z, h))
          ud.sq = (ud.sq ?? 0) + (Math.max(-0.05, Math.min(0.05, ((v - (ud.pv ?? v)) / Math.max(dt, 0.004)) * 0.0045)) - (ud.sq ?? 0)) * Math.min(1, dt * 6); ud.pv = v; pitch -= ud.sq
          ud.ro2 = (ud.ro2 ?? 0) + ((onGround ? Math.atan(hillSlope(x, z, h + Math.PI / 2)) : 0) - (ud.ro2 ?? 0)) * Math.min(1, dt * 9)
          m.rotation.order = 'YXZ'; m.position.set(x, carY({ fly, lvl: lv, x, z, y: yy }), z); m.rotation.y = h; m.rotation.x = pitch
          const wb = m.userData.wb as number | undefined
          if (wb) { const w = Math.max(0, -pitch - (onGround ? Math.atan(hillSlope(x, z, h)) : 0)); if (w > 0.02 && (yy <= camGround(x, z) + 0.6 || lv !== 0)) { const a = wb / 2, b = (Math.cos(w) - 1) * a; m.position.y += Math.sin(w) * a; m.position.x += Math.sin(h) * b; m.position.z += Math.cos(h) * b } const rideU = m.userData.crank ? (m.userData.stand = ((m.userData.stand as number | undefined) ?? 0) + ((Math.abs(v) > 10.5 || !onGround ? 1 : 0) - ((m.userData.stand as number | undefined) ?? 0)) * Math.min(1, dt * 6)) as number : 0; poseRider(m, w, rideU); const bl = m.userData.blob as import('three').Object3D | undefined; if (bl) bl.visible = w < 0.03 } // Wheelie: dreht sich um das Hinterrad
          if (m.userData.boat) { if (inWater(x, z)) m.position.y = waterLevel(x, z) + 0.02; m.position.y += 0.12 + Math.sin(now / 520 + x * 0.2 + z * 0.13) * 0.06; m.rotation.x += Math.sin(now / 760 + z * 0.1) * 0.015; if (m.userData.jetski) { const k = Math.min(1, Math.abs(v) / 40), hop = Math.max(0, Math.sin(now / 260 + x * 0.05)); m.position.y += -0.08 + k * (0.12 + hop * 0.3); m.rotation.x -= k * (0.1 + Math.cos(now / 260 + x * 0.05) * 0.09) } else m.rotation.x -= Math.min(0.07, Math.abs(v) * 0.002) }
          else if (isCity) {
            // Autos im Wasser: eintauchen, schaukeln, mit dem schweren Motor voran untergehen
            const w = m.userData as { nassT?: number; nassV?: number }
            if (levelAir && lv === 0 && fly <= 0 && yy < 1.2 && inWater(x, z)) { if (!w.nassT) w.nassV = v; w.nassT = (w.nassT ?? 0) + dt; const q = sinkLage(w.nassT, w.nassV ?? 0); m.position.y = waterLevel(x, z) + q.y; m.rotation.x = q.nick; m.rotation.z = q.roll } else w.nassT = 0
          }
          const rotor = m.userData.rotor as import('three').Group | undefined; if (rotor) rotor.rotation.y = now / 25
          const trot = m.userData.tailRotor as import('three').Object3D | undefined; if (trot) trot.rotation.x = now / 20
          const lean = m.userData.lean as import('three').Group | undefined
          if (lean) { m.rotation.z = ud.ro2; lean.rotation.z += ((-Math.max(-0.85, Math.min(0.85, steer * Math.min(1, Math.abs(v) / 20) * 0.9 + slip * 0.5))) - lean.rotation.z) * Math.min(1, dt * 9) }
          else {
            // schwere und weiche Autos legen sich stärker und träger in die Kurve; fehlt ein Rad, hängt die Ecke herunter
            const u = m.userData as { rl?: number; rf?: ReturnType<typeof feelOf>; kind0?: string; wl?: number }, f = m.userData.boat ? null : (u.rf ??= feelOf(u.kind0 ?? 'limousine')), wl = u.wl ?? 0
            u.rl = (u.rl ?? 0) + ((f ? 0.05 * f.roll : -0.09) * steer * Math.min(1, Math.abs(v) / 26) - (u.rl ?? 0)) * Math.min(1, dt * (f ? Math.max(2.5, 11 / f.mass ** 0.5) : 12))
            const l = (wl & 1) + ((wl >> 2) & 1), rr = ((wl >> 1) & 1) + ((wl >> 3) & 1), fr = (wl & 1) + ((wl >> 1) & 1), bk = ((wl >> 2) & 1) + ((wl >> 3) & 1)
            m.rotation.z = u.rl + ud.ro2 - flyRoll(fly) + (rr - l) * 0.075; if (wl) { m.rotation.x += (fr - bk) * 0.035; m.position.y -= 0.05 * (l + rr) }
          }
          const jets = m.userData.jets as import('three').Group | undefined
          if (jets) jets.visible = fly > 0 || (levelAir && lv === 0 && yy > camGround(x, z) + 1)
          const wh = m.userData.wheels as import('three').Group[] | undefined
          if (wh) for (const w of wh) { w.children.forEach((c) => { c.rotation.x += (v * dt) / (m.userData.wheelR as number) }); if (w.name === 'front') w.rotation.y = steer * 0.45 }
          { const tk = rigOf(m); if (tk) { const u = m.userData as { ph?: number }, dh = wrapA(h - (u.ph ?? h)); u.ph = h; tk.roll(v * dt - dh * 1.5, v * dt + dh * 1.5) } }
          const crk = m.userData.crank as import('three').Group | undefined
          if (crk) { // treten; bei schneller Abfahrt stehen die Pedale waagerecht
            if (Math.abs(v) > 10.5) { const r = crk.rotation.x, k = Math.round((r - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2; crk.rotation.x += (k - r) * Math.min(1, dt * 8) } else crk.rotation.x += (v * dt * 0.62) / (m.userData.wheelR as number)
          }
        }
        {
          const best0 = wl.best
          wl = stepWheelie(wl, { pull: wheelieKey.current, gas: input.gas, brake: input.brake, v: car.v, lift: LIFT[eff.kind], ok: bike && !foot && !ride && eff.kind !== 'ski' && wreck <= 0 && car.fly <= 0 && (car.lvl === 1 || (car.y ?? 0) <= camGround(car.x, car.z) + 0.5) }, dt)
          wheelie = wl.a
          if (wl.last > 40) say(wl.last >= wl.best && wl.best > best0 ? `Neuer Rekord: Wheelie ${wl.last.toLocaleString('de-DE')} Punkte!` : `Wheelie: ${wl.last.toLocaleString('de-DE')} Punkte`)
          if (wl.best > best0) try { localStorage.setItem('vt-race-wheelie', String(wl.best)) } catch { /* egal */ }
          if (wl.crashed) {
            // nach hinten übergeschlagen: Fahrer stürzt, Motorrad rutscht aus
            const v = car.v; say('Zu weit nach hinten – du bist gestürzt!'); sfx('punch')
            if (isCity && !ride && finishedMs === null) { car = { ...car, v: v * 0.3 }; exitCar(); const f0 = foot as Walker | null; if (f0) foot = { ...f0, stun: 1.5, vx: Math.sin(car.h) * Math.min(14, v * 0.45), vz: Math.cos(car.h) * Math.min(14, v * 0.45), hp: Math.max(1, f0.hp - 12) } }
            else car = { ...car, v: v * 0.3 }
          }
          const el = wlEl.current
          if (el) { const on = bike && !foot && wl.a > 0.03; el.style.opacity = on ? '1' : '0'; if (on) { (el.children[0].lastElementChild as HTMLElement).style.left = `${Math.min(100, (wl.a / OVER) * 100).toFixed(1)}%`; el.children[1].textContent = `${Math.round(wl.pts).toLocaleString('de-DE')} · ×${wheelieMult(wl.t)} · ${Math.round(wl.m)} m` } }
        }
        myMesh.userData.wl = car.wl ?? 0; place(myMesh, car.x, car.z, car.h, car.v, car.steer, car.dmg, car.slip, car.fly, car.lvl ?? 0, car.y ?? 0, pitchOf(car) - wheelie)
        if (!foot && !ride) carFx(eff.kind, car.x, car.z, car.h, car.v, car.slip, car.fly, input.gas, dt, isCity && (car.lvl ?? 0) === 0 && (car.y ?? 0) > camGround(car.x, car.z) + 1 ? car.y ?? 0 : 0)
        // Blaulicht im eigenen Polizei-, SWAT- oder Einsatzwagen
        { const da = isCity && !foot && !ride && !!myMesh.userData.siren; if (myMesh !== blauWagen) { if (blauWagen && myRole !== 'cop') blauAn = false; blauWagen = myMesh } const an = da && blauAn; if (myMesh.userData.siren) { rs.tickSiren(myMesh, an ? now : -1); blauschein(THREE, myMesh, an, now) } setBlauUi((o) => (o.da === da && o.an === an ? o : { da, an })) }
        // Unfälle untereinander lassen Polizeiwagen nicht explodieren (und geben mir keine Sterne): das zählt nur, was ich selbst treffe
        for (const pb of pbots) if (!pb.carGone && pb.car.dmg > 84 && (pbShot.get(pb) ?? 0) < DMG_MAX) pb.car = { ...pb.car, dmg: 84 }
        for (const pb of pbots) {
          if (!pb.carGone) { place(pb.mesh, pb.car.x, pb.car.z, pb.car.h, pb.car.v, pb.car.steer, pb.car.dmg, pb.car.slip, 0, pb.car.lvl ?? 0, pb.car.y ?? 0, 0); if (pb.tur) aimRig(pb.mesh)?.aim(pb.tur.y, pb.tur.p); rs.tickSiren(pb.mesh, now) }
          if (pb.w && pb.wm) { pb.wm.position.set(pb.w.x, feetY(pb.w.x, pb.w.z, pb.w.y), pb.w.z); pb.wm.rotation.y = pb.w.h; poseWalker(pb.wm, pb.w.ph, pb.w.sp, pb.w.stun, pb.w.vy > 1, (now - (pb.pa ?? -1e9)) / STRIKE_MS) }
          for (const mn of pb.men ?? []) { mn.m.position.set(mn.w.x, feetY(mn.w.x, mn.w.z, mn.w.y), mn.w.z); mn.m.rotation.y = mn.w.h; poseWalker(mn.m, mn.w.ph, mn.w.sp, mn.w.stun, mn.w.vy > 1); armUp(mn.m) }
        }
        if (rescue?.amb) { const ra = rescue.amb; place(ra.mesh, ra.car.x, ra.car.z, ra.car.h, ra.car.v, ra.car.steer, ra.car.dmg, ra.car.slip, 0, ra.car.lvl ?? 0, ra.car.y ?? 0, 0); rs.tickSiren(ra.mesh, now) }
        tickTurret(dt, now)
        for (const n of npcs) { n.mesh.userData.wl = n.car.wl ?? 0; place(n.mesh, n.car.x, n.car.z, n.car.h, n.car.v, n.steer, n.car.dmg, n.car.slip, 0, 0, 0, 0) }
        for (const pt of patrols) if (pt.sleep <= 0) { place(pt.mesh, pt.car.x, pt.car.z, pt.car.h, pt.car.v, pt.car.steer, pt.car.dmg, pt.car.slip, 0, pt.car.lvl ?? 0, pt.car.y ?? 0, 0); rs.tickSiren(pt.mesh, now) }
        if (drown?.boat) { place(drown.boat, drown.x, drown.z, drown.h, drown.v, 0); rs.tickSiren(drown.boat, now) }
        rs.tickLake(now, camera.position)
        for (const p of [...parked]) if (p.car.dmg > 85 && hasFeel(p.kind)) { p.fire = (p.fire ?? 0) + dt; if (p.fire > 8) blowParked(p) }
        for (const p of parked) { p.mesh.userData.wl = p.car.wl ?? 0; place(p.mesh, p.car.x, p.car.z, p.car.h, p.car.v, 0, p.car.dmg, p.car.slip, 0, p.car.lvl ?? 0, p.car.y ?? 0, pitchOf(p.car)); if (p.siren) rs.tickSiren(p.mesh, now) }
        if (foot && footMesh) { footMesh.visible = jetOn() || !(egoOn || (zoomOn && isSniper(gunNow()))); footMesh.position.set(foot.x, isCity ? feetY(foot.x, foot.z, foot.y) : foot.y, foot.z); footMesh.rotation.y = foot.h
          { const u = footMesh.userData, busy = now - aimT < 2200 || (aimHold && !!gunNow()) || (gunNow() && (shootKey.current || fireHold)), a = (u.aim as number | undefined) ?? 0, k = Math.min(1, dt * (busy ? 14 : 5)); u.aim = a + ((busy ? 1 : 0) - a) * k; u.aimP = locked && aimHold ? lookPitch : aimUp; u.load = gunNow() ? mag.loading(gunNow()!, now) : null
            if (now - aimT < 2200 && gunNow()) { let da = aimH - foot.h; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; footMesh.rotation.y = foot.h + da * Math.min(1, u.aim as number) } }
          weaponUi()
          footMesh.userData.duck = foot.du && !mount
          poseWalker(footMesh, foot.ph, foot.sp, footKo <= 0 && !rescue && (gond || trn || alarm || slide) ? 0 : foot.stun, !crawl && !foot.sw && !gond && !trn && !jack && (foot.vy > 1 || (Math.abs(foot.vy) > 0.01 && foot.y > groundAt(foot.x, foot.z, foot.y, foot.lvl ?? 0) + 0.12)), (now - lastPunch) / STRIKE_MS); mountPose(); flyPose(dt, now); if (wingTrag || footMesh.userData.wing) wingAn(THREE, footMesh, wingTrag, !!wing); if (wing) wingPose(footMesh, wing, now / 1000); if (gangS?.traegt()) tragArme(footMesh); else if (!(ironOn && hoverOn())) armUp(footMesh); jackPose(dt, now); if (foot.sw && !foot.dv && foot.stun <= 0) swimPose(footMesh, foot.ph + (foot.sp < 0.5 ? now / 900 : 0), foot.sp); if (seat && (seat as { kind: string }).kind === 'sleep') lyingPose(footMesh)
          const plain = !ironOn && !planeOn && !holeOn && footKo <= 0 && !rescue
          if (footMesh.userData.spin) { footMesh.userData.spin = false; const q = footMesh.children[0]; q.position.set(0, q.position.y, 0); q.rotation.y = 0; q.rotation.z = 0; const u = footMesh.userData as Record<string, import('three').Object3D | undefined>; for (const [o, z] of [[u.armL, 0.07], [u.armR, -0.07], [u.legL, 0], [u.legR, 0]] as const) if (o) { o.rotation.y = 0; o.rotation.z = z } }
          if (plain && slide) { slidePose(footMesh, slideAt(slide.id, slide.m).p); footMesh.userData.spin = true } else if (plain && trick) { airPose(footMesh, trick); footMesh.userData.spin = true }
          else if (plain && foot.sw && foot.stun <= 0) { if (foot.dv) divePose(footMesh, foot.ph, foot.sp > 0.6 ? lookPitch * 0.9 : 0.25, foot.sp); footMesh.userData.spin = true }
          if (foot.sw && !foot.dv) footMesh.position.y += waveHere(foot.x, foot.z)
          mine?.haltung(footMesh); if (foot?.lvl === -4 || (footMesh.userData.grubeH as boolean | undefined)) { grube?.haltung(footMesh); footMesh.userData.grubeH = foot?.lvl === -4 }
          // Im Villa-Bett liegt die Figur auf dem Rücken, der Kopf am Kopfende
          if (seat?.kind === 'sleep' && seat.h !== undefined) {
            footMesh.position.set(seat.x + Math.sin(seat.h) * 0.75, seat.y + 0.3, seat.z + Math.cos(seat.h) * 0.75); const q = footMesh.children[0], u = footMesh.userData as Record<string, import('three').Object3D | undefined>; q.rotation.set(-1.53, 0, 0); q.position.set(0, 0, 0)
            for (const [o, z] of [[u.armL, 0.16], [u.armR, -0.16], [u.legL, 0.04], [u.legR, -0.04], [u.kneeL, 0], [u.kneeR, 0], [u.elbowL, 0], [u.elbowR, 0]] as const) o?.rotation.set(0, 0, z); footMesh.userData.spin = true
          }
          if (gond && gond.seat !== undefined) { const c = cabinState(Date.now(), gond.k, gond.area), s = cabinSeat(c, gond.seat); footMesh.position.set(s.x, cabinFloorY(c), s.z); footMesh.rotation.y = s.h; if (s.sit) sitOn(footMesh, cabinFloorY(c) + SEAT_Y) } }
        if (footMesh && drv) footMesh.visible = false
        botList.forEach((b, i) => place(botMeshes[i], b.car.x, b.car.z, b.car.h, b.car.v, b.car.steer, b.car.dmg, b.car.slip))
        for (const b of botList) carFx(b.kind, b.car.x, b.car.z, b.car.h, b.car.v, b.car.slip, 0, b.car.v > 5, dt)
        for (const r of remotes.values()) {
          if (!r.mesh) continue
          const k = Math.min(1, dt * 10)
          const ag = Math.min(0.5, (now - r.seen) / 1000 + 0.05); r.x += (r.tx + (r.vx ?? 0) * ag - r.x) * k; r.z += (r.tz + (r.vz ?? 0) * ag - r.z) * k
          let dh = r.th - r.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2
          r.h += dh * k
          r.mesh.visible = now - r.seen < (r.ro === 'b' ? 9000 : r.id.startsWith('pk-') ? 14000 : 6000) && !r.rd && !(cockOn && r.id === ride) && (!r.hd || !!adminRef.current || r.ro === 'b') && (!rrRef.current || Math.hypot(r.x - car.x, r.z - car.z) < rrRef.current)
          if (!r.wk && r.mesh.userData.siren) { const an = r.ro === 'c' || !!r.bl; rs.tickSiren(r.mesh, an ? now : -1); blauschein(THREE, r.mesh, !!r.bl && Math.hypot(r.x - camera.position.x, r.z - camera.position.z) < 260, now) } else if (!r.wk && r.bl) rs.addSiren(r.mesh)
          for (const ch of r.mesh.children) if ((ch as { isSprite?: boolean }).isSprite) ch.visible = !r.hd || r.ro === 'b'
          if (r.sf !== undefined && rs.marine && r.mesh) { const m = r.mesh; let u = m.userData.uboot as import('three').Group | undefined; if (!u) { u = rs.marine.bau.mach('uboot'); m.userData.uboot = u; m.add(u) } u.visible = true; m.visible = true; m.position.set(r.x, r.yy ?? 0, r.z); m.rotation.set(0, r.h, 0); u.rotation.x = -r.sf; for (const c of m.children) if (c !== u) c.visible = false; continue }
          if (r.mesh?.userData.uboot && (r.mesh.userData.uboot as import('three').Group).visible) { for (const c of r.mesh.children) c.visible = true; (r.mesh.userData.uboot as import('three').Group).visible = false }
          if (r.wk && r.mesh) r.mesh.userData.duck = r.tk?.[0] === 3
          if (r.wk) { const rsw = isCity && (r.yy ?? 0) < 0.3 && !(r.tk && r.tk[0] !== 2) && inWater(r.x, r.z), rdv = rsw && r.tk?.[0] === 2; if (isCity) { const y = r.yy ?? 0; if (r.tk?.[0] === 1) r.fallY = 1.5; else if (!rsw && y > 0.8 && inWater(r.x, r.z)) r.fallY = Math.max(r.fallY ?? 0, y); if (r.tk?.[0] === 0) r.bomb = (r.tk[3] ?? 0) > 0.5; if (rsw && (r.fallY ?? 0) > 0) { const l = waterLevel(r.x, r.z) + 0.02; wsp.hit(r.x, l, r.z, Math.min(3, (0.45 + (r.fallY ?? 0) * 0.13) * (r.bomb ? 1.9 : 1))); wsp.bubbles(r.x, l - 0.5, r.z, 12, l); if (Math.hypot(r.x - camera.position.x, r.z - camera.position.z) < 40) sfx('splash'); r.fallY = 0; r.bomb = false } } r.mesh.position.set(r.x, rdv ? r.yy ?? 0 : rsw ? waterLevel(r.x, r.z) - 0.08 + waveHere(r.x, r.z) : isCity ? feetY(r.x, r.z, r.yy ?? 0) : r.yy ?? 0, r.z); r.mesh.rotation.y = r.h; r.mesh.userData.falconFly = (r.yy ?? 0) > 1.5; poseWalker(r.mesh, now / 140, r.v, r.dn ? 1 : 0, !r.dn && isCity && !rsw && (r.yy ?? 0) < SPACE_Y - 100 && !(r.gr ?? 0) && (r.lv ?? 0) === 0 && (r.yy ?? 0) > groundAt(r.x, r.z, r.yy ?? 0, 0) + 0.3 && (r.yy ?? 0) < groundAt(r.x, r.z, r.yy ?? 0, 0) + 2.5, (now - (r.pcAt ?? -1e9)) / STRIKE_MS); if (!r.dn) armUp(r.mesh); if (r.dn && foot && gangS?.wen() === r.id) { const q = aufArmen(foot.x, foot.y, foot.z, foot.h); r.mesh.position.set(q.x, q.y, q.z); r.mesh.rotation.y = q.h } else if (gangS?.getragenVon(r.id)) tragArme(r.mesh); else silv?.fremdPose(r.id, r.mesh); { const pg = r.mesh.userData.planeG as import('three').Object3D | undefined; if (pg) { { qA.setFromAxisAngle(vUp, r.th).multiply(qB.setFromEuler(eA.set(-(r.pt ?? 0), 0, -(r.rl ?? 0)))); const w = (pg.userData.lage ??= qA.clone()) as import('three').Quaternion; w.slerp(qA, Math.min(1, dt * 7)); pg.quaternion.setFromAxisAngle(vUp, -r.h).multiply(w) } animatePlane(pg, (r.yy ?? 0) < hillH(r.x, r.z) + 45 ? 1 : 0, Math.min(1, r.v / 90), now / 1000) } } { const ix = r.mesh.children[0]; if (r.mesh.userData.spin) { r.mesh.userData.spin = false; ix.position.x = ix.position.z = 0; ix.rotation.z = 0; const u = r.mesh.userData as Record<string, import('three').Object3D | undefined>; for (const o of [u.armL, u.armR, u.legL, u.legR]) if (o) { o.rotation.y = 0; o.rotation.z = 0 } } if (rsw && !rdv) { swimPose(r.mesh, now / 300, r.v); r.mesh.userData.spin = true } else if (r.tk && !(r.gr && planeKindOf(r.gr))) { netPose(r.mesh, r.tk, now / 300, r.v); r.mesh.userData.spin = true } } if (r.zz && performance.now() - r.zz < 8000) lyingPose(r.mesh); if (r.z > 780 && (r.yy ?? 0) > 1) { const q = cabinOf(r); if (q) { const c = cabinState(Date.now(), q.k, q.area), s = cabinSeat(c, q.seat); r.mesh.position.set(s.x, cabinFloorY(c), s.z); r.mesh.rotation.y = s.h; if (s.sit) sitOn(r.mesh, cabinFloorY(c) + SEAT_Y) } } } else place(r.mesh, r.x, r.z, r.h, r.v, 0, r.dmg, r.slip, r.fl, r.lv ?? 0, r.yy ?? 0, r.pt ?? 0)
          if (r.wk && r.mesh && (r.ws || r.mesh.userData.wing || r.schirm)) { const fl = r.ws?.[0] === 1; wingAn(THREE, r.mesh, !!r.ws, fl); if (fl) { wingPose(r.mesh, { g: r.ws![1] ?? -0.3, roll: r.ws![2] ?? 0 }, now / 1000); r.flog = true } else if (r.flog) { r.flog = false; r.mesh.rotation.x = 0; r.mesh.rotation.z = 0 } if (r.ws?.[0] === 2 ? !r.schirm : !!r.schirm) { if (r.schirm) { r.schirm.removeFromParent(); r.schirm = undefined } else { r.schirm = mkChute(); r.mesh.add(r.schirm) } } }
          if (!r.wk && r.tw && !(r.id === ride && tankOn())) { const u = r.mesh.userData as { ta?: Aim }; u.ta = stepAim(u.ta ?? { y: r.tw[0], p: r.tw[1] }, r.tw[0], r.tw[1], dt, r.kind === 'swat' ? 5 : 2.2, r.kind === 'swat' ? SWAT_GUN : undefined); { const k = Math.max(0, 1 - (performance.now() - (r.kickAt ?? -1e9)) / 385); aimRig(r.mesh)?.aim(u.ta.y, u.ta.p, k * k) } }
          if (online?.open && now - r.seen > 15000) { geht(r.id, r.name); bauK.wegVon(r.id); scene.remove(r.mesh); remotes.delete(r.id) }
          if (r.mesh.visible && !r.wk) carFx(r.kind, r.x, r.z, r.h, r.v, r.slip, r.fl, r.v > 5, dt, isCity && (r.lv ?? 0) === 0 && (r.yy ?? 0) > camGround(r.x, r.z) + 1 ? r.yy ?? 0 : 0)
        }
        entries?.tick(dt)

        // Kamera: Verfolger von hinten oder Cockpit (Blick aus dem Fenster)
        const sp = Math.max(0, car.v)
        const camRoll = camRef.current === 1 ? flyRoll(car.fly) : 0 // von außen dreht sich nur das Auto, nicht das ganze Bild
        /** Boden unter der Kamera; Dächer zählen nur, wenn das Auto selbst so hoch ist (sonst spränge die Kamera an jeder Hausecke aufs Dach) */
        const camFloor = (x: number, z: number): number => { const r = roofH(x, z); return r > 0 && r <= carY(car) + 1.5 ? camGround(x, z) : levelAir ? hillH(x, z) : 0 }
        // Im Tunnel und im Parkhaus (unter dem Dach) automatisch Cockpit: von außen sähe man dort nur das Auto
        const camEff: 0 | 1 | 2 = rearGun || (isCity && !foot && enclosed(car)) ? 1 : camRef.current
        if (camEff !== lastCamEff) { lastCamEff = camEff; setCamMode(camEff) }
        if (xhair.current) { const k = foot && gunNow() ? 1 + shake(foot) * 1.7 : 1; xhair.current.style.setProperty('--gap', `${((k - 1) * 9 + (performance.now() - aimT < 160 ? 3 : 0)).toFixed(1)}px`) }
        { const rk = ride ? remotes.get(ride)?.kind : undefined; cockOn = camEff === 1 && !foot && (!ride || (!!rk && !isBike(rk) && !['jetski', 'quad', 'tank', 'heli', 'horse'].includes(rk))) }
        if (camEff === 1) {
          myMesh.visible = false
          camH = car.h
          const bx = Math.sin(car.h), bz = Math.cos(car.h)
          // Augenpunkt je Fahrzeugart und Sitzplatz (cabinSpec.ts): im Laster hoch, im Sportwagen tief
          const cs0 = cabSpec(vehKind()), pl = rearGun ? rearPlace(rearSlot()) : myPlace(), onBike = bike || vehKind() === 'quad' || vehKind() === 'jetski', left = onBike ? 0 : cs0.side - pl.x, fwd = onBike ? 0.25 : cs0.fwd - (pl.z - 0.06), ey = (onBike ? 1.18 : cs0.eye + pl.y + 0.66) + carY(car)
          camera.position.set(car.x + bx * fwd + bz * left, ey, car.z + bz * fwd - bx * left)
          const look = car.h + car.steer * 0.05
          camera.lookAt(camera.position.x + Math.sin(look) * 40, ey - 0.18, camera.position.z + Math.cos(look) * 40)
          if (bike) { camera.position.y = 1.55 + carY(car); camera.rotateZ(Math.max(-0.7, Math.min(0.7, car.steer * Math.min(1, sp / 20) * 0.8)) * 0.9) } else camera.rotateZ(-car.steer * 0.03 * Math.min(1, sp / 40))
          if (camRoll) camera.rotateZ(-camRoll)
          camera.fov += ((74 + Math.min(16, sp * 0.2)) - camera.fov) * Math.min(1, dt * 3)
          cockBase.copy(camera.quaternion)
        } else if (camEff === 2) {
          // Von unten: tief hinter dem Auto, so sieht man bei einem Flug den Wagenboden und die Wolken der Düsen
          myMesh.visible = true
          camH = wrapA(camH + Math.max(-3.6 * dt, Math.min(3.6 * dt, wrapA(car.h - camH) * Math.min(1, dt * 4.5)))) // höchstens gut 200° je Sekunde: ein Abpraller reißt das Bild nicht herum
          const back = Math.min(30, 11 + sp * 0.03)
          const cxx = car.x - Math.sin(camH) * back, czz = car.z - Math.cos(camH) * back
          camera.position.set(cxx, isCity ? Math.max(0.8 + camFloor(cxx, czz), carY(car) - 5) : 0.8, czz)
          camera.lookAt(car.x, carY(car) + 1.3, car.z)
          if (camRoll) camera.rotateZ(-camRoll)
          camera.fov += ((68 + Math.min(14, sp * 0.15)) - camera.fov) * Math.min(1, dt * 3)
        } else {
          myMesh.visible = true
          camH = wrapA(camH + Math.max(-3.6 * dt, Math.min(3.6 * dt, wrapA(car.h - camH) * Math.min(1, dt * 4.5)))) // höchstens gut 200° je Sekunde: ein Abpraller reißt das Bild nicht herum
          const zug = (ride ? remotes.get(ride)?.kind : eff.kind) === 'lkw' ? 9 : 0, back = Math.min(40, 9.5 + zug + sp * 0.06), up = Math.min(12, 4.3 + zug * 0.4 + sp * 0.018)
          // Kamera hängt hinten oben über dem Auto und folgt Berg, Dach und Flughöhe; nie unter dem Gelände
          const cxx = car.x - Math.sin(camH) * back, czz = car.z - Math.cos(camH) * back
          if (isCity) {
            const wantY = Math.max(carY(car) + up, camFloor(cxx, czz) + 2)
            camY = camY === 0 ? wantY : camY + (wantY - camY) * Math.min(1, dt * 6)
            const under = (car.lvl ?? 0) === 0 && carY(car) < 2 ? BRIDGES.reduce((m, b) => Math.min(m, duckUnder(Math.abs(czz - b.bz) - CITY.bw - 5, bridgeH(cxx, b.bz))), 99) : 99 // unter Brücken taucht die Kamera mit durch, schon vorher sanft
            if (under < 90) camY = Math.min(camY, under)
            camera.position.set(cxx, Math.max(camY, camFloor(cxx, czz) + 1.5), czz)
            // in der Garage des Hehlers bleibt die Kamera drinnen, sonst sähe man nur das Schild von außen
            { const G = HEHLER.garage, z0 = G.z - G.d / 2; if (Math.abs(car.x - G.x) < 8 && car.z > z0 + 3 && car.z < z0 + G.d && carY(car) < 3) camera.position.set(Math.max(G.x - 7.6, Math.min(G.x + 7.6, camera.position.x)), Math.min(4.1, camera.position.y), Math.max(z0 + 1.3, Math.min(z0 + G.d - 1.4, camera.position.z))) }
            camera.lookAt(car.x + Math.sin(camH) * 22, carY(car) + 1.4, car.z + Math.cos(camH) * 22)
          } else {
            // Rennstrecken: Kamera wie immer (fest hinter dem Auto)
            camera.position.set(cxx, up + carY(car) * 0.8, czz)
            camera.lookAt(car.x + Math.sin(camH) * 22, 1.4, car.z + Math.cos(camH) * 22)
          }
          if (bike) camera.rotateZ(Math.max(-0.7, Math.min(0.7, car.steer * Math.min(1, sp / 20) * 0.8)) * 0.5)
          if (camRoll) camera.rotateZ(-camRoll)
          camera.fov += ((62 + Math.min(18, sp * 0.22)) - camera.fov) * Math.min(1, dt * 3)
        }
        if (gunView() && (camEff !== 1 || ride)) {
          // Panzer: Kamera schwebt hinter dem Turm, die Bildmitte ist das Ziel; dreht die Wanne, bleibt der Blick stehen
          const sw = swatOn(); if (sw && !locked && ptrs.size === 0 && Math.abs(car.v) > 4 && performance.now() - Math.max(tankDrag?.t ?? 0, lastShot) > 3000) { const k = Math.exp(-dt * 2.6); vOrbit *= k; vPitch *= k }
          if (!sw) vOrbit = wrapA(vOrbit - wrapA(camH - tankCamH)); tankCamH = camH // im SWAT-Wagen schwenkt die Kamera in Kurven mit
          const yaw = camH + vOrbit, pt = Math.max(heliGun() ? -1.1 : -0.5, Math.min(sw ? 0.75 : 0.4, -vPitch)), cp = Math.cos(pt), bk = (aimHold ? (sw ? 6 : 7) : sw ? 10 : 11.5) * vZoom, dx = Math.sin(yaw) * cp, dz = Math.cos(yaw) * cp, px = car.x - dx * bk, pz = car.z - dz * bk
          camera.up.set(0, 1, 0); camera.position.set(px, Math.max(carY(car) + (sw ? 4.6 : 5) - Math.sin(pt) * bk, camFloor(px, pz) + 0.8), pz); camera.lookAt(px + dx * 30, camera.position.y + (Math.sin(pt) - 0.06) * 30, pz + dz * 30)
          camera.fov += ((aimHold ? 34 : 62) - camera.fov) * Math.min(1, dt * 7)
        } else if ((locked || touchAim()) && driveArmed() && camEff !== 1) {
          // bewaffnet im Auto: Kamera über dem Dach, die Bildmitte ist das Ziel – man kann in jede Richtung schauen und schießen
          const yaw = camH + vOrbit, pt = Math.max(-0.75, Math.min(0.6, -vPitch)), cp = Math.cos(pt), bk = (aimHold ? 4.6 : 7) * vZoom, dx = Math.sin(yaw) * cp, dz = Math.cos(yaw) * cp, px = car.x - dx * bk, pz = car.z - dz * bk
          camera.up.set(0, 1, 0); camera.position.set(px, Math.max(carY(car) + 2.7 - Math.sin(pt) * bk, camFloor(px, pz) + 0.6), pz); camera.lookAt(px + dx * 30, camera.position.y + Math.sin(pt) * 30, pz + dz * 30)
          if (aimHold) camera.fov += (46 - camera.fov) * Math.min(1, dt * 8)
        } else if (!foot) {
          if (camEff === 1) {
            // Cockpit: nur der Kopf dreht sich, der Innenraum bleibt fest am Auto (cockpitMesh.ts); nach kurzer Zeit schaut man wieder nach vorn
            if (rearGun) { vOrbit = Math.max(-1.25, Math.min(1.25, vOrbit)); vPitch = Math.max(-0.6, Math.min(0.6, vPitch)); camera.rotateY(Math.PI) } // Blick aus der Hecktür
            vOrbit = Math.max(-2.3, Math.min(2.3, vOrbit)); vPitch = Math.max(-0.7, Math.min(0.75, vPitch)); if (!rearGun && !locked && ptrs.size === 0 && Math.abs(car.v) > 4) { const k = Math.exp(-dt * 2.6); vOrbit = Math.abs(vOrbit) < 0.004 ? 0 : vOrbit * k; vPitch = Math.abs(vPitch) < 0.004 ? 0 : vPitch * k }
            if (vOrbit !== 0 || vPitch !== 0) { camera.rotateY(vOrbit); camera.rotateX(-vPitch) }
            camera.fov = Math.max(40, Math.min(100, camera.fov * vZoom))
          } else vCamRef.current(car.x, carY(car) + 1.4, car.z, isCity ? camFloor(camera.position.x, camera.position.z) + 0.5 : 0.3)
        }
        // Haus zwischen Auto und Kamera: Kamera rückt heran und behält ihre Blickrichtung
        if (isCity && !foot && camEff !== 1 && carY(car) < 300) {
          const a = { x: car.x, y: carY(car) + 1.7, z: car.z }, c = camera.position; camPull = easeBack(camPull, freeBack(a, c), dt)
          if (camPull < 0.995) camera.position.set(a.x + (c.x - a.x) * camPull, a.y + (c.y - a.y) * camPull, a.z + (c.z - a.z) * camPull)
        } else camPull = 1
        if (isCity && !foot && !ride && wreck <= 0) {
          // Leben im Auto: Schaden am Auto und Feuer kosten Leben
          const armored = isArmored(eff.kind), wl0 = car.wl ?? 0
          if (armored) { myHp -= swatHurt; swatHurt = 0; car = { ...car, dmg: 0 }; prevDmg = 0 }
          const dd = armored ? 0 : car.dmg - prevDmg
          // Der Gurt hält viel ab: Das Auto geht zuerst kaputt, nicht der Mensch
          if (dd > 0) { myHp -= dd * 0.4; const o = crashDir(); car = { ...car, wl: crumple(myMesh, car, dd, o, eff.kind) }; if ((car.wl ?? 0) !== wl0) say('Ein Rad ist ab! Das Auto zieht zur Seite.') }
          if (car.wl && car.dmg < 40) car = { ...car, wl: 0 }
          const burning = !armored && car.dmg / DMG_MAX > 0.85
          if (burning) { if (!burnT) say('Dein Auto brennt! Steig aus (X), gleich explodiert es.'); burnT += dt; myHp -= 3.5 * dt } else burnT = 0
          const sp = Math.abs(car.v)
          if (!armored && prevV > 300 / 3.6 && sp < prevV * 0.5 && car.hit > 0.3) explode('Mit über 300 km/h eingeschlagen – das war tödlich! Das Auto explodiert.')
          else if (myHp <= 0) { if (burning) explode('Das brennende Auto ist explodiert!'); else hospitalRespawn('Du hast den Unfall nicht überlebt – du wachst im Krankenhaus auf.') }
          else if (dd > 40 && !burning) car = { ...car, dmg: Math.max(car.dmg, 0.87 * DMG_MAX) } // Tank leck: es brennt, aber man kommt noch raus
          else if (burning && burnT > 7) explode('Das brennende Auto ist explodiert!')
          prevV = sp; prevDmg = car.dmg
        }
        if (!foot) rs.showInterior(null)
        if (ride) myMesh.visible = false
        if (safe.garage) { myMesh.visible = false; if (footMesh) footMesh.visible = false }
        if (foot) {
          // zu Fuß: Kamera dicht hinter der Figur
          myMesh.visible = false
          // Kamera kreist um die Figur: Blickrichtung der Kamera = Richtung der Figur + Kreiswinkel (nur lokal, gelaufen wird nach foot.h)
          if (planeOn || drv || ironOn) { flyH += wrapA(foot.h - flyH) * Math.min(1, dt * (drv ? 4.5 : 3.6)); flyP += ((air ? air.pitch * 0.8 : 0) - flyP) * Math.min(1, dt * 3) } else flyH = foot.h
          const camH = (planeOn || drv || (ironOn && hoverOn()) ? flyH : foot.h) + (egoNow() ? 0 : footOrbit)
          const cd0 = (planeOn ? 16 : drv ? 9.5 : holeOn ? 9 : (ironOn && hoverOn()) || wing || chute ? 7.5 : 4.4) * footZoom, fx0 = foot.x - Math.sin(camH) * cd0, fz0 = foot.z - Math.cos(camH) * cd0
          // nur „im Haus“, wenn die Figur nicht über dem Dach schwebt (Iron Man, KSK-Absprung): sonst läge die Kamera im Obergeschoss und alles wäre weiß
          const inB0 = buildingAt(foot.x, foot.z), inB = inB0 && !onTop(inB0, foot.y) ? inB0 : null // auf dem Dach bleibt das Haus von außen zu sehen
          rs.showInterior(inB && ruinen.has(inB) ? null : inB) // kaputte Häuser haben ihre Zimmer schon offen
          if (inB) {
            // im Haus: Kamera bleibt zwischen den Außenwänden und unter der Decke
            const lay = layoutOf(inB), fl = Math.max(0, Math.min(Math.floor((foot.y + 0.5) / lay.fh), lay.floors - 1))
            const cx = Math.max(inB.x - inB.w / 2 + 0.9, Math.min(inB.x + inB.w / 2 - 0.9, fx0)), cz = Math.max(inB.z - inB.d / 2 + 0.9, Math.min(inB.z + inB.d / 2 - 0.9, fz0))
            if (inVault(foot.x, foot.z) && foot.y < 3) { const vz = Math.max(vaultBox!.z0, Math.min(vaultBox!.z1, cz)); camera.position.set(Math.max(vaultBox!.x0 + (vz < vaultBox!.z0 + 2.2 ? 1.3 : 0), Math.min(vaultBox!.x1, cx)), foot.y + 2.3, vz) }
            else camera.position.set(cx, Math.min(foot.y + 2.3, fl * lay.fh + lay.fh - 0.5), cz)
            // Casino: im Gang und im Tresorraum bleibt die Kamera im selben Raum
            if (casP && inB === casP.b) { const c = csPos(foot), zn = zoneOf(c.u, c.v), R = zn === 'gang' ? CS.hall : zn === 'tresor' ? CS.vault : null, q = camera.position; if (R) q.set(Math.max(casP.b.x + R.u0 + 0.5, Math.min(casP.b.x + R.u1 - 0.5, q.x)), Math.min(q.y, 3.6), Math.max(casP.b.z + R.v0 + 0.5, Math.min(casP.b.z + R.v1 - 0.5, q.z))); else if (zn === 'saal') q.z = Math.min(q.z, casP.b.z + CS.v0 - 0.5) }
          } else if (inParkXZ(foot.x, foot.z, 1.5) && foot.y < PARK_TOP) {
            // Parkhaus: Kamera nah dran, unter der Decke und zwischen den Wänden
            let ceil = Infinity
            for (const h of parkSurfaces(foot.x, foot.z)) if (h > foot.y + 1 && h < ceil) ceil = h
            const bx = Math.max(PARK.x0 + 0.8, Math.min(PARK.x1 - 0.8, foot.x - Math.sin(camH) * 2.6)), bz = Math.max(PARK.z0 + 0.8, Math.min(PARK.z1 - 0.8, foot.z - Math.cos(camH) * 2.6))
            camera.position.set(bx, Math.max(foot.y + 0.9, Math.min(foot.y + 1.9, ceil - 0.45)), bz)
          } else if ((foot.lvl ?? 0) === -2 || liftDir !== 0) {
            // Bunker: Kamera zwischen den Hallenwänden bzw. im Fahrstuhlschacht
            let bx = foot.x - Math.sin(camH) * 3.4, bz = foot.z - Math.cos(camH) * 3.4
            if (liftDir !== 0) { bx = Math.max(BUNKER.ex - 3.2, Math.min(BUNKER.ex + 3.2, bx)); bz = Math.max(BUNKER.ez - 3.2, Math.min(BUNKER.ez + 3.2, bz)) }
            else { bx = Math.max(BUNKER.x0 + 1, Math.min(BUNKER.x1 - 1, bx)); bz = Math.max(BUNKER.z0 + 1.2, Math.min(BUNKER.z1 - 1.2, bz)) }
            camera.position.set(bx, foot.y + 2.2, bz)
          } else if (foot.lvl === -4) {
            // Erzgrube: Kamera nah hinter der Schulter, nie im Fels
            const lc = Math.cos(lookPitch), dx = -Math.sin(camH) * lc, dy = -Math.sin(lookPitch), dz = -Math.cos(camH) * lc, hy = foot.y + 1.62; let q = 0.2; for (; q < 2.7; q += 0.12) { const x = foot.x + dx * q, y = hy + dy * q + 0.12, z = foot.z + dz * q; if (fels(x, y, z) || bkIn(x, y, z) || (x > GR.x0 && pfeiler(x, y, z) < PFEILER + 0.25) || fels(x + 0.25, y, z) || fels(x - 0.25, y, z) || fels(x, y, z + 0.25) || fels(x, y, z - 0.25) || fels(x, y + 0.22, z) || fels(x, y - 0.22, z)) break }
            q = Math.max(0.05, q - 0.16); camera.position.set(foot.x + dx * q, hy + dy * q + 0.12, foot.z + dz * q); if (footMesh && q < 0.75) footMesh.visible = false
          } else if ((foot.lvl ?? 0) === -3) {
            // Unter der Erde (Villa-Bunker, Mine): die Kamera bleibt zwischen Wänden und unter der Decke
            const keller = foot.x < -900, faehrt = mine?.lenkt() ?? false, weit = faehrt ? 6.2 : (keller ? kellerHoehe(foot.z) : mHoehe(foot.x)) > 6 ? 4.6 : 3.1, lc = Math.cos(lookPitch); let q = faehrt ? weit : 0.4
            if (!faehrt) for (; q < weit; q += 0.2) { const x = foot.x - Math.sin(camH) * q * lc, z = foot.z - Math.cos(camH) * q * lc, c = keller ? kellerClamp(x, z) : mineClamp(x, z); if (!c.raus && Math.hypot(c.x - x, c.z - z) > 0.08) break }
            q = Math.max(0.4, q - 0.15); const bx = foot.x - Math.sin(camH) * q * lc, bz = foot.z - Math.cos(camH) * q * lc, ceil = keller ? kellerHoehe(bz) : mHoehe(bx)
            camera.position.set(bx, Math.max(foot.y + 0.35, Math.min(foot.y + 2.05 - Math.sin(lookPitch) * q, (keller ? foot.y : 0) + ceil - 0.3)), faehrt ? foot.z - 1.1 : bz)
          } else if ((foot.lvl ?? 0) === -1) {
            const bx = foot.x - Math.sin(camH) * 2.6, bz = foot.z - Math.cos(camH) * 2.6
            const c = tunnelClamp(bx, bz)
            camera.position.set(c ? c.x : bx, foot.y + 1.9, c ? c.z : bz)
          } else {
            // Blick hoch/runter: Kamera kreist um die Figur (Blick nach oben = Kamera tiefer)
            const lc = Math.cos(lookPitch); let cdr = cd0
            // Auf dem Dach: nicht in Schrägen, Gauben oder Schornsteine hineinfahren
            if (foot.y > 3 && !planeOn && !drv && camGround(foot.x, foot.z) > foot.y - 1.5) for (let q = 0.4; q < cd0; q += 0.25) if (camGround(foot.x - Math.sin(camH) * q * lc, foot.z - Math.cos(camH) * q * lc) > foot.y + 1.7) { cdr = Math.max(0.5, q - 0.35); break }
            if (foot.x > 700 && !planeOn && !drv && foot.y > -0.5) for (let q = 0.3; q < cdr; q += 0.2) if (deckPush(foot.x - Math.sin(camH) * q * lc, foot.z - Math.cos(camH) * q * lc, foot.y + 0.9, 0.18)) { cdr = Math.max(0.5, q - 0.25); break }
            if (inVilla(foot.x, foot.z, -4) && !planeOn && !drv) for (let q = 0.3; q < cdr; q += 0.2) if (villaPush(foot.x - Math.sin(camH) * q * lc, foot.z - Math.cos(camH) * q * lc, foot.y + 1.9, 0.12)) { cdr = Math.max(0.5, q - 0.25); break }
            const px0 = foot.x - Math.sin(camH) * cdr * lc, pz0 = foot.z - Math.cos(camH) * cdr * lc
            const gh = camGround(px0, pz0)
            const baseY = foot.y < gh - 0.5 ? foot.y + 2.3 : Math.max(foot.y + (planeOn ? 6 : drv ? 4.2 : holeOn ? 5.5 : ironOn && hoverOn() ? 2.9 : 2.3), gh + 1.4)
            camera.position.set(px0, lookPitch === 0 ? baseY : Math.max(gh + 0.4, baseY - Math.sin(lookPitch) * cd0), pz0)
            { const rm = foot.x < -1000 ? ((r) => (r ? { r } : null))(villaRaum(foot.x, foot.y, foot.z)) : raumVon(foot.x, foot.y, foot.z); if (rm) camera.position.y = Math.min(camera.position.y, rm.r.y1 - 0.45) }
          }
          if (air && !inB) {
            // Verfolger hinter dem Flugzeug: folgt Kurs und Steigung etwas verzögert
            const kd = planeKind()!, back = (kd === 'airliner' ? 50 : 21) * footZoom, up = kd === 'airliner' ? 13 : 5.5, cy0 = Math.cos(flyP + lookPitch), sy0 = Math.sin(flyP + lookPitch)
            const px1 = foot.x - Math.sin(camH) * back * cy0, pz1 = foot.z - Math.cos(camH) * back * cy0
            camera.position.set(px1, Math.max(foot.y + up - sy0 * back, camGround(px1, pz1) + 1.5), pz1)
            camera.position.y = Math.max(camera.position.y, deckHoch(px1, pz1) + 1.2)
            if (PLANES[kd as PlaneKind].kunst) kunstCam(dt, back, up)
          }
          camera.up.set(0, 1, 0); if (camB && air && !air.ground) camera.up.set(...camB.u)
          // Raumschiff: immer Blick aus dem Cockpit (Figur und Rumpf ausblenden), Blick bis gerade nach oben
          if (planeOn !== SHIP_KIND && lookPitch > LOOK_MAX) lookPitch = LOOK_MAX
          const ego = egoNow() || (zoomOn && isSniper(gunNow()))
          if (ego && air && jetOn()) jetC.kamera(camera, { x: foot.x, y: foot.y + PLANE_LEG.jet, z: foot.z }, air, footOrbit, lookPitch, dt, Math.min(1.6, (air.ground ? air.v / 90 : Math.max(0, air.thr - 0.85) * 3 + (air.stall ? 1 : 0)) + (mgHold.current || (locked && fireHold) ? 0.9 : 0)))
          else if (ego && planeOn) {
            // Cockpit: der Blick kippt mit dem Flugzeug
            const kd = planeKind()!, at = air ?? hover, hh = foot.h, pp = at.pitch + lookPitch, cp = Math.cos(pp), ey = foot.y + PLANE_LEG[kd] + (kd === 'airliner' ? 2.2 : 1.3), fw = kd === 'airliner' ? 19 : kd === 'ship' ? 3 : 4.5
            camera.position.set(foot.x + Math.sin(hh) * fw, ey + Math.sin(at.pitch) * fw, foot.z + Math.cos(hh) * fw)
            camera.up.set(Math.cos(hh) * Math.sin(at.roll), Math.cos(at.roll), -Math.sin(hh) * Math.sin(at.roll))
            if (air) { const { f, u } = achsen(air), c = Math.cos(lookPitch), s = Math.sin(lookPitch); camera.position.set(foot.x + f[0] * fw + u[0] * 1.3, foot.y + PLANE_LEG[kd] + f[1] * fw + u[1] * 1.3, foot.z + f[2] * fw + u[2] * 1.3); camera.up.set(...u); camera.lookAt(camera.position.x + (f[0] * c + u[0] * s) * 10, camera.position.y + (f[1] * c + u[1] * s) * 10, camera.position.z + (f[2] * c + u[2] * s) * 10) }
            else camera.lookAt(camera.position.x + Math.sin(hh) * 10 * cp, camera.position.y + Math.sin(pp) * 10, camera.position.z + Math.cos(hh) * 10 * cp)
          } else if (ego) {
            // Schwimmend liegt das Auge knapp über dem Wasser, getaucht darunter
            eyeUp += ((foot.sw ? (foot.dv ? 0.3 : 0.42) : foot.du ? 1.02 : 1.62) - eyeUp) * Math.min(1, dt * (foot.sw ? 9 : 14))
            const ey = foot.y + eyeUp + (foot.sw && !foot.dv ? waveHere(foot.x, foot.z) + Math.sin(foot.ph * 1.5) * 0.02 * Math.min(1, foot.sp) : 0)
            camera.position.set(foot.x + Math.sin(foot.h) * 0.15, ey, foot.z + Math.cos(foot.h) * 0.15)
            const lc = Math.cos(lookPitch)
            camera.lookAt(foot.x + Math.sin(foot.h) * 10 * lc, ey + Math.sin(lookPitch) * 10, foot.z + Math.cos(foot.h) * 10 * lc)
            // Einsteigen: Das Auge sitzt am Kopf der Figur, geht mit ihr tiefer und kippt beim Hineinducken zur Seite
            if ((jack || rear) && footMesh) { const hd = footMesh.children[0], sit = jack ? (jack.n.calm ? enterAt : jackAt)(jack.t).enter : 0, dip = Math.sin(Math.min(1, sit) * Math.PI), sd = jack?.n.side ?? 1; footMesh.updateWorldMatrix(true, true); hd.localToWorld(camera.position.set(0, 1.6 - dip * 0.22, 0.12)); camera.rotateZ(-sd * dip * 0.3); camera.rotateX(-dip * 0.22); camera.updateMatrixWorld() }
            // Salto und Rutsche: Der Kopf sitzt an der Figur, beim Salto dreht sich die Welt
            if ((trick || slide) && footMesh) { const hd = footMesh.children[0]; footMesh.updateWorldMatrix(true, true); hd.localToWorld(camera.position.set(0, 1.63, slide ? 0.1 : 0.07)); if (slide) camera.position.y += 0.16; if (trick) { camera.rotateY(trick.w); camera.rotateX(-trick.f) } camera.updateMatrixWorld() }
          } else if (ironOn && footMesh && !suitReady(footMesh) && !inB && foot.lvl !== -4) {
            // Anzug-Animation: Kamera VOR der Figur, langsam seitlich schwenkend – man sieht alle Teile
            const t = performance.now() / 1000, ang = foot.h + Math.sin(t * 0.9) * 0.55
            camera.position.set(foot.x + Math.sin(ang) * 3.6, foot.y + 1.5, foot.z + Math.cos(ang) * 3.6)
            camera.lookAt(foot.x, foot.y + 1.1, foot.z)
          } else if (air && camB) { const { f } = achsen(air), y = foot.y + PLANE_LEG[planeKind()!]; camera.lookAt(foot.x + f[0] * 7 + camB.u[0] * 2, y + f[1] * 7 + camB.u[1] * 2, foot.z + f[2] * 7 + camB.u[2] * 2)
          } else if (air) camera.lookAt(foot.x + Math.sin(foot.h) * 9, foot.y + PLANE_LEG[planeKind()!] + 1.5 + Math.sin(air.pitch) * 9, foot.z + Math.cos(foot.h) * 9)
          else if (locked && !planeOn && !drv && !mount && !trn && !seat && (foot.lvl ?? 0) === 0 && footKo <= 0 && !rescue) {
            // Schulterblick: Kamera hinter der rechten Schulter, die Bildmitte ist das Ziel; weicht Wänden aus
            const hh = foot.h + footOrbit, cp = Math.cos(lookPitch), sp0 = Math.sin(lookPitch), armed = !!gunNow(), dx = Math.sin(hh) * cp, dz = Math.cos(hh) * cp
            const suit = ironOn && hoverOn()
            aimBack += (((suit ? (aimHold ? 3.4 : 5.4) : aimHold ? 1.9 : armed ? 3.1 : 3.9) * footZoom) - aimBack) * Math.min(1, dt * 9); aimSide += ((suit ? 1.15 : armed || aimHold ? 0.72 : 0.45) - aimSide) * Math.min(1, dt * 9)
            duckCam += ((foot.du ? 0.58 : 0) - duckCam) * Math.min(1, dt * 10); const py = foot.y - duckCam + (foot.dv ? 0.75 : foot.sw ? 1.15 : 1.68), lay = inB ? layoutOf(inB) : null, fl = lay ? Math.max(0, Math.min(Math.floor((foot.y + 0.5) / lay.fh), lay.floors - 1)) : 0
            const anSchiff = foot.x > 700 && !foot.dv, amHof = inVilla(foot.x, foot.z, -4), vR = amHof ? villaRaum(foot.x, foot.y, foot.z) : null, okAt = (x: number, y: number, z: number) => (bkIn(x, y, z) || huetteIn(x, y, z) || bwIn(x, y, z) ? false : amHof && (villaPush(x, z, y - 0.2, 0.12) || (vR && y > vR.y1 - 0.2)) ? false : anSchiff && deckPush(x, z, y - 0.4, 0.16) ? false : foot!.dv ? inWater(x, z) && y > waterBed(x, z) + 0.35 && (y < waterLevel(x, z) - 0.35 || foot!.y > waterLevel(x, z) - 1.1) : inB && lay && inVault(foot!.x, foot!.z) && foot!.y < 3 ? x > vaultBox!.x0 && x < vaultBox!.x1 && z > vaultBox!.z0 && z < vaultBox!.z1 && y > 0.4 && y < 4.2 : inB && lay ? Math.abs(x - inB.x) < inB.w / 2 - 0.45 && Math.abs(z - inB.z) < inB.d / 2 - 0.45 && y > fl * lay.fh + 0.25 && y < (fl + 1) * lay.fh - 0.25 : y > camGround(x, z) + 0.25 && !((bb) => bb && y < roofSurf(bb, x, z) + 0.2)(buildingAt(x, z)))
            let t = 0.25; const at = (q: number): [number, number, number] => { const s0 = aimSide * Math.min(1, q / 1.2); return [foot!.x - dx * q - Math.cos(hh) * s0, py - sp0 * q, foot!.z - dz * q + Math.sin(hh) * s0] }
            const cas = !!casP && inB === casP.b
            for (let q = 0.4; q <= aimBack + 0.01; q += 0.2) { const o = at(q); if (!okAt(...o) || (cas && (innerWall(foot.x - casP!.b.x, foot.z - casP!.b.z, o[0] - casP!.b.x, o[2] - casP!.b.z) || (foot.z > casP!.b.z + CS.v0 && o[1] > 4.2)))) break; t = q }
            const c = at(Math.min(t, aimBack)); camera.position.set(...c); camera.lookAt(c[0] + dx * 20, c[1] + sp0 * 20, c[2] + dz * 20)
            if (footMesh && t < 0.75) footMesh.visible = false
          } else camera.lookAt(foot.x, foot.y + (planeOn ? 2.5 : drv ? 1.8 : 1.3), foot.z)
          if (!locked && !ego && !air) { const q = bkStrahl(foot.x, foot.y + 1.5, foot.z, camera.position.x, camera.position.y, camera.position.z) ?? huetteStrahl(foot.x, foot.y + 1.5, foot.z, camera.position.x, camera.position.y, camera.position.z) ?? bwStrahl(foot.x, foot.y + 1.5, foot.z, camera.position.x, camera.position.y, camera.position.z, true); if (q) { const k = Math.max(0.12, q.t * 0.94), c = camera.position; c.set(foot.x + (c.x - foot.x) * k, foot.y + 1.5 + (c.y - foot.y - 1.5) * k, foot.z + (c.z - foot.z) * k) } }
          if (crawl && vent) { const L = ventLen(vent), a = ventAt(vent, Math.max(0, Math.min(L, crawl.s))), b = ventAt(vent, Math.max(0, Math.min(L, crawl.s + crawl.dir * 1.6))); camera.position.set(a[0], a[1], a[2]); if (Math.hypot(b[0] - a[0], b[2] - a[2]) < 0.05) camera.up.set(0, 0, 1); camera.lookAt(b[0], b[1] + (b[1] === a[1] ? 0 : 0.01), b[2] + 0.001); if (footMesh) footMesh.visible = false }
          // Eigener Wert: die Autokamera zieht camera.fov in jedem Bild Richtung 62, dadurch kam der Zoom nie ganz an
          { const z = zoomOn && isSniper(gunNow()), t = z ? scopeF : aimHold && gunNow() ? 44 : air && egoOn && jetOn() ? (aimHold ? 46 : 70 + 9 * Math.min(1, air.v / 170) * air.thr) : 66; if (now - fussFovAt > 200) fussFov = camera.fov; fussFovAt = now; fussFov = Math.exp(Math.log(fussFov) + (Math.log(t) - Math.log(fussFov)) * Math.min(1, dt * (z ? 18 : 8))); camera.fov = fussFov }
        }
        const crn = activeCrane()
        if (crn) {
          // Kran-Minispiel: Kamera von oben über dem Schiff (oben auf dem Bildschirm = Richtung Meer)
          camera.up.set(1, 0, 0); camera.position.set(crn.camX, CRANE.camY, crn.camZ); camera.lookAt(crn.camX, 0, crn.camZ)
          camera.fov = 62
        } else if (activeForklift()) {
          // Gabelstapler: Kamera von oben über dem Hof (oben auf dem Bildschirm = Richtung Meer)
          const fk = activeForklift()!
          camera.up.set(1, 0, 0); camera.position.set(fk.camX, FORK.camY, fk.camZ); camera.lookAt(fk.camX, 0, fk.camZ)
          camera.fov = 62
        } else if (camera.up.x !== 0 && !planeOn) camera.up.set(0, 1, 0)
        if (camS) {
          const e = camS.list[camS.i], c = e.cam, tg = e.find()
          camera.position.set(c.x, c.y, c.z); camera.up.set(0, 1, 0)
          if (tg) camera.lookAt(tg.x, tg.y, tg.z); else camera.lookAt(c.x + Math.sin(c.yaw) * 10, c.y - 2.5, c.z + Math.cos(c.yaw) * 10)
          camera.fov = 62
        }
        if (foot && meer?.kamera(camera)) { if (footMesh && !(meer.modus() === 'ruder' && egoOn) && meer.modus() !== 'rov') footMesh.visible = false }
        if (foot && silv) silv.kamera(camera, egoNow(), dt)
        if (fotoS && (!foot || footKo > 0 || rescue || planeOn || drv || ironOn || meer?.lenkt())) fotoRef.current.aus()
        if (fotoS && foot) {
          const cp = Math.cos(lookPitch), sp0 = Math.sin(lookPitch), auge = foot.y + (foot.sw ? 1.15 : foot.du ? 1.1 : 1.68), hs = Math.sin(foot.h), hc = Math.cos(foot.h); camera.up.set(0, 1, 0)
          if (fotoS.selfie) { // das Handy am ausgestreckten Arm, leicht von oben
            let R = 1.02; const zu = shotWallT(foot.x, auge, foot.z, foot.x + hs * 1.4, auge + 0.15, foot.z + hc * 1.4); if (zu < 1.2) R = Math.max(0.55, zu - 0.15)
            camera.position.set(foot.x + hs * R - hc * 0.24, auge + 0.2 + sp0 * 0.3, foot.z + hc * R + hs * 0.24); camera.lookAt(foot.x + hc * 0.1, auge + 0.02, foot.z - hs * 0.1); camera.fov = 62 / fotoS.zoom ** 0.5
            if (footMesh) { footMesh.visible = true; const u = footMesh.userData as Record<string, import('three').Group | undefined>; if (u.armR) { u.armR.rotation.x = -1.42; u.armR.rotation.z = -0.12; if (u.elbowR) u.elbowR.rotation.x = -0.12 } }
          } else { camera.position.set(foot.x + hs * 0.14, auge, foot.z + hc * 0.14); camera.lookAt(foot.x + hs * 10 * cp, auge + sp0 * 10, foot.z + hc * 10 * cp); camera.fov = 60 / fotoS.zoom; if (footMesh) footMesh.visible = false }
        }
        if (table && foot) { const q = table.view(camera.aspect); camera.up.set(0, 1, 0); camera.position.set(...q.eye); camera.lookAt(...q.at); camera.fov = 52; if (footMesh) footMesh.visible = false }
        else if (tuneOn) { const pt = camera.aspect < 1, G = TUNER.garage; camera.up.set(0, 1, 0); camera.position.set(G.x + 2.6, 2.6, G.z - (pt ? 11 : 8.6)); camera.lookAt(G.x, pt ? -1.6 : -1, G.z); camera.fov = pt ? 60 : 50; myMesh.visible = true }
        camera.updateProjectionMatrix()
        { const q = boom.shake(); if (q > 0.01) { const a = q * q * (foot ? 0.09 : 0.06), t = now / 1000; camera.rotateX(Math.sin(t * 61) * a); camera.rotateY(Math.sin(t * 47 + 1) * a); camera.rotateZ(Math.sin(t * 38 + 2) * a * 1.4); camera.position.y += Math.sin(t * 53) * q * 0.18 } }
        if (camKick > 0.01) { camKick *= Math.exp(-dt * 11); if (foot) camera.rotateX(camKick * 0.012) }
        shakeK = foot ? 0 : easeShake(shakeK, car.bump > 0.2 || bumped ? car.hit : 0, dt); if (shakeK > 0) camera.position.y += Math.sin(now * 0.045) * shakeK * 0.22 // nur bei echtem Aufprall, nicht beim Streifen
        rs.follow.position.set(camera.position.x, 0, camera.position.z)
        rs.focus?.(camera.position.x, camera.position.z)
        if (isFree && go) {
          if (Math.abs(car.slip) > 0.15 && car.v > 8 && car.fly <= 0) { dCombo += car.v * Math.abs(car.slip) * dt * 2; dIdle = 0 } else if (dCombo > 0 && (dIdle += dt) > 0.9) {
            dTotal += Math.round(dCombo)
            if (dCombo > dBest) { dBest = dCombo; try { localStorage.setItem('vt-race-driftbest', String(Math.round(dBest))) } catch { /* ignorieren */ } }
            dCombo = 0; dIdle = 0
          }
        }
        { // Schatten rund um das, was die Kamera zeigt (etwas vor ihr)
          const me = replay?.focus ?? foot ?? car, my = replay ? replay.focus.y : foot ? foot.y : (car.y ?? 0)
          rs.frame(renderer, me.x + Math.sin(me.h) * 25, my, me.z + Math.cos(me.h) * 25, now / 1000, camera.fov)
          if (booting) {
            rs.grow(bootFrames++ < 2 ? 0 : covered.current ? 90 : 45)
            if (rs.vis) rs.vis.far = Math.min(9000, rs.vis.far * (1 + Math.min(rawDt, 0.3) * 1.6) + Math.min(rawDt, 0.3) * 220)
            tell('world', worldPart(rs.stages.progress, rs.stages.done, rs.vis?.far ?? 9000))
            if (rs.stages.done && (rs.vis?.far ?? 9000) >= 1200) { bootSlow += (rawDt - bootSlow) * 0.1; if ((bootWait += dt) > 0.6) { booting = false; if (rs.vis) { rs.vis.far = 1e9; rs.vis.buendeln = true } leuteVorrat(THREE); window.setTimeout(vorwaermen, 1500); if (gfxRef.current === 'auto') { const lv: Quality = saver || bootSlow > 1 / 22 ? (tablet ? 'fluessig' : 'niedrig') : bootSlow > 1 / 38 ? (tablet ? 'niedrig' : 'mittel') : beste; autoQ.level = lv; applyGfx(lv) } else gfxApply.current() } }
          } else if (covered.current) {
            // Welt steht, endgültige Grafikstufe ist gesetzt: alles einmal vorbereiten (Shader, Texturen), dann warten, bis die Bilder gleichmäßig kommen
            if (!warmed) {
              warmed = true; settle.hold = true
              const seen = new Set<unknown>(); if (!speicher) scene.traverse((o) => { const m = (o as import('three').Mesh).material; for (const x of Array.isArray(m) ? m : m ? [m] : []) if (!seen.has(x)) { seen.add(x); for (const v of Object.values(x)) if ((v as import('three').Texture | null)?.isTexture && (v as import('three').Texture).image && !seen.has(v)) { seen.add(v); renderer.initTexture(v as import('three').Texture) } } })
              void renderer.compileAsync(scene, camera).catch(() => undefined).then(() => { settle.hold = false })
            }
            tell('settle', settle.tick(rawDt)); if (settle.done) reveal()
          }
          const q = booting || hubOn.current ? null : autoQ.frame(rawDt); if (q && gfxRef.current === 'auto') applyGfx(q)
          else if (!booting && !hubOn.current && tablet && (gfxRef.current === 'auto' || gfxRef.current === 'fluessig') && dynRes.frame(rawDt)) { renderer.setPixelRatio(pixelRatio()); resize() }
        }
        fx.update(dt)
        { const rr = rrRef.current, far = rr ? rr + 60 : spaceVoid ? 200000 : camera.position.y > 300 ? 16000 : isCity ? 6500 : 4000, near = spaceVoid ? 3 : 0.3; if (camera.far !== far || camera.near !== near) { camera.far = far; camera.near = near; camera.updateProjectionMatrix(); const fg = scene.fog as { near: number; far: number } | null; if (fg) { fg.far = rr ? rr : camera.position.y > 300 || spaceVoid ? 1e6 : (isCity ? CITY_FOG : 1100); fg.near = rr ? rr * 0.45 : camera.position.y > 300 || spaceVoid ? 9e5 : isCity ? 500 : 200 } renderer.setPixelRatio(pixelRatio()); resize() } }
        applyGlow(THREE, myMesh, eff.kind, eff.ug); tickGlow(myMesh, now)
        for (const q of parked) { applyGlow(THREE, q.mesh, q.kind, q.ug ?? ''); tickGlow(q.mesh, now) }
        for (const q of remotes.values()) if (q.mesh && !q.wk) { applyGlow(THREE, q.mesh, q.kind, q.ug ?? ''); tickGlow(q.mesh, now) }
        if (safe.garage) { myMesh.visible = false; if (footMesh) footMesh.visible = false }
        spaceCamRef.current()
        snipeUiT += dt; if (snipeUiT > 0.1) { snipeUiT = 0; const k = Math.round(snipeOn * 10) / 10; snipeOn = 0; setSnipeUi((o) => (o === k ? o : k)) }
        tickReplay(dt)
        // Hinter dem Auto hebt sich die Kamera mit dem Auto über die Straßenwellen (nicht mit dem Boden unter ihr)
        carLift = foot || !isCity ? 0 : easeLift(carLift, cityLift(car.x, car.z, carY(car)), dt)
        chaseLift = isCity && !foot && lastCamEff !== 1 && !camS && !replay && !table && !tuneOn && !rescue ? carLift : null
        const camBack = isCity ? liftCamera(THREE, camera, chaseLift) : null
        tickLoad(now)
        { // Ich-Ansicht zu Fuß: eigener Körper ohne Kopf, davor Hände oder Waffe
          const eg = !!foot && !fotoS && egoNow() && !planeOn && !ironOn && !holeOn && !zoomOn && !drv && !seat && !replay && !table && !camS && !crawl && !rescue && footKo <= 0 && !hubOn.current, body = eg && !suitOn && !mount && !gond && !trn && !jack && !board && !rear && !rkFly && rkSeat < 0 && !!footMesh
          egoBody.set(body ? footMesh : null, !foot?.sw && !trick && !slide && lookPitch > -0.62)
          if (body && footMesh && foot) { footMesh.visible = true; if (!trick && !slide) { const sk = foot.dv ? 0.68 : foot.sw ? 0.2 + 0.42 * ((footMesh.userData.swimK as number | undefined) ?? 1) : 0.12 - 0.12 * Math.max(0, Math.min(1, -lookPitch / 1.1)); footMesh.position.x -= Math.sin(foot.h) * sk; footMesh.position.z -= Math.cos(foot.h) * sk; if (foot.sw && !foot.dv) footMesh.position.y -= 0.12 } }
          silvK.frei = null; if (silv) { silv.zeichne(camera, eg, footMesh, dt); silvK.frei = eg ? silv.ego() : null }
          const g = rearGun ? gunNow() : eg && egoOn && !foot?.sw && !trick && !slide && !jack && !rear && !board ? gunNow() : null, skM = (footMesh?.userData.mats as { skin?: import('three').MeshStandardMaterial } | undefined)?.skin
          viewGun.tick(g, { now, dt, kickAt: aimT, load: g ? mag.loading(g, now) : null, ads: aimHold && !rearGun, speed: foot ? foot.sp : 0, sleeve: wcRef.current || '#dc2626', hands: !eg || !foot || trick || slide || jack || board || rear || mount || gond || trn ? null : foot.sw ? (foot.dv ? 'dive' : 'swim') : silvK.frei ? 'frei' : inHand() === 'baton' ? 'baton' : gunNow() ? null : 'fist', frei: silvK.frei, strike: (now - lastPunch) / STRIKE_MS, blow: (footMesh?.userData.punchKind as number | undefined) ?? 1, ph: foot?.ph ?? 0, skin: skM?.color ? `#${skM.color.getHexString()}` : undefined, figur: footMesh })
        }
        tickKreuz(now)
        rs.vis?.begin(camera)
        viewGun.place(camera)
        if (cockOn && !replay) {
          const dr = ride ? remotes.get(ride) : undefined, kd = vehKind(), two = (isBike(kd) && kd !== 'ski') || kd === 'quad' || kd === 'jetski'
          if (two) mates.clear(); else mates.tick(crewSeats(), placesOf(kd), online?.userId ?? '', car.steer, now / 1000, rearIds())
          cock.set(kd, dr?.color ?? eff.color, two, wcRef.current || '#dc2626'); cock.tick(camera, cockBase, car.steer, Math.round(Math.abs(car.v) * 3.6), rearGun ? rearPlace(rearSlot()) : myPlace(), !ride && !nurSitz(), rearDoor)
        } else { cock.hide(); mates.clear() }
        { // Ich-Ansicht im Kampfjet: eigenes Cockpit, vom Jet selbst bleiben Rumpf und Flächen zu sehen
          const an = !!foot && !!air && jetOn() && egoOn && footKo <= 0 && !replay && !camS && !hubOn.current, pg = planeOn ? jetGroup() : undefined, haube = pg?.userData.hood as import('three').Object3D | undefined
          if (haube) haube.visible = !an; if (an && pg?.userData.pilot) (pg.userData.pilot as import('three').Object3D).visible = false
          if (an && foot && air) {
            const f0 = foot, a0 = air, grund = f0.y - airWorld.ground(f0.x, f0.z), z0 = kreuzZ?.get() ?? null, sh = Math.sin(f0.h), ch = Math.cos(f0.h), nr = (x: number, z: number) => ({ v: (x - f0.x) * sh + (z - f0.z) * ch, r: (z - f0.z) * sh - (x - f0.x) * ch }), H = AIRPORT.runway, hm = nr((H.x0 + H.x1) / 2, H.z)
            if (now - jetKonT > 200) { jetKonT = now; jetKon = jetZiele().flatMap((q) => { const t = q.get(); if (!t || Math.hypot(t.x - f0.x, t.z - f0.z) > 1500) return []; return [{ ...nr(t.x, t.z), feind: true, ziel: !!z0 && Math.hypot(z0.x - t.x, z0.z - t.z) < 3 }] }).slice(0, 24) }
            const rak = rockets.some((r) => !r.mine && !!r.home && Math.hypot(r.x - f0.x, r.y - f0.y, r.z - f0.z) < 700), runter = hochziehen(a0, grund)
            jetC.tick({ a: a0, grund, raketen: jetSlots.map((t) => Math.max(0, Math.min(1, 1 - (t - performance.now()) / 9000))), mg: mgHold.current || (locked && fireHold), ziel: z0 ? Math.hypot(z0.x - f0.x, z0.y - f0.y, z0.z - f0.z) : null, kontakte: jetKon, rakete: rak, hp: f0.hp, heim: { d: Math.hypot(hm.v, hm.r), p: Math.atan2(-hm.r, hm.v) }, auto: !!auto }, now, dt)
            if (runter && now - jetWarn > 650) { jetWarn = now; sfx('alarm', 14) }
          } else jetC.hide()
          const el = tunnelRef.current, tk = jetC.tunnel(); if (el) el.style.opacity = tk < 0.02 ? '0' : (tk * 0.85).toFixed(2)
        }
        // Unter Wasser: blaugrün, trüb in der Ferne
        const cp0 = camera.position, wetCam = isCity && cp0.y < 1 && inWater(cp0.x, cp0.z) && cp0.y < waterLevel(cp0.x, cp0.z) + waveHere(cp0.x, cp0.z), fog0 = scene.fog as import('three').Fog | null, bath = wetCam && inBad(cp0.x, cp0.z), keep = wetCam && fog0 ? { n: fog0.near, f: fog0.far, c: fog0.color.getHex(), b: scene.background, s: rs.sky.visible } : null
        if (keep && fog0) { const weit = meer?.sicht() || (cp0.x > 832 ? (meer?.tauchzeug() ? 44 : 27) : 0); fog0.color.set(bath ? 0x2b93b8 : weit > 100 ? 0x0f4152 : weit > 40 ? 0x0a2f3c : 0x124a55); fog0.near = weit > 45 ? 4 : 0.4; fog0.far = bath ? 42 : weit || 17; scene.background = fog0.color.clone(); rs.sky.visible = false }
        if (wetRef.current) wetRef.current.style.opacity = wetCam ? '1' : '0'
        if (!gfxLost && !clips.offen && !fotos.offen && (!hubOn.current || phoneLive.current)) { renderer.info.render.frame++ /* sonst lässt three nach jedem Schattenbild das Skelett der Figuren aus */; uhrGpu.an(); renderer.render(scene, camera); uhrGpu.aus(); if (fotoS?.will) { fotoS.will = false; fotos.nimm(renderer.domElement, fotoS.selfie) } bildN++; uhrGpu.bild(performance.now() - now0); clips.mitschnitt?.nimm(renderer.domElement, now, clipZeile); speicher?.tick(now / 1000) }
        memCheck(now)
        if (keep && fog0) { fog0.near = keep.n; fog0.far = keep.f; fog0.color.setHex(keep.c); scene.background = keep.b; rs.sky.visible = keep.s }
        rs.vis?.end()
        camBack?.()

        const live = foot ?? car, liveV = foot ? foot.sp : car.v
        if (online) {
          let others = 0, close = false; for (const r of remotes.values()) if (now - r.seen < 6000 && !/^(pk-|pb-|sw-|bot-)|w$/.test(r.id) && r.kind !== 'swatman') { others++; if (Math.hypot(r.x - live.x, r.z - live.z) < 260) close = true }
          const moving = Math.abs(liveV) > 0.25 || Math.hypot(live.x - sentAt.x, live.z - sentAt.z) > 0.05 || Math.abs(live.h - sentAt.h) > 0.04 || Math.abs((live.y ?? 0) - sentAt.y) > 0.05
          // Wichtiges (Schlag, Explosion, Umsteigen, k. o., Losfahren/Anhalten) geht sofort raus
          const key = [exN, punchN, ride ?? '', foot ? 1 : 0, eff.kind, finishedMs, rescue ? 1 : 0, Math.abs(liveV) > 0.25, gunNow() ?? '', myRole].join()
          const busy = pbots.length > 0 || !!wjagd?.da() || outbox.size > 0
          sbDue = now - lastSb > 1000 / netRate({ others, near: close, moving, busy, slow: now < netSlow }) || (key !== sentKey && now - lastSb > 60)
          netDue = sbDue || (!!net?.live && now - lastSend > 1000 / peerRate({ near: close, moving, busy }))
          if (netDue) sentKey = key
        } else netDue = false
        if (netDue && online) {
          lastSend = now; if (sbDue) lastSb = now; sentAt = { x: live.x, z: live.z, h: live.h, y: live.y ?? 0 }

          if (now - lastPark > (parked.some((p) => Math.abs(p.car.v) > 0.3) ? 700 : 2200)) { lastPark = now; parked.forEach((p) => p.fest === undefined && outbox.put({ u: pkId(p), x: p.car.x, z: p.car.z, h: p.car.h, v: p.car.v, t: 0, k: p.kind, c: p.color, ug: p.ug || undefined, ro: '', f: null, d: Math.round(p.car.dmg), sl: 0, fl: 0, lv: p.car.lvl ?? 0, y: Math.round((p.car.y ?? 0) * 10) / 10, pt: 0, n: 'Geparkt', hd: 0 })) }
          for (const pb of pbots) if (pb.w) outbox.put({ u: `${pb.id}w`, x: pb.w.x, z: pb.w.z, h: pb.w.h, v: pb.w.sp, wk: 1, t: 0, k: 'kleinwagen', c: '#1d4ed8', ro: 'c', f: null, d: 0, sl: 0, fl: 0, lv: 0, y: Math.round(pb.w.y * 10) / 10, pt: 0, n: pb.name, hd: 0 })
          if (now - lastMen > 190) { lastMen = now; for (const pb of pbots) for (const mn of pb.men ?? []) outbox.put({ u: mn.id, x: mn.w.x, z: mn.w.z, h: mn.w.h, v: mn.w.sp, wk: 1, t: 0, k: 'swatman', c: '#0f172a', ro: 'c', f: null, d: 0, sl: 0, fl: 0, lv: 0, y: Math.round(mn.w.y * 10) / 10, pt: 0, n: 'SWAT', hd: 0 }) }
          for (const b of wjagd?.liste() ?? []) outbox.put({ u: b.id, x: b.x, z: b.z, h: b.h, v: b.v, t: 0, k: b.art, c: W_SPEZ[b.art].farbe, ro: 'c', f: null, d: 0, sl: 0, fl: 0, lv: 0, y: 0, pt: 0, n: W_SPEZ[b.art].name, hd: 0 })
          for (const pb of [...pbots, ...(rescue?.amb ? [rescue.amb] : [])]) if (!pb.carGone) outbox.put({ ...(pb.tur ? { tw: [Math.round(pb.tur.y * 100) / 100, Math.round(pb.tur.p * 100) / 100] } : {}), u: pb.id, x: pb.car.x, z: pb.car.z, h: pb.car.h, v: pb.car.v, t: 0, k: pb.kind, c: pb.color, ro: 'c', f: null, d: 0, sl: Math.round(pb.car.slip * 100) / 100, fl: 0, lv: pb.car.lvl ?? 0, y: Math.round((pb.car.y ?? 0) * 10) / 10, pt: 0, n: pb.name, hd: 0 })
          send({ ...(outbox.size ? { q: outbox.take() } : {}), u: online.userId, x: car.x, z: car.z, h: car.h, v: foot ? foot.sp : car.v, wk: foot ? 1 : 0, wc: wcRef.current, of: foot && fitRef.current ? packFit(fitRef.current) : undefined, ex: exN, pc: punchN, rd: ride ?? '', ps: (!foot && platz) || undefined, gs: gunnerIn() ? 1 : undefined, bl: !foot && blauAn && myMesh.userData.siren ? 1 : undefined, t: car.total, k: eff.kind, c: eff.color, ug: eff.ug || undefined, ro: myRole === 'bandit' ? 'b' : myRole === 'cop' ? 'c' : '', f: finishedMs, wl: car.wl || undefined, d: Math.round(car.dmg), sl: Math.round(car.slip * 100) / 100, fl: Math.round(car.fly * 100) / 100, lv: car.lvl ?? 0, y: Math.round((car.y ?? 0) * 10) / 10, pt: Math.round((foot ? (air ? air.pitch : planeOn ? hover.pitch : 0) : pitchOf(car) - wheelie) * 100) / 100, rl: Math.round((foot && planeOn ? (air ? air.roll : hover.roll) : 0) * 100) / 100, n: online.name ?? me.name, bt: haveBaton() ? 1 : 0, gr: myMask(), ns: noStar() ? 1 : undefined, ws: foot && wing ? [1, Math.round(wing.g * 100) / 100, Math.round(wing.roll * 100) / 100] : foot && chute ? [2] : undefined, sf: meer?.netz(), tk: foot ? (slide ? [1, Math.round(slideAt(slide.id, slide.m).p * 100) / 100] : trick ? [0, trick.f, trick.w, trick.k, trick.d].map((v) => Math.round(v * 100) / 100) : foot.dv ? [2, Math.round(lookPitch * 90) / 100] : foot.du ? [3, 0] : undefined) : undefined, lw: leanOut ?? undefined, tw: tankOn() || swatOn() ? [Math.round(tur.y * 100) / 100, Math.round(tur.p * 100) / 100] : undefined, dn: rescue || gangS?.liegt() ? 1 : 0, dc: rescue?.claimed ?? '', od: dutyRef.current, hd: hiddenNow ? 1 : 0, ad: adminRef.current ? 1 : 0, ce: endInfo && now < endInfo.until ? endInfo.id : '', cw: endInfo?.win ?? '' }, sbDue)
        }
        if (now - lastHud > 110) {
          lastHud = now
          const pr = project(track, car.x, car.z, car.idx)
          const dot = Math.sin(car.h) * track.tx[pr.i] + Math.cos(car.h) * track.tz[pr.i]
          const ca = curveAhead(track, pr.i, 110)
          const count = go ? 0 : Math.ceil((startAt - now) / 1000)
          setHud({ alt: isCity ? Math.round(car.y ?? 0) : 0, speed: Math.round(Math.abs(foot ? foot.sp : car.v) * 3.6), lap: Math.min(laps, Math.max(1, lapNow + 1)), pos: rankNow(), of: 1 + botList.length + [...remotes.values()].filter((r) => !r.id.startsWith('pk-') && !r.id.startsWith('pb-') && !r.id.endsWith('w')).length, ms: finishedMs ?? raceMs, count, wrong: !isFree && dot < -0.3 && car.v > 4, curve: !isFree && Math.abs(ca.k) > 0.004 ? Math.sign(ca.k) : 0, curveDist: Math.round(ca.dist / 10) * 10, offroad: car.offroad, best: bestLap, dmg: Math.round(car.dmg), drift: Math.abs(car.slip) > 0.2 && car.v > 10, dp: dTotal, dc: Math.round(dCombo), db: Math.round(dBest), fly: Math.round(car.fly * 10) / 10, cool: Math.ceil(car.cool) })
          if (isCity) { const nv = navUiNow(), mx = foot ? 0 : Math.max(60, Math.ceil(((ride ? 260 : topNow ?? 240) * 1.08) / 20) * 20), k = JSON.stringify([nv, mx]); if (k !== dashKey) { dashKey = k; setDashUi({ nav: nv, max: mx }) } }
          if (chaseOn) {
            const list = [...remotes.values()].filter((r) => !r.id.startsWith('pb-') && !r.id.startsWith('pk-') && now - r.seen < 4000).map((r) => ({ id: r.id, name: r.name }))
            const key = list.map((x) => x.id + x.name).join('|')
            if (key !== peersKey) { peersKey = key; setPeers(list) }
          }
          { const bn = !foot && !ride && isBike(eff.kind) && eff.kind !== 'ski'; setBikeNow((o) => (o === bn ? o : bn)) }
          { // Entfernung in der Mitte des Zielfernrohrs
            let sd: number | null = null
            if (scoped()) {
              const ry = aimRay(); const RW = GUNS[gunNow() ?? 'sniper'].range; sd = RW
              if (ry) { const o = ry.origin, d = ry.direction, oy0 = o.y - cityLift(o.x, o.z, o.y); sd = Math.min(sd, shotWallT(o.x, oy0, o.z, o.x + d.x * RW, oy0 + d.y * RW, o.z + d.z * RW)); if (d.y < -0.002) sd = Math.min(sd, (oy0 - (foot?.y ?? 0)) / -d.y) }
              sd = Math.round(sd)
            }
            { const x = Math.round((66 / scopeF) * 2) / 2, d1 = sd; const mx = GUNS[gunNow() ?? 'sniper'].range; setScopeUi((o) => (d1 === null ? null : o && o.d === d1 && o.x === x && o.mx === mx ? o : { d: d1, x, mx })) }
          }
          if (isCity) { const n = (live.y ?? 0) < 12 && (live.y ?? 0) > -2 ? streetAt(live.x, live.z) ?? '' : ''; setStreet((o) => (o === n ? o : n)) }
          setInBush((o) => { const v = isCity && inPark(car.x, car.z); return o === v ? o : v })
          setRep((o) => { const hold = Math.ceil(car.hold ?? 0), cd = Math.max(0, Math.ceil((lastRepair + REPAIR_CD_MS - now) / 1000)); return o.hold === hold && o.cd === cd ? o : { hold, cd } })
          if (isCity) {
            const f = foot as Walker | null
            const pl: Wahl = f && vehHint(f) ? plaetzeNah(f)?.w ?? 0 : 0, near = vehHint(f) ?? '', leave = leaveHint() ?? ''
            const seat = f ? '' : `${ride ? occupants(ride) : occupants(online?.userId ?? '')}/${seatsOf(ride ? remotes.get(ride)?.kind ?? '' : eff.kind)}`
            const msg = performance.now() < footMsgT ? footMsg : ''
            { const pct = f && f.sw && !drown && swimT > 0.5 ? Math.max(0, Math.round((100 * (1 - swimT / SWIM_SECONDS)) / 5) * 5) : -1, dr = !!drown, air = f && f.sw && airS < AIR_S - 0.5 ? Math.max(0, Math.round((20 * airS) / AIR_S) * 5) : -1; setSwimUi((o) => (o.pct === pct && o.drown === dr && o.air === air ? o : { pct, drown: dr, air })) }
            const hp = Math.round(f ? f.hp : Math.max(0, myHp))
            const pn = spotHint(f)
            setPoiUi((o) => (o?.label === pn?.label && o?.kind === pn?.kind ? o : pn))
            { const ac = computeActs(), key = ac.map((a) => a.k + a.label).join('|'); setActs((o) => (o.map((a) => a.k + a.label).join('|') === key ? o : ac)); const mt = kmissionText(); setMissionTxt((o) => (o === mt ? o : mt)) }
            if (pn?.kind === 'vault' && now - lastBankPoll > 4000) { lastBankPoll = now; void raceBankStatus().then((w) => { if (!dead) setBankWait(w) }).catch(() => undefined) }
            setAirUi((o) => {
              if (!planeOn || !f) return o ? null : o
              const n: AirUi = { kmh: Math.round((air ? air.v : f.sp) * 3.6), alt: Math.max(0, Math.round(f.y - (f.y > 1000 ? 0 : airWorld.ground(f.x, f.z)))), thr: Math.round((air?.thr ?? 0) * 100), climb: Math.round(air ? (air.ground ? 0 : climbOf(air)) : hover.vy), stall: !!air?.stall, gear: (air?.gear ?? 1) > 0.5, ground: air ? air.ground : false, ship: !air, auto: !!auto, kunst: !!air && !!PLANES[planeKind() as PlaneKind]?.kunst }
              return o && (Object.keys(n) as (keyof AirUi)[]).every((q) => o[q] === n[q]) ? o : n
            })
            setDriveUi((o) => { const kmh = drv ? Math.round(Math.abs(drv.c.v) * 3.6) : -1; return kmh < 0 ? (o ? null : o) : o?.kmh === kmh ? o : { kmh } })
            { const b = foot?.lvl === -4; if (b !== bergAnRef.current) { bergAnRef.current = b; setBergAn(b) } }
            setFootUi((o) => (o.on === !!f && o.hp === hp && o.near === near && o.leave === leave && o.ko === footKo > 0 && o.n === parked.length && o.msg === msg && o.seat === seat && o.ride === (!!ride || nurSitz()) && o.pl === pl && o.nur === nurSitz() ? o : { on: !!f, hp, near, leave, ko: footKo > 0, n: parked.length, msg, seat, ride: !!ride || nurSitz(), pl, nur: nurSitz() }))
          }
          drawMini()
          drawCityMap()
          if (finishedMs !== null) {
            const fin = finishedMs
            const st: RaceStanding[] = [{ name: me.name, ms: fin, me: true }, ...botList.map((b) => ({ name: b.name, ms: b.finished })), ...[...remotes.values()].map((r) => ({ name: r.name, ms: r.ft }))]
            setDone((d) => (d ? { ...d, standings: st } : d))
          }
        }
      }
      // Nur in der Entwicklung: Zustand auslesen/setzen (für Browser-Tests); im fertigen Build entfällt der Block
      if (import.meta.env.DEV) (window as unknown as { __vtCity?: unknown }).__vtCity = { bauen: bauK, get polizei() { return pbots }, get streifen() { return patrols }, get zug() { return trn }, zugTreffer, zugAkt: trainAct, ichId: online?.userId, steuer: (p: Record<string, unknown>) => onSteuer?.(p), get parkAutos() { return pAuto }, get sicht() { return rs.vis },
        grube: () => grube, wjagd: () => wjagd, traeger: () => ({ x: SCHIFFE.traeger.x, z: SCHIFFE.traeger.z, h: SCHIFFE.traeger.h }), retter: () => retter, retterStart, einkauf: () => einkaufRef.current,
        insel: () => insel, gang: () => gangS, burg: () => burg, silv: () => silv, bau: () => bauS, villa: () => villa, kern: () => kern, mine: () => mine, delle: (x: number, z: number, s: number) => delle(x, 0.3, z, s), glas: () => glass, fremd: (l: HouseData[]) => { otherHs = l }, sterne: (n: number) => { startWanted('test', 'Test'); setStars(n); airWave() }, luft: () => airBots, jz: () => (kreuzZ ? { d: kreuzZ.d } : null), rakAll: () => rockets.filter((q) => q.all).length, kommt, geht, admin: (v: boolean) => { Object.defineProperty(adminRef, 'current', { get: () => v, set: () => undefined, configurable: true }) }, speicher, renderer, scene, camera, rs, THREE, entries, lookUp: (v: number) => { lookPitch = v }, water: () => ({ dv: foot?.dv, sw: foot?.sw, y: foot?.y, air: airS, trick, slide, live: wsp.live() }), slideGo: (id: SlideId) => { slide = { id, m: 0.4, v: 1.8 } }, trickGo, hunt: () => ({ on: hunted(), cuff: wanted.cuff, search: wanted.searching, garage: safe.garage, sees: copSees() }), chaseNow: (x: string) => startWanted(x, 'Test'), noStar: (v: boolean) => { noStarRef.current = v; setStars(stars) }, addStar, armyBot: (k: 'tank' | 'heli') => pbots.push(mkArmy(k, 0)),
        star: (n: number) => { setStars(n); armyWave() }, museum, wracks, brand, brennt: () => brennt, knall: autoKnall, oel: oelAn, park: (kind: string, x: number, z: number) => mkParked({ ...startCar(track, 0), x, z, h: 0, v: 0, y: 0 }, kind, '#3366aa', statsFor(kind, 100), 100, undefined, false), parkedN: () => parked.map((q) => [q.car.x, q.car.z, q.car.dmg]), husk: (kind: string, x: number, z: number, h: number) => { const m = rs.makeCar(kind, '#884422', '', false); mkHusk(m, { x, y: 0, z, h }, kind) }, cs: () => ({ cs, csVal, csN, crawl: csCrawl, needle: csNeedle, spot: foot ? csSpot(foot) : null }), csAct: () => foot && csAct(foot), csStart: (p: PlanId) => csStart.current(p), guards: () => guards?.men.map((q) => q && { u: q.u, v: q.v, hot: q.hot }), table: () => table, api: () => gameApi.current, pbots: () => pbots.map((q) => ({ x: q.car.x, z: q.car.z, w: q.w && [q.w.x, q.w.z], n: q.men?.length ?? 0 })), csSet: (q: Partial<CasinoJob>) => { if (cs) cs = { ...cs, ...q } }, hot: (v: boolean) => { hotCar = v }, sellCar, canSell, gold, rig: (m: import('three').Object3D) => openRig(THREE, m), convoy: () => ({ heist, pose: cvRoute ? cvPose(0) : null, live: cvLive(), bag: cvBag, cv, n: cvLoops.length }), cvPut, cvHit, crew: () => crew()?.id ?? null, gunner: () => gunnerIn(), rockets, shots, launch: launchRocket, look: (o: number, p: number) => { vOrbit = o; vPitch = p }, net, remotes, wire: () => ch, joined: () => sb?.state,
        gear: (l: string[]) => { applyGear(gearFromList(l)) }, weapon: (w: string) => weaponPickRef.current(w), footMesh: () => footMesh, bots: () => pbots.map((b) => [Math.round(b.car.x), Math.round(b.car.z), Math.round(b.car.v), b.w ? [b.w.x, b.w.z].map(Math.round) : 0, b.men?.length ?? 0, b.carGone ? 1 : 0]), pois, shops: rs.shops, vis: rs.vis, ground: hillH, lift: cityLift, packs: (n: number) => addPacks(n), hurt: (h: number) => { if (foot) foot = { ...foot, hp: h } }, liftCam: () => liftCamera(THREE, camera),
        board: (k: FlyKind, at: { x: number; y: number; z: number; h: number }) => boardPlane(k, at), duty: (k: 'p' | 'm' | 'f') => toggleDuty(k),
        vent: () => vent, crawl: () => crawl, near: () => (foot ? { pull: pullNear(foot)?.id ?? null } : null), pulled: (by: string) => pulledRef.current(by), ack: (id: string) => pullAckRef.current(id), dealer: () => spawnCar(), remote: (p: Record<string, unknown>) => onRLocal?.(p), quest: (id: string) => { questRef.current(id) }, place: (k: PlaceKey) => placeOf(k), jailMe: (n = 2) => { setStars(n); goJail() }, get: () => ({ breach, ventOpen, chase: chase ? { heist: chase.heist, extra: chase.extra, over: chase.over } : null, drill, jail, jack: jack?.t ?? null, patrols, tur, vPitch, board: board?.t ?? null, pbots, flight, evidence, fabJob, jailCells: cells, bars: () => barEl.current?.style.opacity, tools: toolsRef.current, leaveDoor: leaveDoor?.t ?? null, quest, robbery: robbery?.t ?? null, stars, locked, car, foot, eff: { ...eff }, planeOn, air, hover, drv, ironOn, ride, parked, npcs, soldiers, einsatz, aliens, spaceFx, suitOn, trn, msg: footMsg }),
        nav: (t: { x: number; z: number } | null) => navSetRef.current(t), glass, camGround, plane: (k: FlyKind, at: { x: number; y: number; z: number; h: number }) => boardPlane(k, at), air: (p: object) => { if (air) air = { ...air, ...p } }, amb: (c: { x: number; z: number; h: number }) => { mkParked({ ...startCar(track, 0), ...c, v: 0 }, 'ambulance', '#f8fafc', statsFor('ambulance', 170), 170, undefined, false) }, lost: () => lostJets.length || loose.length || eject, jetBoom,  boom: (x: number, y: number, z: number, s: number) => blastAt(x, y, z, undefined, s), crash: (dd: number, d: { x: number; z: number }) => { car = { ...car, dmg: Math.min(80, car.dmg + dd), wl: crumple(myMesh, { ...car, dmg: Math.min(80, car.dmg + dd) }, dd, d, eff.kind) } }, scope: () => ({ zoomOn, scopeF, fov: camera.fov }), carry: () => carryRef.current, rakete: (id: string) => { rkSeat = 0; rkGo(id) }, rkZeit: (t: number) => { if (rkFly) rkFly.t = t }, rkT: () => rkFly?.t, sperre: () => sperre, sonder, copNear: () => (foot ? copNear(foot) : null), umhauen: (m: import('three').Object3D, w: { x: number; y: number; z: number; h: number }) => umhauen(m, w), meer: () => meer, bruecken: () => BRUECKEN, farm: () => rs.farm, hof: () => hof, traffic: () => ({ npcs: npcs.map((n) => ({ x: n.car.x, z: n.car.z, h: n.car.h, v: n.car.v, w: n.wait, p: n.f.ziel, res: n.f.res, bt: n.f.blockT, hurt: n.hurt, k: n.kind })), pat: patrols.map((q) => ({ x: q.car.x, z: q.car.z, h: q.car.h, v: q.car.v, s: q.sleep })) }), iron: () => { adminRef.current = true; toggleIron() }, lockFake: (on: boolean) => { locked = on; setMouseLock(on) }, takeBag: () => takeBag(), bust: () => bust(), leanK: () => ({ k: lean.k, side: lean.side, ride }), orbit: () => ({ vOrbit, vPitch, footOrbit, lookPitch }),
        setCar: (p: Partial<Car>) => { car = { ...car, ...p } },
        veh: (k: string) => { setVehicle(k, k === 'swat' ? '#0b1220' : '#c81e1e', null, undefined, false); if (foot) intoCar() },
        setFoot: (p: Partial<Walker>) => { if (foot) foot = { ...foot, ...p } },
      }
      // Shader vorab übersetzen lassen, damit das erste Bild nicht lange hängt
      tell('shader', 0); await paint()
      if (dead) return
      const watch = window.setInterval(() => { const l = (renderer.info.programs ?? []) as unknown as Array<{ isReady?: () => boolean }>; if (l.length) tell('shader', l.filter((q) => q.isReady?.() !== false).length / l.length) }, 60)
      cleanups.push(() => window.clearInterval(watch))
      if (def.mode === 'city') { const p0 = foot ?? car; camera.position.set(p0.x, 3, p0.z - 8); rs.frame(renderer, p0.x, 0, p0.z, 0); await Promise.race([renderer.compileAsync(scene, camera).catch(() => undefined), new Promise((ok) => window.setTimeout(ok, 4000))]) }
      window.clearInterval(watch)
      if (dead) return
      if (city3d) { tell('world', 0); /* langsames Gerät: nicht losfahren lassen, solange noch Häuser oder Rutschen fehlen */ const t0 = performance.now(), cap = window.setInterval(() => { const t = performance.now() - t0; if ((t > 40000 && rs.stages.done && !booting) || t > 180000) { window.clearInterval(cap); reveal() } }, 1000); cleanups.push(() => window.clearInterval(cap)) } else reveal()
      raf = requestAnimationFrame(loop)
    })()

    return () => {
      dead = true
      cancelAnimationFrame(raf)
      cleanups.forEach((f) => f())
      if (sb && client) { const old = sb; sb = null; void client.removeChannel(old) }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const hold = (k: Key) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); inp.current[k] = true },
    onPointerUp: () => { inp.current[k] = false },
    onPointerCancel: () => { inp.current[k] = false },
    onLostPointerCapture: () => { inp.current[k] = false },
    onContextMenu: (e: React.SyntheticEvent) => e.preventDefault(),
  })
  /** Knopf mit eigener Wirkung beim Drücken und Loslassen (auch wenn der Finger herausrutscht) */
  const press = (on: () => void, off: () => void = () => undefined) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); on() },
    onPointerUp: off, onPointerCancel: off, onLostPointerCapture: off,
    onContextMenu: (e: React.SyntheticEvent) => e.preventDefault(),
  })
  const btn = 'select-none touch-none rounded-2xl border border-white/30 bg-black/45 font-bold text-white backdrop-blur active:bg-white/30'

  /** Regler des Superautos (Höchsttempo, Beschleunigung) */
  const supercarCtl = me.kind === 'supercar' && !chaseKind && (
          <div className="w-52 rounded-lg bg-black/45 px-3 py-2 text-xs text-white" role="group" aria-label="Höchstgeschwindigkeit">
            <p className="mb-1 flex justify-between"><span>Höchstgeschw.</span><b className="tabular-nums">{topKmh.toLocaleString('de-DE')} km/h</b></p>
            <input type="range" min={0} max={1000} aria-label="Höchstgeschwindigkeit in km/h" value={Math.round((1000 * Math.log(topKmh / TOP_MIN)) / Math.log(Math.max(maxTop, TOP_MIN * 2) / TOP_MIN))}
              onChange={(e) => applyTop(Math.round(TOP_MIN * Math.pow(Math.max(maxTop, TOP_MIN * 2) / TOP_MIN, Number(e.target.value) / 1000)))} className="w-full" />
            <div className="mt-1 flex gap-1">
              <button type="button" onClick={() => applyTop(topKmh / 2)} className="flex-1 rounded bg-white/15 py-1">÷2</button>
              <button type="button" onClick={() => applyTop(topKmh * 2)} className="flex-1 rounded bg-white/15 py-1">×2</button>
              <button type="button" onClick={() => applyTop(maxTop)} className="flex-1 rounded bg-white/15 py-1">Max</button>
            </div>
            {def.mode === 'city' && <label className="mt-2 flex items-center gap-2"><input type="checkbox" checked={supFly} onChange={(e) => applySupFly(e.target.checked)} /> In der Stadt fliegen erlauben</label>}
            <p className="mb-1 mt-2 flex justify-between"><span>Beschleunigung</span><b className="tabular-nums">×{accMul.toLocaleString('de-DE')}</b></p>
            <div className="flex gap-1" role="group" aria-label="Beschleunigung">
              {[0.25, 0.5, 1, 2, 5, 20].map((m) => <button key={m} type="button" onClick={() => applyAcc(m)} aria-pressed={accMul === m} className={`flex-1 rounded py-1 ${accMul === m ? 'bg-cyan-500 font-bold text-slate-950' : 'bg-white/15'}`}>{m.toLocaleString('de-DE')}</button>)}
            </div>
          </div>
        )

  return (
    <div ref={rootEl} data-stadt className={`select-none overflow-hidden bg-slate-900 ${gameUi || tunerUi ? 'vt-seated' : ''} ${hubUi ? 'vt-hub' : ''} ${replayUi ? 'vt-replay' : ''} ${fotoUi ? 'vt-foto' : ''} ${full ? `fixed inset-0 ${hubUi || home ? 'z-[40]' : 'z-[70]'}` : 'relative rounded-2xl'}`} style={{ height: full ? '100dvh' : 'min(72vh, 640px)', touchAction: 'none' }}>
      <div ref={mount} className="absolute inset-0" />
      {snipeUi > 0 && !replayUi && <div className="pointer-events-none absolute inset-0 z-20" role="status" style={{ boxShadow: `inset 0 0 ${60 + snipeUi * 120}px rgba(255,30,30,${0.25 + snipeUi * 0.5})` }}><p className="absolute left-1/2 top-[24%] w-64 -translate-x-1/2 rounded-xl bg-red-700/90 px-3 py-2 text-center text-sm font-black text-white">🎯 Scharfschütze zielt auf dich!<span className="mt-1 block h-1.5 overflow-hidden rounded bg-black/40"><span className="block h-full bg-white" style={{ width: `${snipeUi * 100}%` }} /></span></p></div>}
      {replayUi && <div className="vt-replay-ui absolute inset-0 z-[60]" role="dialog" aria-label="Wiederholung"><div className="absolute inset-x-0 top-0 h-[11%] bg-black" /><div className="absolute inset-x-0 bottom-0 h-[11%] bg-black" /><p className="absolute left-4 top-[13%] flex items-center gap-2 text-lg font-black italic text-white [text-shadow:0_2px_6px_#000]"><span className="h-3 w-3 animate-pulse rounded-full bg-red-500" />{replayUi.title}{replayUi.slow ? ' · Zeitlupe' : ''}</p>{replayUi.stamp && <p className="vt-stamp absolute left-1/2 top-[30%] border-[6px] border-red-500 px-6 py-2 text-4xl font-black italic text-red-500 sm:text-6xl">{replayUi.stamp}</p>}<button type="button" onClick={() => replaySkip.current()} className="absolute bottom-[13%] right-4 min-h-[44px] rounded-xl bg-white/90 px-4 text-sm font-bold text-slate-900">Überspringen</button></div>}
      {fotoUi && <div className="vt-foto-ui" role="group" aria-label="Handykamera"><div className="foto-rahmen" />{fotoUi.n > 0 && <div key={fotoUi.n} className="foto-blitz" />}
        <div className="foto-leiste"><button type="button" onClick={() => fotoRef.current.aus()}>Fertig</button><button type="button" onClick={() => fotoRef.current.zoom(fotoUi.zoom >= 5 ? 1 : fotoUi.zoom >= 2 ? 5 : 2)} aria-label={`Zoom ${fotoUi.zoom}-fach, ändern`}>{fotoUi.zoom}×</button>
          <button type="button" className="ausloeser" onClick={() => fotoRef.current.knips()} aria-label="Foto machen (F)" /><button type="button" onClick={() => fotoRef.current.dreh()} aria-pressed={fotoUi.selfie}>{fotoUi.selfie ? 'Nach vorn' : 'Selfie'}</button></div></div>}
      {gangUi && gangRef.current && <GangPanel api={gangRef.current} online={!!online} zu={() => setGangUi(false)} />}
      <FotoFenster chat={chatOk && !!online} />
      <button type="button" onClick={toggleFull} aria-label={full ? 'Vollbild beenden' : 'Vollbild'} aria-pressed={full} className="absolute left-1/2 top-2 z-20 -translate-x-1/2 rounded-lg bg-black/45 px-2.5 py-1 text-xs text-white">{full ? '⤢ Vollbild aus' : '⤢ Vollbild'}</button>
      {!ready3d && !loadErr && <div className="absolute inset-0 z-40 grid place-items-center bg-slate-950 text-center text-white" role="status"><div className="w-64 max-w-[80vw]"><p className="text-5xl font-black tabular-nums">{bootPct} %</p><div className="mt-4 h-3 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={bootPct} aria-label="Fortschritt"><div className="h-full rounded-full bg-sky-400 transition-[width] duration-200" style={{ width: `${bootPct}%` }} /></div><p className="mt-3 text-sm font-bold">{def.mode === 'city' ? 'Die Stadt wird aufgebaut …' : 'Strecke wird geladen …'}</p><p className="mt-6 font-mono text-xs text-slate-400">Update {APP_UPDATE}</p></div></div>}
      {netBad && <button type="button" onClick={openNet} className="absolute left-1/2 top-12 z-20 min-h-[40px] -translate-x-1/2 rounded-lg bg-amber-600/90 px-3 py-1 text-xs font-bold text-white" aria-label="Verbindung ansehen"><span role="status">{netBad} – verbinde neu …</span> <u>Mehr Infos</u></button>}
      {netView && <NetPanel view={netView} busy={netBusy} onCheck={() => netApi.current?.check()} onRetry={() => { netApi.current?.retry(); if (netApi.current) setNetView(netApi.current.view()) }} onWahl={(w) => { netApi.current?.wahl(w); if (netApi.current) setNetView(netApi.current.view()) }} onClose={() => { netOpen.current = false; setNetView(null) }} />}
      {gfxLostUi && <div className="absolute inset-0 z-50 grid place-items-center bg-slate-950/85 p-6 text-center text-white" role="alert"><div><p className="text-lg font-bold">Die Grafik wird neu geladen …</p><p className="mt-1 text-sm text-slate-300">Dein Gerät hatte zu wenig Speicher.</p><button type="button" onClick={() => window.location.reload()} className="mt-4 min-h-[48px] rounded-xl bg-sky-500 px-5 font-bold text-slate-950">Spiel neu starten</button></div></div>}
      {loadErr && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-rose-200">{loadErr}</p>}
      {scopeUi !== null && (
        <div className="pointer-events-none absolute inset-0" aria-label="Zielfernrohr" role="img" style={{ background: 'radial-gradient(circle at 50% 50%, transparent 0, transparent 38vmin, rgba(0,0,0,.55) 40vmin, #000 41.5vmin)' }}>
          <svg viewBox="-100 -100 200 200" className="absolute left-1/2 top-1/2 h-[84vmin] w-[84vmin] -translate-x-1/2 -translate-y-1/2">
            <circle r="97" fill="none" stroke="#000" strokeWidth="6" /><circle r="93.5" fill="none" stroke="#334155" strokeWidth="0.8" />
            <g stroke="#05070a"><path d="M-94 0H-34M34 0H94M0 34V94M0 -94V-34" strokeWidth="2.6" /><path d="M-34 0H-3M3 0H34M0 -34V-3M0 3V34" strokeWidth="0.6" />
              {[-28, -21, -14, -7, 7, 14, 21, 28].map((q) => <path key={q} d={`M${q} -1.6V1.6M-1.6 ${q}H1.6`} strokeWidth="0.7" />)}</g>
            <circle r="0.9" fill="#ff2a2a" />
            <text x="40" y="52" fontSize="7" fontWeight="bold" fill="#ff5a4a" fontFamily="monospace">{scopeUi.d >= scopeUi.mx ? `${scopeUi.mx}+` : scopeUi.d} m</text>
            <text x="-62" y="52" fontSize="7" fontWeight="bold" fill="#ff5a4a" fontFamily="monospace">{scopeUi.x.toLocaleString('de-DE')}×</text>
          </svg>
        </div>
      )}
      {scopeUi !== null && !finePointer && <div className="absolute right-3 top-1/2 z-30 grid -translate-y-1/2 gap-2">{([[1, '+', 'Näher heran'], [-1, '−', 'Weiter weg']] as const).map(([d, t, l]) => <button key={d} type="button" aria-label={l} {...press(() => { zoomRichtung.current = d }, () => { zoomRichtung.current = 0 })} className={`${btn} h-16 w-16 text-3xl`}>{t}</button>)}</div>}
      {cashUi && <div className="pointer-events-none absolute left-1/2 top-[12.5rem] z-20 max-w-[86vw] -translate-x-1/2 rounded-2xl border border-amber-300/50 bg-black/70 px-4 py-1.5 text-center text-white" role="status"><p className="text-xs font-semibold text-amber-100">{cashUi.icon} {cashUi.text}</p><p key={cashUi.val ?? 'x'} className="cash-pop text-lg font-black tabular-nums text-amber-300">💰 {cashUi.val !== null ? `${cashUi.val.toLocaleString('de-DE')} Coins` : cashUi.info}</p></div>}
      {gameUi && gameApi.current && <CasinoGames key={gameUi} game={gameUi} api={gameApi.current} onClose={() => gameStop.current()} />}
      {tunerUi && <TunerPanel ui={tunerUi} coins={wallet?.balance ?? null} onPaint={(c) => tuneRef.current.paint(c)} onGlow={(c) => tuneRef.current.glow(c)} onUp={(p) => tuneRef.current.up(p)} onClose={() => tuneRef.current.close()} />}
      {zweiUi && !tunerUi && <div className="pointer-events-none absolute left-1/2 top-[6.8rem] z-20 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-amber-300/60 bg-black/70 px-3 py-1.5 text-white" role="status" aria-label="Münz-Kompass">
        {zweiUi.d !== null ? <><svg width="26" height="26" viewBox="-13 -13 26 26" aria-hidden style={{ transform: `rotate(${zweiUi.deg}deg)` }}><path d="M0-11 8 9 0 4-8 9Z" fill="#ffc83a" stroke="#7a4f06" /></svg><p className="text-sm font-black tabular-nums text-amber-200">{zweiUi.d} m{zweiUi.roof ? ' · Dach' : ''}</p></> : <p className="text-sm font-black text-amber-200">Alle Münzen gefunden!</p>}
        <div className="w-24"><p className="text-[10px] font-bold leading-none text-amber-100">Gold-Turbo</p><div className="mt-1 h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full bg-amber-400" style={{ width: `${zweiUi.charge * 100}%` }} /></div></div>
      </div>}
      {csOpen && def.mode === 'city' && <CasinoPanel onPick={(p) => csStart.current(p)} onClose={() => setCsOpen(false)} />}
      {eraseUi !== null && <div className="pointer-events-none absolute left-1/2 top-[17rem] z-20 w-60 -translate-x-1/2 text-center text-sm font-bold text-white [text-shadow:0_1px_4px_#000]" role="status"><p>🗂️ Akte löschen</p><div className="mt-1 h-3 overflow-hidden rounded-full bg-black/60"><div className="h-full bg-sky-400" style={{ width: `${eraseUi}%` }} /></div></div>}
      {robUi !== null && <div className="pointer-events-none absolute left-1/2 top-[17rem] z-20 w-60 -translate-x-1/2 text-center text-sm font-bold text-white [text-shadow:0_1px_4px_#000]" role="status"><p>💰 Geld einpacken</p><div className="mt-1 h-3 overflow-hidden rounded-full bg-black/60"><div className="h-full bg-emerald-400" style={{ width: `${robUi}%` }} /></div></div>}
      {bikeNow && (
        <button type="button" aria-label="Wheelie" onPointerDown={() => { wheelieKey.current = true }} onPointerUp={() => { wheelieKey.current = false }} onPointerLeave={() => { wheelieKey.current = false }} onPointerCancel={() => { wheelieKey.current = false }} className={`${btn} absolute bottom-44 right-3 z-20 px-3 py-2 text-sm`}>🏍 Wheelie (Leertaste)</button>
      )}
      {bikeNow && (
        <div ref={wlEl} className="pointer-events-none absolute bottom-28 left-1/2 w-56 -translate-x-1/2 text-center text-white opacity-0 transition-opacity [text-shadow:0_1px_3px_#000]" aria-hidden>
          <div className="relative h-3 rounded-full" style={{ background: `linear-gradient(90deg,#475569 0%,#475569 ${Math.round((BALANCE / OVER) * 100) - 14}%,#22c55e ${Math.round((BALANCE / OVER) * 100) - 12}%,#22c55e ${Math.round((BALANCE / OVER) * 100) + 12}%,#ef4444 ${Math.round((BALANCE / OVER) * 100) + 16}%,#ef4444 100%)` }}><span className="absolute -top-1 h-5 w-1.5 -translate-x-1/2 rounded bg-white shadow" /></div>
          <p className="mt-1 text-lg font-black tabular-nums">0</p>
          <p className="text-[11px]">Halten = oben bleiben · kurz loslassen oder S = senken</p>
        </div>
      )}
      {/* Anzeigen */}
      <div className="pointer-events-none absolute left-3 top-3 space-y-1 text-white [text-shadow:0_1px_3px_#000]">
        {def.mode === 'city' ? (hud.dc > 0 && !footUi.on && <p className="text-sm font-bold text-amber-200">Drift +{hud.dc.toLocaleString('de-DE')} · gesamt {hud.dp.toLocaleString('de-DE')}</p>) : isFreeUi ? (
          <>
            <p className="text-sm font-semibold">Drift-Punkte</p>
            <p className="text-3xl font-black leading-none">{hud.dp.toLocaleString('de-DE')}</p>
            <p className="text-lg font-bold text-amber-200">{hud.dc > 0 ? `Serie +${hud.dc.toLocaleString('de-DE')}` : ' '}</p>
            <p className="text-xs text-amber-200">Beste Serie {hud.db.toLocaleString('de-DE')}</p>
          </>
        ) : (
          <>
            <p className="text-3xl font-black leading-none">{hud.pos}<span className="text-lg font-bold">/{hud.of}</span></p>
            <p className="text-sm font-semibold">Runde {hud.lap}/{laps}</p>
            <p className="font-mono text-sm">{fmt(hud.ms)}</p>
            {hud.best > 0 && <p className="text-xs text-amber-200">Beste Runde {fmt(hud.best)}</p>}
          </>
        )}
      </div>
      {def.mode === 'city' && mapUi.on && <canvas ref={cmini} width={220} height={220} aria-label="Karte" style={{ width: mapPx, height: mapPx }} className={`absolute right-2 top-2 rounded-full bg-black/40 ${ironUi || holeUi ? 'pointer-events-auto cursor-crosshair ring-2 ring-red-500' : 'pointer-events-none'}`}
        onPointerDown={ironUi || holeUi ? (e) => {
          e.stopPropagation()
          const r = e.currentTarget.getBoundingClientRect(), S = 220, cx = S / 2, k = (S / 2 - 3) / MAP_RANGES[mapUi.r]
          const a = ((e.clientX - r.left) / r.width * S - cx) / k, b = (cx - (e.clientY - r.top) / r.height * S) / k
          const { x, z, h } = mapPos.current, ch = Math.cos(h), sh = Math.sin(h)
          const t = { x: x + (-ch * a + sh * b), z: z + (sh * a + ch * b) }; if (holeUi) holeStrikeRef.current(t.x, t.z); else bombRef.current(t.x, t.z)
        } : undefined} />}
      {def.mode === 'city' && (
        <div data-hud className="absolute right-2 z-20 text-right" style={{ top: (mapUi.on ? mapPx : 0) + 12 }}>
          {street && <p className="pointer-events-none absolute -top-5 right-0 whitespace-nowrap rounded bg-black/50 px-1.5 text-xs font-bold text-white [text-shadow:0_1px_3px_#000]">{street}</p>}
          <div className="leiste" role="group" aria-label="Menü">
            <button type="button" onClick={() => setQuestOpen(true)} title="Aufträge (J)"><Icon n="liste" />Aufträge</button>
            <button type="button" onClick={() => setBigMap(true)} title="Karte (M)"><Icon n="karte" />Karte</button>
            {chatOk && <button type="button" data-selbst onClick={() => chatKey.current()} title="Chat (T)"><Icon n="chat" />Chat{(chatBox.unread.get('') ?? 0) > 0 && <span className="app-punkt">{chatBox.unread.get('')}</span>}</button>}
            <button type="button" data-selbst onClick={() => hubAsk.current('/handy')} title="Handy (Tab)"><Icon n="handy" />Handy{chatBox.unreadAll - (chatBox.unread.get('') ?? 0) > 0 && <span className="app-punkt">{chatBox.unreadAll - (chatBox.unread.get('') ?? 0)}</span>}</button>
            {chatOk && <button type="button" data-selbst onClick={() => { setMapPanel(false); setFunkAuf((o) => !o) }} aria-expanded={funkAuf} title="Sprechen" className={funkBox.an ? '!text-emerald-300' : ''}><Icon n={funkBox.an && !funkBox.mic ? 'stumm' : 'mikro'} />Sprechen</button>}
            <button type="button" onClick={() => { setFunkAuf(false); setMapPanel((o) => !o) }} aria-expanded={mapPanel} title="Einstellungen"><Icon n="regler" />Optionen</button>
          </div>
          {chatOk && ready3d && !mapPanel && <FunkLeiste offen={funkAuf} platz={tunerUi || gameUi || replayUi || planeUi ? 0 : !footUi.on || driveUi ? 134 : dashUi.nav ? 50 : 0} />}
          {mapPanel && (
            <div className="mt-1 max-h-[60vh] w-60 space-y-2 overflow-y-auto rounded-xl bg-slate-900/95 p-3 text-left text-xs text-white" role="group" aria-label="Karten-Einstellungen">
              <label className="flex items-center justify-between"><span>Karte anzeigen</span><input type="checkbox" className="h-5 w-5" checked={mapUi.on} onChange={(e) => setMap({ on: e.target.checked })} /></label>
              <div>
                <p className="mb-1 flex justify-between"><span>Reichweite</span><b className="tabular-nums">{MAP_RANGES[mapUi.r].toLocaleString('de-DE')} m</b></p>
                <input type="range" min={0} max={MAP_RANGES.length - 1} step={1} value={mapUi.r} aria-label="Reichweite der Karte" onChange={(e) => setMap({ r: Number(e.target.value) })} className="w-full" />
                <p className="flex justify-between text-[10px] text-slate-400"><span>nah, groß</span><span>weit, klein</span></p>
              </div>
              <div>
                <p className="mb-1">Größe</p>
                <div className="flex gap-1" role="group" aria-label="Größe der Karte">{['Klein', 'Mittel', 'Groß'].map((n, k) => <button key={n} type="button" aria-pressed={mapUi.s === k} onClick={() => setMap({ s: k })} className={`flex-1 rounded py-1 ${mapUi.s === k ? 'bg-cyan-500 font-bold text-slate-950' : 'bg-white/15'}`}>{n}</button>)}</div>
              </div>
              <div className="border-t border-white/15 pt-2">
            {def.mode === 'city' && <label className="mb-2 flex items-center justify-between gap-2 rounded bg-white/10 p-2"><span><b className="block">Rechts wischen dreht die Figur</b><span className="text-[11px] text-slate-300">Der Joystick läuft dann auch nach links und rechts (Tablet und Handy)</span></span><input type="checkbox" className="h-5 w-5 shrink-0" checked={swipeTurn} onChange={(e) => { swipeRef.current = e.target.checked; setSwipeTurn(e.target.checked); lsSet('vt-race-swipe', e.target.checked ? '1' : '0') }} /></label>}
            <p className="mb-1 flex justify-between"><span>Joystick-Drehung</span><b className="tabular-nums">×{joyTurn.toLocaleString('de-DE')}</b></p>
            <div className="flex gap-1" role="group" aria-label="Joystick-Drehempfindlichkeit">
              {[0.2, 0.35, 0.5, 0.75, 1].map((m) => <button key={m} type="button" onClick={() => applyJoyTurn(m)} aria-pressed={joyTurn === m} className={`flex-1 rounded py-1 ${joyTurn === m ? 'bg-cyan-500 font-bold text-slate-950' : 'bg-white/15'}`}>{m.toLocaleString('de-DE')}</button>)}
            </div>
            {finePointer && <><p className="mb-1 mt-2 flex justify-between"><span>Maus-Tempo</span><b className="tabular-nums">×{mouseSpeed.toLocaleString('de-DE')}</b></p>
            <div className="flex gap-1" role="group" aria-label="Maus-Tempo">{[0.5, 0.75, 1, 1.5, 2].map((m) => <button key={m} type="button" aria-pressed={mouseSpeed === m} onClick={() => { mouseSpeedRef.current = m; setMouseSpeed(m); lsSet('vt-race-mouse', String(m)) }} className={`flex-1 rounded py-1 ${mouseSpeed === m ? 'bg-cyan-500 font-bold text-slate-950' : 'bg-white/15'}`}>{m.toLocaleString('de-DE')}</button>)}</div></>}
            <p className="mb-1 mt-2 flex items-center justify-between"><span>Farbe der Figur</span>
              <span className="flex items-center gap-1"><input type="color" aria-label="Figurenfarbe" value={wcUi || '#94a3b8'} onChange={(e) => applyWc(e.target.value)} className="h-6 w-10 rounded" />
                <button type="button" onClick={() => applyWc('')} className="rounded bg-white/15 px-2 py-1">Auto</button></span></p>
            {supercarCtl}
            <p className="mb-1 mt-2">Grafik</p>
            <div className="grid grid-cols-3 gap-1" role="group" aria-label="Grafikstufe">
              {([['auto', 'Auto'], ['fluessig', 'Flüssig'], ['niedrig', 'Niedrig'], ['mittel', 'Mittel'], ['hoch', 'Hoch']] as const).map(([q, n]) => <button key={q} type="button" onClick={() => pickGfx(q)} aria-pressed={gfxPick === q} className={`flex-1 rounded py-1 ${gfxPick === q ? 'bg-cyan-500 font-bold text-slate-950' : 'bg-white/15'}`}>{n}</button>)}
            </div>
            {gfxPick === 'fluessig' && <p className="mt-1 text-xs text-white/80">Einfaches Licht ohne Schatten und Spiegelungen. Am besten für ältere iPads.</p>}
            <div className="mt-2 flex gap-1">
              <button type="button" onClick={() => setFpsOn((v) => !v)} aria-pressed={fpsOn} className={`flex-1 rounded py-1.5 ${fpsOn ? 'bg-emerald-500 font-bold text-slate-950' : 'bg-white/15'}`}>FPS anzeigen</button>
              <button type="button" onClick={() => { setHudEdit(true); setMapPanel(false) }} className="flex-1 rounded bg-white/15 py-1.5">Knöpfe verschieben</button>
            </div>
            {netInfo && <p className="mt-2 text-xs text-white/80" role="status">{netInfo.mode === 'supabase' ? 'Verbindung: Supabase' : netInfo.all === 0 ? 'Verbindung: Peer · niemand sonst da' : `Verbindung: Peer · ${netInfo.direct} von ${netInfo.all} direkt, Rest über Supabase`}</p>}
            {netInfo && <button type="button" onClick={() => { setMapPanel(false); openNet() }} className="mt-1 w-full rounded bg-white/15 py-1.5">Verbindung prüfen</button>}
            <p className="mb-1 mt-2 flex justify-between"><span>Nur im Umkreis rendern</span><b className="tabular-nums">{rrUi ? `${rrUi} m` : 'aus'}</b></p>
            <div className="flex gap-1" role="group" aria-label="Render-Umkreis">
              {[0, 250, 500, 900].map((m) => <button key={m} type="button" onClick={() => applyRr(m)} aria-pressed={rrUi === m} className={`flex-1 rounded py-1 ${rrUi === m ? 'bg-cyan-500 font-bold text-slate-950' : 'bg-white/15'}`}>{m === 0 ? 'Aus' : m}</button>)}
            </div>
            <p className="mb-1 mt-2">Minecraft-Skin {skinAllowed ? '' : '(nur Pro)'}</p>
            {skinAllowed ? (
              <div className="flex items-center gap-1">
                <label className="flex-1 cursor-pointer rounded bg-white/15 px-2 py-1 text-center">PNG wählen<input type="file" accept="image/png" className="sr-only" onChange={(e) => { pickSkin(e.target.files?.[0]); e.target.value = '' }} /></label>
                {skinUi && <button type="button" onClick={() => applySkin('')} className="rounded bg-white/15 px-2 py-1">Entfernen</button>}
              </div>
            ) : <p className="text-slate-400">Mit Pro kannst du deinen Minecraft-Skin importieren.</p>}
            {skinErr && <p className="mt-1 text-rose-300">{skinErr}</p>}
              </div>
            </div>
          )}
        </div>
      )}
      {!isFreeUi && <canvas ref={mini} width={220} height={160} className="pointer-events-none absolute right-2 top-2 h-[84px] w-[116px] rounded-xl bg-black/35 sm:h-[120px] sm:w-[165px]" aria-label="Streckenkarte" />}
      {def.mode === 'city' && ready3d && !tunerUi && !gameUi && !replayUi && !planeUi && (dashUi.nav || !footUi.on || driveUi) && <div className="pointer-events-none absolute right-2 z-10" style={{ top: (mapUi.on ? mapPx : 0) + 50 }}><DriveHud kmh={driveUi ? driveUi.kmh : footUi.on ? null : hud.speed} max={driveUi ? 60 : dashUi.max} nav={dashUi.nav} /></div>}
      {!(def.mode === 'city' && footUi.on && !driveUi) && <div className="pointer-events-none absolute right-3 top-[100px] text-right text-white [text-shadow:0_1px_3px_#000] sm:top-[135px]" style={def.mode === 'city' ? { top: (mapUi.on ? mapPx : 0) + 162 } : undefined}>
        {def.mode !== 'city' && <><p className="text-3xl font-black leading-none tabular-nums">{hud.speed}</p><p className="text-xs">km/h</p></>}
        {!driveUi && <>
        <div className="ml-auto mt-1 h-2 w-20 overflow-hidden rounded bg-black/50" role="img" aria-label={`Schaden ${hud.dmg} Prozent`}><div className={`h-full ${hud.dmg > 70 ? 'bg-rose-500' : hud.dmg > 35 ? 'bg-amber-400' : 'bg-emerald-400'}`} style={{ width: `${hud.dmg}%` }} /></div>
        <p className="text-[10px]">Schaden {hud.dmg}%</p>
        {hud.drift && <p className="text-xs font-bold text-amber-200">DRIFT!</p>}
        {flyer && def.mode === 'city' && <p className={`text-xs font-bold ${hud.alt > 1 ? 'text-cyan-300' : 'text-emerald-300'}`}>{hud.alt > 1 ? `Höhe ${hud.alt} m` : 'Fliegen: Taste halten (E)'}</p>}
        {flyer && def.mode !== 'city' && <p className={`text-xs font-bold ${hud.fly > 0 ? 'text-cyan-300' : hud.cool > 0 ? 'text-slate-300' : 'text-emerald-300'}`}>{hud.fly > 0 ? `FLUG ${hud.fly.toFixed(1)} s` : hud.cool > 0 ? `Laden ${hud.cool} s` : 'Flug bereit (E)'}</p>}
        </>}
      </div>}
      {hud.dmg >= 100 && <p className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 rounded-lg bg-rose-700 px-3 py-1 text-sm font-bold text-white">Totalschaden! R = Werkstatt (3 s Pause)</p>}
      {hud.curve !== 0 && hud.count === 0 && (
        <div className={`pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-amber-400/90 px-4 py-1 text-sm font-bold text-slate-900`} role="status">
          {hud.curve < 0 ? '◀◀ Linkskurve' : 'Rechtskurve ▶▶'} · {hud.curveDist} m
        </div>
      )}
      {(footUi.on || footUi.hp < perksUi.hearts) && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 w-36 -translate-x-1/2 text-center text-xs text-white [@media(max-width:640px)]:bottom-[250px]">
          <div className="h-3 overflow-hidden rounded-full bg-black/55"><div className={`h-full ${footUi.hp > perksUi.hearts / 2 ? 'bg-emerald-500' : footUi.hp > perksUi.hearts / 4 ? 'bg-amber-400' : 'bg-rose-500'}`} style={{ width: `${Math.min(100, (footUi.hp / perksUi.hearts) * 100)}%` }} /></div>
          <p className="mt-0.5 [text-shadow:0_1px_4px_#000]">❤ {footUi.hp}</p>
        </div>
      )}
      {reviveUi.mine && (
        <div className="absolute inset-x-0 top-1/3 z-20 grid justify-items-center gap-2 px-4 text-center">
          <p className="pointer-events-none text-2xl font-black text-rose-200 [text-shadow:0_3px_12px_#000]">Du bist bewusstlos – Hilfe ist unterwegs</p>
          <button type="button" disabled={reviveUi.busy} onClick={() => reviveRef.current()} className="min-h-[48px] rounded-xl border border-white/40 bg-emerald-400 px-4 text-sm font-bold text-slate-950 disabled:opacity-60">{isAdmin || pro ? 'Sofort wiederbeleben (G) – gratis' : 'Sofort wiederbeleben (G) – 10 Coins'}</button>
        </div>
      )}
      {fpsOn && <Movable id="fps" label="FPS" edit={hudEdit} layout={hudPos} onMove={moveHud} className="pointer-events-none absolute right-24 top-2 z-30"><div className="rounded-lg bg-black/60 px-2 py-1 font-mono text-sm font-bold text-emerald-300">{fpsVal} FPS</div></Movable>}
      <Movable id="poi" label="Aktion (G)" edit={hudEdit} layout={hudPos} onMove={moveHud} className="pointer-events-none absolute bottom-60 right-3 z-20 flex flex-col items-end gap-2 sm:bottom-36"><div className="pointer-events-auto flex flex-col items-end gap-2">
      {poiUi && footUi.on && !shopUi && (
        <button type="button" onClick={() => poiKey.current()} disabled={poiUi.kind === 'vault' && (bankWait > 0 || !!chaseUi.over)} className="min-h-[56px] rounded-xl border border-white/40 px-5 text-base font-bold text-slate-950 disabled:opacity-60" style={{ background: poiUi.kind === 'vault' ? POI_COLOR.bank : poiUi.kind === 'counter' ? POI_COLOR.shop : poiUi.kind === 'armory' || poiUi.kind === 'steal' ? POI_COLOR.police : poiUi.kind === 'dress' ? '#a5b4fc' : poiUi.kind === 'weapons' ? POI_COLOR.weapons : poiUi.kind === 'vest' || poiUi.kind === 'rifle' || poiUi.kind === 'sniper' || poiUi.kind === 'climb' || poiUi.kind === 'tank' || poiUi.kind === 'heli' || poiUi.kind === 'armycar' ? POI_COLOR.army : poiUi.kind === 'atm' ? POI_COLOR.bank : POI_COLOR.gym }}>
          {poiUi.kind === 'vault' ? (bankWait > 0 ? `Bank ruht noch ${bankWait > 90 ? `${Math.ceil(bankWait / 60)} Min` : `${bankWait} s`}` : 'TRESOR AUFBOHREN (G) – die Polizei kommt') : poiUi.kind === 'armory' ? 'WAFFENKAMMER AUFBRECHEN (G)' : poiUi.kind === 'steal' ? 'SWAT-WAGEN KLAUEN (G) – 6 Min Polizeijagd' : poiUi.kind === 'dress' ? `${poiUi.label} (G) – an/aus` : poiUi.kind === 'fab' || /\((G|X)\)/.test(poiUi.label) ? poiUi.label : `${poiUi.label} (G)`}
        </button>
      )}
      {!planeUi && (footUi.on || acts.length > 0) ? acts.map((a) => <button key={a.k} type="button" onClick={() => xRef.current('act', a.k)} className={`rounded-xl border border-white/40 bg-amber-300 font-bold text-slate-950 ${a.k.startsWith('trk:') ? 'min-h-[40px] px-3 text-xs' : 'min-h-[56px] px-5 text-base'}`}>{a.label}</button>) : null}
      {isAdmin && reviveUi.other && !reviveUi.mine && (
        <button type="button" onClick={() => reviveUi.other && reviveOtherRef.current(reviveUi.other.id)} className="min-h-[52px] rounded-xl border border-white/40 bg-emerald-400 px-4 text-sm font-bold text-slate-950">{reviveUi.other.name} gratis wiederbeleben</button>
      )}
      {(sniperUi || (!finePointer && footUi.on && !!wheelUi && wheelUi.ammo >= 0)) && <button type="button" onClick={() => { zoomKey.current = true }} className="min-h-[52px] rounded-xl bg-black/70 px-4 text-base font-bold text-white">{sniperUi ? '🔭 Zoom (Z)' : '🎯 Zielen (Z)'}</button>}
      </div></Movable>
      <Movable id="tools" label="Werkzeuge" edit={hudEdit} layout={hudPos} onMove={moveHud} className={`pointer-events-none absolute left-2 z-20 ${def.mode === 'city' ? 'top-14' : 'top-[104px]'}`}><div className="pointer-events-auto grid grid-cols-2 gap-1 min-[480px]:grid-cols-3 rounded-2xl border border-white/20 bg-black/45 p-1.5 backdrop-blur-sm">
      {def.mode === 'city' && <>
        <Tile icon="👁" name={footUi.on && !driveUi ? (egoUi ? 'Außen' : 'Ego') : 'Kamera'} label="Ansicht wechseln (C)" on={!!egoUi && footUi.on} onClick={() => { if (footUi.on) egoRef.current(); else toggleCam() }} />
        <Tile icon={sfxUi ? '🔊' : '🔇'} name="Ton" label={sfxUi ? 'Ton ausschalten' : 'Ton einschalten'} on={sfxUi} onClick={() => { setSfx(!sfxUi); setSfxUi(!sfxUi) }} />
        {!footUi.on && !footUi.ride && <Tile icon="🔧" name={rep.hold > 0 ? `${rep.hold} s` : rep.cd > 0 && hud.dmg < 100 ? `in ${rep.cd} s` : 'Reparieren'} label="Reparieren (R)" on={rep.hold > 0} onClick={() => { resetReq.current = true }} />}
        {(isAdmin || ironOk) && !planeUi && !driveUi && <Tile icon="🦸" name="Anzug" label="Fluganzug (I)" on={!!ironUi} onClick={() => ironRef.current()} />}
        {blauUi.da && !footUi.on && <Tile icon="🚨" name="Blaulicht" label="Blaulicht an oder aus (K)" on={blauUi.an} onClick={() => blauRef.current()} />}
        {def.mode === 'city' && !footUi.on && tools.reparatur > 0 && <Tile icon="🧰" name={`Set ${tools.reparatur}`} label="Reparatur-Set benutzen (R)" onClick={() => { resetReq.current = true }} />}
        {def.mode === 'city' && packs > 0 && <Tile icon="🩹" name={`Paket ${packs}`} label="Gesundheitspaket benutzen (B)" onClick={() => packUse.current()} />}
        {ironUi && <Tile icon="🦅" name="Aussehen" label="Aussehen des Anzugs wechseln" on={falcon} onClick={swapSuit} />}
        {ironUi && <Tile icon="📡" name="Scan" label="Verfolger scannen" onClick={() => scanRef.current()} />}
        {ironUi && <Tile icon="⚡" name="Teleport" label="Teleport (0)" onClick={() => ironTpRef.current()} />}
        {footUi.on && !planeUi && !ironUi && !driveUi && <Tile icon="🧑‍🚀" name="Weltraum" label="Raumanzug an/aus (K)" on={suitUi} onClick={() => suitRef.current()} />}
        {kskUi && <Tile icon="🛞" name="Quad" onClick={() => quadCallRef.current()} />}
        {footUi.on && !planeUi && !ironUi && !driveUi && !seeUi && def.mode === 'city' && <Tile icon="🎆" name="Feuerwerk" label="Feuerwerk (#)" on={!!silvUi?.an} onClick={() => silvRef.current?.schalte()} />}
        {footUi.on && !planeUi && !ironUi && !driveUi && !seeUi && <Tile icon={<BauBild t={1} size={20} />} name="Bauen" label="Baumodus (E)" on={!!bauUi} onClick={() => bauApi.current?.schalte()} />}
        <Tile icon={toolsOpen ? '▴' : '⋯'} name={toolsOpen ? 'Weniger' : 'Mehr'} on={toolsOpen} onClick={() => setToolsOpen((o) => !o)} />
        {toolsOpen && <>
          {def.mode === 'city' && <Tile icon="🛖" name="Gang" label="Gang gründen oder ansehen" on={gangUi} onClick={() => { if (document.pointerLockElement) document.exitPointerLock(); setGangUi(true) }} />}
          {def.mode === 'city' && footUi.on && !planeUi && !ironUi && !driveUi && !seeUi && <Tile icon="📷" name="Kamera" label="Fotos und Selfies machen" onClick={() => fotoRef.current.an()} />}
          {cityOpen && !chaseUi.active && <Tile icon="🚓" name="Jagd" label="Polizeijagd" on={panel} onClick={() => setPanel((o) => !o)} />}
          <Tile icon="🙈" name={inBush ? 'Im Busch' : hidden ? 'Versteckt' : 'Name'} label="Namen verstecken (H)" on={hidden || inBush} onClick={() => toggleHide.current()} />
          {assistOk && <Tile icon="🛣" name="Assistent" label="Fahrassistent (F)" on={assist} onClick={toggleAssist} />}
          {(isAdmin || kskOk) && <Tile icon="🪖" name="KSK" on={!!kskUi} onClick={() => kskRef.current()} />}
          {isAdmin && online && <Tile icon="🤖" name={`Bots ${botUi.n}`} on={botUi.open || botUi.n > 0} onClick={() => setBotUi((o) => ({ ...o, open: !o.open }))} />}
          {def.mode === 'city' && <Tile icon="🛟" name="Hilfe" label="Festgesteckt oder Fehler: Bericht erstellen" onClick={() => { const b = schreiberRef.current?.selbst(); if (b) setBericht(b) }} />}
          {def.mode === 'city' && <Tile icon="🗣️" name="Lumi" label={lumi.an ? 'Ansagen von Lumi ausschalten' : 'Ansagen von Lumi einschalten'} on={lumi.an} onClick={() => lumi.setAn(!lumi.an)} />}
          {def.mode === 'city' && Lumi.hoerbar() && <Tile icon="🎙️" name="Befehle" label="Sprachbefehle an Lumi" on={lumi.hoert} onClick={() => { if (lumi.hoert) lumi.hoer(false); else { lumi.hoer(true); gameChat.banner({ icon: '🎙️', title: 'Lumi hört zu', text: 'Sag „Lumi, Status“ oder „Lumi, Clip senden“. Dein Browser schickt das Gesprochene zur Erkennung an seinen Hersteller.' }) } }} />}
          {isAdmin && online && <Tile icon="👁" name="Zusehen" label="Jemandem zuschauen" on={!!guckListe} onClick={() => setGuckListe((o) => (o ? null : [...remoteListRef.current()]))} />}
          {isAdmin && <Tile icon="🕳️" name="Loch" on={!!holeUi} onClick={() => holeRef.current()} />}
          {isAdmin && holeUi && <Tile icon="💥" name="Wen?" on={holePick.open} onClick={() => setHolePick((o) => ({ open: !o.open, list: [...remoteListRef.current()] }))} />}
          <LangToggle className="!min-h-[50px] !w-[54px]" />
        </>}
      </>}
      {def.mode !== 'city' && <LangToggle className="!min-h-[50px] !w-[54px]" />}
      </div></Movable>
      {questOpen && def.mode === 'city' && <QuestPanel active={questUi?.id ?? null} done={questDone} online={!!online} onStart={(id) => { setQuestOpen(false); questRef.current(id) }} onStop={() => questRef.current(null)} onClose={() => setQuestOpen(false)} onDaily={() => { setQuestOpen(false); hubAsk.current('/quests', true) }} />}
      {def.mode === 'city' && (questUi || hudEdit) && <Movable id="quest" label="Auftrag" edit={hudEdit} layout={hudPos} onMove={moveHud} className="pointer-events-none absolute left-2 top-[204px] z-20 [@media(max-height:480px)]:top-[172px]">{questUi ? <QuestHud q={questUi} /> : <span className="block h-14 w-56" />}</Movable>}
      {def.mode === 'city' && <div ref={brandEl} aria-hidden className="pointer-events-none absolute inset-0 z-[4] opacity-0" style={{ background: 'linear-gradient(to top, rgb(255 120 20 / .75), rgb(255 70 0 / .28) 28%, transparent 55%), radial-gradient(ellipse at 50% 45%, transparent 55%, rgb(220 50 0 / .5))' }} />}
      {def.mode === 'city' && <div ref={flashEl} aria-hidden className="pointer-events-none absolute inset-0 z-[4] opacity-0" style={{ background: 'radial-gradient(circle at 50% 55%, rgb(255 236 190 / .95), rgb(255 140 40 / .7) 38%, rgb(60 20 5 / .8) 78%, rgb(10 6 4 / .95))' }} />}
      <div ref={barEl} className="pointer-events-none absolute left-1/2 top-[58%] [@media(max-height:480px)]:top-[64%] z-30 h-5 w-72 max-w-[80vw] -translate-x-1/2 rounded-full border-2 border-white/70 bg-slate-900/85 opacity-0" aria-hidden><div className="absolute inset-y-0 rounded bg-emerald-400" /><div className="absolute -inset-y-1.5 w-1.5 -translate-x-1/2 rounded bg-white shadow" /></div>
      {fabUi && <div className="pointer-events-none absolute left-1/2 top-24 z-20 w-64 -translate-x-1/2 rounded-xl border border-amber-300/50 bg-black/70 p-2.5 text-center text-white" role="status"><p className="text-xs font-bold text-amber-300">{fabUi.icon} {fabUi.name} · Schritt {fabUi.step} von {fabUi.steps}</p><p className="text-sm font-bold">{fabUi.text}{fabUi.need ? '' : ` · ${fabUi.dist} m`}</p>{fabUi.need > 0 && <p className="text-sm">{'●'.repeat(fabUi.hits)}{'○'.repeat(fabUi.need - fabUi.hits)}</p>}</div>}
      {fabOpen && def.mode === 'city' && <FactoryPanel have={{ ...tools, koffer: packs }} onPick={(id) => fabPick.current(id)} onClose={() => setFabOpen(false)} />}
      {jailUi && <div className="pointer-events-none absolute left-1/2 top-32 [@media(max-height:480px)]:top-[96px] z-30 w-64 -translate-x-1/2 rounded-xl border border-white/20 bg-black/70 p-3 text-center text-white" role="status">
        <p className="text-sm font-black">Gefängnis: noch {jailUi.left} s</p>
        <p className="my-1 text-lg tracking-widest" aria-label={`${jailUi.pins} von ${jailUi.need} Stiften gesetzt`}>{'🔓'.repeat(jailUi.pins)}{'🔒'.repeat(jailUi.need - jailUi.pins)}{jailUi.tool ? ' 🗝️' : ''}</p>
        <p className={`text-xs font-bold ${jailUi.guard === 'schaut' ? 'text-rose-300' : jailUi.guard === 'kommt' ? 'text-amber-200' : 'text-emerald-300'}`}>{jailUi.guard === 'schaut' ? 'Der Wärter schaut – nichts anfassen!' : jailUi.guard === 'kommt' ? 'Schritte … gleich schaut er' : 'Luft ist rein: G drücken, wenn der Zeiger im grünen Feld ist'}</p>
      </div>}
      {def.mode === 'city' && ironUi && !planeUi && !driveUi && <HelmHud lese={() => helmRef.current()} />}
      <div ref={wetRef} aria-hidden style={{ opacity: 0, background: 'radial-gradient(ellipse at 50% 30%, rgba(120,220,240,.10), rgba(8,70,100,.42) 90%)' }} className="pointer-events-none absolute inset-0 z-0" />
      {(mouseLock ? footUi.on || (wheelUi && wheelUi.ammo >= 0) : !finePointer && !footUi.on && footUi.ride && wheelUi && wheelUi.ammo >= 0) && !sniperUi && !planeUi && !driveUi && <div ref={xhair} aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 opacity-90 [filter:drop-shadow(0_0_1px_#000)]">{(wheelUi && wheelUi.ammo >= 0) || ironUi ? <div className="relative h-[2px] w-[2px]"><i className="absolute -left-[0.5px] -top-[0.5px] h-[3px] w-[3px] rounded-full bg-white" />{[0, 90, 180, 270].map((a) => <i key={a} className="absolute left-0 top-0 h-[8px] w-[2px] bg-white" style={{ transform: `rotate(${a}deg) translateY(calc(-9px - var(--gap, 0px)))`, transition: 'transform .09s' }} />)}</div> : <svg width="8" height="8" viewBox="0 0 8 8"><circle cx="4" cy="4" r="2.4" fill="#fff" /></svg>}</div>}
      {def.mode === 'city' && finePointer && ready3d && !planeUi && !mouseLock && !mouseSeen && !mouseBusy && !silvUi?.an && <p className="pointer-events-none absolute left-1/2 top-1/2 z-10 mt-24 -translate-x-1/2 rounded-lg bg-black/60 px-3 py-1.5 text-center text-sm text-white">Klick ins Bild: Maus steuern · Esc: Maus frei</p>}
      {blauUi.an && <div className="blau-schein" aria-hidden><i /><i /></div>}
      {bigMap && <BigMap data={() => bigDataRef.current()} done={questDone} online={!!online} onQuest={(id) => questRef.current(id)} onPick={(t) => navSetRef.current(t)} onFolge={(id) => folgeRef.current(id)} onClose={() => setBigMap(false)} />}
      {resTask && def.mode === 'city' && <div className="absolute bottom-28 left-1/2 z-40 w-[min(92vw,340px)] -translate-x-1/2 rounded-2xl border border-amber-300/60 bg-slate-900/95 p-3 text-white shadow-xl" role="dialog" aria-label="Forschungsaufgabe">
        <form onSubmit={(e) => { e.preventDefault(); const v = Number(new FormData(e.currentTarget).get('ans')); resAnswerRef.current(Number.isFinite(v) ? v : NaN) }}>
          <div className="text-sm font-bold">🔬 {resTask.name}</div>
          <p className="mt-1 text-xs text-amber-100">Messwert berechnen:</p>
          <div className="mt-1 text-center text-2xl font-bold">{resTask.task.a} {resTask.task.op} {resTask.task.b} = ?</div>
          <input name="ans" type="number" inputMode="numeric" autoFocus className="mt-2 w-full rounded-lg bg-slate-800 px-3 py-2 text-center text-lg" aria-label="Antwort" />
          {resTask.wrong && <p className="mt-1 text-xs text-rose-300">Falsch – miss noch einmal nach!</p>}
          <div className="mt-2 flex gap-2"><button type="submit" className="flex-1 rounded-lg bg-amber-600 px-2 py-2 text-sm font-bold">Prüfen</button><button type="button" onClick={() => resAnswerRef.current(null)} className="rounded-lg border border-white/30 bg-slate-700 px-3 py-2 text-sm">Abbrechen</button></div>
        </form>
      </div>}
      {spaceUi && def.mode === 'city' && <Movable id="rocket" label="Raketen-Ziel" edit={hudEdit} layout={hudPos} onMove={moveHud} className="absolute bottom-24 left-1/2 z-30 w-[min(92vw,420px)] -translate-x-1/2"><div className="pointer-events-auto rounded-2xl border border-sky-300/50 bg-slate-900/90 p-3 text-white shadow-xl" role="dialog" aria-label="Rakete">
        <div className="flex items-center justify-between text-sm font-bold"><span>🚀 Rakete · Sitz {spaceUi.seat + 1}</span><span className="text-xs font-normal text-sky-200">{spaceUi.n} an Bord</span></div>
        <p className="mt-1 text-xs text-sky-100">{spaceUi.msg}</p>
        {!spaceUi.busy && <div className="mt-2 grid grid-cols-2 gap-2">
          {ALL_TARGETS.filter((t) => t.id !== spaceUi.loc).map((t) => <button key={t.id} type="button" onClick={() => spaceGoRef.current(t.id)} className="rounded-lg bg-sky-600 px-2 py-2 text-xs font-bold hover:bg-sky-500">Start: {t.name}</button>)}
        </div>}
        {!spaceUi.busy && <button type="button" onClick={() => spaceLeaveRef.current()} className="mt-2 w-full rounded-lg border border-white/30 bg-slate-700 px-2 py-1.5 text-xs font-bold">Aussteigen (X)</button>}
      </div></Movable>}
      {kernUi && <Suspense fallback={null}><KernSchau halter={kernUi.halter} onClose={() => { schauOn.current = false; setKernUi(null) }} /></Suspense>}
      {isAdmin && <ZuschauFenster />}
      {zugeschaut && <p className={`pointer-events-none absolute left-1/2 top-11 z-30 -translate-x-1/2 rounded-full ${zugeschaut === 'steuert' ? 'bg-rose-600' : 'bg-black/60'} px-3 py-1 text-xs font-bold text-white`} role="status">{zugeschaut === 'steuert' ? '🎮 Der Admin steuert mit' : '👁 Der Admin schaut zu'}</p>}
      {spielUi && <EinsatzSpiel art={spielUi.art} ok={spielUi.ok} />}
      {einsatzUi && (dutyUi || einsatzUi.frei) && ready3d && !jailUi && <EinsatzKarte e={einsatzUi} dienst={dutyUi || 'p'} onJa={() => einsatzRef.current.ja()} onNein={() => einsatzRef.current.nein()} onStop={() => einsatzRef.current.stop()} />}
      {chatOk && online && <ClipFenster />}
      {chatOk && online && ready3d && def.mode === 'city' && !hubUi && <ClipTaste />}
      {chatOk && ready3d && <SideChat open={chatOpen} setOpen={setChatOpen} />}
      {def.mode === 'city' && ready3d && createPortal(<Banners hint={footUi.msg} onOpen={(c) => { if (c && chatOk) hubAsk.current(`/nachrichten/${c}`, true); else chatKey.current() }} />, document.body)}
      {hubUi && <Suspense fallback={null}><HubWindow key={hubUi.n} start={hubUi.path} phone={hubUi.phone} api={{ view: (v) => { phoneLive.current = v === 'handy' }, dist: (id) => hubDist.current(id), go: (id) => { hubClose(); hubGo.current(id) }, close: hubClose, extra: (id) => { hubClose(); if (id === 'kamera') { fotoRef.current.an(); return } if (id === 'gang') { setGangUi(true); return } setShopUi(id === 'theke' ? 'shop' : 'gym') }, ...(home ? { leave: home.leave } : {}) }} /></Suspense>}
      {home && !ready3d && <button type="button" onClick={home.leave} className="absolute bottom-6 left-1/2 z-50 min-h-[44px] -translate-x-1/2 rounded-xl bg-white/10 px-4 text-sm font-semibold text-white">Lieber zur normalen Website</button>}
      {isAdmin && guckListe && def.mode === 'city' && <div className="absolute left-48 top-14 z-30 max-h-64 w-56 space-y-1 overflow-y-auto rounded-xl bg-slate-900/95 p-2 text-sm text-white" role="group" aria-label="Wem zuschauen?"><p className="px-1 font-bold">Wem zuschauen?</p>{!guckListe.length && <p className="px-1 text-white/70">Gerade ist niemand sonst in der Stadt.</p>}{guckListe.map((p) => <button key={p.id} type="button" onClick={() => { setGuckListe(null); zuschauRef.current(p.id, p.name || 'Spieler') }} className="block min-h-[44px] w-full rounded-lg bg-white/10 px-3 text-left font-semibold">{p.name || 'Spieler'}</button>)}<p className="px-1 text-xs text-white/60">Die Person sieht, dass du zuschaust.</p></div>}
      {isAdmin && holeUi && holePick.open && def.mode === 'city' && <div className="absolute left-48 top-14 z-30 max-h-64 w-52 space-y-1 overflow-y-auto rounded-xl bg-slate-900/95 p-2 text-xs text-white" role="group" aria-label="Spieler wählen"><div className="px-1 font-bold">Wer explodiert?</div>{holePick.list.length === 0 && <div className="px-1 text-white/70">Niemand online.</div>}{holePick.list.map((p) => <button key={p.id} type="button" onClick={() => holeKillRef.current(p.id)} className="block w-full rounded-lg bg-rose-700/80 px-2 py-2 text-left font-semibold">💥 {p.name || 'Spieler'}</button>)}</div>}
      {tankUi && <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-20 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow" />}
      {tankUi && <div ref={gunEl} aria-hidden className="pointer-events-none absolute z-20 h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 opacity-0" />}
      <div ref={warnEl} role="status" className="pointer-events-none absolute left-1/2 top-[30%] z-30 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center opacity-0"><span aria-hidden className="grid h-14 w-14 place-items-start justify-center text-4xl leading-none text-rose-500 [text-shadow:0_0_4px_#000]">▲</span><span className="rounded-lg bg-rose-700/90 px-3 py-1 text-sm font-black text-white">Granate – weich aus!</span><span className="rounded-lg bg-black/70 px-3 py-1 text-sm font-bold text-rose-300">Schüsse von dort</span></div>
      <div ref={hitEl} aria-hidden className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2 text-2xl font-black text-rose-500 opacity-0 [text-shadow:0_0_3px_#000]">✕</div>
      {silvUi && <SilvesterZahl u={silvUi} />}
      {absturzB && <AbsturzKarte b={absturzB} onFrei={() => { freiRef.current(); setBericht(null) }} onZu={() => setBericht(null)} />}
      {liftUi && <AufzugTafel onWahl={(i) => liftRef.current(i)} onZu={() => setLiftUi(false)} />}
      {bergUi && <Bergladen erz={bergUi.erz} stollen={bergUi.stollen} onTausch={() => bergRef.current.tausch()} onGrube={() => bergRef.current.grube()} onStollen={() => { bergRef.current.stollen(); setBergUi((o) => o && { ...o, stollen: false }) }} onKauf={(n) => bergRef.current.sag(n)} onZu={() => setBergUi(null)} />}
      {silvKarte && <SilvesterKarte jahr={neuesJahr(Date.now())} onLos={() => { setSilvKarte(false); questRef.current('silvester') }} onSpaeter={() => setSilvKarte(false)} />}
      {silvUi?.zuend && <SilvesterZuenden u={silvUi} touch={!finePointer} onSchieb={(x, y) => silvRef.current?.schieb(x, y)} onFlamme={(an) => { silvKnopf.current = an }} onAus={() => { silvKnopf.current = false; silvRef.current?.leg() }} />}
      {silvUi?.an && !silvUi.zuend && footUi.on && !bauUi && <Movable id="weapons" label="Feuerwerk" edit={hudEdit} layout={hudPos} onMove={moveHud} className="pointer-events-none absolute bottom-3 left-1/2 z-20 -translate-x-1/2 max-[1180px]:bottom-[190px] max-[1180px]:left-[42%] [@media(max-height:480px)]:!bottom-2"><div className="pointer-events-auto"><SilvesterLeiste u={silvUi} maus={finePointer} onWahl={(a: SilvArt) => silvRef.current?.waehl(a)} onProbe={() => silvRef.current?.probe()} onBereit={() => silvRef.current?.bereit()} onKiste={() => silvRef.current?.kisteZuenden()} onWurf={() => silvRef.current?.wirfInsZiel()} /></div></Movable>}
      {bauUi && footUi.on && <Movable id="weapons" label="Bauteile" edit={hudEdit} layout={hudPos} onMove={moveHud} className="pointer-events-none absolute bottom-3 left-1/2 z-20 -translate-x-1/2 max-[1180px]:bottom-[104px] max-[900px]:!bottom-[230px] [@media(max-height:480px)]:!bottom-2"><div className="pointer-events-auto"><BauLeiste u={bauUi} maus={finePointer} onForm={(t) => bauApi.current?.form(t)} onLoch={(o) => bauApi.current?.oeffnung(o)} onWeg={() => bauApi.current?.loesche()} /></div></Movable>}
      {zugUi && <div className="absolute bottom-3 left-[176px] z-20 max-[1180px]:bottom-[104px] max-[1180px]:left-1/2 max-[1180px]:-translate-x-1/2 max-[700px]:!bottom-[282px] [@media(max-height:480px)]:!bottom-2"><ZugHud u={zugUi} onZiel={(i) => zugZiel.current(i)} /></div>}
      {wheelUi && wheelUi.list.length > 0 && !planeUi && !seeUi && !driveUi && !(bauUi && footUi.on) && !(silvUi?.an && footUi.on) && !zugUi && (
        <Movable id="weapons" label="Waffen" edit={hudEdit} layout={hudPos} onMove={moveHud} className={footUi.on ? "absolute bottom-3 left-[176px] z-20 max-[1180px]:bottom-[104px] max-[700px]:!bottom-[282px] max-[1180px]:left-1/2 max-[1180px]:-translate-x-1/2 [@media(max-height:480px)]:!bottom-2" : "absolute bottom-3 left-1/2 z-20 -translate-x-1/2 max-[700px]:bottom-[150px]"}><div className="pointer-events-auto flex flex-col items-center gap-1">
          <p className="rounded-full bg-black/60 px-3 py-0.5 text-xs font-bold text-white" role="status">{wheelUi.list.find((w) => w.id === wheelUi.cur)?.name}{wheelUi.ammo >= 0 ? (wheelUi.load ? ' · lädt nach …' : ` · ${wheelUi.ammo}/${wheelUi.mag}`) : ' · Q schlägt'}</p>
          <div className="flex gap-1 rounded-2xl border border-white/20 bg-black/45 p-1 backdrop-blur-sm" role="group" aria-label="Waffe wählen">
            {wheelUi.list.map((w, i) => <button key={w.id} type="button" title={w.name} aria-label={`${w.name} (${i + 1})`} aria-pressed={wheelUi.cur === w.id} onClick={() => weaponPickRef.current(w.id)}
              className={`relative grid h-12 ${w.id === 'fist' ? 'w-12' : 'w-[72px]'} place-items-center rounded-xl border-2 text-2xl max-[480px]:h-10 ${w.id === 'fist' ? 'max-[480px]:w-10' : 'max-[480px]:w-14'} max-[480px]:text-xl ${wheelUi.cur === w.id ? 'border-amber-300 bg-sky-600' : 'border-transparent bg-slate-300/45'}`}><GunIcon id={w.id} alt={w.icon} className="h-9 w-full px-0.5" /><span className="absolute left-1 top-0 text-[10px] font-bold text-white/80" aria-hidden>{i + 1}</span></button>)}
          </div>
        </div></Movable>
      )}
      {def.mode === 'city' && (footUi.leave || footUi.near || hudEdit) && (
        <Movable id="exit" label="Einsteigen" edit={hudEdit} layout={hudPos} onMove={moveHud} className="absolute bottom-44 left-3 z-30 [@media(max-height:480px)]:bottom-3 [@media(max-height:480px)]:left-44"><button type="button" onClick={() => exitRef.current()} className={`min-h-[54px] min-w-[120px] rounded-2xl border-2 border-white/50 px-4 text-base font-black shadow-lg ${footUi.leave ? 'bg-slate-800/85 text-white' : 'bg-emerald-500 text-slate-950'}`}>{footUi.leave || footUi.near || 'Einsteigen (X)'}</button>
          {(footUi.nur || (footUi.pl > 0 && !footUi.leave)) && <div className="mt-1.5 flex gap-1.5">{(footUi.nur ? [[1, 'Ans Steuer']] : footUi.pl === 3 ? [[2, 'Hinten rein']] : footUi.pl === 2 ? [[2, 'Beifahrer'], [3, 'Hinten']] : [[2, 'Beifahrer']]).map(([t, n]) => <button key={t} type="button" onClick={() => platzApi.current(t as number)} className="min-h-[44px] rounded-xl border border-white/40 bg-slate-800/85 px-3 text-sm font-bold text-white">{finePointer && <span className="mr-1 text-slate-300">{t}+X</span>}{n}</button>)}</div>}</Movable>
      )}
      {/* Meldungen und Zustände: eine Spalte, damit sich nichts überdeckt */}
      <div style={{ top: chaseUi.active || chaseUi.over ? 92 : 44 }} className="pointer-events-none absolute left-1/2 z-30 flex w-[min(58vw,460px)] max-[480px]:!top-[190px] max-[480px]:w-[86vw] -translate-x-1/2 flex-col items-center gap-1 text-center">
      {def.mode === 'city' && !footUi.on && footUi.seat && <div className="pointer-events-none  rounded-full bg-black/55 px-3 py-0.5 text-xs font-bold text-white" role="status">{footUi.ride ? (tankUi ? 'Schütze' : 'Mitfahrer') : 'Fahrer'} · 👥 {footUi.seat}</div>}
      {dutyUi && <div className="pointer-events-none  rounded-full px-3 py-0.5 text-xs font-bold text-white" style={{ background: dutyUi === 'p' ? '#2563eb' : dutyUi === 'f' ? '#ea580c' : '#dc2626' }} role="status">{dutyUi === 'p' ? '👮 Im Dienst: Polizei' : dutyUi === 'f' ? '🚒 Im Dienst: Feuerwehr' : '🚑 Im Dienst: Sanitäter'}</div>}
      {starsUi > 0 && <div className="pointer-events-none  rounded-full bg-black/60 px-3 py-0.5 text-lg font-black tracking-widest text-amber-300" role="status" aria-label={`Fahndungsstufe ${starsUi} von ${Math.max(5, starsUi)}`}>{starsUi > 7 ? `★ ${starsUi}` : '★'.repeat(starsUi)}<span className="text-white/30">{'★'.repeat(Math.max(0, 5 - starsUi))}</span></div>}
      {missionTxt && !camUi && <div className="pointer-events-none  max-w-[80%] rounded-lg bg-red-700/80 px-3 py-1 text-center text-xs font-bold text-white">🎯 {missionTxt}</div>}
        {airUi && !(jetUi && egoUi) && <AirPanel a={airUi} hor={horRef} />}
      {planeUi && def.mode === 'city' && <div className="flex w-full flex-col items-center gap-2">
        <div className="pointer-events-auto flex gap-2">
          <button type="button" onClick={() => autoRef.current('land')} className={`rounded-lg border border-white/30 px-3 py-2 text-xs font-bold text-white ${airUi?.auto && !autoUi.on?.startsWith('Flug') ? 'bg-amber-600' : 'bg-slate-800/80'}`}>{autoUi.ship ? '🛬 LANDEN (L)' : '🛬 AUTOPILOT-LANDUNG (L)'}</button>
          {autoUi.ship && <button type="button" onClick={() => autoRef.current('menu')} className={`rounded-lg border border-white/30 px-3 py-2 text-xs font-bold text-white ${autoUi.on?.startsWith('Flug') ? 'bg-amber-600' : 'bg-slate-800/80'}`}>🧭 AUTOPILOT (P)</button>}
          {autoUi.on && <button type="button" onClick={() => autoRef.current('off')} className="rounded-lg border border-white/30 bg-rose-700/85 px-3 py-2 text-xs font-bold text-white">AUS</button>}
        </div>
        {autoUi.on && <p className="rounded bg-slate-900/80 px-2 py-1 text-xs text-sky-100">{autoUi.on}</p>}
        {autoUi.menu && autoUi.ship && <div className="pointer-events-auto grid w-full grid-cols-2 gap-2 rounded-xl border border-white/20 bg-slate-900/90 p-2">
          {autoUi.home && <button type="button" onClick={() => autoRef.current('home')} className="col-span-2 rounded-lg bg-emerald-600 px-2 py-2 text-xs font-bold text-white">🏠 Zu meinem Haus</button>}
          {ALL_TARGETS.map((t) => <button key={t.id} type="button" onClick={() => autoRef.current(t.id)} className="rounded-lg bg-sky-600 px-2 py-2 text-xs font-bold text-white">{t.name}</button>)}
        </div>}
      </div>}
      {swimUi.air >= 0 && (
        <div className="pointer-events-none w-56 text-center text-xs font-bold text-white [text-shadow:0_1px_4px_#000]">
          <div className="h-3 overflow-hidden rounded-full bg-black/55"><div className={`h-full ${swimUi.air > 30 ? 'bg-cyan-300' : 'bg-rose-500'}`} style={{ width: `${swimUi.air}%` }} /></div>
          <p className="mt-0.5">Luft {swimUi.air}%</p>
        </div>
      )}
      {swimUi.pct >= 0 && (
        <div className="pointer-events-none  w-56 text-center text-xs font-bold text-white [text-shadow:0_1px_4px_#000]">
          <div className="h-3 overflow-hidden rounded-full bg-black/55"><div className={`h-full ${swimUi.pct > 35 ? 'bg-sky-400' : 'bg-rose-500'}`} style={{ width: `${swimUi.pct}%` }} /></div>
          <p className="mt-0.5">Schwimmen: Kraft {swimUi.pct}%</p>
        </div>
      )}
      </div>
      {bunkerUi === 'tune' && <QuadTunePanel isAdmin={isAdmin} coins={wallet?.balance ?? null} loadout={loadout} onLoadout={applyLoadout} onKoins={(k) => walletRef.current?.setBalance(k)} onClose={() => setBunkerUi(null)} />}
      {bunkerUi === 'drone' && <DronePanel getData={() => droneRef.current()} onClose={() => setBunkerUi(null)} onCams={() => { setBunkerUi(null); xRef.current('cam', 'open') }} />}
      {bunkerUi === 'mission' && <MissionPanel active={missionTxt || null} onStart={(k) => { xRef.current('mstart', k); setBunkerUi(null) }} onCancel={() => xRef.current('mcancel')} onClose={() => setBunkerUi(null)} />}
      {bunkerUi === 'plane' && <PlaneMapPanel onGo={(x, z) => { setBunkerUi(null); xRef.current('plane', { x, z }) }} onClose={() => setBunkerUi(null)} />}
      {isAdmin && botUi.open && def.mode === 'city' && (
        <div className="pointer-events-auto absolute left-1/2 top-24 z-30 w-[min(92vw,340px)] -translate-x-1/2 rounded-2xl border border-white/30 bg-slate-900/95 p-3 text-white shadow-xl">
          <div className="mb-2 flex items-center justify-between"><b>🤖 Bots (Admin)</b><button type="button" onClick={() => setBotUi((o) => ({ ...o, open: false }))} className="min-h-[36px] px-2">✕</button></div>
          <div className="mb-2 flex items-center gap-2">
            <button type="button" className="min-h-[44px] min-w-[44px] rounded-lg bg-slate-700 text-xl" onClick={() => { const n = Math.max(0, botUi.n - 1); setBotUi((o) => ({ ...o, n })); xRef.current('bots', { n, skill: botUi.skill }) }}>−</button>
            <span className="w-24 text-center text-lg font-bold">{botUi.n} Bots</span>
            <button type="button" className="min-h-[44px] min-w-[44px] rounded-lg bg-slate-700 text-xl" onClick={() => { const n = Math.min(MAX_BOTS, botUi.n + 1); setBotUi((o) => ({ ...o, n })); xRef.current('bots', { n, skill: botUi.skill }) }}>+</button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SKILLS.map((k) => <button key={k.id} type="button" aria-pressed={botUi.skill === k.id} onClick={() => { setBotUi((o) => ({ ...o, skill: k.id })); xRef.current('bots', { n: botUi.n, skill: k.id }) }} className={`min-h-[40px] rounded-lg px-3 text-sm font-bold ${botUi.skill === k.id ? 'bg-amber-500 text-black' : 'bg-slate-700'}`}>{k.name}</button>)}
          </div>
          <p className="mt-2 text-xs text-white/70">Die Bots fahren, überfallen die Bank, klauen Panzer und Hubschrauber, löschen Brände, retten Verletzte und kämpfen manchmal gegen dich. Sie laufen nur, solange du im Spiel bist.</p>
        </div>
      )}
      {(def.mode !== 'city' || hudEdit) && <div className="absolute right-3 top-1/2 z-[60] flex -translate-y-1/2 flex-col items-end gap-2">
        <button type="button" onClick={() => setFpsOn((v) => !v)} aria-pressed={fpsOn} aria-label="FPS-Anzeige" className={`flex h-[54px] min-w-[54px] items-center justify-center rounded-xl border px-2 text-xs font-black ${fpsOn ? 'border-emerald-300 bg-emerald-500 text-slate-950' : 'border-white/30 bg-slate-800/80 text-white'}`}>FPS</button>
        <button type="button" onClick={() => setHudEdit((v) => !v)} aria-pressed={hudEdit} aria-label="Bedienelemente verschieben" className={`flex h-[54px] min-w-[54px] items-center justify-center gap-1 rounded-xl border px-2 text-sm font-black ${hudEdit ? 'border-amber-300 bg-amber-400 text-slate-950' : 'border-white/30 bg-slate-800/80 text-white'}`}><span className="text-xl leading-none" aria-hidden>✥</span>{hudEdit ? 'Fertig' : ''}</button>
        {hudEdit && <button type="button" onClick={resetHud} className="min-h-[44px] rounded-xl border border-white/30 bg-slate-800/90 px-3 text-xs font-bold text-white">Zurücksetzen</button>}
        {hudEdit && <p className="pointer-events-none w-40 rounded-lg bg-black/70 p-2 text-right text-[11px] font-bold text-amber-100">Ziehe die Felder an die gewünschte Stelle.</p>}
      </div>}
      {seatUi === 'sleep' && <div className="pointer-events-none absolute inset-0 z-10 grid place-items-end bg-black/50 pb-28 text-center text-lg font-bold text-white">💤 Du schläfst … (G oder Bewegen = aufstehen)</div>}
      {pianoUi && <PianoPanel onClose={() => setPianoUi(false)} />}
      {craneUi && <CranePanel shipId={craneUi} onClose={() => setCraneUi(null)} />}
      {forkUi && <ForkliftPanel shipId={forkUi} onClose={() => setForkUi(null)} />}
      {lockShow && <Movable id="lock" label="Ziel" edit={hudEdit} layout={hudPos} onMove={moveHud} className="absolute left-1/2 bottom-16 z-20 -translate-x-1/2"><button type="button" aria-label="Raketen-Ziel wählen" onClick={() => lockRef.current()} className="min-h-[44px] rounded-xl border border-white/40 bg-orange-700/85 px-4 text-sm font-bold text-white">Ziel: {lockUi ?? 'automatisch'} (Y)</button></Movable>}
      {furnUi && <FurnitureEditor b={furnUi.b} furn={furnUi.furn} wall={furnUi.wall} style={furnUi.style} villaOk={furnUi.villaOk} onStyle={(s) => xRef.current('styleChange', s)} onChange={(f) => xRef.current('furnChange', f)} onWall={(c) => xRef.current('wallChange', c)} onClose={() => xRef.current('furnDone')} />}
      {garageUi && <GaragePanel cars={garageUi} onTake={(i) => xRef.current('take', i)} onFoot={() => xRef.current('gfoot')} />}
      {camUi && (
        <Movable id="camui" label="Kamera" edit={hudEdit} layout={hudPos} onMove={moveHud} className="absolute left-1/2 top-3 z-30 -translate-x-1/2"><div className="flex items-center gap-2 rounded-xl border border-red-400/70 bg-black/75 px-2 py-1 text-white">
          <span className="animate-pulse text-red-400" aria-hidden>●</span>
          <button type="button" onClick={() => xRef.current('cam', 'prev')} className="min-h-[44px] min-w-[44px] rounded-lg bg-white/15 text-lg font-bold" aria-label="Vorherige Kamera">‹</button>
          <span className="text-xs font-bold">Kamera {camUi.i + 1}/{camUi.n}<br />{camUi.who}</span>
          <button type="button" onClick={() => xRef.current('cam', 'next')} className="min-h-[44px] min-w-[44px] rounded-lg bg-white/15 text-lg font-bold" aria-label="Nächste Kamera">›</button>
          <button type="button" onClick={() => xRef.current('cam', 'close')} className="min-h-[44px] rounded-lg bg-red-500/80 px-3 text-sm font-bold">Schließen</button>
        </div></Movable>
      )}
      {shopUi === 'clothes' && <Suspense fallback={null}><ClothesShop fit={fitUi} skin={!fitUi && ownSkin()} onWear={(f) => { applyFit(f); setShopUi(null) }} onClose={() => setShopUi(null)} /></Suspense>}
      {shopUi === 'bikes' && <BikeShop coins={wallet?.balance ?? null} onKoins={(k) => walletRef.current?.setBalance(k)} onClose={() => setShopUi(null)} />}
      {schrankUi && <SchrankPanel u={schrankUi} onWechsel={(k) => schrankApi.current?.wechsel(k)} onAlle={() => schrankApi.current?.alle()} onClose={() => schrankApi.current?.zu()} />}
      {stashUi && <WeaponStash baton={batonRef.current} carry={carryUi} onCarry={applyCarry} place={stashUi.place} onSleep={stashUi.sleep} onClose={() => setStashUi(null)} />}
      {shopUi === 'weapons' && <WeaponShop onStash={() => { setShopUi(null); setStashUi({ place: 'fach' }) }} isAdmin={isAdmin} coins={wallet?.balance ?? null} owned={gearUi} onOwned={applyGear} onKoins={(k) => walletRef.current?.setBalance(k)} onClose={() => setShopUi(null)} />}
      {(shopUi === 'shop' || shopUi === 'gym') && <VocabShop kind={shopUi} perks={perksUi} isAdmin={isAdmin} onPerks={applyPerks} packs={packs} korb={korbUi} onWeg={(id) => einkaufRef.current?.zurueck(id)} onBought={(it) => { if (it !== 'hearts') einkaufRef.current?.bezahlt(it); if (it === 'heal') addPacks(1) }} onClose={() => setShopUi(null)} />}
      {pick && footUi.on && (
        <div className="absolute inset-0 z-50 grid place-items-center bg-black/50 p-3" role="dialog" aria-modal="true" aria-label="Autohaus" onClick={() => setPick(false)}>
          <div className="max-h-full w-full max-w-md overflow-y-auto rounded-2xl border border-sky-300/40 bg-slate-900/95 p-4 text-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-1 flex items-center justify-between"><h2 className="text-lg font-black">Autohaus</h2><button type="button" onClick={() => setPick(false)} aria-label="Schließen" className="min-h-[44px] min-w-[44px] rounded-lg bg-white/10 text-lg">✕</button></div>
            <p className="mb-3 text-sm text-slate-300">Welches deiner Autos möchtest du abholen? Höchstens 2 in 10 Minuten, mit Autoschlüssel-Paket 5.</p>
            <div className="space-y-1.5">{bestFirst(rcars.cars).map((c) => <button key={c.id} type="button" onClick={() => spawnRef.current(c)} className="flex min-h-[48px] w-full items-center gap-3 rounded-xl bg-white/10 px-3 text-left font-semibold hover:bg-white/20"><span className="h-5 w-5 shrink-0 rounded-full border border-white/40" style={{ background: c.color }} />{c.name}</button>)}</div>
          </div>
        </div>
      )}
      {/* Fadenkreuz im Jet: Ring = Schussrichtung, rote Ecken = erfasstes Ziel */}
      <div ref={kreuzRef} aria-hidden style={{ display: 'none' }} className="pointer-events-none absolute inset-0 z-[15] overflow-hidden">
        <div className="absolute left-0 top-0"><svg width="92" height="92" viewBox="-46 -46 92 92" className="-translate-x-1/2 -translate-y-1/2 drop-shadow-[0_0_2px_#000]" fill="none" stroke="#7dff9a" strokeWidth="2"><circle r="26" /><circle r="2" fill="#7dff9a" /><path d="M-42 0H-32M32 0H42M0 -42V-32M0 32V42" /></svg></div>
        <div className="absolute left-0 top-0"><svg width="64" height="64" viewBox="-32 -32 64 64" className="-translate-x-1/2 -translate-y-1/2" fill="none" stroke="#ff4d3d" strokeWidth="3"><path d="M-24 -12V-24H-12M12 -24H24V-12M24 12V24H12M-12 24H-24V12" /></svg><span className="absolute left-0 top-9 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-xs font-black text-[#ff8a7a] [text-shadow:0_1px_3px_#000]" /></div>
      </div>
      {/* Wer kommt und wer geht */}
      {def.mode === 'city' && <div role="log" aria-live="polite" className="pointer-events-none absolute bottom-60 left-3 z-20 flex max-w-[60vw] flex-col items-start gap-1">{beitritte.map((b) => <p key={b.id} className={`rounded bg-black/55 px-2 py-0.5 text-sm font-semibold [text-shadow:0_1px_2px_#000] ${b.da ? 'text-yellow-300' : 'text-yellow-100/70'}`}>{b.t}</p>)}</div>}
      <div ref={tunnelRef} aria-hidden className="pointer-events-none absolute inset-0 z-[5]" style={{ opacity: 0, background: 'radial-gradient(ellipse at center, transparent 22%, rgba(0,0,0,.72) 58%, #000 88%)' }} />
      <div ref={blendeRef} aria-hidden className="pointer-events-none absolute inset-0 z-40 bg-black" style={{ opacity: 0 }} />
      {seeUi === 'geschuetz' && <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-20 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-lime-300/80"><i className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-lime-300" /><i className="absolute left-1/2 top-0 h-3 w-px bg-lime-300" /><i className="absolute bottom-0 left-1/2 h-3 w-px bg-lime-300" /><i className="absolute left-0 top-1/2 h-px w-3 bg-lime-300" /><i className="absolute right-0 top-1/2 h-px w-3 bg-lime-300" /></div>}
      {swimUi.drown && <p className="pointer-events-none absolute inset-0 grid place-items-center text-3xl font-black text-sky-200 [text-shadow:0_3px_12px_#000]">Du gehst unter – Seewache kommt!</p>}
      {footUi.ko && !swimUi.drown && <p className="pointer-events-none absolute inset-0 grid place-items-center text-3xl font-black text-rose-300 [text-shadow:0_3px_12px_#000]">Überfahren!</p>}
      {hud.wrong && <p className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 rounded-lg bg-rose-600 px-3 py-1 text-sm font-bold text-white">Falsche Richtung! (R = zurücksetzen)</p>}
      {hud.offroad && <p className="pointer-events-none absolute top-24 left-1/2 -translate-x-1/2 rounded bg-black/50 px-2 py-0.5 text-xs text-amber-200">Neben der Strecke – langsamer</p>}
      {hud.count > 0 && <p className="pointer-events-none absolute inset-0 grid place-items-center text-8xl font-black text-white [text-shadow:0_3px_12px_#000]">{hud.count > 3 ? '' : hud.count}</p>}
      {hud.count === 0 && hud.ms < 1200 && <p className="pointer-events-none absolute inset-0 grid place-items-center text-7xl font-black text-emerald-300 [text-shadow:0_3px_12px_#000]">LOS!</p>}
      {def.mode !== 'city' && <Movable id="leftbtns" label="Knöpfe links" edit={hudEdit} layout={hudPos} onMove={moveHud} className="absolute left-3 top-[176px] z-20 flex flex-col items-start gap-1.5">
        <button type="button" onClick={toggleCam} className="rounded-lg bg-black/45 px-3 py-1.5 text-xs text-white">{camMode === 0 ? 'Cockpit' : camMode === 1 ? 'Von unten' : 'Außenansicht'} (C)</button>
        <button type="button" onClick={() => { resetReq.current = true }} className="rounded-lg bg-black/45 px-3 py-1.5 text-xs text-white">{isFreeUi ? (rep.hold > 0 ? `Werkstatt: noch ${rep.hold} s` : rep.cd > 0 && hud.dmg < 100 ? `Reparieren (R) in ${rep.cd} s` : 'Reparieren (R)') : 'Zurücksetzen / Reparieren (R)'}</button>
        {supercarCtl}
        {assistOk && <button type="button" onClick={toggleAssist} aria-pressed={assist} className={`rounded-lg px-3 py-1.5 text-xs font-bold ${assist ? 'bg-emerald-500 text-slate-950' : 'bg-black/45 text-white'}`}>Fahrassistent {assist ? 'AN' : 'aus'} (F)</button>}
      </Movable>}
      {cityOpen && online && <ChasePanel ui={chaseUi} peers={peers} open={panel} onClose={() => setPanel(false)} api={{ invite: (a, b, c) => chaseApi.current.invite(a, b, c), start: () => chaseApi.current.start(), cancel: () => chaseApi.current.cancel(), answer: (ok) => chaseApi.current.answer(ok) }} meName={online.name ?? me.name} myId={online.userId} />}
      {/* Bedienung: links Lenken, rechts Gas und Bremse */}
      <Movable id="steer" label="Lenken" edit={hudEdit} layout={hudPos} onMove={moveHud} className="absolute bottom-3 left-3">
      {footUi.on && !driveUi ? (
        <div ref={joyBase} aria-label="Steuerknüppel" role="group" className="relative h-36 w-36 touch-none select-none rounded-full border border-white/30 bg-black/40 backdrop-blur"
          onPointerDown={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); joyMove(e) }}
          onPointerMove={(e) => { if (e.buttons || e.pointerType === 'touch') joyMove(e) }}
          onPointerUp={joyEnd} onPointerCancel={joyEnd} onLostPointerCapture={joyEnd} onContextMenu={(e) => e.preventDefault()}>
          <div className="pointer-events-none absolute h-14 w-14 rounded-full bg-white/60 shadow" style={{ left: `calc(50% - 28px + ${knob.x * 40}px)`, top: `calc(50% - 28px - ${knob.y * 40}px)` }} />
        </div>
      ) : footUi.ride ? null : (
        <div className="flex gap-3">
          <button type="button" aria-label="Nach links" {...hold('left')} className={`${btn} h-24 w-24 text-4xl`}>◀</button>
          <button type="button" aria-label="Nach rechts" {...hold('right')} className={`${btn} h-24 w-24 text-4xl`}>▶</button>
        </div>
      )}
      </Movable>
      <Movable id="pedals" label="Gas / Bremse" edit={hudEdit} layout={hudPos} onMove={moveHud} className="absolute bottom-3 right-3 flex max-w-[210px] flex-wrap items-end justify-end gap-2 sm:max-w-none sm:flex-nowrap sm:gap-3">
        {seeUi === 'frachter' ? null : footUi.on && !driveUi ? (
          planeUi || ironUi || holeUi || seeUi ? (
            <>
              {planeUi && jetUi && <button type="button" aria-label="Maschinengewehr (Q halten)" {...press(() => { mgHold.current = true }, () => { mgHold.current = false })} className={`${btn} h-20 w-20 text-sm !bg-orange-700/75`}>MG</button>}
              {seeUi !== 'stille' && <button type="button" aria-label={planeUi && jetUi ? 'Rakete abwerfen (F)' : seeUi === 'uboot' ? 'Torpedo (F)' : 'Feuer'} {...press(() => { punchReq.current = true })} className={`${btn} h-20 w-20 text-sm !bg-rose-600/65`}>{planeUi && jetUi ? 'RAKETE' : seeUi === 'uboot' ? 'TORPEDO' : 'FEUER'}</button>}
              {seeUi === 'geschuetz' || seeUi === 'ruder' ? null : planeUi && !autoUi.ship ? (
                <>
                  <button type="button" onClick={() => { const n = !stickEcht; setStickEcht(n); lsSet('vt-race-stick', n ? 'echt' : 'um') }} aria-label="Steuerknüppel umdrehen" className={`${btn} h-20 w-20 text-[11px] leading-tight !bg-slate-800/75`}>Nase hoch:<br />{stickEcht ? '▼ ziehen' : '▲ drücken'}</button>
                  <Schubhebel wert={airUi?.thr ?? 0} onStell={(v) => { hebelRef.current = v }} onRueck={(an) => { rueckRef.current = an }} />
                </>
              ) : (
                <>
                  {!planeUi && !seeUi && <button type="button" aria-label="Turbo" {...press(() => { runRef.current = true }, () => { runRef.current = false })} className={`${btn} h-20 w-20 text-sm !bg-cyan-600/60`}>TURBO</button>}
                  <button type="button" aria-label="Runter" {...press(() => { heliDown.current = true }, () => { heliDown.current = false })} className={`${btn} h-20 w-20 text-sm !bg-sky-700/70`}>RUNTER</button>
                  <button type="button" aria-label="Hoch" {...hold('fly')} className={`${btn} h-28 w-28 text-lg !bg-emerald-600/65`}>HOCH</button>
                </>
              )}
            </>
          ) : silvUi?.an && !bauUi ? (
            <>
              <button type="button" aria-label="Feuerwerk beenden" onClick={() => silvRef.current?.schalte()} className={`${btn} h-20 w-20 text-xs`}><span className="block text-2xl leading-none" aria-hidden>✕</span>FERTIG</button>
              {silvUi.hand && <button type="button" onClick={() => silvRef.current?.fallen()} className={`${btn} h-20 w-20 text-xs !bg-slate-700/80`}>{silvUi.brennt !== null && silvUi.hand !== 'kerze' ? 'FALLEN LASSEN' : 'WEG-LEGEN'}</button>}
              <button type="button" aria-label="Springen" {...hold('jump')} className={`${btn} h-20 w-20 text-xs !bg-emerald-600/65`}>SPRINGEN</button>
              {silvUi.hand && <button type="button" {...press(() => { silvKnopf.current = true }, () => { silvKnopf.current = false })} className={`${btn} h-28 w-28 text-base !bg-amber-600/80`}><span className="grid place-items-center"><SilvBild a={silvUi.hand} size={38} /></span>{silvUi.hand === 'kerze' && silvUi.brennt !== null ? 'KREISEN' : silvUi.brennt !== null || silvUi.hand === 'erbse' ? 'WERFEN' : silvUi.hand.startsWith('r') || silvUi.hand.startsWith('bat') || silvUi.hand === 'vulkan' || silvUi.hand === 'kreisel' ? 'HINSTELLEN' : 'ANZÜNDEN'}</button>}
            </>
          ) : bauUi ? (
            <>
              <button type="button" aria-label="Baumodus beenden (E)" onClick={() => bauApi.current?.aus()} className={`${btn} h-20 w-20 text-xs`}><span className="block text-2xl leading-none" aria-hidden>✕</span>FERTIG</button>
              <button type="button" aria-label={bauUi.t === 3 ? 'Art der Öffnung wechseln (R)' : 'Teil drehen (R)'} {...press(() => bauApi.current?.drehen())} className={`${btn} h-20 w-20 text-xs !bg-slate-700/80`}><span className="block text-2xl leading-none" aria-hidden>⟳</span>{bauUi.t === 3 ? 'ART' : 'DREHEN'}</button>
              <button type="button" aria-label="Nächste Form" {...press(() => bauApi.current?.form())} className={`${btn} h-20 w-20 text-xs !bg-cyan-700/75`}><span className="grid place-items-center"><BauBild t={((bauUi.t + 1) % 4) as BauTeil} size={30} /></span>FORM</button>
              <button type="button" aria-label="Springen" {...hold('jump')} className={`${btn} h-20 w-20 text-xs !bg-emerald-600/65`}>SPRINGEN</button>
              <button type="button" aria-label="Teil setzen" {...press(() => bauApi.current?.halten(true), () => bauApi.current?.halten(false))} className={`${btn} h-28 w-28 text-lg !bg-amber-600/80`}><span className="grid place-items-center"><BauBild t={bauUi.t} size={38} /></span>{bauUi.t === 3 ? 'EINBAUEN' : 'SETZEN'}</button>
            </>
          ) : (
            <>
              <button type="button" aria-label="Rennen" {...press(() => { runRef.current = true }, () => { runRef.current = false })} className={`${btn} h-20 w-20 text-sm !bg-cyan-600/60`}>RENNEN</button>
              <button type="button" aria-label="Schlagen (Q)" {...press(() => { punchReq.current = true })} className={`${btn} h-20 w-20 text-xs !bg-amber-600/70`}><span className="block text-2xl leading-none" aria-hidden>👊</span>SCHLAGEN</button>
              {wheelUi && wheelUi.ammo >= 0 && <button type="button" aria-label="Schießen (F)" {...press(() => { shootKey.current = true }, () => { shootKey.current = false })} className={`${btn} h-20 w-20 text-xs !bg-rose-600/75`}><GunIcon id={wheelUi.cur} alt="🎯" className="mx-auto h-8 w-16" />SCHIESSEN</button>}
              {bergAn ? <button type="button" aria-label="Runterklettern (Umschalt)" {...press(() => { kletterAb.current = true }, () => { kletterAb.current = false })} className={`${btn} h-24 w-24 text-sm !bg-sky-700/75`}><span className="block text-2xl leading-none" aria-hidden>▼</span>RUNTER</button> : <button type="button" aria-label="Ducken (Strg)" aria-pressed={duckUi} onClick={() => duckRef.current()} className={`${btn} h-20 w-20 text-sm ${duckUi ? '!bg-sky-500/85' : '!bg-slate-700/70'}`}>{duckUi ? 'HOCH' : 'DUCKEN'}</button>}
              <button type="button" aria-label={bergAn ? 'Hochklettern oder springen (Leertaste)' : 'Springen'} {...hold('jump')} className={`${btn} h-28 w-28 text-lg !bg-emerald-600/65`}>{bergAn ? <><span className="block text-3xl leading-none" aria-hidden>▲</span>HOCH</> : 'SPRINGEN'}</button>
            </>
          )
        ) : (
          <>
            {heliUi && !driveUi && <button type="button" aria-label="Runter" {...press(() => { heliDown.current = true }, () => { heliDown.current = false })} className={`${btn} h-20 w-24 text-base !bg-sky-700/70`}>RUNTER</button>}
            {heliUi && !driveUi && <button type="button" aria-label="Rakete" onPointerDown={() => rocketRef.current()} className={`${btn} h-20 w-24 text-base !bg-orange-600/70`}>RAKETE</button>}
            {flyer && !driveUi && !footUi.ride && <button type="button" aria-label="Fliegen" {...hold('fly')} className={`${btn} h-20 w-24 text-base !bg-cyan-600/60`}>FLIEGEN</button>}
            {tankUi && !footUi.nur && <button type="button" aria-label="Kanone abfeuern (F)" {...press(() => { shootKey.current = true }, () => { shootKey.current = false })} className={`${btn} h-20 w-20 text-sm !bg-rose-600/75`}>FEUER</button>}
            {wheelUi && wheelUi.ammo >= 0 && !driveUi && !tankUi && <button type="button" aria-label="Aus dem Fenster schießen (F)" {...press(() => { shootKey.current = true }, () => { shootKey.current = false })} className={`${btn} h-20 w-20 text-xs !bg-rose-600/75`}><GunIcon id={wheelUi.cur} alt="🎯" className="mx-auto h-8 w-16" />SCHIESSEN</button>}
            {zweiUi && <button type="button" aria-label="Sprung (E)" {...hold('fly')} className={`${btn} h-20 w-20 text-sm !bg-amber-600/75 ${zweiUi.jump ? '' : 'opacity-50'}`}>SPRUNG</button>}
            {zweiUi && <button type="button" aria-label="Gold-Turbo (Umschalt)" {...press(() => { runRef.current = true }, () => { runRef.current = false })} className={`${btn} h-20 w-20 text-sm !bg-amber-500/80`}>TURBO</button>}
            {!footUi.ride && <button type="button" aria-label="Bremse" {...hold('brake')} className={`${btn} h-20 w-24 text-base !bg-rose-600/60`}>BREMSE</button>}
            {!footUi.ride && <button type="button" aria-label="Gas" {...hold('gas')} className={`${btn} h-28 w-28 text-xl !bg-emerald-600/65`}>GAS</button>}
          </>
        )}
      </Movable>
      {done && (
        <div className="absolute inset-0 grid place-items-center bg-black/55 p-4" role="dialog" aria-label="Ergebnis">
          <div className="w-full max-w-sm space-y-3 rounded-2xl bg-slate-900/95 p-5 text-center text-white">
            <p className="text-sm text-slate-300">Im Ziel!</p>
            <p className="text-4xl font-black">{hud.pos}. Platz</p>
            <p className="font-mono text-xl">{fmt(done.ms)}</p>
            {done.best > 0 && <p className="text-sm text-amber-200">Beste Runde {fmt(done.best)}</p>}
            {reward && (reward.coins > 0 ? <p className="text-sm font-semibold text-emerald-300">+{reward.coins.toLocaleString('de-DE')} Coins fürs Rennen</p> : reward.capped ? <p className="text-xs text-slate-400">Tageslimit für Renn-Coins erreicht.</p> : null)}
            {done.standings.length > 1 && <ul className="space-y-0.5 text-left text-sm">{[...done.standings].sort((a, b) => (a.ms ?? 1e12) - (b.ms ?? 1e12)).map((s, i) => <li key={s.name + i} className={s.me ? 'font-bold text-accent-cyan' : ''}>{i + 1}. {s.name} {s.ms !== null ? `· ${fmt(s.ms)}` : '· fährt noch'}</li>)}</ul>}
            <div className="flex justify-center gap-2">
              {onAgain && <button type="button" onClick={onAgain} className="min-h-[44px] rounded-lg bg-accent-cyan px-4 font-semibold text-slate-950">Nochmal</button>}
              {onExit && <button type="button" onClick={onExit} className="min-h-[44px] rounded-lg bg-white/10 px-4">Zurück</button>}
            </div>
          </div>
        </div>
      )}
      <p className="pointer-events-none sr-only">Steuerung: Pfeiltasten oder WASD, R setzt das Auto zurück, C wechselt die Kamera, Bremse + Lenken driftet. Zu Fuß: Q schlägt, F oder Klick schießt, 1 bis 9 wählt die Waffe, R lädt nach.{flyer ? ' E lässt den Roadster 2 Sekunden fliegen (danach 20 s laden).' : ''}{assistOk ? ' F schaltet den Fahrassistenten ein.' : ''}</p>
    </div>
  )
}

/** Schlafend auf dem Rücken liegen */
function lyingPose(m: import('three').Group): void {
  const inner = m.children[0] as import('three').Group
  inner.rotation.x = 1.5; inner.position.y = 0.3
}
