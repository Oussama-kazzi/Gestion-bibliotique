import { BookMarked, CalendarClock, CircleCheck, ScanLine, TriangleAlert, Undo2, UserPlus } from 'lucide-react'
import { useNavigate } from 'react-router'
import { CodeInput } from '../../components/Scanner'
import { ButtonLink } from '../../components/ui/Button'
import { Card, PageHeader, StatCard } from '../../components/ui/Card'
import { Badge, EmptyState, ErrorState, PageSkeleton } from '../../components/ui/Feedback'
import { formatDate, memberStatus, reservationStatus } from '../../lib/format'
import { useApi, useDocumentTitle } from '../../lib/hooks'
import { resolveScannedCode } from '../../lib/scan'
import { useToast } from '../../lib/toast'
import type { Loan, Member, Reservation } from '../../lib/types'
import { useBase } from './common'

interface LibrarianData {
  stats: { loans_today: number; returns_today: number; due_today: number; overdue: number; pending_reservations: number; ready_reservations: number }
  today_loans: Loan[]
  today_returns: Loan[]
  expected_returns: Loan[]
  overdue_loans: Loan[]
  pending_reservations: Reservation[]
  recent_members: Member[]
}

// Poste de prêt : écran du bibliothécaire, optimisé pour les opérations quotidiennes.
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

  const loanList = (loans: Loan[], empty: string, showDue = true) => loans.length === 0 ? <EmptyState title={empty} /> : (
    <ul className="divide-y divide-line">
      {loans.map((l) => (
        <li key={l.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
          <div className="min-w-0">
            <p className="truncate font-medium text-ink">{l.copy?.book?.title}</p>
            <p className="truncate text-xs text-ink-3">{l.member?.first_name} {l.member?.last_name} · {l.copy?.inventory_number}</p>
          </div>
          {showDue && <span className={`shrink-0 text-xs ${l.status === 'en_retard' ? 'text-red-600' : 'text-ink-3'}`}>{l.status === 'en_retard' ? `${l.days_late} j de retard` : formatDate(l.due_at)}</span>}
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

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Emprunts du jour" value={s.loans_today} icon={<BookMarked className="size-5" />} />
        <StatCard label="Retours du jour" value={s.returns_today} icon={<CircleCheck className="size-5" />} tone="success" />
        <StatCard label="À rendre aujourd'hui" value={s.due_today} icon={<CalendarClock className="size-5" />} tone="warning" />
        <StatCard label="En retard" value={s.overdue} icon={<TriangleAlert className="size-5" />} tone="danger" to={`${base}/emprunts?status=en_retard`} />
        <StatCard label="Réservations à valider" value={s.pending_reservations} icon={<CalendarClock className="size-5" />} tone="warning" to={`${base}/reservations?status=en_attente`} />
        <StatCard label="Prêtes à retirer" value={s.ready_reservations} icon={<CalendarClock className="size-5" />} tone="success" to={`${base}/reservations?status=disponible`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Retours attendus (3 prochains jours)" padded={false}>{loanList(data.expected_returns, 'Aucun retour attendu')}</Card>
        <Card title="Emprunts en retard" padded={false} action={<ButtonLink to={`${base}/emprunts?status=en_retard`} variant="ghost" size="sm">Tout voir</ButtonLink>}>{loanList(data.overdue_loans, 'Aucun retard 🎉')}</Card>
        <Card title="Emprunts du jour" padded={false}>{loanList(data.today_loans, "Aucun emprunt aujourd'hui")}</Card>
        <Card title="Retours du jour" padded={false}>{loanList(data.today_returns, "Aucun retour aujourd'hui", false)}</Card>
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
        <Card title="Derniers adhérents inscrits" padded={false}>
          <ul className="divide-y divide-line">
            {data.recent_members.map((m) => (
              <li key={m.id}>
                <button onClick={() => navigate(`${base}/adherents/${m.id}`)} className="flex w-full items-center justify-between gap-3 px-5 py-2.5 text-left text-sm hover:bg-surface-2">
                  <span><span className="font-medium text-ink">{m.full_name}</span> <span className="text-xs text-ink-3">{m.membership_number}</span></span>
                  <Badge tone={memberStatus(m).tone}>{memberStatus(m).label}</Badge>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
