import { ScanLine, ScanQrCode } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from './ui/Button'
import { controlClass } from './ui/Form'
import { Modal } from './ui/Modal'

// Scan caméra : il suffit d'un navigateur qui donne accès à la caméra (HTTPS ou localhost).
// La lecture des codes passe par l'API native "BarcodeDetector" quand elle existe, sinon par un polyfill
// WebAssembly (voir lib/barcodeDetector.ts) : fonctionne sur Windows, Android et iPhone.
export const cameraScanSupported = () =>
  typeof window !== 'undefined' && window.isSecureContext && !!navigator.mediaDevices?.getUserMedia

function cameraErrorMessage(e: unknown): string {
  const name = e instanceof DOMException || e instanceof Error ? e.name : ''
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return "L'accès à la caméra a été refusé. Autorisez la caméra pour ce site dans les paramètres du navigateur, puis réessayez — ou utilisez la saisie manuelle."
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'Aucune caméra détectée sur cet appareil. Utilisez la saisie manuelle.'
    case 'NotReadableError':
    case 'AbortError':
      return 'La caméra est déjà utilisée par une autre application. Fermez-la puis réessayez, ou utilisez la saisie manuelle.'
    default:
      return 'Impossible de démarrer le scan caméra. Utilisez la saisie manuelle.'
  }
}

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
          <Button variant="secondary" icon={<ScanQrCode className="size-4" />} onClick={() => setScanning(true)} aria-label="Scanner avec la caméra">
            <span className="hidden sm:inline">Scanner</span>
          </Button>
        )}
      </form>
      {/* Monté seulement pendant le scan : la caméra s'éteint dès que la fenêtre se ferme */}
      {scanning && <CameraScanner onClose={() => setScanning(false)} onDetected={(c) => { setScanning(false); submit(c) }} />}
    </>
  )
}

function CameraScanner({ onClose, onDetected }: { onClose: () => void; onDetected: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  // Toujours la dernière version du callback, sans redémarrer la caméra à chaque rendu du parent
  const onDetectedRef = useRef(onDetected)
  useEffect(() => { onDetectedRef.current = onDetected }, [onDetected])

  useEffect(() => {
    let cancelled = false
    let stream: MediaStream | null = null
    let timer: ReturnType<typeof setTimeout> | undefined

    const stop = () => {
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
      stream = null
    }

    ;(async () => {
      try {
        // Demande d'autorisation de la caméra (caméra arrière de préférence sur téléphone)
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
        if (cancelled) return stop()
        const el = video.current
        if (!el) return stop()
        el.srcObject = stream
        await el.play().catch(() => undefined)
      } catch (e) {
        if (!cancelled) setError(cameraErrorMessage(e))
        return stop()
      }

      let detector
      try {
        const { createCodeDetector } = await import('../lib/barcodeDetector')
        detector = await createCodeDetector()
      } catch {
        if (!cancelled) setError('Impossible de charger le lecteur de codes. Vérifiez la connexion internet ou utilisez la saisie manuelle.')
        return stop()
      }
      if (cancelled) return stop()
      setReady(true)

      // Analyse d'une image toutes les 300 ms ; on s'arrête au premier code lu
      const tick = async () => {
        if (cancelled) return
        const el = video.current
        if (el && el.readyState >= 2 && el.videoWidth > 0) {
          const codes = await detector.detect(el).catch(() => [])
          const code = codes.find((c) => c.rawValue.trim())?.rawValue
          if (code && !cancelled) {
            cancelled = true
            stop()
            onDetectedRef.current(code)
            return
          }
        }
        if (!cancelled) timer = setTimeout(tick, 300)
      }
      tick()
    })()

    return () => {
      cancelled = true
      stop()
    }
  }, [])

  return (
    <Modal open onClose={onClose} title="Scanner un code" size="md">
      {error ? <p className="text-sm text-red-600" role="alert">{error}</p> : (
        <>
          <video ref={video} className="aspect-video w-full rounded-lg bg-black" muted playsInline autoPlay />
          <p className="mt-2 text-sm text-ink-3" aria-live="polite">
            {ready ? "Placez le code-barres ou le QR code de l'exemplaire (ou la carte d'adhérent) devant la caméra." : 'Démarrage de la caméra…'}
          </p>
        </>
      )}
    </Modal>
  )
}
