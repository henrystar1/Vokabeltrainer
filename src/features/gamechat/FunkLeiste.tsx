import { useEffect, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { Avatar } from '../../components/profile/PlayerTag'
import { funk, type Funk } from './funk'
import { Icon } from './icons'

export function useFunk(): Funk { useSyncExternalStore(funk.subscribe, funk.snapshot, funk.snapshot); return funk }
const Schalter = ({ an, titel, text, tu, warte }: { an: boolean; titel: string; text: string; tu: () => void; warte?: boolean }) => (
  <button type="button" role="switch" aria-checked={an} disabled={warte} onClick={tu} className="funk-schalter"><span className="min-w-0 flex-1 text-left"><b>{titel}</b><small>{text}</small></span><i aria-hidden /></button>
)
/** Rechter Rand: Bilder der Leute, mit denen man gerade sprechen kann, und das kleine Menü dazu */
export default function FunkLeiste({ offen, platz = 0 }: { offen: boolean; /** so viele Pixel darunter sind schon belegt (Wegweiser, Tacho) */ platz?: number }) {
  const f = useFunk(), l = f.koepfe(), im = f.imRuf().length, max = platz > 100 ? 4 : 5, vorn = l.length > max ? new Set([...l].sort((a, b) => Number(b.ich) - Number(a.ich) || Number(b.spricht) - Number(a.spricht)).slice(0, max)) : null, zeig = vorn ? l.filter((k) => vorn.has(k)) : l
  useEffect(() => { const t = window.setInterval(() => f.tick(), 200); return () => window.clearInterval(t) }, [f])
  const zeigSicher = f.sicher && f.an && !f.startet
  useEffect(() => { if (!zeigSicher) return; const t = window.setTimeout(() => f.gelesen(), 9000); return () => window.clearTimeout(t) }, [f, zeigSicher])
  return (
    <>
      {zeigSicher && createPortal(
        <div data-selbst className="funk-sicher" role="status"><Icon n={f.mic ? 'mikro' : 'stumm'} size={16} /><span>{f.mic ? (f.ruf ? 'Dein Mikrofon ist noch an. Alle im Stadt-Anruf hören dich.' : 'Dein Mikrofon ist noch an. Leute in der Nähe hören dich.') : 'Sprechen ist noch an, dein Mikrofon ist stumm.'}</span><button type="button" onClick={() => { void f.setNah(false).then(() => f.setRuf(false)); f.gelesen() }}>Aus</button></div>, document.body)}
      {f.einladung && (
        <div data-selbst className="funk-karte" role="alertdialog" aria-label="Einladung zum Stadt-Anruf">
          <p><b>Stadt-Anruf</b><br /><span translate="no">{f.einladung.name}</span> lädt alle ein.</p>
          <div className="mt-2 flex gap-2"><button type="button" onClick={() => f.ablehnen()} className="funk-knopf bg-white/15">Nein</button><button type="button" onClick={() => void f.setRuf(true)} className="funk-knopf bg-emerald-600">Beitreten</button></div>
        </div>
      )}
      {offen && (
        <div data-selbst className="funk-karte" role="group" aria-label="Sprechen">
          <Schalter an={f.nah} warte={f.startet} titel="In der Nähe" text="Alle, die nah bei dir sind, hören dich." tu={() => void f.setNah(!f.nah)} />
          <Schalter an={f.ruf} warte={f.startet} titel="Stadt-Anruf" text={f.ruf ? `${im + 1} dabei` : im ? `${im} dabei, tippe zum Beitreten` : 'Mit allen in der Stadt sprechen.'} tu={() => void f.setRuf(!f.ruf)} />
          <Schalter an={f.hoeren} titel="Andere hören" text="Leute in deiner Nähe, auch wenn du nicht sprichst." tu={() => f.setHoeren(!f.hoeren)} />
          {f.an && <Schalter an={f.mic} warte={f.startet} titel="Mikrofon" text={f.mic ? 'Man kann dich hören.' : 'Du hörst nur zu.'} tu={() => void f.setMic(!f.mic)} />}
          {f.startet && <p className="funk-hinweis">Verbinden …</p>}{f.hinweis && <p className="funk-hinweis text-amber-200">{f.hinweis}</p>}
        </div>
      )}
      {l.length > 0 && (
        <ul className="funk-koepfe" style={{ marginTop: offen || f.einladung ? undefined : 6 + platz }} aria-label="Wer mitspricht">
          {zeig.map((k) => (
            <li key={k.u}><button type="button" onClick={() => (k.ich ? void f.setMic(!f.mic) : f.leise(k.u))} className={`funk-kopf ${k.spricht ? 'funk-spricht' : ''} ${k.verbunden ? '' : 'opacity-50'}`} aria-label={k.ich ? (k.mic ? 'Mein Mikrofon ausschalten' : 'Mein Mikrofon einschalten') : `${k.name} ${k.leise ? 'wieder hören' : 'stumm stellen'}`}>
              <span className="funk-name" translate="no">{k.ich ? 'Du' : k.name}</span><span className="funk-bild"><Avatar name={k.name} avatarId={k.a} colorId={k.c} size={34} />{(!k.mic || k.leise) && <em aria-hidden><Icon n="stumm" size={12} /></em>}</span></button></li>
          ))}
          {l.length > zeig.length && <li className="funk-name">+{l.length - zeig.length}</li>}
        </ul>
      )}
    </>
  )
}
