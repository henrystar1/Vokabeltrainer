/** Tacho und Wegweiser: in jedem Fahrzeug zu sehen, zu Fuß nur der Wegweiser (wenn es ein Ziel gibt). Ersetzt die blaue Linie auf der Straße. */
export interface NavUi { deg: number; turn: 'links' | 'rechts' | 'gerade' | 'wenden' | 'ziel' | 'luft'; at: number; total: number; street: string }
export const meters = (m: number): string => (m >= 950 ? `${(m / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} km` : `${Math.round(m / (m < 100 ? 5 : 10)) * (m < 100 ? 5 : 10)} m`)
const TXT: Record<NavUi['turn'], string> = { links: 'links abbiegen', rechts: 'rechts abbiegen', gerade: 'geradeaus', wenden: 'bitte wenden', ziel: 'gleich am Ziel', luft: 'Richtung Ziel' }
export default function DriveHud({ kmh, max, nav, children }: { /** null = zu Fuß */ kmh: number | null; max: number; nav: NavUi | null; children?: React.ReactNode }) {
  const A = 135, S = 270, r = 40, p = (a: number, q = r): string => { const t = (a * Math.PI) / 180; return `${(50 + Math.cos(t) * q).toFixed(2)} ${(50 + Math.sin(t) * q).toFixed(2)}` }
  const arc = (k: number) => { const e = A + S * Math.max(0.002, Math.min(1, k)); return `M${p(A)}A${r} ${r} 0 ${e - A > 180 ? 1 : 0} 1 ${p(e)}` }, k = kmh === null ? 0 : kmh / max
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-slate-950/70 p-1.5 text-white shadow-lg backdrop-blur-sm" data-testid="drive-hud">
      {nav && <div className="flex items-center gap-2 pl-1" role="status" aria-label={`Wegweiser: ${TXT[nav.turn]}, noch ${meters(nav.total)}`}>
        <svg viewBox="-20 -20 40 40" className="h-11 w-11 shrink-0 rounded-xl bg-sky-500 sm:h-12 sm:w-12" aria-hidden><g style={{ transform: `rotate(${nav.deg}deg)`, transition: 'transform .15s linear' }}><path d="M0-14 11 3H4.2V13H-4.2V3H-11Z" fill="#fff" /></g></svg>
        <div className="min-w-[74px] max-w-[132px] text-left leading-tight"><p className="text-base font-black tabular-nums sm:text-lg">{nav.turn === 'links' || nav.turn === 'rechts' ? meters(nav.at) : meters(nav.total)}</p><p className="truncate text-[11px] font-semibold text-sky-100">{TXT[nav.turn]}</p><p className="truncate text-[10px] text-slate-300">{nav.turn === 'links' || nav.turn === 'rechts' ? `Ziel ${meters(nav.total)}` : nav.street}</p></div>
      </div>}
      {kmh !== null && <div className="relative h-[72px] w-[72px] shrink-0 sm:h-[88px] sm:w-[88px]" role="img" aria-label={`${kmh} km/h`}>
        <svg viewBox="0 0 100 100" className="absolute inset-0" aria-hidden>
          <path d={arc(1)} fill="none" stroke="#1e293b" strokeWidth="9" strokeLinecap="round" /><path d={arc(k)} fill="none" stroke={k > 0.8 ? '#fb7185' : '#38bdf8'} strokeWidth="9" strokeLinecap="round" />
          {Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${p(A + (S * i) / 9, 31)}L${p(A + (S * i) / 9, 27)}`} stroke="#94a3b8" strokeWidth="1.6" />)}
        </svg>
        <p className="absolute inset-x-0 top-[31%] text-center text-2xl font-black leading-none tabular-nums sm:text-3xl">{kmh}</p><p className="absolute inset-x-0 bottom-[16%] text-center text-[10px] font-semibold text-slate-300">km/h</p>
      </div>}
      {children}
    </div>
  )
}
