import { StufenWahl, useRufen } from '../telefon/StufenWahl'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ClipKnopf } from './ClipFenster'
import { FotoBlase } from './FotoFenster'
import { Icon } from './icons'
import { ALL, TEXT_MAX, lastOf } from './store'
import { useChat } from './useChat'
import { useFunk } from './FunkLeiste'

const hm = (t: number) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
const Face = ({ name, all }: { name: string; all?: boolean }) => { let h = 0; for (const x of name) h = (h * 31 + x.charCodeAt(0)) % 360; return <span className="kopf" style={{ background: all ? 'linear-gradient(150deg,#22c55e,#0e7490)' : `linear-gradient(150deg,hsl(${h} 70% 52%),hsl(${(h + 40) % 360} 65% 38%))` }} aria-hidden>{all ? '🏙️' : name.trim().charAt(0).toUpperCase() || '?'}</span> }
const Offline = () => <p className="p-6 text-center text-white/75">Das geht nur, wenn du online bist.</p>
/** Die Liste der Leute ändert sich ohne Nachricht: alle 2 s neu lesen */
function usePeople() { const c = useChat(), [, f] = useState(0); useEffect(() => { const t = window.setInterval(() => f((x) => x + 1), 2000); return () => window.clearInterval(t) }, []); return c.people() }

/** App „Nachrichten“: Gespräche mit allen und mit Einzelnen, die gerade online sind */
export function MessagesApp() {
  const c = useChat(), nav = useNavigate(), people = usePeople(), known = new Map(people.map((p) => [p.id, p.name]))
  for (const l of c.lines) if (l.chat && !known.has(l.chat)) known.set(l.chat, c.lines.find((x) => x.u === l.chat)?.name ?? 'Spieler')
  if (!c.online) return <Offline />
  const rows = [{ id: ALL, name: 'Alle in der Stadt' }, ...[...known].map(([id, name]) => ({ id, name }))].map((r) => ({ ...r, last: lastOf(c.lines, (l) => l.chat === r.id), on: !r.id || people.some((p) => p.id === r.id) }))
  rows.sort((a, b) => (a.id ? 1 : 0) - (b.id ? 1 : 0) || (b.last?.at ?? 0) - (a.last?.at ?? 0))
  return (
    <div><h1 className="app-titel">Nachrichten</h1>
      <ul className="app-liste">{rows.map((r) => { const n = c.unread.get(r.id) ?? 0; return <li key={r.id || 'alle'}><button type="button" onClick={() => nav(`/nachrichten/${r.id || 'alle'}`)} className="app-zeile">
        <Face name={r.name} all={!r.id} /><span className="min-w-0 flex-1 text-left"><b className="block truncate">{r.name}</b><span className="block truncate text-sm text-white/65">{r.last ? <span translate="no" data-privat={r.id ? '' : undefined}>{r.last.me ? 'Du: ' : ''}{r.last.text}</span> : r.on ? 'online' : 'nicht mehr da'}</span></span>
        <span className="text-right text-xs text-white/60">{r.last && hm(r.last.at)}{n > 0 && <span className="app-punkt">{n}</span>}</span></button></li> })}</ul>
      {!people.length && <p className="p-4 text-center text-sm text-white/65">Gerade ist niemand sonst da.</p>}
      <p className="p-4 text-center text-xs text-white/50">Nachrichten gehen nur an Leute, die online sind, und werden nicht gespeichert.</p>
    </div>
  )
}
export function ThreadApp() {
  const rufen = useRufen()
  const { id = '' } = useParams(), chat = id === 'alle' ? ALL : id, c = useChat(), nav = useNavigate(), people = usePeople(), [text, setText] = useState(''), end = useRef<HTMLDivElement>(null)
  const list = c.lines.filter((l) => l.chat === chat), name = chat ? people.find((p) => p.id === chat)?.name ?? list.find((l) => !l.me)?.name ?? 'Spieler' : 'Alle in der Stadt', here = !chat || people.some((p) => p.id === chat), mute = c.muted.has(chat)
  useEffect(() => { c.view(chat); return () => { if (c.open === chat) c.view(null) } }, [c, chat])
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [list.length])
  if (!c.online) return <Offline />
  return (
    <div className="chat-faden">
      <header><button type="button" onClick={() => nav('/nachrichten')} aria-label="Alle Gespräche"><Icon n="zurueck" /></button><Face name={name} all={!chat} /><b className="min-w-0 flex-1 truncate">{name}</b>
        {chat && here && !mute && <button type="button" onClick={() => rufen(people.find((p) => p.id === chat) ?? { id: chat, name }, true)} disabled={!!c.call} aria-label="Anrufen"><Icon n="hoerer" /></button>}
        {chat && <button type="button" onClick={() => c.mute(chat, !mute)} className="!w-auto px-2 text-xs font-bold">{mute ? 'Wieder zulassen' : 'Blockieren'}</button>}</header>
      <div className="chat-blasen" data-privat={chat ? '' : undefined}>{list.map((l) => <div key={l.id} className={`blase ${l.me ? 'blase-ich' : ''}`}>{!chat && !l.me && <b className="block text-xs text-amber-200">{l.name}</b>}<span translate="no">{l.text}</span> <ClipKnopf l={l} /><FotoBlase l={l} /><time>{hm(l.at)}</time></div>)}{!list.length && <p className="m-auto text-center text-sm text-white/60">Noch keine Nachrichten.</p>}<div ref={end} /></div>
      {here && !mute ? <form onSubmit={(e) => { e.preventDefault(); if (c.say(chat, text)) setText('') }}><input value={text} maxLength={TEXT_MAX} onChange={(e) => setText(e.target.value)} placeholder="Nachricht" aria-label="Nachricht" enterKeyHint="send" autoComplete="off" /><button type="submit" disabled={!text.trim()} aria-label="Senden"><Icon n="senden" size={20} /></button></form>
        : <p className="p-4 text-center text-sm text-white/65">{mute ? 'Du hast diese Person blockiert.' : 'Diese Person ist nicht mehr online.'}</p>}
    </div>
  )
}
/** App „Telefon“ */
export function PhoneApp() {
  const c = useChat(), f = useFunk(), rufen = useRufen(), people = usePeople(), im = f.imRuf().length; if (!c.online) return <Offline />
  return (
    <div><h1 className="app-titel">Telefon</h1><StufenWahl />
      <ul className="app-liste"><li className="app-zeile"><Face name="Alle" all /><span className="min-w-0 flex-1 text-left"><b className="block">Stadt-Anruf</b><span className="block text-sm text-white/65">{f.ruf ? `Du bist dabei (${im + 1})` : im ? `${im} dabei` : 'Mit allen in der Stadt'}</span></span>
        <button type="button" disabled={f.startet} onClick={() => void f.setRuf(!f.ruf)} className={`ruf-knopf ${f.ruf ? 'bg-rose-600' : 'bg-emerald-600'} disabled:opacity-40`} aria-label={f.ruf ? 'Stadt-Anruf verlassen' : im ? 'Stadt-Anruf beitreten' : 'Stadt-Anruf starten'}><Icon n="hoerer" /></button></li>{people.map((p) => <li key={p.id} className="app-zeile"><Face name={p.name} /><b className="min-w-0 flex-1 truncate text-left">{p.name}</b>
        <button type="button" disabled={!!c.call} onClick={() => rufen(p, false)} className="ruf-knopf bg-slate-600 disabled:opacity-40" aria-label={`${p.name} anrufen, nur zuhören`}><Icon n="ohr" /></button>
        <button type="button" disabled={!!c.call} onClick={() => rufen(p, true)} className="ruf-knopf bg-emerald-600 disabled:opacity-40" aria-label={`${p.name} anrufen und sprechen`}><Icon n="hoerer" /></button></li>)}</ul>
      {!people.length && <p className="p-6 text-center text-white/70">Gerade ist niemand da, den du anrufen kannst.</p>}
      <p className="p-4 text-center text-xs text-white/50">Hier stehen alle, die in der Stadt oder auf der Website sind. Grün: anrufen und sprechen. Grau: anrufen ohne Mikrofon, du hörst nur zu.</p>
    </div>
  )
}
