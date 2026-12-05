import { TriangleAlert, X } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button } from './Button'
import { Textarea } from './Form'

// Fenêtre modale accessible : Échap pour fermer, focus piégé dans la fenêtre, retour du focus à la fermeture.
export function Modal({ open, onClose, title, children, footer, size = 'md' }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  const panel = useRef<HTMLDivElement>(null)
  // onClose est souvent une nouvelle fonction à chaque rendu : on la garde dans une ref
  // pour que l'effet ci-dessous ne s'exécute qu'à l'ouverture / la fermeture (sinon le focus saute à chaque frappe).
  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose })

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const focusable = () => panel.current?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? []
    setTimeout(() => (panel.current?.querySelector<HTMLElement>('[autofocus], input, select, textarea') ?? focusable()[0])?.focus(), 0)

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
      if (e.key === 'Tab') {
        const items = Array.from(focusable()).filter((el) => !el.hasAttribute('disabled'))
        if (!items.length) return
        const first = items[0]
        const last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      previous?.focus()
    }
  }, [open])

  if (!open) return null
  const widths = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }

  // Rendue dans <body> : un parent animé (transform) décalerait sinon la position « fixed » de la fenêtre
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className={`animate-fade-in relative flex max-h-[92dvh] w-full flex-col rounded-t-2xl border border-line bg-surface shadow-xl sm:rounded-2xl ${widths[size]}`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-4">
          <h2 id="modal-title" className="text-lg font-semibold text-ink">{title}</h2>
          <button onClick={onClose} className="rounded-md p-1 text-ink-3 hover:bg-surface-3 hover:text-ink" aria-label="Fermer">
            <X className="size-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
        {footer && <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

// ---- Boîte de confirmation : const confirm = useConfirm(); if (await confirm({...})) { ... } ----
interface ConfirmOptions {
  title: string
  message: ReactNode
  confirmLabel?: string
  danger?: boolean
  requireReason?: string // si défini : un motif est obligatoire (ex : annulation d'une pénalité)
}
type ConfirmResult = false | { reason: string }

const ConfirmContext = createContext<(o: ConfirmOptions) => Promise<ConfirmResult>>(async () => false)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(ConfirmOptions & { resolve: (r: ConfirmResult) => void }) | null>(null)
  const [reason, setReason] = useState('')

  const confirm = useCallback((options: ConfirmOptions) => new Promise<ConfirmResult>((resolve) => {
    setReason('')
    setState({ ...options, resolve })
  }), [])

  const close = (result: ConfirmResult) => {
    state?.resolve(result)
    setState(null)
  }
  const reasonMissing = !!state?.requireReason && reason.trim().length < 5

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={!!state}
        onClose={() => close(false)}
        title={state?.title ?? ''}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => close(false)}>Annuler</Button>
            <Button variant={state?.danger ? 'danger' : 'primary'} disabled={reasonMissing} onClick={() => close({ reason: reason.trim() })}>
              {state?.confirmLabel ?? 'Confirmer'}
            </Button>
          </>
        }
      >
        <div className="flex gap-3">
          {state?.danger && <TriangleAlert className="mt-0.5 size-5 shrink-0 text-red-600" aria-hidden />}
          <div className="text-sm text-ink-2">{state?.message}</div>
        </div>
        {state?.requireReason && (
          <Textarea
            className="mt-4"
            label={state.requireReason}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            hint="5 caractères minimum."
          />
        )}
      </Modal>
    </ConfirmContext.Provider>
  )
}

export function useConfirm() {
  return useContext(ConfirmContext)
}
