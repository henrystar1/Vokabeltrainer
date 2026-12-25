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
import { PLACES, itemsAt, placeOf, placeOfPath, type PlaceId } from './places'

const HubPages = lazy(() => import('./HubPages'))
export interface HubApi {
  /** Entfernung zum Ort in Metern (null = überall, z. B. Handy) */ dist: (id: PlaceId) => number | null
  /** Weg zum Ort anzeigen und Fenster schließen */ go: (id: PlaceId) => void
  close: () => void
  /** Extras, die es nur im Spiel gibt (Theke mit Power-ups, Training) */ extra: (id: 'theke' | 'training') => void
  /** Spielmodus: zurück zur normalen Website */ leave?: () => void
}
/** Startseite des Handys */
export const PHONE = '/handy'

/** Fenster in der Stadt: zeigt die Seiten der Website im Look des Ortes. Links wechseln nur das Fenster, das Spiel läuft dahinter weiter. */
export default function HubWindow({ start, api }: { start: string; api: HubApi }) {
  return createPortal(<NestedRouter start={start}><InWorld.Provider value><Frame api={api} /></InWorld.Provider></NestedRouter>, document.body)
}

function Frame({ api }: { api: HubApi }) {
  const { pathname } = useLocation(), nav = useNavigate(), { isStaff } = useAuth(), wallet = useWallet(), { locked } = useLocks(), { settings } = useSettings()
  const phone = pathname === PHONE, id = phone ? 'handy' : placeOfPath(pathname), place = placeOf(id), [focus, setFocus] = useState(false), scroll = useRef<HTMLDivElement>(null), tabs = useRef<HTMLElement>(null)
  const items = useMemo(() => itemsAt(id, locked, settings.learn_language, isStaff), [id, locked, settings.learn_language, isStaff])
  const cur = items.filter((i) => pathname === i.to || (i.to !== '/' && pathname.startsWith(`${i.to}/`)))[0]?.to
  const closeRef = useRef(api.close); closeRef.current = api.close
  useEffect(() => { scroll.current?.scrollTo({ top: 0 }); tabs.current?.querySelector('[aria-current=page]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [pathname])
  // Esc schließt nur das Fenster selbst, nicht wenn darin noch ein Dialog offen ist oder gerade eine Runde läuft
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !focus && document.querySelectorAll('[role="dialog"],[role="alertdialog"]').length <= 1) { e.stopPropagation(); closeRef.current() } }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [focus])
  return (
    <div role="dialog" aria-modal="true" aria-label={phone ? 'Handy' : place.name} className="hub" style={{ '--ha': place.a, '--hb': place.b } as React.CSSProperties}>
      <div className="hub-glow" aria-hidden />
      <header className="hub-head">
        {!phone && <button type="button" onClick={() => nav(PHONE)} aria-label="Zum Handy: alle Orte" className="hub-btn">📱<span className="max-sm:hidden"> Alle Orte</span></button>}
        <span key={id} className="hub-icon" aria-hidden>{place.icon}</span>
        <div className="min-w-0 flex-1"><p className="hub-title truncate">{place.name}</p><p className="truncate text-xs text-white/70 max-sm:hidden">{phone ? 'Alles aus der Website, direkt in der Stadt' : place.text}</p></div>
        <span className="hub-coins"><CoinIcon size={16} /> {wallet.balance.toLocaleString('de-DE')}</span>
        <button type="button" onClick={api.close} aria-label="Zurück in die Stadt" className="hub-btn hub-x">✕</button>
      </header>
      <div className="hub-body">
        {!phone && !focus && <nav ref={tabs} aria-label={place.name} className="hub-tabs">
          {items.map((i) => <button key={i.to} type="button" aria-current={cur === i.to ? 'page' : undefined} onClick={() => nav(i.to)} className="hub-tab"><span aria-hidden className="hub-tab-i">{i.emoji}</span><span>{i.label}</span></button>)}
          {id === 'laden' && <button type="button" onClick={() => api.extra('theke')} className="hub-tab"><span aria-hidden className="hub-tab-i">⚡</span><span>Power-ups fürs Spiel</span></button>}
          {id === 'arena' && <button type="button" onClick={() => api.extra('training')} className="hub-tab"><span aria-hidden className="hub-tab-i">❤️</span><span>Mehr Leben trainieren</span></button>}
        </nav>}
        <div className="hub-page">
          <div ref={scroll} className="hub-scroll">
            <FocusProvider value={setFocus}>
              {phone ? <Phone api={api} /> : <div key={pathname.split('/')[1]} className="hub-in"><Suspense fallback={<p className="p-10 text-center text-lg font-bold">Wird geöffnet …</p>}><HubPages /></Suspense></div>}
            </FocusProvider>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Handy: alle Orte mit ihren Bereichen, Suche und Weg dorthin */
function Phone({ api }: { api: HubApi }) {
  const nav = useNavigate(), { displayName, isStaff } = useAuth(), { locked } = useLocks(), { settings } = useSettings(), [q, setQ] = useState('')
  const all = PLACES.map((p) => ({ p, items: itemsAt(p.id, locked, settings.learn_language, isStaff) })).filter((x) => x.items.length)
  const key = q.trim().toLowerCase(), hits = key ? all.flatMap(({ p, items }) => items.filter((i) => `${i.label} ${i.hub} ${p.name}`.toLowerCase().includes(key))) : []
  const big = ['/boss', '/boutique', '/boerse', '/chat'].flatMap((to) => all.flatMap((x) => x.items.filter((i) => i.to === to).map((i) => ({ i, p: x.p }))))
  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="flex-1 text-2xl font-black sm:text-3xl">Hi{displayName ? ` ${displayName}` : ''}, was willst du machen?</h1>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Suchen, z. B. Test" aria-label="Bereich suchen" className="min-h-[48px] w-full rounded-2xl border border-white/20 bg-black/30 px-4 text-base sm:w-64" />
      </div>
      {key ? <div className="hub-grid">{hits.map((i) => <button key={i.to} type="button" onClick={() => nav(i.to)} className="hub-card text-left"><span className="text-3xl" aria-hidden>{i.emoji}</span><span><b className="block">{i.label}</b><span className="text-xs text-white/70">{i.hub}</span></span></button>)}{!hits.length && <p className="text-white/70">Dazu habe ich nichts gefunden.</p>}</div> : <>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{big.map(({ i, p }) => <button key={i.to} type="button" onClick={() => nav(i.to)} className="hub-big" style={{ '--ha': p.a, '--hb': p.b } as React.CSSProperties}><span className="hub-big-i" aria-hidden>{i.emoji}</span><b className="block text-lg">{i.label}</b><span className="text-xs text-white/80">{i.hub || p.text}</span></button>)}</div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">{all.map(({ p, items }) => { const d = api.dist(p.id); return (
          <section key={p.id} className="hub-place" style={{ '--ha': p.a, '--hb': p.b } as React.CSSProperties} aria-label={p.name}>
            <div className="mb-2 flex items-center gap-3"><span className="text-3xl" aria-hidden>{p.icon}</span><div className="min-w-0 flex-1"><h2 className="font-black">{p.name}</h2><p className="truncate text-xs text-white/70">{p.text}</p></div>{d !== null && <button type="button" onClick={() => api.go(p.id)} className="hub-btn !text-xs">🧭 Hin · {d} m</button>}</div>
            <div className="flex flex-wrap gap-1.5">{items.map((i) => <button key={i.to} type="button" onClick={() => nav(i.to)} className="hub-chip"><span aria-hidden>{i.emoji}</span> {i.label}</button>)}</div>
          </section>) })}</div>
        {api.leave && <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-black/25 p-4"><p className="text-sm text-white/80">Lieber die normale Website? Der Spielmodus bleibt an und startet beim nächsten Öffnen wieder. Ausschalten kannst du ihn in den Einstellungen.</p><button type="button" onClick={api.leave} className="hub-btn">Zur Website</button></div>}
      </>}
    </div>
  )
}
