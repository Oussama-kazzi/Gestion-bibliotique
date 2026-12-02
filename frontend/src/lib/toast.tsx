import { CircleCheck, Info, TriangleAlert, X } from 'lucide-react'
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { ApiError } from './api'

type ToastKind = 'success' | 'error' | 'info'
interface Toast { id: number; kind: ToastKind; message: string }

interface ToastApi {
  success: (message: string) => void
  error: (messageOrError: unknown) => void
  info: (message: string) => void
}

const ToastContext = createContext<ToastApi | null>(null)

// Petits messages temporaires en bas à droite ("Livre ajouté", "Erreur…")
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const remove = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), [])

  const push = useCallback(
    (kind: ToastKind, message: string) => {
      const id = Date.now() + Math.random()
      setToasts((list) => [...list.slice(-3), { id, kind, message }])
      setTimeout(() => remove(id), kind === 'error' ? 6000 : 4000)
    },
    [remove],
  )

  const [toastApi] = useState<ToastApi>(() => ({
    success: (m) => push('success', m),
    info: (m) => push('info', m),
    error: (e) => push('error', e instanceof ApiError || e instanceof Error ? e.message : String(e)),
  }))

  const icons = { success: CircleCheck, error: TriangleAlert, info: Info }
  const tones = {
    success: 'border-emerald-500/30 text-emerald-700 dark:text-emerald-300',
    error: 'border-red-500/30 text-red-700 dark:text-red-300',
    info: 'border-brand-500/30 text-brand-700 dark:text-brand-300',
  }

  return (
    <ToastContext.Provider value={toastApi}>
      {children}
      <div aria-live="polite" className="no-print fixed bottom-4 right-4 left-4 z-[60] flex flex-col items-end gap-2 sm:left-auto">
        {toasts.map((t) => {
          const Icon = icons[t.kind]
          return (
            <div
              key={t.id}
              role={t.kind === 'error' ? 'alert' : 'status'}
              className={`animate-fade-in flex w-full max-w-sm items-start gap-3 rounded-xl border bg-surface p-3 shadow-lg ${tones[t.kind]}`}
            >
              <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
              <p className="flex-1 text-sm text-ink">{t.message}</p>
              <button onClick={() => remove(t.id)} className="text-ink-3 hover:text-ink" aria-label="Fermer la notification">
                <X className="size-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast doit être utilisé dans <ToastProvider>')
  return ctx
}
