import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import RaceView, { type RaceCarInfo } from '../cars/race/RaceView'
import { useRaceCars } from '../cars/race/useRaceCars'
import { getPick } from '../cars/carPrefs'
import { ChatProvider } from '../chat/ChatProvider'
import LiveInviteWatcher from '../duel/LiveInviteWatcher'
import { useLocks } from '../locks/LocksProvider'
import { NotifyProvider } from '../notify/NotifyProvider'
import { usePanic } from '../panic/panic'
import { PlusProvider } from '../plus/PlusProvider'
import ProgressWatcher from '../progress/ProgressWatcher'
import { APP_UPDATE } from '../../version'
import { enterGame, leaveGame } from './gameMode'
import NestedRouter from './NestedRouter'

const LOAN: RaceCarInfo = { name: 'Leihwagen', kind: 'kleinwagen', color: '#94a3b8' }

/** Klick auf einen Hinweis (Chat, Einladung …): statt die Seite zu wechseln, öffnet sich das Fenster in der Stadt */
function Links({ open }: { open: (path: string) => void }) {
  const l = useLocation(), nav = useNavigate(), ref = useRef(open); ref.current = open
  useEffect(() => { if (l.pathname !== '/') { ref.current(l.pathname + l.search); nav('/', { replace: true }) } }, [l, nav])
  return null
}

/** Spielmodus: die Stadt füllt den ganzen Bildschirm, alle Bereiche der Website öffnen sich darin (HubWindow) */
export default function GameHome() {
  const { user, displayName } = useAuth(), { locked } = useLocks(), panic = usePanic(), nav = useNavigate(), rc = useRaceCars(), [hub, setHub] = useState<{ path: string; n: number } | null>(null), [car, setCar] = useState<RaceCarInfo | null>(null)
  useEffect(() => { enterGame() }, [])
  // Das Auto steht nach dem ersten Laden fest: Spätere Änderungen dürfen das Spiel nicht neu starten
  useEffect(() => { if (!rc.ready || car) return; const p = getPick(), c = rc.cars.find((x) => x.id === p) ?? rc.cars.find((x) => x.id !== 'supercar') ?? rc.cars[0]; setCar(c ? { id: c.id, name: 'Du', kind: c.kind, color: c.color, top: c.top, up: c.up } : LOAN) }, [rc.ready, rc.cars, car])
  // Antwortet der Server nicht, geht es nach ein paar Sekunden mit dem Leihwagen los
  useEffect(() => { const t = window.setTimeout(() => setCar((c) => c ?? LOAN), 8000); return () => window.clearTimeout(t) }, [])
  // Echtes Vollbild erlaubt der Browser erst nach dem ersten Tippen
  useEffect(() => {
    if (window.matchMedia?.('(display-mode: standalone)').matches) return
    const go = () => { window.removeEventListener('pointerup', go); const d = document as Document & { webkitFullscreenElement?: Element }, el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> }; if (d.fullscreenElement || d.webkitFullscreenElement) return; try { void (el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.())?.catch?.(() => undefined) } catch { /* ohne echtes Vollbild füllt das Spiel die Seite */ } }
    window.addEventListener('pointerup', go); return () => window.removeEventListener('pointerup', go)
  }, [])
  const leave = () => { leaveGame(); const d = document as Document & { webkitExitFullscreen?: () => Promise<void> }; if (d.fullscreenElement) void d.exitFullscreen().catch(() => undefined); nav('/', { replace: true }) }
  if (panic || locked.has('cars')) return <Navigate to="/" replace />
  if (!user) return null
  return (
    <NestedRouter start="/">
      <ChatProvider><NotifyProvider><PlusProvider>
        <Links open={(path) => setHub((o) => ({ path, n: (o?.n ?? 0) + 1 }))} />
        {car ? <RaceView key="spielmodus" trackId={13} laps={1} me={car} assistOk={rc.assistOk && car.id === 'supercar'} home={{ open: hub, leave }} online={{ gameId: 'open-city', userId: user.id, players: [], open: true, name: displayName ?? car.name }} />
          : <div className="fixed inset-0 grid place-items-center bg-slate-950 text-white"><div className="text-center"><p className="text-lg font-bold">Deine Stadt wird geladen …</p><p className="mt-4 font-mono text-xs text-slate-400">Update {APP_UPDATE}</p></div></div>}
        <LiveInviteWatcher /><ProgressWatcher />
      </PlusProvider></NotifyProvider></ChatProvider>
    </NestedRouter>
  )
}
