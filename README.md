# Dar Lektab — Gestion d'une bibliothèque

**Projet universitaire — Sujet n° 06 « Gestion d'une bibliothèque » · Groupe 10**
Nabil Elbokhary · Noureddine Achbili · Oussama Kazzi

🌐 **Site en ligne : https://dar-lektab.vercel.app**

Dar Lektab (« la maison du livre ») est une application web complète pour une bibliothèque de quartier.
Le public consulte le catalogue en ligne ; les adhérents réservent et suivent leurs emprunts ; les bibliothécaires
gèrent les prêts, les retours, les réservations et les pénalités ; l'administrateur pilote le fonds, le personnel et
les règles de prêt.

![Page d'accueil](docs/captures/readme-accueil.png)

---

## Sommaire

1. [Le projet en 30 secondes](#1-le-projet-en-30-secondes)
2. [Le problème et la solution](#2-le-problème-et-la-solution)
3. [Comment nous avons construit le projet](#3-comment-nous-avons-construit-le-projet)
4. [Technologies utilisées (et pourquoi)](#4-technologies-utilisées-et-pourquoi)
5. [Architecture](#5-architecture)
6. [Fonctionnalités par rôle](#6-fonctionnalités-par-rôle)
7. [Règles de gestion](#7-règles-de-gestion)
8. [Base de données](#8-base-de-données)
9. [API REST](#9-api-rest)
10. [Sécurité](#10-sécurité)
11. [Interface et design](#11-interface-et-design)
12. [Tests et qualité](#12-tests-et-qualité)
13. [Déploiement en ligne](#13-déploiement-en-ligne)
14. [Installation en local](#14-installation-en-local)
15. [Comptes de démonstration](#15-comptes-de-démonstration)
16. [Organisation du code](#16-organisation-du-code)
17. [Limites actuelles et évolutions prévues](#17-limites-actuelles-et-évolutions-prévues)
18. [Guide pour la présentation](#18-guide-pour-la-présentation)
19. [Documentation détaillée](#19-documentation-détaillée)

---

## 1. Le projet en 30 secondes

| | |
|---|---|
| **Type** | Application web « SPA » (une seule page React) + API REST (Laravel) |
| **Langue / monnaie** | Français · dirham marocain (MAD) |
| **Rôles** | Visiteur, adhérent, bibliothécaire, administrateur |
| **Données de démonstration** | 102 livres, 252 exemplaires, 32 adhérents, plus de 1 500 emprunts, réservations et pénalités |
| **Taille** | 16 modèles, 4 services métier, 84 routes d'API, une quarantaine de pages |
| **Tests** | 66 tests Laravel · 16 tests de composants · 43 tests de bout en bout dans un vrai navigateur |
| **Hébergement** | Vercel (site + API) · TiDB Cloud (base MySQL) · Vercel Blob (images) — offres gratuites |

---

## 2. Le problème et la solution

**Le problème.** Une petite bibliothèque gère souvent ses prêts sur papier ou dans un tableur : on ne sait pas quel
livre est disponible, les retards sont oubliés, les pénalités sont calculées à la main, et les lecteurs doivent se
déplacer pour savoir si un livre est là.

**La solution Dar Lektab.**
- Un **catalogue public en ligne** : on sait avant de venir si le livre est disponible.
- Une **réservation** avec file d'attente : quand le livre revient, il est mis de côté pour le premier de la file.
- Un **poste de prêt** pour le bibliothécaire : emprunt et retour en quelques secondes, avec lecture de code-barres.
- Des **règles automatiques** : contrôle des droits d'emprunt, calcul des pénalités, rappels, relances de retard.
- Un **tableau de bord** et des **rapports PDF / Excel** pour l'administrateur.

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

## 3. Comment nous avons construit le projet

Le projet est parti d'une **première version simple** (un CRUD PHP : livres, adhérents, emprunts), conservée dans
[`version-simple/`](version-simple/) avec son export SQL. Nous l'avons transformée, étape par étape, en application
complète.

| Étape | Ce que nous avons fait |
|---|---|
| **1. Analyse** | Étude de la v1, rédaction du [cahier des charges](docs/01-cahier-des-charges.md) et des [exigences](docs/02-exigences.md), sauvegarde de l'ancienne version. |
| **2. Conception** | Diagrammes UML (cas d'utilisation, classes, séquences, états) et modèle de données (MCD / MLD). Voir [docs/03](docs/03-conception-uml.md) et [docs/04](docs/04-base-de-donnees.md). |
| **3. Base de données et comptes** | Migrations Laravel, reprise des anciennes données, rôles, authentification sécurisée (Sanctum). |
| **4. Logique métier** | Services pour les emprunts, retours, prolongations, réservations, pénalités et paiements, avec transactions et verrous. |
| **5. Espaces de gestion** | Poste de prêt du bibliothécaire, gestion du catalogue, des adhérents, du personnel et des paramètres. |
| **6. Site public et espace adhérent** | Accueil, catalogue avec filtres, fiche livre, inscription, tableau de bord adhérent, carte avec QR code. |
| **7. Automatisation et rapports** | Notifications, tâches quotidiennes (retards, rappels, expirations), 10 rapports PDF / Excel, journal d'activité. |
| **8. Design** | Identité visuelle « Dar Lektab », composants réutilisables, animations, responsive, accessibilité. |
| **9. Tests** | Tests automatiques à trois niveaux (API, composants, parcours complets) : ils ont permis de trouver et corriger une dizaine de bugs. |
| **10. Déploiement** | Mise en ligne gratuite sur Vercel + TiDB Cloud, stockage persistant des images, tâche planifiée quotidienne. |

**Notre principe de travail :** toutes les règles métier sont dans le **backend** (les services Laravel). Le frontend
ne fait qu'afficher et envoyer des demandes. Ainsi, même si quelqu'un contourne l'interface, l'API refuse toute
action non autorisée.

Le suivi détaillé du travail est dans [PROGRESS.md](PROGRESS.md) (backend) et
[FRONTEND_PROGRESS.md](FRONTEND_PROGRESS.md) (interface).

---

## 4. Technologies utilisées (et pourquoi)

| Couche | Technologie | Pourquoi ce choix |
|---|---|---|
| **Frontend** | **React 19** + **TypeScript** | Interface rapide sans rechargement de page ; TypeScript détecte les erreurs avant l'exécution. |
| | **Vite 8** | Serveur de développement instantané et build de production optimisé. |
| | **Tailwind CSS 4** | Mise en forme rapide et cohérente directement dans les composants. |
| | **React Router** | Navigation entre les pages (public, `/espace`, `/gestion`, `/admin`). |
| | **GSAP** | Animations fluides (apparitions au défilement, carrousel). |
| | **Recharts**, **Lucide**, **qrcode.react** | Graphiques du tableau de bord, icônes, QR code de la carte d'adhérent. |
| **Backend** | **PHP 8 + Laravel 13** | Framework complet et très répandu : routes, validation, ORM Eloquent, migrations, tâches planifiées. |
| | **Laravel Sanctum** | Connexion par cookie de session sécurisé + protection CSRF (aucun jeton exposé au navigateur). |
| | **DomPDF**, **PhpSpreadsheet** | Export des rapports en PDF et en Excel. |
| **Base de données** | **MySQL / MariaDB** (XAMPP en local), **TiDB Cloud** en ligne | Base relationnelle : les données d'une bibliothèque sont très liées (livres ↔ exemplaires ↔ emprunts). TiDB est compatible MySQL et gratuit. |
| **Hébergement** | **Vercel** | Hébergement gratuit du site et de l'API (fonctions PHP), HTTPS automatique, tâches planifiées. |
| | **Vercel Blob** | Stockage durable des images (couvertures, photos, logo). |
| **Documentation API** | **OpenAPI 3 + Swagger UI** | Documentation interactive sur `/api/docs`. |
| **Tests** | **PHPUnit**, **Vitest + Testing Library**, **Playwright + axe-core** | Tests de l'API, des composants et des parcours complets avec contrôle d'accessibilité. |
| **Outils** | Git / GitHub, VS Code, Composer, npm | Gestion de versions et des dépendances. |

---

## 5. Architecture

### En local (développement)

```mermaid
flowchart LR
    U[Navigateur] -->|pages| V[Frontend React<br/>Vite · port 5173]
    V -->|/api · /sanctum<br/>cookie de session + CSRF| L[API Laravel<br/>port 8000]
    L --> M[(MySQL / MariaDB<br/>base bibliotheque)]
    L --> S[storage/<br/>couvertures, logo, photos]
    L -.->|tâche planifiée| T[Retards · rappels<br/>réservations expirées]
```

### En ligne (production)

```mermaid
flowchart LR
    U[Navigateur] -->|https://dar-lektab.vercel.app| F[Vercel : site React<br/>fichiers statiques]
    F -->|/api · /sanctum<br/>même adresse| A[Vercel : API Laravel<br/>fonctions PHP · Tokyo]
    A -->|MySQL chiffré TLS| D[(TiDB Cloud<br/>Tokyo)]
    A -->|envoi / suppression| B[Vercel Blob<br/>images]
    U -->|affichage des images| B
    C[Vercel Cron<br/>chaque jour 00h05] -->|/cron/daily + secret| A
```

**Points clés :**
- Le site et l'API semblent être **à la même adresse** (le site redirige `/api` vers l'API). C'est indispensable pour
  que le cookie de connexion fonctionne.
- L'API et la base sont dans **la même région (Tokyo)** : le temps de réponse est passé de 5–12 s à environ 1 s.
- Le frontend ne contient **aucune règle métier** : droits, pénalités, file d'attente… tout est décidé par l'API.

---

## 6. Fonctionnalités par rôle

### Visiteur (sans compte)
- Page d'accueil : catégories, carrousel « Les incontournables », nouveautés, « Comment emprunter ? », FAQ construite
  à partir des vraies règles de prêt.
- **Catalogue** : recherche (titre, auteur, ISBN), filtres (catégorie, auteur, langue, disponibilité), tri, pagination,
  vue grille ou liste. Les filtres sont dans l'adresse (lien partageable).
- Fiche détaillée d'un livre : couverture, résumé, auteurs, exemplaires disponibles.
- Pages Catégories, Nouveautés, Livres populaires, À propos, Contact.
- Inscription en ligne avec suivi de la demande, paiement et validation par le personnel, connexion et mot de passe oublié. [Parcours et scénario de démonstration](docs/VALIDATION-INSCRIPTION.md).
- **Assistant virtuel** (bouton en bas à droite, aussi dans l'espace adhérent) : questions en français, arabe ou darija
  sur la disponibilité réelle des livres, les auteurs, les catégories et les règles de la bibliothèque.
  IA (Claude) avec repli automatique sur un mode hors ligne. Voir [docs/CHATBOT.md](docs/CHATBOT.md).

### Adhérent — espace `/espace`
- Accueil : alertes, emprunts en cours, recommandations.
- Menu court (7 entrées) : catalogue, mes emprunts (onglets emprunts et pénalités), réservations, favoris, carte, compte.
- Réserver un livre indisponible (avec sa position dans la file), annuler une réservation.
- Demander la **prolongation** d'un emprunt.
- Historique des emprunts, pénalités et paiements.
- **Favoris**, notifications, profil avec photo, **carte d'adhérent avec QR code** (imprimable).

### Bibliothécaire — espace `/gestion`
- **Poste de prêt** (page d'accueil) : scan unique, boutons Nouvel emprunt / Retour / Inscrire, retards et réservations à traiter.
- **Nouvel emprunt** : recherche de l'adhérent et de l'exemplaire, contrôle automatique des droits, reçu imprimable.
- Saisie des codes d'exemplaires au clavier, à la douchette ou **à la caméra** (Chrome, Edge, Android).
- **Retours** : état de l'exemplaire, calcul automatique du retard et de la pénalité, mise en maintenance.
- Réservations (validation, annulation motivée), pénalités (paiement complet ou partiel, reçu).
- Adhérents : inscription au guichet, fiche, renouvellement, suspension.
- **Rapports** avec exports PDF et Excel. Recherche rapide partout avec **Ctrl + K**.

### Administrateur — espace `/admin`
- Tout ce que fait le bibliothécaire, plus :
- **Statistiques et rapports** : vue d'ensemble (indicateurs + graphiques) et rapports détaillés exportables.
- Catalogue complet : livres (ajout, modification, couverture, archivage, import/export CSV), exemplaires, et une page
  « Auteurs et catégories » (auteurs, catégories, éditeurs en onglets).
- Abonnements (onglet de la page Adhérents), **personnel**, **paramètres** (identité, logo, règles de prêt), **journal d'activité**, annulation de
  pénalités.

---

## 7. Règles de gestion

Toutes ces valeurs sont des **paramètres** modifiables par l'administrateur (page Paramètres).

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

- **Un adhérent peut emprunter si :** compte actif, adhésion valide, limite d'emprunts non atteinte, aucun retard en
  cours et pénalités impayées sous le plafond.
- **Pénalité de retard :** `jours de retard × taux`. Le taux est **mémorisé au moment de l'emprunt** : un changement de
  tarif ne touche pas les emprunts en cours.
- **Prolongation :** refusée si le maximum est atteint, si l'emprunt est en retard ou si quelqu'un attend ce livre.
- **Réservations :** file d'attente chronologique ; au retour, l'exemplaire est mis de côté pour le premier de la file,
  qui est prévenu ; s'il ne vient pas à temps, la réservation expire et le livre passe au suivant.
- **Tâches automatiques chaque jour à 00h05 :** passage des emprunts dépassés en « en retard » avec notification,
  rappels avant échéance, expiration des réservations non retirées, avertissement des adhésions qui expirent.

| Objet | Statuts |
|---|---|
| Exemplaire | disponible · emprunté · réservé · maintenance · perdu · archivé |
| Emprunt | en cours · en retard · retourné · perdu |
| Réservation | en attente · confirmée · disponible · annulée · expirée · terminée |
| Pénalité | impayée · partielle · payée · annulée (types : retard, perte, dégradation) |
| Adhérent | actif · suspendu |

---

## 8. Base de données

Une vingtaine de tables créées par les migrations Laravel :

| Domaine | Tables |
|---|---|
| Comptes | `users`, `roles`, `sessions`, `password_reset_tokens` |
| Catalogue | `books`, `book_author`, `authors`, `categories`, `publishers`, `book_copies` |
| Adhérents | `members`, `subscriptions`, `favorites` |
| Circulation | `loans`, `loan_extensions`, `reservations`, `penalties`, `payments` |
| Système | `notifications`, `activity_logs`, `settings`, `jobs`, `cache` |

Choix de conception importants :
- un **livre** (la notice) a plusieurs **exemplaires** physiques, chacun avec un code unique et son propre statut ;
- un **index unique** empêche qu'un même exemplaire ait deux emprunts ouverts (double clic, deux guichets en même temps) ;
- chaque action sensible est enregistrée dans `activity_logs` (qui, quoi, quand) ;
- les données de la première version ont été reprises automatiquement par une migration.

![Diagramme de classes](docs/captures/uml-classes.png)

MCD, MLD et dictionnaire de données : [docs/04-base-de-donnees.md](docs/04-base-de-donnees.md) ·
tous les diagrammes UML : [docs/03-conception-uml.md](docs/03-conception-uml.md).

---

## 9. API REST

84 routes sous le préfixe `/api`, regroupées par niveau d'accès :

| Groupe | Exemples | Accès |
|---|---|---|
| Public | `GET /api/books`, `/api/categories`, `/api/settings`, accueil | Tout le monde |
| Authentification | `POST /api/login`, `/api/register`, `/api/logout`, mot de passe oublié | Visiteur (tentatives limitées) |
| Adhérent | `/api/me/loans`, `/api/me/reservations`, prolongation, favoris, carte | Adhérent connecté |
| Personnel | emprunts, retours, réservations, pénalités, adhérents, rapports | Bibliothécaire et admin |
| Administration | livres, auteurs, catégories, personnel, paramètres, logo, journal | Admin uniquement |

Documentation interactive (Swagger) : `/api/docs` · détails : [docs/06-api-rest.md](docs/06-api-rest.md).

---

## 10. Sécurité

- **Connexion** par session Laravel Sanctum (cookie `HttpOnly` + jeton CSRF) ; aucun jeton stocké dans le navigateur.
- **Rôles vérifiés côté serveur** sur chaque route : masquer un bouton ne suffit jamais, l'API répond 401 / 403.
- Un adhérent ne peut ni lire ni modifier les données d'un autre adhérent.
- **Mots de passe** hachés (bcrypt) ; **5 tentatives de connexion** maximum avant blocage temporaire.
- **Validation** de toutes les entrées ; pour les images, le contenu réel du fichier est vérifié (un script PHP
  renommé en `.jpg` est refusé).
- Transactions et verrous pour les emprunts, retours et réservations (pas de double emprunt).
- En ligne : HTTPS partout, connexion chiffrée (TLS) à la base, tâche planifiée protégée par un secret.
- Les secrets (clé de l'application, mots de passe de base, jetons) sont dans des variables d'environnement,
  **jamais** dans le code ni sur GitHub.

---

## 11. Interface et design

- **Identité :** logo Dar Lektab (livre ouvert formant une porte en arc), vert profond, ivoire et touches dorées.
- **Typographie :** Inter pour le texte et les titres ; Playfair Display pour le nom « Dar Lektab ».
- **Site public :** grande photo d'accueil, carrousel « Les incontournables », catalogue avec filtres.
- **Espace de gestion :** barre latérale verte, cartes et tableaux arrondis, palette de commandes (Ctrl + K).
- **Responsive :** téléphone, tablette, ordinateur.
- **Accessibilité :** navigation au clavier, libellés pour lecteurs d'écran, contrastes vérifiés automatiquement,
  animations réduites si l'utilisateur le demande.
- **Images :** vraies couvertures (Open Library) ; les images envoyées sont redimensionnées dans le navigateur avant
  l'envoi (une photo de 12 Mo devient quelques centaines de Ko).

| Catalogue | Tableau de bord administrateur |
|---|---|
| ![Catalogue](docs/captures/readme-catalogue.png) | ![Administration](docs/captures/readme-admin.png) |

---

## 12. Tests et qualité

Les tests utilisent des **bases séparées** : la base de développement n'est jamais modifiée.

| Suite | Commande | Ce qui est testé | Résultat |
|---|---|---|---|
| PHPUnit | `php artisan test` | Règles métier, droits d'accès, API, stockage des images | **66 tests réussis** |
| Vitest | `npm test` | Composants React, formats français | **16 tests réussis** |
| Playwright + axe | `npm run test:e2e` | Parcours complets dans Chrome (emprunt, retour, réservation…), mobile, accessibilité | **43 tests réussis** |
| oxlint / TypeScript | `npm run lint`, `npm run typecheck` | Qualité du code | 0 erreur |

Les tests ont trouvé de vrais bugs (double emprunt possible, calculs de dates, droits manquants…), tous corrigés.
Détails : [docs/10-tests.md](docs/10-tests.md).

---

## 13. Déploiement en ligne

L'application est en ligne **gratuitement**, sans serveur à gérer :

| Élément | Service | Adresse / détail |
|---|---|---|
| Site React | Vercel (projet `dar-lektab`) | https://dar-lektab.vercel.app |
| API Laravel | Vercel (projet `dar-lektab-api`, runtime `vercel-php`) | https://dar-lektab-api.vercel.app — région Tokyo |
| Base de données | TiDB Cloud Starter (compatible MySQL) | cluster `dar-lektab-db`, Tokyo, connexion TLS |
| Images | Vercel Blob (`dar-lektab-images`) | couvertures, photos d'adhérents, logo |
| Tâches quotidiennes | Vercel Cron | `/cron/daily` chaque jour à 00h05 (protégé par `CRON_SECRET`) |
| Code source | GitHub | https://github.com/Oussama-kazzi/Gestion-bibliotique |

### Comment nous l'avons déployé

1. **Base de données :** création d'un cluster gratuit sur TiDB Cloud, puis création des tables avec
   `php artisan migrate` depuis notre machine (connexion chiffrée avec le certificat dans `backend/storage/certs/`).
2. **API :** Laravel n'est pas fait au départ pour Vercel. Nous avons ajouté :
   - `backend/api/index.php` : point d'entrée qui transmet chaque requête à Laravel ;
   - `backend/vercel.json` : runtime PHP, région Tokyo, routes et tâche planifiée ;
   - des chemins de cache dans `/tmp` (seul dossier modifiable sur Vercel) et les journaux vers la console.
3. **Variables d'environnement** (sur Vercel, jamais dans le code) : `APP_KEY`, `DB_*`, `CRON_SECRET`,
   `BLOB_READ_WRITE_TOKEN`, etc.
4. **Images persistantes :** sur Vercel, les fichiers du serveur sont effacés à chaque déploiement. Nous avons donc
   écrit un adaptateur Laravel vers **Vercel Blob** (`app/Support/VercelBlobAdapter.php`) et y avons copié les
   102 couvertures. Remplacer ou supprimer une image efface aussi l'ancienne (pas de fichiers orphelins).
5. **Site React :** `frontend/vercel.json` redirige `/api`, `/sanctum` et `/storage` vers l'API, pour que tout
   soit à la même adresse (nécessaire pour le cookie de connexion).
6. **Déploiement :** avec le CLI Vercel :

```bash
cd backend  && npx vercel deploy --prod --yes   # API
cd frontend && npx vercel deploy --prod --yes   # site
```

### Problèmes rencontrés et solutions

| Problème | Solution |
|---|---|
| Vercel prenait Laravel pour un projet Vite | `framework: null` et dossier de sortie `public` dans `vercel.json` |
| Toutes les routes `/api/...` renvoyaient 404 | Correction de `SCRIPT_NAME` dans `api/index.php` |
| Réponses de 5 à 12 secondes | API déplacée dans la même région que la base (Tokyo) : ~1 s |
| Images perdues après chaque déploiement | Stockage sur Vercel Blob |
| Images trop lourdes (limite de 4,5 Mo par requête) | Redimensionnement dans le navigateur avant l'envoi |
| Erreur « Failed to fetch dynamically imported module » après une mise à jour | Rechargement automatique de la page une fois |

### Mode démonstration (temporaire)

Pour la présentation, l'API utilise une **base séparée** `dar_lektab_demo` (copie complète des données de test) et la
page de connexion affiche les comptes de démonstration. La base réelle `dar_lektab` n'est pas touchée. **Après la
présentation**, il faut revenir au mode normal : procédure dans [docs/10-demo-en-ligne.md](docs/10-demo-en-ligne.md).

---

## 14. Installation en local

### Prérequis (Windows)

| Outil | Version | Remarque |
|---|---|---|
| XAMPP | PHP 8.3+, MariaDB | Démarrer **MySQL** ; extensions `gd`, `intl`, `zip` activées dans `php.ini` |
| Composer | 2.x | Paquets PHP |
| Node.js | 20+ | Paquets JavaScript |

### Étapes

1. Dans phpMyAdmin, créer une base vide **`bibliotheque`** (`utf8mb4_unicode_ci`).
2. Backend :

```bash
cd backend
composer install
copy .env.example .env           # vérifier DB_DATABASE, DB_USERNAME, DB_PASSWORD
php artisan key:generate
php artisan migrate --seed       # tables + données de démonstration
php artisan storage:link
php artisan bibliotheque:couvertures   # télécharge les couvertures (Internet requis)
php artisan serve                # http://localhost:8000
```

3. Frontend, dans un second terminal :

```bash
cd frontend
npm install
npm run dev                      # http://localhost:5173
```

4. (Facultatif) tâches automatiques : `php artisan schedule:work`.

Guide détaillé et dépannage : [docs/07-installation.md](docs/07-installation.md).

---

## 15. Comptes de démonstration

| Rôle | E-mail | Mot de passe | Arrive sur |
|---|---|---|---|
| Administrateur | admin@bibliohub.ma | Admin@2026 | `/admin` |
| Bibliothécaire | bibliothecaire1@bibliohub.ma (aussi 2 et 3) | Biblio@2026 | `/gestion` |
| Adhérent | adherent@bibliohub.ma | Adherent@2026 | `/espace` |

> Ces comptes existent en local et, **temporairement pour la présentation**, sur le site en ligne. Ils seront
> retirés du site en ligne après la soutenance (mots de passe publics). Les adresses `@bibliohub.ma` datent de
> l'ancien nom du projet.

---

## 16. Organisation du code

```
gestion de bibliotique/
├── backend/                         API Laravel
│   ├── api/                         Points d'entrée Vercel (index, cron, storage)
│   ├── app/
│   │   ├── Http/Controllers/        Public, Auth, Me (adhérent), Staff/ (personnel), Admin/
│   │   ├── Services/                Règles métier : LoanService, ReservationService, PenaltyService, MemberService
│   │   ├── Models/                  16 modèles (Book, BookCopy, Loan, Member, Reservation…)
│   │   ├── Notifications/           Notifications (base de données + e-mail)
│   │   ├── Console/Commands/        Tâches quotidiennes, couvertures, copie des images vers Blob
│   │   └── Support/                 Paramètres, stockage des images, adaptateur Vercel Blob
│   ├── database/                    Migrations et données de démonstration
│   ├── routes/api.php               Routes de l'API
│   ├── public/openapi.yaml          Documentation Swagger
│   ├── tests/                       Tests PHPUnit
│   └── vercel.json                  Configuration du déploiement de l'API
├── frontend/                        Application React
│   ├── src/pages/                   public/, member/, staff/, admin/
│   ├── src/components/              Composants d'interface, mises en page, animations
│   ├── src/lib/                     Appels API, authentification, formats FR, images
│   ├── e2e/                         Tests Playwright
│   └── vercel.json                  Configuration du déploiement du site
├── docs/                            Documentation complète + captures + diagrammes UML
└── version-simple/                  Première version du projet (point de départ)
```

---

## 17. Limites actuelles et évolutions prévues

### Limites actuelles
- **E-mails :** les notifications sont enregistrées dans l'application, mais l'envoi réel d'e-mails n'est pas encore
  branché (il faut un service SMTP comme Brevo ou Mailgun).
- **Paiements :** enregistrés par le personnel au guichet (espèces, carte, virement) ; pas de paiement en ligne.
- **Couvertures :** pour quelques titres, l'édition affichée par Open Library peut différer de l'exemplaire réel.
- **Caméra :** la lecture de code-barres dépend du navigateur (Chrome, Edge, Android) ; ailleurs on saisit le code.
- **Export PDF** limité à 500 lignes (l'export Excel n'a pas de limite).
- **Hébergement gratuit :** la première requête après une période d'inactivité peut être un peu plus lente.

### Évolutions prévues
| Priorité | Évolution |
|---|---|
| Haute | Envoi réel des e-mails (rappels, retards, réservation disponible) via un service SMTP |
| Haute | Retirer le mode démonstration en ligne et personnaliser les comptes du personnel |
| Moyenne | Paiement en ligne des pénalités et des adhésions (CMI, carte bancaire) |
| Moyenne | Notifications par SMS ou WhatsApp |
| Moyenne | Application mobile (ou PWA installable) avec la carte d'adhérent hors ligne |
| Moyenne | Version arabe de l'interface (et mise en page de droite à gauche) |
| Basse | Recommandations de lecture selon l'historique, avis et notes des lecteurs |
| Basse | Gestion de plusieurs bibliothèques (réseau de quartiers) et transferts d'exemplaires |
| Basse | Livres numériques (PDF / EPUB) à emprunter en ligne |

---

## 18. Guide pour la présentation

### Plan proposé (environ 15 minutes)

| Temps | Partie | Quoi montrer / dire |
|---|---|---|
| 1 min | Introduction | Le groupe, le sujet n° 06, le problème des bibliothèques gérées sur papier (section 2). |
| 2 min | Analyse et conception | Cas d'utilisation et diagramme de classes ([docs/03](docs/03-conception-uml.md)), les 4 rôles. |
| 2 min | Technologies et architecture | Tableau de la section 4, schéma « En ligne » de la section 5. Insister : règles métier dans le backend. |
| 6 min | **Démonstration en direct** | Le scénario ci-dessous, sur https://dar-lektab.vercel.app |
| 2 min | Qualité, sécurité, déploiement | 125 tests automatiques, rôles vérifiés côté serveur, mise en ligne gratuite (sections 10, 12, 13). |
| 1 min | Limites et évolutions | Section 17. |
| 1 min | Conclusion | Ce que nous avons appris, puis questions. |

### Scénario de démonstration

1. **Visiteur :** page d'accueil → catalogue → rechercher un titre, filtrer par catégorie → ouvrir une fiche livre.
2. **Adhérent** (`adherent@bibliohub.ma`) : accueil → réserver un livre indisponible (position dans la file)
   → montrer la carte d'adhérent avec QR code.
3. **Bibliothécaire** (`bibliothecaire1@bibliohub.ma`) : poste de prêt → nouvel emprunt (montrer le contrôle des
   droits) → retour d'un emprunt en retard → la pénalité est calculée automatiquement → encaisser la pénalité.
4. **Administrateur** (`admin@bibliohub.ma`) : Statistiques et rapports (graphiques) → modifier une règle de prêt dans
   Paramètres → ajouter un livre avec sa couverture → exporter un rapport PDF ou Excel → journal d'activité.
5. **Sécurité (bonus) :** connecté comme adhérent, essayer d'ouvrir `/admin` → accès refusé.

> Conseil : ouvrir le site quelques minutes avant la présentation (la première requête « réveille » le serveur) et
> préparer un onglet par rôle.

### Questions probables du jury

| Question | Réponse courte |
|---|---|
| Pourquoi React + Laravel et pas du PHP classique ? | Séparer l'interface (React, rapide, sans rechargement) et les règles métier (API Laravel, testable, réutilisable par une future application mobile). |
| Comment empêchez-vous deux emprunts du même exemplaire ? | Transaction + verrou sur la ligne + index unique en base : même deux guichets en même temps ne peuvent pas emprunter le même exemplaire. |
| Un adhérent peut-il accéder à l'administration en modifiant l'adresse ? | Non : chaque route de l'API vérifie le rôle côté serveur et renvoie 403. |
| Comment sont calculées les pénalités ? | Jours de retard × taux journalier mémorisé au moment de l'emprunt. |
| Que se passe-t-il chaque nuit ? | Une tâche planifiée marque les retards, envoie les rappels et fait expirer les réservations non retirées. |
| Où sont stockées les données en ligne ? | Base MySQL sur TiDB Cloud (Tokyo), images sur Vercel Blob ; tout en offre gratuite. |
| Comment savez-vous que ça marche ? | 125 tests automatiques (API, composants, parcours dans un vrai navigateur) exécutés avant chaque mise en ligne. |

---

## 19. Documentation détaillée

| # | Document | Contenu |
|---|---|---|
| 1 | [Cahier des charges](docs/01-cahier-des-charges.md) | Contexte, objectifs, périmètre |
| 2 | [Exigences](docs/02-exigences.md) | Exigences fonctionnelles et non fonctionnelles |
| 3 | [Conception UML](docs/03-conception-uml.md) | Cas d'utilisation, classes, séquences, états |
| 4 | [Base de données](docs/04-base-de-donnees.md) | MCD, MLD, dictionnaire de données |
| 5 | [Architecture et sécurité](docs/05-architecture.md) | Couches, flux, choix techniques |
| 6 | [API REST](docs/06-api-rest.md) | Points d'accès, codes de réponse |
| 7 | [Installation](docs/07-installation.md) | Installation détaillée et dépannage |
| 8 | [Guide utilisateur](docs/08-guide-utilisateur.md) | Adhérent et bibliothécaire |
| 9 | [Guide administrateur](docs/09-guide-administrateur.md) | Paramètres, personnel, catalogue |
| 10 | [Tests](docs/10-tests.md) | Stratégie et résultats |
| 10 bis | [Démonstration en ligne](docs/10-demo-en-ligne.md) | Mode démo et procédure de nettoyage |
| 11 | [Espace adhérent](docs/espaces/01-espace-adherent.md) | Toutes les fonctions de l'adhérent, règles, démo, questions du jury |
| 12 | [Espace bibliothécaire](docs/espaces/02-espace-bibliothecaire.md) | Guichet : scan, emprunts, retours, réservations, pénalités, adhérents |
| 13 | [Espace administrateur](docs/espaces/03-espace-administrateur.md) | Catalogue, personnel, paramètres, journal, droits réservés |
| 14 | [Simplification](docs/SIMPLIFICATION.md) | Pages regroupées, menus avant / après, résultats des tests |
| 15 | [Démonstration](docs/DEMONSTRATION.md) | Scénario de présentation en 5 à 10 minutes |
| — | [Diagrammes UML (présentation)](docs/uml/README.md) | Cas d'utilisation et classes, prêts pour les diapositives |
| — | [Crédits photographiques](docs/credits-photos.md) | Origine et licences des photos |

---

*Projet réalisé dans le cadre du module de développement web — sujet n° 06, groupe 10.*
