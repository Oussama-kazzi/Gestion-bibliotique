import { ArrowLeft, CalendarClock, Heart } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { AvailabilityDot, BookCard } from '../../components/BookCard'
import { BookCover } from '../../components/BookCover'
import { StaggerReveal } from '../../components/motion/Motion'
import { Button, ButtonLink } from '../../components/ui/Button'
import { Alert, Badge, ErrorState, Skeleton } from '../../components/ui/Feedback'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { useFavorites } from '../../lib/favorites'
import { formatDate, reservationStatus } from '../../lib/format'
import { useApi, useDocumentTitle } from '../../lib/hooks'
import { gsap, MQ, motion, useGSAP } from '../../lib/motion'
import { useSettings } from '../../lib/settings'
import { useToast } from '../../lib/toast'
import type { Book, Reservation } from '../../lib/types'

interface BookResponse {
  book: Book
  similar: Book[]
  personal: { is_favorite: boolean; reservation: Reservation | null } | null
}

// Fiche d'un livre. Utilisée sur le site public et dans l'espace adhérent (basePath différent).
export function BookDetailsView({ basePath = '/catalogue' }: { basePath?: string }) {
  const { id } = useParams()
  const { user } = useAuth()
  const { settings } = useSettings()
  const favorites = useFavorites()
  const toast = useToast()
  const { data, loading, error, reload } = useApi<BookResponse>(`/catalog/${id}`)
  const [busy, setBusy] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useDocumentTitle(data?.book.title ?? 'Livre')

  // Révélation : la couverture pivote comme un livre posé, puis les informations apparaissent
  useGSAP(() => {
    if (!data) return
    const mm = gsap.matchMedia()
    mm.add(MQ.motion, () => {
      gsap.timeline({ defaults: { ease: motion.ease.expo } })
        .from('[data-cover]', { rotationY: -28, x: -40, opacity: 0, transformPerspective: 1200, transformOrigin: 'left center', duration: 1.3 })
        .from('[data-info] > *', { y: 22, opacity: 0, stagger: 0.07, duration: 0.8 }, 0.2)
    })
    return () => mm.revert()
  }, { scope: root, dependencies: [data?.book.id] })

  if (loading && !data) {
    return (
      <div className="grid gap-12 md:grid-cols-[minmax(0,340px)_1fr]" aria-busy="true" aria-label="Chargement">
        <Skeleton className="aspect-[2/3]" />
        <div className="space-y-4"><Skeleton className="h-4 w-32" /><Skeleton className="h-14 w-3/4" /><Skeleton className="h-6 w-1/3" /><Skeleton className="h-32" /></div>
      </div>
    )
  }
  if (error || !data) return <ErrorState message={error?.message ?? 'Livre introuvable.'} onRetry={reload} />
  const { book, similar, personal } = data
  const available = book.available_copies_count ?? 0
  const favorite = favorites.enabled ? favorites.isFavorite(book.id) : personal?.is_favorite

  const reserve = async () => {
    setBusy(true)
    try {
      const res = await api.post<{ message: string }>('/me/reservations', { book_id: book.id })
      toast.success(res.message)
      reload()
    } catch (e) { toast.error(e) } finally { setBusy(false) }
  }

  const colophon = [
    ['Auteur', book.authors?.map((a) => a.name).join(', ')],
    ['Catégorie', book.category?.name],
    ['Éditeur', book.publisher?.name],
    ['Publication', book.published_at ? new Date(book.published_at).getFullYear() : null],
    ['Langue', book.language],
    ['Pages', book.pages],
    ['ISBN', book.isbn],
    ['Emplacement', book.shelf_location],
  ].filter(([, v]) => v) as [string, string | number][]

  return (
    <div ref={root}>
      <Link to={basePath} className="link-underline mb-10 inline-flex items-center gap-2 text-sm font-semibold text-ink-2 hover:text-ink">
        <ArrowLeft className="size-4" /> Retour au catalogue
      </Link>
      <div className="grid gap-12 md:grid-cols-[minmax(0,300px)_1fr] lg:grid-cols-[minmax(0,380px)_1fr] lg:gap-20">
        <div className="mx-auto w-56 sm:w-64 md:w-full">
          <div data-cover className="book-spine rounded-[4px] shadow-[0_40px_70px_-25px_rgb(32_36_32/0.55)]">
            <BookCover book={book} className="rounded-[4px]" />
          </div>
          <div className="mx-auto mt-3 h-3 w-[90%] rounded-[50%] bg-ink-black/10 blur-md" aria-hidden />
        </div>

        <div data-info className="min-w-0">
          {book.category && (
            <Link to={`/catalogue?category=${book.category.slug}`} className="chapter-label text-accent-700 hover:text-ink dark:text-accent-400">{book.category.name}</Link>
          )}
          <h1 className="display-lg mt-3 text-ink">{book.title}</h1>
          <p className="mt-3 font-display text-xl italic text-ink-2">
            par{' '}
            {book.authors?.map((a, i) => (
              <span key={a.id}>{i > 0 && ', '}<Link to={`${basePath}?author_id=${a.id}`} className="link-underline not-italic text-ink">{a.name}</Link></span>
            ))}
          </p>
          {book.is_archived && <div className="mt-3"><Badge tone="neutral">Livre archivé</Badge></div>}

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4 border-y border-line py-5">
            <div>
              <AvailabilityDot available={available} />
              <p className="mt-0.5 text-xs text-ink-3">
                {book.copies_count} exemplaire{(book.copies_count ?? 0) > 1 ? 's' : ''}
                {(book.queue_count ?? 0) > 0 && ` · ${book.queue_count} personne(s) en file d'attente`}
              </p>
            </div>
            <div className="flex w-full flex-wrap gap-2 sm:ml-auto sm:w-auto">
              {user?.role === 'adherent' && (
                <>
                  {personal?.reservation ? (
                    <Badge tone={reservationStatus[personal.reservation.status].tone}>Réservation : {reservationStatus[personal.reservation.status].label}</Badge>
                  ) : (
                    <Button onClick={reserve} loading={busy} icon={<CalendarClock className="size-4" />} disabled={book.is_archived} className="rounded-full px-6">Réserver</Button>
                  )}
                  <Button variant="secondary" className="rounded-full" onClick={async () => { await favorites.toggle(book.id); reload() }}
                    icon={<Heart className={`size-4 ${favorite ? 'fill-[#9b3b2f] text-[#9b3b2f]' : ''}`} />} aria-pressed={!!favorite}>
                    {favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                  </Button>
                </>
              )}
              {!user && <ButtonLink to={`/connexion?redirect=/catalogue/${book.id}`} className="rounded-full px-6">Se connecter pour réserver</ButtonLink>}
              {user && user.role !== 'adherent' && <ButtonLink variant="secondary" className="rounded-full" to={`${user.role === 'admin' ? '/admin' : '/gestion'}/livres/${book.id}`}>Gérer ce livre</ButtonLink>}
            </div>
          </div>
          {user?.role === 'adherent' && (
            <p className="mt-3 text-xs text-ink-3">Les réservations sont validées par la bibliothèque. Quand un exemplaire est prêt, vous avez {settings.reservation_pickup_days} jours pour venir le chercher.</p>
          )}
          {personal?.reservation?.pickup_deadline && (
            <div className="mt-4"><Alert tone="success" title="Votre livre vous attend">À retirer avant le {formatDate(personal.reservation.pickup_deadline)}.</Alert></div>
          )}

          {book.description && (
            <section className="mt-10">
              <h2 className="chapter-label text-ink-3">Résumé</h2>
              <p className="mt-3 max-w-2xl font-display text-xl leading-relaxed text-ink first-letter:float-left first-letter:mr-2 first-letter:font-display first-letter:text-6xl first-letter:leading-[0.85] first-letter:text-brand-600">
                {book.description}
              </p>
            </section>
          )}

          <section className="mt-10">
            <h2 className="chapter-label text-ink-3">Colophon</h2>
            <dl className="mt-3 grid max-w-2xl grid-cols-1 sm:grid-cols-2 sm:gap-x-10">
              {colophon.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-b border-dotted border-line py-2.5 text-sm">
                  <dt className="text-ink-3">{label}</dt>
                  <dd className="text-right font-medium text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {book.authors?.filter((a) => a.biography).map((a) => (
            <section key={a.id} className="mt-10 max-w-2xl border-l-2 border-accent-500 pl-5">
              <h2 className="chapter-label text-ink-3">À propos de {a.name}</h2>
              <p className="mt-2 text-ink-2">{a.biography}</p>
            </section>
          ))}
        </div>
      </div>

      {similar.length > 0 && (
        <section className="mt-24 border-t border-line pt-14" aria-labelledby="similar-title">
          <p className="chapter-label text-accent-700 dark:text-accent-400">Sur la même étagère</p>
          <h2 id="similar-title" className="display-md mt-3 text-ink">Dans la même catégorie</h2>
          <StaggerReveal className="mt-10 grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-6" deps={[book.id]}>
            {similar.map((b) => <div key={b.id} data-stagger><BookCard book={b} basePath={basePath} showCategory={false} /></div>)}
          </StaggerReveal>
        </section>
      )}
    </div>
  )
}

export function BookDetailsPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-24 pt-10 sm:px-8 lg:pt-14">
      <BookDetailsView />
    </div>
  )
}
