import { useEffect, useMemo, useState } from 'react'
import { Ear, Phone } from 'lucide-react'
import Card from '../components/ui/Card'
import PageHeader from '../components/ui/PageHeader'
import { TextInput } from '../components/ui/Field'
import { EmptyState } from '../components/ui/States'
import { useAuth } from '../features/auth/AuthProvider'
import PushSettings from '../features/push/PushSettings'
import { useChat } from '../features/gamechat/useChat'
import type { Person } from '../features/gamechat/store'
import { StufenWahl, useRufen } from '../features/telefon/StufenWahl'
import { rufeAlsAdmin, useStufe } from '../features/telefon/ruf'
import { setErreichbar, useErreichbar } from '../features/telefon/telefonNetz'
import { useAsync } from '../lib/useAsync'
import { adminListUsers } from '../services/admin'

function Zeile({ p, hinweis, gruen, zu, onRuf }: { p: Person; hinweis?: string; gruen: boolean; zu: boolean; onRuf: (mic: boolean) => void }) {
  return (
    <li className="flex min-h-[56px] items-center gap-3 rounded-xl px-2">
      <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${gruen ? 'bg-emerald-400' : 'bg-slate-500'}`} />
      <span className="min-w-0 flex-1"><b className="block truncate font-semibold" translate="no">{p.name}</b>{hinweis && <span className="block text-xs text-slate-400">{hinweis}</span>}</span>
      <button type="button" disabled={zu} onClick={() => onRuf(false)} aria-label={`${p.name} anrufen, nur zuhören`} title="Nur zuhören, ohne dein Mikrofon" className="grid h-11 w-11 place-items-center rounded-full bg-slate-600 text-white transition hover:bg-slate-500 disabled:opacity-40"><Ear size={19} /></button>
      <button type="button" disabled={zu} onClick={() => onRuf(true)} aria-label={`${p.name} anrufen`} className="inline-flex h-11 items-center gap-2 rounded-full bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-40"><Phone size={18} />Anrufen</button>
    </li>
  )
}
/** Admin: auch Leute anrufen, die die Website gerade nicht offen haben */
function NichtDa({ da, sag }: { da: readonly Person[]; sag: (t: string) => void }) {
  const { user } = useAuth(), c = useChat(), w = useStufe(), q = useAsync(adminListUsers, []), [such, setSuch] = useState('')
  const l = useMemo(() => { const drin = new Set(da.map((p) => p.id)), s = such.trim().toLowerCase(); return (q.data ?? []).filter((u) => u.user_id !== user?.id && !u.blocked && u.approved !== false && !drin.has(u.user_id) && (!s || u.display_name.toLowerCase().includes(s))).sort((a, b) => a.display_name.localeCompare(b.display_name)) }, [q.data, da, such, user?.id])
  return (
    <section className="mt-5 border-t border-white/10 pt-4">
      <h2 className="font-semibold">Gerade nicht auf der Website</h2>
      <p className="mb-3 mt-1 text-sm text-slate-400">Das Gerät bekommt eine Mitteilung, wenn die Person Mitteilungen eingeschaltet hat. Es klingelt bis zu anderthalb Minuten, bis sie die Website öffnet.</p>
      <TextInput value={such} onChange={(e) => setSuch(e.target.value)} placeholder="Name suchen" aria-label="Name suchen" />
      <ul className="mt-2 max-h-96 space-y-1 overflow-y-auto">{l.slice(0, 60).map((u) => <Zeile key={u.user_id} p={{ id: u.user_id, name: u.display_name }} gruen={false} zu={!!c.call} onRuf={(mic) => { sag(''); void rufeAlsAdmin({ id: u.user_id, name: u.display_name, da: false }, w, mic, sag) }} />)}</ul>
      {q.data && !l.length && <p className="py-3 text-sm text-slate-400">Niemand gefunden.</p>}
    </section>
  )
}
/** Alle anrufen, die gerade irgendwo auf der Website sind */
export default function Anrufen() {
  const c = useChat(), da = useErreichbar(), { hidePresence, isAdmin } = useAuth(), leute = c.people(), [, f] = useState(0), [info, setInfo] = useState(''), rufen = useRufen(setInfo)
  useEffect(() => { const t = window.setInterval(() => f((x) => x + 1), 3000); return () => window.clearInterval(t) }, [])
  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Community" title="Anrufen" />
      <Card>
        <p className="mb-4 text-sm text-slate-300">Hier stehen alle, die die Website gerade offen haben. Der Ton geht direkt von Gerät zu Gerät.</p>
        <StufenWahl />
        {info && <p role="status" className="mb-3 rounded-xl bg-white/5 px-3 py-2 text-sm text-slate-200">{info}</p>}
        {leute.length ? <ul className="space-y-1">{leute.map((p) => <Zeile key={p.id} p={p} gruen hinweis={p.aus ? 'Hat Anrufe aus. Bei dir klingelt es trotzdem.' : undefined} zu={!!c.call} onRuf={(mic) => { setInfo(''); rufen(p, mic) }} />)}</ul>
          : <EmptyState title={c.online ? 'Gerade ist niemand da' : 'Verbindung wird aufgebaut …'} text="Sobald jemand die Website öffnet, kannst du hier anrufen." />}
        {isAdmin && c.online && <NichtDa da={leute} sag={setInfo} />}
        <label className="mt-5 flex min-h-[44px] cursor-pointer items-center gap-3 border-t border-white/10 pt-4 text-sm">
          <input type="checkbox" className="h-5 w-5" checked={da && !hidePresence} disabled={hidePresence} onChange={(e) => setErreichbar(e.target.checked)} />
          <span>{hidePresence ? 'Du bist versteckt und kannst nicht angerufen werden. Das änderst du in den Einstellungen.' : 'Andere dürfen mich anrufen'} Der Admin kann dich immer anrufen.</span>
        </label>
      </Card>
      <Card>
        <h2 className="font-semibold">Auch klingeln, wenn die Website zu ist</h2>
        <p className="mb-3 mt-1 text-sm text-slate-300">Schalte dafür auf diesem Gerät die Mitteilungen ein. Am iPad geht das nur, wenn die Seite auf dem Home-Bildschirm liegt und du sie von dort öffnest.</p>
        <PushSettings />
      </Card>
    </div>
  )
}
