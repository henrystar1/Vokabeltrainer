/** Suche im Showroom: Groß-/Kleinschreibung, Umlaute und Leerzeichen sind egal; jedes Wort muss vorkommen. Treffer am Namensanfang stehen oben. */
export const plain = (s: string) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export function findCars<E extends { name: string }>(list: E[], q: string, extra: (e: E) => string = () => ''): E[] {
  const words = plain(q).split(/\s+/).filter(Boolean); if (!words.length) return []
  const tight = (s: string) => s.replace(/[^a-z0-9]/g, '')
  return list.map((e, i) => { const n = plain(e.name), all = `${n} ${tight(n)} ${plain(extra(e))}`; return { e, i, ok: words.every((w) => all.includes(w) || (!!tight(w) && tight(n).includes(tight(w)))), r: n.startsWith(words[0]) ? 0 : n.includes(words[0]) ? 1 : 2 } }).filter((x) => x.ok).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.e)
}
