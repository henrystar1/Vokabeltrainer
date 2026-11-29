import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import CoinIcon from '../../components/ui/CoinIcon'
import { supabase } from '../../lib/supabaseClient'
import { useAuth } from '../auth/AuthProvider'
import { claimDailyBonus, getWalletFull } from '../../services/koins'
import { totalCoins } from '../../lib/coins'
import { every } from '../../lib/poll'

interface WalletState {
  /** Gespeicherter Hauptteil (bleibt unter 9 Billiarden; für alle Kauf-/Einsatzprüfungen) */
  balance: number
  /** Überlauf-Blöcke (Gesamt = blocks × 4,5 Billiarden + balance) */
  blocks: number
  /** Gesamtguthaben, auch jenseits von 9 Billiarden */
  total: bigint
  /** Lädt das Guthaben neu (nach Kauf, Lernen, Code …). */
  refresh: () => Promise<void>
  setBalance: (n: number, blocks?: number) => void
  /** Hält Guthaben-Änderungen (und die "+N Coins"-Meldung) zurück, z. B. solange ein Glücksspiel noch dreht. */
  hold: () => void
  /** Hebt die Sperre auf und zeigt den Endstand (n) bzw. den zuletzt zurückgehaltenen Wert. */
  release: (n?: number) => void
}

const WalletContext = createContext<WalletState | null>(null)

/** Wie oft das Guthaben zusätzlich zur Live-Verbindung nachgeladen wird. */
const POLL_MS = 600_000
/** Beim Zurückkehren zum Tab wird höchstens so oft nachgeladen. */
const MIN_GAP_MS = 90_000
const cacheKey = (id: string) => `vt-wallet:${id}`
const readCache = (id: string): { balance: number; blocks: number } | null => { try { const raw = localStorage.getItem(cacheKey(id)); if (raw === null) return null; const [b, k] = raw.split('|'); const balance = Number(b), blocks = Number(k ?? 0); return Number.isFinite(balance) && Number.isFinite(blocks) ? { balance, blocks } : null } catch { return null } }
const writeCache = (id: string, n: number, blocks: number) => { try { localStorage.setItem(cacheKey(id), `${n}|${blocks}`) } catch { /* ignorieren */ } }

export function WalletProvider({ children }: { children: ReactNode }) {
  const { user, profileReady, isStaff, blocked } = useAuth()
  const userId = user?.id
  const userIdRef = useRef<string | undefined>(userId)
  userIdRef.current = userId
  const [balance, setBalanceState] = useState(0)
  const [blocks, setBlocksState] = useState(0)
  const blocksRef = useRef(0)
  const [toast, setToast] = useState<{ amount: number; key: number } | null>(null)
  const last = useRef<number | null>(null)
  const holding = useRef(false)
  const pending = useRef<number | null>(null)
  const pendingBlocks = useRef<number | undefined>(undefined)
  const holdTimer = useRef(0)
  const fetchedAt = useRef(0)

  // Einzige Stelle, an der das Guthaben gesetzt wird: zeigt bei einem Plus kurz "+N Coins".
  const setBalance = useCallback((n: number, blocksNew?: number) => {
    if (holding.current) {
      pending.current = n
      if (blocksNew !== undefined) pendingBlocks.current = blocksNew
      return
    }
    const prev = last.current, prevBlocks = blocksRef.current
    const k = blocksNew ?? blocksRef.current
    last.current = n
    blocksRef.current = k
    setBalanceState(n)
    setBlocksState(k)
    if (userIdRef.current) writeCache(userIdRef.current, n, k)
    if (prev !== null) { const delta = totalCoins(n, k) - totalCoins(prev, prevBlocks); if (delta > 0n) setToast({ amount: Number(delta), key: Date.now() }) }
  }, [])

  const release = useCallback((n?: number) => {
    window.clearTimeout(holdTimer.current)
    holding.current = false
    const v = n ?? pending.current, k = pendingBlocks.current
    pending.current = null
    pendingBlocks.current = undefined
    if (v !== null && v !== undefined) setBalance(v, k)
  }, [setBalance])
  const hold = useCallback(() => {
    holding.current = true
    pending.current = null
    // Sicherheitsnetz: nach 20 s wird die Sperre in jedem Fall aufgehoben.
    window.clearTimeout(holdTimer.current)
    holdTimer.current = window.setTimeout(() => release(), 20_000)
  }, [release])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 3500)
    return () => window.clearTimeout(t)
  }, [toast])

  const refresh = useCallback(async () => {
    if (!userId) return
    try {
      const w = await getWalletFull()
      setBalance(w.balance, w.blocks)
    } catch {
      /* Anzeige ist nicht kritisch */
    }
  }, [userId, setBalance])

  useEffect(() => {
    if (!userId) {
      last.current = null
      blocksRef.current = 0
      setBalanceState(0)
      setBlocksState(0)
      return
    }
    // Lokal gemerkter Stand sofort anzeigen (auch ohne Netz); der echte Wert kommt gleich danach
    const cached = readCache(userId)
    if (cached !== null && last.current === null) { last.current = cached.balance; blocksRef.current = cached.blocks; setBalanceState(cached.balance); setBlocksState(cached.blocks) }
    if (!profileReady || blocked) return
    let active = true
    const run = async () => {
      // Mods/Admins bekommen einmal pro Tag ihren Bonus; die Funktion ist idempotent.
      if (isStaff) await claimDailyBonus().catch(() => undefined)
      const b = await getWalletFull().catch(() => null)
      if (b !== null) fetchedAt.current = Date.now()
      if (active && b !== null) setBalance(b.balance, b.blocks)
    }
    void run()

    // Live: Änderungen am eigenen Guthaben kommen sofort (Supabase Realtime) …
    const channel = supabase
      .channel(`wallet-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'koin_wallets', filter: `user_id=eq.${userId}` }, (payload) => {
        const row = payload.new as { balance?: number; blocks?: number } | null
        if (active && row && typeof row.balance === 'number') setBalance(row.balance, typeof row.blocks === 'number' ? row.blocks : undefined)
      })
      .subscribe()

    // … und als Sicherheitsnetz regelmäßig sowie beim Zurückkehren zum Tab.
    const poll = () => {
      if (document.visibilityState !== 'visible' || Date.now() - fetchedAt.current < MIN_GAP_MS || navigator.onLine === false) return
      void getWalletFull().then((b) => { fetchedAt.current = Date.now(); if (active) setBalance(b.balance, b.blocks) }).catch(() => undefined)
    }
    const timer = every(poll, POLL_MS)
    document.addEventListener('visibilitychange', poll)
    return () => {
      active = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', poll)
      void supabase.removeChannel(channel)
    }
  }, [userId, profileReady, isStaff, blocked, setBalance])

  const total = useMemo(() => totalCoins(balance, blocks), [balance, blocks])
  const value = useMemo(() => ({ balance, blocks, total, refresh, setBalance, hold, release }), [balance, blocks, total, refresh, setBalance, hold, release])
  return (
    <WalletContext.Provider value={value}>
      {children}
      {toast && (
        <div key={toast.key} role="status" className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex justify-center px-4">
          <div className="flex animate-rise items-center gap-2 rounded-full border border-amber-300/40 bg-space-800/95 px-5 py-2.5 font-mono text-amber-200 shadow-glow backdrop-blur">
            <CoinIcon size={18} /> +{toast.amount.toLocaleString('de-DE')} Coins
          </div>
        </div>
      )}
    </WalletContext.Provider>
  )
}

export function useWallet(): WalletState {
  const ctx = useContext(WalletContext)
  if (!ctx) throw new Error('useWallet muss innerhalb von WalletProvider verwendet werden.')
  return ctx
}

/** Wie useWallet, aber ohne Fehler außerhalb des Providers (z. B. in Tests): liefert dann null. */
export function useWalletOptional(): WalletState | null {
  return useContext(WalletContext)
}
