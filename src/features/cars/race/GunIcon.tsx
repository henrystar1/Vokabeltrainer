const URLS = import.meta.glob<string>('./icons/*.webp', { eager: true, import: 'default', query: '?url' })
/** Bild der Waffe, wie sie im Spiel aussieht (aus den 3D-Modellen gezeichnet); ohne Bild das übergebene Zeichen */
export const gunIcon = (id: string): string | null => URLS[`./icons/${id}.webp`] ?? null
export default function GunIcon({ id, alt, className = '' }: { id: string; alt?: string; className?: string }) {
  const u = gunIcon(id)
  return u ? <img src={u} alt="" aria-hidden draggable={false} className={`pointer-events-none object-contain ${className}`} /> : <span aria-hidden className={`grid place-items-center text-2xl leading-none ${className}`}>{alt}</span>
}
