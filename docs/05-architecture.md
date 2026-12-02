# 5. Architecture de l'application

```mermaid
flowchart LR
    N[Navigateur] -->|HTTP| V["Serveur Vite (dev, port 5173)<br/>Application React + TypeScript"]
    V -->|"proxy /api, /sanctum, /storage"| L["Laravel 13 (port 8000)<br/>API REST"]
    L --> M[(MySQL / MariaDB<br/>base bibliotheque)]
    L --> F[(storage/app/public<br/>couvertures, photos, logo)]
    L --> Lg[(storage/logs<br/>e-mails en développement)]
    C["Planificateur<br/>php artisan schedule:work"] -->|chaque jour| L
    N -.->|couvertures publiques par ISBN| OL[Open Library]
```

Le proxy de Vite fait que le navigateur ne voit **qu'une seule origine** : le cookie de session et le jeton CSRF de Sanctum
fonctionnent sans configuration compliquée. En production, le dossier `frontend/dist` est servi par le même serveur web
que l'API (même domaine).

## 5.1 Backend (Laravel) — `backend/`

| Dossier | Rôle |
|---|---|
| `routes/api.php` | Toutes les routes, regroupées par niveau d'accès (public, connecté, personnel, administrateur) |
| `app/Http/Middleware/EnsureRole.php` | Vérifie le rôle (`role:admin,bibliothecaire`) et que le compte est actif |
| `app/Http/Controllers` | Contrôleurs « minces » : validation des données, appel des services, réponse JSON |
| `app/Services` | **Règles métier** : `LoanService` (emprunt, retour, perte, prolongation), `ReservationService` (file d'attente), `PenaltyService` (paiements, annulation), `MemberService` (inscription, renouvellement) |
| `app/Models` | Modèles Eloquent, relations, attributs calculés (`days_late`, `is_valid`, `remaining_amount`) |
| `app/Support/Settings.php` | Paramètres : valeurs par défaut + valeurs enregistrées (cache) |
| `app/Notifications/LibraryNotification.php` | Notification unique (base de données + e-mail si activé) |
| `app/Console/Commands/DailyTasks.php` | Tâches quotidiennes planifiées (`routes/console.php`) |
| `lang/fr` | Messages de validation et d'authentification en français |
| `resources/views/reports/pdf.blade.php` | Modèle des rapports PDF (DomPDF) |
| `public/openapi.yaml` | Documentation OpenAPI affichée par Swagger UI sur `/api/docs` |
| `tests/` | Tests unitaires et fonctionnels (PHPUnit) |

**Choix techniques**

- *Sanctum en mode SPA* plutôt que des jetons dans le `localStorage` : un cookie `HttpOnly` n'est pas lisible par un script
  malveillant (protection XSS), et la protection CSRF est assurée par le cookie `XSRF-TOKEN`.
- *Services métier* séparés des contrôleurs : les mêmes règles sont utilisées par l'API, la commande planifiée et les tests.
- *Transactions + verrous* (`lockForUpdate`) pour les opérations concurrentes, et un *index unique* en dernier rempart.
- *Paramètres en base* avec valeurs par défaut dans le code : l'application fonctionne même si la table est vide.
- *Une seule classe de notification* paramétrée (type, titre, message, lien) : plus simple qu'une classe par événement.
- *E-mails* : pilote `log` en local (aucun service payant). Pour tester visuellement, installer Mailpit (gratuit) et utiliser
  `MAIL_MAILER=smtp`, `MAIL_HOST=127.0.0.1`, `MAIL_PORT=1025`.

## 5.2 Frontend (React + TypeScript) — `frontend/src/`

| Dossier | Rôle |
|---|---|
| `lib/api.ts` | Client HTTP : cookies, jeton CSRF, erreurs en français, téléchargements |
| `lib/auth.tsx`, `settings.tsx`, `theme.tsx`, `toast.tsx` | Contextes : utilisateur connecté, paramètres publics, thème clair/sombre, messages |
| `lib/format.ts` | Dates françaises, montants en MAD, libellés et couleurs des statuts |
| `components/ui` | Composants réutilisables : boutons, champs, tableaux paginés, modales, boîte de confirmation, liste déroulante avec recherche, états vides / erreurs / chargement |
| `components/layout` | Mise en page publique, application avec barre latérale repliable, protection des routes par rôle |
| `components/` | Couverture de livre, carte de livre, carte d'adhérent avec QR code, scanner, graphiques |
| `pages/public` | Site public et authentification |
| `pages/member` | Espace adhérent |
| `pages/staff` | Poste de prêt, circulation, adhérents, livres, rapports (bibliothécaire et administrateur) |
| `pages/admin` | Tableau de bord, référentiels, abonnements, personnel, paramètres, journal |
| `App.tsx` | Routes ; les espaces connectés sont chargés à la demande (fichiers séparés) |

Les routes du personnel existent sous `/gestion` (bibliothécaire) et `/admin` (administrateur) avec les **mêmes pages** :
seul le menu change. Les pages réservées à l'administrateur sont protégées côté interface *et* côté API.

## 5.3 Sécurité — récapitulatif

| Menace | Protection |
|---|---|
| Vol de mot de passe | Hachage bcrypt, 8 caractères minimum (lettres + chiffres), limitation à 5 tentatives par minute |
| Accès non autorisé | Middleware de rôle + Gates + données de l'adhérent filtrées par l'utilisateur connecté |
| CSRF | Cookie `XSRF-TOKEN` + en-tête `X-XSRF-TOKEN` (Sanctum) |
| Fixation de session | `session()->regenerate()` à la connexion, invalidation à la déconnexion |
| Injection SQL | Eloquent / Query Builder (requêtes préparées) |
| XSS | Échappement automatique de React ; aucune insertion HTML brute |
| Fichiers malveillants | Validation MIME image, taille maximale, nom aléatoire, stockage hors du code |
| Redirection ouverte | La page de connexion ne redirige que vers une adresse interne commençant par `/` |
| Fuite d'information | « Mot de passe oublié » répond de la même façon que le compte existe ou non |
| Secrets | Aucun secret dans le code : `.env` (non versionné), modèle `.env.example` |
| Comptes de démonstration | Affichés sur la page de connexion **uniquement en développement** (`import.meta.env.DEV`) |
