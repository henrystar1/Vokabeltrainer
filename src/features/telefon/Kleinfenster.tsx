import { useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { useChat } from '../gamechat/useChat'
import { Icon } from '../gamechat/icons'
import { STUFEN } from './ruf'

interface Pip { requestWindow: (o: { width: number; height: number }) => Promise<Window> }
const pip = (): Pip | undefined => (typeof window === 'undefined' ? undefined : (window as unknown as { documentPictureInPicture?: Pip }).documentPictureInPicture)
/** Kleines Fenster, das über allen anderen Programmen liegt: gibt es in Chrome und Edge am Computer */
export const kannKlein = (): boolean => !!pip()
let fenster: Window | null = null, oeffnet = false; const subs = new Set<() => void>(), melde = () => { for (const f of [...subs]) f() }
/** Der Browser erlaubt das nur nach einem Klick, oder von selbst, wenn man beim Telefonieren den Tab wechselt */
export async function kleinAuf(): Promise<void> {
  const p = pip(); if (!p || fenster || oeffnet) return; oeffnet = true
  try { const w = await p.requestWindow({ width: 300, height: 190 }); w.document.title = 'Telefon'; w.document.documentElement.lang = 'de'; w.document.body.style.cssText = 'margin:0;background:#0b1220;color:#fff;font:600 15px system-ui,sans-serif;overflow:hidden'; w.addEventListener('pagehide', () => { if (fenster === w) { fenster = null; melde() } }); fenster = w; melde() } catch { /* ohne Klick nicht erlaubt */ } finally { oeffnet = false }
}
export const kleinZu = (): void => { const w = fenster; fenster = null; if (w) { try { w.close() } catch { /* schon zu */ } melde() } }
export const useKlein = (): Window | null => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => fenster, () => null)
const mmss = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`
const knopf = (farbe: string) => ({ width: 54, height: 54, borderRadius: 27, border: 0, background: farbe, color: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer' }) as const

/** Telefon außerhalb der Website: kleines Fenster und die Medientasten des Browsers */
export default function Kleinfenster() {
  const c = useChat(), call = c.call, w = useKlein(), da = !!call, [, tick] = useState(0)
  useEffect(() => { if (!da) kleinZu() }, [da])
  useEffect(() => { if (!w) return; const t = window.setInterval(() => tick((n) => n + 1), 1000); return () => window.clearInterval(t) }, [w])
  const name = call?.name ?? '', klingelt = call?.phase === 'klingelt', mic = !!call?.mic
  useEffect(() => {
    const m = typeof navigator === 'undefined' ? undefined : navigator.mediaSession; if (!m || !name) return
    const setz = (a: string, f: (() => void) | null) => { try { m.setActionHandler(a as MediaSessionAction, f) } catch { /* kennt der Browser nicht */ } }
    try { m.metadata = new MediaMetadata({ title: klingelt ? `${name} ruft an` : `Gespräch mit ${name}`, artist: 'Vokabeltrainer', artwork: [{ src: `${import.meta.env.BASE_URL}icon-192.png`, sizes: '192x192', type: 'image/png' }] }) } catch { /* egal */ }
    // „enterpictureinpicture“: Chrome öffnet das kleine Fenster beim Tabwechsel von selbst
    setz('enterpictureinpicture', () => void kleinAuf()); setz('hangup', () => c.hangup()); setz('togglemicrophone', () => c.toggleMic())
    return () => { for (const a of ['enterpictureinpicture', 'hangup', 'togglemicrophone']) setz(a, null); m.metadata = null }
  }, [name, klingelt, c])
  useEffect(() => { try { (navigator.mediaSession as unknown as { setMicrophoneActive?: (a: boolean) => void })?.setMicrophoneActive?.(mic) } catch { /* egal */ } }, [mic])
  if (!w || !call) return null
  return createPortal(
    <div style={{ height: '100vh', boxSizing: 'border-box', padding: 14, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', textAlign: 'center' }}>
      <div><div style={{ fontSize: 19 }} translate="no">{call.name}</div><div style={{ marginTop: 4, fontSize: 14, fontWeight: 500, color: '#a7b4c8', fontVariantNumeric: 'tabular-nums' }}>{klingelt ? STUFEN[call.w ?? 0].satz : call.phase === 'ruft' ? 'Es klingelt …' : call.phase === 'verbindet' ? 'Verbinden …' : `${mmss(Date.now() - call.at)}${call.voice ? '' : ' · hört nur zu'}`}</div></div>
      <div style={{ display: 'flex', gap: 18 }}>
        {klingelt ? <><button type="button" style={knopf('#e11d48')} onClick={() => c.decline()} aria-label="Ablehnen"><Icon n="zu" /></button><button type="button" style={knopf('#059669')} onClick={() => void c.accept(true)} aria-label="Annehmen"><Icon n="hoerer" /></button></>
          : <><button type="button" style={knopf(call.mic ? '#475569' : '#d97706')} onClick={() => c.toggleMic()} aria-label={call.mic ? 'Mikrofon aus' : 'Mikrofon an'}><Icon n={call.mic ? 'mikro' : 'stumm'} /></button><button type="button" style={knopf('#e11d48')} onClick={() => c.hangup()} aria-label="Auflegen"><Icon n="hoerer" /></button></>}
      </div>
    </div>, w.document.body)
}
