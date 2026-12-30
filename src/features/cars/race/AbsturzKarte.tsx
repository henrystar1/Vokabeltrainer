import { useEffect, useState } from 'react'
import { submitFeedback } from '../../../services/koins'
import { absturzMelden } from '../../telefon/telefonNetz'
import { TITEL, alsText, type Bericht } from './absturz'
const raus = new Set<number>()
/** Bericht ansehen, verschicken oder kopieren; dazu der Knopf zum Befreien */
export default function AbsturzKarte({ b, onFrei, onZu }: { b: Bericht; onFrei: () => void; onZu: () => void }) {
  const [st, setSt] = useState<'' | 'sendet' | 'da' | 'fehler' | 'kopiert'>(''), t = alsText(b)
  const senden = () => { setSt('sendet'); raus.add(b.zeit); void submitFeedback('bug', t).then(() => { setSt('da'); absturzMelden() }).catch(() => setSt('fehler')) }, kopieren = () => { void navigator.clipboard?.writeText(t).then(() => setSt('kopiert')).catch(() => setSt('fehler')) }
  // Abstürze gehen von selbst an den Admin, nur der Bericht von Hand wartet auf den Knopf
  useEffect(() => { if (b.art !== 'selbst' && !raus.has(b.zeit)) senden() /* einmal je Bericht */ }, [b]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="silv-karte absturz" role="dialog" aria-modal="true" aria-labelledby="absturz-titel" onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') onZu() }}>
      <div>
        <h2 id="absturz-titel">{TITEL[b.art]}</h2>
        <p>{b.art === 'selbst' ? 'Schick den Bericht ab, dann lässt sich der Fehler finden.' : 'Der Bericht geht von selbst an den Admin, damit er den Fehler finden kann.'} Darin steht nur, wo du im Spiel warst, was du zuletzt gemacht hast und welches Gerät du benutzt. Dafür bekommst du 50 Coins.</p>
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
