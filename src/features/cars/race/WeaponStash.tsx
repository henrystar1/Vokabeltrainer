import { useState } from 'react'
import { MAX_GUNS, toggleCarry, type Carry } from './carry'
import { GUNS, type GunKind } from './guns'

/** Waffenversteck unter dem eigenen Bett (oder Schließfach im Waffenladen): links am Körper, rechts versteckt */
export default function WeaponStash({ carry, onCarry, place, onSleep, onClose }: { carry: Carry; onCarry: (c: Carry) => void; place: 'bett' | 'fach'; onSleep?: () => void; onClose: () => void }) {
  const [msg, setMsg] = useState(''), hid = carry.known.filter((k) => !carry.on.includes(k)), where = place === 'bett' ? 'unter dem Bett' : 'im Schließfach'
  const move = (k: GunKind) => { const n = toggleCarry(carry, k); if (n) { onCarry(n); setMsg('') } else setMsg(`Du trägst schon ${MAX_GUNS} Waffen. Leg erst eine weg.`) }
  const row = (k: GunKind, on: boolean) => (
    <button key={k} type="button" onClick={() => move(k)} aria-label={`${GUNS[k].name} ${on ? `${where} verstecken` : 'mitnehmen'}`} className={`flex min-h-[56px] w-full items-center gap-3 rounded-xl border p-2 text-left transition active:scale-95 ${on ? 'border-orange-300/50 bg-orange-400/15 hover:bg-orange-400/25' : 'border-white/10 bg-black/35 hover:bg-white/10'}`}>
      <span className="text-2xl" aria-hidden>{GUNS[k].icon}</span><b className="min-w-0 flex-1 text-sm">{GUNS[k].name}</b><span className="text-xs font-bold text-slate-300">{on ? 'weglegen →' : '← nehmen'}</span>
    </button>
  )
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-black/60 p-3" role="dialog" aria-label="Waffenversteck">
      <div className="max-h-full w-full max-w-2xl overflow-auto rounded-2xl border border-orange-400/60 bg-gradient-to-b from-slate-900 to-stone-950 p-4 text-white shadow-2xl">
        <div className="mb-3 flex items-center gap-2"><h2 className="flex-1 text-lg font-black text-orange-300">{place === 'bett' ? 'Dein Bett' : 'Dein Schließfach'}</h2>
          {onSleep && <button type="button" onClick={onSleep} className="min-h-[44px] rounded-lg bg-indigo-500 px-4 text-sm font-bold">Schlafen</button>}
          <button type="button" onClick={onClose} className="min-h-[44px] rounded-lg bg-white/10 px-3 text-sm font-bold">Schließen</button></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <section><h3 className="mb-2 text-sm font-bold">Du trägst ({carry.on.length} von {MAX_GUNS})</h3><div className="grid gap-2">{carry.on.map((k) => row(k, true))}{Array.from({ length: MAX_GUNS - carry.on.length }, (_, i) => <div key={i} className="grid min-h-[56px] place-items-center rounded-xl border border-dashed border-white/20 text-xs text-slate-400">Platz frei</div>)}</div></section>
          <section><h3 className="mb-2 text-sm font-bold">{place === 'bett' ? 'Unter dem Bett' : 'Im Fach'} ({hid.length})</h3><div className="grid gap-2">{hid.map((k) => row(k, false))}{!hid.length && <p className="rounded-xl bg-black/35 p-3 text-xs text-slate-300">{carry.known.length ? 'Hier liegt gerade nichts.' : 'Du hast noch keine eigene Schusswaffe. Es gibt sie im Waffenladen (W auf der Karte).'}</p>}</div></section>
        </div>
        {msg && <p className="mt-3 text-sm font-bold text-amber-200" role="status">{msg}</p>}
      </div>
    </div>
  )
}
