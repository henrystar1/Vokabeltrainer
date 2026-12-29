import { useState } from 'react'
import { APP_UPDATE } from '../../../version'
import { netzWahl, type NetWahl } from './raceNet'
import { report, verdict, type NetView } from './netDiag'

const DOT = { gut: 'bg-emerald-400', schlecht: 'bg-rose-500', offen: 'bg-slate-500' } as const
/** Verbindung ansehen: Woran liegt es, welche Station antwortet, was war zuletzt? */
export default function NetPanel({ view, busy, onCheck, onRetry, onClose, onWahl }: { view: NetView; busy: boolean; onCheck: () => void; onRetry: () => void; onClose: () => void; onWahl: (w: NetWahl) => void }) {
  const [copied, setCopied] = useState(''), [wahl, setWahl] = useState<NetWahl>(() => netzWahl().w), q = verdict(view), p = view.probe
  const ms = (n: number | null): [keyof typeof DOT, string] => (n === null ? ['offen', busy ? 'wird geprüft …' : 'nicht geprüft'] : n < 0 ? ['schlecht', 'nicht erreichbar'] : ['gut', `${n} ms`])
  const rows: Array<[string, keyof typeof DOT, string]> = [
    ['Dein Internet', ...(view.onLine ? ms(p.web) : (['schlecht', 'kein Netz'] as [keyof typeof DOT, string]))],
    ['Spiel-Server (Supabase)', p.code >= 500 || p.code === 402 ? 'schlecht' : ms(p.game)[0], p.code === 402 ? 'gesperrt (402)' : p.code >= 500 ? `Fehler ${p.code}` : ms(p.game)[1]],
    ['Spiel-Kanal', view.sb ? 'gut' : 'schlecht', view.sb ? (view.ping ? `verbunden, ${view.ping} ms` : 'verbunden') : `getrennt seit ${Math.max(1, Math.round(view.down / 1000))} s`],
    ...(view.mode === 'peer' ? ([['Vermittlung (PeerJS)', view.broker ? 'gut' : ms(p.peer)[0] === 'gut' ? 'offen' : ms(p.peer)[0], view.broker ? 'verbunden' : p.peer === null ? 'nicht verbunden' : p.peer < 0 ? 'nicht erreichbar' : 'erreichbar, verbindet …'], ['Mitspieler direkt', view.all === 0 || view.direct === view.all ? 'gut' : 'offen', view.all ? `${view.direct} von ${view.all}` : 'niemand sonst da']] as Array<[string, keyof typeof DOT, string]>) : []),
    ...(view.room ? ([['Treffpunkt ohne Server', 'gut', 'steht']] as Array<[string, keyof typeof DOT, string]>) : []),
    ['Supabase meldet', !p.status ? 'offen' : /operational/i.test(p.status) ? 'gut' : 'schlecht', !p.status ? '–' : /all systems operational/i.test(p.status) ? 'keine Störung' : p.status],
  ]
  const copy = () => { void navigator.clipboard.writeText(report(view, APP_UPDATE, navigator.userAgent)).then(() => setCopied('Kopiert!')).catch(() => setCopied('Kopieren ging nicht.')) }
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-black/60 p-3" role="dialog" aria-label="Verbindung">
      <div className="max-h-full w-full max-w-lg overflow-auto rounded-2xl border border-white/20 bg-slate-900 p-4 text-white shadow-2xl">
        <div className="mb-3 flex items-center gap-2"><h2 className="flex-1 text-lg font-black">Verbindung</h2><button type="button" onClick={onClose} className="min-h-[44px] rounded-lg bg-white/10 px-3 text-sm font-bold">Schließen</button></div>
        <div className={`rounded-xl p-3 ${q.who === 'ok' ? 'bg-emerald-500/15' : 'bg-amber-500/15'}`} role="status"><p className="font-bold">{q.title}</p><p className="mt-1 text-sm text-slate-200">{q.tip}</p></div>
        <ul className="mt-3 divide-y divide-white/10 text-sm">{rows.map(([n, d, t]) => <li key={n} className="flex items-center gap-2 py-2"><span className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOT[d]}`} aria-hidden /><span className="flex-1">{n}</span><span className="tabular-nums text-slate-300">{t}</span></li>)}</ul>
        <p className="mt-1 text-xs text-slate-400">Etwa {view.load} Nachrichten je Sekunde über den Spiel-Server, erlaubt sind im Gratis-Tarif 100.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={onCheck} className="min-h-[44px] flex-1 rounded-lg bg-cyan-500 px-3 text-sm font-bold text-slate-950 disabled:opacity-50">{busy ? 'Prüfe …' : 'Jetzt prüfen'}</button>
          <button type="button" onClick={onRetry} className="min-h-[44px] flex-1 rounded-lg bg-white/15 px-3 text-sm font-bold">Neu verbinden</button>
          <button type="button" onClick={copy} className="min-h-[44px] flex-1 rounded-lg bg-white/15 px-3 text-sm font-bold">{copied || 'Bericht kopieren'}</button>
        </div>
        <h3 className="mb-1 mt-4 text-sm font-bold">Übertragung auf diesem Gerät</h3>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Übertragung">{([['auto', 'Automatisch'], ['supabase', 'Datenbank (Supabase)'], ['peer', 'Direkt']] as const).map(([w, t]) => <button key={w} type="button" aria-pressed={wahl === w} onClick={() => { setWahl(w); onWahl(w) }} className={`min-h-[44px] flex-1 rounded-lg px-3 text-sm font-bold ${wahl === w ? 'bg-cyan-500 text-slate-950' : 'bg-white/10'}`}>{t}</button>)}</div>
        <p className="mt-1 text-xs text-slate-400">{view.sperre ? 'Dieses Netz sperrt Direktverbindungen (zum Beispiel in der Schule). Du spielst deshalb über die Datenbank.' : 'Automatisch merkt selbst, wenn ein Netz wie in der Schule Direktverbindungen sperrt, und nimmt dann die Datenbank.'}</p>
        <h3 className="mb-1 mt-4 text-sm font-bold">Zuletzt passiert</h3>
        {view.events.length ? <ul className="grid gap-1 text-xs text-slate-300">{[...view.events].reverse().slice(0, 15).map((e, i) => <li key={`${e.t}-${i}`} className="flex gap-2"><span className="shrink-0 tabular-nums text-slate-400">{new Date(e.t).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span><span className={e.bad ? 'text-amber-200' : 'text-emerald-200'}>{e.text}</span></li>)}</ul> : <p className="text-xs text-slate-400">Bisher keine Unterbrechung.</p>}
      </div>
    </div>
  )
}
