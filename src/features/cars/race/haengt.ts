import type * as T from 'three'
let mat: T.SpriteMaterial | null = null
/** Kleines Schild über jemandem, dessen Spiel gerade nicht antwortet: Er bleibt stehen, statt zu verschwinden. */
export function haengtMarke(THREE: typeof T, g: T.Object3D, an: boolean): void {
  let s = g.userData.haengt as T.Sprite | undefined; if (!s && !an) return
  if (!s) {
    if (!mat) { const c = document.createElement('canvas'); c.width = 384; c.height = 72; const x = c.getContext('2d')!; x.fillStyle = 'rgba(15,23,42,.82)'; x.beginPath(); x.roundRect(2, 2, 380, 68, 34); x.fill(); x.fillStyle = '#fde68a'; x.font = '700 34px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Spiel hängt kurz …', 192, 38); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; mat = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }) }
    s = new THREE.Sprite(mat); s.scale.set(2.1, 0.4, 1); s.position.y = g.userData.wk ? 2.85 : 3.1; g.userData.haengt = s; g.add(s)
  }
  s.visible = an
}
