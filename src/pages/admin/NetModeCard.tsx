import { useState } from 'react'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import { ErrorBox, Notice } from '../../components/ui/States'
import { testPeer, type NetMode, type PeerTest } from '../../features/cars/race/raceNet'
import { errorMessage } from '../../lib/errors'
import { useAsync } from '../../lib/useAsync'
import { raceNetGet, raceNetSet } from '../../services/cars'

const SQL = "insert into public.app_settings (key, value, mod_editable) values ('race_net', 0, false) on conflict (key) do nothing;"
const CHOICE: Array<{ id: NetMode; title: string; text: string }> = [
  { id: 'peer', title: 'Peer (PeerJS)', text: 'Die Geräte sprechen direkt miteinander (Stadt, Paintball, Lasertag und Parkour). Flüssiger und fast ohne Supabase-Nachrichten. Wo die Firewall das sperrt, springt für diese Person von selbst Supabase ein.' },
  { id: 'supabase', title: 'Supabase', text: 'Alles läuft über Supabase. Klappt in fast jedem Netz, braucht aber viele Nachrichten.' },
]

/** Auswertung des Netztests in einem Satz */
export function testText(t: PeerTest): string {
  if (!t.server) return 'Der Vermittlungsserver von PeerJS ist aus diesem Netz nicht erreichbar. Hier läuft das Spiel über Supabase.'
  if (t.direct) return t.relay ? 'Peer sollte in diesem Netz gut funktionieren.' : 'Peer sollte in diesem Netz meistens funktionieren. Der Umweg-Server für strenge Netze ist nicht erreichbar.'
  return t.relay ? 'Peer geht in diesem Netz nur über den Umweg-Server. Das ist etwas langsamer.' : 'Die Firewall sperrt hier wahrscheinlich Direktverbindungen. Hier läuft das Spiel über Supabase.'
}

/** Verwaltung → Spiel-Datenbanken: Womit verbindet sich das Auto-Spiel? */
export default function NetModeCard() {
  const cur = useAsync(raceNetGet, [])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [test, setTest] = useState<string | null>(null)
  const missing = !cur.loading && !cur.error && cur.data === null
  const mode: NetMode = cur.data ?? 'supabase'
  async function pick(m: NetMode) {
    setBusy(true); setMsg(null); setError(null)
    try { await raceNetSet(m); cur.reload(); setMsg(`Umgestellt auf ${m === 'peer' ? 'Peer' : 'Supabase'}. Wer gerade spielt, wechselt in höchstens einer Minute ohne Neustart.`) } catch (e) { setError(errorMessage(e)) } finally { setBusy(false) }
  }
  async function check() { setTest('Teste … (bis zu 9 Sekunden)'); try { setTest(testText(await testPeer())) } catch { setTest('Der Test hat nicht geklappt.') } }
  return (
    <Card className="space-y-3">
      <h3 className="font-semibold">Verbindung im Auto-Spiel</h3>
      <p className="text-sm text-slate-300">Gilt für die offene Stadt und Online-Rennen, für alle Spieler.</p>
      {cur.error && <ErrorBox message={cur.error} onRetry={cur.reload} />}
      {missing && <Notice tone="info">Zum Umschalten fehlt noch ein Eintrag in der Datenbank. Führe diese Zeile einmal im SQL-Editor von Supabase aus (Datei 0137_race_net.sql) und lade die Seite neu:<code className="mt-2 block select-all break-all rounded bg-black/40 p-2 text-xs">{SQL}</code></Notice>}
      <div role="radiogroup" aria-label="Verbindung im Auto-Spiel" className="grid gap-2 sm:grid-cols-2">
        {CHOICE.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={mode === c.id} disabled={busy || missing || cur.loading} onClick={() => { if (mode !== c.id) void pick(c.id) }}
            className={`rounded-xl border p-3 text-left disabled:opacity-60 ${mode === c.id ? 'border-accent-cyan bg-accent-cyan/15' : 'border-white/15 hover:bg-white/5'}`}>
            <span className="block font-semibold">{mode === c.id ? '● ' : '○ '}{c.title}</span><span className="block text-sm text-slate-300">{c.text}</span>
          </button>
        ))}
      </div>
      {msg && <p className="text-sm text-emerald-300" role="status">{msg}</p>}
      {error && <ErrorBox message={error} />}
      <div className="flex flex-wrap items-center gap-3"><Button onClick={() => void check()}>Dieses Netz testen</Button>{test && <p className="text-sm text-slate-200" role="status">{test}</p>}</div>
      <p className="text-xs text-slate-400">Gut zu wissen: Bei Peer können Mitspieler mit Technikwissen die IP-Adresse der anderen sehen. Bei Supabase geht das nicht.</p>
    </Card>
  )
}
