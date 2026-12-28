import { expect, it } from 'vitest'
import * as THREE from 'three'
import { anzugUhr, uhrVon } from './anzugUhr'
import { addIronSuit, suitReady } from './ironSuit'
it('Anzug bleibt fertig angezogen, wenn die Figur neu gebaut wird (Waffe, Jagd)', () => {
  const a = new THREE.Group(); a.add(new THREE.Group()); addIronSuit(THREE, a); (a.userData.suit as { t0: number }).t0 -= 9000
  const b = new THREE.Group(); b.add(new THREE.Group()); addIronSuit(THREE, b); expect(suitReady(b)).toBe(false); anzugUhr(uhrVon(a), b); expect(suitReady(b)).toBe(true)
  const c = new THREE.Group(); c.add(new THREE.Group()); addIronSuit(THREE, c); anzugUhr({}, c); expect(suitReady(c)).toBe(false)
})
