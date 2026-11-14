import { shortDate, t, type ApiProduct } from '@cijenko/core'
import Link from 'next/link'
import Icon from './Icon'

const COLORS = ['var(--green)', '#C96A00', '#3B4BD8', '#B4236B', '#5B7F0F', '#0369A1']

/**
 * Regular price per chain over time. Drawn as SVG on the server (no chart library),
 * in a fixed viewBox that scales with the card; text stays readable down to phone width.
 */
export default function PriceHistory({ product, price }: { product: ApiProduct; price: (n: number) => string }) {
  const order = product.prices.map((p) => p.chain).filter((c) => product.history[c]?.length)
  const series = order.slice(0, COLORS.length).map((c, i) => ({
    chain: c,
    name: product.prices.find((p) => p.chain === c)!.chain_name,
    color: COLORS[i],
    points: product.history[c],
  }))
  const dates = [...new Set(series.flatMap((s) => s.points.map((p) => p[0])))].sort()

  const header = (
    <div className="card-head">
      <h2>{t.priceHistory}</h2>
      {product.history_truncated && (
        <Link href="/premium" className="pill pill-soft">
          <Icon name="lock" size={14} strokeWidth={2} /> {t.fullHistory}
        </Link>
      )}
    </div>
  )

  if (dates.length < 2) {
    return (
      <section className="card">
        {header}
        <p className="muted">{t.historyTooShort}</p>
      </section>
    )
  }

  // a price that never changed would draw as a flat line on the edge; pad the range
  const values = series.flatMap((s) => s.points.map((p) => p[1]))
  let lo = Math.min(...values)
  let hi = Math.max(...values)
  if (hi === lo) [lo, hi] = [lo * 0.95, hi * 1.05]
  const pad = (hi - lo) * 0.15
  lo -= pad
  hi += pad

  const W = 600
  const H = 220
  const L = 52
  const R = 14
  const T = 12
  const B = 30
  const t0 = Date.parse(dates[0])
  const t1 = Date.parse(dates[dates.length - 1])
  const x = (d: string) => L + ((Date.parse(d) - t0) / (t1 - t0)) * (W - L - R)
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B)
  const ticks = [lo + pad, (lo + hi) / 2, hi - pad]
  const labels: string[] = []
  for (const d of [...dates].reverse()) if (!labels.length || x(labels[labels.length - 1]) - x(d) > 70) labels.push(d)
  labels.reverse()

  const summary = series.map((s) => `${s.name}: ${s.points.map(([d, v]) => `${shortDate(d)} ${price(v)}`).join(', ')}`).join('; ')

  return (
    <section className="card">
      {header}
      <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={`${t.priceHistory}. ${summary}`}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="chart-grid" />
            <text x={L - 8} y={y(v) + 4} textAnchor="end" className="chart-axis">
              {Math.round(v)}
            </text>
          </g>
        ))}
        {labels.map((d, i) => (
          <text key={d} x={x(d)} y={H - 8} textAnchor={i === 0 ? 'start' : i === labels.length - 1 ? 'end' : 'middle'} className="chart-axis">
            {shortDate(d)}
          </text>
        ))}
        {series.map((s) => {
          // a price holds until the next change, so draw steps, extended to the newest date
          const pts: [string, number][] = [...s.points]
          const last = pts[pts.length - 1]
          if (last[0] < dates[dates.length - 1]) pts.push([dates[dates.length - 1], last[1]])
          const d = pts.map((p, i) => (i === 0 ? `M${x(p[0])},${y(p[1])}` : `H${x(p[0])}V${y(p[1])}`)).join('')
          return (
            <g key={s.chain}>
              <path d={d} fill="none" stroke={s.color} strokeWidth={2.5} />
              {s.points.map((p) => (
                <circle key={p[0]} cx={x(p[0])} cy={y(p[1])} r={4} fill={s.color}>
                  <title>{`${s.name} ${shortDate(p[0])}: ${price(p[1])}`}</title>
                </circle>
              ))}
            </g>
          )
        })}
      </svg>
      <ul className="legend">
        {series.map((s) => (
          <li key={s.chain}>
            <span className="swatch" style={{ background: s.color }} />
            {s.name}
          </li>
        ))}
      </ul>
    </section>
  )
}
