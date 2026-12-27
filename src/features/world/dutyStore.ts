import { useSyncExternalStore } from 'react'
export type Duty = '' | 'p' | 'm' | 'f'
/** Dienst in der Stadt, damit das Handy ihn zeigen und umstellen kann. `set` fehlt, solange man nicht in der Stadt ist. */
let state: { cur: Duty; job: string; set?: (d: Duty) => void } = { cur: '', job: '' }
const subs = new Set<() => void>()
export const setDutyState = (p: Partial<typeof state>): void => { state = { ...state, ...p }; for (const f of [...subs]) f() }
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }, snap = () => state
export const useDuty = () => useSyncExternalStore(sub, snap, snap)
