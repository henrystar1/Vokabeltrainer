import { useMemo, useState } from 'react'
import { Gift } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import RewardReveal, { type Reward } from '../components/ui/RewardReveal'
import { ErrorBox, Spinner } from '../components/ui/States'
import { useAuth } from '../features/auth/AuthProvider'
import { useWallet } from '../features/koins/WalletProvider'
import { doorOrder, rewardEmoji, toReveal } from '../features/advent/doors'
import { errorMessage } from '../lib/errors'
import { useAsync } from '../lib/useAsync'
import { adventOpen, adventStatus, type AdventReward } from '../services/tasks'

/** Adventskalender: Jeden Tag lässt sich nur das richtige Türchen öffnen. */
export default function AdventPage() {
  const { refreshProfile } = useAuth()
  const wallet = useWallet()
  const st = useAsync(adventStatus, [])
  const [reveal, setReveal] = useState<{ day: number; rewards: Reward[] } | null>(null)
  const [wrong, setWrong] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const order = useMemo(() => doorOrder(st.data?.year ?? new Date().getFullYear()), [st.data?.year])

  if (st.loading) return <Spinner />
  if (st.error || !st.data) return <ErrorBox message={st.error ?? 'Der Kalender konnte nicht geladen werden.'} />
  const data = st.data
  const opened = new Map<number, AdventReward[]>(data.opened.map((o) => [o.day, o.rewards]))

  async function press(day: number) {
    if (busy) return
    setError(null)
    if (opened.has(day)) return
    if (data.state !== 'active' || day > data.today) {
      setWrong(day)
      window.setTimeout(() => setWrong(null), 900)
      return
    }
    setBusy(true)
    try {
      const r = await adventOpen(day)
      setReveal({ day, rewards: toReveal(r.rewards) })
      await Promise.all([st.reload(), refreshProfile(), wallet.refresh()])
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const hint =
    data.state === 'before' ? 'Der Adventskalender öffnet am 1. Dezember. Dann kannst du jeden Tag ein Türchen öffnen.'
    : data.state === 'over' ? 'Der Adventskalender ist für dieses Jahr vorbei. Frohe Weihnachten!'
    : opened.has(data.today) ? `Türchen ${data.today} hast du heute schon geöffnet. Bis morgen!`
    : `Heute ist Türchen ${data.today} dran. Finde die ${data.today} und drück drauf! Verpasste Türchen bis dahin kannst du auch noch öffnen.`

  const nOpen = data.opened.length
  const ORN = ['🎄', '⭐', '🔔', '🎁', '🕯️', '❄️']
  const TONE = ['from-red-700 to-red-900', 'from-emerald-700 to-emerald-950', 'from-amber-700 to-amber-900']
  const flakes = Array.from({ length: 22 }, (_, i) => ({ left: (i * 47) % 100, delay: (i * 0.9) % 9, dur: 7 + ((i * 13) % 7), size: 4 + ((i * 5) % 6) }))
  const bulbs = ['#ef4444', '#facc15', '#22c55e', '#38bdf8', '#f472b6']

  return (
    <div className="space-y-5">
      <style>{`
        @keyframes advent-no{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
        @keyframes advent-glow{0%,100%{box-shadow:0 0 0 0 rgba(250,204,21,.0),0 4px 10px rgba(0,0,0,.4)}50%{box-shadow:0 0 24px 5px rgba(250,204,21,.6),0 4px 10px rgba(0,0,0,.4)}}
        @keyframes advent-snow{0%{transform:translateY(-12px) translateX(0);opacity:0}10%{opacity:.9}100%{transform:translateY(520px) translateX(24px);opacity:0}}
        @keyframes advent-twinkle{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(.8)}}
        .advent-leaf{transform-origin:left center;transition:transform .8s cubic-bezier(.3,.7,.2,1)}
        @media (prefers-reduced-motion:reduce){.advent-flake,.advent-bulb{animation:none!important}.advent-leaf{transition:none}}
      `}</style>
      <PageHeader eyebrow="Jeden Tag ein Türchen: Verkleidungen, Coins, Punkte und Plus-Tage" title="Adventskalender" />
      <div className="relative overflow-hidden rounded-3xl border border-amber-200/20 bg-gradient-to-b from-[#0b1f3a] via-[#10273f] to-[#1b2b2a] p-3 shadow-2xl sm:p-5">
        {/* Lichterkette */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-between px-2" aria-hidden>
          {Array.from({ length: 18 }, (_, i) => <span key={i} className="advent-bulb mt-1 block h-2.5 w-2.5 rounded-full" style={{ background: bulbs[i % 5], boxShadow: `0 0 8px 2px ${bulbs[i % 5]}`, animation: `advent-twinkle ${1.6 + (i % 4) * 0.4}s ${(i % 5) * 0.3}s infinite`, marginTop: i % 2 ? 8 : 2 }} />)}
        </div>
        {/* Schneefall */}
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {flakes.map((f, i) => <span key={i} className="advent-flake absolute -top-3 rounded-full bg-white/80" style={{ left: `${f.left}%`, width: f.size, height: f.size, animation: `advent-snow ${f.dur}s ${f.delay}s linear infinite` }} />)}
        </div>
        <div className="relative space-y-4 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-200">
            <p className="flex items-center gap-2"><Gift size={18} className="text-red-300" aria-hidden /> {hint}</p>
            <p className="rounded-full bg-black/30 px-3 py-1 text-xs font-bold text-amber-200">{nOpen} von 24 geöffnet</p>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-black/30" role="progressbar" aria-valuemin={0} aria-valuemax={24} aria-valuenow={nOpen} aria-label="Geöffnete Türchen"><div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-red-400 transition-all" style={{ width: `${(nOpen / 24) * 100}%` }} /></div>
          {error && <ErrorBox message={error} />}
          <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6 sm:gap-3.5" style={{ perspective: 900 }}>
            {order.map((day) => {
              const got = opened.get(day)
              const today = data.state === 'active' && day === data.today && !got
              const late = data.state === 'active' && day < data.today && !got
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => void press(day)}
                  aria-label={got ? `Türchen ${day}, geöffnet` : today ? `Türchen ${day}, heute dran` : late ? `Türchen ${day}, verpasst, jetzt öffnen` : `Türchen ${day}`}
                  className="group relative aspect-square min-h-[64px] rounded-lg border-2 border-amber-900/70 bg-gradient-to-br from-amber-100 via-amber-200 to-amber-300 p-[3px] shadow-lg outline-none transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-amber-300"
                  style={wrong === day ? { animation: 'advent-no .4s' } : today || late ? { animation: 'advent-glow 2s infinite' } : undefined}
                >
                  {/* Dahinter: warmes Licht mit der Belohnung */}
                  <span className="absolute inset-[3px] flex items-center justify-center rounded-md bg-gradient-to-b from-amber-200 via-amber-300 to-orange-400 text-2xl" aria-hidden>{got ? rewardEmoji(got) : '✨'}</span>
                  {/* Tür: schwingt auf */}
                  <span className={`advent-leaf absolute inset-[3px] flex flex-col items-center justify-center rounded-md border border-black/20 bg-gradient-to-br ${TONE[day % 3]} text-white shadow-inner`} style={{ transform: got ? 'rotateY(-78deg)' : 'rotateY(0deg)', backfaceVisibility: 'hidden' }}>
                    <span className="pointer-events-none absolute inset-1 rounded border border-amber-200/40" aria-hidden />
                    <span className="absolute left-1 top-0.5 text-[11px] leading-none opacity-90" aria-hidden>{ORN[day % 6]}</span>
                    <span className="font-serif text-2xl font-black text-amber-200 sm:text-3xl" style={{ textShadow: '0 2px 0 rgba(0,0,0,.45), 0 0 10px rgba(253,230,138,.5)' }}>{day}</span>
                    <span className="absolute right-1.5 top-1/2 h-1.5 w-1.5 rounded-full bg-amber-200 shadow" aria-hidden />
                    {today && <span className="absolute -bottom-1 rounded-full bg-amber-300 px-1.5 text-[9px] font-black uppercase text-amber-950">heute</span>}
                  </span>
                  {got && <span className="absolute left-1.5 top-0.5 text-[10px] font-bold text-amber-950/70">{day}</span>}
                </button>
              )
            })}
          </div>
          {wrong !== null && <p className="text-sm text-amber-300">Dieses Türchen ist noch nicht dran{data.state === 'active' ? `. Offen sind die Türchen 1 bis ${data.today}.` : '.'}</p>}
        </div>
      </div>
      {reveal && <RewardReveal title={`Türchen ${reveal.day}`} rewards={reveal.rewards} onClose={() => setReveal(null)} />}
    </div>
  )
}
