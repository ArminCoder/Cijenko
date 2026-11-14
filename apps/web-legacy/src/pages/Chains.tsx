import { t } from '@cijenko/core'
import { longDate } from '../lib/format.ts'
import { useApp } from '../state.tsx'

export default function Chains() {
  const { meta } = useApp()
  if (!meta) return <p className="muted">{t.loading}</p>
  return (
    <>
      <h1>{t.chainList}</h1>
      <table className="prices card">
        <tbody>
          {meta.chains.map((c) => (
            <tr key={c.slug}>
              <th scope="row">{c.name}</th>
              <td className="num">
                {c.products.toLocaleString(meta.locale)} <span className="small muted">{t.chainProducts}</span>
              </td>
              <td className="num small muted">{c.priceDate && `${t.priceListDate} ${longDate(c.priceDate)}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small muted">
        <a href={meta.source.url}>{meta.source.name}</a> · {meta.source.licence}
      </p>
    </>
  )
}
