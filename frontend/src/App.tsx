import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Navigate, Outlet, RouterProvider } from 'react-router'
import { CookieNotice } from './components/CookieNotice'
import { AppLayout } from './components/layout/AppLayout'
import { PublicLayout } from './components/layout/PublicLayout'
import { GuestOnly, RequireAuth } from './components/layout/Shared'
import { Spinner } from './components/ui/Feedback'
import { ConfirmProvider } from './components/ui/Modal'
import { AuthProvider } from './lib/auth'
import { FavoritesProvider } from './lib/favorites'
import { SettingsProvider } from './lib/settings'
import { ThemeProvider } from './lib/theme'
import { ToastProvider } from './lib/toast'
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from './pages/public/AuthPages'
import { BookDetailsPage, BookDetailsView } from './pages/public/BookDetailsPage'
import { CatalogPage, CatalogView } from './pages/public/CatalogPage'
import { HomePage } from './pages/public/HomePage'
import { AboutPage, CategoriesPage, ContactPage, CreditsPage, NotFoundPage } from './pages/public/InfoPages'

// Les espaces connectés sont chargés à la demande (fichiers séparés) : le site public reste léger.
// Après un nouveau déploiement, un onglet resté ouvert réclame les anciens fichiers (noms changés) : on recharge
// alors la page une fois pour obtenir la nouvelle version. Garde-fou : pas plus d'un rechargement par minute.
async function loadOrReload<T>(loader: () => Promise<T>): Promise<T> {
  try {
    return await loader()
  } catch (error) {
    let last = 0
    try { last = Number(sessionStorage.getItem('chunk-reload-at') ?? 0) } catch { /* stockage indisponible */ }
    if (Date.now() - last > 60_000) {
      try { sessionStorage.setItem('chunk-reload-at', String(Date.now())) } catch { /* stockage indisponible */ }
      window.location.reload()
      return new Promise<T>(() => {}) // la page se recharge : on reste sur l'indicateur de chargement
    }
    throw error
  }
}

const named = <T extends Record<string, unknown>>(loader: () => Promise<T>, name: keyof T) =>
  lazy(async () => ({ default: (await loadOrReload(loader))[name] as React.ComponentType<Record<string, unknown>> }))

const member = () => import('./pages/member/MemberPages')
const account = () => import('./pages/AccountPages')
const circulation = () => import('./pages/staff/CirculationPages')
const resPen = () => import('./pages/staff/ReservationPenaltyPages')
const members = () => import('./pages/staff/MembersPages')
const books = () => import('./pages/staff/BooksPages')
const admin = () => import('./pages/admin/AdminPages')

const MemberDashboard = named(() => import('./pages/member/MemberDashboard'), 'MemberDashboard')
const MyLoansPage = named(member, 'MyLoansPage')
const MyReservationsPage = named(member, 'MyReservationsPage')
const MyFavoritesPage = named(member, 'MyFavoritesPage')
const MyCardPage = named(member, 'MyCardPage')
const NotificationsPage = named(account, 'NotificationsPage')
const AccountPage = named(account, 'AccountPage')
const LibrarianDashboard = named(() => import('./pages/staff/LibrarianDashboard'), 'LibrarianDashboard')
const NewLoanPage = named(circulation, 'NewLoanPage')
const ReturnsPage = named(circulation, 'ReturnsPage')
const LoansPage = named(circulation, 'LoansPage')
const LoanReceiptPage = named(circulation, 'LoanReceiptPage')
const ReservationsPage = named(resPen, 'ReservationsPage')
const PenaltiesPage = named(resPen, 'PenaltiesPage')
const PaymentReceiptPage = named(resPen, 'PaymentReceiptPage')
const MembersPage = named(members, 'MembersPage')
const MemberDetailPage = named(members, 'MemberDetailPage')
const BooksPage = named(books, 'BooksPage')
const BookDetailPage = named(books, 'BookDetailPage')
const BookFormPage = named(books, 'BookFormPage')
const ReportsPage = named(() => import('./pages/staff/ReportsPage'), 'ReportsPage')
const ReferencesPage = named(admin, 'ReferencesPage')
const StaffPage = named(admin, 'StaffPage')
const LibrarySettingsPage = named(admin, 'LibrarySettingsPage')
const ActivityLogPage = named(admin, 'ActivityLogPage')

const page = (node: ReactNode) => <Suspense fallback={<Spinner />}>{node}</Suspense>
// Anciennes adresses (favoris du navigateur, liens dans les notifications déjà envoyées) : redirigées, jamais cassées.
// « .. » remonte d'un niveau de route : /admin/auteurs -> /admin/referentiels?type=auteurs
const moved = (to: string) => <Navigate to={to ? `../${to}` : '..'} replace />

// Pages communes au bibliothécaire (/gestion) et à l'administrateur (/admin)
const staffRoutes = [
  { path: 'emprunts', element: page(<LoansPage />) },
  { path: 'emprunts/nouveau', element: page(<NewLoanPage />) },
  { path: 'emprunts/:id/recu', element: page(<LoanReceiptPage />) },
  { path: 'retours', element: page(<ReturnsPage />) },
  { path: 'reservations', element: page(<ReservationsPage />) },
  { path: 'penalites', element: page(<PenaltiesPage />) },
  { path: 'paiements/:id', element: page(<PaymentReceiptPage />) },
  { path: 'adherents', element: page(<MembersPage />) },
  { path: 'adherents/:id', element: page(<MemberDetailPage />) },
  { path: 'livres', element: page(<BooksPage />) },
  { path: 'livres/:id', element: page(<BookDetailPage />) },
  { path: 'rapports', element: page(<ReportsPage />) },
  { path: 'notifications', element: page(<NotificationsPage />) },
  { path: 'profil', element: page(<AccountPage />) },
  { path: 'parametres-compte', element: moved('profil') },
]

const router = createBrowserRouter([{
  // Racine : les favoris de l'adhérent sont partagés par toutes les pages
  element: <FavoritesProvider><Outlet /></FavoritesProvider>,
  children: [
  {
    element: <PublicLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/catalogue', element: <CatalogPage /> },
      { path: '/catalogue/:id', element: <BookDetailsPage /> },
      { path: '/nouveautes', element: <CatalogPage defaultSort="recent" title="Nouveautés" subtitle="Les derniers livres arrivés à la bibliothèque." /> },
      { path: '/populaires', element: <CatalogPage defaultSort="popular" title="Livres populaires" subtitle="Les livres les plus empruntés par nos lecteurs." /> },
      { path: '/categories', element: <CategoriesPage /> },
      { path: '/a-propos', element: <AboutPage /> },
      { path: '/contact', element: <ContactPage /> },
      { path: '/credits', element: <CreditsPage /> },
      { path: '/connexion', element: <GuestOnly><LoginPage /></GuestOnly> },
      { path: '/inscription', element: <GuestOnly><RegisterPage /></GuestOnly> },
      { path: '/mot-de-passe-oublie', element: <ForgotPasswordPage /> },
      { path: '/reinitialiser-mot-de-passe', element: <ResetPasswordPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/espace',
    element: <RequireAuth roles={['adherent']}><AppLayout /></RequireAuth>,
    children: [
      { index: true, element: page(<MemberDashboard />) },
      { path: 'catalogue', element: page(<CatalogView basePath="/espace/catalogue" showTitle />) },
      { path: 'catalogue/:id', element: page(<BookDetailsView basePath="/espace/catalogue" />) },
      { path: 'emprunts', element: page(<MyLoansPage />) },
      { path: 'reservations', element: page(<MyReservationsPage />) },
      { path: 'penalites', element: page(<MyLoansPage tab="penalites" />) },
      { path: 'favoris', element: page(<MyFavoritesPage />) },
      { path: 'carte', element: page(<MyCardPage />) },
      { path: 'notifications', element: page(<NotificationsPage />) },
      { path: 'profil', element: page(<AccountPage />) },
      { path: 'parametres', element: moved('profil') },
    ],
  },
  {
    path: '/gestion',
    element: <RequireAuth roles={['bibliothecaire']}><AppLayout /></RequireAuth>,
    children: [
      { index: true, element: page(<LibrarianDashboard />) },
      { path: 'parametres', element: moved('profil') },
      ...staffRoutes,
    ],
  },
  {
    path: '/admin',
    element: <RequireAuth roles={['admin']}><AppLayout /></RequireAuth>,
    children: [
      // L'administrateur arrive sur le même Poste de prêt que le bibliothécaire ;
      // la vue d'ensemble chiffrée (graphiques) est dans « Statistiques et rapports ».
      { index: true, element: page(<LibrarianDashboard />) },
      { path: 'poste', element: moved('') },
      { path: 'livres/nouveau', element: page(<BookFormPage />) },
      { path: 'livres/:id/modifier', element: page(<BookFormPage />) },
      { path: 'referentiels', element: page(<ReferencesPage />) },
      { path: 'auteurs', element: moved('referentiels?type=auteurs') },
      { path: 'categories', element: moved('referentiels?type=categories') },
      { path: 'editeurs', element: moved('referentiels?type=editeurs') },
      { path: 'abonnements', element: moved('adherents?vue=abonnements') },
      { path: 'personnel', element: page(<StaffPage />) },
      { path: 'parametres', element: page(<LibrarySettingsPage />) },
      { path: 'journal', element: page(<ActivityLogPage />) },
      ...staffRoutes,
    ],
  },
  ],
}])

export function App() {
  return (
    <ThemeProvider>
      <SettingsProvider>
        <AuthProvider>
          <ToastProvider>
            <ConfirmProvider>
              <RouterProvider router={router} />
              <CookieNotice />
            </ConfirmProvider>
          </ToastProvider>
        </AuthProvider>
      </SettingsProvider>
    </ThemeProvider>
  )
}
