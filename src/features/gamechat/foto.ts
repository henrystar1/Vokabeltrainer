/** Handykamera der Stadt: Aufnahme, Vorschau und kleine Fassung für den Chat. Bilder entstehen nur aus dem Spielbild, nie aus der echten Kamera. */
export const FOTO_MAX = 90_000, FOTO_ABSTAND = 4000
/** Bild eines anderen Geräts prüfen: nur ein kleines JPEG */
export const liesFoto = (x: unknown): string | null => (typeof x === 'string' && x.length <= FOTO_MAX && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(x) ? x : null)
export interface Foto { url: string; blob: Blob; klein: string; name: string; selfie: boolean }
class Fotos {
  offen: Foto | null = null
  /** großes Bild aus dem Chat */
  bild: { src: string; name: string } | null = null
  version = 0
  private subs = new Set<() => void>()
  subscribe = (f: () => void): (() => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  snapshot = (): number => this.version
  private bump(): void { this.version++; for (const f of [...this.subs]) f() }
  /** Direkt nach dem Zeichnen aufrufen (danach ist das Bild der Grafikkarte weg) */
  nimm(c: HTMLCanvasElement, selfie: boolean): void {
    const mach = (max: number): HTMLCanvasElement => { const k = Math.min(1, max / Math.max(c.width, c.height)), q = document.createElement('canvas'); q.width = Math.round(c.width * k); q.height = Math.round(c.height * k); const g = q.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, q.width, q.height); return q }
    const gross = mach(1920), kl = mach(640); let klein = '', g = 0.72; do { klein = kl.toDataURL('image/jpeg', g); g -= 0.12 } while (klein.length > FOTO_MAX * 0.75 && g > 0.2)
    const t = new Date(), z = (n: number) => String(n).padStart(2, '0')
    gross.toBlob((blob) => { if (!blob) return; this.zu(); this.offen = { url: URL.createObjectURL(blob), blob, klein, selfie, name: `stadt-foto-${t.getFullYear()}-${z(t.getMonth() + 1)}-${z(t.getDate())}-${z(t.getHours())}${z(t.getMinutes())}${z(t.getSeconds())}` }; this.bump() }, 'image/jpeg', 0.9)
  }
  zeig(src: string, name: string): void { this.bild = { src, name }; this.bump() }
  zu(): void { if (this.offen) URL.revokeObjectURL(this.offen.url); this.offen = null; this.bild = null; this.bump() }
}
export const fotos = new Fotos()
