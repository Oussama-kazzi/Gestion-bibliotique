import { Camera, ScanLine } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from './ui/Button'
import { controlClass } from './ui/Form'
import { Modal } from './ui/Modal'

// API "BarcodeDetector" du navigateur (Chrome, Edge, Android). Non disponible partout : on garde la saisie manuelle.
interface DetectedCode { rawValue: string }
interface BarcodeDetectorLike { detect(source: HTMLVideoElement): Promise<DetectedCode[]> }
declare global {
  interface Window { BarcodeDetector?: new (options?: { formats: string[] }) => BarcodeDetectorLike }
}

export const cameraScanSupported = () => typeof window !== 'undefined' && 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia

// Champ "code-barres / QR code" : saisie manuelle (ou douchette USB qui tape le code + Entrée) et scan caméra si possible.
export function CodeInput({ onCode, placeholder = 'Scanner ou saisir un code-barres / n° d\'inventaire', autoFocus }: {
  onCode: (code: string) => void; placeholder?: string; autoFocus?: boolean
}) {
  const [value, setValue] = useState('')
  const [scanning, setScanning] = useState(false)

  const submit = (code: string) => {
    const clean = code.trim()
    if (clean) onCode(clean)
    setValue('')
  }

  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); submit(value) }} className="flex gap-2">
        <div className="relative flex-1">
          <ScanLine className="pointer-events-none absolute left-3 top-3 size-4 text-ink-3" aria-hidden />
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            autoFocus={autoFocus}
            className={`${controlClass} h-10 pl-9`}
          />
        </div>
        <Button type="submit" variant="secondary">Rechercher</Button>
        {cameraScanSupported() && (
          <Button variant="secondary" icon={<Camera className="size-4" />} onClick={() => setScanning(true)} aria-label="Scanner avec la caméra">
            <span className="hidden sm:inline">Caméra</span>
          </Button>
        )}
      </form>
      <CameraScanner open={scanning} onClose={() => setScanning(false)} onDetected={(c) => { setScanning(false); submit(c) }} />
    </>
  )
}

function CameraScanner({ open, onClose, onDetected }: { open: boolean; onClose: () => void; onDetected: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open || !window.BarcodeDetector) return
    let stream: MediaStream | null = null
    let timer: ReturnType<typeof setInterval> | undefined
    const detector = new window.BarcodeDetector({ formats: ['qr_code', 'code_128', 'ean_13', 'code_39'] })
    setError(null)

    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      .then((s) => {
        stream = s
        if (video.current) {
          video.current.srcObject = s
          video.current.play()
        }
        timer = setInterval(async () => {
          if (!video.current || video.current.readyState < 2) return
          const codes = await detector.detect(video.current).catch(() => [])
          if (codes[0]?.rawValue) onDetected(codes[0].rawValue)
        }, 400)
      })
      .catch(() => setError("Accès à la caméra refusé ou impossible. Utilisez la saisie manuelle."))

    return () => {
      clearInterval(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [open, onDetected])

  return (
    <Modal open={open} onClose={onClose} title="Scanner un code" size="md">
      {error ? <p className="text-sm text-red-600">{error}</p> : (
        <>
          <video ref={video} className="aspect-video w-full rounded-lg bg-black" muted playsInline />
          <p className="mt-2 text-sm text-ink-3">Placez le code-barres ou le QR code de l'exemplaire devant la caméra.</p>
        </>
      )}
    </Modal>
  )
}
