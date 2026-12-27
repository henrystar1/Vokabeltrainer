import { useEffect, useRef, useState } from 'react'
import { ClipKnopf } from './ClipFenster'
import { Icon } from './icons'
import { ALL, TEXT_MAX, type Line } from './store'
import { useChat } from './useChat'

/** Gemeinsamer Chat an der Seite: neue Zeilen bleiben kurz stehen, T oder Tippen öffnet, Enter sendet und schließt, Esc schließt */
export default function SideChat({ open, setOpen }: { open: boolean; setOpen: (v: boolean) => void }) {
  const c = useChat(), [text, setText] = useState(''), box = useRef<HTMLInputElement>(null), end = useRef<HTMLDivElement>(null)
  const all = c.lines.filter((l) => l.chat === ALL), now = Date.now(), list = open ? all.slice(-40) : all.filter((l) => now - l.at < 14000).slice(-4), last = all.at(-1)?.id ?? 0, n = c.people().length
  // Nach 14 Sekunden verschwinden alte Zeilen von selbst
  const [, wake] = useState(0); useEffect(() => { if (open || !list.length) return; const t = window.setTimeout(() => wake((x) => x + 1), 3000); return () => window.clearTimeout(t) })
  useEffect(() => { if (!open) return; box.current?.focus(); c.view(ALL); return () => { if (c.open === ALL) c.view(null) } }, [open, c])
  useEffect(() => { if (open) end.current?.scrollIntoView({ block: 'end' }) }, [open, last])
  const send = () => { if (text.trim()) c.say(ALL, text); setText(''); setOpen(false) }
  return (
    <section data-selbst className={`gchat ${open ? 'gchat-auf' : ''}`} aria-label="Chat in der Stadt">
      {open && <header className="gchat-kopf"><b>Stadt-Chat</b><span>{n ? `${n} ${n === 1 ? 'Person' : 'Leute'} da` : 'niemand sonst da'}</span><button type="button" onClick={() => setOpen(false)} aria-label="Chat schließen (Esc)"><Icon n="zu" size={18} /></button></header>}
      <div className="gchat-liste" role="log">{list.map((l) => <Row key={l.id} l={l} />)}{open && !all.length && <p className="gchat-leer">Schreib etwas an alle in der Stadt. Nachrichten werden nicht gespeichert.</p>}<div ref={end} /></div>
      {open && <form className="gchat-form" onSubmit={(e) => { e.preventDefault(); send() }}>
        <input ref={box} value={text} maxLength={TEXT_MAX} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false) } }} placeholder="Nachricht an alle" aria-label="Nachricht an alle" enterKeyHint="send" autoComplete="off" />
        <button type="submit" disabled={!text.trim()} aria-label="Senden"><Icon n="senden" size={20} /></button>
      </form>}
    </section>
  )
}
const Row = ({ l }: { l: Line }) => <p className="gchat-zeile"><b className={l.me ? 'text-cyan-300' : 'text-amber-200'}>{l.me ? 'Du' : l.name}</b> <span translate="no">{l.text}</span> <ClipKnopf l={l} /></p>
