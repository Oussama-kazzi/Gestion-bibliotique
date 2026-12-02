import { Heart } from 'lucide-react'
import { Link } from 'react-router'
import { useFavorites } from '../lib/favorites'
import { authorsOf } from '../lib/format'
import type { Book } from '../lib/types'
import { BookCover } from './BookCover'

// Disponibilité écrite en toutes lettres (pas seulement une couleur), contraste suffisant sur ivoire et en mode sombre
export function availabilityText(available: number) {
  if (available <= 0) return 'Indisponible · réservable'
  return `${available} disponible${available > 1 ? 's' : ''}`
}

export function AvailabilityDot({ available }: { available: number }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${available > 0 ? 'text-brand-700 dark:text-brand-300' : 'text-wood dark:text-accent-300'}`}>
      <span className={`size-2 shrink-0 rounded-full ${available > 0 ? 'bg-brand-500' : 'bg-accent-600'}`} aria-hidden />
      {availabilityText(available)}
    </span>
  )
}

export function FavoriteButton({ bookId, title, className = '' }: { bookId: number; title: string; className?: string }) {
  const { isFavorite, toggle } = useFavorites()
  const active = isFavorite(bookId)
  return (
    <button
      type="button"
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(bookId) }}
      aria-pressed={active}
      aria-label={active ? `Retirer « ${title} » des favoris` : `Ajouter « ${title} » aux favoris`}
      className={`inline-flex size-9 items-center justify-center rounded-full bg-paper text-ink shadow-md ring-1 ring-line transition-transform hover:scale-105 dark:bg-surface ${className}`}
    >
      <Heart className={`size-4 ${active ? 'fill-[#9b3b2f] text-[#9b3b2f]' : ''}`} />
    </button>
  )
}

// Carte de livre sobre : couverture entière (non rognée), titre, auteur, disponibilité.
// Toute la carte est un seul lien (un seul arrêt au clavier, nom = titre + auteur + disponibilité) ; le bouton favori reste à part.
export function BookCard({ book, basePath = '/catalogue', showFavorite = true, showCategory = false }: {
  book: Book; basePath?: string; showFavorite?: boolean; showCategory?: boolean
}) {
  return (
    <article className="group relative">
      <Link
        to={`${basePath}/${book.id}`}
        className="block rounded-[20px] outline-offset-4 focus-visible:outline-2"
      >
        <div className="surface-card px-[9%] pt-[9%] transition-shadow duration-300 group-hover:shadow-[inset_0_1px_0_rgb(32_36_32/0.06),0_26px_48px_-24px_rgb(0_0_0/0.34)]">
          <div className="transition-transform duration-500 ease-[var(--ease-editorial)] group-hover:-translate-y-1.5">
            <BookCover book={book} fit="contain" />
          </div>
        </div>
        <div className="mt-3">
          {showCategory && book.category && <p className="text-xs font-semibold text-accent-700 dark:text-accent-400">{book.category.name}</p>}
          <h3 className="line-clamp-2 font-display text-[1.05rem] font-semibold leading-snug text-ink group-hover:text-brand-600" title={book.title}>{book.title}</h3>
          <p className="mt-0.5 line-clamp-1 text-[0.95rem] text-ink-2" title={authorsOf(book)}>{authorsOf(book)}</p>
          {book.available_copies_count !== undefined && <div className="mt-1.5"><AvailabilityDot available={book.available_copies_count} /></div>}
        </div>
      </Link>
      {showFavorite && <FavoriteButton bookId={book.id} title={book.title} className="absolute right-2 top-2 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100" />}
    </article>
  )
}

// Variante « liste » (vue liste du catalogue)
export function BookRow({ book, basePath = '/catalogue' }: { book: Book; basePath?: string }) {
  return (
    <article className="group relative flex gap-5 border-b border-line py-5">
      <Link to={`${basePath}/${book.id}`} className="surface-card w-20 shrink-0 p-2 sm:w-24" tabIndex={-1} aria-hidden>
        <BookCover book={book} fit="contain" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="font-display text-xl font-semibold text-ink">
          <Link to={`${basePath}/${book.id}`} className="hover:text-brand-600 focus-visible:underline">{book.title}</Link>
        </h3>
        <p className="text-[0.95rem] text-ink-2">{authorsOf(book)}{book.published_at && ` · ${new Date(book.published_at).getFullYear()}`}{book.category && ` · ${book.category.name}`}</p>
        {book.description && <p className="mt-2 line-clamp-2 max-w-3xl text-[0.95rem] text-ink-3">{book.description}</p>}
        <div className="mt-auto flex items-center gap-4 pt-3">
          {book.available_copies_count !== undefined && <AvailabilityDot available={book.available_copies_count} />}
          <FavoriteButton bookId={book.id} title={book.title} className="size-8 shadow-none" />
        </div>
      </div>
    </article>
  )
}

// Grille responsive : 2 colonnes (mobile), 3-4 (tablette), 5-6 (grand écran)
export function BookGrid({ books, basePath }: { books: Book[]; basePath?: string }) {
  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {books.map((b) => <div key={b.id} data-book><BookCard book={b} basePath={basePath} /></div>)}
    </div>
  )
}
