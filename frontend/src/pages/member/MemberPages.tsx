import { CalendarPlus, Heart, Printer, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { BookGrid } from '../../components/BookCard'
import { BookCover } from '../../components/BookCover'
import { MemberCard } from '../../components/MemberCard'
import { Button, ButtonLink } from '../../components/ui/Button'
import { Card, PageHeader, StatCard } from '../../components/ui/Card'
import { Alert, Badge, EmptyState, ErrorState, PageSkeleton, Skeleton } from '../../components/ui/Feedback'
import { FilterSelect } from '../../components/ui/Form'
import { useConfirm } from '../../components/ui/Modal'
import { DataTable, Pagination } from '../../components/ui/Table'
import { Tabs } from '../../components/ui/Tabs'
import { api, query } from '../../lib/api'
import { authorsOf, daysUntil, formatDate, formatDateTime, formatMoney, loanStatus, paymentMethod, penaltyStatus, penaltyType, reservationStatus } from '../../lib/format'
import { useApi, useDocumentTitle } from '../../lib/hooks'
import { useSettings } from '../../lib/settings'
import { useToast } from '../../lib/toast'
import type { Book, Loan, Member, Paginated, Penalty, Reservation } from '../../lib/types'

// « Mes emprunts » : deux onglets, les emprunts et les pénalités (qui viennent toujours d'un emprunt).
// /espace/emprunts et /espace/penalites restent deux adresses : les notifications envoyées y renvoient.
export function MyLoansPage({ tab = 'emprunts' }: { tab?: 'emprunts' | 'penalites' }) {
  useDocumentTitle(tab === 'penalites' ? 'Mes pénalités' : 'Mes emprunts')
  const { settings } = useSettings()
  return (
    <div>
      <PageHeader title="Mes emprunts" description={`Durée de prêt : ${settings.loan_duration_days} jours · Pénalité de retard : ${formatMoney(settings.daily_penalty_rate)} par jour.`} />
      <Tabs label="Mes emprunts" value={tab} items={[{ key: 'emprunts', label: 'Emprunts', to: '/espace/emprunts' }, { key: 'penalites', label: 'Pénalités', to: '/espace/penalites' }]} />
      {tab === 'penalites' ? <PenaltiesPanel /> : <LoansPanel />}
    </div>
  )
}

function LoansPanel() {
  const toast = useToast()
  const confirm = useConfirm()
  const [status, setStatus] = useState('actifs')
  const [page, setPage] = useState(1)
  const { data, loading, error, reload } = useApi<Paginated<Loan>>(`/me/loans${query({ status, page })}`)

  const extend = async (loan: Loan) => {
    if (!(await confirm({ title: 'Prolonger cet emprunt ?', message: `« ${loan.copy?.book?.title} » : la prolongation est accordée automatiquement si personne n'attend ce livre et si la limite n'est pas atteinte.`, confirmLabel: 'Demander la prolongation' }))) return
    try {
      const res = await api.post<{ message: string }>(`/me/loans/${loan.id}/extend`)
      toast.success(res.message)
      reload()
    } catch (e) { toast.error(e); reload() }
  }

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <FilterSelect label="Afficher" value={status} onChange={(v) => { setStatus(v); setPage(1) }}>
          <option value="actifs">En cours</option><option value="historique">Historique</option><option value="">Tous</option>
        </FilterSelect>
      </div>
      <DataTable
        rowKey={(l) => l.id}
        rows={data?.data}
        loading={loading}
        error={error?.message}
        onRetry={reload}
        caption="Mes emprunts"
        empty={{ title: status === 'actifs' ? 'Aucun emprunt en cours' : 'Aucun emprunt', action: <ButtonLink to="/espace/catalogue" size="sm">Parcourir le catalogue</ButtonLink> }}
        columns={[
          { header: 'Livre', cell: (l) => (
            <div className="flex items-center gap-3">
              <div className="w-10 shrink-0">{l.copy?.book && <BookCover book={l.copy.book} />}</div>
              <div className="min-w-0"><p className="font-medium">{l.copy?.book?.title}</p><p className="text-xs text-ink-3">{l.copy?.book && authorsOf(l.copy.book)}</p></div>
            </div>
          ) },
          { header: 'Emprunté le', cell: (l) => formatDate(l.borrowed_at), hideOnMobile: true },
          { header: 'Retour prévu', cell: (l) => {
            const d = daysUntil(l.due_at)
            return <span>{formatDate(l.due_at)}{l.returned_at === null && <span className={`block text-xs ${d < 0 ? 'text-red-600' : d <= 2 ? 'text-amber-700 dark:text-amber-400' : 'text-ink-3'}`}>{d < 0 ? `${-d} j de retard` : d === 0 ? "Aujourd'hui" : `dans ${d} j`}</span>}</span>
          } },
          { header: 'Rendu le', cell: (l) => formatDate(l.returned_at), hideOnMobile: true },
          { header: 'Statut', cell: (l) => <Badge tone={loanStatus[l.status].tone}>{loanStatus[l.status].label}</Badge> },
          { header: 'Pénalité', cell: (l) => l.penalty ? formatMoney(l.penalty.amount) : l.days_late > 0 ? <span className="text-red-600">≈ {formatMoney(l.estimated_penalty)}</span> : '—' },
          { header: '', className: 'text-right', cell: (l) => l.status === 'en_cours' ? (
            <Button size="sm" variant="secondary" icon={<CalendarPlus className="size-4" />} onClick={() => extend(l)}>Prolonger</Button>
          ) : null },
        ]}
      />
      <Pagination page={data} onChange={setPage} />
    </div>
  )
}

export function MyReservationsPage() {
  useDocumentTitle('Mes réservations')
  const { settings } = useSettings()
  const toast = useToast()
  const confirm = useConfirm()
  const { data, loading, error, reload } = useApi<Reservation[]>('/me/reservations')

  const cancel = async (r: Reservation) => {
    if (!(await confirm({ title: 'Annuler la réservation ?', message: `Vous perdrez votre place dans la file d'attente pour « ${r.book?.title} ».`, confirmLabel: 'Annuler la réservation', danger: true }))) return
    try {
      await api.post(`/me/reservations/${r.id}/cancel`)
      toast.success('Réservation annulée.')
      reload()
    } catch (e) { toast.error(e) }
  }

  return (
    <div>
      <PageHeader title="Mes réservations" description={`Quand votre livre est disponible, vous avez ${settings.reservation_pickup_days} jours pour venir le chercher.`} actions={<ButtonLink to="/espace/catalogue" size="sm">Réserver un livre</ButtonLink>} />
      <DataTable
        rowKey={(r) => r.id}
        rows={data ?? undefined}
        loading={loading}
        error={error?.message}
        onRetry={reload}
        empty={{ title: 'Aucune réservation', description: 'Réservez un livre depuis sa fiche dans le catalogue.' }}
        columns={[
          { header: 'Livre', cell: (r) => <Link to={`/espace/catalogue/${r.book_id}`} className="font-medium hover:underline">{r.book?.title}</Link> },
          { header: 'Réservé le', cell: (r) => formatDate(r.reserved_at), hideOnMobile: true },
          { header: 'Statut', cell: (r) => <Badge tone={reservationStatus[r.status].tone}>{reservationStatus[r.status].label}</Badge> },
          { header: 'Détail', cell: (r) => r.status === 'disponible' ? <span className="text-sm text-emerald-700 dark:text-emerald-400">À retirer avant le {formatDate(r.pickup_deadline)}</span>
            : r.queue_position ? <span className="text-sm text-ink-2">Position {r.queue_position} dans la file</span> : r.cancel_reason ?? '—' },
          { header: '', className: 'text-right', cell: (r) => ['en_attente', 'confirmee', 'disponible'].includes(r.status) ? (
            <Button size="sm" variant="ghost" icon={<X className="size-4" />} onClick={() => cancel(r)}>Annuler</Button>
          ) : null },
        ]}
      />
    </div>
  )
}

function PenaltiesPanel() {
  const { data, loading, error, reload } = useApi<{ penalties: Penalty[]; unpaid_total: number }>('/me/penalties')
  if (loading && !data) return <PageSkeleton />
  if (error || !data) return <ErrorState message={error?.message ?? 'Erreur'} onRetry={reload} />
  const paid = data.penalties.reduce((s, p) => s + Number(p.paid_amount), 0)

  return (
    <div>
      <p className="mb-4 text-sm text-ink-2">Les pénalités se règlent à l'accueil de la bibliothèque (espèces, carte ou virement).</p>
      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <StatCard label="Reste à payer" value={formatMoney(data.unpaid_total)} tone={data.unpaid_total > 0 ? 'danger' : 'success'} icon={<span className="text-sm font-bold">MAD</span>} />
        <StatCard label="Déjà payé" value={formatMoney(paid)} tone="neutral" icon={<span className="text-sm font-bold">MAD</span>} />
      </div>
      {data.penalties.length === 0 ? <Card><EmptyState title="Aucune pénalité" description="Bravo, vous rendez vos livres à temps !" /></Card> : (
        <div className="space-y-3">
          {data.penalties.map((p) => (
            <Card key={p.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-ink">{penaltyType[p.type]}{p.loan?.copy?.book && ` — « ${p.loan.copy.book.title} »`}</p>
                  <p className="text-sm text-ink-3">{formatDate(p.created_at)}{p.days_late > 0 && ` · ${p.days_late} jour(s) de retard`}</p>
                  {p.cancel_reason && <p className="mt-1 text-sm text-ink-2">Motif d'annulation : {p.cancel_reason}</p>}
                </div>
                <div className="text-right">
                  <p className="text-lg font-semibold tabular-nums text-ink">{formatMoney(p.amount)}</p>
                  <Badge tone={penaltyStatus[p.status].tone}>{penaltyStatus[p.status].label}</Badge>
                </div>
              </div>
              {p.payments && p.payments.length > 0 && (
                <ul className="mt-3 space-y-1 border-t border-line pt-3 text-sm text-ink-2">
                  {p.payments.map((pay) => <li key={pay.id}>Paiement de {formatMoney(pay.amount)} le {formatDateTime(pay.paid_at)} ({paymentMethod[pay.method]}) — réf. {pay.reference}</li>)}
                </ul>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

export function MyFavoritesPage() {
  useDocumentTitle('Mes favoris')
  const { data, loading, error, reload } = useApi<Book[]>('/me/favorites')
  return (
    <div>
      <PageHeader title="Mes favoris" description="Les livres que vous avez mis de côté pour plus tard." />
      {error && <ErrorState message={error.message} onRetry={reload} />}
      {loading && !data && <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="aspect-[2/3]" />)}</div>}
      {data && data.length === 0 && <Card><EmptyState icon={<Heart className="size-6" />} title="Aucun favori" description="Ajoutez des livres à vos favoris depuis leur fiche." action={<ButtonLink to="/espace/catalogue" size="sm">Parcourir le catalogue</ButtonLink>} /></Card>}
      {data && data.length > 0 && <BookGrid books={data} basePath="/espace/catalogue" />}
    </div>
  )
}

export function MyCardPage() {
  useDocumentTitle('Ma carte')
  const { data, loading, error, reload } = useApi<{ member: Member }>('/me/card')
  if (loading && !data) return <PageSkeleton />
  if (error || !data) return <ErrorState message={error?.message ?? 'Erreur'} onRetry={reload} />
  return (
    <div>
      <PageHeader title="Ma carte d'adhérent" description="Présentez cette carte (ou son QR code) à l'accueil pour emprunter." actions={<Button variant="secondary" icon={<Printer className="size-4" />} onClick={() => window.print()}>Imprimer</Button>} />
      <MemberCard member={data.member} />
      {!data.member.is_valid && <div className="mx-auto mt-4 max-w-md"><Alert tone="warning">Votre adhésion n'est plus valide. Renouvelez-la à l'accueil pour emprunter de nouveau.</Alert></div>}
    </div>
  )
}
