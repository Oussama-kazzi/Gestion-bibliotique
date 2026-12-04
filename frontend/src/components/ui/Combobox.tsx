import { Check, ChevronDown, LoaderCircle, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { api } from '../../lib/api'
import { useDebounce } from '../../lib/hooks'
import { controlClass } from './Form'

// Liste déroulante avec recherche. Les options sont chargées depuis l'API pendant la frappe.
// Utilisation clavier : flèches haut/bas, Entrée pour choisir, Échap pour fermer.
export function Combobox<T>({ label, value, onChange, fetchUrl, getKey, getLabel, renderOption, placeholder = 'Rechercher…', error, required, autoFocus }: {
  label: string
  value: T | null
  onChange: (value: T | null) => void
  fetchUrl: (search: string) => string
  getKey: (item: T) => number | string
  getLabel: (item: T) => string
  renderOption?: (item: T) => ReactNode
  placeholder?: string
  error?: string
  required?: boolean
  autoFocus?: boolean
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [items, setItems] = useState<T[]>([])
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(0)
  // Valeur choisie de l'extérieur (ex. carte d'adhérent scannée) : on referme la liste pour afficher le choix
  const [prevValue, setPrevValue] = useState(value)
  if (value !== prevValue) {
    setPrevValue(value)
    if (value) setOpen(false)
  }
  const debounced = useDebounce(search, 250)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setLoading(true)
    api.get<{ data: T[] } | T[]>(fetchUrl(debounced))
      .then((res) => { if (!cancelled) { setItems(Array.isArray(res) ? res : res.data); setActive(0) } })
      .catch(() => { if (!cancelled) setItems([]) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [debounced, open, fetchUrl])

  useEffect(() => {
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const choose = (item: T) => {
    onChange(item)
    setOpen(false)
    setSearch('')
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, items.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter' && open && items[active]) { e.preventDefault(); choose(items[active]) }
    else if (e.key === 'Escape') setOpen(false)
  }

  return (
    <div ref={box} className="relative">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label} {required && <span className="text-red-600" aria-hidden>*</span>}
      </label>
      {value && !open ? (
        <div className={`${controlClass} flex h-10 items-center justify-between`}>
          <span className="truncate">{getLabel(value)}</span>
          <button type="button" onClick={() => { onChange(null); setOpen(true) }} className="ml-2 text-ink-3 hover:text-ink" aria-label={`Effacer ${label}`}>
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <div className="relative">
          <input
            id={id}
            role="combobox"
            aria-expanded={open}
            aria-controls={`${id}-list`}
            aria-autocomplete="list"
            aria-invalid={!!error}
            autoComplete="off"
            autoFocus={autoFocus}
            className={`${controlClass} h-10 pr-8`}
            placeholder={placeholder}
            value={search}
            onFocus={() => setOpen(true)}
            onChange={(e) => { setSearch(e.target.value); setOpen(true) }}
            onKeyDown={onKeyDown}
          />
          <ChevronDown className="pointer-events-none absolute right-2.5 top-3 size-4 text-ink-3" aria-hidden />
        </div>
      )}
      {open && (
        <ul id={`${id}-list`} role="listbox" className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-line bg-surface py-1 shadow-lg">
          {loading && <li className="flex items-center gap-2 px-3 py-2 text-sm text-ink-3"><LoaderCircle className="size-4 animate-spin" /> Recherche…</li>}
          {!loading && items.length === 0 && <li className="px-3 py-2 text-sm text-ink-3">Aucun résultat</li>}
          {!loading && items.map((item, i) => (
            <li
              key={getKey(item)}
              role="option"
              aria-selected={value ? getKey(value) === getKey(item) : false}
              onMouseDown={(e) => { e.preventDefault(); choose(item) }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm ${i === active ? 'bg-brand-50 text-brand-900 dark:bg-brand-500/15 dark:text-brand-100' : 'text-ink'}`}
            >
              <span className="min-w-0 flex-1">{renderOption ? renderOption(item) : getLabel(item)}</span>
              {value && getKey(value) === getKey(item) && <Check className="size-4 shrink-0" />}
            </li>
          ))}
        </ul>
      )}
      {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  )
}
