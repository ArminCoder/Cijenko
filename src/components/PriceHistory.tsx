import { useEffect, useRef, useState } from 'react'
import type { ProductDetail } from '../../shared/catalog.ts'
import { t } from '../i18n.ts'
import { price, shortDate } from '../lib/format.ts'

const COLORS = ['#0f766e', '#c2410c', '#4f46e5', '#be185d', '#65a30d', '#0369a1']

/** Regular price per chain over time (monthly snapshots + today). Hand-drawn SVG, no chart library. */
export default function PriceHistory({ product, chainName }: { product: ProductDetail; chainName: (s: string) => string }) {
  // draw at the real pixel width, so text keeps its size on phones and desktops
  const box = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(640)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // cheapest chains first, at most six lines so it stays readable
  const order = product.prices.map((p) => p.c).filter((c) => product.hist[c])
  const series = order.slice(0, COLORS.length).map((c) => ({ chain: c, points: product.hist[c] }))
  if (!series.length) return null

  const dates = [...new Set(series.flatMap((s) => s.points.map((p) => p[0])))].sort()
  if (dates.length < 2) return null
  const values = series.flatMap((s) => s.points.map((p) => p[1]))
  let lo = Math.min(...values)
  let hi = Math.max(...values)
  if (hi === lo) [lo, hi] = [lo * 0.95, hi * 1.05]
  const pad = (hi - lo) * 0.12
  lo -= pad
  hi += pad

  const H = 200
  const L = 48
  const R = 16
  const T = 12
  const B = 28
  const t0 = Date.parse(dates[0])
  const t1 = Date.parse(dates[dates.length - 1])
  const x = (d: string) => L + ((Date.parse(d) - t0) / (t1 - t0)) * (W - L - R)
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B)
  const ticks = [lo + pad, (lo + hi) / 2, hi - pad]
  // the last date always gets a label; others only when there is room
  const labels: string[] = []
  for (const d of [...dates].reverse()) if (!labels.length || x(labels[labels.length - 1]) - x(d) > 56) labels.push(d)
  labels.reverse()

  return (
    <section className="card">
      <h2>{t.priceHistory}</h2>
      <div ref={box}>
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="chart" role="img" aria-label={t.priceHistory}>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="grid" />
              <text x={L - 8} y={y(v) + 4} textAnchor="end" className="axis">
                {Math.round(v)}
              </text>
            </g>
          ))}
          {labels.map((d, i) => (
            <text key={d} x={x(d)} y={H - 8} textAnchor={i === 0 ? 'start' : i === labels.length - 1 ? 'end' : 'middle'} className="axis">
              {shortDate(d)}
            </text>
          ))}
          {series.map((s, i) => (
            <g key={s.chain}>
              <polyline fill="none" stroke={COLORS[i]} strokeWidth={2.5} points={s.points.map((p) => `${x(p[0])},${y(p[1])}`).join(' ')} />
              {s.points.map((p) => (
                <circle key={p[0]} cx={x(p[0])} cy={y(p[1])} r={3.5} fill={COLORS[i]}>
                  <title>{`${chainName(s.chain)} ${shortDate(p[0])}: ${price(p[1])}`}</title>
                </circle>
              ))}
            </g>
          ))}
        </svg>
      </div>
      <ul className="legend">
        {series.map((s, i) => (
          <li key={s.chain}>
            <span className="swatch" style={{ background: COLORS[i] }} />
            {chainName(s.chain)}
          </li>
        ))}
      </ul>
    </section>
  )
}
