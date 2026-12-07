import { Link } from 'react-router-dom'
import { UPDATE_LOG } from '../features/updates/log'

/** Öffentlich erreichbar unter /updates: das Update-Protokoll. */
export default function Updates() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <h1 className="text-xl font-bold">Update-Protokoll</h1>
      <p className="text-sm text-slate-400">Das ist neu dazugekommen:</p>
      {UPDATE_LOG.map((u) => (
        <section key={u.nr} className="rounded-xl border border-white/10 bg-white/5 p-4" data-testid={`update-${u.nr}`}>
          <h2 className="font-semibold">Update {u.nr} · {u.title}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-200">
            {u.items.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </section>
      ))}
      <Link to="/" className="text-sm text-sky-400 underline">Zurück zur Startseite</Link>
    </main>
  )
}
