import { ArrowUpRight, Clock, Mail, MapPin, Menu, Phone, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { homeFor, useAuth } from '../../lib/auth'
import { gsap, MQ, motion, ScrollTrigger, useGSAP } from '../../lib/motion'
import { useSettings } from '../../lib/settings'
import { Logo, SkipLink, ThemeToggle } from './Shared'

const links = [
  { to: '/', label: 'Accueil', end: true },
  { to: '/catalogue', label: 'Catalogue', end: false },
  { to: '/categories', label: 'Catégories', end: false },
  { to: '/nouveautes', label: 'Nouveautés', end: false },
  { to: '/a-propos', label: 'À propos', end: false },
  { to: '/contact', label: 'Contact', end: false },
]

export function PublicLayout() {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const location = useLocation()
  const header = useRef<HTMLElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const main = useRef<HTMLElement>(null)
  const curtain = useRef<HTMLDivElement>(null)
  const firstRender = useRef(true)

  useEffect(() => setOpen(false), [location.pathname])

  // Fond de la barre de navigation qui apparaît au défilement
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Entrée de la barre de navigation au premier affichage
  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add(MQ.motion, () => {
      gsap.from('[data-nav-item]', { y: -14, opacity: 0, duration: motion.duration.base, ease: motion.ease.out, stagger: 0.05, delay: 0.1 })
    })
    return () => mm.revert()
  }, { scope: header })

  // Transition de page « feuille qui se tourne » : un voile ivoire glisse et découvre la nouvelle page.
  // La navigation n'est jamais retardée (la page est déjà rendue dessous) et les clics ne sont pas bloqués.
  useGSAP(() => {
    if (firstRender.current) { firstRender.current = false; return }
    main.current?.focus({ preventScroll: true }) // annonce le nouveau contenu aux lecteurs d'écran
    const mm = gsap.matchMedia()
    mm.add(MQ.motion, () => {
      gsap.timeline()
        .set(curtain.current, { display: 'block', scaleX: 1, transformOrigin: 'right center' })
        .to(curtain.current, { scaleX: 0, duration: 0.6, ease: motion.ease.expo })
        .set(curtain.current, { display: 'none' })
      gsap.from(main.current, { y: 18, opacity: 0, duration: 0.6, ease: motion.ease.out, delay: 0.05, clearProps: 'all' })
      ScrollTrigger.refresh()
    })
    return () => mm.revert()
  }, { dependencies: [location.pathname] })

  // Menu mobile : panneau vert forêt, liens en cascade
  useGSAP(() => {
    if (!open || !menu.current) return
    const mm = gsap.matchMedia()
    mm.add(MQ.motion, () => {
      gsap.timeline()
        .from(menu.current, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.6, ease: motion.ease.expo })
        .from(menu.current!.querySelectorAll('[data-menu-item]'), { yPercent: 100, opacity: 0, stagger: 0.05, duration: 0.5, ease: motion.ease.out }, 0.15)
    })
    return () => mm.revert()
  }, { dependencies: [open] })

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div className="flex min-h-screen flex-col bg-surface-2">
      <SkipLink />
      <ScrollRestoration />
      <header
        ref={header}
        className={`sticky top-0 z-40 transition-[background-color,box-shadow,border-color] duration-500 ${
          scrolled ? 'border-b border-line bg-surface-2/92 shadow-sm backdrop-blur-sm' : 'border-b border-transparent bg-surface-2'
        }`}
      >
        <div className="mx-auto flex h-[4.5rem] max-w-[1320px] items-center gap-2 px-4 sm:gap-4 sm:px-8">
          <Link to="/" aria-label="Accueil Dar Lektab" data-nav-item><Logo responsive /></Link>
          <nav className="ml-6 hidden items-center gap-5 lg:flex xl:ml-8 xl:gap-7" aria-label="Navigation principale">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} data-nav-item
                className={({ isActive }) => `link-underline whitespace-nowrap pb-0.5 text-[0.92rem] font-medium transition-colors ${isActive ? 'text-ink' : 'text-ink-2 hover:text-ink'}`}>
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1 sm:gap-3">
            <span data-nav-item><ThemeToggle /></span>
            {user ? (
              <Link to={homeFor(user.role)} data-nav-item className="inline-flex h-10 items-center rounded-full bg-brand-700 px-5 text-sm font-semibold text-ivory transition-colors hover:bg-brand-800">
                Mon espace
              </Link>
            ) : (
              <>
                <Link to="/connexion" data-nav-item className="link-underline hidden text-sm font-semibold text-ink sm:inline">Connexion</Link>
                <Link to="/inscription" data-nav-item className="inline-flex h-10 items-center rounded-full bg-brand-700 px-5 text-sm font-semibold text-ivory transition-colors hover:bg-brand-800">
                  S'inscrire
                </Link>
              </>
            )}
            <button className="inline-flex size-10 items-center justify-center rounded-full text-ink hover:bg-surface-3 lg:hidden" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="menu-mobile" aria-label="Menu" data-nav-item>
              <Menu className="size-5" />
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div ref={menu} id="menu-mobile" role="dialog" aria-modal="true" aria-label="Menu de navigation" className="fixed inset-0 z-50 flex flex-col bg-brand-800 px-6 pb-10 pt-5 text-ivory lg:hidden">
          <div className="flex items-center justify-between">
            <Logo light />
            <button onClick={() => setOpen(false)} className="inline-flex size-11 items-center justify-center rounded-full border border-ivory/25" aria-label="Fermer le menu" autoFocus>
              <X className="size-5" />
            </button>
          </div>
          <nav className="mt-12 flex flex-col gap-1" aria-label="Navigation mobile">
            {links.map((l, i) => (
              <div key={l.to} className="overflow-hidden">
                <NavLink to={l.to} end={l.end} data-menu-item className="flex items-baseline gap-4 py-2 font-display text-[2.1rem] leading-tight">
                  <span className="chapter-label text-accent-400">{String(i + 1).padStart(2, '0')}</span>{l.label}
                </NavLink>
              </div>
            ))}
            {!user && (
              <div className="overflow-hidden">
                <NavLink to="/connexion" data-menu-item className="flex items-baseline gap-4 py-2 font-display text-[2.1rem] leading-tight">
                  <span className="chapter-label text-accent-400">07</span>Connexion
                </NavLink>
              </div>
            )}
          </nav>
          <p className="mt-auto font-display text-lg italic text-ivory/70">« Chaque livre ouvre un nouveau monde. »</p>
        </div>
      )}

      {/* Voile de transition entre les pages (couleur papier) */}
      <div ref={curtain} aria-hidden className="pointer-events-none fixed inset-0 z-[45] hidden bg-ivory dark:bg-[#121613]">
        <div className="absolute inset-y-0 left-0 w-px bg-accent-500/60" />
      </div>

      <main id="contenu" ref={main} tabIndex={-1} className="flex-1 outline-none">
        <Outlet />
      </main>

      <Footer />
    </div>
  )
}

// Pied de page compact (vert profond) : liens principaux, contact et horaires
function Footer() {
  const { settings } = useSettings()
  return (
    <footer className="paper-grain bg-brand-800 text-ivory">
      <div className="mx-auto grid max-w-[1320px] gap-10 px-4 py-12 sm:px-8 md:grid-cols-[1.4fr_1fr_1.2fr_1.2fr]">
        <div>
          <Logo light />
          <p className="mt-4 max-w-sm text-[0.95rem] leading-relaxed text-ivory/80">{settings.about_text}</p>
          <Link to="/inscription" className="mt-5 inline-flex items-center gap-2 font-semibold text-accent-300 underline-offset-4 hover:underline">
            Devenir adhérent <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
        <nav aria-label="Liens du pied de page">
          <h2 className="font-display text-lg font-semibold">Explorer</h2>
          <ul className="mt-3 space-y-2 text-[0.95rem] text-ivory/85">
            {[...links.slice(1), { to: '/populaires', label: 'Les plus empruntés' }].map((l) => (
              <li key={l.to}><Link to={l.to} className="underline-offset-4 hover:text-ivory hover:underline">{l.label}</Link></li>
            ))}
          </ul>
        </nav>
        <div>
          <h2 className="font-display text-lg font-semibold">Nous trouver</h2>
          <ul className="mt-3 space-y-2.5 text-[0.95rem] text-ivory/85">
            {settings.contact_address && <li className="flex gap-2.5"><MapPin className="mt-0.5 size-4 shrink-0 text-accent-400" aria-hidden />{settings.contact_address}</li>}
            {settings.contact_phone && <li className="flex gap-2.5"><Phone className="mt-0.5 size-4 shrink-0 text-accent-400" aria-hidden /><a href={`tel:${settings.contact_phone.replace(/\s/g, '')}`} className="hover:text-ivory">{settings.contact_phone}</a></li>}
            {settings.contact_email && <li className="flex gap-2.5"><Mail className="mt-0.5 size-4 shrink-0 text-accent-400" aria-hidden /><a href={`mailto:${settings.contact_email}`} className="break-all hover:text-ivory">{settings.contact_email}</a></li>}
          </ul>
        </div>
        <div>
          <h2 className="font-display text-lg font-semibold">Horaires</h2>
          <p className="mt-3 flex gap-2.5 whitespace-pre-line text-[0.95rem] leading-relaxed text-ivory/85"><Clock className="mt-1 size-4 shrink-0 text-accent-400" aria-hidden />{settings.opening_hours}</p>
        </div>
      </div>
      <div className="border-t border-ivory/10">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-2 px-4 py-4 text-sm text-ivory/70 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>© {new Date().getFullYear()} {settings.library_name} — Projet universitaire « Gestion d'une bibliothèque ».</p>
          <p className="flex gap-4">
            <Link to="/credits" className="hover:text-ivory">Crédits photographiques</Link>
            <Link to="/a-propos" className="hover:text-ivory">Règlement de prêt</Link>
          </p>
        </div>
      </div>
    </footer>
  )
}
