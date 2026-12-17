import { describe, expect, it } from 'vitest'
import { AUTO_CRUISE, autoStep, type Auto } from './autopilot'

const to = { id: 'mond1', name: 'Mond', x: 900, y: 3400, z: 300 }
describe('autopilot', () => {
  it('landet: sinkt bis zum Boden', () => {
    const a: Auto = { t: 'land' }
    expect(autoStep(a, { x: 0, y: 50, z: 0, h: 0 }, 12)).toEqual({ cmd: { fwd: false, left: false, right: false, up: false, down: true }, done: false })
    expect(autoStep(a, { x: 0, y: 12.2, z: 0, h: 0 }, 12).done).toBe(true)
  })
  it('steigt erst auf Reiseflughöhe, bevor er losfliegt', () => {
    const r = autoStep({ t: 'goto', to }, { x: 0, y: 5, z: 0, h: Math.atan2(900, 300) }, 0)
    expect(r.cmd.up).toBe(true)
    expect(r.cmd.fwd).toBe(false)
    expect(autoStep({ t: 'goto', to }, { x: 0, y: AUTO_CRUISE, z: 0, h: Math.atan2(900, 300) }, 0).cmd.fwd).toBe(true)
  })
  it('dreht zum Ziel', () => {
    const r = autoStep({ t: 'goto', to }, { x: 0, y: 500, z: 0, h: 0 }, 0)
    expect(r.cmd.left).toBe(true)
    expect(r.cmd.fwd).toBe(false)
  })
  it('kommt an und setzt auf', () => {
    const above = autoStep({ t: 'goto', to }, { x: 900, y: 3450, z: 300, h: 0 }, 0)
    expect(above.done).toBe(false)
    expect(above.cmd.down).toBe(true)
    expect(autoStep({ t: 'goto', to }, { x: 900, y: 3400.3, z: 300, h: 0 }, 3400).done).toBe(true)
  })
})
