import type { ReactNode } from 'react'
import { Link } from 'react-router'

export function Card({ children, className = '', title, action, padded = true }: {
  children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode; padded?: boolean
}) {
  return (
    <section className={`rounded-2xl border border-line/70 bg-surface shadow-[0_1px_2px_rgb(32_36_32/0.04),0_10px_30px_-18px_rgb(32_36_32/0.18)] ${className}`}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-line/60 px-6 py-4">
          {title && <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>}
          {action}
        </header>
      )}
      <div className={padded ? 'p-6' : ''}>{children}</div>
    </section>
  )
}

export function PageHeader({ title, description, actions, breadcrumbs }: {
  title: string; description?: ReactNode; actions?: ReactNode; breadcrumbs?: { label: string; to?: string }[]
}) {
  return (
    <div className="mb-8">
      {breadcrumbs && (
        <nav aria-label="Fil d'Ariane" className="chapter-label mb-3 text-[0.62rem] text-ink-3">
          <ol className="flex flex-wrap items-center gap-1.5">
            {breadcrumbs.map((b, i) => (
              <li key={i} className="flex items-center gap-1.5">
                {i > 0 && <span aria-hidden>/</span>}
                {b.to ? <Link to={b.to} className="hover:text-ink hover:underline">{b.label}</Link> : <span aria-current="page">{b.label}</span>}
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(1.7rem,1.3rem+1vw,2.4rem)] font-semibold leading-tight tracking-tight text-ink">{title}</h1>
          {description && <p className="mt-1 text-sm text-ink-2">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  )
}

const statTones = {
  brand: 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300',
  success: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
  warning: 'bg-[#f6ecd8] text-accent-700 dark:bg-accent-500/15 dark:text-accent-300',
  danger: 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300',
  neutral: 'bg-surface-3 text-ink-2',
}

export function StatCard({ label, value, icon, tone = 'brand', hint, to }: {
  label: string; value: ReactNode; icon: ReactNode; tone?: keyof typeof statTones; hint?: ReactNode; to?: string
}) {
  const body = (
    <div>
      {/* ligne du haut : libellé + icône ; la valeur dispose ensuite de toute la largeur de la carte */}
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-sm font-medium text-ink-2">{label}</p>
        <div className={`flex size-9 shrink-0 items-center justify-center rounded-xl sm:size-10 ${statTones[tone]}`} aria-hidden>{icon}</div>
      </div>
      {/* div (et non p) : la règle globale « p { text-wrap: pretty } » annulerait le nowrap */}
      <div className="mt-1 font-display text-[clamp(1.3rem,0.95rem+1.4vw,1.75rem)] font-semibold tabular-nums leading-tight text-ink sm:whitespace-nowrap">{value}</div>
      {hint && <p className="mt-1 text-xs text-ink-3">{hint}</p>}
    </div>
  )
  const cls = 'block min-w-0 rounded-2xl border border-line/70 bg-surface p-4 sm:p-5 shadow-[0_1px_2px_rgb(32_36_32/0.04),0_10px_30px_-18px_rgb(32_36_32/0.18)]'
  return to ? <Link to={to} className={`${cls} transition-[transform,box-shadow,border-color] duration-300 ease-[var(--ease-editorial)] hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-[0_2px_4px_rgb(32_36_32/0.05),0_18px_36px_-18px_rgb(32_36_32/0.28)]`}>{body}</Link> : <div className={cls}>{body}</div>
}

// Liste "libellé : valeur" (fiches détaillées)
export function DescriptionList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label}>
          <dt className="text-xs font-medium uppercase tracking-wide text-ink-3">{item.label}</dt>
          <dd className="mt-0.5 text-sm text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
