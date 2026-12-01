import { shortDate, t, type ApiFlyer } from '@cijenko/core'
import { api, getCountry } from '@/lib/api'

export const revalidate = 1800
export const metadata = { title: t.akcije }

export default async function Akcije() {
  const country = await getCountry()
  let flyers: ApiFlyer[] = []
  try {
    flyers = await api.akcije(country)
  } catch {
    flyers = []
  }

  const groups = new Map<string, ApiFlyer[]>()
  for (const f of flyers) {
    const arr = groups.get(f.retailer) ?? []
    arr.push(f)
    groups.set(f.retailer, arr)
  }

  return (
    <>
      <section className="hero">
        <h1>{t.akcije}</h1>
        <p className="lead">{t.akcijeLead}</p>
      </section>

      {groups.size === 0 ? (
        <p className="muted">{t.akcijeEmpty}</p>
      ) : (
        <div className="stack">
          {[...groups.entries()].map(([retailer, items]) => (
            <section key={retailer} aria-label={retailer} className="card">
              <div className="card-head">
                <h2>{retailer}</h2>
              </div>
              <ul className="list">
                {items.map((f) => (
                  <li key={f.url}>
                    <a href={f.url} target="_blank" rel="noopener noreferrer" className="row">
                      <span className="row-main">
                        <span className="row-title">{f.title}</span>
                        {(f.region || f.valid_to) && (
                          <span className="row-sub">
                            {f.region}
                            {f.region && f.valid_to ? ' · ' : ''}
                            {f.valid_to ? `${t.until} ${shortDate(f.valid_to)}` : ''}
                          </span>
                        )}
                      </span>
                      <span className="pill">{t.openCatalog}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <p className="muted home-soon">{t.akcijeNote}</p>
    </>
  )
}
