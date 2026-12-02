# 2. Exigences

## 2.1 Exigences fonctionnelles

| N° | Exigence | Rôle(s) | Implémentation |
|---|---|---|---|
| F01 | Se connecter, se déconnecter, mot de passe oublié / réinitialisation | Tous | `AuthController`, pages `/connexion`, `/mot-de-passe-oublie` |
| F02 | S'inscrire en ligne (compte + fiche adhérent + abonnement) | Visiteur | `POST /api/register` |
| F03 | Rechercher, filtrer (catégorie, auteur, langue, disponibilité), trier et paginer le catalogue | Tous | `CatalogController`, page `/catalogue` |
| F04 | Consulter la fiche d'un livre (disponibilité, file d'attente, livres similaires) | Tous | `/catalogue/:id` |
| F05 | Réserver un livre (disponible ou non), annuler sa réservation | Adhérent | `ReservationService::reserve` |
| F06 | Gérer ses favoris, consulter sa carte numérique avec QR code | Adhérent | `/espace/favoris`, `/espace/carte` |
| F07 | Consulter ses emprunts, demander une prolongation | Adhérent | `LoanService::extend` |
| F08 | Consulter ses pénalités et paiements | Adhérent | `/espace/penalites` |
| F09 | Notifications : compteur, lecture, tout marquer lu, historique | Tous | `NotificationController` |
| F10 | Inscrire, modifier, suspendre / activer, renouveler un adhérent ; imprimer sa carte | Bibliothécaire, Admin | `MemberController` |
| F11 | Enregistrer un emprunt en vérifiant adhésion, limite, pénalités et disponibilité ; reçu | Bibliothécaire, Admin | `LoanService::borrow` |
| F12 | Enregistrer un retour : retard, pénalité, état de l'exemplaire, file de réservation ; reçu | Bibliothécaire, Admin | `LoanService::return` |
| F13 | Déclarer un exemplaire perdu (frais) | Bibliothécaire, Admin | `LoanService::markLost` |
| F14 | Valider / annuler (avec motif) des réservations ; réserver au guichet | Bibliothécaire, Admin | `ReservationController` |
| F15 | Encaisser une pénalité (paiement partiel possible) ; reçu de paiement | Bibliothécaire, Admin | `PenaltyService::pay` |
| F16 | Annuler une pénalité avec motif obligatoire | Admin | `Gate cancel-penalty` |
| F17 | Rechercher un exemplaire par code-barres / QR code (douchette ou caméra) | Bibliothécaire, Admin | `GET /api/staff/copies/lookup` |
| F18 | Gérer livres, couvertures, exemplaires, auteurs, catégories, éditeurs ; archivage | Admin | `BookController`, `BookCopyController`, `ReferenceController` |
| F19 | Importer / exporter le catalogue en CSV ; détecter les ISBN en double | Admin (import), personnel (export) | `BookController::import/export/checkIsbn` |
| F20 | Gérer les comptes du personnel | Admin | `AdminController::staff*` |
| F21 | Modifier les paramètres (nom, logo, contact, horaires, règles, tarifs, notifications, thème) | Admin | `AdminController::updateSettings` |
| F22 | Tableaux de bord avec statistiques et graphiques issus de la base | Admin, Bibliothécaire, Adhérent | `DashboardController`, `MeController::dashboard` |
| F23 | Rapports filtrés par période, export PDF et Excel | Personnel (financier : Admin) | `ReportController` |
| F24 | Journal d'activité consultable et filtrable | Admin | `ActivityLog`, `/admin/journal` |
| F25 | Tâches automatiques : retards, rappels, réservations expirées, adhésions qui expirent | Système | commande `bibliotheque:taches-quotidiennes` |

## 2.2 Exigences non fonctionnelles

| Domaine | Exigence | Mise en œuvre |
|---|---|---|
| Sécurité | Mots de passe hachés (bcrypt) | cast `hashed` du modèle `User` |
| Sécurité | Contrôle d'accès côté serveur | middleware `role:`, Gates, requêtes limitées à l'adhérent connecté |
| Sécurité | CSRF, session sécurisée | Sanctum SPA (cookie `XSRF-TOKEN`), régénération de session à la connexion |
| Sécurité | Limitation de débit | 5 tentatives de connexion / minute ; 180 requêtes API / minute |
| Sécurité | Validation serveur, protection injection SQL / XSS | Form validation Laravel, Eloquent (requêtes préparées), échappement React |
| Sécurité | Fichiers envoyés sûrs | type MIME image, taille max, noms aléatoires, disque `public` |
| Sécurité | CORS restreint | seule l'origine `FRONTEND_URL` est autorisée |
| Intégrité | Pas de double emprunt d'un exemplaire | transaction + `lockForUpdate` + index unique sur `open_copy_id` |
| Intégrité | Montants exacts | colonnes `DECIMAL(10,2)` |
| Traçabilité | Audit des opérations | table `activity_logs` (utilisateur, action, IP, date) |
| Ergonomie | Interface en français, MAD, dates JJ/MM/AAAA | `lib/format.ts`, traductions `lang/fr` |
| Ergonomie | Responsive (téléphone à 27") | Tailwind, tests Playwright sur 7 tailles d'écran |
| Accessibilité | Navigation clavier, contrastes, libellés | composants accessibles, contrôle axe-core (WCAG 2 AA) |
| Performance | Pagination et chargement à la demande | pagination API, découpage du code React par page |
| Maintenabilité | Code organisé et commenté | services métier, composants réutilisables, commentaires en français |
| Qualité | Tests automatisés | PHPUnit, Vitest, Playwright (voir `10-tests.md`) |
