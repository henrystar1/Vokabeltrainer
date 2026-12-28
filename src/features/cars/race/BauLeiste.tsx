import type { ReactNode } from 'react'
import type { BauUi } from './baumodus'
import { BK_NAME, type BkForm } from './baukasten'

/** kleine Zeichnungen der drei Bauteile */
const BILD: ReactNode[] = [
  <path key="p" d="M3 15 12 10l9 5-9 5z M3 15v1.6l9 5 9-5V15" />,
  <path key="s" d="M3 20 21 6v14z M8 16.100V20 M14.500 11v9" />,
  <path key="w" d="M4 5h16v14H4z M4 9.700h16 M4 14.300h16 M10 5v4.700 M15 9.700v4.600 M9 14.300V19" />,
]
export const BauBild = ({ t, size = 30 }: { t: BkForm; size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden>{BILD[t]}</svg>

/** Leiste im Baumodus: Form wählen, Zähler, am PC dazu die Tasten */
export default function BauLeiste({ u, maus, onForm }: { u: BauUi; maus: boolean; onForm: (t: BkForm) => void }) {
  return (
    <div className="bau-leiste" role="group" aria-label="Baumodus">
      <div className="bau-formen">
        {([0, 1, 2] as const).map((t) => <button key={t} type="button" aria-pressed={u.t === t} onClick={() => onForm(t)}><BauBild t={t} /><span>{BK_NAME[t]}</span></button>)}
        <p className={u.n >= u.max ? 'bau-voll' : ''}><b>{u.max - u.n}</b><small>übrig</small></p>
      </div>
      {(u.grund || maus) && <p className={`bau-text ${u.grund ? 'bau-nein' : ''}`}>{u.grund || 'Linksklick: setzen · Rechtsklick: Form · R: drehen · E: fertig'}</p>}
    </div>
  )
}
