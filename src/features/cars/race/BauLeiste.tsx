import type { ReactNode } from 'react'
import type { BauTeil, BauUi } from './baumodus'
import { BK_LOCH, BK_NAME } from './baukasten'

/** kleine Zeichnungen der Bauteile */
const BILD: ReactNode[] = [
  <path key="p" d="M3 15 12 10l9 5-9 5z M3 15v1.6l9 5 9-5V15" />,
  <path key="s" d="M3 20 21 6v14z M8 16.100V20 M14.500 11v9" />,
  <path key="w" d="M4 5h16v14H4z M4 9.700h16 M4 14.300h16 M10 5v4.700 M15 9.700v4.600 M9 14.300V19" />,
  <path key="o" d="M3 4h18v16H3z M6 8h5v5H6z M14 20V9h4.500v11 M8.500 8v5" />,
]
const LOCHBILD: ReactNode[] = [null, <path key="f" d="M4 5h16v14H4z M8.500 9h7v5.500h-7z M12 9v5.500" />, <path key="t" d="M4 5h16v14H4z M9 19V8.500h6V19" />, <path key="s" d="M4 5h16v14H4z M7 11h10v2H7z" />]
export const BauBild = ({ t, size = 30 }: { t: BauTeil; size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden>{BILD[t]}</svg>

/** Leiste im Baumodus: Form oder Öffnung wählen, Zähler, alles löschen; am PC dazu die Tasten */
export default function BauLeiste({ u, maus, onForm, onLoch, onWeg }: { u: BauUi; maus: boolean; onForm: (t: BauTeil) => void; onLoch: (o: number) => void; onWeg: () => void }) {
  return (
    <div className="bau-leiste" role="group" aria-label="Baumodus">
      {u.t === 3 && <div className="bau-formen bau-loch">{[1, 2, 3].map((o) => <button key={o} type="button" aria-pressed={u.o === o} onClick={() => onLoch(o)}><svg viewBox="0 0 24 24" width={26} height={26} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden>{LOCHBILD[o]}</svg><span>{BK_LOCH[o]}</span></button>)}</div>}
      <div className="bau-formen">
        {([0, 1, 2, 3] as const).map((t) => <button key={t} type="button" aria-pressed={u.t === t} onClick={() => onForm(t)}><BauBild t={t} /><span>{t === 3 ? 'Öffnung' : BK_NAME[t]}</span></button>)}
        <p className={u.n >= u.max ? 'bau-voll' : ''}><b>{u.max - u.n}</b><small>übrig</small></p>
        <button type="button" className={`bau-weg ${u.sicher ? 'bau-sicher' : ''}`} disabled={!u.n} aria-label="Alles löschen, was ich gebaut habe" onClick={onWeg}><svg viewBox="0 0 24 24" width={26} height={26} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d="M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v5 M14 11v5" /></svg><span>{u.sicher ? 'Sicher?' : 'Alles weg'}</span></button>
      </div>
      {(u.grund || maus) && <p className={`bau-text ${u.grund ? 'bau-nein' : ''}`}>{u.grund || (u.t === 3 ? 'Linksklick: einbauen oder wieder zumachen · R: Art wechseln · E: fertig' : 'Linksklick: setzen · Rechtsklick: Form · R: drehen · Entf: alles löschen · E: fertig')}</p>}
    </div>
  )
}
