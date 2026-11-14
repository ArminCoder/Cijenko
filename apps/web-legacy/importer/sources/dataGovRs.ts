// Reads price lists from Serbia's open data portal (udata API).
// https://data.gov.rs/api/1/  — no key needed.

const API = 'https://data.gov.rs/api/1'

interface Resource {
  url: string
  format?: string
  filesize?: number
  last_modified?: string
  title?: string
}
interface Dataset {
  id: string
  title: string
  organization?: { name: string }
  resources: Resource[]
}

async function fetchWithRetry(url: string, tries = 3, timeoutMs = 120_000): Promise<Response> {
  let lastError: unknown
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(timeoutMs),
        headers: { 'user-agent': 'cijenko-importer (+https://github.com/ArminCoder/Cijenko)' },
      })
      if (res.ok) return res
      lastError = new Error(`${res.status} ${res.statusText}`)
    } catch (e) {
      lastError = e
    }
    await new Promise((r) => setTimeout(r, 2000 * (i + 1)))
  }
  throw new Error(`GET ${url} failed: ${String(lastError)}`)
}

const isCsv = (r: Resource) => /csv/i.test(r.format ?? '') || /\.csv(\?|$)/i.test(r.url)

/** The dataset's main CSV: biggest file, newest on a tie. */
export async function resolveCsvUrl(datasetId: string): Promise<{ url: string; title: string }> {
  const res = await fetchWithRetry(`${API}/datasets/${datasetId}/`)
  const ds = (await res.json()) as Dataset
  const csv = ds.resources
    .filter(isCsv)
    .sort((a, b) => (b.filesize ?? 0) - (a.filesize ?? 0) || (b.last_modified ?? '').localeCompare(a.last_modified ?? ''))[0]
  if (!csv) throw new Error(`dataset ${datasetId} (${ds.title}) has no CSV resource`)
  return { url: csv.url, title: ds.organization?.name ?? ds.title }
}

export async function download(url: string): Promise<Uint8Array> {
  const res = await fetchWithRetry(url)
  return new Uint8Array(await res.arrayBuffer())
}

/** Price-list datasets on the portal, to spot chains that are not configured yet. */
export async function discover(): Promise<{ id: string; org: string; sizeMb: number }[]> {
  const out = new Map<string, { id: string; org: string; sizeMb: number }>()
  for (const q of ['cenovnici proizvoda prema pravilniku', 'cenovnik', 'ценовници']) {
    for (let page = 1; page <= 10; page++) {
      const res = await fetchWithRetry(`${API}/datasets/?q=${encodeURIComponent(q)}&page_size=100&page=${page}`)
      const body = (await res.json()) as { data: Dataset[]; next_page: string | null }
      for (const ds of body.data) {
        const csv = ds.resources.filter(isCsv).sort((a, b) => (b.filesize ?? 0) - (a.filesize ?? 0))[0]
        if (csv) out.set(ds.id, { id: ds.id, org: ds.organization?.name ?? ds.title, sizeMb: Math.round((csv.filesize ?? 0) / 1e5) / 10 })
      }
      if (!body.next_page) break
    }
  }
  return [...out.values()].sort((a, b) => b.sizeMb - a.sizeMb)
}
