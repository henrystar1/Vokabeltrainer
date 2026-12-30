import { useState } from 'react'
import { ErrorBox, Notice } from '../ui/States'
import { errorMessage } from '../../lib/errors'
import { useAsync } from '../../lib/useAsync'
import { adminRaceNostarSet, autohofLaden, autohofSpeichern, adminRaceRolesGet, adminRaceRolesSet } from '../../services/cars'

/** Stadtspiel: KSK, Iron Man und „keine Sterne“ dauerhaft für eine Person vergeben (gilt für immer, bis du es wieder nimmst). Admins haben KSK und Iron Man immer. */
export default function RaceRolesSection({ userId, name, isAdmin }: { userId: string; name: string; isAdmin: boolean }) {
  const roles = useAsync(() => adminRaceRolesGet(userId), [userId])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const cur: { ksk: boolean; iron: boolean; nostar?: boolean } = roles.data ?? { ksk: false, iron: false }
  async function set(next: { ksk: boolean; iron: boolean }, ok: string) {
    setBusy(true); setError(null); setMsg(null)
    try { await adminRaceRolesSet(userId, next.ksk, next.iron); setMsg(ok); roles.reload() } catch (e) { setError(errorMessage(e)) } finally { setBusy(false) }
  }
  async function setNostar(on: boolean) {
    setBusy(true); setError(null); setMsg(null)
    try { await adminRaceNostarSet(userId, on); setMsg(on ? `${name} bekommt keine Sterne mehr und wird nicht verfolgt.` : `${name} kann wieder Sterne bekommen.`); roles.reload() } catch (e) { setError(errorMessage(e)) } finally { setBusy(false) }
  }
  const hof = useAsync(autohofLaden, [])
  async function schenken(on: boolean) {
    setBusy(true); setError(null); setMsg(null)
    try { await autohofSpeichern({ u: on ? userId : '', n: on ? name : '', c: [] }); setMsg(on ? `${name} gehört jetzt das Autohaus neben der Villa.` : 'Das Autohaus gehört jetzt niemandem.'); hof.reload() } catch (e) { setError(errorMessage(e)) } finally { setBusy(false) }
  }
  const ready = cur.nostar !== undefined
  return (
    <section className="space-y-2 rounded-xl border border-white/10 p-3">
      <h3 className="label-mono">Stadtspiel: KSK, Iron Man und Sterne</h3>
      {isAdmin ? <p className="text-sm text-slate-400">Admins haben KSK und Iron Man immer.</p> : (
        <>
          <p className="text-sm text-slate-400">Wird nicht im Spiel vergeben, sondern hier – und bleibt für immer, bis du es nimmst.</p>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex min-h-[44px] items-center gap-2"><input type="checkbox" className="h-5 w-5" disabled={busy || roles.loading} checked={cur.ksk} onChange={(e) => void set({ ...cur, ksk: e.target.checked }, e.target.checked ? `${name} ist jetzt KSK.` : `${name}: KSK genommen.`)} />KSK</label>
            <label className="flex min-h-[44px] items-center gap-2"><input type="checkbox" className="h-5 w-5" disabled={busy || roles.loading} checked={cur.iron} onChange={(e) => void set({ ...cur, iron: e.target.checked }, e.target.checked ? `${name} hat jetzt Iron Man.` : `${name}: Iron Man genommen.`)} />Iron Man</label>
          </div>
        </>
      )}
      <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" disabled={busy || roles.loading || !ready} checked={!!cur.nostar} onChange={(e) => void setNostar(e.target.checked)} />Keine Sterne: Die Polizei verfolgt diese Person nicht</label>
      <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" disabled={busy || hof.loading} checked={hof.data?.u === userId} onChange={(e) => void schenken(e.target.checked)} />Autohaus neben der Villa{hof.data?.u && hof.data.u !== userId ? ` (gehört gerade ${hof.data.n})` : ''}</label>
      <p className="text-sm text-slate-400">Sie kann trotzdem bei jedem Raub mitmachen und bekommt die normale Beute. Gilt im laufenden Spiel nach spätestens einer Minute.</p>
      {roles.data && !ready && <p className="text-sm text-amber-300">Dafür fehlt noch die SQL-Datei 0139_race_nostar.sql in Supabase.</p>}
      {msg && <Notice>{msg}</Notice>}
      {(error || roles.error) && <ErrorBox message={error ?? roles.error ?? ''} />}
    </section>
  )
}
