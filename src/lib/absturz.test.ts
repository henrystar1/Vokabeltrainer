import { describe, expect, it } from 'vitest'
import { darfNeuLaden, istLadefehler, schuetzeDom } from './absturz'
describe('Schutz vor weißen Seiten', () => {
  it('erkennt fehlende Dateien und lädt nicht in einer Schleife neu', () => {
    for (const t of ['Failed to fetch dynamically imported module: https://x/a.js', 'Importing a module script failed.', 'error loading dynamically imported module', 'Unable to preload CSS for /a.css']) expect(istLadefehler(new TypeError(t))).toBe(true)
    expect(istLadefehler(new Error('x is undefined'))).toBe(false); expect(istLadefehler(null)).toBe(false)
    const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } }; expect(darfNeuLaden(1e6, s)).toBe(true); expect(darfNeuLaden(1e6 + 5000, s)).toBe(false); expect(darfNeuLaden(1e6 + 70000, s)).toBe(true)
  })
  it('hält es aus, wenn ein Übersetzer den Text verschoben hat', () => {
    // kleiner Ersatz für die Seite, wirft wie der Browser
    class N { parentNode: N | null = null; k: N[] = []; contains(q: N): boolean { return q === this || this.k.some((x) => x.contains(q)) }
      removeChild(c: N) { const i = this.k.indexOf(c); if (i < 0) throw new Error('NotFoundError'); this.k.splice(i, 1); c.parentNode = null; return c }
      insertBefore(n: N, r: N | null) { const i = r ? this.k.indexOf(r) : this.k.length; if (i < 0) throw new Error('NotFoundError'); this.k.splice(i, 0, n); n.parentNode = this; return n } }
    const p = new N(), t = new N(), f = new N(), neu = new N(); p.insertBefore(f, null); f.insertBefore(t, null); expect(() => p.removeChild(t)).toThrow(); expect(() => p.insertBefore(neu, t)).toThrow()
    schuetzeDom(N.prototype as unknown as typeof Node.prototype); p.insertBefore(neu, t); expect(p.k).toEqual([neu, f]); p.removeChild(t); expect(f.k).toHaveLength(0); expect(() => p.removeChild(t)).not.toThrow()
  })
})
