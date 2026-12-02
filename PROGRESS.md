# PROGRESS — Dar Lektab

Suivi de la transformation de la première version (CRUD simple) en application complète.

## Phases

| Phase | Contenu | État |
|---|---|---|
| 1. Audit et architecture | Analyse de la v1, sauvegarde dans `version-simple/` (code + export SQL), choix techniques | ✅ |
| 2. Base de données et authentification | 6 migrations, reprise des données v1, rôles, Sanctum SPA, messages FR, limitation de débit | ✅ |
| 3. Modules d'administration | Livres, exemplaires, auteurs, catégories, éditeurs, adhérents, abonnements, personnel | ✅ |
| 4. Logique métier | Emprunts, retours, pertes, prolongations, réservations (file), pénalités, paiements | ✅ |
| 5. Interface bibliothécaire | Poste de prêt, scan code-barres / QR, assistant d'emprunt, retours, reçus | ✅ |
| 6. Site public et espace adhérent | Accueil, catalogue, fiche, catégories, à propos, contact, authentification ; 10 pages adhérent | ✅ |
| 7. Notifications, rapports, paramètres | Notifications BDD + e-mail, tâches planifiées, 10 rapports PDF/Excel, paramètres, journal | ✅ |
| 8. UI/UX | Composants réutilisables, thème clair/sombre, responsive, accessibilité | ✅ |
| 9. Tests et sécurité | PHPUnit, Vitest, Playwright + axe ; 10 bugs trouvés par les tests puis corrigés (voir docs/10-tests.md) | ✅ |
| 10. Documentation | `docs/` (10 documents), README, OpenAPI | ✅ |

## Résultats des tests (exécutés le 30/11/2026)

| Suite | Commande | Résultat |
|---|---|---|
| Laravel (unitaires + fonctionnels) | `php artisan test` | **59 tests, 243 assertions, tous réussis** |
| Style PHP | `vendor/bin/pint --test` | réussi |
| Audit de sécurité Composer | `composer audit` | aucune vulnérabilité connue |
| Audit npm | `npm install` | 0 vulnérabilité |
| TypeScript | `npm run typecheck` | 0 erreur |
| Lint | `npm run lint` (oxlint) | 0 erreur, 36 avertissements (règles de style React, voir limites) |
| Composants (Vitest) | `npm test` | **16 tests, tous réussis** |
| Build de production | `npm run build` | réussi |
| Bout en bout (Playwright, Chromium) | `npm run test:e2e` | **37 tests, tous réussis** (5,5 min) |

## Décisions techniques

- **Sanctum en mode SPA** (cookie de session + CSRF) plutôt que des jetons dans le navigateur.
- **Proxy Vite** vers Laravel en développement : une seule origine pour le navigateur.
- **Services métier** (`app/Services`) partagés par l'API, la commande planifiée et les tests.
- **Concurrence** : transaction + `lockForUpdate` + index unique sur une colonne calculée `open_copy_id`.
- **Taux de pénalité mémorisé** dans chaque emprunt (`loans.daily_penalty_rate`).
- **Réservations** : validation par le personnel, file chronologique, exemplaire mis de côté automatiquement au retour,
  expiration automatique après le délai de retrait.
- **Prolongations** accordées automatiquement si les règles sont respectées (sinon refus motivé, enregistré).
- **Paramètres** : valeurs par défaut dans le code, surcharges en base (table `settings`), mise en cache.
- **Une seule classe de notification**, canaux base de données + e-mail (si activé globalement et par l'utilisateur).
- **Couvertures** : image envoyée, sinon Open Library par ISBN (gratuit), sinon couverture générée.
- **Export Excel** via PhpSpreadsheet, **PDF** via DomPDF.
- **Tests** sur des bases MySQL séparées (`bibliotheque_test`, `bibliotheque_e2e`) : la base de développement n'est jamais modifiée par les tests.
- **Swagger** : fichier OpenAPI écrit à la main (`backend/public/openapi.yaml`) plutôt que des annotations, plus lisible pour des étudiants.

## Modifications de l'environnement

- Composer installé dans `C:\xampp\php` (`composer.phar` + `composer.bat`).
- Extensions PHP `gd`, `intl`, `zip` activées dans `C:\xampp\php\php.ini` (copie de l'original : `php.ini.bak-avant-bibliohub`).
- Bases créées : `bibliotheque_test`, `bibliotheque_e2e`.
- Paquets Symfony mis à jour pour corriger 5 avis de sécurité.

## Limites connues

- L'export **PDF est limité à 500 lignes** (DomPDF épuise la mémoire au-delà, ~1 500 lignes testées) ; l'export Excel n'a pas de limite.
- Les tests de bout en bout n'ont été exécutés que sur Chromium (pas Firefox ni Safari).

- Le scan par caméra utilise l'API `BarcodeDetector` du navigateur (Chrome, Edge, Android) ; ailleurs, saisie manuelle ou
  douchette USB (qui se comporte comme un clavier).
- Les e-mails sont écrits dans `storage/logs/laravel.log` (aucun serveur SMTP configuré).
- Les ISBN des 100 livres de démonstration ont été saisis de mémoire : certaines couvertures Open Library peuvent ne pas
  correspondre à l'édition exacte ou être absentes (une couverture générée est alors affichée).
- Les tâches automatiques nécessitent `php artisan schedule:work` (ou une tâche cron) en fonctionnement.
- 36 avertissements de lint (« set-state-in-effect », « only-export-components ») : bonnes pratiques de style React,
  sans bug identifié ; laissés pour ne pas complexifier le code.
- Laravel Boost (recommandé par `backend/CLAUDE.md`) n'a pas été installé : l'installation a été bloquée par les
  permissions de l'environnement.
