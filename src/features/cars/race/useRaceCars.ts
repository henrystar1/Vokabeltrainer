import { BOHRFIX_AUTO, BOHRFIX_ID, uFertig, uLaden } from './bohrfix'
import { KRISTALL_AUTO, KRISTALL_ID, kAlle, kLaden } from './kristall'
import { useCallback, useEffect, useState } from 'react'
import { setNightEnabled } from './daynight'
import { carList, bohrfixAuto, carUpgrades, kristallAuto, panzerLokal, raceSuperInfo, type SuperInfo } from '../../../services/cars'
import { SUPERCAR, setDmgConfig, setFlyConfig, setSeats } from '../stats'
import { NO_UP, type Up } from '../tuning'
import type { RaceCarInfo } from './RaceView'
import { setFootSpeeds } from './foot'
import { getColor } from '../carPrefs'
import { BICYCLE_INFO, BICYCLE_OFFERS } from '../bicycles'
import { autohofBesitzer } from '../../../services/cars'
import { useAuthOptional } from '../../auth/AuthProvider'

/** Auto, das man im Rennen fahren kann. */
export interface RaceCarOption extends RaceCarInfo { id: string; top: number | null; up: Up }

interface State { cars: RaceCarOption[]; superOk: boolean; /** Fahrassistent erlaubt (nur Admin) */ assistOk: boolean; ready: boolean }
const EMPTY: State = { cars: [], superOk: false, assistOk: false, ready: false }

/** Eigene Autos mit Tuning (und das Supercar, wenn freigegeben) für Rennen. `ready` ist true, sobald die Antwort da ist; `reload` lädt neu (nach Tuning). */
export function useRaceCars(): State & { reload: () => Promise<void> } {
  const [state, setState] = useState<State>(EMPTY), ich = useAuthOptional()?.user?.id
  const load = useCallback(async () => {
    const [list, ups, info] = await Promise.all([carList().catch(() => []), carUpgrades().catch(() => []), raceSuperInfo().catch((): SuperInfo => ({ ok: false, kmh: 700, assist: false }))])
    setNightEnabled(info.night)
    setFlyConfig(info.fly)
    setSeats(info.seats)
    setDmgConfig(info.dmg)
    setFootSpeeds(info.walk, info.run)
    const upOf = (id: string): Up => { const u = ups.find((x) => x.car_id === id); return u ? { motor: u.motor, reifen: u.reifen, bremse: u.bremse, panzer: u.panzer } : { ...NO_UP, panzer: panzerLokal(id) } }
    const own: RaceCarOption[] = list.filter((c) => c.owned).map((c) => ({ id: c.id, name: c.name, kind: c.kind, color: getColor(c.id) ?? c.color, top: c.top_kmh, up: upOf(c.id) }))
    if (kAlle(kLaden()) && !own.some((c) => c.id === KRISTALL_ID)) { void kristallAuto().catch(() => undefined); own.push({ ...KRISTALL_AUTO, color: getColor(KRISTALL_ID) ?? KRISTALL_AUTO.color, up: upOf(KRISTALL_ID) }) }
    if (uFertig(uLaden()) && !own.some((c) => c.id === BOHRFIX_ID)) { void bohrfixAuto().catch(() => undefined); own.push({ ...BOHRFIX_AUTO, color: getColor(BOHRFIX_ID) ?? BOHRFIX_AUTO.color, up: upOf(BOHRFIX_ID) }) }
    // Wem das Autohaus mit dem Fahrradladen gehört, der darf alle Räder umsonst nehmen, solange es ihm gehört
    const besitzer = autohofBesitzer(); if (besitzer && ich === besitzer) { const da = new Set(own.map((c) => c.id)); own.push(...BICYCLE_OFFERS.filter((o) => !da.has(o.id)).map((o): RaceCarOption => ({ id: o.id, name: o.name, kind: o.kind, color: o.color, top: BICYCLE_INFO[o.kind].kmh, up: NO_UP }))) }
    return { cars: info.ok ? [{ ...SUPERCAR, color: getColor(SUPERCAR.id) ?? SUPERCAR.color, top: info.kmh, up: NO_UP }, ...own] : own, superOk: info.ok, assistOk: info.assist, ready: true }
  }, [ich])
  useEffect(() => {
    let on = true
    void load().then((s) => { if (on) setState(s) })
    return () => { on = false }
  }, [load])
  const reload = useCallback(async () => { setState(await load()) }, [load])
  return { ...state, reload }
}
