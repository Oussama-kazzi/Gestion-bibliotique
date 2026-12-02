import { BookCopy, BookMarked, BookOpen, CalendarClock, CircleCheck, FileChartColumn, HandCoins, Plus, TriangleAlert, Undo2, UserCheck, UserPlus, Users, Wallet } from 'lucide-react'
import { Link } from 'react-router'
import { ChartCard, MultiLineChart, SimpleBarChart, useChartColors } from '../../components/Charts'
import { Card, PageHeader, StatCard } from '../../components/ui/Card'
import { ErrorState, PageSkeleton } from '../../components/ui/Feedback'
import { copyStatus, formatMoney, formatNumber, timeAgo } from '../../lib/format'
import { useApi, useDocumentTitle } from '../../lib/hooks'
import type { CopyStatus } from '../../lib/types'

interface AdminData {
  stats: Record<'books' | 'copies' | 'available_copies' | 'borrowed_copies' | 'members' | 'active_members' | 'active_loans' | 'overdue_loans' | 'pending_reservations', number> & { unpaid_penalties: number; collected_penalties: number }
  charts: {
    activity_by_month: { month: string; label: string; loans: number; returns: number; members: number }[]
    top_books: { id: number; title: string; total: number }[]
    top_categories: { id: number; name: string; total: number }[]
    availability: Partial<Record<CopyStatus, number>>
  }
  recent_activity: { id: number; action: string; description: string; created_at: string; user: { name: string } | null }[]
}

// Tableau de bord administrateur : toutes les valeurs viennent de l'API (requêtes réelles sur la base).
export function AdminDashboard() {
  useDocumentTitle('Tableau de bord')
  const { data, loading, error, reload } = useApi<AdminData>('/admin/dashboard')
  const colors = useChartColors()
  if (loading && !data) return <PageSkeleton />
  if (error || !data) return <ErrorState message={error?.message ?? 'Erreur'} onRetry={reload} />
  const s = data.stats
  const ch = data.charts
  const availability = (Object.keys(copyStatus) as CopyStatus[]).map((k) => ({ status: copyStatus[k].label, total: ch.availability[k] ?? 0 }))

  return (
    <div className="space-y-6">
      <PageHeader title="Tableau de bord" description="Vue d'ensemble de l'activité de la bibliothèque." />

      <section aria-label="Actions rapides" className="flex flex-wrap gap-2">
        {[
          ['/admin/emprunts/nouveau', 'Nouvel emprunt', BookMarked],
          ['/admin/retours', 'Retour', Undo2],
          ['/admin/adherents?nouveau=1', 'Inscrire un adhérent', UserPlus],
          ['/admin/livres/nouveau', 'Ajouter un livre', Plus],
          ['/admin/rapports', 'Rapports', FileChartColumn],
        ].map(([to, label, Icon], i) => {
          const I = Icon as typeof Plus
          return (
            <Link key={to as string} to={to as string}
              className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${i === 0 ? 'bg-brand-700 text-ivory hover:bg-brand-800' : 'border border-line bg-surface text-ink hover:border-accent-500'}`}>
              <I className="size-4" aria-hidden /> {label as string}
            </Link>
          )
        })}
      </section>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
        <StatCard label="Livres (notices)" value={formatNumber(s.books)} icon={<BookOpen className="size-5" />} to="/admin/livres" />
        <StatCard label="Exemplaires physiques" value={formatNumber(s.copies)} icon={<BookCopy className="size-5" />} hint={`${s.available_copies} disponibles · ${s.borrowed_copies} empruntés`} />
        <StatCard label="Adhérents" value={formatNumber(s.members)} icon={<Users className="size-5" />} to="/admin/adherents" hint={`${s.active_members} actifs`} />
        <StatCard label="Adhérents actifs" value={formatNumber(s.active_members)} icon={<UserCheck className="size-5" />} tone="success" />
        <StatCard label="Emprunts en cours" value={formatNumber(s.active_loans)} icon={<BookMarked className="size-5" />} to="/admin/emprunts" />
        <StatCard label="Emprunts en retard" value={formatNumber(s.overdue_loans)} icon={<TriangleAlert className="size-5" />} tone="danger" to="/admin/emprunts?status=en_retard" />
        <StatCard label="Réservations en attente" value={formatNumber(s.pending_reservations)} icon={<CalendarClock className="size-5" />} tone="warning" to="/admin/reservations" />
        <StatCard label="Exemplaires disponibles" value={formatNumber(s.available_copies)} icon={<CircleCheck className="size-5" />} tone="success" />
        <StatCard label="Pénalités impayées" value={formatMoney(s.unpaid_penalties)} icon={<HandCoins className="size-5" />} tone="danger" to="/admin/penalites" />
        <StatCard label="Pénalités encaissées" value={formatMoney(s.collected_penalties)} icon={<Wallet className="size-5" />} tone="success" />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <ChartCard
          title="Emprunts et retours par mois"
          legend={[{ label: 'Emprunts', color: colors.series[0] }, { label: 'Retours', color: colors.series[1] }]}
          table={{ headers: ['Mois', 'Emprunts', 'Retours'], rows: ch.activity_by_month.map((m) => [m.label, m.loans, m.returns]) }}
        >
          <MultiLineChart data={ch.activity_by_month} xKey="label" series={[{ key: 'loans', label: 'Emprunts' }, { key: 'returns', label: 'Retours' }]} />
        </ChartCard>
        <ChartCard title="Nouveaux adhérents par mois" table={{ headers: ['Mois', 'Inscriptions'], rows: ch.activity_by_month.map((m) => [m.label, m.members]) }}>
          <SimpleBarChart data={ch.activity_by_month} xKey="label" yKey="members" label="Inscriptions" />
        </ChartCard>
        <ChartCard title="Livres les plus empruntés" table={{ headers: ['Livre', 'Emprunts'], rows: ch.top_books.map((b) => [b.title, b.total]) }}>
          <SimpleBarChart data={ch.top_books} xKey="title" yKey="total" label="Emprunts" horizontal />
        </ChartCard>
        <ChartCard title="Catégories les plus empruntées" table={{ headers: ['Catégorie', 'Emprunts'], rows: ch.top_categories.map((c) => [c.name, c.total]) }}>
          <SimpleBarChart data={ch.top_categories} xKey="name" yKey="total" label="Emprunts" horizontal />
        </ChartCard>
        <ChartCard title="Répartition des exemplaires par statut" table={{ headers: ['Statut', 'Exemplaires'], rows: availability.map((a) => [a.status, a.total]) }}>
          <SimpleBarChart data={availability} xKey="status" yKey="total" label="Exemplaires" horizontal />
        </ChartCard>
        <Card title="Activité récente" padded={false} action={<Link to="/admin/journal" className="link-underline text-sm font-semibold text-brand-600">Journal complet</Link>}>
          <ol className="divide-y divide-line">
            {data.recent_activity.map((a) => (
              <li key={a.id} className="flex gap-4 px-5 py-3">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent-500" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-ink">{a.description}</p>
                  <p className="text-xs text-ink-3">{a.user?.name ?? 'Système'} · {timeAgo(a.created_at)}</p>
                </div>
              </li>
            ))}
            {data.recent_activity.length === 0 && <li className="px-5 py-6 text-sm text-ink-3">Aucune activité enregistrée.</li>}
          </ol>
        </Card>
      </div>
    </div>
  )
}
