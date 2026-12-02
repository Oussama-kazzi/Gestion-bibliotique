import { LayoutGrid, List, Search, SearchX, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { BookGrid, BookRow } from '../../components/BookCard'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback'
import { Pagination } from '../../components/ui/Table'
import { query } from '../../lib/api'
import { useApi, useDebounce, useDocumentTitle } from '../../lib/hooks'
import { gsap, MQ, useGSAP } from '../../lib/motion'
import type { Author, Book, Category, Paginated } from '../../lib/types'

const selectClass =
  'select-chevron h-11 w-full rounded-xl border border-line bg-paper px-3 pr-9 text-[0.95rem] text-ink transition-colors hover:border-ink/30 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 dark:bg-surface'

// Champ de filtre avec libellé visible (lisible, accessible)
function FilterField({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-ink-2">{label}</label>
      {children}
    </div>
  )
}

// Catalogue : recherche instantanée, filtres, tri, vue grille / liste et pagination.
// Tous les filtres sont dans l'adresse (partageable). Utilisé sur le site public et dans l'espace adhérent.
export function CatalogView({ basePath = '/catalogue', defaultSort = 'title', title = 'Catalogue', showTitle = false }: {
  basePath?: string; defaultSort?: string; title?: string; showTitle?: boolean
}) {
  useDocumentTitle(title)
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('q') ?? '')
  const debounced = useDebounce(search, 300)
  const results = useRef<HTMLDivElement>(null)
  const [filtersOpen, setFiltersOpen] = useState(false) // mobile : filtres repliés pour laisser voir les livres

  const filters = {
    q: params.get('q') ?? '',
    category: params.get('category') ?? '',
    author_id: params.get('author_id') ?? '',
    language: params.get('language') ?? '',
    available: params.get('available') === '1',
    sort: params.get('sort') ?? defaultSort,
    page: Number(params.get('page') ?? 1),
  }
  const view = params.get('vue') === 'liste' ? 'liste' : 'grille'

  const update = (changes: Record<string, string | number | boolean>) => {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([k, v]) => (v === '' || v === false ? next.delete(k) : next.set(k, v === true ? '1' : String(v))))
    if (!('page' in changes) && !('vue' in changes)) next.delete('page')
    setParams(next, { replace: true })
  }

  useEffect(() => {
    if (debounced !== filters.q) update({ q: debounced })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced])

  const { data, loading, error, reload } = useApi<Paginated<Book>>(`/catalog${query({ ...filters, available: filters.available ? 1 : '', per_page: 24 })}`)
  const categories = useApi<Category[]>('/categories').data
  const authors = useApi<Author[]>('/authors').data
  const languages = useApi<string[]>('/languages').data

  // Entrée rapide des résultats à chaque changement (ne ralentit pas la recherche)
  useGSAP(() => {
    if (!data) return
    const mm = gsap.matchMedia()
    mm.add(MQ.motion, () => {
      gsap.from(results.current!.querySelectorAll('[data-book]'), { y: 14, opacity: 0, duration: 0.4, ease: 'power2.out', stagger: 0.02, clearProps: 'all' })
    })
    return () => mm.revert()
  }, { dependencies: [data], scope: results })

  // Filtres actifs (pastilles supprimables)
  const chips: { key: string; label: string }[] = []
  if (filters.q) chips.push({ key: 'q', label: `Recherche : « ${filters.q} »` })
  if (filters.category) chips.push({ key: 'category', label: `Catégorie : ${categories?.find((c) => c.slug === filters.category || String(c.id) === filters.category)?.name ?? filters.category}` })
  if (filters.author_id) chips.push({ key: 'author_id', label: `Auteur : ${authors?.find((a) => String(a.id) === filters.author_id)?.name ?? '…'}` })
  if (filters.language) chips.push({ key: 'language', label: `Langue : ${filters.language}` })
  if (filters.available) chips.push({ key: 'available', label: 'Disponibles uniquement' })

  const clearAll = () => { setSearch(''); setParams(view === 'liste' ? { vue: 'liste' } : {}, { replace: true }) }

  return (
    <div>
      {showTitle && <h1 className="mb-6 font-display text-[clamp(1.9rem,1.4rem+1.6vw,2.8rem)] font-semibold text-ink">{title}</h1>}

      {/* Zone de recherche : recherche au premier plan, puis filtres, tri et affichage */}
      <div className="surface-card p-4 sm:p-6">
        <label htmlFor="catalogue-recherche" className="sr-only">Rechercher par titre, auteur ou ISBN</label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-3" aria-hidden />
          <input
            id="catalogue-recherche"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Titre, auteur ou ISBN…"
            aria-label="Rechercher par titre, auteur ou ISBN"
            className="h-14 w-full rounded-lg border border-line bg-paper pl-12 pr-4 text-lg text-ink placeholder:text-ink-3 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 dark:bg-surface-2"
          />
        </div>
        <button type="button" onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen} aria-controls="catalogue-filtres"
          className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-line bg-paper text-[0.95rem] font-semibold text-ink sm:hidden dark:bg-surface">
          <SlidersHorizontal className="size-4" aria-hidden /> {filtersOpen ? 'Masquer les filtres' : 'Filtres et tri'}{chips.filter((c) => c.key !== 'q').length > 0 && ` (${chips.filter((c) => c.key !== 'q').length})`}
        </button>
        <div id="catalogue-filtres" className={`mt-4 grid-cols-1 gap-3 sm:grid sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,0.9fr)_auto] ${filtersOpen ? 'grid' : 'hidden'}`}>
          <FilterField id="filtre-categorie" label="Catégorie">
            <select id="filtre-categorie" aria-label="Catégorie" value={filters.category} onChange={(e) => update({ category: e.target.value })} className={selectClass}>
              <option value="">Toutes</option>
              {categories?.map((c) => <option key={c.id} value={c.slug}>{c.name} ({c.books_count})</option>)}
            </select>
          </FilterField>
          <FilterField id="filtre-auteur" label="Auteur">
            <select id="filtre-auteur" aria-label="Auteur" value={filters.author_id} onChange={(e) => update({ author_id: e.target.value })} className={selectClass}>
              <option value="">Tous</option>
              {authors?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </FilterField>
          <FilterField id="filtre-langue" label="Langue">
            <select id="filtre-langue" aria-label="Langue" value={filters.language} onChange={(e) => update({ language: e.target.value })} className={selectClass}>
              <option value="">Toutes</option>
              {languages?.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </FilterField>
          <FilterField id="filtre-tri" label="Trier par">
            <select id="filtre-tri" aria-label="Trier par" value={filters.sort} onChange={(e) => update({ sort: e.target.value })} className={selectClass}>
              <option value="title">Titre (A → Z)</option>
              <option value="recent">Nouveautés</option>
              <option value="popular">Les plus empruntés</option>
              <option value="year">Date de publication</option>
            </select>
          </FilterField>
          <div className="flex items-end gap-3 sm:col-span-2 lg:col-span-1">
            <label className="inline-flex h-11 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-line bg-paper px-3 text-[0.95rem] text-ink dark:bg-surface">
              <input type="checkbox" checked={filters.available} onChange={(e) => update({ available: e.target.checked })} className="size-4 accent-brand-700" />
              Disponibles
            </label>
            <div className="flex h-11 rounded-lg border border-line bg-paper p-1 dark:bg-surface" role="group" aria-label="Affichage">
              {([['grille', LayoutGrid, 'Vue en grille'], ['liste', List, 'Vue en liste']] as const).map(([v, Icon, label]) => (
                <button key={v} onClick={() => update({ vue: v === 'grille' ? '' : v })} aria-pressed={view === v} aria-label={label} title={label}
                  className={`inline-flex w-9 items-center justify-center rounded-md transition-colors ${view === v ? 'bg-brand-700 text-ivory' : 'text-ink-2 hover:text-ink'}`}>
                  <Icon className="size-4" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Nombre de résultats et filtres actifs, juste au-dessus de la grille */}
      <div className="mt-6 flex flex-wrap items-center gap-2" aria-live="polite">
        <p className="mr-2 text-[1.05rem] font-semibold text-ink">
          {data ? `${data.total.toLocaleString('fr-FR')} livre${data.total > 1 ? 's' : ''}` : 'Recherche…'}
        </p>
        {chips.map((c) => (
          <button key={c.key} onClick={() => { if (c.key === 'q') setSearch(''); update({ [c.key]: '' }) }}
            className="inline-flex items-center gap-1.5 rounded-full border border-brand-700/30 bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-800 hover:bg-brand-100 dark:bg-surface-3 dark:text-brand-200"
            aria-label={`Retirer le filtre ${c.label}`}>
            {c.label} <X className="size-3.5" aria-hidden />
          </button>
        ))}
        {chips.length > 1 && <button onClick={clearAll} className="text-sm font-semibold text-ink-2 underline underline-offset-4 hover:text-ink">Tout effacer</button>}
      </div>

      <div ref={results} className="mt-6">
        {error ? <ErrorState message={error.message} onRetry={reload} /> : loading && !data ? (
          <div className="grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6" aria-busy="true" aria-label="Chargement des livres">
            {Array.from({ length: 12 }).map((_, i) => <div key={i}><Skeleton className="aspect-[2/3]" /><Skeleton className="mt-3 h-4 w-3/4" /><Skeleton className="mt-2 h-3 w-1/2" /></div>)}
          </div>
        ) : data && data.data.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-surface">
            <EmptyState icon={<SearchX className="size-6" />} title="Aucun livre ne correspond à votre recherche"
              description="Vérifiez l'orthographe, essayez un autre mot-clé ou retirez un filtre."
              action={chips.length > 0 ? <button onClick={clearAll} className="font-semibold text-brand-700 underline underline-offset-4">Effacer tous les filtres</button> : undefined} />
          </div>
        ) : data ? (
          <div className={loading ? 'opacity-60 transition-opacity' : ''}>
            {view === 'liste'
              ? <div className="border-t border-line">{data.data.map((b) => <div key={b.id} data-book><BookRow book={b} basePath={basePath} /></div>)}</div>
              : <BookGrid books={data.data} basePath={basePath} />}
            <Pagination page={data} onChange={(p) => { update({ page: p }); window.scrollTo({ top: 0, behavior: 'smooth' }) }} />
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function CatalogPage({ defaultSort, title = 'Catalogue', subtitle }: { defaultSort?: string; title?: string; subtitle?: string }) {
  return (
    <div className="mx-auto max-w-[1320px] px-4 pb-20 pt-10 sm:px-8 lg:pt-12">
      <div className="mb-8 grid gap-3 md:grid-cols-2 md:items-end md:gap-10">
        <h1 className="font-display text-[clamp(2.1rem,1.5rem+2vw,3.4rem)] font-semibold leading-tight text-ink">{title}</h1>
        <p className="text-[1.05rem] leading-relaxed text-ink-2 md:justify-self-end md:text-right">
          {subtitle ?? 'Recherchez parmi tous les livres de la bibliothèque, par titre, auteur ou ISBN.'}
        </p>
      </div>
      <CatalogView defaultSort={defaultSort} title={title} />
    </div>
  )
}
