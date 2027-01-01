import { useAuth } from '../auth/AuthProvider'
import type { Person } from '../gamechat/store'
import { rufeAn } from './ruf'

/** Direkt anrufen, ohne den Kontakt zu öffnen (aus einem Gespräch heraus) */
export function useRufen(sag: (t: string) => void = () => undefined): (p: Person, mic: boolean) => void {
  const { isAdmin } = useAuth()
  return (p, mic) => void rufeAn({ ...p, da: true }, 0, mic, isAdmin, sag)
}
