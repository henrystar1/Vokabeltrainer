import { useEffect } from 'react'
import { Icon } from './icons'
import { useChat } from './useChat'
import { kannKlein, kleinAuf } from '../telefon/Kleinfenster'
import { STUFEN } from '../telefon/ruf'

const mmss = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`
/** Mitteilungen oben am Bildschirm wie auf einem Handy: Chat, Anrufe und Hinweise aus dem Spiel */
export default function Banners({ hint, onOpen }: { /** Hinweis aus dem Spiel */ hint: string; onOpen: (chat: string) => void }) {
  const c = useChat(), call = c.call
  useEffect(() => { const t = window.setInterval(() => { c.tick(); if (c.call?.phase === 'laeuft') c.beat() }, 500); return () => window.clearInterval(t) }, [c])
  return (
    <div className="mitteilungen" aria-live="polite">
      {call && (call.phase === 'klingelt' ? (
        <div className="mitteilung mitteilung-ruf" data-stufe={call.w || undefined} role="alertdialog" aria-label={`${STUFEN[call.w ?? 0].lang} von ${call.name}`}>
          <span className="mitteilung-i mitteilung-gruen"><Icon n="hoerer" /></span><div className="mitteilung-t"><b><span translate="no">{call.name}</span>{call.w ? ` · ${STUFEN[call.w].lang}` : ''}</b><p>{call.w ? STUFEN[call.w].satz : call.voice ? 'ruft dich an' : 'ruft an und hört nur zu'}</p></div>
          <button type="button" className="ruf-knopf bg-rose-600" onClick={() => c.decline()} aria-label="Ablehnen"><Icon n="zu" /></button>
          <button type="button" className="ruf-knopf bg-slate-600" onClick={() => void c.accept(false)} aria-label="Annehmen, nur zuhören"><Icon n="ohr" /></button>
          <button type="button" className="ruf-knopf bg-emerald-600" onClick={() => void c.accept(true)} aria-label="Annehmen und sprechen"><Icon n="hoerer" /></button>
        </div>
      ) : (
        <div className="mitteilung mitteilung-ruf" role="status">
          <span className="mitteilung-i mitteilung-gruen"><Icon n="hoerer" /></span><div className="mitteilung-t"><b>{call.name}</b><p className="tabular-nums">{call.phase === 'ruft' ? 'Es klingelt …' : call.phase === 'verbindet' ? 'Verbinden …' : `${mmss(Date.now() - call.at)}${call.voice ? '' : ' · hört nur zu'}`}</p></div>
          {kannKlein() && <button type="button" className="ruf-knopf bg-slate-600" onClick={() => void kleinAuf()} aria-label="Kleines Fenster über allen Programmen" title="Kleines Fenster"><Icon n="klein" /></button>}
          <button type="button" className={`ruf-knopf ${call.mic ? 'bg-slate-600' : 'bg-amber-600'}`} onClick={() => c.toggleMic()} aria-label={call.mic ? 'Mikrofon aus' : 'Mikrofon an'}><Icon n={call.mic ? 'mikro' : 'stumm'} /></button>
          <button type="button" className="ruf-knopf bg-rose-600" onClick={() => c.hangup()} aria-label="Auflegen"><Icon n="hoerer" /></button>
        </div>
      ))}
      {c.banners.map((b) => (
        <button key={b.id} type="button" className="mitteilung" onClick={() => { c.closeBanner(b.id); if (b.chat !== undefined) onOpen(b.chat) }}>
          <span className="mitteilung-i" aria-hidden>{b.icon}</span><span className="mitteilung-t"><b>{b.title}</b><span translate={b.chat !== undefined ? 'no' : undefined} data-privat={b.chat ? '' : undefined}>{b.text}</span></span><time>jetzt</time>
        </button>
      ))}
      {hint && <div className="mitteilung mitteilung-klein" role="status"><span className="mitteilung-i" aria-hidden>🏙️</span><p className="mitteilung-t">{hint}</p></div>}
    </div>
  )
}
