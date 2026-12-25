import type { ReactNode } from 'react'
import { MemoryRouter, UNSAFE_LocationContext, UNSAFE_RouteContext } from 'react-router-dom'

/** Eigener Verlauf in einem Fenster: Links darin wechseln nur das Fenster, nicht die Adresse der Website (sonst würde das Spiel beendet). */
export default function NestedRouter({ start, children }: { start: string; children: ReactNode }) {
  return (
    <UNSAFE_LocationContext.Provider value={null as never}>
      <UNSAFE_RouteContext.Provider value={{ outlet: null, matches: [], isDataRoute: false }}>
        <MemoryRouter initialEntries={[start]}>{children}</MemoryRouter>
      </UNSAFE_RouteContext.Provider>
    </UNSAFE_LocationContext.Provider>
  )
}
