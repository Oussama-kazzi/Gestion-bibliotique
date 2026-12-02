import { ArrowRight, Plus } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { AvailabilityDot, availabilityText } from '../../components/BookCard'
import { BookCover } from '../../components/BookCover'
import { BookOrbitCarousel, type OrbitBook } from '../../components/ui/book-orbit-carousel'
import { StaggerReveal } from '../../components/motion/Motion'
import { ErrorState, Skeleton } from '../../components/ui/Feedback'
import { authorsOf, formatMoney } from '../../lib/format'
import { useApi, useDocumentTitle } from '../../lib/hooks'
import { gsap, MQ, motion, SplitText, useGSAP } from '../../lib/motion'
import { PASTELS } from '../../lib/palette'
import { photo } from '../../lib/photos'
import { useSettings } from '../../lib/settings'
import type { Book, Category } from '../../lib/types'

interface HomeData {
  new_arrivals: Book[]
  popular: Book[]
  categories: Category[]
  stats: { books: number; copies: number; members: number; categories: number; authors: number; loans_completed: number }
}

// Page d'accueil : alternance vert profond (hero, footer), ivoire (découverte) et vert doux (nouveautés).
// Toutes les données viennent de l'API (/api/home) et des paramètres de la bibliothèque : rien n'est inventé.
export function HomePage() {
  useDocumentTitle('Accueil')
  const { data, loading, error, reload } = useApi<HomeData>('/home')

  return (
    <>
      <Hero />
      {error && <div className="mx-auto max-w-5xl px-4 py-10"><ErrorState message={error.message} onRetry={reload} /></div>}
      <Favorites data={data} />
      <CategoriesSection data={data} loading={loading} />
      <NewArrivals data={data} loading={loading} />
      <HowToBorrow />
      <Faq />
    </>
  )
}

// En-tête de section sur deux colonnes : titre fort à gauche, phrase utile ou lien à droite
function SectionHeader({ id, title, aside }: { id: string; title: string; aside?: ReactNode }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 md:items-end md:gap-10">
      <h2 id={id} className="font-display text-[clamp(1.9rem,1.4rem+1.6vw,3rem)] font-semibold leading-tight text-ink">{title}</h2>
      {aside && <div className="space-y-2 text-[1.05rem] leading-relaxed text-ink-2 md:justify-self-end md:text-right">{aside}</div>}
    </div>
  )
}

function TextLink({ to, children, light = false }: { to: string; children: ReactNode; light?: boolean }) {
  return (
    <Link to={to} className={`group inline-flex items-center gap-2 font-semibold underline-offset-4 hover:underline ${light ? 'text-accent-300' : 'text-brand-700 dark:text-brand-300'}`}>
      {children} <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
    </Link>
  )
}

// ---------------- 1 · Hero (ivoire + photo découpée en bandes arrondies) ----------------
// Texte sur fond ivoire à gauche ; à droite, la photo de bibliothèque déborde jusqu'aux bords de la page.
function Hero() {
  const { settings } = useSettings()
  const root = useRef<HTMLElement>(null)
  const hero = photo('salle-lecture-chantilly')

  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add(MQ.motion, () => {
      const split = SplitText.create('[data-hero-title]', { type: 'lines', mask: 'lines' })
      gsap.timeline({ defaults: { ease: motion.ease.expo } })
        .from(split.lines, { yPercent: 105, duration: 1.1, stagger: 0.08 })
        .from('[data-hero-text]', { y: 16, opacity: 0, duration: 0.8, stagger: 0.08 }, 0.35)
        .from('[data-hero-image]', { xPercent: 4, opacity: 0, duration: 1.2 }, 0.1)
      return () => split.revert()
    })
    return () => mm.revert()
  }, { scope: root })

  return (
    <section ref={root} className="relative overflow-hidden bg-surface-2" aria-labelledby="hero-title">
      <div className="relative mx-auto grid max-w-[1320px] items-center px-4 sm:px-8 lg:min-h-[34rem] lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <div className="relative z-10 py-12 lg:py-20 lg:pr-6">
          <h1 id="hero-title" data-hero-title className="font-display text-[clamp(2.4rem,1.5rem+3.2vw,4.3rem)] font-semibold leading-[1.05] tracking-[-0.015em] text-brand-700 dark:text-brand-300">
            Chaque livre ouvre un <em className="font-normal italic text-accent-700 dark:text-accent-400">nouveau</em> monde.
          </h1>
          <p data-hero-text className="mt-6 max-w-md text-lg leading-relaxed text-ink-2">
            Explorez la collection de {settings.library_name}, réservez en ligne et retrouvez le plaisir de lire.
          </p>
          <div data-hero-text className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link to="/catalogue" className="inline-flex h-12 items-center gap-2 rounded-full bg-accent-700 px-7 font-semibold text-paper shadow-md transition-colors hover:bg-[#5f4a26]">
              Explorer le catalogue <ArrowRight className="size-4" aria-hidden />
            </Link>
            <TextLink to="/nouveautes">Voir les nouveautés</TextLink>
          </div>
        </div>

        {/* Photo : pleine largeur sur mobile, collée aux bords haut / droite / bas sur grand écran */}
        <div data-hero-image className="relative -mx-4 aspect-[4/3] sm:-mx-8 lg:absolute lg:inset-y-0 lg:left-[40%] lg:mx-0 lg:aspect-auto"
          // sur grand écran, la photo dépasse le conteneur jusqu'au bord droit de la fenêtre (la section coupe le surplus)
          style={{ right: 'calc((100vw - min(100vw, 1320px)) / -2 - 2rem)' }}>
          <HeroPhoto src={hero.src} mobileSrc={hero.src.replace('-1600', '-800')} alt={hero.alt} />
        </div>
      </div>
    </section>
  )
}

// Photo du hero découpée par des bandes horizontales aux extrémités arrondies (comme des étagères),
// chacune s'arrêtant à une position différente, avec quelques cercles ivoire près des extrémités.
// Les bandes sont calculées en pixels à partir de la taille réelle (ResizeObserver) : les bouts restent
// de vrais demi-cercles à toutes les tailles d'écran.
const BANDS = [0.24, 0.07, 0.17, 0.02] // début de chaque bande (part de la largeur), de haut en bas

function HeroPhoto({ src, mobileSrc, alt }: { src: string; mobileSrc: string; alt: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const id = useId().replace(/:/g, '')

  useEffect(() => {
    const el = box.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Les bandes glissent depuis la droite à l'apparition (sauf mouvement réduit)
  useGSAP(() => {
    if (!size.w) return
    const mm = gsap.matchMedia()
    mm.add(MQ.motion, () => {
      gsap.from(box.current!.querySelectorAll('[data-band]'), { attr: { x: size.w }, duration: 1.1, ease: motion.ease.expo, stagger: 0.09, delay: 0.15 })
      gsap.from(box.current!.querySelectorAll('[data-dot]'), { attr: { r: 0 }, duration: 0.6, ease: 'back.out(2)', stagger: 0.1, delay: 0.9 })
    })
    return () => mm.revert()
  }, { scope: box, dependencies: [size.w > 0] })

  const { w, h } = size
  const bandH = h / BANDS.length
  const r = bandH / 2
  return (
    <div ref={box} className="h-full w-full">
      {w > 0 && (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={alt} className="block">
          <defs>
            <clipPath id={id}>
              {BANDS.map((start, i) => (
                // rectangle à coins très arrondis, prolongé au-delà du bord droit (seul le bout gauche est visible)
                <rect key={i} data-band x={start * w} y={i * bandH} width={w - start * w + bandH} height={bandH + 0.5} rx={r} ry={r} />
              ))}
            </clipPath>
          </defs>
          <image href={w < 700 ? mobileSrc : src} x="0" y="0" width={w} height={h} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id})`} />
          {/* un cercle ivoire au centre de l'extrémité arrondie de chaque bande (centre vertical de la bande) */}
          {BANDS.map((start, i) => (
            <circle key={i} data-dot cx={start * w + r} cy={i * bandH + r} r={Math.max(7, bandH * 0.13)} className="fill-[var(--surface-2)]" />
          ))}
        </svg>
      )}
    </div>
  )
}

// ---------------- 2 · Explorer les rayons (cartes accordées à « Coups de cœur ») ----------------
function CategoriesSection({ data, loading }: { data: HomeData | null; loading: boolean }) {
  // Grande carte : « Littérature marocaine » (sinon le rayon le plus fourni) ; puis les 4 rayons suivants
  const all = data?.categories ?? []
  const featured = all.find((c) => c.slug === 'litterature-marocaine') ?? all[0]
  const others = all.filter((c) => c !== featured).slice(0, 4)
  return (
    <section className="mx-auto max-w-[1320px] px-4 pb-16 pt-6 sm:px-8 lg:pb-24 lg:pt-8" aria-labelledby="cat-title">
      <SectionHeader id="cat-title" title="Explorer les rayons"
        aside={<><p>Les rayons les plus fournis de la bibliothèque.</p><TextLink to="/categories">Toutes les catégories</TextLink></>} />
      <StaggerReveal className="mt-10 grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 lg:grid-cols-4 lg:grid-rows-2" deps={[all.length]}>
        {loading && !data && Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className={i === 0 ? 'h-[26rem] min-[360px]:col-span-2 lg:row-span-2 lg:h-auto' : 'h-60'} />
        ))}
        {featured && <ShelfCard category={featured} number={1} big />}
        {others.map((c, i) => <ShelfCard key={c.id} category={c} number={i + 2} />)}
      </StaggerReveal>
    </section>
  )
}

type ShelfCategory = Category & { sample_books?: Pick<Book, 'id' | 'title' | 'isbn' | 'cover_url'>[] }

// Fiche de rayon accordée à « Coups de cœur » juste au-dessus : carte arrondie claire à ombre douce, badge pastel
// avec un grand chiffre (comme « 25 emprunts au total »), surtitre doré, titre en Inter, lien « → Parcourir ».
// La structure de fiche de catalogue est gardée : numéro de rayon, filet, couvertures droites (vraies seulement, 0 à 3).
function ShelfCard({ category, number, big = false }: { category: ShelfCategory; number: number; big?: boolean }) {
  const covers = (category.sample_books ?? []).filter((b) => b.cover_url).slice(0, big ? 3 : 2)
  const count = category.books_count ?? 0
  const accent = FAVORITE_ACCENTS[(number - 1) % FAVORITE_ACCENTS.length]
  return (
    <Link
      data-stagger
      to={`/catalogue?category=${category.slug}`}
      className={`group relative isolate flex flex-col overflow-hidden rounded-[20px] bg-surface text-ink shadow-[inset_0_1px_0_rgb(32_36_32/0.06),0_18px_40px_-24px_rgb(0_0_0/0.28)] outline-offset-4 transition-[box-shadow,translate] duration-300 hover:shadow-[inset_0_1px_0_rgb(32_36_32/0.06),0_26px_48px_-24px_rgb(0_0_0/0.34)] focus-visible:outline-2 focus-visible:outline-brand-700 motion-safe:hover:-translate-y-0.5 ${
        big ? 'p-7 min-[360px]:col-span-2 sm:p-9 lg:row-span-2' : 'p-5 sm:p-6'
      }`}
    >
      {/* arc pastel en fond, comme l'arc de « Coups de cœur » (décoratif) */}
      {big && (
        <svg aria-hidden className="pointer-events-none absolute -right-24 -top-28 -z-10 h-[26rem] w-[34rem] opacity-40" viewBox="0 0 540 420">
          <path d="M40 360 C 120 120, 380 40, 520 60 L 520 150 C 400 140, 200 210, 130 400 Z" fill={accent} />
        </svg>
      )}

      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className={`font-semibold text-accent-700 dark:text-accent-400 ${big ? 'text-sm' : 'text-xs'}`}>Rayon {String(number).padStart(2, '0')}</p>
          <h3 className={big
            ? 'mt-2 text-[clamp(1.6rem,1rem+2.6vw,3.2rem)] font-extrabold uppercase leading-[1.02] tracking-[-0.02em] text-brand-800 dark:text-ink'
            : 'mt-1.5 text-[1.1rem] font-semibold leading-snug sm:text-[1.3rem] tracking-[-0.01em] text-ink'}>
            {category.name}
          </h3>
        </div>
        {/* badge pastel : nombre réel de livres du rayon */}
        <span className="sr-only">{count} livre{count > 1 ? 's' : ''}</span>
        <div aria-hidden className={`shrink-0 items-end gap-2 ${big ? 'flex' : 'hidden sm:flex'}`}>
          <span className={`flex items-start rounded-[10px] font-bold leading-none tracking-[-0.04em] text-[#1f241f] ${big ? 'h-[62px] min-w-[46px] px-2.5 pt-1 text-[2.1rem]' : 'h-12 min-w-9 px-2 pt-1 text-[1.6rem]'}`} style={{ background: accent }}>
            {count}
          </span>
          {big && <span className="hidden pb-1 text-xs text-ink-2 sm:inline">livre{count > 1 ? 's' : ''}<br />dans le rayon</span>}
        </div>
      </div>
      {big && category.description && <p className="mt-4 max-w-md text-[1.05rem] leading-relaxed text-ink-2">{category.description}</p>}

      <div aria-hidden className={`flex-1 ${big ? 'min-h-6' : 'min-h-5'}`} />
      <div className={`border-t border-line/70 ${big ? 'pt-6' : 'pt-4'}`}>
        <div className="flex items-end justify-between gap-3">
          {covers.length > 0 ? (
            <div aria-hidden className={`items-end gap-2 ${big ? 'flex' : 'hidden sm:flex'}`}>
              {covers.map((b) => (
                <div key={b.id} className={`aspect-[2/3] overflow-hidden rounded-[3px] shadow-[0_8px_14px_-8px_rgb(0_0_0/0.45)] ${big ? 'w-12 sm:w-[4.5rem]' : 'w-10 sm:w-11'}`}>
                  <BookCover book={b} className="h-full" />
                </div>
              ))}
            </div>
          ) : <span />}
          <span className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-ink">
            <ArrowRight className="size-4 transition-transform duration-300 motion-safe:group-hover:translate-x-1" aria-hidden />
            <span className={`group-hover:underline group-hover:underline-offset-4 ${big ? '' : 'sr-only sm:not-sr-only'}`}>Parcourir</span>
            {!big && <span aria-hidden className="whitespace-nowrap text-ink-2 sm:hidden">{count} livre{count > 1 ? 's' : ''}</span>}
          </span>
        </div>
      </div>
    </Link>
  )
}

// ---------------- 1 bis · Coups de cœur : carrousel en orbite piloté par le défilement ----------------
// Les cinq livres les plus empruntés (données réelles : emprunts, disponibilité, rayon, résumé).
// La scène reste fixée sous l'en-tête (73 px) pendant que la page défile ; chaque portion de défilement montre le livre suivant.
const FAVORITE_ACCENTS = PASTELS

function Favorites({ data }: { data: HomeData | null }) {
  const books = useMemo<OrbitBook[]>(() => (data?.popular ?? []).filter((b) => b.cover_url).slice(0, 5).map((b, i) => {
    const available = b.available_copies_count ?? 0
    const year = b.published_at ? new Date(b.published_at).getFullYear() : null
    return {
      id: b.id,
      title: authorsOf(b),
      subtitle: b.title,
      label: b.title,
      image: b.cover_url!,
      alt: `Couverture de « ${b.title} »`,
      eyebrow: `n° ${i + 1} des plus empruntés`,
      stat: b.loans_count ?? 0,
      statLabel: `emprunt${(b.loans_count ?? 0) > 1 ? 's' : ''} au total`,
      heading: b.category?.name ?? 'Catalogue',
      subheading: [year, b.pages ? `${b.pages} pages` : null, b.language].filter(Boolean).join(' · '),
      description: b.description ?? '',
      details: [`ISBN ${b.isbn}`, b.language, b.shelf_location ? `Cote ${b.shelf_location}` : null, `${b.copies_count ?? 0} exemplaire${(b.copies_count ?? 0) > 1 ? 's' : ''}`].filter((x): x is string => !!x),
      status: availabilityText(available),
      primary: { label: 'Voir le livre', to: `/catalogue/${b.id}` },
      secondary: b.category ? { label: 'Même rayon', to: `/catalogue?category=${b.category.slug}` } : undefined,
      accent: FAVORITE_ACCENTS[i % FAVORITE_ACCENTS.length],
    }
  }), [data])

  if (books.length < 2) return null
  return (
    <section className="bg-surface-2" aria-labelledby="favorites-title">
      <div className="mx-auto max-w-[1320px] px-4 pt-16 sm:px-8 lg:pt-20">
        <SectionHeader id="favorites-title" title="Coups de cœur"
          aside={<p>Les cinq livres les plus empruntés. Faites défiler la page pour passer de l’un à l’autre.</p>} />
      </div>
      <BookOrbitCarousel books={books} offset={73} ariaLabel="Coups de cœur" className="mt-6" />
    </section>
  )
}

// ---------------- 4 · Nouveautés (vert doux, une rangée) ----------------
function NewArrivals({ data, loading }: { data: HomeData | null; loading: boolean }) {
  const books = data?.new_arrivals.slice(0, 6) ?? []
  return (
    <section className="bg-brand-50 dark:bg-surface-3/40" aria-labelledby="new-title">
      <div className="mx-auto max-w-[1320px] px-4 py-16 sm:px-8 lg:py-20">
        <SectionHeader id="new-title" title="Nouveautés" aside={<TextLink to="/nouveautes">Voir toutes les nouveautés</TextLink>} />
        <StaggerReveal className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4 lg:grid-cols-6" deps={[books.length]}>
          {loading && !data && Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="aspect-[2/3]" />)}
          {books.map((b, i) => (
            // une seule rangée : 6 livres sur grand écran, 4 sur tablette (2 × 2 sur téléphone)
            <div key={b.id} data-stagger className={i >= 4 ? 'hidden lg:block' : ''}>
              <NewBook book={b} />
            </div>
          ))}
        </StaggerReveal>
      </div>
    </section>
  )
}

// Livre « nu » : couverture, titre, auteur, disponibilité — sans cadre de carte
function NewBook({ book }: { book: Book }) {
  return (
    <Link to={`/catalogue/${book.id}`} className="group block rounded-md outline-offset-4">
      <div className="transition-transform duration-500 group-hover:-translate-y-1.5">
        <BookCover book={book} fit="contain" />
      </div>
      <h3 className="mt-3 line-clamp-2 font-display text-[1.05rem] font-semibold leading-snug text-ink group-hover:text-brand-600" title={book.title}>{book.title}</h3>
      <p className="mt-0.5 line-clamp-1 text-[0.95rem] text-ink-2">{authorsOf(book)}</p>
      <div className="mt-1.5"><AvailabilityDot available={book.available_copies_count ?? 0} /></div>
    </Link>
  )
}

// ---------------- 5 · Comment emprunter ? (fonctionnement réel de l'application) ----------------
function HowToBorrow() {
  const { settings } = useSettings()
  const p = photo('pile-lampes')
  const steps = [
    {
      title: 'Trouver un livre',
      text: 'Cherchez par titre, auteur ou ISBN dans le catalogue, puis filtrez par catégorie, langue ou disponibilité. Chaque fiche indique le nombre d’exemplaires disponibles et leur emplacement en rayon.',
    },
    {
      title: 'Réserver',
      text: `Avec un compte adhérent, réservez depuis la fiche du livre, même s’il est déjà emprunté. La bibliothèque valide la réservation ; vous êtes notifié quand un exemplaire vous attend et vous avez ${settings.reservation_pickup_days} jours pour venir le chercher.`,
    },
    {
      title: 'Emprunter',
      text: `À l’accueil, présentez votre carte d’adhérent (sa version numérique suffit) : jusqu’à ${settings.max_active_loans} livres pendant ${settings.loan_duration_days} jours. Depuis votre espace, vous pouvez prolonger un emprunt ${settings.max_extensions} fois de ${settings.extension_days} jours si personne ne l’a réservé.`,
    },
  ]
  return (
    <section className="mx-auto max-w-[1320px] px-4 py-16 sm:px-8 lg:py-24" aria-labelledby="how-title">
      <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="overflow-hidden rounded-xl">
          <img src={p.src} srcSet={p.srcSet} sizes="(min-width: 1024px) 50vw, 100vw" alt={p.alt} loading="lazy" className="aspect-[4/3] w-full object-cover" />
        </div>
        <div>
          <h2 id="how-title" className="font-display text-[clamp(1.9rem,1.4rem+1.6vw,3rem)] font-semibold leading-tight text-ink">Comment emprunter ?</h2>
          <ol className="mt-8 space-y-7">
            {steps.map((s, i) => (
              <li key={s.title} className="flex gap-5">
                <span className="flex h-12 w-10 shrink-0 items-start rounded-[10px] px-2 pt-1 text-[1.6rem] font-bold leading-none tracking-[-0.04em] text-[#1f241f]" style={{ background: PASTELS[i % PASTELS.length] }} aria-hidden>{i + 1}</span>
                <div>
                  <h3 className="font-display text-xl font-semibold text-ink">{s.title}</h3>
                  <p className="mt-1.5 leading-relaxed text-ink-2">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link to="/inscription" className="inline-flex h-11 items-center rounded-full bg-brand-700 px-6 font-semibold text-ivory transition-colors hover:bg-brand-800">Créer mon compte</Link>
            <TextLink to="/a-propos">Lire le règlement de prêt</TextLink>
          </div>
        </div>
      </div>
    </section>
  )
}

// ---------------- FAQ (règles réelles de la bibliothèque) ----------------
function Faq() {
  const { settings } = useSettings()
  const money = (n: number) => formatMoney(n, settings.currency)
  const items = [
    ['Comment devenir adhérent ?', `Inscrivez-vous en ligne ou à l'accueil de la bibliothèque. L'adhésion coûte ${money(settings.membership_fee)} et reste valable ${settings.membership_duration_months} mois ; elle se renouvelle à l'accueil.`],
    ['Comment emprunter un livre ?', `Trouvez le livre dans le catalogue, puis présentez-vous à l'accueil avec votre carte d'adhérent (sa version numérique avec QR code suffit). Vous pouvez emprunter jusqu'à ${settings.max_active_loans} livres en même temps.`],
    ["Quelle est la durée d'un emprunt ?", `${settings.loan_duration_days} jours. Depuis votre espace, vous pouvez prolonger un emprunt ${settings.max_extensions} fois de ${settings.extension_days} jours, s'il n'est pas en retard et si personne n'a réservé le livre.`],
    ['Comment réserver un livre ?', `Sur la fiche du livre, cliquez sur « Réserver ». Après validation par la bibliothèque, vous entrez dans la file d'attente ; quand un exemplaire vous est réservé, vous êtes notifié et disposez de ${settings.reservation_pickup_days} jours pour venir le chercher.`],
    ['Comment retourner un livre ?', "Rapportez-le à l'accueil : le bibliothécaire scanne l'exemplaire et le retour est enregistré immédiatement. Le livre est alors proposé à la personne suivante de la file d'attente."],
    ['Comment fonctionnent les pénalités ?', `Chaque jour de retard coûte ${money(settings.daily_penalty_rate)}. Un livre perdu est facturé ${money(settings.lost_book_fee)}. Les pénalités se règlent à l'accueil (paiement partiel possible) ; au-delà de ${money(settings.max_unpaid_penalties)} impayés, les nouveaux emprunts sont suspendus.`],
  ]
  return (
    <section className="border-t border-line bg-surface" aria-labelledby="faq-title">
      <div className="mx-auto grid max-w-[1320px] gap-10 px-4 py-16 sm:px-8 lg:grid-cols-[1fr_1.6fr] lg:py-24">
        <div>
          <h2 id="faq-title" className="font-display text-[clamp(1.9rem,1.4rem+1.6vw,3rem)] font-semibold leading-tight text-ink">Questions fréquentes</h2>
          <p className="mt-4 text-[1.05rem] text-ink-2">Une autre question ? <Link to="/contact" className="font-semibold text-brand-700 underline-offset-4 hover:underline dark:text-brand-300">Contactez-nous</Link>.</p>
        </div>
        <div className="border-t border-line">
          {items.map(([q, a], i) => <FaqItem key={q} question={q} answer={a} index={i} />)}
        </div>
      </div>
    </section>
  )
}

function FaqItem({ question, answer, index }: { question: string; answer: string; index: number }) {
  const [open, setOpen] = useState(index === 0)
  const panel = useRef<HTMLDivElement>(null)
  const icon = useRef<HTMLSpanElement>(null)
  const id = `faq-${index}`

  useGSAP(() => {
    const reduce = window.matchMedia(MQ.reduce).matches
    gsap.to(panel.current, { height: open ? 'auto' : 0, autoAlpha: open ? 1 : 0, duration: reduce ? 0 : 0.45, ease: motion.ease.out })
    gsap.to(icon.current, { rotate: open ? 45 : 0, duration: reduce ? 0 : 0.3, ease: motion.ease.out })
  }, { dependencies: [open] })

  return (
    <div className="border-b border-line">
      <h3>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={id}
          className="flex w-full items-center gap-4 py-5 text-left font-display text-lg font-semibold text-ink hover:text-brand-600 sm:text-xl">
          <span className="flex-1">{question}</span>
          <span ref={icon} className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line" aria-hidden><Plus className="size-4" /></span>
        </button>
      </h3>
      <div ref={panel} id={id} role="region" aria-label={question} className="overflow-hidden"
        style={{ height: index === 0 ? 'auto' : 0, visibility: index === 0 ? 'visible' : 'hidden' }}>
        <p className="max-w-2xl pb-6 text-[1.05rem] leading-relaxed text-ink-2">{answer}</p>
      </div>
    </div>
  )
}
