import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAsync } from '../../lib/useAsync'
import { lastSeenText } from '../../pages/Presence'
import { getPresence } from '../../services/social'
import { useAuth } from '../auth/AuthProvider'
import { useFunk } from '../gamechat/FunkLeiste'
import { Icon } from '../gamechat/icons'
import { useChat } from '../gamechat/useChat'
import { favLesen, favSetzen, gruppen, mischen, verlaufLesen, type Kontakt, type Verlauf } from './kontaktListe'
import { STUFEN, rufeAn } from './ruf'
import { useStadtLeute } from './telefonNetz'

const mmss = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`
const farbe = (name: string) => { let h = 0; for (const x of name) h = (h * 31 + x.charCodeAt(0)) % 360; return `linear-gradient(170deg,hsl(${h} 32% 66%),hsl(${h} 30% 44%))` }
const Kopf = ({ name, gross }: { name: string; gross?: boolean }) => <span className={`kt-kopf ${gross ? 'kt-kopf-gross' : ''}`} style={{ background: farbe(name) }} aria-hidden>{name.trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('') || '?'}</span>
const wann = (t: number) => { const d = new Date(t), h = new Date(); return d.toDateString() === h.toDateString() ? d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) }

/** Kontakte wie auf einem Handy: Liste von A bis Z, Person antippen, Wichtigkeit wählen, anrufen. Für die Seite „Anrufen“ und das Handy in der Stadt. */
export default function Kontakte({ handy = false }: { handy?: boolean }) {
  const { user, isAdmin } = useAuth(), c = useChat(), stadt = useStadtLeute(), alle = useAsync(getPresence, []), [, tick] = useState(0)
  const [tab, setTab] = useState<'fav' | 'verlauf' | 'alle'>('alle'), [wer, setWer] = useState<string | null>(null), [such, setSuch] = useState(''), [fav, setFav] = useState(favLesen)
  useEffect(() => { const t = window.setInterval(() => tick((x) => x + 1), 2000), n = window.setInterval(() => { if (document.visibilityState === 'visible') alle.reload() }, 60000); return () => { window.clearInterval(t); window.clearInterval(n) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const da = c.people(), key = da.map((p) => p.id + (p.aus ? 1 : 0)).join(), liste = useMemo(() => mischen(da, alle.data ?? [], stadt, user?.id ?? ''),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, alle.data, stadt, user?.id])
  const k = wer ? liste.find((q) => q.id === wer) : undefined, s = such.trim().toLowerCase(), treffer = s ? liste.filter((q) => q.name.toLowerCase().includes(s)) : liste
  const stern = (id: string) => { const l = favSetzen(id); setFav(l) }
  const zeile = (q: Kontakt, extra?: ReactNode) => <li key={q.id}><button type="button" className="kt-zeile" onClick={() => setWer(q.id)}><Kopf name={q.name} /><span className="kt-name"><b translate="no">{q.name}</b><small>{status(q)}</small></span>{extra ?? (q.da && <i className="kt-punkt" aria-label="online" />)}</button></li>
  if (k) return <Karte k={k} handy={handy} admin={isAdmin} fav={fav.includes(k.id)} onStern={() => stern(k.id)} zurueck={() => setWer(null)} />
  const gr = gruppen(treffer), sprung = (b: string) => document.getElementById(`kt-${b}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), favs = liste.filter((q) => fav.includes(q.id)), online = treffer.filter((q) => q.da)
  return (
    <div className={`kt ${handy ? 'kt-handy' : ''}`}>
      <div className="kt-inhalt">
        <h1 className="kt-titel">{tab === 'fav' ? 'Favoriten' : tab === 'verlauf' ? 'Anrufliste' : 'Kontakte'}</h1>
        {tab === 'alle' && <>
          <input className="kt-suche" value={such} onChange={(e) => setSuch(e.target.value)} placeholder="Suchen" aria-label="Kontakt suchen" />
          {handy && c.inStadt && !s && <StadtRuf />}
          {!!online.length && <section><h2 className="kt-kopfzeile">Jetzt online</h2><ul className="kt-liste">{online.map((q) => zeile(q))}</ul></section>}
          {gr.map(([b, l]) => <section key={b} id={`kt-${b}`}><h2 className="kt-kopfzeile">{b}</h2><ul className="kt-liste">{l.map((q) => zeile(q))}</ul></section>)}
          {!treffer.length && <p className="kt-leer">{alle.loading ? 'Kontakte werden geladen …' : s ? 'Niemand gefunden.' : 'Noch keine Kontakte.'}</p>}
        </>}
        {tab === 'fav' && (favs.length ? <ul className="kt-liste">{favs.map((q) => zeile(q))}</ul> : <p className="kt-leer">Öffne einen Kontakt und tippe auf den Stern, dann steht er hier.</p>)}
        {tab === 'verlauf' && <VerlaufListe liste={liste} auf={setWer} />}
      </div>
      {tab === 'alle' && !s && gr.length > 4 && <nav className="kt-index" aria-label="Zum Buchstaben springen">{gr.map(([b]) => <button key={b} type="button" onClick={() => sprung(b)}>{b}</button>)}</nav>}
      <nav className="kt-tabs" aria-label="Telefon">{([['fav', '★', 'Favoriten'], ['verlauf', '🕘', 'Anrufliste'], ['alle', '👤', 'Kontakte']] as const).map(([id, i, t]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}><span aria-hidden>{i}</span>{t}</button>)}</nav>
    </div>
  )
}
const status = (q: Kontakt): string => (q.stadt ? 'in der Stadt' : q.da ? (q.aus ? 'online, Anrufe aus' : 'online') : q.zuletzt ? `zuletzt da ${lastSeenText(q.zuletzt)}` : 'nicht da')

function StadtRuf() {
  const f = useFunk(), im = f.imRuf().length
  return <ul className="kt-liste kt-stadt"><li><button type="button" className="kt-zeile" disabled={f.startet} onClick={() => void f.setRuf(!f.ruf)}><span className="kt-kopf" style={{ background: 'linear-gradient(150deg,#22c55e,#0e7490)' }} aria-hidden>🏙️</span><span className="kt-name"><b>Stadt-Anruf</b><small>{f.ruf ? `Du bist dabei (${im + 1})` : im ? `${im} dabei` : 'mit allen in der Stadt reden'}</small></span><em className={f.ruf ? 'kt-rot' : 'kt-gruen'}>{f.ruf ? 'Verlassen' : im ? 'Beitreten' : 'Starten'}</em></button></li></ul>
}
function VerlaufListe({ liste, auf }: { liste: Kontakt[]; auf: (id: string) => void }) {
  const l: Verlauf[] = verlaufLesen(); if (!l.length) return <p className="kt-leer">Noch keine Anrufe auf diesem Gerät.</p>
  return <ul className="kt-liste">{l.map((v) => <li key={v.at}><button type="button" className="kt-zeile" disabled={!liste.some((q) => q.id === v.id)} onClick={() => auf(v.id)}><Kopf name={v.name} /><span className="kt-name"><b translate="no" className={v.art === 'verpasst' ? 'kt-rot' : ''}>{v.name}</b><small>{v.art === 'raus' ? '↗ angerufen' : v.art === 'rein' ? '↙ hat angerufen' : '↙ verpasst'}</small></span><time>{wann(v.at)}</time></button></li>)}</ul>
}
/** Ein Kontakt: großes Bild, runde Knöpfe, Wichtigkeit, Anrufen */
function Karte({ k, handy, admin, fav, onStern, zurueck }: { k: Kontakt; handy: boolean; admin: boolean; fav: boolean; onStern: () => void; zurueck: () => void }) {
  const c = useChat(), nav = useNavigate(), [w, setW] = useState(0), [info, setInfo] = useState(''), call = c.call?.u === k.id ? c.call : null, andere = !!c.call && !call, laeuft = call && call.phase !== 'klingelt'
  const los = (mic: boolean) => { setInfo(''); void rufeAn(k, w, mic, admin, setInfo) }
  if (laeuft) return (
    <div className={`kt kt-ruf ${handy ? 'kt-handy' : ''}`}><Kopf name={k.name} gross /><h1 translate="no">{k.name}</h1>
      <p role="status" className="tabular-nums">{call.phase === 'ruft' ? (k.da ? 'Es klingelt …' : 'Das Gerät bekommt eine Mitteilung …') : call.phase === 'verbindet' ? 'Verbinden …' : mmss(Date.now() - call.at)}</p>{call.w ? <p className="kt-stufe-jetzt">{STUFEN[call.w].lang}</p> : null}{info && <p className="kt-info">{info}</p>}
      <div className="kt-rufknoepfe"><button type="button" onClick={() => c.toggleMic()} aria-pressed={!call.mic} className={call.mic ? '' : 'an'}><Icon n={call.mic ? 'mikro' : 'stumm'} size={28} /><span>{call.mic ? 'Stumm' : 'Ton an'}</span></button><button type="button" className="kt-auflegen" onClick={() => c.hangup()}><Icon n="hoerer" size={30} /><span>Auflegen</span></button></div></div>
  )
  return (
    <div className={`kt ${handy ? 'kt-handy' : ''}`}><div className="kt-inhalt">
      <header className="kt-oben"><button type="button" onClick={zurueck}><Icon n="zurueck" size={20} /> Kontakte</button><button type="button" onClick={onStern} aria-pressed={fav} aria-label={fav ? 'Aus Favoriten entfernen' : 'Zu Favoriten'}>{fav ? '★' : '☆'}</button></header>
      <div className="kt-person"><Kopf name={k.name} gross /><h1 translate="no">{k.name}</h1><p>{k.da && <i className="kt-punkt" aria-hidden />} {status(k)}</p></div>
      <div className="kt-aktionen">
        <button type="button" disabled={andere} onClick={() => los(false)}><Icon n="ohr" /><span>Nur zuhören</span></button>
        {handy && <button type="button" disabled={!k.da} onClick={() => nav(`/nachrichten/${k.id}`)}><Icon n="chat" /><span>Nachricht</span></button>}
      </div>
      {admin && <fieldset className="kt-stufen"><legend>Wie wichtig ist es?</legend>{STUFEN.map((s, i) => <label key={s.kurz} data-stufe={i}><input type="radio" name="kt-stufe" checked={w === i} onChange={() => setW(i)} /><span>{s.kurz}</span>{w === i && <b aria-hidden>✓</b>}</label>)}</fieldset>}
      <button type="button" className="kt-anrufen" disabled={andere} onClick={() => los(true)}><Icon n="hoerer" size={24} /> {k.name} anrufen</button>
      {andere && <p className="kt-info">Du telefonierst gerade schon.</p>}{info && <p className="kt-info" role="status">{info}</p>}
      {!k.da && <p className="kt-info kt-leise">{k.name} hat die Website gerade zu. Das Gerät bekommt eine Mitteilung, wenn dort Mitteilungen eingeschaltet sind, und du klingelst bis zu anderthalb Minuten.</p>}
      {k.aus && <p className="kt-info kt-leise">Hat Anrufe aus. Bei dir als Admin klingelt es trotzdem.</p>}
    </div></div>
  )
}

