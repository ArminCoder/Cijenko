import { parse } from 'csv-parse/sync'
import type { PriceRow } from './types.ts'

// Retailers publish the same columns, but spelling differs between files:
// Latin or Cyrillic, "-" or "–", with or without diacritics, other column order.
// So columns are found by their normalised name, never by position.

const CYRILLIC: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  ђ: 'dj',
  е: 'e',
  ж: 'z',
  з: 'z',
  и: 'i',
  ј: 'j',
  к: 'k',
  л: 'l',
  љ: 'lj',
  м: 'm',
  н: 'n',
  њ: 'nj',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  ћ: 'c',
  у: 'u',
  ф: 'f',
  х: 'h',
  ц: 'c',
  ч: 'c',
  џ: 'dz',
  ш: 's',
}

export function normaliseKey(s: string): string {
  return s
    .toLowerCase()
    .replace(/[а-џ]/g, (ch) => CYRILLIC[ch] ?? ch)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'dj')
    .replace(/[\s\-–—_./]+/g, ' ')
    .trim()
}

type Field = keyof Omit<PriceRow, 'chain' | 'kind'> | 'kind'

// Checked in order; first match wins. "naziv kategorije" must be tested before
// "kategorija" and "naziv proizvoda" before "naziv trgovca".
const COLUMNS: [Field, (k: string) => boolean][] = [
  ['categoryName', (k) => k.startsWith('naziv kategorije')],
  ['categoryCode', (k) => k === 'kategorija' || k === 'sifra kategorije'],
  ['name', (k) => k.startsWith('naziv proizvoda') || k === 'naziv artikla'],
  ['format', (k) => k.startsWith('naziv trgovca')],
  ['brand', (k) => k.startsWith('robna marka') || k === 'brend'],
  ['barcode', (k) => k.startsWith('barkod') || k === 'ean' || k === 'gtin'],
  ['unit', (k) => k.startsWith('jedinica mere') || k.startsWith('jedinica mjere')],
  ['date', (k) => k.startsWith('datum cenovnika') || k.startsWith('datum cjenovnika')],
  ['regular', (k) => k.startsWith('redovna cena') || k.startsWith('redovna cijena') || k === 'maloprodajna cena'],
  ['sale', (k) => k.startsWith('snizena cena') || k.startsWith('snizena cijena') || k.startsWith('akcijska cena')],
  ['saleFrom', (k) => k.startsWith('datum pocetka')],
  ['saleTo', (k) => k.startsWith('datum kraja') || k.startsWith('datum zavrsetka')],
  ['vat', (k) => k.startsWith('stopa pdv') || k === 'pdv'],
  ['kind', (k) => k.startsWith('vrsta cenovnika') || k.startsWith('vrsta cjenovnika') || k === 'tip cenovnika'],
]

const REQUIRED: Field[] = ['barcode', 'name', 'regular']

export function mapHeader(header: string[]): Partial<Record<Field, number>> {
  const map: Partial<Record<Field, number>> = {}
  header.forEach((h, i) => {
    const k = normaliseKey(h)
    for (const [field, test] of COLUMNS) {
      if (map[field] === undefined && test(k)) {
        map[field] = i
        break
      }
    }
  })
  return map
}

/** "1.234,56" / "1234,56" / "1234.56" / " " -> number | null */
export function parseNumber(raw: string | undefined): number | null {
  if (raw == null) return null
  let s = raw.trim().replace(/\s/g, '')
  if (!s) return null
  if (s.includes(',') && s.includes('.')) {
    s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
  } else if (s.includes(',')) {
    s = s.replace(',', '.')
  }
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/** "13-11-2026", "13.11.2026.", "13/11/2026", "2026-11-13" -> "2026-11-13" */
export function parseDate(raw: string | undefined): string | null {
  if (!raw) return null
  const s = raw.trim()
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
  m = s.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{4})/)
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  return null
}

/** Keep EAN-8, EAN-13, GTIN-14; drop internal codes. GTIN-14 with a leading 0 becomes EAN-13. */
export function normaliseBarcode(raw: string | undefined): string | null {
  if (!raw) return null
  let s = raw.trim().replace(/\.0+$/, '')
  if (/e\+/i.test(s)) {
    // barcode saved by a spreadsheet as 8.6E+12: digits are lost, skip it
    return null
  }
  s = s.replace(/\D/g, '')
  if (s.length === 14 && s.startsWith('0')) s = s.slice(1)
  if (s.length !== 8 && s.length !== 12 && s.length !== 13 && s.length !== 14) return null
  if (/^0+$/.test(s)) return null
  return s
}

export function detectDelimiter(firstLine: string): string {
  const counts = [';', ',', '\t', '|'].map((d) => [d, firstLine.split(d).length - 1] as const)
  counts.sort((a, b) => b[1] - a[1])
  return counts[0][1] > 0 ? counts[0][0] : ';'
}

/** Files come as UTF-8 (sometimes with BOM) or Windows-1250. */
export function decode(buf: Uint8Array): string {
  let text = new TextDecoder('utf-8').decode(buf)
  if (text.includes('�')) text = new TextDecoder('windows-1250').decode(buf)
  return text.replace(/^﻿/, '')
}

export interface ParseResult {
  rows: PriceRow[]
  skipped: number
  missingColumns: Field[]
}

export function parsePriceList(text: string, chain: string): ParseResult {
  const firstLine = text.slice(0, text.indexOf('\n') > 0 ? text.indexOf('\n') : undefined)
  const records: string[][] = parse(text, {
    delimiter: detectDelimiter(firstLine),
    relax_quotes: true,
    relax_column_count: true,
    skip_empty_lines: true,
    trim: false,
  })
  if (records.length === 0) return { rows: [], skipped: 0, missingColumns: REQUIRED }

  const map = mapHeader(records[0])
  const missingColumns = REQUIRED.filter((f) => map[f] === undefined)
  if (missingColumns.length) return { rows: [], skipped: records.length - 1, missingColumns }

  const get = (rec: string[], f: Field) => (map[f] === undefined ? '' : (rec[map[f]!] ?? '').trim())
  const rows: PriceRow[] = []
  let skipped = 0

  for (const rec of records.slice(1)) {
    const barcode = normaliseBarcode(get(rec, 'barcode'))
    const regular = parseNumber(get(rec, 'regular'))
    const name = get(rec, 'name').replace(/\s+/g, ' ')
    if (!barcode || !regular || regular <= 0 || !name) {
      skipped++
      continue
    }
    const sale = parseNumber(get(rec, 'sale'))
    const kindRaw = normaliseKey(get(rec, 'kind'))
    rows.push({
      chain,
      format: get(rec, 'format'),
      barcode,
      name,
      brand: get(rec, 'brand'),
      unit: get(rec, 'unit').toLowerCase(),
      categoryCode: get(rec, 'categoryCode').replace(/\.0+$/, ''),
      categoryName: get(rec, 'categoryName'),
      date: parseDate(get(rec, 'date')) ?? '',
      regular,
      sale: sale && sale > 0 && sale < regular ? sale : null,
      saleFrom: parseDate(get(rec, 'saleFrom')),
      saleTo: parseDate(get(rec, 'saleTo')),
      vat: parseNumber(get(rec, 'vat')),
      kind: /mesec|presek|snapshot/.test(kindRaw) ? 'snapshot' : 'current',
    })
  }
  return { rows, skipped, missingColumns }
}
