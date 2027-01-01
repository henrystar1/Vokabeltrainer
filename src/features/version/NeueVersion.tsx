import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { FRAG_MS, MEIN_BAU, darfJetzt, darfVersuch, frageServer, ladeNeu, merkeTippen, spielOffen, ungespeichert, type Stand } from '../../lib/neueste'
import { forceUpdate } from '../../lib/serviceWorker'
import { useChat } from '../gamechat/useChat'

const SPAETER_MS = 600_000
/** Hält die Seite aktuell: lädt von selbst neu, sobald der Server eine neuere Version hat und es nicht stört. Sonst gibt es einen Hinweis mit Knopf. */
export default function NeueVersion() {
  const { pathname } = useLocation(), anruf = !!useChat().call
  const [neu, setNeu] = useState<Stand | null>(null), [zu, setZu] = useState(0), [laedt, setLaedt] = useState(false), [voll, setVoll] = useState<Element | null>(null)
  const ref = useRef({ neu: null as Stand | null, anruf, beruehrt: Date.now(), wegSeit: 0, los: false }), pruef = useRef<(l?: { weg?: number; wechsel?: boolean }) => void>(() => undefined)
  ref.current.anruf = anruf
  useEffect(() => { const w = () => setVoll(document.fullscreenElement); document.addEventListener('fullscreenchange', w); return () => document.removeEventListener('fullscreenchange', w) }, [])
  useEffect(() => {
    if (!import.meta.env.PROD || !MEIN_BAU) return
    let tot = false, gefragt = 0; const r = ref.current
    pruef.current = ({ weg = 0, wechsel = false } = {}) => {
      const s = r.neu; if (!s || r.los || tot) return
      if (!darfJetzt({ offen: performance.now(), weg, ruhe: Date.now() - r.beruehrt, wechsel, wichtig: r.anruf || ungespeichert(), spiel: spielOffen() })) { setNeu(s); return }
      r.los = true; void ladeNeu(() => !r.anruf && !ungespeichert() && darfVersuch(s.bau)).then((ok) => { if (!ok) { r.los = false; if (!tot) setNeu(s) } })
    }
    const frage = async (weg = 0) => { gefragt = Date.now(); const s = await frageServer(); if (tot || !s) return; if (s.bau > MEIN_BAU) { r.neu = s; pruef.current({ weg }) } }
    const sicht = () => { if (document.hidden) { r.wegSeit = Date.now(); return } const weg = r.wegSeit ? Date.now() - r.wegSeit : 0; r.wegSeit = 0; if (weg > 5000) void frage(weg) }
    const zurueck = (e: PageTransitionEvent) => { if (e.persisted) void frage(Infinity) }, netz = () => void frage(), ruehr = () => { r.beruehrt = Date.now() }
    const tippAus = merkeTippen(); void frage(); const iv = window.setInterval(() => { if (document.hidden) return; if (Date.now() - gefragt >= FRAG_MS) void frage(); else pruef.current() }, 15_000)
    document.addEventListener('visibilitychange', sicht); window.addEventListener('pageshow', zurueck); window.addEventListener('online', netz)
    const E = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const; for (const e of E) window.addEventListener(e, ruehr, { passive: true, capture: true })
    return () => { tot = true; tippAus(); window.clearInterval(iv); document.removeEventListener('visibilitychange', sicht); window.removeEventListener('pageshow', zurueck); window.removeEventListener('online', netz); for (const e of E) window.removeEventListener(e, ruehr, { capture: true }) }
  }, [])
  const erste = useRef(true); useEffect(() => { if (erste.current) { erste.current = false; return } pruef.current({ wechsel: true }) }, [pathname])
  if (!neu || Date.now() < zu) return null
  const jetzt = () => { setLaedt(true); void ladeNeu().then((ok) => { if (!ok) void forceUpdate() }) }
  return createPortal(
    <section className="neue-version" role="status" aria-label="Neues Update">
      <b>Update {neu.nr} ist da</b>
      <button type="button" disabled={laedt} onClick={jetzt}>{laedt ? 'Lädt …' : 'Jetzt laden'}</button>
      <button type="button" className="spaeter" onClick={() => setZu(Date.now() + SPAETER_MS)}>Später</button>
    </section>, voll ?? document.body)
}
