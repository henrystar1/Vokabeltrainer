import { useAuth } from '../auth/AuthProvider'
import type { Person } from '../gamechat/store'
import { gameChat } from '../gamechat/store'
import { STUFEN, rufeAlsAdmin, setStufe, useStufe } from './ruf'

/** Admin: Wie wichtig ist der nächste Anruf? Steht beim Angerufenen groß dabei. */
export function StufenWahl() {
  const w = useStufe(), { isAdmin } = useAuth(); if (!isAdmin) return null
  return (
    <fieldset className="stufen">
      <legend>Wie wichtig ist der Anruf?</legend>
      <div>{STUFEN.map((s, i) => <button key={s.kurz} type="button" aria-pressed={w === i} onClick={() => setStufe(i)} data-stufe={i}>{s.kurz}</button>)}</div>
    </fieldset>
  )
}
/** Anrufen: normale Leute wie bisher, Admins mit Wichtigkeit und auch bei „Anrufe aus“ */
export function useRufen(sag?: (t: string) => void): (p: Person, mic: boolean) => void {
  const { isAdmin } = useAuth(), w = useStufe()
  return (p, mic) => { if (isAdmin && (w > 0 || p.aus)) void rufeAlsAdmin({ id: p.id, name: p.name, da: true }, w, mic, sag); else void gameChat.ring(p.id, mic) }
}
