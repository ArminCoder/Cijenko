'use client'

import { t } from '@cijenko/core'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react'

// BarcodeDetector is built into Chrome on Android. Where it is missing (iPhone
// Safari, Firefox) the page asks for the code by hand; the apps use the native camera.
interface Detector {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>
}
type DetectorCtor = new (opts: { formats: string[] }) => Detector

const detectorCtor = () => (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector
const noop = () => () => {}
// true/false in the browser, null while rendering on the server
const useCameraSupport = () =>
  useSyncExternalStore(
    noop,
    () => !!detectorCtor() && !!navigator.mediaDevices,
    () => null,
  )

export default function Scanner() {
  const router = useRouter()
  const video = useRef<HTMLVideoElement>(null)
  const supported = useCameraSupport()
  const [failed, setFailed] = useState(false)
  const [code, setCode] = useState('')

  useEffect(() => {
    const Ctor = detectorCtor()
    if (!supported || !Ctor) return
    let stream: MediaStream | null = null
    let stop = false
    const detector = new Ctor({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] })
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' } })
      .then(async (s) => {
        stream = s
        if (!video.current || stop) return
        video.current.srcObject = s
        await video.current.play()
        while (!stop) {
          const found = await detector.detect(video.current).catch(() => [])
          if (found[0]?.rawValue) {
            router.push(`/proizvod/${found[0].rawValue}`)
            return
          }
          await new Promise((r) => setTimeout(r, 250))
        }
      })
      .catch(() => setFailed(true))
    return () => {
      stop = true
      stream?.getTracks().forEach((tr) => tr.stop())
    }
  }, [router, supported])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const bc = code.replace(/\D/g, '')
    if (bc.length >= 8) router.push(`/proizvod/${bc}`)
  }

  return (
    <div className="stack">
      {supported && !failed ? (
        <>
          <p className="muted">{t.scanHint}</p>
          <video ref={video} className="scanner" muted playsInline />
        </>
      ) : supported === null ? null : (
        <p className="notice">{t.scanUnsupported}</p>
      )}
      <form className="search" onSubmit={submit}>
        <label className="search-field">
          <input
            id="barcode"
            inputMode="numeric"
            pattern="[0-9]*"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={t.typeBarcode}
            aria-label={t.typeBarcode}
          />
        </label>
        <button type="submit" className="btn btn-primary">
          {t.open}
        </button>
      </form>
    </div>
  )
}
