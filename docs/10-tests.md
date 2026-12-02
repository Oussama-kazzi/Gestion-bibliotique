# 10. Tests

Toutes les suites ont été exécutées le 30/11/2026. Les tests utilisent des bases **séparées**
(`bibliotheque_test`, `bibliotheque_e2e`) : la base de développement `bibliotheque` n'est jamais modifiée.

## 10.1 Tests Laravel (PHPUnit) — `backend/tests`

Commande : `php artisan test` → **59 tests, 243 assertions, tous réussis.**

| Fichier | Ce qui est vérifié |
|---|---|
| `Unit/PenaltyCalculationTest` | Formule du retard (en avance, le jour même, 1 j, 5 j × 2 MAD = 10 MAD, taux décimal), emprunt ouvert (date du jour), perte, reste à payer |
| `Feature/AuthTest` | Connexion des 3 rôles, mauvais mot de passe (message FR), compte désactivé, limitation à 5 tentatives (429), inscription (compte + adhérent + abonnement, mot de passe haché), validation, réinitialisation du mot de passe, jeton invalide |
| `Feature/AuthorizationTest` | Matrice des droits : visiteur (401), adhérent, bibliothécaire, administrateur (403 sur les routes interdites), annulation de pénalité réservée à l'admin, un adhérent ne peut pas agir sur les données d'un autre, compte suspendu bloqué |
| `Feature/LoanWorkflowTest` | Emprunt réussi (statut, date de retour, taux mémorisé, journal, notification), adhésion expirée / suspendue, limite d'emprunts, plafond de pénalités, exemplaire indisponible, exemplaire réservé pour un autre adhérent, **index unique contre le double emprunt**, refus du 2e emprunt du même exemplaire, règles de prolongation, tâche quotidienne des retards |
| `Feature/ReturnAndPenaltyTest` | Retour à temps, retour en retard (jours × taux), **taux de l'époque utilisé après un changement de paramètre**, retour en double refusé, état et maintenance, perte (frais), paiement partiel puis complet, trop-perçu refusé, annulation avec motif obligatoire et journalisée |
| `Feature/ReservationWorkflowTest` | Réservation, doublon refusé, adhésion expirée, validation avec mise de côté de l'exemplaire, **file d'attente chronologique au retour**, expiration et passage au suivant, annulation libérant l'exemplaire, motif obligatoire côté personnel |
| `Feature/ManagementTest` | Création de livre avec couverture, ISBN normalisé et doublon refusé, fichier non-image refusé, bibliothécaire en lecture seule, livres archivés invisibles, codes d'exemplaires uniques et recherche par code, import CSV, inscription au guichet (lien de mot de passe), renouvellement, paramètres appliqués, statistiques du tableau de bord exactes, exports PDF / Excel, filtre de dates invalide, absence de fuite de données personnelles |

Qualité du code PHP : `vendor/bin/pint --test` → réussi. Sécurité des dépendances : `composer audit` → aucune vulnérabilité.

## 10.2 Tests de composants (Vitest + Testing Library) — `frontend/src/test`

Commande : `npm test` → **16 tests, tous réussis.**

- Formats français : montants en MAD, dates JJ/MM/AAAA, statut d'adhérent, liste d'auteurs, construction des requêtes.
- Composants : bouton en chargement, champ relié à son message d'erreur (`aria-describedby`), badge, état d'erreur avec
  « Réessayer », tableau (lignes et état vide), pagination, couverture générée.
- Boîte de confirmation : motif obligatoire, Échap pour annuler.
- Page de connexion (API simulée) : erreur affichée sous le champ, redirection de l'administrateur, envoi du jeton CSRF.

Ces tests ont révélé un vrai bug : dans une fenêtre modale, le focus sautait à chaque frappe (des caractères étaient
perdus). Corrigé dans `components/ui/Modal.tsx`.

## 10.3 Tests de bout en bout (Playwright) — `frontend/e2e`

Commande : `npm run test:e2e` (démarre un Laravel dédié sur le port 8001 avec la base `bibliotheque_e2e` recréée et
remplie, et Vite sur le port 5174). Navigateur : Chromium.

| Fichier | Scénarios |
|---|---|
| `public.spec.ts` | Accueil et recherche, catalogue (filtre, pagination, fiche), pages d'information et 404, **liens cassés**, **accessibilité axe-core (WCAG 2 A/AA)** sur 5 pages, mode sombre mémorisé et accessible, **aucune erreur console** |
| `auth.spec.ts` | Connexion des 3 rôles, mauvais mot de passe, redirection vers la page demandée après connexion, adhérent bloqué sur `/admin` (interface **et** API 403), bibliothécaire sans accès aux paramètres (interface et API), déconnexion, inscription avec validation |
| `member.spec.ts` | Tableau de bord (données réelles, accessibilité), toutes les pages du menu adhérent, réservation puis annulation, favoris, carte avec QR code, notifications |
| `staff.spec.ts` | **Parcours complet** : inscription au guichet → emprunt par code-barres → reçu → retour → retour en double refusé ; emprunt refusé (compte suspendu) ; paiement partiel et reçu ; tableau de bord admin (5 graphiques) ; **toutes les pages de l'administration** ; création de livre avec détection de doublon et ajout d'exemplaires ; rapports PDF / Excel et limite PDF ; paramètres appliqués au site public ; annulation de pénalité visible dans le journal |
| `concurrency-responsive.spec.ts` | **5 emprunts simultanés du même exemplaire → 1 seul accepté, 4 refusés** ; absence de débordement horizontal sur 7 tailles d'écran (375, 768, 1280, 1440, 1536, 1920, 2560 px) pour le site public et l'administration ; menu en tiroir sur mobile |

### Problèmes trouvés par les tests de bout en bout, puis corrigés

| Problème | Correction |
|---|---|
| Après connexion, la redirection vers la page demandée (`?redirect=`) était ignorée | `GuestOnly` respecte le paramètre (adresse interne uniquement) |
| En-tête public trop large sur téléphone (débordement de 76 px) | Nom de l'application masqué sous 420 px, espacements réduits |
| Débordement des listes Emprunts / Pénalités sur téléphone (textes pour lecteurs d'écran positionnés hors du tableau) | Conteneur de défilement du tableau en `position: relative` |
| Contraste insuffisant (texte ambre, liens bleus en mode sombre) | Couleurs ajustées (WCAG AA) |
| Deux titres `h1` sur les reçus, page Catalogue de l'espace adhérent sans titre | Hiérarchie de titres corrigée |
| Éléments focusables dans les graphiques masqués aux lecteurs d'écran | Calque d'accessibilité Recharts désactivé (les données restent disponibles en tableau) |
| Erreur 500 « Route [login] not defined » pour une requête non connectée sans en-tête JSON | Réponse 401 systématique (`redirectGuestsTo`) |
| PDF d'une année entière : mémoire PHP épuisée (512 Mo) | PDF limité à 500 lignes avec message clair ; l'export Excel n'a pas de limite |
| Le compteur de la cloche ne se mettait pas à jour après « Tout marquer comme lu » | La page Notifications prévient la cloche (événement `notifications:changed`) |

### Résultat final

**37 tests, tous réussis** (5,5 minutes, Chromium) lors de la dernière exécution complète.

## 10.4 Vérifications complémentaires

| Vérification | Commande | Résultat |
|---|---|---|
| Types TypeScript | `npm run typecheck` | 0 erreur |
| Lint | `npm run lint` | 0 erreur (36 avertissements de style React) |
| Build de production | `npm run build` | réussi |
| Audit npm | `npm audit` | 0 vulnérabilité |
