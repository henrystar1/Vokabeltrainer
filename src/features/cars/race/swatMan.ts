import { makeGunModel } from './gunMesh'
import type * as T from 'three'
import { makeHuman } from './humanMesh'

type THREE = typeof T

/** SWAT-Mann: schwarze Einsatzkleidung, Helm, Plattenträger und Pistole im Anschlag */
export function makeSwatMan(THREE: THREE): T.Group {
  const m = makeHuman(THREE, { shirt: '#171b20', outfit: 'swat', seed: Math.floor(Math.random() * 60) })
  const arm = m.userData.armR as T.Group; arm.add(makeGunModel(THREE, 'pistol')); m.userData.gunned = true
  return m
}

/** Schlagstock in die rechte Hand eines Laufmodells (Polizist, Dieb mit Schlagstock) */
export function addBaton(THREE: THREE, m: T.Group): void {
  if (m.userData.bt) return
  const el = m.userData.elbowR as T.Group | undefined, arm = el ?? (m.userData.armR as T.Group | undefined), up = el ? 0.29 : 0
  if (!arm) return
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 8), new THREE.MeshStandardMaterial({ color: 0x0b0f17, roughness: 0.4, metalness: 0.5 }))
  stick.rotation.x = Math.PI / 2; stick.position.set(0, -0.58 + up, 0.28)
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.16, 8), new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.8 }))
  grip.rotation.x = Math.PI / 2; grip.position.set(0, -0.58 + up, 0.02)
  arm.add(stick, grip); m.userData.bt = 1; m.userData.btMeshes = [stick, grip]
}

/** Sanitäter: rote Einsatzjacke mit Reflexstreifen */
export const makeMedic = (THREE: THREE): T.Group => makeHuman(THREE, { shirt: '#b4231c', outfit: 'medic', seed: Math.floor(Math.random() * 60) })
