import { useState } from 'react'
import { ErrorBox, Notice } from '../ui/States'
import { errorMessage } from '../../lib/errors'
import { useAsync } from '../../lib/useAsync'
import { adminRaceRolesGet, adminRaceRolesSet } from '../../services/cars'

/** Stadtspiel: KSK und Iron Man dauerhaft für eine Person vergeben (gilt für immer, bis du es wieder nimmst). Admins haben beides immer. */
export default function RaceRolesSection({ userId, name, isAdmin }: { userId: string; name: string; isAdmin: boolean }) {
  const roles = useAsync(() => adminRaceRolesGet(userId), [userId])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const cur = roles.data ?? { ksk: false, iron: false }
  async function set(next: { ksk: boolean; iron: boolean }, ok: string) {
    setBusy(true); setError(null); setMsg(null)
    try { await adminRaceRolesSet(userId, next.ksk, next.iron); setMsg(ok); roles.reload() } catch (e) { setError(errorMessage(e)) } finally { setBusy(false) }
  }
  return (
    <section className="space-y-2 rounded-xl border border-white/10 p-3">
      <h3 className="label-mono">Stadtspiel: KSK und Iron Man</h3>
      {isAdmin ? <p className="text-sm text-slate-400">Admins haben KSK und Iron Man immer.</p> : (
        <>
          <p className="text-sm text-slate-400">Wird nicht im Spiel vergeben, sondern hier – und bleibt für immer, bis du es nimmst.</p>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex min-h-[44px] items-center gap-2"><input type="checkbox" className="h-5 w-5" disabled={busy || roles.loading} checked={cur.ksk} onChange={(e) => void set({ ...cur, ksk: e.target.checked }, e.target.checked ? `${name} ist jetzt KSK.` : `${name}: KSK genommen.`)} />KSK</label>
            <label className="flex min-h-[44px] items-center gap-2"><input type="checkbox" className="h-5 w-5" disabled={busy || roles.loading} checked={cur.iron} onChange={(e) => void set({ ...cur, iron: e.target.checked }, e.target.checked ? `${name} hat jetzt Iron Man.` : `${name}: Iron Man genommen.`)} />Iron Man</label>
          </div>
        </>
      )}
      {msg && <Notice>{msg}</Notice>}
      {(error || roles.error) && <ErrorBox message={error ?? roles.error ?? ''} />}
    </section>
  )
}
