/** Winkel auf −π…π bringen. Ohne Schleife: Ein kaputter Wert (unendlich oder riesig) darf das Spiel nie einfrieren. */
export const rund = (a: number): number => { if (a >= -Math.PI && a <= Math.PI) return a; if (!Number.isFinite(a)) return 0; const v = a - Math.PI * 2 * Math.round(a / (Math.PI * 2)); return Math.abs(v) <= Math.PI + 1e-6 ? v : 0 }
