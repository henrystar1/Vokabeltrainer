/** Anzeige im Zug: Strecke mit nächsten Halten, Ziel antippen und am Halt von selbst aussteigen */
export interface ZugUi { name: string; nach: string; steht: boolean; tempo: number; halte: Array<{ i: number; name: string; zeit: string }>; ziel: number | null }
export default function ZugHud({ u, onZiel }: { u: ZugUi; onZiel: (i: number | null) => void }) {
  return (
    <div className="zug-hud" role="group" aria-label={`${u.name} nach ${u.nach}`}>
      <p className="zug-kopf"><b>{u.name}</b><span>nach {u.nach}</span><em>{u.steht ? 'Türen offen' : `${u.tempo} km/h`}</em></p>
      <ol>{u.halte.map((h, n) => <li key={h.i} className={n === 0 ? 'zug-jetzt' : ''}><button type="button" aria-pressed={u.ziel === h.i} onClick={() => onZiel(u.ziel === h.i ? null : h.i)}><i aria-hidden /><span>{h.name}</span><small>{h.zeit}</small></button></li>)}</ol>
      <p className="zug-fuss">{u.ziel === null ? 'Tippe dein Ziel an, dann steigst du dort von selbst aus.' : 'Du steigst dort von selbst aus.'}</p>
    </div>
  )
}
