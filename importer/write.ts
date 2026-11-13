import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { shardKey, type Shard } from '../shared/catalog.ts'
import type { Catalog } from './aggregate.ts'

/**
 * public/data/<country>/
 *   meta.json    chains, categories, update time
 *   index.json   one compact row per product (search, lists)
 *   deals.json   biggest gaps between chains and biggest running sales
 *   p/NN.json    product details, sharded by the last two barcode digits
 */
export async function writeCatalog(catalog: Catalog, outDir: string) {
  const dir = join(outDir, catalog.meta.country)
  await rm(dir, { recursive: true, force: true })
  await mkdir(join(dir, 'p'), { recursive: true })

  const shards = new Map<string, Shard>()
  for (const p of catalog.products.values()) {
    const key = shardKey(p.bc)
    const shard = shards.get(key) ?? {}
    shard[p.bc] = p
    shards.set(key, shard)
  }

  await Promise.all([
    writeFile(join(dir, 'meta.json'), JSON.stringify(catalog.meta)),
    writeFile(join(dir, 'index.json'), JSON.stringify(catalog.index)),
    writeFile(join(dir, 'deals.json'), JSON.stringify(catalog.deals)),
    ...[...shards].map(([key, shard]) => writeFile(join(dir, 'p', `${key}.json`), JSON.stringify(shard))),
  ])
  return { dir, shards: shards.size }
}
