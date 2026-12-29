import { useState } from 'react'
import { submitFeedback } from '../../../services/koins'
import { TITEL, alsText, type Bericht } from './absturz'
/** Bericht ansehen, verschicken oder kopieren; dazu der Knopf zum Befreien */
export default function AbsturzKarte({ b, onFrei, onZu }: { b: Bericht; onFrei: () => void; onZu: () => void }) {
  const [st, setSt] = useState<'' | 'sendet' | 'da' | 'fehler' | 'kopiert'>(''), t = alsText(b)
  const senden = () => { setSt('sendet'); void submitFeedback('bug', t).then(() => setSt('da')).catch(() => setSt('fehler')) }, kopieren = () => { void navigator.clipboard?.writeText(t).then(() => setSt('kopiert')).catch(() => setSt('fehler')) }
  return (
    <div className="silv-karte absturz" role="dialog" aria-modal="true" aria-labelledby="absturz-titel" onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') onZu() }}>
      <div>
        <h2 id="absturz-titel">{TITEL[b.art]}</h2>
        <p>Schick den Bericht ab, dann lässt sich der Fehler finden. Darin steht nur, wo du im Spiel warst und was du zuletzt gemacht hast.</p>
        <details><summary>Bericht ansehen</summary><pre data-no-translate>{t}</pre></details>
        <button type="button" autoFocus disabled={st === 'sendet' || st === 'da'} onClick={senden} className="silv-los">{st === 'da' ? 'Bericht ist verschickt. Danke!' : st === 'sendet' ? 'Wird geschickt …' : 'Bericht abschicken'}</button>
        <button type="button" onClick={kopieren} className="silv-spaeter">{st === 'kopiert' ? 'Kopiert' : 'Text kopieren'}</button>
        <button type="button" onClick={onFrei} className="silv-spaeter">Ich stecke fest: zurück auf die Straße</button>
        <button type="button" onClick={onZu} className="silv-spaeter">Weiterspielen</button>
        {st === 'fehler' && <small role="alert">Das hat nicht geklappt. Mach ein Foto vom Bericht oder kopiere den Text.</small>}
      </div>
    </div>
  )
}
