# Dar Lektab — Gestion d'une bibliothèque

**Projet universitaire — Sujet n° 06 « Gestion d'une bibliothèque » · Groupe 10**
Nabil Elbokhary · Noureddine Achbili · Oussama Kazzi

Dar Lektab est une application web complète pour une bibliothèque de quartier. Le public consulte le
catalogue en ligne ; les adhérents réservent et suivent leurs emprunts ; les bibliothécaires gèrent les prêts, les
retours, les réservations et les pénalités ; l'administrateur pilote le fonds, le personnel et les règles de prêt.

![Page d'accueil](docs/captures/readme-accueil.png)

---

## Sommaire

1. [Le projet en bref](#1-le-projet-en-bref)
2. [Fonctionnalités par rôle](#2-fonctionnalités-par-rôle)
3. [Règles de gestion](#3-règles-de-gestion)
4. [Architecture technique](#4-architecture-technique)
5. [Organisation du code](#5-organisation-du-code)
6. [Base de données](#6-base-de-données)
7. [API REST](#7-api-rest)
8. [Sécurité](#8-sécurité)
9. [Interface et design](#9-interface-et-design)
10. [Installation pas à pas](#10-installation-pas-à-pas)
11. [Comptes de démonstration](#11-comptes-de-démonstration)
12. [Commandes utiles](#12-commandes-utiles)
13. [Tests](#13-tests)
14. [Dépannage](#14-dépannage)
15. [Documentation détaillée](#15-documentation-détaillée)
16. [Limites connues et pistes](#16-limites-connues-et-pistes)

---

## 1. Le projet en bref

| | |
|---|---|
| **Type** | Application web « SPA » (une page React) + API REST (Laravel) |
| **Langue de l'interface** | Français · monnaie : dirham (MAD) |
| **Rôles** | Visiteur, adhérent, bibliothécaire, administrateur |
| **Données de démonstration** | 102 livres, 252 exemplaires, 32 adhérents, emprunts, réservations et pénalités |
| **Tests** | 59 tests Laravel · 16 tests de composants · 45 tests de bout en bout (navigateur) |

Le cycle de vie d'un livre dans l'application :

```mermaid
flowchart LR
    A[Livre ajouté au catalogue] --> B[Exemplaires créés<br/>codes uniques]
    B --> C{Exemplaire<br/>disponible ?}
    C -- oui --> D[Emprunt au guichet]
    C -- non --> E[Réservation<br/>file d'attente]
    E -->|retour d'un exemplaire| F[Mis de côté<br/>pour le 1er de la file]
    F --> D
    D --> G{Rendu à temps ?}
    G -- oui --> H[Retour : exemplaire disponible]
    G -- non --> I[Retour + pénalité<br/>jours × taux]
    D -.-> J[Prolongation<br/>si personne n'attend]
    D -.-> K[Perte : frais<br/>de remplacement]
```

---

## 2. Fonctionnalités par rôle

### Visiteur (sans compte)
- Page d'accueil : catégories, carrousel « Les incontournables », nouveautés, explication « Comment emprunter ? », FAQ
  construite à partir des vraies règles de prêt.
- **Catalogue** : recherche (titre, auteur, ISBN), filtres (catégorie, auteur, langue, disponibilité), tri, pagination,
  vue grille ou liste. Les filtres sont dans l'URL (lien partageable).
- Fiche détaillée d'un livre : couverture, résumé, auteurs, exemplaires disponibles.
- Pages Catégories, Nouveautés, Livres populaires, À propos, Contact, crédits photographiques.
- Inscription en ligne et connexion, mot de passe oublié.

### Adhérent — espace `/espace`
- Tableau de bord : emprunts en cours, retours à venir, réservations, pénalités.
- Réserver un livre indisponible (avec position dans la file d'attente), annuler une réservation.
- Demander la **prolongation** d'un emprunt.
- Historique des emprunts, pénalités et paiements.
- **Favoris**, notifications, profil, **carte d'adhérent avec QR code** (imprimable).

### Bibliothécaire — espace `/gestion`
- **Poste de prêt** : vue du jour (retours attendus, retards, réservations à préparer).
- **Nouvel emprunt** : recherche de l'adhérent et de l'exemplaire, contrôle automatique des droits, reçu imprimable.
- Saisie des codes d'exemplaires au clavier, à la douchette ou **à la caméra** (lecture du code-barres dans Chrome,
  Edge et Android).
- **Retours** : état de l'exemplaire, calcul automatique du retard et de la pénalité, mise en maintenance.
- Réservations (validation, annulation avec motif), pénalités (paiement complet ou partiel, reçu).
- Adhérents : inscription au guichet, fiche, renouvellement, suspension.
- Livres et exemplaires (consultation), **rapports** avec exports PDF et Excel.
- Recherche rapide partout avec **Ctrl + K**.

### Administrateur — espace `/admin`
- Tout ce que fait le bibliothécaire, plus :
- Tableau de bord statistique (indicateurs + graphiques).
- Gestion complète du catalogue : livres (ajout, modification, archivage, import/export CSV), auteurs, catégories,
  éditeurs, exemplaires.
- Abonnements, **personnel** (comptes bibliothécaires), **paramètres de la bibliothèque** (identité, logo, règles de
  prêt), **journal d'activité**, annulation de pénalités.

---

## 3. Règles de gestion

Toutes les valeurs ci-dessous sont des **paramètres** modifiables par l'administrateur (page Paramètres) ; les
valeurs par défaut sont dans `backend/app/Support/Settings.php`.

| Règle | Valeur par défaut |
|---|---|
| Durée d'un emprunt | 14 jours |
| Emprunts simultanés maximum | 3 |
| Prolongations par emprunt | 1, de 7 jours |
| Pénalité de retard | 5 MAD par jour |
| Plafond de pénalités impayées (au-delà : emprunts bloqués) | 50 MAD |
| Frais pour un livre perdu | 200 MAD |
| Délai pour retirer une réservation | 3 jours |
| Adhésion | 12 mois, 100 MAD |
| Rappel avant la date de retour | 2 jours avant |

**Un adhérent peut emprunter si :** son compte est actif, son adhésion n'est pas expirée, il n'a pas atteint la limite
d'emprunts, il n'a aucun emprunt en retard et ses pénalités impayées ne dépassent pas le plafond.

**Pénalité de retard :** `jours de retard × taux`. Le taux est **mémorisé au moment de l'emprunt** : si
l'administrateur change le tarif ensuite, les emprunts en cours gardent l'ancien.

**Prolongation :** refusée si le nombre maximum est atteint, si l'emprunt est en retard, ou si quelqu'un attend ce livre.

**Réservations :** file d'attente chronologique. Quand un exemplaire revient, il est mis de côté pour le premier de la
file, qui est prévenu ; s'il ne vient pas dans le délai, la réservation expire et l'exemplaire passe au suivant.

**Tâches automatiques quotidiennes** (commande `bibliotheque:taches-quotidiennes`, chaque jour à 00h05) :
passage des emprunts dépassés en « en retard » avec notification, rappels avant échéance, expiration des réservations
non retirées, avertissement des adhésions qui expirent dans 7 jours.

**Statuts utilisés**

| Objet | Statuts |
|---|---|
| Exemplaire | disponible · emprunté · réservé · maintenance · perdu · archivé |
| Emprunt | en cours · en retard · retourné · perdu |
| Réservation | en attente · confirmée · disponible · annulée · expirée · terminée |
| Pénalité | impayée · partielle · payée · annulée (types : retard, perte, dégradation) |
| Adhérent | actif · suspendu |

---

## 4. Architecture technique

```mermaid
flowchart LR
    U[Navigateur] -->|pages| V[Frontend React<br/>Vite · port 5173]
    V -->|/api · /sanctum<br/>cookie de session + CSRF| L[API Laravel<br/>port 8000]
    L --> M[(MySQL / MariaDB<br/>base bibliotheque)]
    L --> S[storage/<br/>couvertures, logo]
    L -.->|tâche planifiée| T[Retards · rappels<br/>réservations expirées]
    L -.->|une fois| O[Open Library<br/>couvertures des livres]
```

| Couche | Technologies |
|---|---|
| Frontend | React 19, TypeScript 7, Vite 8, Tailwind CSS 4, React Router 8, GSAP 3 (animations), Recharts (graphiques), Lucide (icônes), qrcode.react |
| Backend | PHP 8.3, Laravel 13, Laravel Sanctum (authentification), DomPDF (PDF), PhpSpreadsheet (Excel) |
| Base de données | MySQL / MariaDB (XAMPP) |
| Documentation API | OpenAPI 3 + Swagger UI sur `/api/docs` |
| Tests | PHPUnit, Vitest + Testing Library, Playwright + axe-core (accessibilité) |

**Principe :** le frontend ne contient aucune règle métier. Il affiche et envoie des requêtes ; toutes les décisions
(droits, calcul des pénalités, file d'attente…) sont prises par l'API, dans les **services** Laravel. En développement,
Vite redirige `/api`, `/sanctum` et `/storage` vers Laravel : le navigateur ne voit qu'une seule adresse, ce qui permet
l'authentification par cookie.

---

## 5. Organisation du code

```
gestion de bibliotique/
├── backend/                         API Laravel
│   ├── app/
│   │   ├── Http/Controllers/        Public, Auth, Me (adhérent), Staff/ (personnel), Admin/
│   │   ├── Http/Middleware/         EnsureRole : contrôle du rôle sur les routes
│   │   ├── Services/                Règles métier : LoanService, ReservationService, PenaltyService, MemberService
│   │   ├── Models/                  16 modèles Eloquent (Book, BookCopy, Loan, Member, Reservation…)
│   │   ├── Notifications/           LibraryNotification (base de données + e-mail)
│   │   ├── Console/Commands/        Tâches quotidiennes, téléchargement des couvertures
│   │   └── Support/Settings.php     Paramètres de la bibliothèque (valeurs par défaut + table settings)
│   ├── database/migrations/         Structure de la base
│   ├── database/seeders/            Données de démonstration
│   ├── routes/api.php               84 routes de l'API
│   ├── public/openapi.yaml          Description de l'API (Swagger)
│   └── tests/                       Tests PHPUnit (Unit/ et Feature/)
├── frontend/                        Application React
│   ├── src/
│   │   ├── pages/public/            Accueil, catalogue, fiche livre, connexion, inscription, pages d'info
│   │   ├── pages/member/            Espace adhérent
│   │   ├── pages/staff/             Espace bibliothécaire (aussi utilisé par l'admin)
│   │   ├── pages/admin/             Pages réservées à l'administrateur
│   │   ├── components/ui/           Boutons, champs, cartes, tableaux, fenêtres modales…
│   │   ├── components/layout/       Mises en page publique et applicative, logo
│   │   ├── lib/                     Appels API, authentification, formats FR, thème, animations
│   │   └── index.css                Système de design (couleurs, typographie, mode sombre)
│   ├── e2e/                         Tests Playwright
│   └── public/                      Favicon (logo), photos libres de droits
├── docs/                            Documentation complète (en français) + captures d'écran
├── version-simple/                  Première version du projet (sauvegarde) + export SQL d'origine
├── PROGRESS.md                      Suivi du backend : tâches, résultats de tests, décisions
└── FRONTEND_PROGRESS.md             Suivi des refontes de l'interface
```

---

## 6. Base de données

Base `bibliotheque` (MySQL/MariaDB), créée par les migrations Laravel. Tables principales :

| Domaine | Tables |
|---|---|
| Comptes | `users`, `roles`, `sessions`, `password_reset_tokens` |
| Catalogue | `books`, `book_author`, `authors`, `categories`, `publishers`, `book_copies` |
| Adhérents | `members`, `subscriptions`, `favorites` |
| Circulation | `loans`, `loan_extensions`, `reservations`, `penalties`, `payments` |
| Système | `notifications`, `activity_logs`, `settings`, `jobs`, `cache` |

Points de conception importants :
- un **livre** (notice) a plusieurs **exemplaires** physiques, chacun avec un code unique et son propre statut ;
- un **index unique** en base empêche qu'un même exemplaire ait deux emprunts ouverts (protection contre le double
  clic ou deux guichets simultanés) ;
- chaque action sensible est inscrite dans `activity_logs` (qui, quoi, quand) ;
- les anciennes tables de la première version (`livres`, `emprunts`, `adherents`) ont été importées dans le nouveau
  schéma par la migration `import_legacy_data`.

MCD, MLD et dictionnaire de données : [docs/04-base-de-donnees.md](docs/04-base-de-donnees.md).

---

## 7. API REST

84 routes sous le préfixe `/api`, regroupées par niveau d'accès :

| Groupe | Exemples | Accès |
|---|---|---|
| Public | `GET /api/books`, `/api/categories`, `/api/authors`, `/api/settings`, accueil | Tout le monde |
| Authentification | `POST /api/login`, `/api/register`, `/api/logout`, mot de passe oublié | Visiteur (limité en nombre de tentatives) |
| Adhérent | `/api/me/loans`, `/api/me/reservations`, prolongation, favoris, carte | Adhérent connecté |
| Personnel | emprunts, retours, réservations, pénalités, adhérents, rapports, exports | Bibliothécaire et admin |
| Administration | livres (écriture), auteurs, catégories, éditeurs, personnel, paramètres, journal | Admin uniquement |

Documentation interactive (Swagger) : **http://localhost:8000/api/docs** · détails :
[docs/06-api-rest.md](docs/06-api-rest.md).

---

## 8. Sécurité

- **Authentification** par session Laravel Sanctum (cookie `HttpOnly` + jeton CSRF), pas de jeton stocké dans le navigateur.
- **Rôles** vérifiés côté serveur sur chaque route (middleware `EnsureRole` + Gates) : masquer un bouton ne suffit
  jamais, l'API refuse (401/403).
- Un adhérent ne peut lire ni modifier les données d'un autre adhérent.
- **Mots de passe** hachés (bcrypt), 8 caractères minimum ; **limitation** à 5 tentatives de connexion.
- Validation de toutes les entrées (formulaires et fichiers : seules les images sont acceptées pour les couvertures).
- Transactions et verrous en base pour les emprunts, retours et réservations (pas de double emprunt).
- Aucune donnée personnelle dans les réponses publiques ; actions sensibles journalisées.
- Les secrets (`APP_KEY`, mots de passe de base) sont dans `backend/.env`, **jamais** dans le code ni dans Git.

Détails : [docs/05-architecture.md](docs/05-architecture.md).

---

## 9. Interface et design

- **Identité :** logo Dar Lektab (livre ouvert formant une porte en arc), vert profond, ivoire et touches dorées.
- **Typographie :** Inter pour tout le texte et les titres ; Playfair Display pour le nom « Dar Lektab ».
- **Site public :** hero avec photo en bandes arrondies, carrousel en arc vertical « Les incontournables » (livres en
  volume, panneau vert en verre dépoli), catalogue avec filtres.
- **Espace de gestion :** barre latérale verte, cartes et tableaux arrondis, entrée en douceur de chaque page,
  palette de commandes (Ctrl + K).
- **Mode sombre** (clair / sombre / système), mémorisé.
- **Responsive :** téléphone, tablette, ordinateur.
- **Accessibilité :** navigation au clavier, libellés pour lecteurs d'écran, contrastes vérifiés automatiquement
  (axe-core), animations désactivées si l'utilisateur a demandé moins de mouvement (`prefers-reduced-motion`).
- **Couvertures :** vraies couvertures téléchargées depuis Open Library ; si une image manque, une couverture
  lisible est générée automatiquement.

| Catalogue | Tableau de bord administrateur |
|---|---|
| ![Catalogue](docs/captures/readme-catalogue.png) | ![Administration](docs/captures/readme-admin.png) |

---

## 10. Installation pas à pas

### Prérequis (Windows)

| Outil | Version | Remarque |
|---|---|---|
| XAMPP | PHP 8.3+, MariaDB | Démarrer **MySQL** dans le panneau XAMPP. Extensions PHP `gd`, `intl`, `zip` activées dans `php.ini` |
| Composer | 2.x | Gestionnaire de paquets PHP |
| Node.js | 20+ (avec npm) | Pour le frontend |

> Si la commande `php` n'est pas reconnue, utilisez le chemin complet `C:\xampp\php\php.exe` ou ajoutez
> `C:\xampp\php` à la variable d'environnement `PATH`.

### Étape 1 — Base de données

Dans phpMyAdmin (http://localhost/phpmyadmin), créez une base vide nommée **`bibliotheque`**
(interclassement `utf8mb4_unicode_ci`).

### Étape 2 — Backend (API Laravel)

```bash
cd backend
composer install
copy .env.example .env           # puis vérifier DB_DATABASE, DB_USERNAME, DB_PASSWORD dans .env
php artisan key:generate
php artisan migrate --seed       # crée les tables et les données de démonstration
php artisan storage:link         # rend les couvertures et le logo accessibles
php artisan bibliotheque:couvertures   # télécharge les vraies couvertures (Internet requis, ~1 min)
php artisan serve                # API sur http://localhost:8000
```

### Étape 3 — Frontend (React)

Dans un **second terminal** :

```bash
cd frontend
npm install
npm run dev                      # site sur http://localhost:5173
```

Ouvrez **http://localhost:5173**. Le backend et le frontend doivent tourner en même temps.

### Étape 4 (facultative) — Tâches automatiques

Pour que les retards, rappels et expirations soient traités chaque jour, dans un troisième terminal :

```bash
cd backend
php artisan schedule:work
```

En production, on remplace cette commande par une tâche cron : `* * * * * php artisan schedule:run`.

Guide détaillé, captures et cas particuliers : [docs/07-installation.md](docs/07-installation.md).

---

## 11. Comptes de démonstration

> **Développement uniquement.** Ces comptes sont créés par `php artisan db:seed` et ne doivent **jamais** exister sur
> un serveur de production. Les adresses en `@bibliohub.ma` datent de l'ancien nom du projet.

| Rôle | E-mail | Mot de passe | Arrive sur |
|---|---|---|---|
| Administrateur | admin@bibliohub.ma | Admin@2026 | `/admin` |
| Bibliothécaire | bibliothecaire1@bibliohub.ma (aussi 2 et 3) | Biblio@2026 | `/gestion` |
| Adhérent | adherent@bibliohub.ma | Adherent@2026 | `/espace` |

Les e-mails envoyés par l'application (réinitialisation de mot de passe, notifications) sont écrits dans
`backend/storage/logs/laravel.log` en développement (`MAIL_MAILER=log`).

---

## 12. Commandes utiles

### Backend (`cd backend`)

| Commande | Rôle |
|---|---|
| `php artisan serve` | Lance l'API (port 8000) |
| `php artisan migrate --seed` | Crée les tables et les données de démo |
| `php artisan bibliotheque:couvertures` | Télécharge les couvertures manquantes (`--force` pour tout refaire, `--book=ID`, `--cover-id=ID`) |
| `php artisan bibliotheque:taches-quotidiennes` | Lance tout de suite les tâches quotidiennes |
| `php artisan schedule:work` | Exécute les tâches planifiées en local |
| `php artisan test` | Tests PHPUnit |
| `vendor/bin/pint` | Mise en forme du code PHP |

### Frontend (`cd frontend`)

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement (port 5173) |
| `npm run build` | Vérification TypeScript + version de production dans `dist/` |
| `npm run lint` | Analyse du code |
| `npm test` | Tests de composants (Vitest) |
| `npm run test:e2e` | Tests de bout en bout (Playwright) |

---

## 13. Tests

Les tests utilisent des **bases séparées** : la base de développement `bibliotheque` n'est jamais modifiée.

| Suite | Commande | Base | Résultat |
|---|---|---|---|
| PHPUnit (règles métier, droits, API) | `php artisan test` | `bibliotheque_test` | 59 tests, 243 assertions ✔ |
| Vitest (composants React, formats) | `npm test` | — (API simulée) | 16 tests ✔ |
| Playwright (parcours complets dans Chromium, accessibilité, mobile, mode sombre) | `npm run test:e2e` | `bibliotheque_e2e`, recréée à chaque lancement | 45 tests ✔ |

Avant le premier lancement, créez les bases vides `bibliotheque_test` et `bibliotheque_e2e`. Les tests de bout en bout
démarrent eux-mêmes un Laravel dédié (port 8001) et un Vite dédié (port 5174) ; sous Windows, indiquez le PHP de XAMPP :

```bash
# PowerShell
$env:PHP_BINARY = "C:\xampp\php\php.exe"; npm run test:e2e
```

Ce que couvre chaque fichier de test : [docs/10-tests.md](docs/10-tests.md).

---

## 14. Dépannage

| Problème | Solution |
|---|---|
| `php` n'est pas reconnu | Utiliser `C:\xampp\php\php.exe` ou ajouter `C:\xampp\php` au `PATH` |
| `SQLSTATE[HY000] [2002]` / connexion refusée | MySQL n'est pas démarré dans XAMPP |
| Le site s'affiche mais aucun livre / erreur réseau | L'API (`php artisan serve`) n'est pas lancée |
| Erreur 419 ou déconnexion immédiate | Ouvrir le site via `http://localhost:5173` (pas `127.0.0.1`), vérifier `SANCTUM_STATEFUL_DOMAINS` dans `.env` |
| Couvertures absentes | Lancer `php artisan storage:link` puis `php artisan bibliotheque:couvertures` |
| Changement de nom/paramètre non visible | `php artisan config:clear` et `php artisan cache:clear`, puis Ctrl + F5 dans le navigateur |
| Erreur `ext-gd` / `ext-zip` à `composer install` | Activer les extensions dans `C:\xampp\php\php.ini` (retirer le `;`) |

---

## 15. Documentation détaillée

| # | Document | Contenu |
|---|---|---|
| 1 | [Cahier des charges](docs/01-cahier-des-charges.md) | Contexte, objectifs, périmètre |
| 2 | [Exigences](docs/02-exigences.md) | Exigences fonctionnelles et non fonctionnelles |
| 3 | [Conception UML](docs/03-conception-uml.md) | Cas d'utilisation, classes, séquences |
| 4 | [Base de données](docs/04-base-de-donnees.md) | MCD, MLD, dictionnaire de données |
| 5 | [Architecture et sécurité](docs/05-architecture.md) | Couches, flux, choix techniques |
| 6 | [API REST](docs/06-api-rest.md) | Points d'accès, codes de réponse |
| 7 | [Installation](docs/07-installation.md) | Installation détaillée |
| 8 | [Guide utilisateur](docs/08-guide-utilisateur.md) | Adhérent et bibliothécaire |
| 9 | [Guide administrateur](docs/09-guide-administrateur.md) | Paramètres, personnel, catalogue |
| 10 | [Tests](docs/10-tests.md) | Stratégie et résultats |
| — | [Crédits photographiques](docs/credits-photos.md) | Origine et licences des photos |

Suivi du travail : [PROGRESS.md](PROGRESS.md) (backend) et [FRONTEND_PROGRESS.md](FRONTEND_PROGRESS.md) (interface).

---

## 16. Limites connues et pistes

- Les e-mails sont écrits dans le journal en développement ; un vrai serveur SMTP est à configurer pour la production.
- Les paiements sont enregistrés par le personnel (espèces, carte, virement) : pas de paiement en ligne.
- Les couvertures viennent d'Open Library : pour quelques titres, l'édition affichée peut différer de l'exemplaire réel
  (corrigeable avec `php artisan bibliotheque:couvertures --book=ID --cover-id=ID`).
- La lecture du code-barres à la caméra dépend du navigateur (API `BarcodeDetector`) ; ailleurs, on saisit le code.
- Pistes : application mobile, recommandations de lecture, statistiques par catégorie plus poussées.

---

*Projet réalisé dans le cadre du module de développement web — sujet n° 06, groupe 10.*
