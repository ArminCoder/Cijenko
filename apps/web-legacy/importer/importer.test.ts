import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { aggregate, cleanName, prettyName } from './aggregate.ts'
import { serbia } from './config/rs.ts'
import { decode, detectDelimiter, mapHeader, normaliseBarcode, normaliseKey, parseDate, parseNumber, parsePriceList } from './parse.ts'

const fixture = (slug: string) => decode(readFileSync(join(import.meta.dirname, '..', '..', '..', 'fixtures', 'rs', `${slug}.csv`)))

describe('parse helpers', () => {
  it('normalises header names in Latin, Cyrillic and with odd dashes', () => {
    expect(normaliseKey('Naziv trgovca – formata')).toBe('naziv trgovca formata')
    expect(normaliseKey('Snižena cena')).toBe('snizena cena')
    expect(normaliseKey('Редовна цена')).toBe('redovna cena')
    expect(normaliseKey('VRSTA_CENOVNIKA')).toBe('vrsta cenovnika')
  })

  it('maps columns by name, not position', () => {
    const map = mapHeader(['Barkod proizvoda', 'Naziv kategorije', 'KATEGORIJA', 'Naziv proizvoda', 'Redovna cena', 'Naziv trgovca - formata'])
    expect(map).toMatchObject({ barcode: 0, categoryName: 1, categoryCode: 2, name: 3, regular: 4, format: 5 })
  })

  it('parses prices in both decimal styles', () => {
    expect(parseNumber('409.99')).toBe(409.99)
    expect(parseNumber('84,00')).toBe(84)
    expect(parseNumber('1.234,56')).toBe(1234.56)
    expect(parseNumber('1,234.56')).toBe(1234.56)
    expect(parseNumber(' ')).toBeNull()
  })

  it('parses dates to ISO', () => {
    expect(parseDate('13-11-2026')).toBe('2026-11-13')
    expect(parseDate('1.9.2026.')).toBe('2026-09-01')
    expect(parseDate('2026-11-13')).toBe('2026-11-13')
    expect(parseDate(' ')).toBeNull()
  })

  it('keeps real barcodes and drops broken ones', () => {
    expect(normaliseBarcode('8600043039788')).toBe('8600043039788')
    expect(normaliseBarcode('08600043039788')).toBe('8600043039788')
    expect(normaliseBarcode('96123456')).toBe('96123456')
    expect(normaliseBarcode('8.60004E+12')).toBeNull()
    expect(normaliseBarcode('12345')).toBeNull()
  })

  it('detects the delimiter', () => {
    expect(detectDelimiter('a;b;c')).toBe(';')
    expect(detectDelimiter('a,b,c')).toBe(',')
  })

  it('falls back to Windows-1250 for non UTF-8 files', () => {
    const cp1250 = new Uint8Array([0x9a, 0x65, 0xe6, 0x65, 0x72]) // "šećer"
    expect(decode(cp1250)).toBe('šećer')
  })
})

describe('parsePriceList', () => {
  it('reads a real price list', () => {
    const { rows, skipped, missingColumns } = parsePriceList(fixture('ric'), 'ric')
    expect(missingColumns).toEqual([])
    expect(skipped).toBe(0)
    const plazma = rows.find((r) => r.barcode === '8600043039788' && r.kind === 'current')!
    expect(plazma).toMatchObject({ regular: 409.99, sale: 349.99, saleTo: '2026-11-30', date: '2026-11-12', categoryCode: '11' })
    // "0" in the sale column means no sale
    expect(rows.find((r) => r.barcode === '8601500128885')!.sale).toBeNull()
  })

  it('reports missing required columns', () => {
    expect(parsePriceList('a;b\n1;2\n', 'x').missingColumns).toEqual(['barcode', 'name', 'regular'])
  })
})

describe('aggregate', () => {
  const rows = ['ric', 'metro', 'aroma'].flatMap((s) => parsePriceList(fixture(s), s).rows)
  const catalog = aggregate(rows, serbia, { today: '2026-11-13', minChains: 2 })

  it('groups prices by barcode across chains', () => {
    expect(catalog.meta.productCount).toBe(12)
    const plazma = catalog.products.get('8600043039788')!
    expect(plazma.prices.map((p) => p.c).sort()).toEqual(['aroma', 'metro', 'ric'])
    expect(plazma.prices[0].e).toBe(349.99)
  })

  it('collapses store formats of one chain to its lowest price', () => {
    const plazma = catalog.products.get('8600043039788')!
    expect(plazma.prices.filter((p) => p.c === 'aroma')).toHaveLength(1)
  })

  it('ignores sales that have ended', () => {
    const later = aggregate(rows, serbia, { today: '2026-12-01', minChains: 2 })
    expect(later.products.get('8600043039788')!.prices.every((p) => p.s === undefined)).toBe(true)
  })

  it('keeps monthly snapshots as price history', () => {
    const milk = catalog.products.get('8601500115908')!
    expect(milk.hist.ric).toEqual([
      ['2026-09-01', 109.99],
      ['2026-11-12', 119.99],
    ])
  })

  it('drops products sold by fewer chains than asked', () => {
    expect(aggregate(rows, serbia, { today: '2026-11-13', minChains: 4 }).meta.productCount).toBe(0)
  })

  it('leaves out excluded categories', () => {
    const extra = { ...rows[0], barcode: '1234567890123', categoryName: 'Alkoholna pića' }
    const c = aggregate([...rows, extra, { ...extra, chain: 'metro' }], serbia, { today: '2026-11-13', minChains: 2 })
    expect(c.products.has('1234567890123')).toBe(false)
  })

  it('builds deals within a sane range', () => {
    expect(catalog.deals.spread.length).toBeGreaterThan(0)
    for (const d of catalog.deals.spread) expect(d.pct).toBeLessThanOrEqual(70)
  })
})

describe('names', () => {
  it('cleans chain noise', () => {
    expect(cleanName('400G BAMBI PLAZMA KEKS-STAND.-VAR.')).toBe('400G BAMBI PLAZMA KEKS')
    expect(cleanName('Plazma 400g #12 Bambi ')).toBe('Plazma 400g Bambi')
  })
  it('turns shouting into sentence case and keeps the brand capitalised', () => {
    expect(prettyName('KEKS PLAZMA 400G', 'PLAZMA')).toBe('Keks Plazma 400g')
    expect(prettyName('Barilla Spaghetti 500g', 'BARILLA')).toBe('Barilla Spaghetti 500g')
  })
})
