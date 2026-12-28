import { expect, it } from 'vitest'
import { imSchrank } from './schrank'
it('Im Waffenschrank liegt Abgelegtes und Eigenes, aber nichts, was man trägt oder die Polizei hat', () => {
  const l = imSchrank({ traegt: (k) => k === 'rifle', eigen: ['pistol', 'rifle', 'sniper'], weg: ['sniper'], abgelegt: ['rocket', 'rifle'] }); expect([...l].sort()).toEqual(['pistol', 'rocket'])
})
