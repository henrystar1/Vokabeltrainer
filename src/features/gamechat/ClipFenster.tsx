import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { clips } from './clip'
import type { Line } from './store'

/** Clip ansehen, herunterladen und an den Stadt-Chat schicken */
export default function ClipFenster() {
  const c = clips; useSyncExternalStore(c.subscribe, c.snapshot, c.snapshot)
  const o = c.offen, [sendet, setSendet] = useState<'' | 'laeuft' | 'da' | 'fehler'>(''), film = useRef<HTMLVideoElement>(null), url = o?.url ?? ''
  useEffect(() => { setSendet('') }, [url])
  useEffect(() => { if (!o) return; if (document.pointerLockElement) document.exitPointerLock(); const k = (e: KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Escape') c.zu() }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true) }, [!!o, c]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!o) return null
  const mb = o.blob ? (o.blob.size / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 1 }) : ''
  return createPortal(
    <div className="clip-fenster" role="dialog" aria-modal="true" aria-label={o.titel}>
      <header><h2 translate="no">{o.titel}</h2><button type="button" onClick={() => c.zu()} autoFocus>Schließen</button></header>
      <div className="clip-bild">
        {o.fehler ? <p role="alert">{o.fehler}</p> : o.url ? <video ref={film} src={o.url} controls autoPlay playsInline loop onLoadedMetadata={(e) => { const v = e.currentTarget; if (v.duration === Infinity) { v.currentTime = 1e6; v.ontimeupdate = () => { v.ontimeupdate = null; v.currentTime = 0 } } }} />
          : <div role="status"><p>Clip wird geladen … {Math.round(o.da * 100)} %</p><div className="kern-balken"><i style={{ width: `${o.da * 100}%` }} /></div></div>}
      </div>
      {o.blob && <footer>
        <p>{o.sek} Sekunden, {mb} MB. {o.neu ? 'Der Clip geht direkt von Gerät zu Gerät und wird nirgends gespeichert. Andere können ihn ansehen, solange du in der Stadt bist.' : ''}</p>
        <div><a href={o.url} download={`${o.name}.${o.blob.type === 'video/mp4' ? 'mp4' : 'webm'}`}>Herunterladen</a>
          {o.neu && sendet !== 'da' && <button type="button" disabled={sendet === 'laeuft'} onClick={() => { setSendet('laeuft'); void c.senden().then((ok) => setSendet(ok ? 'da' : 'fehler')) }}>{sendet === 'laeuft' ? 'Wird geschickt …' : 'An den Stadt-Chat schicken'}</button>}</div>
        {sendet === 'fehler' && <p role="alert">Das Schicken hat nicht geklappt. Bist du mit der Stadt verbunden?</p>}
      </footer>}
    </div>, document.body)
}
/** Knopf an einer Chat-Nachricht mit Clip */
export const ClipKnopf = ({ l }: { l: Line }) => (l.clip ? <button type="button" className="clip-knopf" onClick={() => void clips.ansehen(l.clip!, l.name)}>▶ Clip ansehen ({l.clip.s} s)</button> : null)
