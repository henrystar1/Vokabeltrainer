import { useEffect, useState } from 'react'
import { Ear, Phone } from 'lucide-react'
import Card from '../components/ui/Card'
import PageHeader from '../components/ui/PageHeader'
import { EmptyState } from '../components/ui/States'
import { useAuth } from '../features/auth/AuthProvider'
import { useChat } from '../features/gamechat/useChat'
import { setErreichbar, useErreichbar } from '../features/telefon/telefonNetz'

/** Alle anrufen, die gerade irgendwo auf der Website sind */
export default function Anrufen() {
  const c = useChat(), da = useErreichbar(), { hidePresence } = useAuth(), leute = c.people(), [, f] = useState(0)
  useEffect(() => { const t = window.setInterval(() => f((x) => x + 1), 3000); return () => window.clearInterval(t) }, [])
  return (
    <div>
      <PageHeader eyebrow="Community" title="Anrufen" />
      <Card>
        <p className="mb-4 text-sm text-slate-300">Hier stehen alle, die die Website gerade offen haben. Der Ton geht direkt von Gerät zu Gerät.</p>
        {leute.length ? <ul className="space-y-1">{leute.map((p) => (
          <li key={p.id} className="flex min-h-[56px] items-center gap-3 rounded-xl px-2">
            <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400" />
            <b className="min-w-0 flex-1 truncate font-semibold" translate="no">{p.name}</b>
            <button type="button" disabled={!!c.call} onClick={() => void c.ring(p.id, false)} aria-label={`${p.name} anrufen, nur zuhören`} title="Nur zuhören, ohne dein Mikrofon" className="grid h-11 w-11 place-items-center rounded-full bg-slate-600 text-white transition hover:bg-slate-500 disabled:opacity-40"><Ear size={19} /></button>
            <button type="button" disabled={!!c.call} onClick={() => void c.ring(p.id, true)} aria-label={`${p.name} anrufen`} className="inline-flex h-11 items-center gap-2 rounded-full bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-40"><Phone size={18} />Anrufen</button>
          </li>))}</ul>
          : <EmptyState title={c.online ? 'Gerade ist niemand da' : 'Verbindung wird aufgebaut …'} text="Sobald jemand die Website öffnet, kannst du hier anrufen." />}
        <label className="mt-5 flex min-h-[44px] cursor-pointer items-center gap-3 border-t border-white/10 pt-4 text-sm">
          <input type="checkbox" className="h-5 w-5" checked={da && !hidePresence} disabled={hidePresence} onChange={(e) => setErreichbar(e.target.checked)} />
          <span>{hidePresence ? 'Du bist versteckt und kannst nicht angerufen werden. Das änderst du in den Einstellungen.' : 'Andere dürfen mich anrufen'}</span>
        </label>
      </Card>
    </div>
  )
}
