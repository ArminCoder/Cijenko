import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { t } from '@cijenko/core'

// BarcodeDetector is built into Chrome on Android and some desktop browsers.
// Where it is missing (iOS Safari, Firefox) the page falls back to typing the code.
// The native apps will use the platform scanner instead.
interface Detector {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>
}
declare global {
  interface Window {
    BarcodeDetector?: new (opts: { formats: string[] }) => Detector
  }
}

export default function Scanner() {
  const navigate = useNavigate()
  const video = useRef<HTMLVideoElement>(null)
  const [supported] = useState(() => typeof window !== 'undefined' && 'BarcodeDetector' in window && !!navigator.mediaDevices)
  const [code, setCode] = useState('')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!supported) return
    let stream: MediaStream | null = null
    let stop = false
    const detector = new window.BarcodeDetector!({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] })
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' } })
      .then(async (s) => {
        stream = s
        if (!video.current) return
        video.current.srcObject = s
        await video.current.play()
        while (!stop) {
          const found = await detector.detect(video.current).catch(() => [])
          if (found[0]?.rawValue) {
            navigate(`/p/${found[0].rawValue}`)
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
  }, [supported, navigate])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const bc = code.replace(/\D/g, '')
    if (bc.length >= 8) navigate(`/p/${bc}`)
  }

  return (
    <>
      <h1>{t.scanTitle}</h1>
      {supported && !failed ? (
        <>
          <p className="muted">{t.scanHint}</p>
          <video ref={video} className="scanner" muted playsInline />
        </>
      ) : (
        <p className="notice">{t.scanUnsupported}</p>
      )}
      <form className="search" onSubmit={submit}>
        <input
          inputMode="numeric"
          pattern="[0-9]*"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder={t.typeBarcode}
          aria-label={t.typeBarcode}
        />
        <button type="submit">{t.open}</button>
      </form>
    </>
  )
}
