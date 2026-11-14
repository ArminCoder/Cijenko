import { t } from '@cijenko/core'
import Link from 'next/link'
import SearchBox from '@/components/SearchBox'

export default function NotFound() {
  return (
    <>
      <h1 className="page-title">{t.notFound}</h1>
      <p className="lead">{t.notFoundHint}</p>
      <SearchBox />
      <p>
        <Link href="/">{t.home}</Link>
      </p>
    </>
  )
}
