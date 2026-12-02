import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Paginated } from '../../lib/types'
import { EmptyState, ErrorState, Skeleton } from './Feedback'

export interface Column<T> {
  header: string
  cell: (row: T) => ReactNode
  className?: string
  hideOnMobile?: boolean
}

// Tableau de données : chargement (squelette), erreur, état vide, et défilement horizontal sur petit écran.
export function DataTable<T>({ columns, rows, loading, error, onRetry, empty, rowKey, caption }: {
  columns: Column<T>[]
  rows: T[] | undefined
  loading?: boolean
  error?: string | null
  onRetry?: () => void
  empty?: { title: string; description?: string; action?: ReactNode }
  rowKey: (row: T) => string | number
  caption?: string
}) {
  if (error) return <ErrorState message={error} onRetry={onRetry} />

  return (
    <div className="relative overflow-x-auto rounded-2xl border border-line/70 bg-surface shadow-[0_1px_2px_rgb(32_36_32/0.04),0_10px_30px_-18px_rgb(32_36_32/0.18)]">
      <table className="w-full min-w-[640px] text-left text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="border-b border-line/70 bg-surface-2/60 text-xs uppercase tracking-[0.06em] text-ink-3">
          <tr>
            {columns.map((c, i) => (
              <th key={i} scope="col" className={`px-5 py-3.5 font-semibold ${c.hideOnMobile ? 'hidden md:table-cell' : ''} ${c.className ?? ''}`}>{c.header}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line/60">
          {loading && !rows?.length
            ? Array.from({ length: 6 }).map((_, i) => (
                <tr key={i}>
                  {columns.map((c, j) => (
                    <td key={j} className={`px-5 py-3.5 ${c.hideOnMobile ? 'hidden md:table-cell' : ''}`}><Skeleton className="h-4 w-full max-w-40" /></td>
                  ))}
                </tr>
              ))
            : rows?.map((row) => (
                <tr key={rowKey(row)} className={`transition-colors duration-200 hover:bg-brand-50/50 dark:hover:bg-white/[0.03] ${loading ? 'opacity-60' : ''}`}>
                  {columns.map((c, j) => (
                    <td key={j} className={`px-5 py-3.5 align-middle text-ink ${c.hideOnMobile ? 'hidden md:table-cell' : ''} ${c.className ?? ''}`}>{c.cell(row)}</td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
      {!loading && rows && rows.length === 0 && <EmptyState title={empty?.title ?? 'Aucun résultat'} description={empty?.description} action={empty?.action} />}
    </div>
  )
}

export function Pagination({ page, onChange }: { page: Pick<Paginated<unknown>, 'current_page' | 'last_page' | 'total' | 'from' | 'to'> | null | undefined; onChange: (p: number) => void }) {
  if (!page || page.last_page <= 1) {
    return page ? <p className="mt-3 text-sm text-ink-3">{page.total} résultat{page.total > 1 ? 's' : ''}</p> : null
  }
  return (
    <nav className="mt-4 flex flex-wrap items-center justify-between gap-3" aria-label="Pagination">
      <p className="text-sm text-ink-3">
        {page.from}–{page.to} sur {page.total}
      </p>
      <div className="flex items-center gap-1">
        <button
          className="inline-flex h-9 items-center gap-1 rounded-xl border border-line bg-surface px-3.5 text-sm font-medium text-ink transition-colors duration-200 hover:bg-surface-2 disabled:opacity-50"
          disabled={page.current_page <= 1}
          onClick={() => onChange(page.current_page - 1)}
        >
          <ChevronLeft className="size-4" /> Précédent
        </button>
        <span className="px-3 text-sm text-ink-2">Page {page.current_page} / {page.last_page}</span>
        <button
          className="inline-flex h-9 items-center gap-1 rounded-xl border border-line bg-surface px-3.5 text-sm font-medium text-ink transition-colors duration-200 hover:bg-surface-2 disabled:opacity-50"
          disabled={page.current_page >= page.last_page}
          onClick={() => onChange(page.current_page + 1)}
        >
          Suivant <ChevronRight className="size-4" />
        </button>
      </div>
    </nav>
  )
}
