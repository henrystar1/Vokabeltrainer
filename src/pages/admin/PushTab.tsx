import { useState, type ReactNode } from 'react'
import { CheckCircle2, Copy, ExternalLink, RefreshCw, Send, Trash2, XCircle } from 'lucide-react'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import { Field, TextInput } from '../../components/ui/Field'
import { ErrorBox, Notice, Spinner } from '../../components/ui/States'
import { antwortText, geraetName, neueSchluessel, projektKennung, secretsText, sendeText } from '../../features/push/pruefung'
import { useAuth } from '../../features/auth/AuthProvider'
import { errorMessage } from '../../lib/errors'
import { formatDateTime } from '../../lib/format'
import { projektUrl } from '../../lib/supabaseClient'
import { useAsync } from '../../lib/useAsync'
import { adminPushOverview, adminPushPruefen, adminPushRemove, adminPushSave, adminPushTest } from '../../services/push'
import code from '../../../supabase/functions/push/index.ts?raw'
import sql from '../../../supabase/migrations/0144_push_verwaltung.sql?raw'

const FN = `${projektUrl}/functions/v1/push`
const ref = projektKennung(projektUrl)
const dash = (p: string) => `https://supabase.com/dashboard/project/${ref ?? '_'}/${p}`

function Kopieren({ text, children }: { text: string; children: ReactNode }) {
  const [s, setS] = useState('')
  return <Button variant="secondary" onClick={() => { void navigator.clipboard.writeText(text).then(() => setS('Kopiert!'), () => setS('Kopieren ging nicht')); window.setTimeout(() => setS(''), 2500) }}><Copy size={16} aria-hidden /> {s || children}</Button>
}
function Zu({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm text-accent-cyan underline-offset-4 hover:underline">{children} <ExternalLink size={14} aria-hidden /></a>
}
function Schritt({ nr, titel, fertig, children }: { nr: number; titel: string; fertig: boolean; children: ReactNode }) {
  return (
    <details open={!fertig} className="rounded-xl border border-white/10 bg-space-900/40 p-3">
      <summary className="flex min-h-[32px] cursor-pointer items-center gap-2 font-medium">{fertig ? <CheckCircle2 size={18} className="text-emerald-300" aria-label="erledigt" /> : <span className="grid h-5 w-5 place-items-center rounded-full bg-white/10 text-xs">{nr}</span>}{titel}</summary>
      <div className="mt-2 space-y-2 text-sm text-slate-300">{children}</div>
    </details>
  )
}

/** Verwaltung → Mitteilungen: Push einrichten, prüfen, Geräte und Protokoll */
export default function PushTab() {
  const { user } = useAuth()
  const lage = useAsync(adminPushOverview, [])
  const [busy, setBusy] = useState(''), [secret, setSecret] = useState(''), [mail, setMail] = useState(''), [neu, setNeu] = useState('')
  const [erg, setErg] = useState<{ ok: boolean; text: string } | null>(null), [error, setError] = useState<string | null>(null), [msg, setMsg] = useState<string | null>(null)
  const l = lage.data, alt = !!l && l.geraete === undefined, adresseFalsch = !!l?.adresse && l.adresse !== FN
  const fertig = !!l && l.url && l.secret && l.public_key && l.pg_net && !alt && !adresseFalsch && erg?.ok !== false
  const meins = !!l?.geraete?.some((g) => g.user_id === user?.id)

  async function tu(was: string, f: () => Promise<void>) {
    setBusy(was); setError(null); setMsg(null)
    try { await f() } catch (e) { setError(errorMessage(e)) } finally { setBusy(''); lage.reload() }
  }
  const pruefen = () => tu('pruefen', async () => { setErg(null); if (secret.trim() || adresseFalsch) { await adminPushSave(FN, secret.trim()) } setErg(antwortText(await adminPushPruefen())); setSecret('') })
  const erzeugen = () => tu('neu', async () => { const k = await neueSchluessel(); setNeu(secretsText(k, mail)); setSecret(k.secret) })
  const testen = (id: string, name: string) => tu(id, async () => { setMsg((await adminPushTest(id)) ? `Test an ${name} ist unterwegs. Das Ergebnis steht gleich unten im Protokoll.` : `An ${name} ließ sich nichts schicken.`); await new Promise((ok) => setTimeout(ok, 3000)) })

  if (lage.loading && !l) return <Spinner />
  return (
    <div className="space-y-4">
      {lage.error && <ErrorBox message={lage.error} onRetry={lage.reload} />}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-semibold">{fertig ? <CheckCircle2 size={18} className="text-emerald-300" aria-hidden /> : <XCircle size={18} className="text-amber-300" aria-hidden />}{fertig ? 'Mitteilungen sind eingerichtet' : 'Mitteilungen sind noch nicht fertig eingerichtet'}</h3>
          {l && <p className="text-sm text-slate-400">{l.devices} {l.devices === 1 ? 'Gerät' : 'Geräte'} von {l.users} {l.users === 1 ? 'Person' : 'Personen'}</p>}
        </div>
        {adresseFalsch && <Notice tone="warn">Hier ist noch die Adresse eines anderen Servers eingetragen. „Speichern und prüfen“ stellt sie auf diesen Server um.</Notice>}
        {l && !l.pg_net && <Notice tone="warn">Die Erweiterung pg_net ist aus. Schalte sie in Supabase unter Database → Extensions ein.</Notice>}
        <Schritt nr={1} titel="SQL ausführen" fertig={!!l && !alt}>
          <p>Kopieren, im SQL-Editor einfügen und auf „Run“ drücken. Danach diese Seite neu laden.</p>
          <div className="flex flex-wrap items-center gap-3"><Kopieren text={sql}>SQL kopieren</Kopieren><Zu href={dash('sql/new')}>SQL-Editor öffnen</Zu></div>
        </Schritt>
        <Schritt nr={2} titel="Edge Function „push“ anlegen" fertig={fertig}>
          <p>Neue Function über den Editor anlegen, Name genau <b>push</b>. Den ganzen Beispielcode durch diesen ersetzen und veröffentlichen. Danach bei der Function unter „Settings“ <b>Verify JWT ausschalten</b>.</p>
          <div className="flex flex-wrap items-center gap-3"><Kopieren text={code}>Code kopieren</Kopieren><Zu href={dash('functions')}>Edge Functions öffnen</Zu></div>
        </Schritt>
        <Schritt nr={3} titel="Secrets eintragen" fertig={fertig}>
          <p>In Supabase bei den Secrets alle vier Zeilen auf einmal in das Feld „Name“ einfügen und speichern. Hast du schon Secrets bekommen, nimm die und überspringe das Erzeugen.</p>
          <Field label="Deine E-Mail" hint="Apple und Google verlangen eine Kontaktadresse. Andere Spieler sehen sie nicht."><TextInput type="email" value={mail} onChange={(e) => setMail(e.target.value)} placeholder="name@beispiel.de" /></Field>
          <div className="flex flex-wrap items-center gap-3"><Button variant="secondary" busy={busy === 'neu'} onClick={() => void erzeugen()}>Neue Secrets erzeugen</Button><Zu href={dash('functions/secrets')}>Secrets öffnen</Zu></div>
          {neu && <><pre className="select-all overflow-x-auto rounded-lg bg-black/40 p-2 text-xs">{neu}</pre><Kopieren text={neu}>Secrets kopieren</Kopieren><p className="text-xs text-amber-200">Nur jetzt sichtbar. Gib sie niemandem weiter.</p></>}
        </Schritt>
        <div className="space-y-2 rounded-xl border border-white/10 bg-space-900/40 p-3">
          <p className="flex items-center gap-2 font-medium"><span className="grid h-5 w-5 place-items-center rounded-full bg-white/10 text-xs">4</span> Verbinden und prüfen</p>
          <Field label="PUSH_SECRET" hint={l?.secret ? 'Es ist schon eins gespeichert. Leer lassen, um es zu behalten.' : 'Derselbe Wert wie in Supabase. Den Rest holt sich die App selbst.'}><TextInput type="password" autoComplete="off" value={secret} onChange={(e) => setSecret(e.target.value)} /></Field>
          <Button busy={busy === 'pruefen'} disabled={alt || !l || (!l.secret && !secret.trim())} onClick={() => void pruefen()}>{secret.trim() || adresseFalsch ? 'Speichern und prüfen' : 'Jetzt prüfen'}</Button>
          {erg && <Notice tone={erg.ok ? 'ok' : 'warn'}>{erg.text}</Notice>}
        </div>
        {error && <ErrorBox message={error} />}
        {msg && <Notice tone="ok">{msg}</Notice>}
        {fertig && !meins && <Notice tone="info">Dein eigenes Gerät ist noch nicht angemeldet: Einstellungen → Hinweise → „Auf diesem Gerät einschalten“.</Notice>}
      </Card>

      {l?.geraete && <Card className="space-y-2">
        <h3 className="font-semibold">Angemeldete Geräte</h3>
        {!l.geraete.length && <p className="text-sm text-slate-400">Noch keins. Sobald alles eingerichtet ist, fragt die App beim Öffnen danach.</p>}
        <ul className="divide-y divide-white/10">
          {l.geraete.map((g) => (
            <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="min-w-0"><span className="block font-medium">{g.name ?? 'Unbekannt'}</span><span className="block text-xs text-slate-400">{geraetName(g.ua)} · {g.ok ? `zuletzt zugestellt ${formatDateTime(g.ok)}` : `angemeldet ${formatDateTime(g.seit)}, noch nichts zugestellt`}</span></span>
              <span className="flex gap-1">
                <Button variant="ghost" busy={busy === g.user_id} onClick={() => void testen(g.user_id, g.name ?? 'dieses Gerät')}><Send size={16} aria-hidden /> Test</Button>
                <Button variant="ghost" aria-label={`Gerät von ${g.name ?? 'Unbekannt'} entfernen`} busy={busy === g.id} onClick={() => void tu(g.id, () => adminPushRemove(g.id))}><Trash2 size={16} aria-hidden /></Button>
              </span>
            </li>
          ))}
        </ul>
      </Card>}

      {!!l && !alt && <Card className="space-y-2">
        <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">Letzte Mitteilungen</h3><Button variant="ghost" onClick={lage.reload}><RefreshCw size={16} aria-hidden /> Neu laden</Button></div>
        {!l.log.length && <p className="text-sm text-slate-400">Noch nichts verschickt.</p>}
        <ul className="divide-y divide-white/10 text-sm">
          {l.log.map((e, i) => { const t = sendeText(e.status, e.antwort); return <li key={`${e.created_at}-${i}`} className="py-2"><span className="block">{e.name ?? 'Unbekannt'}: {e.title}</span><span className={`block text-xs ${t.ok === false ? 'text-amber-200' : t.ok ? 'text-emerald-300' : 'text-slate-400'}`}>{formatDateTime(e.created_at)} · {t.text}</span></li> })}
        </ul>
      </Card>}
    </div>
  )
}
