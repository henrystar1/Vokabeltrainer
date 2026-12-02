import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { buildSkier } from './skiMesh'
import { buildBicycle } from './bicycleMesh'

describe('Ski und Fahrrad ohne Fahrer', () => {
  it('Fahrer liegt in einer eigenen Gruppe, Ski/Rahmen bleiben draußen', () => {
    for (const g of [buildSkier(THREE, '#38bdf8'), buildBicycle(THREE, 'hardtail', '#f97316'), buildBicycle(THREE, 'rennrad', '#fff')]) {
      const rd = g.userData.rider as THREE.Group
      expect(rd).toBeInstanceOf(THREE.Group)
      expect(rd.children.length).toBeGreaterThan(3)
      rd.visible = false
      const lean = g.userData.lean as THREE.Group
      const own = lean.children.filter((c) => c !== rd && (c as THREE.Mesh).isMesh)
      expect(own.length).toBeGreaterThan(5) // Skier: Ski + Schuhe; Rad: Rahmen, Räder
    }
  })
})
