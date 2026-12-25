import { useEffect, useMemo, useRef, useState } from 'react'
import AccentBar, { accentsFor } from '../../components/ui/AccentBar'
import { errorMessage } from '../../lib/errors'
import { useAsync } from '../../lib/useAsync'
import { listBooks } from '../../services/books'
import { getAppSettings, getWallet } from '../../services/koins'
import { addRepeatAnswers, getLearningPool, submitSession } from '../../services/learning'
import { submitChoice } from '../../services/play'
import type { PoolVocab } from '../../types'
import { sfx } from '../cars/race/sfx'
import { useFocusMode } from '../koins/focusMode'
import { useWallet } from '../koins/WalletProvider'
import { isAnswerCorrect } from '../learning/answer'
import { buildLearningQuestions, buildSprintQuestions, type Question } from '../learning/questions'
import { LearningSession } from '../learning/session'
import { activeDirections, normalizeQuestionCount } from '../settings/rules'
import { useSettings } from '../settings/SettingsProvider'
import { BOSSES, comboText, hitPower, optionsFor, starsFor, type Boss } from './boss'

type Mode = 'tippen' | 'wahl'
interface Run { mode: Mode; boss: Boss; qs: Question[]; pool: PoolVocab[]; bookId: string; lang: string; session: LearningSession; levels: Record<string, number>; at: Date; /** verändert den Lernstand */ level: boolean }
interface End { right: number; total: number; best: number; wrong: Array<{ q: Question; given: string }>; coins: number; up: number; error: string }

/** Eigene Monster, gezeichnet aus einfachen Formen */
function Monster({ b, className = '' }: { b: Boss; className?: string }) {
  const eye = (x: number, y: number, r: number) => <g key={x}><circle cx={x} cy={y} r={r} fill="#fff" /><circle cx={x + r * 0.15} cy={y + r * 0.15} r={r * 0.5} fill="#111827" /><circle cx={x - r * 0.1} cy={y - r * 0.15} r={r * 0.16} fill="#fff" /></g>, g = `m-${b.kind}`
  return (
    <svg viewBox="0 0 200 180" className={className} role="img" aria-label={b.name}>
      <defs><radialGradient id={g} cx="38%" cy="28%" r="85%"><stop offset="0" stopColor={b.a} /><stop offset="1" stopColor={b.b} /></radialGradient></defs>
      <ellipse cx="100" cy="170" rx="66" ry="8" fill="#0006" />
      {b.kind === 'schleim' && <><path d="M30 166C18 96 52 40 100 40s84 56 70 126c-8 8-16-6-26 0s-18 4-26-2-20 6-30 0-18 6-28 2-18 6-30 0Z" fill={`url(#${g})`} /><path d="M58 74c8-14 20-20 32-21" stroke="#fff9" strokeWidth="8" strokeLinecap="round" fill="none" />{eye(78, 96, 15)}{eye(124, 96, 15)}<path d="M72 128q28 22 56 0" stroke="#052e16" strokeWidth="7" strokeLinecap="round" fill="none" /></>}
      {b.kind === 'auge' && <>{[[44, 60], [70, 34], [130, 34], [156, 60]].map(([x, y]) => <path key={x} d={`M100 96L${x} ${y}`} stroke={b.b} strokeWidth="9" strokeLinecap="round" />)}{[[44, 60], [70, 34], [130, 34], [156, 60]].map(([x, y]) => eye(x, y, 10))}<circle cx="100" cy="104" r="58" fill={`url(#${g})`} />{eye(100, 98, 32)}<path d="M66 140l10 12 10-10 12 12 12-12 10 10 10-12" fill="#fff" stroke="#3b0764" strokeWidth="3" /></>}
      {b.kind === 'robo' && <><path d="M100 14v26" stroke={b.b} strokeWidth="6" /><circle cx="100" cy="13" r="8" fill="#f43f5e" /><rect x="42" y="40" width="116" height="86" rx="18" fill={`url(#${g})`} stroke="#0f172a" strokeWidth="4" /><rect x="56" y="58" width="88" height="34" rx="10" fill="#0b1220" />{[80, 120].map((x) => <rect key={x} x={x - 11} y="68" width="22" height="13" rx="4" fill="#22d3ee" />)}<path d="M66 108h68" stroke="#0f172a" strokeWidth="8" strokeDasharray="8 5" /><rect x="64" y="130" width="72" height="28" rx="8" fill={b.b} />{[26, 174].map((x) => <rect key={x} x={x - 10} y="70" width="20" height="52" rx="10" fill={b.b} />)}{[78, 122].map((x) => <rect key={x} x={x - 9} y="156" width="18" height="14" rx="5" fill="#0f172a" />)}</>}
      {b.kind === 'geist' && <><path d="M40 164V92a60 60 0 0 1 120 0v72l-20-16-20 16-20-16-20 16-20-16Z" fill={`url(#${g})`} opacity=".93" />{eye(80, 88, 13)}{eye(122, 88, 13)}<ellipse cx="101" cy="124" rx="16" ry="20" fill="#082f49" /></>}
      {b.kind === 'drache' && <>{[-1, 1].map((s) => <path key={s} d={`M${100 + s * 40} 92L${100 + s * 94} 44 ${100 + s * 82} 98 ${100 + s * 90} 124Z`} fill={b.b} />)}{[-1, 1].map((s) => <path key={s} d={`M${100 + s * 26} 50L${100 + s * 44} 12 ${100 + s * 50} 58Z`} fill="#fde68a" />)}<ellipse cx="100" cy="108" rx="58" ry="58" fill={`url(#${g})`} /><ellipse cx="100" cy="130" rx="34" ry="30" fill="#fed7aa" />{eye(76, 88, 14)}{eye(124, 88, 14)}<circle cx="90" cy="118" r="4" fill="#7c2d12" /><circle cx="110" cy="118" r="4" fill="#7c2d12" /><path d="M76 138l8 9 8-7 8 9 8-9 8 7 8-9" fill="#fff" stroke="#7c2d12" strokeWidth="3" /></>}
    </svg>
  )
}

/** Boss-Kampf: Lernen als Spiel. Jede richtige Antwort trifft das Monster. Mit Tippen zählt es wie eine normale Lernrunde (Lernstand, Punkte, Coins), mit Auswählen wie Multiple Choice. */
export default function BossFight() {
  const { settings } = useSettings(), wallet = useWallet(), books = useAsync(listBooks, [])
  const [bookId, setBookId] = useState(''), [mode, setMode] = useState<Mode>('tippen'), [n, setN] = useState(10), [run, setRun] = useState<Run | null>(null), [end, setEnd] = useState<End | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [free, setFree] = useState(false)
  const pick = useRef(Math.floor(Math.random() * BOSSES.length))
  const start = async (anyway = false) => {
    setBusy(true); setErr(''); setFree(false)
    try {
      const dirs = activeDirections(settings), count = normalizeQuestionCount(n, dirs.length === 2), pool = await getLearningPool(bookId ? null : settings.learn_language, bookId || null), rules = await getAppSettings().catch(() => ({}) as Record<string, number>), level = mode === 'tippen' && !anyway
      const qs = level ? buildLearningQuestions(pool, { directions: dirs, questionCount: count, gapMinutes: [rules.learn_gap_l1 ?? 0, rules.learn_gap_l2 ?? 0, rules.learn_gap_l3 ?? 0, rules.learn_gap_l4 ?? 0] }) : buildSprintQuestions(pool, count)
      if (!qs.length) { setErr(pool.length ? 'Gerade ist nichts fällig. Du kannst trotzdem üben, das ändert deinen Lernstand nicht.' : 'Hier sind noch keine Vokabeln aktiv. Schalte unter „Bücher“ welche frei.'); setFree(pool.length > 0); return }
      pick.current = (pick.current + 1) % BOSSES.length; setEnd(null)
      setRun({ mode, boss: BOSSES[pick.current], qs, pool, bookId, lang: bookId ? books.data?.find((b) => b.id === bookId)?.language ?? settings.learn_language : settings.learn_language, session: new LearningSession(dirs), levels: Object.fromEntries(pool.map((v) => [v.vocabulary_id, v.level])), at: new Date(), level })
    } catch (e) { setErr(errorMessage(e)) } finally { setBusy(false) }
  }
  const finish = async (r: Run, x: Omit<End, 'coins' | 'up' | 'error'>) => {
    let coins = 0, up = 0, error = ''; const before = wallet.balance
    try {
      if (r.mode === 'wahl') coins = (await submitChoice(x.right, x.total)).coins
      else {
        const upd = r.level ? r.session.levelUpdates(r.levels) : {}; up = Object.entries(upd).filter(([id, l]) => l > (r.levels[id] ?? 1)).length
        if (r.level) { const id = await submitSession({ bookId: r.bookId || null, mode: 'learn', affectsLevel: true, startedAt: r.at, answers: r.session.mainAnswers(), levelUpdates: upd }), rep = r.session.repeatAnswers(); if (id && rep.length) await addRepeatAnswers(id, rep).catch(() => undefined) }
      }
      const b = await getWallet().catch(() => null); if (b !== null) { wallet.setBalance(b); coins = Math.max(coins, b - before) }
    } catch (e) { error = errorMessage(e) }
    setEnd({ ...x, coins, up, error }); setRun(null)
  }
  if (run) return <Fight key={run.at.getTime()} run={run} caseSensitive={settings.case_sensitive} again={settings.repeat_until_correct} onEnd={(x) => finish(run, x)} onQuit={() => setRun(null)} />
  if (end) { const st = starsFor(end.right, end.total); return (
    <div className="mx-auto max-w-2xl space-y-5 text-center">
      <p className="hub-icon mx-auto !text-7xl" aria-hidden>🏆</p><h1 className="text-4xl font-black">Boss besiegt!</h1>
      <p className="text-5xl" role="img" aria-label={`${st} von 3 Sternen`}>{[1, 2, 3].map((i) => <span key={i} className={i <= st ? '' : 'opacity-20 grayscale'}>⭐</span>)}</p>
      <div className="grid grid-cols-3 gap-3">{[[`${end.right} / ${end.total}`, 'richtig'], [String(end.best), 'beste Serie'], [`+${end.coins}`, 'Coins']].map(([a, b]) => <div key={b} className="hub-place"><p className="text-2xl font-black tabular-nums">{a}</p><p className="text-xs text-white/70">{b}</p></div>)}</div>
      {end.up > 0 && <p className="font-bold text-emerald-300">{end.up} {end.up === 1 ? 'Vokabel ist' : 'Vokabeln sind'} aufgestiegen.</p>}
      {end.error && <p className="font-bold text-rose-300" role="alert">Die Runde konnte nicht gespeichert werden: {end.error}</p>}
      {end.wrong.length > 0 && <div className="hub-place text-left"><p className="mb-2 font-black">Das merkst du dir noch:</p><ul className="space-y-1 text-sm">{end.wrong.map((w, i) => <li key={i}><b>{w.q.prompt}</b> = {w.q.accepted.join(' / ')}</li>)}</ul></div>}
      <div className="flex flex-wrap justify-center gap-3"><button type="button" onClick={() => void start()} disabled={busy} className="hub-big !min-h-[60px] !flex-row !items-center px-8 text-xl font-black">Nächster Boss</button><button type="button" onClick={() => setEnd(null)} className="hub-btn">Buch wechseln</button></div>
      {err && <p className="font-semibold text-amber-200" role="alert">{err}</p>}
    </div>) }
  const list = [{ id: '', name: 'Alle Bücher', sub: 'Alles gemischt', pct: null as number | null }, ...(books.data ?? []).map((b) => ({ id: b.id, name: b.name, sub: `${b.active_count} Vokabeln`, pct: b.mastery_percent as number | null }))]
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
      <div className="boss-pick hub-place relative flex flex-col items-center justify-center overflow-hidden text-center">
        <Monster b={BOSSES[(pick.current + 1) % BOSSES.length]} className="boss-idle h-44 sm:h-60" />
        <div><h1 className="mt-2 text-3xl font-black">{BOSSES[(pick.current + 1) % BOSSES.length].name}</h1>
        <p className="mx-auto mt-1 max-w-sm text-sm text-white/80">Jede richtige Vokabel trifft das Monster. Je länger deine Serie, desto härter schlägst du zu.</p></div>
      </div>
      <div className="space-y-4">
        <section aria-label="Buch wählen"><h2 className="mb-2 font-black">1. Womit kämpfst du?</h2>
          <div className="grid max-h-60 gap-2 overflow-y-auto p-1 sm:grid-cols-2" role="radiogroup" aria-label="Buch">{list.map((b) => <button key={b.id || 'alle'} type="button" role="radio" aria-checked={bookId === b.id} onClick={() => setBookId(b.id)} className={`hub-card !block text-left ${bookId === b.id ? 'ring-2 ring-white' : ''}`}><b className="block truncate">{b.id ? '📘' : '📚'} {b.name}</b><span className="text-xs text-white/70">{b.sub}</span>{b.pct !== null && <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-white/15"><span className="block h-full bg-white" style={{ width: `${Math.min(100, b.pct)}%` }} /></span>}</button>)}</div>
          {books.error && <p className="mt-2 text-sm text-rose-300">{books.error}</p>}</section>
        <section aria-label="Kampfart"><h2 className="mb-2 font-black">2. Wie?</h2><div className="grid grid-cols-2 gap-2">{([['tippen', '⌨️ Tippen', 'Zählt für Lernstand und Coins'], ['wahl', '👆 Auswählen', 'Leichter, wenige Coins']] as const).map(([k, a, b]) => <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)} className={`hub-card !block text-left ${mode === k ? 'ring-2 ring-white' : ''}`}><b className="block">{a}</b><span className="text-xs text-white/70">{b}</span></button>)}</div></section>
        <div className="flex items-center gap-2"><h2 className="font-black">3. Fragen:</h2>{[10, 20, 30].map((k) => <button key={k} type="button" aria-pressed={n === k} onClick={() => setN(k)} className={`hub-btn ${n === k ? 'ring-2 ring-white' : ''}`}>{k}</button>)}</div>
        <button type="button" onClick={() => void start()} disabled={busy} className="hub-big w-full !min-h-[72px] !flex-row !items-center !justify-center text-2xl font-black disabled:opacity-60">{busy ? 'Boss wacht auf …' : '⚔️ Kampf starten'}</button>
        {err && <div className="space-y-2" role="alert"><p className="font-semibold text-amber-200">{err}</p>{free && <button type="button" onClick={() => void start(true)} className="hub-btn">Trotzdem üben</button>}</div>}
      </div>
    </div>
  )
}

function Fight({ run, caseSensitive, again, onEnd, onQuit }: { run: Run; caseSensitive: boolean; again: boolean; onEnd: (x: Omit<End, 'coins' | 'up' | 'error'>) => Promise<void>; onQuit: () => void }) {
  const [list, setList] = useState(run.qs), [i, setI] = useState(0), [val, setVal] = useState(''), [res, setRes] = useState<{ ok: boolean; given: string; nice?: boolean } | null>(null), [combo, setCombo] = useState(0), [fx, setFx] = useState(0), [quit, setQuit] = useState(false), [saving, setSaving] = useState(false), [forgiven, setForgiven] = useState(0)
  const st = useRef({ right: 0, best: 0, wrong: [] as End['wrong'], hp: run.qs.length }), box = useRef<HTMLInputElement>(null), q = list[i], total = run.qs.length, main = i < total, busy = useRef(false)
  useFocusMode(true)
  const opts = useMemo(() => (run.mode === 'wahl' && q ? optionsFor(q, run.pool) : null), [q, run])
  useEffect(() => { box.current?.focus({ preventScroll: true }) }, [i])
  useEffect(() => { const g = (e: BeforeUnloadEvent) => e.preventDefault(); window.addEventListener('beforeunload', g); return () => window.removeEventListener('beforeunload', g) }, [])
  const dead = st.current.hp <= 0
  const next = async () => {
    if (busy.current) return
    if (i + 1 >= list.length) { busy.current = true; setSaving(true); await onEnd({ right: st.current.right, total, best: st.current.best, wrong: st.current.wrong }); return }
    setRes(null); setVal(''); setI(i + 1)
  }
  const answer = (given: string) => {
    if (res || !given.trim() || !q) return
    const ok = isAnswerCorrect(given, q.accepted, caseSensitive), s = st.current
    if (main) run.session.recordMain(q.vocabularyId, q.direction, ok, given); else run.session.recordRepeat(q.vocabularyId, q.direction, ok, given)
    if (ok) { const c = combo + 1; setCombo(c); s.best = Math.max(s.best, c); if (main) s.right++; s.hp--; sfx(c >= 5 ? 'pick' : 'punch') }
    else { setCombo(0); sfx('jam'); if (main) s.wrong.push({ q, given }); if (again) setList((l) => [...l, q]); else s.hp-- }
    setFx((n) => n + 1); setRes({ ok, given })
    if (ok) window.setTimeout(() => advance.current(), s.hp <= 0 ? 1300 : 720)
  }
  const advance = useRef<() => void>(() => undefined); advance.current = () => { void next() }
  /** „Hab ich gewusst“ bei Tippfehlern, höchstens dreimal je Runde – wie beim normalen Lernen */
  const forgive = () => { if (!res || res.ok || !main || forgiven >= 3) return; const s = st.current; run.session.recordMain(q.vocabularyId, q.direction, true, res.given); s.right++; s.wrong.pop(); if (again) { setList((l) => l.slice(0, -1)); s.hp-- } setForgiven(forgiven + 1); setRes({ ok: true, given: res.given, nice: true }); window.setTimeout(() => advance.current(), 700) }
  if (!q) return null
  const hp = Math.max(0, st.current.hp), acc = accentsFor(run.lang)
  return (
    <div className={`mx-auto flex max-w-3xl flex-col gap-4 ${res && !res.ok ? 'boss-shake' : ''}`} key={res && !res.ok ? `s${fx}` : 's'}>
      <div className="flex items-center gap-3">
        <b className="min-w-0 truncate text-lg">{run.boss.name}</b>
        <div className="h-5 flex-1 overflow-hidden rounded-full border-2 border-white/50 bg-black/50" role="progressbar" aria-label="Leben des Bosses" aria-valuemin={0} aria-valuemax={total} aria-valuenow={hp}><div className="h-full rounded-full bg-gradient-to-r from-rose-600 via-orange-400 to-yellow-300 transition-[width] duration-300" style={{ width: `${(hp / total) * 100}%` }} /></div>
        <span className="text-sm font-bold tabular-nums">{Math.min(i + 1, list.length)}/{list.length}</span>
        <button type="button" onClick={() => setQuit(true)} aria-label="Kampf abbrechen" className="hub-btn">✕</button>
      </div>
      <div className="boss-stage relative flex h-40 items-end justify-center sm:h-56">
        <div key={fx} className={`h-full ${dead ? 'boss-dead' : res ? (res.ok ? 'boss-hit' : 'boss-atk') : ''}`}><Monster b={run.boss} className={`h-full ${dead || res ? '' : 'boss-idle'}`} /></div>
        {res?.ok && <span key={`n${fx}`} className="boss-num pointer-events-none absolute left-1/2 top-1/3 text-5xl font-black text-yellow-300 [text-shadow:0_3px_0_#7c2d12]">−{hitPower(combo)}</span>}
        {combo > 1 && <span className="absolute right-0 top-0 text-right"><b className="block text-4xl font-black text-orange-300 [text-shadow:0_0_18px_#f97316]">×{combo}</b><span className="text-xs font-black">{comboText(combo)}</span></span>}
      </div>
      <div key={i} className="boss-card hub-place !p-5 text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-white/60">{q.direction === 'forward' ? 'Deutsch → Fremdsprache' : 'Fremdsprache → Deutsch'}{main ? '' : ' · noch einmal'}</p>
        <p className="my-2 break-words text-3xl font-black sm:text-5xl">{q.prompt}</p>
        {opts ? <div className="mt-4 grid gap-2 sm:grid-cols-2">{opts.map((o) => { const right = !!res && q.accepted.includes(o), bad = !!res && !res.ok && res.given === o; return <button key={o} type="button" disabled={!!res} onClick={() => answer(o)} className={`min-h-[60px] rounded-2xl border-2 px-3 text-lg font-bold transition ${right ? 'border-emerald-300 bg-emerald-600' : bad ? 'border-rose-300 bg-rose-700' : 'border-white/20 bg-black/35 hover:bg-white/15'}`}>{o}</button> })}</div>
          : <form onSubmit={(e) => { e.preventDefault(); if (res && !res.ok) void next(); else answer(val) }} className="mt-4 space-y-2">
            <div className="flex gap-2"><input ref={box} value={val} onChange={(e) => setVal(e.target.value)} readOnly={!!res} aria-label="Deine Antwort" autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} placeholder="Antwort eintippen" className={`min-h-[60px] min-w-0 flex-1 rounded-2xl border-2 bg-black/45 px-4 text-center text-2xl font-bold outline-none ${res ? (res.ok ? 'border-emerald-300' : 'border-rose-400') : 'border-white/30 focus:border-white'}`} />{!res && <button type="submit" aria-label="Zuschlagen" className="hub-big !min-h-[60px] !flex-row !items-center px-5 text-2xl">⚔️</button>}</div>
            {acc && <AccentBar lang={acc} />}
          </form>}
        {res && !res.ok && <div className="mt-4 space-y-3" role="status"><p className="text-lg">Richtig ist: <b className="text-emerald-300">{q.accepted.join(' / ')}</b></p><div className="flex flex-wrap justify-center gap-2"><button type="button" autoFocus onClick={() => void next()} className="hub-btn !bg-white !text-slate-950">Weiter</button>{main && run.mode === 'tippen' && forgiven < 3 && <button type="button" onClick={forgive} className="hub-btn">Hab ich gewusst</button>}</div></div>}
        {res?.ok && <p className="mt-3 font-black text-emerald-300" role="status">{dead ? 'Letzter Treffer!' : res.nice ? 'Okay, zählt!' : 'Treffer!'}</p>}
        {saving && <p className="mt-2 text-sm">Wird gespeichert …</p>}
      </div>
      {quit && <div className="hub-place flex flex-wrap items-center justify-between gap-3" role="alertdialog" aria-label="Kampf abbrechen?"><p className="font-bold">Kampf abbrechen? Die Runde wird dann nicht gespeichert.</p><div className="flex gap-2"><button type="button" onClick={() => setQuit(false)} className="hub-btn">Weiterkämpfen</button><button type="button" onClick={onQuit} className="hub-btn hub-x">Abbrechen</button></div></div>}
    </div>
  )
}
