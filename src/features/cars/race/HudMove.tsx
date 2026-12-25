import { useRef, type ReactNode } from 'react'
import { clampPos, type HudLayout } from './hudLayout'

/**
 * Bedienelement, das im Verschiebe-Modus mit Finger/Maus an eine andere Stelle gezogen werden kann.
 * Ohne gespeicherte Position gelten die Klassen (className) des Elements.
 */
export default function Movable({ id, label, edit, layout, onMove, className, children }: {
  id: string; label: string; edit: boolean; layout: HudLayout; onMove: (id: string, x: number, y: number) => void; className: string; children: ReactNode
}) {
  const el = useRef<HTMLDivElement>(null)
  const grab = useRef<{ dx: number; dy: number } | null>(null)
  const p = layout[id]
  const style = p ? { left: `${p.x}%`, top: `${p.y}%`, right: 'auto', bottom: 'auto', transform: 'none', maxHeight: `${Math.max(10, 100 - p.y)}%`, maxWidth: `${Math.max(10, 100 - p.x)}%`, overflowY: 'auto' as const } : undefined
  const place = (cx: number, cy: number) => {
    const me = el.current, par = me?.offsetParent as HTMLElement | null, g = grab.current
    if (!me || !par || !g) return
    const pr = par.getBoundingClientRect(), mr = me.getBoundingClientRect()
    const c = clampPos(((cx - g.dx - pr.left) / pr.width) * 100, ((cy - g.dy - pr.top) / pr.height) * 100, (mr.width / pr.width) * 100, (mr.height / pr.height) * 100)
    onMove(id, c.x, c.y)
  }
  return (
    <div ref={el} data-hud className={className} style={edit ? { ...style, minWidth: 84, minHeight: 56 } : style}>
      {children}
      {edit && (
        <div role="button" aria-label={`${label} verschieben`} tabIndex={0}
          className="pointer-events-auto absolute inset-0 z-50 flex cursor-move touch-none select-none items-center justify-center rounded-2xl border-2 border-dashed border-amber-300 bg-amber-300/25 text-center text-xs font-black text-amber-100 [text-shadow:0_1px_3px_#000]"
          onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); const r = el.current!.getBoundingClientRect(); grab.current = { dx: e.clientX - r.left, dy: e.clientY - r.top } }}
          onPointerMove={(e) => { if (grab.current) place(e.clientX, e.clientY) }}
          onPointerUp={() => { grab.current = null }} onPointerCancel={() => { grab.current = null }}
          onKeyDown={(e) => { const s = e.shiftKey ? 5 : 1, me = el.current, par = me?.offsetParent as HTMLElement | null; if (!me || !par) return
            const pr = par.getBoundingClientRect(), mr = me.getBoundingClientRect(), x = ((mr.left - pr.left) / pr.width) * 100, y = ((mr.top - pr.top) / pr.height) * 100
            const d = e.key === 'ArrowLeft' ? [-s, 0] : e.key === 'ArrowRight' ? [s, 0] : e.key === 'ArrowUp' ? [0, -s] : e.key === 'ArrowDown' ? [0, s] : null
            if (!d) return; e.preventDefault(); const c = clampPos(x + d[0], y + d[1], (mr.width / pr.width) * 100, (mr.height / pr.height) * 100); onMove(id, c.x, c.y) }}>
          ✥ {label}
        </div>
      )}
    </div>
  )
}
