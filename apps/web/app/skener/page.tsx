import { t } from '@cijenko/core'
import type { Metadata } from 'next'
import Scanner from '@/components/Scanner'

export const metadata: Metadata = { title: t.scanTitle, robots: { index: false } }

export default function ScannerPage() {
  return (
    <>
      <h1 className="page-title">{t.scanTitle}</h1>
      <Scanner />
    </>
  )
}
