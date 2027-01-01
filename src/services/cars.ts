import { supabase } from '../lib/supabaseClient'
import { rpc } from './rpc'
import { registerCustomRows } from '../features/cars/customCar'
import { standLesen, type HofStand } from '../features/cars/race/autohof'

export interface CarRow { id: string; name: string; kind: string; color: string; price: number; active: boolean; owned: boolean; top_kmh: number | null; /** Bauplan (nur eigene Autos vom Admin) */ spec?: unknown; /** selbst gebaut (Autobauer) */ mine?: boolean }
/** Autoliste; eigene Autos (Bauplan) werden dabei im Spiel bekannt gemacht. */
export const carList = async (): Promise<CarRow[]> => { const alle = await rpc<CarRow[]>('car_list'), l = alle.filter((c) => c.id !== HOF_ID); hofStand = standLesen((alle.find((c) => c.id === HOF_ID)?.spec as { hof?: unknown } | undefined)?.hof); registerCustomRows(l); return l }
/** Wem gehört das Autohaus an der Villa? Liegt als unverkäuflicher Eintrag in der Autoliste: Alle dürfen lesen, nur Admins dürfen ändern. Im Shop taucht er nicht auf. */
const HOF_ID = 'autohof_besitz'; let hofStand: HofStand | null = null
/** Kennung des Besitzers nach dem letzten Laden der Autoliste */
export const autohofBesitzer = (): string => hofStand?.u ?? ''
export const autohofLaden = async (): Promise<HofStand | null> => { await carList(); return hofStand }
/** Der Besitzer legt Einlass und Autos selbst ab (Migration 0142; ohne sie übernimmt das der Admin im Spiel) */
export const autohofRechte = (s: HofStand) => rpc<void>('autohof_rechte', { p_d: s.d ?? {}, p_c: s.c }).catch((e) => { if (!missing(e)) throw e })
export const autohofSpeichern = (s: HofStand) => rpc<void>('admin_car_custom_save', { p_id: HOF_ID, p_name: 'Autohaus an der Villa', p_price: 1000000000, p_top: 50, p_color: '#16317f', p_spec: { parts: [{}], hof: s } })
export const adminCarCustomSave = (id: string, name: string, price: number, top: number, color: string, spec: unknown) => rpc<void>('admin_car_custom_save', { p_id: id, p_name: name, p_price: price, p_top: top, p_color: color, p_spec: spec })
/** Admin: eigenes Auto löschen (liefert die Zahl der Besitzer, die den Preis zurückbekamen) */
export const adminCarDelete = (id: string) => rpc<number>('admin_car_delete', { p_id: id })
/** Darf ich Autos bauen (Admin oder vom Admin freigegeben)? */
export const carBuilderOk = () => rpc<boolean>('car_builder_ok')
export const adminCarBuilderGet = (user: string) => rpc<boolean>('admin_car_builder_get', { p_user: user })
export const adminCarBuilderSet = (user: string, on: boolean) => rpc<void>('admin_car_builder_set', { p_user: user, p_on: on })
export const carBuy = (id: string) => rpc<number>('car_buy', { p_id: id })
export const carSell = (id: string) => rpc<number>('car_sell', { p_id: id })
export const adminCarSet = (id: string, price: number, active: boolean) => rpc<void>('admin_car_set', { p_id: id, p_price: price, p_active: active })
export const raceSubmit = (track: string, car: string, lapMs: number) => rpc<void>('race_submit', { p_track: track, p_car: car, p_lap_ms: lapMs })

export interface RaceTrackRow { id: string; name: string; pts: Array<[number, number]>; width: number; public: boolean; mine: boolean; owner: string; /** ausgefüllte Übungsfläche */ fill?: boolean }
export const raceTrackList = () => rpc<RaceTrackRow[]>('race_track_list')
export const raceTrackSave = (name: string, pts: Array<[number, number]>, width: number, isPublic: boolean, fill = false) => rpc<string>('race_track_save', { p_name: name, p_pts: pts, p_width: width, p_public: isPublic, p_fill: fill })
export const raceTrackDelete = (id: string) => rpc<void>('race_track_delete', { p_id: id })
export interface BoardRow { name: string; car: string; kind: string; color: string; ms: number; me: boolean }
export interface CarBoardRow { name: string; kind: string; color: string; top: number | null; ms: number; driver: string }
export const raceBoard = (track: string) => rpc<BoardRow[]>('race_board', { p_track: track })
export const raceCarBoard = (track: string) => rpc<CarBoardRow[]>('race_car_board', { p_track: track })
export const raceSuperOk = () => rpc<boolean>('race_super_ok')
export interface SuperRow { id: string; name: string; role: string; granted: boolean; /** wirksames Tempo (km/h) */ kmh: number; /** eigenes Tempo gesetzt (sonst Standard) */ custom: boolean; /** hat den Fahrassistenten */ assist?: boolean }
export const adminSuperList = () => rpc<SuperRow[]>('admin_super_list')
export const adminSuperSet = (user: string, on: boolean) => rpc<void>('admin_super_set', { p_user: user, p_on: on })
export const adminSuperSpeed = (kmh: number) => rpc<void>('admin_super_speed', { p_kmh: kmh })
/** Fahrassistent für eine Person mit Supercar-Zugang an/aus. */
export const adminSuperAssist = (user: string, on: boolean) => rpc<void>('admin_super_assist', { p_user: user, p_on: on })
/** Tempo des Supercars für einen Nutzer (null = Standard). */
export const adminSuperUserSpeed = (user: string, kmh: number | null) => rpc<void>('admin_super_user_speed', { p_user: user, p_kmh: kmh })
export interface SuperInfo { /** Nacht in der Offenen Stadt an (false = immer Tag) */ night?: boolean; /** Schaden-Schalter je Autotyp: Bit 1 = kein Aufprallschaden, Bit 2 = kein Schussschaden */ dmg?: Record<string, number>; ok: boolean; kmh: number; /** Fahrassistent (nur Admins) */ assist: boolean; /** Flug-Einstellungen des Admins (Sekunden; Rolle an/aus) */ fly?: { sec: number; cool: number; roll: boolean }; /** Sitzplätze je Auto (Admin, Standard 4) */ seats?: number; /** Lauf- und Sprinttempo zu Fuß (m/s) */ walk?: number; run?: number }
export const adminFlySet = (sec: number, cool: number, roll: boolean) => rpc<void>('admin_fly_set', { p_sec: sec, p_cool: cool, p_roll: roll })
export const adminFootSet = (walk: number, run: number) => rpc<void>('admin_foot_set', { p_walk: walk, p_run: run })
export const adminCarDmgSet = (kind: string, crash: boolean, shot: boolean) => rpc<void>('admin_car_dmg_set', { p_kind: kind, p_crash: crash, p_shot: shot })
export const adminNightSet = (on: boolean) => rpc<void>('admin_night_set', { p_on: on })
export const adminSeatsSet = (n: number) => rpc<void>('admin_seats_set', { p_n: n })
export const raceSuperInfo = () => rpc<SuperInfo>('race_super_info')
export interface CarUpRow { car_id: string; motor: number; reifen: number; bremse: number; panzer: number }
/** Karosserie-Tuning braucht die Migration 0142. Solange sie fehlt, ist es gratis und wird nur auf diesem Gerät gemerkt. */
const PANZER = 'vt-panzer:'
let panzerServer: Promise<boolean> | null = null, panzerDa = false
const panzerOk = (): Promise<boolean> => (panzerServer ??= rpc<boolean>('car_panzer_ok').then((x) => (panzerDa = x === true), (e) => { if (!missing(e)) panzerServer = null; return false }))
export const panzerGratis = (): boolean => !panzerDa
export const panzerLokal = (car: string): number => { if (panzerDa) return 0; try { return Math.max(0, Math.min(5, Math.floor(Number(localStorage.getItem(PANZER + car)) || 0))) } catch { return 0 } }
export const carUpgrades = async (): Promise<CarUpRow[]> => { const [l] = await Promise.all([rpc<CarUpRow[]>('car_upgrades'), panzerOk()]); return l.map((u) => ({ ...u, panzer: panzerDa ? u.panzer ?? 0 : panzerLokal(u.car_id) })) }
export async function carUpgrade(car: string, part: string): Promise<{ koins: number } & CarUpRow> {
  if (part === 'panzer' && !(await panzerOk())) {
    const n = panzerLokal(car) + 1; if (n > 5) throw new Error('Das ist schon auf der höchsten Stufe.'); try { localStorage.setItem(PANZER + car, String(n)) } catch { throw new Error('Das ließ sich auf diesem Gerät nicht speichern.') }
    const [koins, l] = await Promise.all([rpc<number>('get_wallet'), carUpgrades()]), u = l.find((q) => q.car_id === car); return { koins, car_id: car, motor: u?.motor ?? 0, reifen: u?.reifen ?? 0, bremse: u?.bremse ?? 0, panzer: n }
  }
  const r = await rpc<{ koins: number } & CarUpRow>('car_upgrade', { p_car: car, p_part: part }); return { ...r, panzer: panzerDa ? r.panzer ?? 0 : panzerLokal(car) }
}
/** Coins fürs Rennen (Platz, Starterfeld inkl. dir, Zeit); der Server rechnet und deckelt pro Tag. */
export interface RaceRewardResult { coins: number; koins: number | null; capped: boolean }
/** Coins für die Polizeijagd: mit Menschen mehr als nur mit Bots, Sieger mehr als Verlierer (Server rechnet und deckelt). */
export const raceChaseReward = (humans: number, bots: number, win: boolean, secs: number) => rpc<RaceRewardResult>('race_chase_reward', { p_humans: humans, p_bots: bots, p_win: win, p_secs: secs })
export const raceReward = (place: number, field: number, ms: number, online: boolean) => rpc<RaceRewardResult>('race_reward', { p_place: place, p_field: field, p_ms: ms, p_online: online })

/** Shop/Fitnessstudio-Belohnungen (Update 139) */
export interface RacePerks { spawn_max: number; spawn_sec: number; speed_sec: number; jump_sec: number; armor_sec: number; hearts: number; shop: number; gym: number }
export const racePerkInfo = () => rpc<RacePerks>('race_perk_info')
export type PerkItem = 'spawn' | 'speed' | 'jump' | 'armor' | 'heal' | 'hearts'
export const racePerkBuy = (item: PerkItem) => rpc<RacePerks>('race_perk_buy', { p_item: item })
export const racePerkAnswer = (kind: 'shop' | 'gym') => rpc<RacePerks>('race_perk_answer', { p_kind: kind })
/** Bank: Sekunden bis zum nächsten möglichen Raub, Raub starten/mitmachen, Beute (1000 Coins, geteilt) abholen */
export const raceBankStatus = () => rpc<number>('race_bank_status')
export const raceBankClaim = () => rpc<number>('race_bank_claim')
/** Fehlt die neue Datenbankfunktion noch (Migration 0138 nicht ausgeführt)? */
const missing = (e: unknown) => (e as { code?: string } | null)?.code === 'PGRST202'
/** Beute aus der Bank: bis 2500 Coins je nach Wert, geteilt durch die Räuber (Server deckelt) */
export const raceBankPay = (amount: number) => rpc<{ coins: number; koins: number | null }>('race_bank_pay', { p_amount: Math.round(amount) }).catch((e) => { if (missing(e)) return rpc<{ coins: number; koins: number | null }>('race_bank_pay'); throw e })
export type LootPay = { coins: number; koins: number | null; /** Sekunden bis zur nächsten Auszahlung */ wait: number; /** Tagesgrenze erreicht */ full: boolean }
/** Beute von Geldtransporter, Hehler und Casino; null = Migration 0138 fehlt noch */
export const raceLootPay = (kind: 'konvoi' | 'hehler' | 'casino' | 'museum', amount: number) => rpc<LootPay>('race_loot_pay', { p_kind: kind, p_amount: Math.round(amount) }).catch((e) => { if (missing(e)) return null; throw e })
/** Goldene Münzen (Update 200) */
export const raceGoldGet = () => rpc<{ got: number[]; cars_left: number }>('race_gold_get')
export const raceGoldTake = (ids: number[]) => rpc<{ n: number; goal: number; coins: number; koins: number | null; car: boolean }>('race_gold_take', { p_ids: ids })
/** Raub vorbei (entkommen oder erwischt): ab jetzt ruht die Bank nur noch 2 Minuten */
export const raceBankEnd = () => rpc<number>('race_bank_end')
export const raceRevivePay = () => rpc<number>('race_revive_pay')
export const raceGearList = () => rpc<string[]>('race_gear_list')
export const raceMyRoles = () => rpc<{ ksk: boolean; iron: boolean; /** erst mit 0139 */ nostar?: boolean }>('race_my_roles')
export const adminRaceRolesGet = (user: string) => rpc<{ ksk: boolean; iron: boolean; /** erst mit 0139 */ nostar?: boolean }>('admin_race_roles_get', { p_user: user })
export const adminRaceRolesSet = (user: string, ksk: boolean, iron: boolean) => rpc<void>('admin_race_roles_set', { p_user: user, p_ksk: ksk, p_iron: iron })
/** Sterne für eine Person ausschalten (SQL-Datei 0139) */
export const adminRaceNostarSet = (user: string, on: boolean) => rpc<void>('admin_race_nostar_set', { p_user: user, p_on: on })
export const raceKskGet = () => rpc<unknown>('race_ksk_get')
export const raceKskSet = (color: string, weapon: string) => rpc<unknown>('race_ksk_set', { p_color: color, p_weapon: weapon })
export const raceKskBuy = (item: string) => rpc<{ item: string; koins: number }>('race_ksk_buy', { p_item: item })
export const raceHouseList = () => rpc<unknown>('race_house_list')
export const raceHousesPublic = () => rpc<unknown>('race_houses_public')
export const raceShipGet = () => rpc<{ bld: number } | null>('race_ship_get')
export const raceShipBuy = (bld: number) => rpc<{ bld: number; koins: number }>('race_ship_buy', { p_bld: bld })
export const raceHouseBuy = (bld: number) => rpc<{ bld: number; koins: number }>('race_house_buy', { p_bld: bld })
export const raceHouseSave = (bld: number, furniture: unknown, garage: unknown, wall: string | null, style = 'standard') => rpc<void>('race_house_save', { p_bld: bld, p_furniture: furniture, p_garage: garage, p_wall: wall, p_style: style })
export const raceKskMissionPay = (kind: 'kill' | 'car') => rpc<{ coins: number; koins: number }>('race_ksk_mission_pay', { p_kind: kind })
export const raceGearBuy = (item: string) => rpc<{ item: string; koins: number }>('race_gear_buy', { p_item: item })
export const raceAtmPay = () => rpc<{ coins: number; koins: number | null }>('race_atm_pay')
export const raceDutyPay = (kind: 'police' | 'medic' | 'fire') => rpc<{ coins: number; koins: number | null }>('race_duty_pay', { p_kind: kind })
/** Verbindung im Auto-Spiel (Einstellung race_net): null = Eintrag fehlt noch in der Datenbank */
export async function raceNetGet(): Promise<'peer' | 'supabase' | null> {
  const { data, error } = await supabase.from('app_settings').select('value').eq('key', 'race_net').maybeSingle()
  if (error) throw error
  return data ? (Number((data as { value: number }).value) === 1 ? 'peer' : 'supabase') : null
}
export const raceNetSet = (m: 'peer' | 'supabase') => rpc<void>('admin_set_setting', { p_key: 'race_net', p_value: m === 'peer' ? 1 : 0 })
/** Der Kristall 300 kommt auch in die Datenbank (Migration 0143); ohne sie gilt er nur auf diesem Gerät */
export const kristallAuto = () => rpc<void>('kristall_auto')
/** Bohrfix-Kombi für 100 überholte Autos eintragen (SQL 0147) */
export const bohrfixAuto = () => rpc<void>('bohrfix_auto')
