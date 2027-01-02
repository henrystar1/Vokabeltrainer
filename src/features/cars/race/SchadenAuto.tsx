import { memo } from 'react'
import { TEIL, maengel, type Zustand } from './zustand'

const FARBE = (k: number) => (k < 0.04 ? '#e2e8f0' : k < 0.3 ? '#fde047' : k < 0.6 ? '#fb923c' : '#f43f5e')
/** Umriss der Karosserie von oben, im Uhrzeigersinn ab vorn Mitte; je Punkt die Seite, die ihn eindrückt */
const RAND: ReadonlyArray<readonly [number, number, number]> = [[50, 8, 0], [66, 10, 0], [76, 19, 1], [79, 38, 1], [78, 62, 2], [78, 90, 2], [78, 118, 2], [79, 138, 3], [75, 155, 3], [64, 162, 4], [50, 163, 4], [36, 162, 4], [25, 155, 5], [21, 138, 5], [22, 118, 6], [22, 90, 6], [22, 62, 6], [21, 38, 7], [24, 19, 7], [34, 10, 0]]
const MITTE: readonly [number, number] = [50, 85]

/** Kleines Auto von oben: zeigt, was nach einem Unfall kaputt ist. Erscheint erst, wenn etwas beschädigt ist. */
export const SchadenAuto = memo(function SchadenAuto({ z, dmg }: { z?: Zustand; dmg: number }) {
  const zone = z?.zone ?? Array.from({ length: 8 }, () => dmg / 110), t = z?.teile ?? 0, liste = z ? maengel(z) : [], text = liste.length ? liste.map((m) => m.t).join(', ') : 'Nur Kratzer'
  // eingedrückte Seiten wandern nach innen und werden zackig
  const P = RAND.map(([x, y, s], i) => { const k = zone[s], dx = MITTE[0] - x, dy = MITTE[1] - y, f = k * (0.2 + 0.12 * ((i * 7) % 3)) * (s === 0 || s === 4 ? 1 : 0.9); return [x + dx * f * (s % 4 === 0 ? 0.4 : 1), y + dy * f * (s % 4 === 2 ? 0.1 : 0.9)] as const }), pfad = (l: typeof P) => l.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const rad = (i: number) => {
    const r = z?.rad[i], x = i % 2 ? 80 : 20, y = (i < 2 ? 40 : 130) + (i < 2 ? zone[0] * 8 : -zone[4] * 8), b = Math.abs(r?.b ?? 0)
    if (r?.ab) return <g key={i} stroke="#f43f5e" strokeWidth="3.4" strokeLinecap="round"><path d={`M${x - 5} ${y - 6}l10 12M${x + 5} ${y - 6}l-10 12`} /></g>
    return <g key={i}>{b > 0.07 && <path d={`M${i % 2 ? 66 : 34} ${y}L${x} ${y}`} stroke={b > 0.25 ? '#f43f5e' : '#fb923c'} strokeWidth="3" />}<rect x={x - (r?.platt ? 6.5 : 4.5)} y={y - 11} width={r?.platt ? 13 : 9} height="22" rx="3" fill={r?.platt ? '#fb923c' : b > 0.25 ? '#f43f5e' : b > 0.07 ? '#fb923c' : '#0f172a'} stroke="#e2e8f0" strokeWidth="1.2" transform={`rotate(${((r?.b ?? 0) * -75).toFixed(0)} ${x} ${y})`} /></g>
  }
  const motor = z ? Math.max(z.motor, z.heiss > 0.75 ? 0.7 : 0, z.kuehler * 0.5) : 0
  return (
    <div className="mt-1 mr-[4.8rem] w-[9rem] text-right" role="img" aria-label={`Schaden am Auto: ${text}`}>
      <svg viewBox="4 0 92 172" className="ml-auto h-[138px] drop-shadow-[0_1px_3px_rgba(0,0,0,.8)]" aria-hidden>
        {[0, 1, 2, 3].map(rad)}
        <path d={`${pfad(P)}Z`} fill="rgba(15,23,42,.72)" stroke="#e2e8f0" strokeWidth="1.5" strokeLinejoin="round" />
        {P.map((p, i) => { const q = P[(i + 1) % P.length], k = Math.max(zone[RAND[i][2]], zone[RAND[(i + 1) % P.length][2]]); return k > 0.04 ? <path key={i} d={pfad([p, q])} stroke={FARBE(k)} strokeWidth={3 + k * 2.5} strokeLinecap="round" /> : null })}
        {/* Dach und Scheiben */}
        <path d="M33 62Q50 54 67 62L64 76H36Z" fill={t & TEIL.scheibeV ? '#fb923c' : '#64748b'} /><path d="M36 128H64L67 139Q50 145 33 139Z" fill={t & TEIL.scheibeH ? '#fb923c' : '#64748b'} /><rect x="35" y="79" width="30" height="46" rx="4" fill="rgba(226,232,240,.18)" />
        {/* Lampen */}
        {([[TEIL.lichtVL, 30, 15], [TEIL.lichtVR, 70, 15], [TEIL.lichtHL, 30, 157], [TEIL.lichtHR, 70, 157]] as const).map(([b, x, y]) => <circle key={b} cx={x} cy={y + (y < 50 ? zone[0] * 22 : -zone[4] * 22)} r="3.4" fill={t & b ? '#0f172a' : y < 50 ? '#fef9c3' : '#ef4444'} stroke={t & b ? '#f43f5e' : 'none'} strokeWidth="1.4" />)}
        {/* Motor und Tank */}
        {motor > 0.15 && <g fill={motor > 0.6 ? '#f43f5e' : '#fb923c'}><path d="M41 34h4v-3h10v3h4l3 4h3v10h-3l-3 4H43l-3-3v-3h-3V38h4z" /></g>}
        {z && z.tank > 0.1 && <path d="M50 146c4 5 6 7 6 10a6 6 0 0 1-12 0c0-3 2-5 6-10z" fill={z.benzin > 0 ? '#f43f5e' : '#64748b'} transform="translate(0 -6)" />}
        {z && z.brand > 0 && <path d="M50 66c9 10 15 15 15 26a15 15 0 0 1-30 0c0-6 3-9 6-12 0 4 2 6 4 7 0-8 1-13 5-21z" fill="#f97316" className="motion-safe:animate-pulse" />}
      </svg>
      <ul className="mt-0.5 space-y-px text-[11px] font-bold leading-tight">{liste.slice(0, 3).map((m) => <li key={m.t} className={m.stufe === 3 ? 'text-rose-300' : m.stufe === 2 ? 'text-orange-200' : 'text-slate-200'}>{m.t}</li>)}{liste.length > 3 && <li className="text-slate-300">und {liste.length - 3} weitere</li>}</ul>
    </div>
  )
})
