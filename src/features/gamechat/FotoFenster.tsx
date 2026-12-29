import { useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { fotos } from './foto'
import type { Line } from './store'
import { useChat } from './useChat'

/** Gerade gemachtes Foto: behalten, verschicken oder verwerfen. Zeigt auch Fotos aus dem Chat groß an. */
export default function FotoFenster({ chat = true }: { chat?: boolean }) {
  const f = fotos; useSyncExternalStore(f.subscribe, f.snapshot, f.snapshot); const c = useChat(), o = f.offen, b = f.bild, [an, setAn] = useState<string[]>([]), [fehler, setFehler] = useState(''), url = o?.url ?? b?.src ?? ''
  useEffect(() => { setAn([]); setFehler('') }, [url])
  useEffect(() => { if (!url) return; if (document.pointerLockElement) document.exitPointerLock(); const k = (e: KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Escape') f.zu() }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true) }, [url, f])
  if (!url) return null
  const leute = c.people(), schick = (u: string) => { const r = c.sayFoto(u, o!.klein); if (r === 'ok') { setAn((l) => [...l, u]); setFehler('') } else setFehler(r === 'warte' ? 'Kurz warten: höchstens ein Foto alle 4 Sekunden.' : 'Das Schicken hat nicht geklappt. Bist du mit der Stadt verbunden?') }
  return createPortal(
    <div className="clip-fenster foto-fenster" role="dialog" aria-modal="true" aria-label={o ? 'Dein Foto' : `Foto von ${b!.name}`}>
      <header><h2 translate="no">{o ? (o.selfie ? 'Dein Selfie' : 'Dein Foto') : `Foto von ${b!.name}`}</h2><button type="button" onClick={() => f.zu()} autoFocus>Schließen</button></header>
      <div className="clip-bild"><img src={url} alt={o ? 'Aufnahme aus der Stadt' : `Foto von ${b!.name}`} /></div>
      <footer>
        {o && chat && c.inStadt && <><p>Wem willst du es schicken?</p><div className="foto-leute"><button type="button" disabled={an.includes('')} onClick={() => schick('')}>{an.includes('') ? '✓ Alle in der Stadt' : 'Alle in der Stadt'}</button>
          {leute.map((p) => <button key={p.id} type="button" translate="no" disabled={an.includes(p.id)} onClick={() => schick(p.id)}>{an.includes(p.id) ? `✓ ${p.name}` : p.name}</button>)}</div></>}
        {fehler && <p role="alert">{fehler}</p>}
        <div><a href={url} download={`${o?.name ?? 'stadt-foto'}.jpg`}>Herunterladen</a></div>
      </footer>
    </div>, document.body)
}
/** Vorschau an einer Chat-Nachricht */
export const FotoBlase = ({ l }: { l: Line }) => (l.foto ? <button type="button" className="foto-blase" onClick={() => fotos.zeig(l.foto!, l.name)} aria-label={`Foto von ${l.name} groß ansehen`}><img src={l.foto} alt="" /></button> : null)
