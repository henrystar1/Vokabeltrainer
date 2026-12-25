import { createContext, useContext } from 'react'

/** true in den Fenstern der Stadt: Dort darf die Stadt nicht ein zweites Mal starten. */
export const InWorld = createContext(false)
export const useInWorld = (): boolean => useContext(InWorld)
