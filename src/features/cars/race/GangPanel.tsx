import { useEffect, useState } from 'react'
import { FARBEN, NAME_MAX } from './gang'
import type { GangStand } from './gangSys'
export interface GangApi { stand: () => GangStand; gruende: (name: string, farbe: string) => string | null; verlasse: () => void; lade: (id: string) => void; antwort: (ja: boolean) => void; weg: () => void }
/** Gang gründen, Leute einladen, Weg zur Hütte */
export default function GangPanel({ api, online, zu }: { api: GangApi; online: boolean; zu: () => void }) {
  const [s, setS] = useState(api.stand), [name, setName] = useState(''), [farbe, setFarbe] = useState(FARBEN[0].f), [fehler, setFehler] = useState(''), [sicher, setSicher] = useState(false)
  useEffect(() => { const t = window.setInterval(() => setS(api.stand()), 700); return () => window.clearInterval(t) }, [api])
  const neu = () => setS(api.stand()), g = s.gang
  return (
    <div className="absolute inset-0 z-[58] grid place-items-center bg-black/45 p-3" role="dialog" aria-modal="true" aria-label="Gang" onPointerDown={(e) => { if (e.target === e.currentTarget) zu() }}>
      <div className="max-h-full w-[min(94vw,460px)] overflow-y-auto rounded-2xl border border-white/15 bg-slate-950/95 p-5 text-white shadow-2xl" onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') zu() }}>
        <div className="flex items-center justify-between gap-3"><h2 className="flex min-w-0 items-center gap-3 text-xl font-black">{g && <span className="h-6 w-6 shrink-0 rounded-md" style={{ background: g.farbe }} aria-hidden />}<span className="truncate" translate="no">{g ? g.name : 'Deine Gang'}</span></h2><button type="button" autoFocus onClick={zu} className="min-h-[44px] rounded-xl bg-white/10 px-4 font-bold">Schließen</button></div>
        {s.anfrage && <div className="mt-4 rounded-xl bg-amber-500/15 p-4" role="alert"><p><b translate="no">{s.anfrage.von}</b> lädt dich in die Gang <b translate="no">{s.anfrage.gang.name}</b> ein.{g ? ' Deine jetzige Gang verlässt du damit.' : ''}</p><div className="mt-3 flex gap-2"><button type="button" onClick={() => { api.antwort(true); neu() }} className="min-h-[48px] flex-1 rounded-xl bg-emerald-600 font-bold">Beitreten</button><button type="button" onClick={() => { api.antwort(false); neu() }} className="min-h-[48px] flex-1 rounded-xl bg-white/10 font-bold">Ablehnen</button></div></div>}
        {!online ? <p className="mt-4 text-slate-300">Gangs gehen nur, wenn du online bist.</p> : !g ? (
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); const f = api.gruende(name, farbe); setFehler(f ?? ''); neu() }}>
            <p className="text-slate-300">Gründe eine Gang, lade Freunde ein und verteidigt zusammen eure Holzhütte vor der Stadt gegen Angriffe.</p>
            <label className="block font-bold">Name<input value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} className="mt-1 min-h-[48px] w-full rounded-xl border border-white/20 bg-black/40 px-4 text-base font-normal" autoComplete="off" /></label>
            <fieldset><legend className="font-bold">Farbe</legend><div className="mt-2 grid grid-cols-8 gap-2">{FARBEN.map((f) => <button key={f.f} type="button" aria-label={f.name} aria-pressed={farbe === f.f} onClick={() => setFarbe(f.f)} className={`aspect-square min-h-[40px] rounded-lg ${farbe === f.f ? 'outline outline-[3px] outline-offset-2 outline-white' : ''}`} style={{ background: f.f }} />)}</div></fieldset>
            {fehler && <p role="alert" className="text-rose-300">{fehler}</p>}
            <button type="submit" className="min-h-[52px] w-full rounded-xl bg-emerald-600 text-lg font-black">Gang gründen</button>
          </form>
        ) : <>
          <p className="mt-3 text-slate-300">Eure Hütte: <b className="text-white">{s.huette}</b>. Am Tisch startet ihr Welle {s.welle}{s.laeuft ? ' (läuft gerade)' : ` mit ${s.gegner} Gegnern`}. Je mehr von euch online sind, desto mehr kommen.</p>
          <button type="button" onClick={() => { api.weg(); zu() }} className="mt-3 min-h-[48px] w-full rounded-xl bg-sky-600 font-bold">Weg zur Hütte zeigen</button>
          <h3 className="mt-5 font-bold">Dabei ({s.leute.length})</h3>
          <ul className="mt-2 divide-y divide-white/10">{s.leute.map((l) => <li key={l.id} className="flex min-h-[44px] items-center justify-between"><span translate="no">{l.name}{l.ich ? ' (du)' : ''}</span><span className="text-sm text-slate-400">{l.liegt ? 'verletzt' : l.chef ? 'Chef' : ''}</span></li>)}</ul>
          <h3 className="mt-5 font-bold">Einladen</h3>
          {s.einladbar.length ? <ul className="mt-2 divide-y divide-white/10">{s.einladbar.map((l) => <li key={l.id} className="flex min-h-[52px] items-center justify-between gap-3"><span className="min-w-0 truncate"><span translate="no">{l.name}</span>{l.gang && <span className="text-sm text-slate-400"> bei {l.gang}</span>}</span><button type="button" disabled={l.gefragt} onClick={() => { api.lade(l.id); neu() }} className="min-h-[44px] shrink-0 rounded-xl bg-emerald-600 px-4 font-bold disabled:bg-white/10">{l.gefragt ? 'Gefragt' : 'Einladen'}</button></li>)}</ul> : <p className="mt-1 text-slate-400">Gerade ist niemand sonst in der Stadt.</p>}
          <button type="button" onClick={() => { if (!sicher) { setSicher(true); return } api.verlasse(); setSicher(false); neu() }} className="mt-5 min-h-[44px] w-full rounded-xl bg-white/5 font-bold text-rose-300">{sicher ? 'Wirklich verlassen?' : 'Gang verlassen'}</button>
        </>}
      </div>
    </div>
  )
}
