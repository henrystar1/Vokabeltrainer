import { useEffect } from 'react'
import { Building2, EyeOff } from 'lucide-react'
import { ManageButton } from '../components/admin/ManageUser'
import PlayerTag from '../components/profile/PlayerTag'
import Card from '../components/ui/Card'
import PageHeader from '../components/ui/PageHeader'
import { EmptyState, ErrorBox, Spinner } from '../components/ui/States'
import { useAuth } from '../features/auth/AuthProvider'
import { useAsync } from '../lib/useAsync'
import { getPresence } from '../services/social'
import { adminUserStatus } from '../services/admin'
import { useStadtLeute } from '../features/telefon/telefonNetz'
import { activityLabel } from '../lib/activity'
import type { PresenceRow } from '../types'

/** Zuletzt gesehen, als Text: "gerade eben", "vor 5 Min.", "vor 3 Std.", "gestern", "vor 4 Tagen". */
export function lastSeenText(iso: string, now = Date.now()): string {
  const min = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000))
  if (min < 1) return 'gerade eben'
  if (min < 60) return `vor ${min} Min.`
  if (min < 180) {
    const m = min % 60
    return `vor ${Math.floor(min / 60)} Std.${m > 0 ? ` ${m} Min.` : ''}`
  }
  const h = Math.floor(min / 60)
  if (h < 24) return `vor ${h} Std.`
  const d = Math.floor(h / 24)
  return d === 1 ? 'gestern' : `vor ${d} Tagen`
}

/** Wer gerade online ist und wann die anderen zuletzt da waren. */
export default function Presence() {
  const { user, isAdmin } = useAuth()
  const list = useAsync(getPresence, [])
  /** Wer gerade in der 3D-Stadt ist, kommt sofort über den Kanal der Website, nicht erst mit der nächsten Meldung */
  const stadt = useStadtLeute()
  /** Nur Admins: was macht die Person gerade? */
  const status = useAsync(() => (isAdmin ? adminUserStatus() : Promise.resolve([])), [isAdmin])
  useEffect(() => {
    const t = window.setInterval(() => { if (document.visibilityState === 'visible') { list.reload(); if (isAdmin) status.reload() } }, 30_000)
    return () => window.clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const online = list.data?.filter((x) => x.online || stadt.includes(x.user_id)) ?? []
  const away = list.data?.filter((x) => !x.online && !stadt.includes(x.user_id)) ?? []
  const inStadt = online.filter((x) => stadt.includes(x.user_id)).length
  const row = (x: PresenceRow) => {
    const da = stadt.includes(x.user_id), an = x.online || da
    const st = status.data?.find((s) => s.user_id === x.user_id)
    return (
    <li key={x.user_id} className="flex min-h-[52px] items-center justify-between gap-3 rounded-xl px-3">
      <span className="flex min-w-0 items-center gap-3">
        <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${an ? 'bg-emerald-400 shadow-[0_0_8px_rgb(52_211_153)]' : 'bg-slate-600'}`} />
        <PlayerTag name={x.display_name} cosmetics={x} size={34} />
        {x.user_id === user?.id && <span className="label-mono text-accent-cyan">Du</span>}
        {x.hidden && <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-slate-400" title="Diese Person hat ihre Anzeige deaktiviert – nur Admins sehen sie."><EyeOff size={11} /> versteckt</span>}
      </span>
      <span className={`shrink-0 text-right text-xs ${an ? 'text-emerald-300' : 'text-slate-500'}`}>
        {da ? <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-300/15 px-2.5 py-1 font-semibold text-amber-200"><Building2 size={13} aria-hidden /> in der Stadt</span> : x.online ? 'online' : lastSeenText(x.last_seen_at)}
        {isAdmin && !da && x.online && st?.activity !== undefined && <span className="block text-[11px] text-emerald-200/80">{activityLabel(st.activity)}</span>}
      </span>
      <ManageButton userId={x.user_id} name={x.display_name} />
    </li>
    )
  }

  return (
    <div>
      <PageHeader eyebrow="Community" title="Wer ist da?" />
      {list.loading && !list.data && <Spinner />}
      {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.data?.length === 0 && <EmptyState title="Noch niemand zu sehen" />}
      {list.data && list.data.length > 0 && (
        <div className="space-y-5">
          <Card className="p-2">
            <p className="label-mono px-3 pb-1 pt-2">Gerade online · {online.length}{inStadt > 0 && ` · ${inStadt} in der Stadt`}</p>
            {online.length === 0 ? <p className="px-3 pb-3 text-sm text-slate-500">Gerade ist niemand online.</p> : <ul>{online.map(row)}</ul>}
          </Card>
          {away.length > 0 && (
            <Card className="p-2">
              <p className="label-mono px-3 pb-1 pt-2">Zuletzt gesehen</p>
              <ul>{away.map(row)}</ul>
            </Card>
          )}
          <p className="text-xs text-slate-500">Als „online“ zählt, wer in der letzten Minute aktiv war. Wer nicht auftauchen möchte, schaltet es in den Einstellungen aus.</p>
        </div>
      )}
    </div>
  )
}
