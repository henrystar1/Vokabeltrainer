import { useEffect, useRef, useState } from 'react'
import ChipIcon from '../../../components/ui/ChipIcon'
import { errorMessage } from '../../../lib/errors'
import { useAsync } from '../../../lib/useAsync'
import { getAppSettings } from '../../../services/koins'
import { blackjackAction, blackjackCurrent, blackjackStart, gamblingPlay, gamblingRoulette, type BlackjackState, type RouletteBet, type RouletteResult } from '../../../services/play'
import ChipPurse from '../../gambling/ChipPurse'
import ChipsPanel from '../../gambling/ChipsPanel'
import { ChipsProvider, useChips } from '../../gambling/ChipsProvider'
import { TABLE_ROWS, addChip, betKey, colorOf, totalOf } from '../../gambling/roulette'
import { useSkipAnim } from '../../gambling/skipAnim'
import { useLocks } from '../../locks/LocksProvider'
import { GAME_NAME, REEL_MS, SPIN_MS, dealMs, type GameKind } from './casinoPlay'

/** Was der Tisch in der 3D-Welt kann */
export interface TableApi { blackjack: (s: BlackjackState, start: boolean, fast: boolean) => void; roulette: (n: number) => void; stake: (n: number) => void; spin: () => void; stop: (v: number[], fast: boolean) => void; sound: (won: boolean) => void }
const CHIPS = [1, 5, 10, 25, 50, 100, 500, 1000, 5000, 10000, 100000, 1000000]
const nf = (n: number) => n.toLocaleString('de-DE'), short = (n: number) => (n >= 1e6 ? `${n / 1e6} M` : n >= 1000 ? `${n / 1000}T` : String(n))
const RESULT = { blackjack: 'BLACKJACK!', win: 'GEWONNEN!', push: 'UNENTSCHIEDEN', lose: 'GEBER GEWINNT', bust: 'ÜBERKAUFT' } as const
const big = 'min-h-[48px] rounded-xl px-4 text-sm font-black disabled:opacity-40'

/** Spielen im Casino: gleiche Chips, gleiche Regeln und gleicher Server wie im Gambling der Website – die Karten, das Rad und die Walzen laufen auf dem Tisch vor einem. */
export default function CasinoGames(p: { game: GameKind; api: TableApi; onClose: () => void }) {
  const { locked } = useLocks()
  if (locked.has('gambling')) return (
    <div className="absolute inset-x-0 bottom-0 z-40 mx-auto max-w-lg rounded-t-2xl bg-slate-950/90 p-4 text-center text-white" role="dialog" aria-label="Casino"><p className="mb-3 text-sm">Die Tische sind gerade geschlossen. Der Admin hat das Gambling abgeschaltet.</p><button type="button" onClick={p.onClose} className={`${big} bg-amber-300 text-slate-950`}>Aufstehen</button></div>
  )
  return <ChipsProvider><Inner {...p} /></ChipsProvider>
}

function Inner({ game, api, onClose }: { game: GameKind; api: TableApi; onClose: () => void }) {
  const chips = useChips(), settings = useAsync(getAppSettings, []), skip = useSkipAnim()
  const base = settings.data?.gambling_max_bet ?? 200, maxBet = (settings.data?.gambling_all_in ?? 1) !== 0 ? Math.max(base, chips.balance) : base
  const [bet, setBet] = useState(10), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [msg, setMsg] = useState<{ t: string; net: number | null } | null>(null), [buy, setBuy] = useState(false)
  const alive = useRef(true), timers = useRef<number[]>([])
  useEffect(() => { alive.current = true; const l = timers.current; return () => { alive.current = false; l.forEach((t) => window.clearTimeout(t)) } }, [])
  const wait = (ms: number) => new Promise<void>((r) => { timers.current.push(window.setTimeout(r, ms)) })
  const stake = Math.min(Math.max(1, Math.floor(bet)), maxBet), broke = chips.balance < stake
  const show = (t: string, net: number | null) => { setMsg({ t, net }); if (net !== null) api.sound(net > 0) }
  /** gemeinsamer Ablauf: Guthaben festhalten, Server fragen, Vorführung abwarten, dann erst das Ergebnis zeigen */
  const round = async <R extends { balance: number }>(ask: () => Promise<R>, play: (r: R) => number, end: (r: R) => void) => {
    if (busy) return
    setBusy(true); setErr(''); setMsg(null); chips.hold()
    try { const r = await ask(); if (!alive.current) return; const ms = play(r); if (ms > 0) await wait(ms); if (!alive.current) return; chips.release(r.balance); end(r) }
    catch (e) { chips.release(); if (alive.current) { setErr(errorMessage(e)); if (game === 'slots') api.stop([0, 1, 2], true) } }
    finally { if (alive.current) setBusy(false) }
  }

  // Blackjack
  const [bj, setBj] = useState<BlackjackState | null>(null), open = !!bj && !bj.done
  useEffect(() => { if (game !== 'blackjack') return; blackjackCurrent().then((s) => { if (s && alive.current) { setBj(s); api.blackjack(s, true, true) } }).catch(() => undefined) /* offene Runde weiterspielen */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game])
  const bjRun = (ask: () => Promise<BlackjackState>, start: boolean) => { if (start) setBj(null); return round(ask, (s) => { api.blackjack(s, start, skip); return skip ? 0 : dealMs(s, start) }, (s) => { setBj(s); if (s.done && s.result) show(RESULT[s.result], s.payout - s.bet) }) }
  // Roulette
  const [bets, setBets] = useState<RouletteBet[]>([]), [last, setLast] = useState<RouletteResult | null>(null), total = totalOf(bets)
  const place = (b: Pick<RouletteBet, 't' | 'v'>) => { if (busy) return; setMsg(null); setLast(null); setBets((c) => { const n = totalOf(c) + stake > maxBet * 5 ? c : addChip(c, b, stake, maxBet); api.stake(totalOf(n)); return n }) }
  const cell = (b: Pick<RouletteBet, 't' | 'v'>, label: string, cls: string) => { const a = bets.find((x) => betKey(x) === betKey(b))?.a; return <button key={betKey(b)} type="button" disabled={busy} onClick={() => place(b)} className={`relative min-h-[34px] rounded text-xs font-bold text-white ${cls} ${last && b.t === 'straight' && b.v === last.number ? 'ring-2 ring-amber-300' : ''}`}>{label}{a !== undefined && <span className="absolute -right-0.5 -top-1 rounded-full bg-amber-300 px-1 text-[10px] font-black text-slate-950">{short(a)}</span>}</button> }

  const act = 'flex-1 bg-slate-100 text-slate-900'
  return (
    <>
      <ChipPurse />
      <div className="absolute left-1/2 top-3 z-40 flex -translate-x-1/2 items-center gap-2 rounded-2xl bg-slate-950/85 p-1.5 pl-4 text-white shadow-xl">
        <b className="text-sm max-sm:hidden">{GAME_NAME[game]}</b>
        <span className="inline-flex items-center gap-1.5 text-lg font-black tabular-nums text-amber-200" aria-label={`${chips.balance} Chips`}><ChipIcon size={18} /> {nf(chips.balance)}</span>
        <button type="button" onClick={() => setBuy(true)} className="min-h-[44px] rounded-xl bg-white/15 px-3 text-sm font-bold">Chips tauschen</button>
        <button type="button" onClick={onClose} className="min-h-[44px] rounded-xl bg-amber-300 px-3 text-sm font-bold text-slate-950">Aufstehen</button>
      </div>
      {buy && <div className="absolute inset-0 z-50 grid place-items-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-label="Chips tauschen" onClick={() => setBuy(false)}><div className="w-full max-w-lg rounded-2xl border border-amber-300/40 bg-slate-900 p-4 text-white" onClick={(e) => e.stopPropagation()}><ChipsPanel /><button type="button" onClick={() => setBuy(false)} className="mt-3 min-h-[44px] w-full rounded-lg bg-white/10 font-bold">Zurück zum Tisch</button></div></div>}
      {msg && <div key={msg.t + String(msg.net)} className={`cash-pop pointer-events-none absolute top-20 z-40 ${game === 'roulette' ? 'left-3' : 'left-1/2 -translate-x-1/2'} rounded-2xl border border-amber-300/60 bg-slate-950/85 px-6 py-2 text-center text-white`} role="status"><p className="text-xl font-black">{msg.t}</p>{msg.net !== null && <p className={`text-lg font-black tabular-nums ${msg.net > 0 ? 'text-emerald-300' : msg.net < 0 ? 'text-rose-300' : 'text-slate-200'}`}>{msg.net > 0 ? `+${nf(msg.net)} Chips` : msg.net < 0 ? `−${nf(-msg.net)} Chips` : 'Einsatz zurück'}</p>}</div>}
      <section aria-label={GAME_NAME[game]} className="absolute inset-x-0 bottom-0 z-30 mx-auto w-full max-w-2xl space-y-2 rounded-t-2xl border border-amber-300/30 bg-slate-950/85 p-3 text-white">
        {game === 'blackjack' && bj && !busy && <p className="text-center text-sm font-bold">Du: <span className="tabular-nums text-amber-200">{bj.player_total}</span> · Geber: <span className="tabular-nums text-amber-200">{bj.dealer_total}{open ? ' + ?' : ''}</span></p>}
        {game === 'blackjack' && (open || (busy && bj)) ? (
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => void bjRun(() => blackjackAction('hit'), false)} className={`${big} ${act}`}>Karte</button>
            <button type="button" disabled={busy} onClick={() => void bjRun(() => blackjackAction('stand'), false)} className={`${big} ${act}`}>Halten</button>
            <button type="button" disabled={busy || !bj?.can_double || chips.balance < (bj?.bet ?? 0)} onClick={() => void bjRun(() => blackjackAction('double'), false)} className={`${big} ${act}`}>Verdoppeln</button>
          </div>
        ) : <>
          {game === 'roulette' && !busy && <div className="space-y-1">
            <div className="grid grid-cols-[30px_1fr] gap-1">{cell({ t: 'straight', v: 0 }, '0', 'bg-green-700')}<div className="space-y-1">{TABLE_ROWS.map((row, i) => <div key={i} className="grid grid-cols-[repeat(12,minmax(0,1fr))] gap-1">{row.map((n) => cell({ t: 'straight', v: n }, String(n), colorOf(n) === 'red' ? 'bg-red-700' : 'bg-gray-800'))}</div>)}</div></div>
            <div className="grid grid-cols-9 gap-1 max-sm:grid-cols-5">{cell({ t: 'red' }, 'Rot', 'bg-red-700')}{cell({ t: 'black' }, 'Schwarz', 'bg-gray-800')}{cell({ t: 'even' }, 'Gerade', 'bg-emerald-800')}{cell({ t: 'odd' }, 'Ungerade', 'bg-emerald-800')}{cell({ t: 'low' }, '1–18', 'bg-emerald-800')}{cell({ t: 'high' }, '19–36', 'bg-emerald-800')}{[1, 2, 3].map((d) => cell({ t: 'dozen', v: d }, `${d}. Dutz.`, 'bg-emerald-800'))}</div>
          </div>}
          <div className="flex items-center gap-1.5 overflow-x-auto py-1" role="radiogroup" aria-label="Einsatz">
            {CHIPS.filter((c) => c <= maxBet).map((c) => <button key={c} type="button" role="radio" aria-checked={bet === c} disabled={busy} onClick={() => { setBet(c); if (game === 'blackjack') api.stake(c) }} className={`h-11 min-w-[44px] shrink-0 rounded-full border-4 border-dashed px-1 text-xs font-black ${bet === c ? 'border-amber-100 bg-amber-500 text-slate-950' : 'border-white/40 bg-slate-700'}`}>{short(c)}</button>)}
          </div>
          <div className="flex gap-2">
            {game === 'roulette' && <button type="button" disabled={busy || !bets.length} onClick={() => { setBets([]); setLast(null); api.stake(0) }} className={`${big} bg-white/15`}>Löschen</button>}
            {game === 'blackjack' && <button type="button" disabled={busy || broke} onClick={() => void bjRun(() => blackjackStart(stake), true)} className={`${big} flex-1 bg-amber-300 text-slate-950`}>{busy ? 'Karten kommen …' : `Austeilen · ${nf(stake)} Chips`}</button>}
            {game === 'slots' && <button type="button" disabled={busy || broke} onClick={() => { if (!skip) api.spin(); void round(() => gamblingPlay(stake), (r) => { api.stop(r.reels, skip); return skip ? 0 : REEL_MS[2] + 300 }, (r) => show(r.mult <= 0 ? 'Leider nichts' : r.reels[0] === 6 ? 'JACKPOT!' : 'GEWONNEN!', r.payout - r.bet)) }} className={`${big} flex-1 bg-amber-300 text-slate-950`}>{busy ? 'Läuft …' : `Drehen · ${nf(stake)} Chips`}</button>}
            {game === 'roulette' && <button type="button" disabled={busy || !bets.length || chips.balance < total} onClick={() => { setLast(null); void round(() => gamblingRoulette(bets), (r) => { api.roulette(r.number); return skip ? 0 : SPIN_MS + 250 }, (r) => { setLast(r); show(`${r.number} ${{ red: 'Rot', black: 'Schwarz', green: 'Grün' }[r.color]}`, r.payout - r.bet) }) }} className={`${big} flex-1 bg-amber-300 text-slate-950`}>{busy ? 'Nichts geht mehr …' : bets.length ? `Drehen · ${nf(total)} Chips` : 'Tippe Felder an, um zu setzen'}</button>}
          </div>
        </>}
        {(broke && !open && !busy) && <p className="text-center text-xs text-amber-200">Dafür fehlen dir Chips. Oben kannst du welche tauschen.</p>}
        {err && <p className="text-center text-sm font-semibold text-rose-300" role="alert">{err}</p>}
      </section>
    </>
  )
}
