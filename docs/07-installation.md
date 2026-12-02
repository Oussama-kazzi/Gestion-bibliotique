# 7. Guide d'installation (Windows + XAMPP)

## 7.1 Prérequis

| Logiciel | Version testée | Remarque |
|---|---|---|
| XAMPP (PHP + MariaDB) | PHP 8.5, MariaDB 10.11 | PHP ≥ 8.3 requis |
| Composer | 2.11 | https://getcomposer.org |
| Node.js | 24 (npm 11) | https://nodejs.org |

Dans `C:\xampp\php\php.ini`, activer (retirer le `;` au début de la ligne) :

```ini
extension=gd
extension=intl
extension=zip
```

`zip` est nécessaire pour l'export Excel, `gd` pour les images. Ajouter `C:\xampp\php` à la variable d'environnement
`PATH` pour pouvoir taper `php` dans un terminal.

## 7.2 Base de données

Démarrer **MySQL** dans le panneau XAMPP, puis créer la base :

```bash
C:\xampp\mysql\bin\mysql -u root -e "CREATE DATABASE IF NOT EXISTS bibliotheque CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
```

## 7.3 Backend (Laravel)

```bash
cd backend
composer install
copy .env.example .env          # puis vérifier DB_DATABASE, DB_USERNAME, DB_PASSWORD
php artisan key:generate
php artisan migrate             # crée les tables
php artisan db:seed             # données de démonstration (développement uniquement)
php artisan bibliotheque:couvertures   # télécharge les vraies couvertures (Open Library, ~2 min, Internet requis)
php artisan storage:link        # rend les couvertures et photos accessibles
php artisan serve               # http://localhost:8000
```

> `migrate` ne supprime rien. Pour repartir d'une base vide : `php artisan migrate:fresh --seed`
> (**efface toutes les données**).

## 7.4 Frontend (React)

```bash
cd frontend
npm install
npm run dev                     # http://localhost:5173
```

Ouvrir **http://localhost:5173**. Les appels `/api` sont redirigés automatiquement vers Laravel (port 8000).

## 7.5 Tâches automatiques

Dans un troisième terminal (facultatif en démonstration) :

```bash
cd backend
php artisan schedule:work       # lance chaque jour à 00h05 : retards, rappels, réservations expirées
php artisan bibliotheque:taches-quotidiennes   # exécution manuelle immédiate
```

## 7.6 E-mails en local

Par défaut `MAIL_MAILER=log` : les e-mails (réinitialisation de mot de passe, notifications) sont écrits dans
`backend/storage/logs/laravel.log`. Aucun service externe n'est nécessaire.

## 7.7 Comptes de démonstration (développement uniquement)

| Rôle | E-mail | Mot de passe |
|---|---|---|
| Administrateur | admin@bibliohub.ma | Admin@2026 |
| Bibliothécaire | bibliothecaire1@bibliohub.ma (aussi 2 et 3) | Biblio@2026 |
| Adhérent | adherent@bibliohub.ma (et les 29 autres adhérents) | Adherent@2026 |

**Ne jamais exécuter `db:seed` en production** : ces mots de passe sont publics.

## 7.8 Version de production

```bash
cd frontend && npm run build          # crée frontend/dist
cd backend && php artisan config:cache && php artisan route:cache
```

Servir `frontend/dist` et `backend/public` sur le **même domaine** (par exemple `/` pour React et `/api` pour Laravel),
mettre `APP_ENV=production`, `APP_DEBUG=false`, `SESSION_SECURE_COOKIE=true`, des mots de passe de base de données forts,
et ajouter la tâche cron `* * * * * php artisan schedule:run`.

## 7.9 Lancer les tests

```bash
# Backend : base de test séparée (créée une fois)
C:\xampp\mysql\bin\mysql -u root -e "CREATE DATABASE IF NOT EXISTS bibliotheque_test"
cd backend && php artisan test

# Frontend
cd frontend
npm run typecheck && npm run lint && npm test && npm run build

# Bout en bout (Playwright) : base séparée bibliotheque_e2e recréée automatiquement
C:\xampp\mysql\bin\mysql -u root -e "CREATE DATABASE IF NOT EXISTS bibliotheque_e2e"
npx playwright install chromium
set PHP_BINARY=C:\xampp\php\php.exe
npm run test:e2e
```
