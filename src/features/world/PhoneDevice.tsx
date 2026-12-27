import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import CoinIcon from '../../components/ui/CoinIcon'
import { PortalHost } from '../../components/ui/portalHost'
import { useAuth } from '../auth/AuthProvider'
import { useWallet } from '../koins/WalletProvider'
import { useLocks } from '../locks/LocksProvider'
import { useSettings } from '../settings/SettingsProvider'
import type { HubApi } from './HubWindow'
import { PLACES, itemsAt, searchApps, type Place } from './places'

/** Startseite des Handys */
export const PHONE = '/handy'
const DOCK = ['/boss', '/lernen', '/boerse', '/chat']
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

/** Startbildschirm: alle Bereiche als Apps, nach Orten sortiert */
export function HomeScreen({ api }: { api: HubApi }) {
  const nav = useNavigate(), { displayName, isStaff } = useAuth(), { locked } = useLocks(), { settings } = useSettings(), time = useClock(), [q, setQ] = useState(''), box = useRef<HTMLInputElement>(null)
  const all = PLACES.map((p) => ({ p, items: itemsAt(p.id, locked, settings.learn_language, isStaff) })).filter((x) => x.items.length), key = q.trim().toLowerCase()
  const flat = all.flatMap(({ p, items }) => items.map((i) => ({ i, p }))), hits = searchApps(flat, key)
  const app = ({ i, p }: (typeof flat)[number]) => <App key={i.to} label={i.label} emoji={i.emoji} p={p} onClick={() => nav(i.to)} />
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <div className="handy-clock pb-4 pt-5 text-center"><p className="text-6xl font-black tabular-nums tracking-tight">{time}</p><p className="mt-1 text-sm font-semibold text-white/75">{new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}{displayName ? ` · Hi ${displayName}!` : ''}</p></div>
        <input ref={box} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && key && hits[0]) nav(hits[0].i.to) }} placeholder="Suchen, z. B. Test" aria-label="App suchen" className="handy-search mb-4 min-h-[46px] w-full rounded-full border border-white/15 bg-black/35 px-5 text-base" />
        {key ? <div className="handy-apps">{hits.map(app)}{!hits.length && <p className="col-span-full text-center text-white/70">Dazu habe ich nichts gefunden.</p>}</div> : all.map(({ p, items }) => { const d = api.dist(p.id); return (
          <section key={p.id} aria-label={p.name} className="mb-4 rounded-3xl bg-black/25 p-3">
            <div className="mb-2 flex min-h-[44px] items-center gap-2 pl-1"><h2 className="flex-1 truncate font-extrabold">{p.name}</h2>{d !== null && <button type="button" onClick={() => api.go(p.id)} className="min-h-[44px] rounded-full bg-white/10 px-3 text-xs font-bold hover:bg-white/20">🧭 Hin · {d} m</button>}</div>
            <div className="handy-apps">{items.map((i) => app({ i, p }))}
              {p.id === 'laden' && <App label="Power-ups" emoji="⚡" p={p} onClick={() => api.extra('theke')} />}
              {p.id === 'arena' && <App label="Training" emoji="❤️" p={p} onClick={() => api.extra('training')} />}</div>
          </section>) })}
        {api.leave && !key && <button type="button" onClick={api.leave} className="hub-btn w-full">Zur normalen Website</button>}
      </div>
      <div className="handy-dock">{DOCK.flatMap((to) => flat.filter((x) => x.i.to === to)).map(app)}</div>
    </div>
  )
}

const App = ({ label, emoji, p, onClick }: { label: string; emoji: string; p: Place; onClick: () => void }) => (
  <button type="button" onClick={onClick} className="handy-app" style={{ '--ha': p.a, '--hb': p.b } as React.CSSProperties}><span className="handy-app-i" aria-hidden>{emoji}</span><span className="handy-app-t">{label}</span></button>
)
