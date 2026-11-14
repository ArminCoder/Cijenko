import { ApiError, barcodeFromSlug, pct, productSlug, shortDate, t, type ApiProduct } from '@cijenko/core'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { cache } from 'react'
import AddToBasket from '@/components/AddToBasket'
import Icon from '@/components/Icon'
import PriceHistory from '@/components/PriceHistory'
import { api, getCountry, getFormat, siteUrl } from '@/lib/api'

// product pages are what Google indexes; rebuilt in the background at most once an hour
export const revalidate = 3600

type Props = { params: Promise<{ slug: string }> }

// none built ahead of time: each product page is built on its first visit, then cached
export async function generateStaticParams() {
  return []
}

const load = cache(async (slug: string): Promise<ApiProduct | null> => {
  const barcode = barcodeFromSlug(slug)
  if (!barcode) return null
  try {
    return await api.product(await getCountry(), barcode, { next: { revalidate: 3600 } })
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null
    throw e
  }
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).slug)
  if (!p) return { title: t.notFound }
  const { price } = await getFormat()
  const best = p.prices[0]
  const title = `${p.name}: ${t.lowestPrice} ${price(best.effective)}`
  const description = `${p.name} ${t.costsIn} ${p.prices.length} ${t.stores}, ${t.from} ${price(best.effective)} (${best.chain_name}). ${t.metaCompare}`
  const url = `${siteUrl}/proizvod/${productSlug(p.barcode, p.name)}`
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url } }
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params
  const p = await load(slug)
  if (!p) notFound()
  const canonical = productSlug(p.barcode, p.name)
  if (slug !== canonical) permanentRedirect(`/proizvod/${canonical}`)

  const { price, meta } = await getFormat()
  const best = p.prices[0]
  const cheapest = p.prices.filter((x) => x.effective === best.effective)
  const dearest = p.prices[p.prices.length - 1]
  const saving = dearest.effective - best.effective

  // structured data: lets search engines show the price range
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    gtin: p.barcode,
    brand: p.brand ? { '@type': 'Brand', name: p.brand } : undefined,
    offers: { '@type': 'AggregateOffer', priceCurrency: meta.currency, lowPrice: best.effective, highPrice: dearest.effective, offerCount: p.prices.length },
  }

  return (
    <article className="product">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <p className="crumbs">
        <Link href="/">{t.home}</Link>
        {p.category && (
          <>
            {' / '}
            <Link href={`/kategorija/${p.category.code}`}>{p.category.name}</Link>
          </>
        )}
      </p>
      <h1 className="page-title">{p.name}</h1>
      <p className="muted small num">
        {p.brand && `${p.brand} · `}
        {t.barcode} {p.barcode}
      </p>

      <div className="product-grid">
        <div className="stack">
          <section className="hero-card">
            <div className="hero-card-top">
              <div>
                <span className="hero-card-label">{t.cheapestToday}</span>
                <span className="hero-card-price">{price(best.effective)}</span>
                <span className="hero-card-chain-sm">{cheapest.map((c) => c.chain_name).join(` ${t.and} `)}</span>
              </div>
              {saving > 0 && (
                <span className="pill pill-amber">
                  {t.save} {price(saving)} (−{pct(dearest.effective, best.effective)}%)
                </span>
              )}
            </div>
          </section>

          <section className="card card-flush" aria-labelledby="prices">
            <h2 id="prices" className="sr-only">
              {t.pricesByStore}
            </h2>
            <ul className="list">
              {p.prices.map((x) => (
                <li key={x.chain} className="row price-row">
                  <span className="row-main">
                    <span className={x.effective === best.effective ? 'row-title green' : 'row-title'}>{x.chain_name}</span>
                    {x.sale != null ? (
                      <span className="tag tag-sale">
                        {t.sale}
                        {x.sale_until && ` ${t.until} ${shortDate(x.sale_until)}`}
                      </span>
                    ) : (
                      <span className="row-sub">{t.regularPrice}</span>
                    )}
                  </span>
                  <span className="row-price">
                    <strong className={x.effective === best.effective ? 'green' : undefined}>{price(x.effective)}</strong>
                    {x.sale != null && <s className="row-sub">{price(x.regular)}</s>}
                    {x.regular_max != null && (
                      <span className="row-sub">
                        {t.upTo} {price(x.regular_max)}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            <p className="muted small card-foot">
              {t.priceListDate} {shortDate(best.price_date)}
            </p>
          </section>

          <div className="actions">
            <AddToBasket barcode={p.barcode} name={p.name} />
            <Link href="/premium" className="btn btn-outline" aria-label={t.alertMe}>
              <Icon name="bell" size={20} />
              <span className="hide-sm">{t.alertMe}</span>
            </Link>
          </div>
        </div>

        <PriceHistory product={p} price={price} />
      </div>
    </article>
  )
}
