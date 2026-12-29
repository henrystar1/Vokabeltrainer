import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import CoinIcon from '../../components/ui/CoinIcon'
import { PortalHost } from '../../components/ui/portalHost'
import { useAuth } from '../auth/AuthProvider'
import { useWallet } from '../koins/WalletProvider'
import { useLocks } from '../locks/LocksProvider'
import { useSettings } from '../settings/SettingsProvider'
import type { HubApi } from './HubWindow'
import { useChat } from '../gamechat/useChat'
import { PLACES, itemsAt, placeOf, searchApps, type Place } from './places'

/** Startseite des Handys */
export const PHONE = '/handy'
const DOCK = ['/telefon', '/nachrichten', '/lernen', '/boerse']
/** Einstellungen des Handys bleiben auf diesem Gerät */
const lsGet = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d } catch { return d } }, lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* egal */ } }
const clock = () => new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
function useClock() { const [t, setT] = useState(clock); useEffect(() => { const i = window.setInterval(() => setT(clock()), 5000); return () => window.clearInterval(i) }, []); return t }

/** Das Handy als Gerät am Rand. Die Stadt bleibt daneben sichtbar, alles passiert auf seinem Bildschirm (auch Dialoge der Seiten). */
export default function PhoneDevice({ place, home, focus, onClose, children }: { place: Place; home: boolean; /** Lern- oder Spielrunde läuft */ focus: boolean; onClose: () => void; children: ReactNode }) {
  const nav = useNavigate(), wallet = useWallet(), time = useClock(), [screen, setScreen] = useState<HTMLElement | null>(null), [wide, setWide] = useState(() => lsGet('vt-handy-quer', '') === '1'), [ask, setAsk] = useState<(() => void) | null>(null)
  // Während einer Runde fragt das Handy nach, bevor sie verloren geht
  const guard = (f: () => void) => { if (focus) setAsk(() => f); else f() }
  useEffect(() => { if (!focus) setAsk(null) }, [focus])
  return (
    <div className="handy-wrap" onClick={(e) => { if (e.target === e.currentTarget && home) onClose() }}>
      <div role="dialog" aria-label="Handy" className={`handy ${wide ? 'handy-quer' : ''}`}>
        <div ref={setScreen} className="hub handy-screen" style={{ '--ha': place.a, '--hb': place.b } as React.CSSProperties}>
          <div className="handy-status"><b className="tabular-nums">{time}</b><span className="handy-notch" aria-hidden /><span className="flex items-center gap-1 font-extrabold tabular-nums text-amber-200"><CoinIcon size={14} />{wallet.balance.toLocaleString('de-DE')}</span></div>
          <PortalHost.Provider value={screen}>{children}</PortalHost.Provider>
          <nav className="handy-nav" aria-label="Handy-Tasten">
            <button type="button" disabled={home} onClick={() => guard(() => nav(-1))} aria-label="Zurück">‹</button>
            <button type="button" disabled={home} onClick={() => guard(() => nav(PHONE))} aria-label="Startbildschirm"><span className="handy-home" /></button>
            <button type="button" onClick={() => { lsSet('vt-handy-quer', wide ? '' : '1'); setWide(!wide) }} aria-label={wide ? 'Handy hochkant halten' : 'Handy quer halten'} className="handy-turn">⟳</button>
            <button type="button" onClick={() => guard(onClose)} aria-label="Handy weglegen">✕</button>
          </nav>
          {ask && <div className="absolute inset-0 z-[70] flex items-end bg-black/60 p-3" role="alertdialog" aria-label="Runde abbrechen?">
            <div className="w-full space-y-3 rounded-3xl bg-slate-900 p-5"><p className="font-bold">Deine Runde läuft noch. Wenn du jetzt gehst, wird sie nicht gespeichert.</p>
              <div className="grid grid-cols-2 gap-2"><button type="button" autoFocus onClick={() => setAsk(null)} className="hub-btn">Weitermachen</button><button type="button" onClick={() => { const f = ask; setAsk(null); f() }} className="hub-btn hub-x">Abbrechen</button></div></div>
          </div>}
        </div>
      </div>
    </div>
  )
}

type Item = { i: { to: string; label: string; hub: string; emoji: string }; p: Place; run?: () => void }
const PAGE = 16
/** Eigene Farben je App, damit sich die Symbole auf einen Blick unterscheiden */
const TINT: Record<string, [string, string]> = {
  '!kamera': ['#94a3b8', '#1e293b'], '!gang': ['#f59e0b', '#7c2d12'], '/dienst': ['#f87171', '#1d4ed8'], '/nachrichten': ['#4ade80', '#15803d'], '/telefon': ['#34d399', '#047857'], '/boss': ['#a78bfa', '#5b21b6'], '/lernen': ['#fda4af', '#be123c'], '/test': ['#fef3c7', '#d97706'], '/buecher': ['#93c5fd', '#1d4ed8'], '/karteikarten': ['#fca5a5', '#991b1b'], '/hausaufgaben': ['#fcd34d', '#b45309'], '/mathe': ['#94a3b8', '#334155'],
  '/boerse': ['#1f2937', '#020617'], '/chat': ['#38bdf8', '#0369a1'], '/online': ['#5eead4', '#0f766e'], '/einstellungen': ['#cbd5e1', '#475569'], '/profil': ['#fdba74', '#c2410c'], '/shop': ['#f9a8d4', '#be185d'], '/boutique': ['#f0abfc', '#86198f'], '/loot': ['#fde047', '#a16207'], '/gambling': ['#f87171', '#7f1d1d'], '/autohaus': ['#7dd3fc', '#1e3a8a'], '/quests': ['#fdba74', '#ea580c'], '/rangliste': ['#fde68a', '#ca8a04'], '/spiele': ['#818cf8', '#3730a3'],
}
const readDock = (): string[] => { try { const l: unknown = JSON.parse(lsGet('vt-handy-dock', '')); if (Array.isArray(l)) return l.filter((x): x is string => typeof x === 'string').slice(0, 4) } catch { /* Standard */ } return DOCK }

/** Startbildschirm: Seiten zum Wischen mit Widgets, allen Apps, Orten und einer Leiste, die man selbst belegt (App lange drücken) */
export function HomeScreen({ api }: { api: HubApi }) {
  const nav = useNavigate(), { displayName, isStaff } = useAuth(), { locked } = useLocks(), { settings } = useSettings(), wallet = useWallet(), chat = useChat(), time = useClock()
  const [q, setQ] = useState(''), [edit, setEdit] = useState(false), [dock, setDock] = useState(readDock), [page, setPage] = useState(0), pages = useRef<HTMLDivElement>(null)
  const all = PLACES.map((p) => ({ p, items: itemsAt(p.id, locked, settings.learn_language, isStaff) })).filter((x) => x.items.length), key = q.trim().toLowerCase(), hd = PLACES.find((p) => p.id === 'handy')!
  const own: Item[] = locked.has('chat') ? [] : [{ i: { to: '/nachrichten', label: 'Nachrichten', hub: 'Leuten in der Stadt schreiben', emoji: '✉️' }, p: hd }, { i: { to: '/telefon', label: 'Telefon', hub: 'Alle auf der Website anrufen', emoji: '📞' }, p: hd }]
  const kamera: Item = { i: { to: '!kamera', label: 'Kamera', hub: 'Fotos und Selfies in der Stadt', emoji: '📷' }, p: hd, run: () => api.extra('kamera') }, gang: Item = { i: { to: '!gang', label: 'Gang', hub: 'Gang gründen, Freunde einladen, Hütte verteidigen', emoji: '🛖' }, p: hd, run: () => api.extra('gang') }
  const extra: Item[] = [{ i: { to: '/dienst', label: 'Dienst', hub: 'Feuerwehr, Sanitäter oder Polizei werden', emoji: '🚨' }, p: hd }, { i: { to: '!theke', label: 'Power-ups', hub: 'Extras fürs Spiel', emoji: '⚡' }, p: placeOf('laden'), run: () => api.extra('theke') }, { i: { to: '!training', label: 'Training', hub: 'Mehr Leben', emoji: '❤️' }, p: placeOf('arena'), run: () => api.extra('training') }]
  // Handy-Apps zuerst, dann alles nach Orten
  const flat: Item[] = [...own, kamera, gang, extra[0], ...all.filter((x) => x.p.id === 'handy').flatMap(({ p, items }) => items.map((i) => ({ i, p }))), ...all.filter((x) => x.p.id !== 'handy').flatMap(({ p, items }) => items.map((i) => ({ i, p }))), ...extra.slice(1)], hits = searchApps(flat, key)
  const setPick = (to: string) => { const l = dock.includes(to) ? dock.filter((x) => x !== to) : dock.length < 4 ? [...dock, to] : dock; setDock(l); lsSet('vt-handy-dock', JSON.stringify(l)) }
  const tap = (x: Item) => { if (edit) setPick(x.i.to); else if (x.run) x.run(); else nav(x.i.to) }
  const app = (x: Item, inDock = false) => <App key={x.i.to} x={x} edit={edit} inDock={inDock || dock.includes(x.i.to)} badge={x.i.to === '/nachrichten' ? chat.unreadAll : 0} onHold={() => setEdit(true)} onClick={() => tap(x)} />
  const sheets: Item[][] = [flat.slice(0, 12)]; for (let i = 12; i < flat.length; i += PAGE) sheets.push(flat.slice(i, i + PAGE))
  const go = (k: number) => pages.current?.scrollTo({ left: k * pages.current.clientWidth, behavior: 'smooth' }), docked = dock.flatMap((to) => flat.filter((x) => x.i.to === to)), date = new Date()
  return (
    <div className={`flex min-h-0 flex-1 flex-col ${edit ? 'handy-edit' : ''}`}>
      {edit ? <div className="handy-hinweis"><p>Tippe auf Apps: Bis zu 4 kommen unten in die Leiste.</p><button type="button" onClick={() => setEdit(false)}>Fertig</button></div>
        : <div className="px-5 pt-2"><input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && key && hits[0]) tap(hits[0]) }} placeholder="Suchen, z. B. Test" aria-label="App suchen" className="handy-search min-h-[44px] w-full rounded-full border border-white/15 bg-black/30 px-5 text-base" /></div>}
      {key && !edit ? <div className="min-h-0 flex-1 overflow-y-auto p-5"><div className="handy-apps">{hits.map((x) => app(x))}{!hits.length && <p className="col-span-full text-center text-white/70">Dazu habe ich nichts gefunden.</p>}</div></div>
        : <div ref={pages} className="handy-seiten" onScroll={(e) => { const b = e.currentTarget, k = Math.round(b.scrollLeft / Math.max(1, b.clientWidth)); if (k !== page) setPage(k) }}>
          {sheets.map((l, k) => <div key={k} className="handy-seite">
            {k === 0 && <div className="handy-widgets">
              <div className="handy-widget handy-w-uhr"><b className="tabular-nums">{time}</b><span>{date.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
              <button type="button" className="handy-widget handy-w-geld" onClick={() => nav('/boerse')}><span className="flex items-center gap-1.5"><CoinIcon size={18} /> Guthaben</span><b className="tabular-nums">{wallet.balance.toLocaleString('de-DE')}</b><span className="truncate">{displayName ? `Hi ${displayName}!` : 'Coins'}</span></button>
            </div>}
            <div className="handy-apps">{l.map((x) => app(x))}</div></div>)}
          <div className="handy-seite"><h2 className="app-titel !px-1">Orte in der Stadt</h2><ul className="app-liste">{all.map(({ p }) => { const d = api.dist(p.id); return d === null ? null : <li key={p.id}><button type="button" onClick={() => api.go(p.id)} className="app-zeile"><span className="kopf" style={{ background: `linear-gradient(150deg, ${p.a}, ${p.b})` }} aria-hidden>{p.icon}</span><span className="min-w-0 flex-1 text-left"><b className="block truncate">{p.name}</b><span className="block truncate text-sm text-white/65">{p.text}</span></span><span className="text-sm font-bold tabular-nums">{d} m</span></button></li> })}</ul>
            {api.leave && <button type="button" onClick={api.leave} className="hub-btn mt-4 w-full">Zur normalen Website</button>}</div>
        </div>}
      {(!key || edit) && <div className="handy-punkte">{[...sheets, null].map((_, k) => <button key={k} type="button" aria-label={`Seite ${k + 1}`} aria-current={page === k ? 'true' : undefined} onClick={() => go(k)}><span /></button>)}</div>}
      <div className="handy-dock">{docked.map((x) => app(x, true))}{edit && Array.from({ length: 4 - docked.length }, (_, k) => <span key={k} className="handy-frei" />)}</div>
    </div>
  )
}

function App({ x, edit, inDock, badge, onHold, onClick }: { x: Item; edit: boolean; inDock: boolean; badge: number; onHold: () => void; onClick: () => void }) {
  const hold = useRef(0), held = useRef(false), t = TINT[x.i.to] ?? [x.p.a, x.p.b], stop = () => window.clearTimeout(hold.current)
  return <button type="button" className="handy-app" style={{ '--ha': t[0], '--hb': t[1] } as React.CSSProperties} onContextMenu={(e) => { e.preventDefault(); onHold() }}
    onPointerDown={() => { held.current = false; stop(); hold.current = window.setTimeout(() => { held.current = true; onHold() }, 550) }} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onClick={() => { if (held.current) { held.current = false; return } onClick() }}>
    <span className="handy-app-i" aria-hidden>{x.i.emoji}{edit ? <span className={`handy-app-m ${inDock ? 'handy-app-weg' : ''}`}>{inDock ? '–' : '+'}</span> : badge > 0 && <span className="handy-app-m handy-app-weg">{badge}</span>}</span><span className="handy-app-t">{x.i.label}</span></button>
}
