import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '../auth/AuthProvider'
import type { FeedbackItem } from '../../types'
import { neueBerichte, sammelText, titelVon } from './berichte'

const ALLE_MS = 120_000
/** Admin: Stürzt das Spiel bei jemandem ab, erscheint überall auf der Website (auch in der Stadt) ein Hinweis mit dem Bericht. */
export default function AbsturzWache() {
  const { user, isAdmin, profileReady } = useAuth(), an = !!user && isAdmin && profileReady
  const [l, setL] = useState<FeedbackItem[]>([]), [auf, setAuf] = useState(false), [st, setSt] = useState(''), [voll, setVoll] = useState<Element | null>(null)
  // Im Vollbild ist nur zu sehen, was im Vollbild-Element liegt
  useEffect(() => { const w = () => setVoll(document.fullscreenElement); w(); document.addEventListener('fullscreenchange', w); return () => document.removeEventListener('fullscreenchange', w) }, [])
  useEffect(() => {
    if (!an) return
    let tot = false, t0 = 0
    const hole = () => { if (document.visibilityState !== 'visible') return; void neueBerichte().then((n) => { if (tot || !n.length) return; setL((a) => [...n, ...a].slice(0, 40)); setSt('') }).catch(() => undefined) }
    // Der Bericht braucht einen Moment, bis er in der Datenbank steht
    const ping = () => { window.clearTimeout(t0); t0 = window.setTimeout(hole, 1500) }
    hole(); const iv = window.setInterval(hole, ALLE_MS); window.addEventListener('vt-absturz', ping)
    return () => { tot = true; window.clearInterval(iv); window.clearTimeout(t0); window.removeEventListener('vt-absturz', ping) }
  }, [an])
  if (!an || !l.length) return null
  const namen = [...new Set(l.map((f) => f.user_name ?? 'Unbekannt'))], kopieren = () => { void navigator.clipboard.writeText(sammelText(l)).then(() => setSt('Kopiert')).catch(() => setSt('Kopieren ging nicht. Halte den Text gedrückt.')) }
  return createPortal(
    <section className="absturz-wache" role="alert" aria-label="Absturzbericht" onKeyDown={(e) => e.stopPropagation()}>
      <b>{l.length === 1 ? <>Bei <span translate="no">{namen[0]}</span>: {titelVon(l[0].message)}</> : <>{l.length} Absturzberichte von <span translate="no">{namen.slice(0, 3).join(', ')}{namen.length > 3 ? ' und anderen' : ''}</span></>}</b>
      {auf && <pre data-no-translate>{sammelText(l)}</pre>}
      <div>
        <button type="button" onClick={() => setAuf(!auf)} aria-expanded={auf}>{auf ? 'Zuklappen' : 'Bericht ansehen'}</button>
        <button type="button" onClick={kopieren}>{l.length > 1 ? 'Alle kopieren' : 'Kopieren'}</button>
        <button type="button" onClick={() => { setL([]); setAuf(false) }}>Schließen</button>
      </div>
      {st && <small role="status">{st}</small>}
    </section>, voll ?? document.body)
}
