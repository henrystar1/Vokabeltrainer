import { createContext, useContext } from 'react'

/** Wohin Fenster per Portal gehängt werden: normal an <body>, im Handy der Stadt an dessen Bildschirm */
export const PortalHost = createContext<HTMLElement | null>(null)
export const usePortalHost = (): HTMLElement => useContext(PortalHost) ?? document.body
