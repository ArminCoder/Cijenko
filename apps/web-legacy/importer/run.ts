// Usage:
//   npm run import                 download every configured chain and build the catalog
//   npm run import -- --fixtures   build from the small sample in fixtures/ (offline)
//   npm run import -- --discover   list price datasets on the portal (to add new chains)
//   MIN_CHAINS=3 npm run import    only list products sold by 3+ chains
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { aggregate } from './aggregate.ts'
import { serbia } from './config/rs.ts'
import { decode, parsePriceList } from './parse.ts'
import { discover, download, resolveCsvUrl } from './sources/dataGovRs.ts'
import type { PriceRow, SourceConfig } from './types.ts'
import { writeCatalog } from './write.ts'

const args = new Set(process.argv.slice(2))
const config = serbia
const OUT = join(import.meta.dirname, '..', 'public', 'data')
const FIXTURES = join(import.meta.dirname, '..', '..', '..', 'fixtures', config.country)
const MIN_CHAINS = Number(process.env.MIN_CHAINS ?? 2)
const CONCURRENCY = 4

async function loadSource(src: SourceConfig): Promise<PriceRow[]> {
  const started = Date.now()
  let bytes: Uint8Array
  if (args.has('--fixtures')) {
    bytes = await readFile(join(FIXTURES, `${src.slug}.csv`)).catch(() => new Uint8Array())
    if (!bytes.length) return []
  } else {
    const { url } = await resolveCsvUrl(src.dataset)
    bytes = await download(url)
  }
  const { rows, skipped, missingColumns } = parsePriceList(decode(bytes), src.slug)
  if (missingColumns.length) throw new Error(`missing columns: ${missingColumns.join(', ')}`)
  const mb = (bytes.length / 1e6).toFixed(1)
  console.log(
    `  ✓ ${src.name.padEnd(20)} ${String(rows.length).padStart(7)} rows  ${String(skipped).padStart(5)} skipped  ${mb} MB  ${((Date.now() - started) / 1000).toFixed(1)}s`,
  )
  return rows
}

async function main() {
  if (args.has('--discover')) {
    const known = new Set(config.sources.map((s) => s.dataset))
    for (const d of await discover()) console.log(`${known.has(d.id) ? '  ' : '+ '}${d.id}  ${String(d.sizeMb).padStart(5)} MB  ${d.org}`)
    console.log('\n+ = not in importer/config, check if it is a food or drugstore chain')
    return
  }

  console.log(`Importing ${config.sources.length} chains (${config.countryName})${args.has('--fixtures') ? ' from fixtures' : ''}`)
  const all: PriceRow[] = []
  const failed: string[] = []
  const queue = [...config.sources]
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let src = queue.shift(); src; src = queue.shift()) {
        try {
          const rows = await loadSource(src)
          for (const r of rows) all.push(r)
        } catch (e) {
          failed.push(src.name)
          console.warn(`  ✗ ${src.name}: ${(e as Error).message}`)
        }
      }
    }),
  )

  if (all.length === 0) throw new Error('No price rows imported, keeping the previous data')

  const newest = all.reduce((d, r) => (r.date > d ? r.date : d), '')
  const today = process.env.TODAY ?? (args.has('--fixtures') ? newest : new Date().toISOString().slice(0, 10))
  const catalog = aggregate(all, config, { today, minChains: MIN_CHAINS })
  const { dir, shards } = await writeCatalog(catalog, OUT)

  console.log(`\n${catalog.meta.productCount} products from ${catalog.meta.chains.length} chains -> ${dir} (${shards} shards)`)
  if (failed.length) console.log(`Failed: ${failed.join(', ')}`)
  // Fail the CI run only if most sources broke; a few missing chains still give a useful update.
  if (failed.length > config.sources.length / 2) process.exit(1)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
