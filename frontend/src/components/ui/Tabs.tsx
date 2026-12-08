import { Link } from 'react-router'

// Onglets d'une page. Avec « to », chaque onglet est un lien (adresse partageable, bouton Retour du navigateur) ;
// sans « to », un simple bouton qui appelle onChange.
export interface TabItem<K extends string> { key: K; label: string; to?: string }

export function Tabs<K extends string>({ items, value, onChange, label }: {
  items: readonly TabItem<K>[]; value: K; onChange?: (key: K) => void; label: string
}) {
  const cls = (active: boolean) =>
    `whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${active ? 'border-brand-600 text-brand-700 dark:text-brand-300' : 'border-transparent text-ink-2 hover:text-ink'}`
  return (
    <div className="mb-5 flex gap-1 overflow-x-auto border-b border-line" role="tablist" aria-label={label}>
      {items.map((t) => t.to ? (
        <Link key={t.key} to={t.to} role="tab" aria-selected={value === t.key} className={cls(value === t.key)} replace>{t.label}</Link>
      ) : (
        <button key={t.key} type="button" role="tab" aria-selected={value === t.key} onClick={() => onChange?.(t.key)} className={cls(value === t.key)}>{t.label}</button>
      ))}
    </div>
  )
}
