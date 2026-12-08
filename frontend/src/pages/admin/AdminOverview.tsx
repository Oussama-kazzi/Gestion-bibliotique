import { BookMarked, BookOpen, CalendarClock, HandCoins, Users, Wallet } from 'lucide-react'
import { Link } from 'react-router'
import { ChartCard, MultiLineChart, SimpleBarChart, useChartColors } from '../../components/Charts'
import { Card, StatCard } from '../../components/ui/Card'
import { ErrorState, PageSkeleton } from '../../components/ui/Feedback'
import { formatMoney, formatNumber, timeAgo } from '../../lib/format'
import { useApi } from '../../lib/hooks'

interface AdminData {
  stats: Record<'books' | 'copies' | 'available_copies' | 'borrowed_copies' | 'members' | 'active_members' | 'active_loans' | 'overdue_loans' | 'pending_reservations', number> & { unpaid_penalties: number; collected_penalties: number }
  charts: {
    activity_by_month: { month: string; label: string; loans: number; returns: number; members: number }[]
    top_books: { id: number; title: string; total: number }[]
    top_categories: { id: number; name: string; total: number }[]
  }
  recent_activity: { id: number; action: string; description: string; created_at: string; user: { name: string } | null }[]
}

// Vue d'ensemble chiffrée (administrateur), affichée dans « Statistiques et rapports ».
// Toutes les valeurs viennent de l'API (requêtes réelles sur la base). Chaque chiffre n'apparaît qu'une fois.
export function AdminOverview() {
  const { data, loading, error, reload } = useApi<AdminData>('/admin/dashboard')
  const colors = useChartColors()
  if (loading && !data) return <PageSkeleton />
  if (error || !data) return <ErrorState message={error?.message ?? 'Erreur'} onRetry={reload} />
  const s = data.stats
  const ch = data.charts

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        <StatCard label="Livres" value={formatNumber(s.books)} icon={<BookOpen className="size-5" />} to="/admin/livres" hint={`${formatNumber(s.copies)} exemplaires · ${formatNumber(s.available_copies)} disponibles`} />
        <StatCard label="Adhérents" value={formatNumber(s.members)} icon={<Users className="size-5" />} to="/admin/adherents" hint={`${formatNumber(s.active_members)} actifs`} />
        <StatCard label="Emprunts en cours" value={formatNumber(s.active_loans)} icon={<BookMarked className="size-5" />} to="/admin/emprunts" hint={`${formatNumber(s.overdue_loans)} en retard`} />
        <StatCard label="Réservations en attente" value={formatNumber(s.pending_reservations)} icon={<CalendarClock className="size-5" />} tone="warning" to="/admin/reservations" />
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
        <ChartCard title="Livres les plus empruntés" table={{ headers: ['Livre', 'Emprunts'], rows: ch.top_books.map((b) => [b.title, b.total]) }}>
          <SimpleBarChart data={ch.top_books} xKey="title" yKey="total" label="Emprunts" horizontal />
        </ChartCard>
        <ChartCard title="Catégories les plus empruntées" table={{ headers: ['Catégorie', 'Emprunts'], rows: ch.top_categories.map((c) => [c.name, c.total]) }}>
          <SimpleBarChart data={ch.top_categories} xKey="name" yKey="total" label="Emprunts" horizontal />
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
