import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { buildIndexes, getLearningPool, isAnswerCorrect, listBooks, makeQuestion, type Question } from '../../vocabApi'
import { errorMessage } from '../../../lib/errors'
import type { BookSummary, PoolVocab } from '../../../types'

/** Klassenzimmer in der Schule: Vokabeln aus den eigenen Büchern üben, ohne die Lobby zu verlassen. Reines Üben (kein Server-Fortschritt). */
export default function SchoolLearn({ room, onClose }: { room: string; onClose: () => void }) {
  const [books, setBooks] = useState<BookSummary[] | null>(null)
  const [bookId, setBookId] = useState<string | 'all' | null>(null)
  const [pool, setPool] = useState<PoolVocab[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [q, setQ] = useState<Question | null>(null)
  const [val, setVal] = useState('')
  const [fb, setFb] = useState<{ ok: boolean; text: string } | null>(null)
  const [score, setScore] = useState({ ok: 0, n: 0 })
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  useEffect(() => { let off = false; listBooks().then((b) => { if (!off) setBooks(b) }).catch((e) => { if (!off) setErr(errorMessage(e)) }); return () => { off = true } }, [])
  useEffect(() => {
    if (!bookId) return
    let off = false; setPool(null); setQ(null)
    getLearningPool(null, bookId === 'all' ? null : bookId).then((p) => { if (!off) setPool(p) }).catch((e) => { if (!off) setErr(errorMessage(e)) })
    return () => { off = true }
  }, [bookId])
  const idx = useMemo(() => (pool ? buildIndexes(pool) : null), [pool])
  const next = () => {
    if (!pool || !idx || pool.length === 0) return
    const v = pool[Math.floor(Math.random() * pool.length)]
    setQ(makeQuestion(v, Math.random() < 0.5 ? 'forward' : 'backward', idx)); setVal(''); setFb(null); window.setTimeout(() => input.current?.focus(), 30)
  }
  useEffect(() => { if (pool && !q) next() }, [pool]) // eslint-disable-line react-hooks/exhaustive-deps
  const submit = () => {
    if (!q) return
    if (fb) { next(); return }
    if (!val.trim()) return
    const ok = isAnswerCorrect(val, q.accepted, false)
    setScore((s) => ({ ok: s.ok + (ok ? 1 : 0), n: s.n + 1 }))
    setFb(ok ? { ok: true, text: 'Richtig!' } : { ok: false, text: `Falsch – richtig: ${q.accepted.join(' / ')}` })
  }
  return createPortal(
    <div className="fixed inset-0 z-[90] flex flex-col overflow-auto bg-slate-900 p-4 text-white sm:p-8" role="dialog" aria-label="Klassenzimmer">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">📚 {room}</h2>
          <button type="button" onClick={onClose} className="min-h-[44px] rounded-lg bg-rose-600 px-4 text-sm font-semibold">Abbrechen</button>
        </div>
        {err && <p className="text-sm text-red-300">{err}</p>}
        {!bookId && (
          <div className="space-y-1.5">
            <p className="text-xs text-slate-300">Welches Buch möchtest du lernen?</p>
            {!books && !err && <p className="text-sm">Lade Bücher …</p>}
            {books && books.length === 0 && <p className="text-sm">Du hast noch keine Bücher.</p>}
            {books && books.length > 0 && <button type="button" onClick={() => setBookId('all')} className="min-h-[44px] w-full rounded-lg bg-indigo-600 px-3 text-left text-sm font-semibold">Alle Bücher</button>}
            {books?.map((b) => <button key={b.id} type="button" onClick={() => setBookId(b.id)} className="min-h-[44px] w-full rounded-lg bg-white/10 px-3 text-left text-sm">{b.name} <span className="text-xs text-slate-300">· {b.vocab_count} Vokabeln</span></button>)}
          </div>
        )}
        {bookId && !q && !err && <p className="text-sm">{pool && pool.length === 0 ? 'In diesem Buch gibt es nichts zu lernen.' : 'Lade Vokabeln …'}</p>}
        {bookId && q && (
          <div className="space-y-2">
            <p className="text-xs text-slate-300">Richtig: {score.ok} von {score.n}</p>
            <p className="rounded-lg bg-white/10 p-3 text-center text-2xl font-bold sm:text-3xl">{q.prompt}</p>
            <input ref={input} value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') submit() }} readOnly={!!fb} autoCapitalize="off" autoCorrect="off" className="min-h-[56px] w-full rounded-lg bg-slate-800 px-3 text-xl text-white" aria-label="Antwort" />
            {fb && <p className={`text-sm font-semibold ${fb.ok ? 'text-emerald-300' : 'text-red-300'}`}>{fb.text}</p>}
            <div className="flex gap-2">
              <button type="button" onClick={submit} className="min-h-[44px] flex-1 rounded-lg bg-indigo-600 text-sm font-semibold">{fb ? 'Weiter' : 'Prüfen'}</button>
              <button type="button" onClick={() => { setBookId(null); setPool(null); setQ(null); setScore({ ok: 0, n: 0 }) }} className="min-h-[44px] rounded-lg bg-white/15 px-3 text-sm">Anderes Buch</button>
            </div>
          </div>
        )}
      </div>
    </div>,
    (document.fullscreenElement as HTMLElement | null) ?? document.body,
  )
}
