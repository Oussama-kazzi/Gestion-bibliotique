import { BookMarked, CalendarClock, CircleCheck, ScanLine, TriangleAlert, Undo2, UserPlus } from 'lucide-react'
import { useNavigate } from 'react-router'
import { CodeInput } from '../../components/Scanner'
import { ButtonLink } from '../../components/ui/Button'
import { Card, PageHeader, StatCard } from '../../components/ui/Card'
import { Badge, EmptyState, ErrorState, PageSkeleton } from '../../components/ui/Feedback'
import { formatDate, reservationStatus } from '../../lib/format'
import { useApi, useDocumentTitle } from '../../lib/hooks'
import { resolveScannedCode } from '../../lib/scan'
import { useToast } from '../../lib/toast'
import type { Loan, Reservation } from '../../lib/types'
import { useBase } from './common'

interface LibrarianData {
  stats: { loans_today: number; returns_today: number; due_today: number; overdue: number; pending_reservations: number; ready_reservations: number }
  expected_returns: Loan[]
  overdue_loans: Loan[]
  pending_reservations: Reservation[]
}

// Poste de prêt : page d'accueil du bibliothécaire ET de l'administrateur, centrée sur le guichet.
// Un seul champ de scan (exemplaire emprunté -> retour ; exemplaire libre ou carte -> emprunt),
// les trois actions du guichet, et uniquement ce qui demande une action aujourd'hui.
export function LibrarianDashboard() {
  useDocumentTitle('Poste de prêt')
  const base = useBase()
  const navigate = useNavigate()
  const toast = useToast()
  const { data, loading, error, reload } = useApi<LibrarianData>('/staff/dashboard')

  // Scan rapide : un exemplaire emprunté -> écran de retour ; un exemplaire libre ou une carte d'adhérent -> nouvel emprunt
  const onCode = async (code: string) => {
    try {
      const res = await resolveScannedCode(code)
      const toReturn = res.kind === 'copy' && res.copy.status === 'emprunte'
      navigate(`${base}/${toReturn ? 'retours' : 'emprunts/nouveau'}?code=${encodeURIComponent(code)}`)
    } catch (e) { toast.error(e) }
  }

  if (loading && !data) return <PageSkeleton />
  if (error || !data) return <ErrorState message={error?.message ?? 'Erreur'} onRetry={reload} />
  const s = data.stats

  const loanList = (loans: Loan[], empty: string) => loans.length === 0 ? <EmptyState title={empty} /> : (
    <ul className="divide-y divide-line">
      {loans.map((l) => (
        <li key={l.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
          <div className="min-w-0">
            <p className="truncate font-medium text-ink">{l.copy?.book?.title}</p>
            <p className="truncate text-xs text-ink-3">{l.member?.first_name} {l.member?.last_name} · {l.copy?.inventory_number}</p>
          </div>
          <span className={`shrink-0 text-xs ${l.status === 'en_retard' ? 'text-red-600' : 'text-ink-3'}`}>{l.status === 'en_retard' ? `${l.days_late} j de retard` : formatDate(l.due_at)}</span>
        </li>
      ))}
    </ul>
  )

  return (
    <div className="space-y-6">
      <PageHeader title="Poste de prêt" description={new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        actions={<>
          <ButtonLink to={`${base}/emprunts/nouveau`} icon={<BookMarked className="size-4" />}>Nouvel emprunt</ButtonLink>
          <ButtonLink to={`${base}/retours`} variant="secondary" icon={<Undo2 className="size-4" />}>Retour</ButtonLink>
          <ButtonLink to={`${base}/adherents?nouveau=1`} variant="secondary" icon={<UserPlus className="size-4" />}>Inscrire</ButtonLink>
        </>} />

      <Card>
        <p className="mb-2 flex items-center gap-2 text-sm font-medium text-ink"><ScanLine className="size-4" /> Recherche rapide par code-barres ou QR code</p>
        <CodeInput onCode={onCode} autoFocus />
      </Card>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Emprunts du jour" value={s.loans_today} icon={<BookMarked className="size-5" />} to={`${base}/emprunts`} />
        <StatCard label="Retours du jour" value={s.returns_today} icon={<CircleCheck className="size-5" />} tone="success" hint={`${s.due_today} à rendre aujourd'hui`} />
        <StatCard label="En retard" value={s.overdue} icon={<TriangleAlert className="size-5" />} tone="danger" to={`${base}/emprunts?status=en_retard`} />
        <StatCard label="Réservations à traiter" value={s.pending_reservations + s.ready_reservations} icon={<CalendarClock className="size-5" />} tone="warning" hint={`${s.pending_reservations} à valider · ${s.ready_reservations} à retirer`} to={`${base}/reservations`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <Card title="Emprunts en retard" padded={false} action={<ButtonLink to={`${base}/emprunts?status=en_retard`} variant="ghost" size="sm">Tout voir</ButtonLink>}>{loanList(data.overdue_loans, 'Aucun retard 🎉')}</Card>
        <Card title="Réservations à traiter" padded={false} action={<ButtonLink to={`${base}/reservations`} variant="ghost" size="sm">Gérer</ButtonLink>}>
          {data.pending_reservations.length === 0 ? <EmptyState title="Aucune réservation à traiter" /> : (
            <ul className="divide-y divide-line">
              {data.pending_reservations.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                  <div className="min-w-0"><p className="truncate font-medium text-ink">{r.book?.title}</p><p className="text-xs text-ink-3">{r.member?.first_name} {r.member?.last_name}</p></div>
                  <Badge tone={reservationStatus[r.status].tone}>{reservationStatus[r.status].label}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Retours attendus (3 prochains jours)" padded={false} className="lg:col-span-2 xl:col-span-1">{loanList(data.expected_returns, 'Aucun retour attendu')}</Card>
      </div>
    </div>
  )
}
