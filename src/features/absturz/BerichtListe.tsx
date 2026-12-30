import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import Button from '../../components/ui/Button'
import { useAsync } from '../../lib/useAsync'
import { formatDateTime } from '../../lib/format'
import { setFeedbackStatus } from '../../services/koins'
import { LOHN, offeneBerichte, sammelText, titelVon } from './berichte'

/** Adminbereich → Feedback: alle offenen Absturzberichte auf einmal kopieren und abhaken */
export default function BerichtListe({ onChanged }: { onChanged: () => void }) {
  const q = useAsync(offeneBerichte, []), [st, setSt] = useState(''), [busy, setBusy] = useState(false), l = q.data ?? []
  if (!l.length) return null
  const kopieren = () => { void navigator.clipboard.writeText(sammelText(l)).then(() => setSt(l.length === 1 ? 'Der Bericht ist kopiert.' : `Alle ${l.length} Berichte sind kopiert.`)).catch(() => setSt('Kopieren ging nicht. Markiere den Text von Hand.')) }
  const erledigt = async () => { setBusy(true); for (const f of l) await setFeedbackStatus(f.id, 'done', f.staff_note ?? '', 0).catch(() => undefined); setBusy(false); setSt(''); q.reload(); onChanged() }
  return (
    <section className="glass space-y-3 rounded-2xl p-4">
      <h3 className="font-semibold">Absturzberichte ({l.length})</h3>
      <p className="text-sm text-slate-400">Für jeden Bericht bekommt der Absender von selbst {LOHN} Coins.</p>
      <div className="flex flex-wrap gap-2"><Button onClick={kopieren}><Copy size={16} /> Alle kopieren</Button><Button variant="ghost" busy={busy} onClick={() => void erledigt()}><Check size={16} /> Alle als erledigt abhaken</Button></div>
      {st && <p role="status" className="text-sm text-emerald-300">{st}</p>}
      <ul className="space-y-1">{l.map((f) => <li key={f.id}><details className="rounded-xl bg-white/5 px-3 py-2 text-sm"><summary className="min-h-[32px] cursor-pointer"><b translate="no">{f.user_name ?? 'Unbekannt'}</b> · {formatDateTime(f.created_at)} · {titelVon(f.message)}</summary><pre className="mt-2 whitespace-pre-wrap break-words text-xs text-slate-300" data-no-translate>{f.message}</pre></details></li>)}</ul>
    </section>
  )
}
