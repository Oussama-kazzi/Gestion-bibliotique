import { BookMarked, CalendarClock, HandCoins, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { BookCard } from '../../components/BookCard'
import { BookCover } from '../../components/BookCover'
import { ButtonLink } from '../../components/ui/Button'
import { Card, StatCard } from '../../components/ui/Card'
import { Alert, Badge, EmptyState, ErrorState, PageSkeleton } from '../../components/ui/Feedback'
import { useAuth } from '../../lib/auth'
import { authorsOf, daysUntil, formatDate, formatMoney, loanStatus } from '../../lib/format'
import { useApi, useDocumentTitle } from '../../lib/hooks'
import type { Book, Loan, Member, Reservation } from '../../lib/types'

interface DashboardData {
  member: Member
  loans: Loan[]
  overdue_count: number
  reservations: Reservation[]
  unpaid_penalties: number
  recommended: Book[]
}

// Accueil de l'adhérent : l'essentiel en un coup d'œil (alertes, compteurs, livres en cours, suggestions).
// Le détail est dans les pages dédiées : réservations, favoris, carte, notifications (cloche).
export function MemberDashboard() {
  useDocumentTitle('Mon tableau de bord')
  const { user } = useAuth()
  const { data, loading, error, reload } = useApi<DashboardData>('/me/dashboard')

  if (loading && !data) return <PageSkeleton />
  if (error || !data) return <ErrorState message={error?.message ?? 'Erreur'} onRetry={reload} />
  const expiresIn = daysUntil(data.member.expires_at)
  const ready = data.reservations.filter((r) => r.status === 'disponible')
  const hour = new Date().getHours()

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-xl bg-brand-800 px-6 py-8 text-ivory sm:px-10">
        <div className="paper-grain absolute inset-0" aria-hidden />
        <p className="chapter-label relative text-accent-400">Votre espace de lecture</p>
        <h1 className="relative mt-3 font-display text-[clamp(1.9rem,1.4rem+1.6vw,3rem)] font-semibold leading-tight">
          {hour < 18 ? 'Bonjour' : 'Bonsoir'}, <em className="font-normal italic text-accent-300">{user?.member?.first_name ?? user?.name}</em>.
        </h1>
        <p className="relative mt-2 max-w-xl text-ivory/75">
          {data.loans.length === 0 ? 'Aucun livre en cours : le catalogue vous attend.' : `${data.loans.length} livre${data.loans.length > 1 ? 's' : ''} en cours de lecture. Voici l'essentiel de votre activité.`}
        </p>
      </div>

      {data.overdue_count > 0 && <Alert tone="danger" title="Retour en retard">Vous avez {data.overdue_count} emprunt(s) en retard. Une pénalité s'applique chaque jour : rapportez vos livres au plus vite.</Alert>}
      {ready.map((r) => (
        <Alert key={r.id} tone="success" title="Votre réservation est disponible">« {r.book?.title} » vous attend à l'accueil jusqu'au {formatDate(r.pickup_deadline)}.</Alert>
      ))}
      {expiresIn <= 30 && <Alert tone={expiresIn < 0 ? 'danger' : 'warning'} title="Adhésion">{expiresIn < 0 ? `Votre adhésion a expiré le ${formatDate(data.member.expires_at)}.` : `Votre adhésion expire dans ${expiresIn} jour(s).`} Renouvelez-la à l'accueil.</Alert>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Emprunts en cours" value={data.loans.length} icon={<BookMarked className="size-5" />} to="/espace/emprunts" />
        <StatCard label="En retard" value={data.overdue_count} icon={<TriangleAlert className="size-5" />} tone={data.overdue_count ? 'danger' : 'neutral'} to="/espace/emprunts" />
        <StatCard label="Réservations actives" value={data.reservations.length} icon={<CalendarClock className="size-5" />} tone="warning" to="/espace/reservations" />
        <StatCard label="Pénalités à régler" value={formatMoney(data.unpaid_penalties)} icon={<HandCoins className="size-5" />} tone={data.unpaid_penalties > 0 ? 'danger' : 'success'} to="/espace/penalites" />
      </div>

      <Card title="Mes emprunts en cours" action={<Link to="/espace/emprunts" className="text-sm font-medium text-brand-600 hover:underline">Tout voir</Link>} padded={false}>
          {data.loans.length === 0 ? (
            <EmptyState title="Aucun emprunt en cours" description="Parcourez le catalogue et réservez votre prochaine lecture." action={<ButtonLink to="/espace/catalogue" size="sm">Voir le catalogue</ButtonLink>} />
          ) : (
            <ul className="divide-y divide-line">
              {data.loans.map((loan) => {
                const days = daysUntil(loan.due_at)
                // Progression du prêt : part de la durée déjà écoulée (entre l'emprunt et la date de retour)
                const total = Math.max(1, -daysUntil(loan.borrowed_at) + days)
                const elapsed = Math.min(100, Math.max(0, Math.round((-daysUntil(loan.borrowed_at) / total) * 100)))
                return (
                  <li key={loan.id} className="flex items-center gap-4 px-5 py-3">
                    <div className="w-12 shrink-0">{loan.copy?.book && <BookCover book={loan.copy.book} />}</div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-base font-semibold text-ink">{loan.copy?.book?.title}</p>
                      <p className="truncate text-sm text-ink-3">{loan.copy?.book && authorsOf(loan.copy.book)}</p>
                      <div className="mt-2 h-1 w-full max-w-xs overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuenow={elapsed} aria-valuemin={0} aria-valuemax={100} aria-label="Durée du prêt écoulée">
                        <div className={`h-full rounded-full ${days < 0 ? 'bg-red-600' : days <= 2 ? 'bg-accent-500' : 'bg-brand-500'}`} style={{ width: `${days < 0 ? 100 : elapsed}%` }} />
                      </div>
                    </div>
                    <div className="text-right">
                      <Badge tone={loanStatus[loan.status].tone}>{loanStatus[loan.status].label}</Badge>
                      <p className={`mt-1 text-xs ${days < 0 ? 'text-red-600' : days <= 2 ? 'text-amber-700 dark:text-amber-400' : 'text-ink-3'}`}>
                        {days < 0 ? `${-days} j de retard` : days === 0 ? "À rendre aujourd'hui" : `À rendre dans ${days} j (${formatDate(loan.due_at)})`}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
      </Card>

      <section>
        <h2 className="mb-3 font-semibold text-ink">Recommandé pour vous</h2>
        {data.recommended.length === 0 ? <p className="text-sm text-ink-3">Empruntez quelques livres pour recevoir des recommandations.</p> : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {data.recommended.map((b) => <BookCard key={b.id} book={b} basePath="/espace/catalogue" />)}
          </div>
        )}
      </section>
    </div>
  )
}
