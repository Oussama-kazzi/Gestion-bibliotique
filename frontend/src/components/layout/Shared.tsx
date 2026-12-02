import { Monitor, Moon, Sun } from 'lucide-react'
import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { homeFor, useAuth } from '../../lib/auth'
import { useSettings } from '../../lib/settings'
import { useTheme, type ThemeChoice } from '../../lib/theme'
import type { Role } from '../../lib/types'
import { Spinner } from '../ui/Feedback'

// Logo Dar Lektab : un livre ouvert dont le centre dessine une porte en arc (même dessin que public/favicon.svg)
export function BookMark({ className = '', light = false }: { className?: string; light?: boolean }) {
  const tile = light ? '#F7F3E3' : '#0F2E1F'
  const page = light ? '#0F2E1F' : '#F7F3E3'
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="13" fill={tile} />
      <path d="M11 15h13.5c3.6 0 6.3 2.4 7.5 6.2 1.2-3.8 3.9-6.2 7.5-6.2H53v34.5c-4.8-3.4-11-3.6-15.5-.5h-11C22 45.9 15.8 46.1 11 49.5Z" fill={page} />
      <path d="M32 24.5c-1.4 2.9-6 4.6-6 9.3 0 2.4 1.4 3.6 2.6 4V50.5h6.8V37.8c1.2-.4 2.6-1.6 2.6-4 0-4.7-4.6-6.4-6-9.3Z" fill={tile} />
    </svg>
  )
}

export function Logo({ compact = false, light = false, responsive = false }: { compact?: boolean; light?: boolean; responsive?: boolean }) {
  const { settings } = useSettings()
  return (
    <span className="group/logo flex items-center gap-2.5">
      {settings.logo_url ? (
        <img src={settings.logo_url} alt="" className="size-9 rounded-md object-contain" />
      ) : (
        <BookMark light={light} className="size-9 shrink-0 shadow-sm transition-transform duration-500 group-hover/logo:-rotate-6" />
      )}
      {!compact && (
        <span className={`font-logo text-[1.4rem] font-bold tracking-tight ${light ? 'text-ivory' : 'text-ink'} ${responsive ? 'hidden min-[420px]:inline' : ''}`}>
          {settings.library_name}
        </span>
      )}
    </span>
  )
}

// Bouton qui fait tourner le thème : clair -> sombre -> système
export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const next: Record<ThemeChoice, ThemeChoice> = { light: 'dark', dark: 'system', system: 'light' }
  const labels: Record<ThemeChoice, string> = { light: 'Thème clair', dark: 'Thème sombre', system: 'Thème du système' }
  const Icon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor
  return (
    <button
      type="button"
      onClick={() => setTheme(next[theme])}
      className="inline-flex size-9 items-center justify-center rounded-lg text-ink-2 hover:bg-surface-3 hover:text-ink"
      aria-label={`${labels[theme]} (cliquer pour changer)`}
      title={labels[theme]}
    >
      <Icon className="size-5" />
    </button>
  )
}

// Protège une partie de l'application : connexion obligatoire + rôle autorisé.
// (Le serveur vérifie aussi les droits : cacher un bouton ne suffit jamais.)
export function RequireAuth({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <div className="min-h-screen"><Spinner /></div>
  if (!user) return <Navigate to={`/connexion?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />
  return <>{children}</>
}

// Pages réservées aux visiteurs non connectés (connexion, inscription)
export function GuestOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Spinner />
  if (user) {
    // Après connexion : on respecte ?redirect=… (adresse interne uniquement), sinon page d'accueil du rôle
    const redirect = new URLSearchParams(location.search).get('redirect')
    const safe = redirect && redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : homeFor(user.role)
    return <Navigate to={safe} replace />
  }
  return <>{children}</>
}

export function SkipLink() {
  return (
    <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-white">
      Aller au contenu principal
    </a>
  )
}
