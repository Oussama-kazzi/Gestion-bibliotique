import {
  Bell, BookMarked, BookOpen, Building2, CalendarClock, ChartColumn, ChevronLeft, CircleUser, FileChartColumn, Gauge, HandCoins, Heart,
  History, House, IdCard, Search, LayoutDashboard, LibraryBig, LogOut, Menu, PenLine, ScanLine, Settings, ShieldCheck, Tags, Undo2, UserCog, Users, Wallet, X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { timeAgo } from '../../lib/format'
import type { AppNotification, Paginated, Role } from '../../lib/types'
import { CommandPalette } from '../CommandPalette'
import { Logo, SkipLink, ThemeToggle } from './Shared'

interface NavItem { to: string; label: string; icon: ComponentType<{ className?: string }>; end?: boolean }
interface NavGroup { title?: string; items: NavItem[] }

// Menus de la barre latérale selon le rôle
function staffNav(base: string, admin: boolean): NavGroup[] {
  const groups: NavGroup[] = [
    {
      items: admin
        ? [{ to: '/admin', label: 'Tableau de bord', icon: LayoutDashboard, end: true }, { to: '/admin/poste', label: 'Poste de prêt', icon: Gauge }]
        : [{ to: '/gestion', label: 'Poste de prêt', icon: Gauge, end: true }],
    },
    {
      title: 'Circulation',
      items: [
        { to: `${base}/emprunts/nouveau`, label: 'Nouvel emprunt', icon: ScanLine },
        { to: `${base}/retours`, label: 'Retours', icon: Undo2 },
        { to: `${base}/emprunts`, label: 'Emprunts', icon: BookMarked, end: true },
        { to: `${base}/reservations`, label: 'Réservations', icon: CalendarClock },
        { to: `${base}/penalites`, label: 'Pénalités', icon: HandCoins },
      ],
    },
    {
      title: 'Fonds et adhérents',
      items: [
        { to: `${base}/livres`, label: 'Livres', icon: BookOpen },
        { to: `${base}/adherents`, label: 'Adhérents', icon: Users },
        ...(admin ? [{ to: '/admin/abonnements', label: 'Abonnements', icon: Wallet }] : []),
        ...(admin ? [
          { to: '/admin/auteurs', label: 'Auteurs', icon: PenLine },
          { to: '/admin/categories', label: 'Catégories', icon: Tags },
          { to: '/admin/editeurs', label: 'Éditeurs', icon: Building2 },
        ] : []),
      ],
    },
    { title: 'Pilotage', items: [{ to: `${base}/rapports`, label: 'Rapports', icon: FileChartColumn }] },
  ]
  if (admin) {
    groups.push({
      title: 'Administration',
      items: [
        { to: '/admin/personnel', label: 'Personnel', icon: UserCog },
        { to: '/admin/parametres', label: 'Paramètres', icon: Settings },
        { to: '/admin/journal', label: "Journal d'activité", icon: History },
      ],
    })
  }
  return groups
}

const memberNav: NavGroup[] = [
  {
    items: [
      { to: '/espace', label: 'Mon tableau de bord', icon: LayoutDashboard, end: true },
      { to: '/espace/catalogue', label: 'Catalogue', icon: LibraryBig },
      { to: '/espace/emprunts', label: 'Mes emprunts', icon: BookMarked },
      { to: '/espace/reservations', label: 'Mes réservations', icon: CalendarClock },
      { to: '/espace/penalites', label: 'Mes pénalités', icon: HandCoins },
      { to: '/espace/favoris', label: 'Mes favoris', icon: Heart },
      { to: '/espace/carte', label: 'Ma carte', icon: IdCard },
    ],
  },
  {
    title: 'Mon compte',
    items: [
      { to: '/espace/notifications', label: 'Mes notifications', icon: Bell },
      { to: '/espace/profil', label: 'Mon profil', icon: CircleUser },
      { to: '/espace/parametres', label: 'Paramètres', icon: Settings },
    ],
  },
]

export function basePathFor(role: Role) {
  return role === 'admin' ? '/admin' : role === 'bibliothecaire' ? '/gestion' : '/espace'
}

export function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('sidebar') === 'collapsed' } catch { return false }
  })
  const [mobileOpen, setMobileOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  useEffect(() => setMobileOpen(false), [location.pathname])
  // Raccourci global Ctrl + K (ou Cmd + K) pour la palette de commandes
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen((o) => !o) }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  if (!user) return null
  const base = basePathFor(user.role)
  const groups = user.role === 'adherent' ? memberNav : staffNav(base, user.role === 'admin')

  const toggleCollapsed = () => {
    setCollapsed(!collapsed)
    try { localStorage.setItem('sidebar', collapsed ? 'open' : 'collapsed') } catch { /* rien */ }
  }

  const sidebar = (isMobile: boolean) => (
    <nav aria-label="Menu de l'application" className="flex h-full flex-col">
      <div className={`flex h-16 items-center border-b border-ivory/[0.08] px-4 ${collapsed && !isMobile ? 'justify-center' : 'justify-between'}`}>
        <Link to="/" aria-label="Site public"><Logo light compact={collapsed && !isMobile} /></Link>
        {isMobile && <button onClick={() => setMobileOpen(false)} className="rounded-md p-1 text-ivory/70" aria-label="Fermer le menu"><X className="size-5" /></button>}
      </div>
      <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4 [scrollbar-color:rgb(245_241_232/0.15)_transparent] [scrollbar-width:thin]">
        {groups.map((g, i) => (
          <div key={i}>
            {g.title && (!collapsed || isMobile) && <p className="mb-2 px-3 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-ivory/55">{g.title}</p>}
            <ul className="space-y-1">
              {g.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={({ isActive }) =>
                      `group/nav flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-[background-color,color,box-shadow] duration-200 ease-out ${collapsed && !isMobile ? 'justify-center' : ''} ${
                        isActive ? 'bg-ivory text-brand-900 shadow-[0_6px_18px_-8px_rgb(0_0_0/0.5)]' : 'text-ivory/75 hover:bg-ivory/[0.07] hover:text-ivory'
                      }`
                    }
                  >
                    <item.icon className="size-[18px] shrink-0 transition-transform duration-200 group-hover/nav:scale-110" />
                    {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {!isMobile && (
        <button onClick={toggleCollapsed} className="m-3 flex items-center justify-center gap-2 rounded-xl border border-ivory/[0.08] px-3 py-2 text-sm text-ivory/70 transition-colors duration-200 hover:bg-ivory/[0.07] hover:text-ivory" aria-label={collapsed ? 'Déplier le menu' : 'Replier le menu'}>
          <ChevronLeft className={`size-4 transition-transform duration-300 ${collapsed ? 'rotate-180' : ''}`} />
          {!collapsed && 'Replier'}
        </button>
      )}
    </nav>
  )

  return (
    <div className="min-h-screen bg-surface-2">
      <SkipLink />
      <ScrollRestoration />
      {/* Barre latérale : fixe sur ordinateur, tiroir sur mobile */}
      <aside className={`fixed inset-y-0 left-0 z-30 hidden bg-brand-900 transition-[width] duration-300 ease-[var(--ease-editorial)] lg:block ${collapsed ? 'w-[72px]' : 'w-64'}`}>
        {sidebar(false)}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="animate-fade-in absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} aria-hidden />
          <aside className="animate-fade-in absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-brand-900 shadow-xl">{sidebar(true)}</aside>
        </div>
      )}

      <div className={`transition-[padding] duration-300 ease-[var(--ease-editorial)] ${collapsed ? 'lg:pl-[72px]' : 'lg:pl-64'}`}>
        <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-line/60 bg-surface-2/75 px-4 backdrop-blur-xl backdrop-saturate-150 sm:px-6">
          <button className="inline-flex size-9 items-center justify-center rounded-lg text-ink-2 hover:bg-surface-3 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Ouvrir le menu">
            <Menu className="size-5" />
          </button>
          <button onClick={() => setPaletteOpen(true)} className="flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-line/80 bg-surface px-4 text-left text-sm text-ink-3 shadow-[0_1px_2px_rgb(32_36_32/0.04)] transition-[border-color,box-shadow] duration-200 hover:border-ink-3/40 hover:shadow-[0_4px_14px_-6px_rgb(32_36_32/0.15)] sm:max-w-sm" aria-label="Recherche rapide (Ctrl + K)">
            <Search className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{user.role === 'adherent' ? 'Rechercher un livre, une page…' : 'Rechercher un livre, un adhérent…'}</span>
            <kbd className="ml-auto hidden rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold sm:inline">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex items-center gap-1">
            <Link to="/" className="hidden items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-ink-2 hover:bg-surface-3 hover:text-ink sm:inline-flex">
              <House className="size-4" /> Site public
            </Link>
            <ThemeToggle />
            <NotificationBell base={base} />
            <AccountMenu
              name={user.name}
              roleLabel={user.role_label}
              base={base}
              onLogout={async () => { await logout(); navigate('/connexion') }}
            />
          </div>
        </header>
        <main id="contenu" className="mx-auto w-full max-w-[1600px] px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
          {/* la clé relance l'entrée douce à chaque changement de page */}
          <div key={location.pathname} className="animate-page-in">
            <Outlet />
          </div>
        </main>
        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} scope={user.role === 'adherent' ? 'member' : 'staff'}
          links={groups.flatMap((g) => g.items.map((i) => ({ to: i.to, label: i.label, group: g.title ?? 'Général', icon: i.icon })))} />
      </div>
    </div>
  )
}

function useClickOutside(onOutside: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onOutside() }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onOutside() }
    document.addEventListener('mousedown', handler)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', handler); document.removeEventListener('keydown', esc) }
  }, [onOutside])
  return ref
}

// Cloche : compteur de notifications non lues (actualisé toutes les 60 s) + aperçu des dernières.
function NotificationBell({ base }: { base: string }) {
  const [count, setCount] = useState(0)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<AppNotification[] | null>(null)
  const location = useLocation()
  const close = useCallback(() => setOpen(false), [])
  const ref = useClickOutside(close)

  const loadCount = useCallback(() => {
    api.get<{ count: number }>('/notifications/unread-count').then((r) => setCount(r.count)).catch(() => undefined)
  }, [])

  useEffect(() => {
    loadCount()
    const timer = setInterval(loadCount, 60000)
    // La page « Notifications » prévient la cloche quand des notifications sont marquées comme lues
    window.addEventListener('notifications:changed', loadCount)
    return () => {
      clearInterval(timer)
      window.removeEventListener('notifications:changed', loadCount)
    }
  }, [loadCount, location.pathname])

  const toggle = () => {
    setOpen(!open)
    if (!open) api.get<Paginated<AppNotification>>('/notifications').then((r) => setItems(r.data.slice(0, 6))).catch(() => setItems([]))
  }

  const markAll = async () => {
    await api.post('/notifications/read-all')
    setCount(0)
    setItems((list) => list?.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })) ?? null)
  }

  return (
    <div ref={ref} className="relative">
      <button onClick={toggle} className="relative inline-flex size-9 items-center justify-center rounded-lg text-ink-2 hover:bg-surface-3 hover:text-ink" aria-label={`Notifications${count ? ` (${count} non lues)` : ''}`} aria-expanded={open}>
        <Bell className="size-5" />
        {count > 0 && <span className="absolute -right-0.5 -top-0.5 flex min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">{count > 99 ? '99+' : count}</span>}
      </button>
      {open && (
        <div className="animate-fade-in absolute right-0 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line/70 bg-surface shadow-xl">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-semibold text-ink">Notifications</p>
            {count > 0 && <button onClick={markAll} className="text-xs font-medium text-brand-600 hover:underline">Tout marquer comme lu</button>}
          </div>
          <ul className="max-h-80 divide-y divide-line overflow-y-auto">
            {items === null && <li className="px-4 py-6 text-center text-sm text-ink-3">Chargement…</li>}
            {items?.length === 0 && <li className="px-4 py-6 text-center text-sm text-ink-3">Aucune notification</li>}
            {items?.map((n) => (
              <li key={n.id} className={`px-4 py-3 ${n.read_at ? '' : 'bg-brand-50/60 dark:bg-brand-500/10'}`}>
                <p className="text-sm font-medium text-ink">{n.data.title}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-ink-2">{n.data.message}</p>
                <p className="mt-1 text-[11px] text-ink-3">{timeAgo(n.created_at)}</p>
              </li>
            ))}
          </ul>
          <Link to={`${base}/notifications`} onClick={close} className="block border-t border-line px-4 py-2.5 text-center text-sm font-medium text-brand-600 hover:bg-surface-2">
            Voir tout l'historique
          </Link>
        </div>
      )}
    </div>
  )
}

function AccountMenu({ name, roleLabel, base, onLogout }: { name: string; roleLabel: string; base: string; onLogout: () => void }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const ref = useClickOutside(close)
  const initials = name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()

  return (
    <div ref={ref} className="relative ml-1">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-xl p-1 pr-2 transition-colors duration-200 hover:bg-surface-3" aria-expanded={open} aria-label="Menu du compte">
        <span className="flex size-8 items-center justify-center rounded-full bg-brand-700 text-xs font-semibold text-white" aria-hidden>{initials}</span>
        <span className="hidden text-left md:block">
          <span className="block text-sm font-medium leading-tight text-ink">{name}</span>
          <span className="block text-xs leading-tight text-ink-3">{roleLabel}</span>
        </span>
      </button>
      {open && (
        <div className="animate-fade-in absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-line/70 bg-surface py-1 shadow-xl" role="menu">
          <Link role="menuitem" to={`${base}/profil`} onClick={close} className="flex items-center gap-2 px-4 py-2 text-sm text-ink hover:bg-surface-2"><CircleUser className="size-4" /> Mon profil</Link>
          <Link role="menuitem" to={base === '/espace' ? '/espace/parametres' : `${base}/parametres-compte`} onClick={close} className="flex items-center gap-2 px-4 py-2 text-sm text-ink hover:bg-surface-2"><ShieldCheck className="size-4" /> Sécurité et préférences</Link>
          {base !== '/espace' && <Link role="menuitem" to={`${base}/rapports`} onClick={close} className="flex items-center gap-2 px-4 py-2 text-sm text-ink hover:bg-surface-2"><ChartColumn className="size-4" /> Rapports</Link>}
          <button role="menuitem" onClick={onLogout} className="flex w-full items-center gap-2 border-t border-line px-4 py-2 text-left text-sm text-red-600 hover:bg-surface-2"><LogOut className="size-4" /> Se déconnecter</button>
        </div>
      )}
    </div>
  )
}
