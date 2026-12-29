import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import CoinIcon from '../../components/ui/CoinIcon'
import { FocusProvider } from '../koins/focusMode'
import { useAuth } from '../auth/AuthProvider'
import { useWallet } from '../koins/WalletProvider'
import { useLocks } from '../locks/LocksProvider'
import { useSettings } from '../settings/SettingsProvider'
import { InWorld } from './inWorld'
import NestedRouter from './NestedRouter'
import PhoneDevice, { HomeScreen, PHONE } from './PhoneDevice'
import { itemsAt, placeOf, placeOfPath, type PlaceId } from './places'

const HubPages = lazy(() => import('./HubPages'))
export interface HubApi {
  /** Entfernung zum Ort in Metern (null = überall, z. B. Handy) */ dist: (id: PlaceId) => number | null
  /** Weg zum Ort anzeigen und Fenster schließen */ go: (id: PlaceId) => void
  close: () => void
  /** Handy am Rand? Dann läuft die Stadt sichtbar weiter, außer ein Spiel auf dem Handy braucht die Leistung. */ view?: (v: 'fenster' | 'handy' | 'handy-pause') => void
  /** Extras, die es nur im Spiel gibt (Theke mit Power-ups, Training) */ extra: (id: 'theke' | 'training' | 'kamera' | 'gang') => void
  /** Spielmodus: zurück zur normalen Website */ leave?: () => void
}

/** Fenster in der Stadt: zeigt die Seiten der Website im Look des Ortes. Links wechseln nur das Fenster, das Spiel läuft dahinter weiter. */
export default function HubWindow({ start, phone = false, api }: { start: string; /** im Handy öffnen statt im großen Fenster des Ortes */ phone?: boolean; api: HubApi }) {
  return createPortal(<NestedRouter start={start}><InWorld.Provider value><Frame api={api} inPhone={phone} /></InWorld.Provider></NestedRouter>, document.body)
}

function Frame({ api, inPhone }: { api: HubApi; inPhone: boolean }) {
  const { pathname } = useLocation(), nav = useNavigate(), { isStaff } = useAuth(), wallet = useWallet(), { locked } = useLocks(), { settings } = useSettings()
  const home = pathname === PHONE, id = home ? 'handy' : placeOfPath(pathname), place = placeOf(id), [focus, setFocus] = useState(false), scroll = useRef<HTMLDivElement>(null), tabs = useRef<HTMLElement>(null)
  const items = useMemo(() => itemsAt(id, locked, settings.learn_language, isStaff), [id, locked, settings.learn_language, isStaff])
  const cur = items.filter((i) => pathname === i.to || (i.to !== '/' && pathname.startsWith(`${i.to}/`)))[0]?.to
  // Aus einem Ort heraus das Handy geöffnet: Ab da läuft alles auf dem Handy
  const [device, setDevice] = useState(inPhone || home)
  useEffect(() => { if (home) setDevice(true) }, [home])
  const view = !device ? 'fenster' : id === 'autohaus' || id === 'spielhalle' || id === 'halle' ? 'handy-pause' : 'handy', viewRef = useRef(api.view); viewRef.current = api.view
  useEffect(() => { viewRef.current?.(view) }, [view])
  const closeRef = useRef(api.close); closeRef.current = api.close
  useEffect(() => { scroll.current?.scrollTo({ top: 0 }); tabs.current?.querySelector('[aria-current=page]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [pathname])
  // Esc schließt nur das Fenster selbst, nicht wenn darin noch ein Dialog offen ist oder gerade eine Runde läuft
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !focus && document.querySelectorAll('[role="dialog"],[role="alertdialog"]').length <= 1) { e.stopPropagation(); closeRef.current() } }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [focus])
  const page = <FocusProvider value={setFocus}><div key={pathname.split('/')[1]} className="hub-in"><Suspense fallback={<p className="p-10 text-center text-lg font-bold">Wird geöffnet …</p>}><HubPages /></Suspense></div></FocusProvider>
  if (device || home) return (
    <PhoneDevice place={place} home={home} focus={focus} onClose={api.close}>
      {home ? <HomeScreen api={api} /> : <div className="hub-page"><div ref={scroll} className="hub-scroll">{page}</div></div>}
    </PhoneDevice>
  )
  return (
    <div role="dialog" aria-modal="true" aria-label={place.name} className="hub" style={{ '--ha': place.a, '--hb': place.b } as React.CSSProperties}>
      <div className="hub-glow" aria-hidden />
      <header className="hub-head">
        <button type="button" onClick={() => nav(PHONE)} aria-label="Zum Handy: alle Orte" className="hub-btn">📱<span className="max-sm:hidden"> Handy</span></button>
        <span key={id} className="hub-icon" aria-hidden>{place.icon}</span>
        <div className="min-w-0 flex-1"><p className="hub-title truncate">{place.name}</p><p className="truncate text-xs text-white/70 max-sm:hidden">{place.text}</p></div>
        <span className="hub-coins"><CoinIcon size={16} /> {wallet.balance.toLocaleString('de-DE')}</span>
        <button type="button" onClick={api.close} aria-label="Zurück in die Stadt" className="hub-btn hub-x">✕</button>
      </header>
      <div className="hub-body">
        {!focus && <nav ref={tabs} aria-label={place.name} className="hub-tabs">
          {items.map((i) => <button key={i.to} type="button" aria-current={cur === i.to ? 'page' : undefined} onClick={() => nav(i.to)} className="hub-tab"><span aria-hidden className="hub-tab-i">{i.emoji}</span><span>{i.label}</span></button>)}
          {id === 'laden' && <button type="button" onClick={() => api.extra('theke')} className="hub-tab"><span aria-hidden className="hub-tab-i">⚡</span><span>Power-ups fürs Spiel</span></button>}
          {id === 'arena' && <button type="button" onClick={() => api.extra('training')} className="hub-tab"><span aria-hidden className="hub-tab-i">❤️</span><span>Mehr Leben trainieren</span></button>}
        </nav>}
        <div className="hub-page">
          <div ref={scroll} className="hub-scroll">{page}</div>
        </div>
      </div>
    </div>
  )
}
