import { FileSpreadsheet, FileText } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/Card'
import { Alert, EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback'
import { Input, Select } from '../../components/ui/Form'
import { download, query } from '../../lib/api'
import { useApi, useDocumentTitle } from '../../lib/hooks'
import { useToast } from '../../lib/toast'
import { useIsAdmin } from './common'
import { useSearchParams } from 'react-router'
import { Tabs } from '../../components/ui/Tabs'
// Graphiques chargés seulement quand l'administrateur ouvre la vue d'ensemble
const AdminOverview = lazy(async () => ({ default: (await import('../admin/AdminOverview')).AdminOverview }))

const TYPES = [
  ['emprunts', 'Emprunts'], ['retours', 'Retours'], ['retards', 'Emprunts en retard'], ['inventaire', 'Inventaire des exemplaires'],
  ['adherents', 'Adhérents'], ['reservations', 'Réservations'], ['livres_populaires', 'Livres les plus empruntés'],
  ['categories_actives', 'Catégories les plus actives'], ['penalites', 'Pénalités'], ['paiements', 'Paiements'],
] as const
const FINANCIAL = ['penalites', 'paiements']

interface Report { title: string; period: string; columns: Record<string, string>; rows: Record<string, string | number>[] }

// Administrateur : deux onglets, « Vue d'ensemble » (chiffres clés et graphiques) et « Rapports détaillés » (tableaux exportables).
// Bibliothécaire : uniquement les rapports détaillés, sans les rapports financiers.
export function ReportsPage() {
  const isAdmin = useIsAdmin()
  const [params] = useSearchParams()
  const view = isAdmin && params.get('vue') !== 'rapports' ? 'ensemble' : 'rapports'
  useDocumentTitle(isAdmin ? 'Statistiques et rapports' : 'Rapports')
  return (
    <div>
      <PageHeader title={isAdmin ? 'Statistiques et rapports' : 'Rapports'}
        description={isAdmin ? "Vue d'ensemble de l'activité et rapports détaillés par période (export PDF ou Excel)." : 'Données réelles de la base, filtrées par période. Export PDF ou Excel.'} />
      {isAdmin && <Tabs label="Vue" value={view} items={[{ key: 'ensemble', label: "Vue d'ensemble", to: '/admin/rapports' }, { key: 'rapports', label: 'Rapports détaillés', to: '/admin/rapports?vue=rapports' }]} />}
      {view === 'ensemble' ? <Suspense fallback={<Skeleton className="h-80" />}><AdminOverview /></Suspense> : <DetailedReports isAdmin={isAdmin} />}
    </div>
  )
}

function DetailedReports({ isAdmin }: { isAdmin: boolean }) {
  const toast = useToast()
  const firstOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toLocaleDateString('en-CA')
  const [type, setType] = useState('emprunts')
  const [from, setFrom] = useState(firstOfMonth)
  const [to, setTo] = useState(new Date().toLocaleDateString('en-CA'))
  const [exporting, setExporting] = useState<string | null>(null)
  const params = query({ from, to })
  const { data, loading, error, reload } = useApi<Report>(`/staff/reports/${type}${params}`)

  const exportAs = async (format: 'pdf' | 'xlsx') => {
    setExporting(format)
    try {
      await download(`/staff/reports/${type}${query({ from, to, format })}`, `rapport-${type}.${format}`)
    } catch (e) { toast.error(e) } finally { setExporting(null) }
  }

  return (
    <div>
      <div className="mb-5 grid items-end gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]">
        <Select label="Rapport" value={type} onChange={(e) => setType(e.target.value)}>
          {TYPES.filter(([k]) => isAdmin || !FINANCIAL.includes(k)).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </Select>
        <Input label="Du" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input label="Au" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <div className="flex gap-2">
          <Button variant="secondary" icon={<FileText className="size-4" />} loading={exporting === 'pdf'} onClick={() => exportAs('pdf')}>PDF</Button>
          <Button variant="secondary" icon={<FileSpreadsheet className="size-4" />} loading={exporting === 'xlsx'} onClick={() => exportAs('xlsx')}>Excel</Button>
        </div>
      </div>
      {!isAdmin && <div className="mb-4"><Alert tone="info">Les rapports financiers (pénalités, paiements) sont réservés à l'administrateur.</Alert></div>}
      {error ? <ErrorState message={error.message} onRetry={reload} /> : loading && !data ? <Skeleton className="h-80" /> : data && (
        <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
            <p className="font-semibold text-ink">{data.title}</p>
            <p className="text-sm text-ink-3">{data.period} · {data.rows.length} ligne(s)</p>
          </div>
          {data.rows.length === 0 ? <EmptyState title="Aucune donnée pour cette période" /> : (
            <div className="relative max-h-[60vh] overflow-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="sticky top-0 bg-surface-2 text-xs uppercase tracking-wide text-ink-3">
                  <tr>{Object.values(data.columns).map((c) => <th key={c} scope="col" className="px-4 py-2.5 font-medium">{c}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.rows.map((row, i) => (
                    <tr key={i} className={`hover:bg-surface-2 ${loading ? 'opacity-60' : ''}`}>
                      {Object.keys(data.columns).map((k) => <td key={k} className="px-4 py-2 tabular-nums text-ink">{row[k]}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
