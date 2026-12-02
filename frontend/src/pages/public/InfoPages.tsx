import { ArrowUpRight, Clock, Compass, Mail, MapPin, Phone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { AnimatedHeading, ImageReveal, Reveal, StaggerReveal } from '../../components/motion/Motion'
import { ButtonLink } from '../../components/ui/Button'
import { ErrorState, Skeleton } from '../../components/ui/Feedback'
import { formatMoney } from '../../lib/format'
import { useApi, useDocumentTitle } from '../../lib/hooks'
import { categoryPhoto, photo } from '../../lib/photos'
import { PASTELS } from '../../lib/palette'
import { useSettings } from '../../lib/settings'
import { BookMark } from '../../components/layout/Shared'
import type { Category } from '../../lib/types'

function PageIntro({ label, title, subtitle }: { label: string; title: string; subtitle: string }) {
  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-12 pt-12 sm:px-8 lg:pt-20">
      <p className="chapter-label flex items-center gap-3 text-accent-700 dark:text-accent-400"><span>{label}</span><span className="h-px w-10 bg-current opacity-60" aria-hidden /></p>
      <AnimatedHeading as="h1" scroll={false} className="display-lg mt-4 max-w-4xl text-ink">{title}</AnimatedHeading>
      <Reveal scroll={false} delay={0.3}><p className="mt-5 max-w-2xl text-lg text-ink-2">{subtitle}</p></Reveal>
    </div>
  )
}

export function CategoriesPage() {
  useDocumentTitle('Catégories')
  const { data, loading, error, reload } = useApi<Category[]>('/categories')
  return (
    <>
      <PageIntro label="Les rayons" title="Catégories" subtitle="Chaque rayon de la bibliothèque, avec le nombre de livres qui vous y attendent." />
      <div className="mx-auto max-w-[1440px] px-4 pb-24 sm:px-8">
        {error && <ErrorState message={error.message} onRetry={reload} />}
        <StaggerReveal className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" deps={[data?.length]}>
          {loading && Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-[20px]" />)}
          {data?.map((c, i) => {
            const p = categoryPhoto(c.name, i)
            return (
              <Link key={c.id} data-stagger to={`/catalogue?category=${c.slug}`} className="surface-card group flex items-center gap-4 p-4 outline-offset-4 transition-[box-shadow,translate] duration-300 focus-visible:outline-2 focus-visible:outline-brand-700 motion-safe:hover:-translate-y-0.5">
                <div className="size-20 shrink-0 overflow-hidden rounded-[12px]">
                  <img src={p.src.replace('-1600', '-800')} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="chapter-label text-accent-700 dark:text-accent-400">Rayon {String(i + 1).padStart(2, '0')}</span>
                  <h2 className="text-xl font-semibold leading-snug tracking-[-0.01em] text-ink group-hover:underline group-hover:underline-offset-4">{c.name}</h2>
                  {c.description && <p className="mt-0.5 line-clamp-2 text-sm text-ink-3">{c.description}</p>}
                </div>
                <span className="flex h-12 min-w-9 shrink-0 items-start self-start rounded-[10px] px-2 pt-1 text-[1.5rem] font-bold leading-none tracking-[-0.04em] text-[#1f241f]" style={{ background: PASTELS[i % PASTELS.length] }} aria-hidden>{c.books_count ?? 0}</span>
                <span className="sr-only">{c.books_count} livre{(c.books_count ?? 0) > 1 ? 's' : ''}</span>
              </Link>
            )
          })}
        </StaggerReveal>
      </div>
    </>
  )
}

export function AboutPage() {
  useDocumentTitle('À propos')
  const { settings } = useSettings()
  const p = photo('library-of-congress')
  const money = (n: number) => formatMoney(n, settings.currency)
  const rules = [
    ['Durée de prêt', `${settings.loan_duration_days} jours`],
    ['Emprunts simultanés', `${settings.max_active_loans} livres maximum`],
    ['Prolongation', `${settings.max_extensions} fois, ${settings.extension_days} jours`],
    ['Pénalité de retard', `${money(settings.daily_penalty_rate)} par jour`],
    ['Retrait d’une réservation', `${settings.reservation_pickup_days} jours après l’avis`],
    ['Livre perdu', money(settings.lost_book_fee)],
    ['Adhésion', `${money(settings.membership_fee)} pour ${settings.membership_duration_months} mois`],
  ]
  return (
    <>
      <PageIntro label="Notre maison" title={`À propos de ${settings.library_name}`} subtitle="Une bibliothèque ouverte à tous, au cœur du quartier." />
      <div className="mx-auto max-w-[1440px] px-4 pb-24 sm:px-8">
        <ImageReveal src={p.src} srcSet={p.srcSet} sizes="100vw" alt={p.alt} className="aspect-[21/9] rounded-md shadow-lg" scroll={false} delay={0.2} />
        <div className="mt-16 grid gap-14 lg:grid-cols-12">
          <Reveal className="space-y-5 text-lg leading-relaxed text-ink-2 lg:col-span-7">
            <p className="font-display text-2xl leading-snug text-ink">{settings.about_text}</p>
            <p>
              Notre équipe de bibliothécaires vous accueille pour vous conseiller, enregistrer vos emprunts et vos retours,
              et vous aider à trouver le livre qui vous correspond. Avec votre compte en ligne, vous pouvez réserver un livre
              même s'il est déjà emprunté : vous êtes prévenu dès qu'il est disponible.
            </p>
            <div className="flex flex-wrap gap-3 pt-3">
              <ButtonLink to="/catalogue" className="rounded-full px-6">Voir le catalogue</ButtonLink>
              <ButtonLink to="/inscription" variant="secondary" className="rounded-full px-6">Devenir adhérent</ButtonLink>
            </div>
          </Reveal>
          <Reveal className="lg:col-span-5" delay={0.1}>
            <h2 className="chapter-label text-accent-700 dark:text-accent-400">Règlement de prêt</h2>
            <dl className="mt-4 border-t border-ink/80">
              {rules.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-b border-line py-3.5">
                  <dt className="text-ink-2">{label}</dt>
                  <dd className="text-right font-display text-lg font-semibold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>
      </div>
    </>
  )
}

export function ContactPage() {
  useDocumentTitle('Contact')
  const { settings } = useSettings()
  const mapQuery = encodeURIComponent(settings.contact_address || 'Casablanca')
  const items = [
    { icon: MapPin, title: 'Adresse', body: settings.contact_address, href: `https://www.openstreetmap.org/search?query=${mapQuery}`, cta: 'Voir sur la carte' },
    { icon: Phone, title: 'Téléphone', body: settings.contact_phone, href: `tel:${settings.contact_phone.replace(/\s/g, '')}`, cta: 'Appeler' },
    { icon: Mail, title: 'E-mail', body: settings.contact_email, href: `mailto:${settings.contact_email}`, cta: 'Écrire' },
  ]
  return (
    <>
      <PageIntro label="Nous rendre visite" title="Contact" subtitle="Une question ? Passez nous voir, appelez-nous ou écrivez-nous." />
      <div className="mx-auto grid max-w-[1440px] gap-14 px-4 pb-24 sm:px-8 lg:grid-cols-12">
        <div className="lg:col-span-6 xl:col-span-5">
          <StaggerReveal className="border-t border-ink/80">
            {items.map((c) => (
              <div key={c.title} data-stagger className="flex flex-col gap-3 border-b border-line py-5 sm:flex-row sm:items-center">
                <c.icon className="size-5 text-accent-600" aria-hidden />
                <div className="flex-1">
                  <h2 className="chapter-label text-ink-3">{c.title}</h2>
                  <p className="mt-1 font-display text-xl text-ink">{c.body}</p>
                </div>
                <a href={c.href} target={c.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="link-underline inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600">
                  {c.cta} <ArrowUpRight className="size-4" aria-hidden />
                </a>
              </div>
            ))}
          </StaggerReveal>
          <Reveal className="mt-8 flex gap-4">
            <Clock className="mt-1 size-5 shrink-0 text-accent-600" aria-hidden />
            <div>
              <h2 className="chapter-label text-ink-3">Horaires d'ouverture</h2>
              <p className="mt-2 whitespace-pre-line font-display text-lg leading-relaxed text-ink">{settings.opening_hours}</p>
            </div>
          </Reveal>
        </div>
        <ContactCollage className="lg:col-span-6 lg:self-start xl:col-start-7 xl:-mt-[116px] xl:max-w-[480px]" />
      </div>
    </>
  )
}

// Deux photos aux coins arrondis différents, décalées en diagonale, reliées par un badge rond :
// le logo au centre, et autour un texte circulaire qui tourne lentement (arrêté si mouvement réduit).
function ContactCollage({ className = '' }: { className?: string }) {
  const a = photo('salle-lecture')
  const b = photo('lectrice')
  return (
    <div className={`relative mx-auto aspect-[10/11] w-full max-w-[560px] ${className}`}>
      <ImageReveal src={a.src} srcSet={a.srcSet} sizes="(min-width: 1024px) 26vw, 64vw" alt={a.alt} from="left"
        className="absolute left-0 top-0 h-[66%] w-[64%] rounded-[50%_50%_1.25rem_1.25rem/38%_38%_1.25rem_1.25rem] shadow-lg" />
      <ImageReveal src={b.src} srcSet={b.srcSet} sizes="(min-width: 1024px) 26vw, 64vw" alt={b.alt} from="right" delay={0.15}
        className="absolute bottom-0 right-0 h-[58%] w-[58%] rounded-[1.25rem_1.25rem_50%_1.25rem/1.25rem_1.25rem_42%_1.25rem] shadow-lg" />
      <RotatingBadge className="absolute left-[46%] top-[32%] w-[36%] -translate-x-1/2 sm:w-[30%]" />
    </div>
  )
}

function RotatingBadge({ className = '' }: { className?: string }) {
  const text = 'DAR LEKTAB • BIBLIOTHÈQUE DE QUARTIER • '
  return (
    <div className={`aspect-square rounded-full bg-brand-800 p-[3%] shadow-xl ring-[6px] ring-surface-2 ${className}`} role="img" aria-label="Dar Lektab, bibliothèque de quartier">
      <div className="relative size-full">
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full animate-[spin_22s_linear_infinite] motion-reduce:animate-none" aria-hidden>
          <defs><path id="badge-circle" d="M50,50 m-40,0 a40,40 0 1,1 80,0 a40,40 0 1,1 -80,0" /></defs>
          <text className="fill-ivory text-[10.4px] font-semibold tracking-[0.03em]">
            <textPath href="#badge-circle" textLength="250" lengthAdjust="spacing">{text}</textPath>
          </text>
        </svg>
        <BookMark light className="absolute left-1/2 top-1/2 size-[46%] -translate-x-1/2 -translate-y-1/2" />
      </div>
    </div>
  )
}

interface Credit { titre: string; auteur: string; licence: string; source: string }

export function CreditsPage() {
  useDocumentTitle('Crédits photographiques')
  const state = useCreditsFile()
  return (
    <>
      <PageIntro label="Mentions" title="Crédits photographiques" subtitle="Les photographies du site proviennent de Wikimedia Commons, sous licence CC0 ou du domaine public. Les couvertures de livres proviennent d’Open Library." />
      <div className="mx-auto max-w-[1440px] px-4 pb-24 sm:px-8">
        {state.error && <ErrorState message={state.error} />}
        {!state.data && !state.error && <Skeleton className="h-64" />}
        {state.data && (
          <ul className="grid gap-x-10 border-t border-line sm:grid-cols-2">
            {Object.entries(state.data).map(([key, c]) => (
              <li key={key} className="flex gap-4 border-b border-line py-4">
                <img src={`/images/photos/${key}-800.webp`} alt="" loading="lazy" className="size-16 shrink-0 rounded-sm object-cover" />
                <div className="min-w-0 text-sm">
                  <p className="font-medium text-ink">{c.titre.replace(/\.jpg$/i, '')}</p>
                  <p className="text-ink-3">{c.auteur || 'Auteur non indiqué'} · <span className="font-semibold">{c.licence}</span></p>
                  <a href={c.source} target="_blank" rel="noreferrer" className="link-underline text-brand-600">Source sur Wikimedia Commons</a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

// Le fichier des crédits est un fichier statique (public/images/photos/credits.json)
function useCreditsFile() {
  const [data, setData] = useState<Record<string, Credit> | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    fetch('/images/photos/credits.json').then((r) => r.json()).then(setData).catch(() => setError('Impossible de charger les crédits.'))
  }, [])
  return { data, error }
}

export function NotFoundPage() {
  useDocumentTitle('Page introuvable')
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-28 text-center">
      <Compass className="size-10 text-accent-600" aria-hidden />
      <p className="chapter-label mt-6 text-accent-700 dark:text-accent-400">Page 404</p>
      <h1 className="display-md mt-3 text-ink">Page introuvable</h1>
      <p className="mt-3 text-ink-2">Cette page semble avoir été retirée des rayons, ou n'a jamais existé.</p>
      <ButtonLink to="/" className="mt-8 rounded-full px-6">Retour à l'accueil</ButtonLink>
    </div>
  )
}
