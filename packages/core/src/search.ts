import type { IndexRow } from './catalog.ts'

export const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'dj')

const folded = new WeakMap<IndexRow, string>()
const haystack = (row: IndexRow) => {
  let h = folded.get(row)
  if (h === undefined) folded.set(row, (h = fold(`${row[1]} ${row[2]} ${row[0]}`)))
  return h
}

export interface SearchOptions {
  category?: string
  onSale?: boolean
  limit?: number
}

/** Every word must match (name, brand or barcode). Names that start with the query rank first. */
export function search(index: IndexRow[], query: string, opts: SearchOptions = {}): IndexRow[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  const out: [IndexRow, number][] = []
  for (const row of index) {
    if (opts.category && row[3] !== opts.category) continue
    if (opts.onSale && !row[7]) continue
    if (words.length) {
      const h = haystack(row)
      if (!words.every((w) => h.includes(w))) continue
    }
    const starts = words.length && fold(row[1]).startsWith(words[0]) ? 1 : 0
    out.push([row, starts * 100 + row[6]])
  }
  out.sort((a, b) => b[1] - a[1])
  return out.slice(0, opts.limit ?? 60).map((x) => x[0])
}
