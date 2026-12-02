import { Printer } from 'lucide-react'
import type { ReactNode } from 'react'
import { basePathFor } from '../../components/layout/AppLayout'
import { Logo } from '../../components/layout/Shared'
import { Button } from '../../components/ui/Button'
import { useAuth } from '../../lib/auth'
import { formatDateTime } from '../../lib/format'
import { useSettings } from '../../lib/settings'

// Préfixe des pages du personnel : /admin pour l'administrateur, /gestion pour le bibliothécaire
export function useBase(): string {
  const { user } = useAuth()
  return user ? basePathFor(user.role) : '/gestion'
}

export function useIsAdmin(): boolean {
  return useAuth().user?.role === 'admin'
}

// Mise en page d'un reçu imprimable (emprunt, retour, paiement)
export function Receipt({ title, reference, children }: { title: string; reference: string; children: ReactNode }) {
  const { settings } = useSettings()
  return (
    <div>
      <div className="no-print mb-4 flex justify-end">
        <Button variant="secondary" icon={<Printer className="size-4" />} onClick={() => window.print()}>Imprimer le reçu</Button>
      </div>
      <div className="print-area mx-auto max-w-lg rounded-xl border border-line bg-white p-8 text-gray-900 shadow-sm">
        <div className="flex items-start justify-between border-b border-dashed border-gray-300 pb-4">
          <div className="[&_*]:!text-gray-900"><Logo /></div>
          <div className="text-right text-xs text-gray-500">
            <p>{settings.contact_address}</p>
            <p>{settings.contact_phone}</p>
          </div>
        </div>
        <h2 className="mt-4 text-lg font-semibold">{title}</h2>
        <p className="text-xs text-gray-500">Réf. {reference} · Imprimé le {formatDateTime(new Date().toISOString())}</p>
        <div className="mt-4 space-y-2 text-sm">{children}</div>
        <p className="mt-6 border-t border-dashed border-gray-300 pt-3 text-center text-xs text-gray-500">Merci de votre visite — {settings.library_name}</p>
      </div>
    </div>
  )
}

export function ReceiptLine({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-gray-500">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  )
}
