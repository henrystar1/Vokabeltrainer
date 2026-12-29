import { useState } from 'react'
import { EXTRAS, ZEUG, gibMarken, kaufe, nimmZeug, zeugStand, type ExtraId, type ZeugId } from './werkzeug'
/** Bergladen: Erz eintauschen, Werkzeug und Ausrüstung kaufen, Grube und Stollen zurücksetzen */
export default function Bergladen({ erz, onTausch, onGrube, onStollen, stollen, onKauf, onZu }: { erz: number; onTausch: () => number; onGrube: () => void; onStollen: () => void; stollen: boolean; onKauf: (name: string) => void; onZu: () => void }) {
  const [, neu] = useState(0), [wert, setWert] = useState(erz), [frage, setFrage] = useState<'' | 'grube' | 'stollen'>(''), s = zeugStand.s, mal = () => neu((n) => n + 1)
  const kauf = (id: ZeugId | ExtraId, name: string) => { if (kaufe(id)) onKauf(name); mal() }
  return (
    <div className="silv-karte berg" role="dialog" aria-modal="true" aria-labelledby="berg-titel" onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') onZu() }}>
      <div>
        <div className="berg-kopf"><h2 id="berg-titel">Bergladen</h2><p><b>{s.marken}</b> Grubenmarken</p></div>
        <p>Berta tauscht dein Erz gegen Grubenmarken. Eine Marke ist so viel wert wie ein Coin.</p>
        <button type="button" autoFocus disabled={!wert} className="silv-los" onClick={() => { gibMarken(onTausch()); setWert(0) }}>{wert ? `Erz eintauschen: ${wert} Marken` : 'Kein Erz im Rucksack'}</button>
        <h3>Werkzeug</h3>
        <ul>{ZEUG.map((z) => { const da = s.besitz.includes(z.id), an = s.aktiv === z.id; return <li key={z.id} className={an ? 'an' : ''}><span><b>{z.name}</b><small>{z.text}</small></span>{da ? <button type="button" disabled={an} onClick={() => { nimmZeug(z.id); mal() }}>{an ? 'In der Hand' : 'Nehmen'}</button> : <button type="button" className="kauf" disabled={s.marken < z.preis} onClick={() => kauf(z.id, z.name)}>{z.preis} Marken</button>}</li> })}</ul>
        <h3>Ausrüstung</h3>
        <ul>{EXTRAS.map((e) => { const n = s.extra[e.id], w = e.stufen[n + 1]; return <li key={e.id}><span><b>{e.name}</b><small>{w ? `Jetzt: ${e.stufen[n].text}. Danach: ${w.text}.` : `${e.stufen[n].text}. Mehr geht nicht.`}</small></span>{w && <button type="button" className="kauf" disabled={s.marken < w.preis} onClick={() => kauf(e.id, e.name)}>{w.preis} Marken</button>}</li> })}</ul>
        <h3>Neu graben</h3>
        <p>Danach ist der Fels wieder zu. Werkzeug, Marken und Erz behältst du.</p>
        <div className="berg-reset"><button type="button" onClick={() => { if (frage === 'grube') { onGrube(); setFrage('') } else setFrage('grube') }}>{frage === 'grube' ? 'Wirklich? Noch einmal drücken' : 'Erzgrube zurücksetzen'}</button><button type="button" disabled={!stollen} onClick={() => { if (frage === 'stollen') { onStollen(); setFrage('') } else setFrage('stollen') }}>{frage === 'stollen' ? 'Wirklich? Noch einmal drücken' : 'Stollen zurücksetzen'}</button></div>
        <button type="button" onClick={onZu} className="silv-spaeter">Laden verlassen</button>
      </div>
    </div>
  )
}
