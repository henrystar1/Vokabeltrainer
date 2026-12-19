import { useState } from 'react'
import { ErrorBox, Notice } from '../ui/States'
import { errorMessage } from '../../lib/errors'
import { useAsync } from '../../lib/useAsync'
import { adminCarBuilderGet, adminCarBuilderSet } from '../../services/cars'

/** Autos: erlaubt einer Person, im Autohaus eigene Autos zu bauen, zu bearbeiten und zu löschen (nur ihre eigenen). Admins dürfen das immer. */
export default function CarBuilderSection({ userId, name, isAdmin }: { userId: string; name: string; isAdmin: boolean }) {
  const cur = useAsync(() => adminCarBuilderGet(userId), [userId])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  async function set(on: boolean) {
    setBusy(true); setError(null); setMsg(null)
    try { await adminCarBuilderSet(userId, on); setMsg(on ? `${name} darf jetzt Autos bauen.` : `${name}: Autobauen genommen.`); cur.reload() } catch (e) { setError(errorMessage(e)) } finally { setBusy(false) }
  }
  return (
    <section className="space-y-2 rounded-xl border border-white/10 p-3">
      <h3 className="label-mono">Autos bauen</h3>
      {isAdmin ? <p className="text-sm text-slate-400">Admins dürfen immer Autos bauen, bearbeiten und löschen.</p> : (
        <>
          <p className="text-sm text-slate-400">Erlaubt der Person, im Autohaus eigene Autos hinzuzufügen, zu bearbeiten und zu löschen – aber nur ihre eigenen.</p>
          <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" disabled={busy || cur.loading} checked={cur.data === true} onChange={(e) => void set(e.target.checked)} />Darf Autos bauen</label>
        </>
      )}
      {msg && <Notice>{msg}</Notice>}
      {(error || cur.error) && <ErrorBox message={error ?? cur.error ?? ''} />}
    </section>
  )
}
