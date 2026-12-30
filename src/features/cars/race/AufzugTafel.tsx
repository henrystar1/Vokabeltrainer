import { useEffect, useRef } from 'react'
import { HALTE } from './bauwerk'
/** Tafel im Aufzug des Hotels: Etage wählen */
export default function AufzugTafel({ onWahl, onZu }: { onWahl: (i: number) => void; onZu: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => ref.current?.focus(), [])
  return (
    <div ref={ref} tabIndex={-1} className="silv-karte" role="dialog" aria-modal="true" aria-labelledby="lift-titel" onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') onZu(); const n = Number(e.key); if (n >= 1 && n <= HALTE.length) onWahl(n - 1) }}>
      <div>
        <h2 id="lift-titel" style={{ marginTop: 12 }}>Aufzug</h2>
        {[...HALTE].reverse().map((h, k) => { const i = HALTE.length - 1 - k; return <button key={h.y} type="button" className="silv-los" style={{ marginTop: 8 }} onClick={() => onWahl(i)}>{h.name}</button> })}
        <button type="button" onClick={onZu} className="silv-spaeter">Aussteigen</button>
      </div>
    </div>
  )
}
