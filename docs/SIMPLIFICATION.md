# Simplification de Dar Lektab

Objectif : une application **plus courte à parcourir et plus facile à présenter**, sans perdre aucune
fonctionnalité métier ni aucune donnée. On a regroupé ce qui faisait double emploi ; on n'a rien supprimé
d'utile.

- **Point de référence** : l'état d'avant est conservé dans Git sous l'étiquette `avant-simplification`.
- **Base de données** : aucune migration, aucune donnée supprimée ni réinitialisée.
- **Anciennes adresses** : toutes redirigées (favoris du navigateur et liens des notifications déjà envoyées).

---

## 1. Problèmes identifiés

| # | Problème | Où |
|---|---|---|
| 1 | **Trois écrans d'accueil pour le personnel** : « Tableau de bord » (admin), « Poste de prêt » (bibliothécaire, et une 2e fois pour l'admin) et « Rapports » affichaient en partie les mêmes chiffres | Admin, bibliothécaire |
| 2 | **Chiffres en double sur le tableau de bord admin** : « Adhérents actifs » affiché deux fois (carte + sous-titre), « Exemplaires disponibles » deux fois, répartition des exemplaires répétée en graphique | Admin |
| 3 | **Actions présentées comme des pages** : « Nouvel emprunt » et « Retours » dans le menu, en plus des boutons du Poste de prêt, des boutons du tableau de bord admin et du bouton de la liste des emprunts | Bibliothécaire, admin |
| 4 | **Trois pages identiques** pour Auteurs, Catégories, Éditeurs (même composant, trois entrées de menu) | Admin |
| 5 | **Abonnements séparés des Adhérents**, alors qu'un abonnement appartient toujours à un adhérent | Admin |
| 6 | **« Rapports » à deux endroits** : menu latéral et menu du compte | Bibliothécaire, admin |
| 7 | **« Mon profil » et « Paramètres »** : deux petites pages pour un seul compte | Tous les rôles |
| 8 | **Menu adhérent de 10 entrées** en deux groupes, dont « Mes notifications » qui doublait la cloche | Adhérent |
| 9 | **Tableau de bord adhérent surchargé** : il répétait les réservations, les favoris, la carte, les notifications et l'historique, qui ont chacun leur page | Adhérent |
| 10 | **Poste de prêt chargé** : 6 compteurs et 6 listes, dont « derniers adhérents inscrits », « emprunts du jour », « retours du jour », sans action à faire | Bibliothécaire |
| 11 | **« Nouvel emprunt » depuis la fiche d'un adhérent** : ouvrait un formulaire vide, il fallait rechercher l'adhérent une seconde fois | Bibliothécaire |
| 12 | **Données calculées mais jamais affichées** renvoyées par l'API (listes du jour, derniers inscrits, favoris et notifications de l'accueil adhérent, répartition des exemplaires) | Backend |
| 13 | **« Nouveautés »** dans le menu du site public, en plus de la section de l'accueil et du tri « Nouveautés » du catalogue | Site public |

## 2. Pages supprimées (en tant qu'entrées de menu) et raisons

Aucune fonctionnalité n'a disparu : la page **devient un onglet** ou un **bouton**, ou son contenu est déjà ailleurs.

| Page | Raison | Où se trouve maintenant la fonction |
|---|---|---|
| Tableau de bord administrateur (`/admin`) | Doublon partiel du Poste de prêt et des Rapports | Onglet **Vue d'ensemble** de « Statistiques et rapports » ; l'admin arrive sur le Poste de prêt |
| Poste de prêt admin (`/admin/poste`) | Même page que `/gestion`, à une autre adresse | C'est désormais `/admin` (l'ancienne adresse redirige) |
| Nouvel emprunt (menu) | Action, pas une page à consulter | Bouton sur le Poste de prêt, la liste des emprunts et la fiche adhérent ; scan d'une carte ou d'un exemplaire libre |
| Retours (menu) | Action, pas une page à consulter | Bouton sur le Poste de prêt et la liste des emprunts ; scan d'un exemplaire emprunté |
| Mes notifications (menu adhérent) | Doublait la cloche | Cloche → « Voir tout l'historique » (`/espace/notifications` existe toujours) |
| Rapports (menu du compte) | Doublait le menu latéral | Menu latéral uniquement |

## 3. Pages fusionnées et raisons

| Avant | Après | Raison |
|---|---|---|
| Auteurs + Catégories + Éditeurs (3 pages) | **Auteurs et catégories**, 3 onglets (`/admin/referentiels`) | Même fonctionnement, même composant |
| Abonnements + Adhérents | **Adhérents**, onglet « Abonnements » (admin) | Un abonnement est toujours celui d'un adhérent |
| Tableau de bord admin + Rapports | **Statistiques et rapports**, onglets « Vue d'ensemble » et « Rapports détaillés » | Les deux servent à piloter, pas au guichet |
| Mon profil + Paramètres du compte | **Mon compte** | Un seul endroit pour tout ce qui concerne son compte |
| Mes emprunts + Mes pénalités (adhérent) | **Mes emprunts**, onglets « Emprunts » et « Pénalités » | Une pénalité vient toujours d'un emprunt ; les deux adresses restent valides |

## 4. Fonctionnalités conservées (toutes)

Authentification et trois rôles · livres et exemplaires physiques · import / export CSV · étiquettes QR ·
adhérents (inscription, modification, renouvellement, suspension, suppression sans historique) · abonnements ·
emprunts, retours, prolongations, livre perdu, reçus · réservations et file d'attente · calcul automatique des
pénalités · paiements complets ou partiels avec reçu · annulation de pénalité (admin, motif obligatoire) ·
scanner QR code / code-barres / n° d'inventaire (clavier, douchette, caméra) · carte d'adhérent imprimable ·
notifications (cloche, historique, e-mail) · paramètres des règles métier · personnel · journal d'activité ·
rapports PDF / Excel · recherche rapide Ctrl + K · site public complet.

**Sécurité inchangée** : aucune route API, aucun middleware et aucune Gate n'ont été modifiés. Les nouvelles pages
regroupées n'appellent que des API qui existaient déjà, avec les mêmes droits.

## 5. Fonctionnalités déplacées

| Fonction | Avant | Après |
|---|---|---|
| Statistiques et graphiques admin | `/admin` | `/admin/rapports` (onglet Vue d'ensemble) |
| Gestion auteurs / catégories / éditeurs | `/admin/auteurs`, `/admin/categories`, `/admin/editeurs` | `/admin/referentiels?type=…` |
| Historique des abonnements et recettes | `/admin/abonnements` | `/admin/adherents?vue=abonnements` |
| Préférences e-mail et mot de passe | `…/parametres-compte`, `/espace/parametres` | `…/profil` (« Mon compte ») |
| Pénalités de l'adhérent | page à part | onglet de « Mes emprunts » (même adresse `/espace/penalites`) |
| Bouton Retour | menu latéral | en tête de la liste des Emprunts (et Poste de prêt) |

**Améliorations au passage :**

- « Nouvel emprunt » depuis la **fiche d'un adhérent** ouvre le formulaire **avec l'adhérent déjà choisi**
  (même chemin qu'un scan de sa carte) : un clic et une recherche en moins.
- L'entrée « Emprunts » du menu reste **allumée** sur les écrans Nouvel emprunt et Retour ; « Mes emprunts »
  reste allumée sur l'onglet Pénalités.
- Les graphiques ne sont chargés **que** quand l'administrateur ouvre la Vue d'ensemble (le bibliothécaire ne
  télécharge plus la bibliothèque de graphiques en ouvrant les rapports).
- Un composant d'onglets commun (`components/ui/Tabs.tsx`) remplace l'ancienne barre d'onglets codée à la main
  dans la fiche adhérent.

## 6. Menus avant et après

### Administrateur — 17 entrées → 11

| Avant | Après |
|---|---|
| Tableau de bord | Poste de prêt *(page d'accueil)* |
| Poste de prêt | **Circulation** : Emprunts · Réservations · Pénalités |
| **Circulation** : Nouvel emprunt · Retours · Emprunts · Réservations · Pénalités | **Fonds et adhérents** : Livres · Auteurs et catégories · Adhérents |
| **Fonds et adhérents** : Livres · Adhérents · Abonnements · Auteurs · Catégories · Éditeurs | **Pilotage** : Statistiques et rapports |
| **Pilotage** : Rapports | **Administration** : Personnel · Paramètres · Journal d'activité |
| **Administration** : Personnel · Paramètres · Journal d'activité | |
| Menu du compte : Mon profil · Sécurité et préférences · Rapports · Se déconnecter | Menu du compte : Mon compte · Se déconnecter |

### Bibliothécaire — 9 entrées → 7

| Avant | Après |
|---|---|
| Poste de prêt | Poste de prêt |
| **Circulation** : Nouvel emprunt · Retours · Emprunts · Réservations · Pénalités | **Circulation** : Emprunts · Réservations · Pénalités |
| **Fonds et adhérents** : Livres · Adhérents | **Fonds et adhérents** : Livres · Adhérents |
| **Pilotage** : Rapports | **Pilotage** : Rapports |

### Adhérent — 10 entrées en 2 groupes → 7 entrées sans groupe

| Avant | Après |
|---|---|
| Mon tableau de bord · Catalogue · Mes emprunts · Mes réservations · Mes pénalités · Mes favoris · Ma carte | Accueil · Catalogue · Mes emprunts · Mes réservations · Mes favoris · Ma carte · Mon compte |
| **Mon compte** : Mes notifications · Mon profil · Paramètres | *(notifications : cloche en haut de l'écran)* |

### Site public — 6 liens → 5

Accueil · Catalogue · Catégories · ~~Nouveautés~~ · À propos · Contact. La page `/nouveautes` existe toujours
(lien « Voir toutes les nouveautés » de l'accueil et tri du catalogue).

## 7. Pages allégées

| Page | Avant | Après |
|---|---|---|
| Poste de prêt | 6 compteurs, 6 listes | 4 compteurs (chacun cliquable), 3 listes « à traiter » : retards, réservations, retours attendus |
| Vue d'ensemble admin | 10 compteurs (2 doublons), 5 graphiques, 5 raccourcis | 6 compteurs, 3 graphiques, activité récente ; raccourcis supprimés (le Poste de prêt les a) |
| Accueil adhérent | alertes, 4 compteurs, emprunts, adhésion, notifications, réservations, recommandations, dernières lectures, favoris | alertes, 4 compteurs, emprunts en cours, recommandations |
| Rapports | boutons d'export loin des filtres | export PDF / Excel sur la même ligne que le type et la période |

## 8. Code nettoyé (après vérification qu'il n'était plus utilisé)

- Frontend : composant `ReadingHistory`, page `SubscriptionsPage` (devenue `SubscriptionsPanel`), pages
  `ProfilePage` et `AccountSettingsPage` (fusionnées dans `AccountPage`), `MyPenaltiesPage` (devenue un onglet),
  `AdminDashboard.tsx` renommé `AdminOverview.tsx`, imports devenus inutiles.
- Backend (lecture seule, aucune règle métier touchée) :
  - `DashboardController::librarian` ne calcule plus `today_loans`, `today_returns`, `recent_members` ;
  - `DashboardController::admin` ne calcule plus `availability` ;
  - `MeController::dashboard` ne calcule plus `favorites`, `notifications`, `total_loans`.

  Aucun test ni écran n'utilisait ces champs (vérifié par recherche dans tout le dépôt).

## 9. Résultats réels des tests

Tests exécutés le 6 décembre 2026, en local (Windows, PHP 8.5, MySQL XAMPP, Chrome de Playwright).
Les tests de bout en bout utilisent leur **propre base** (`bibliotheque_e2e`, recréée à chaque lancement) et les
tests backend la base `bibliotheque_test` : la base de développement n'a pas été modifiée.

| Vérification | Avant (`avant-simplification`) | Après |
|---|---|---|
| Vérification des types (`tsc`) | 0 erreur | **0 erreur** |
| Build de production (`vite build`) | réussi | **réussi** |
| Lint (`oxlint`) | 39 avertissements | **39 avertissements** (aucun nouveau) |
| Tests unitaires frontend (Vitest) | 16 / 16 | **16 / 16** |
| Tests backend (PHPUnit) | 66 / 66 | **66 / 66** |
| Tests de bout en bout (Playwright) | 42 / 43 (1 échec : « inscription en ligne ») | **47 / 47** |

**Ce que couvrent les tests de bout en bout** (après) : connexion des trois rôles et redirections selon le rôle ;
accès refusé hors de son espace ; inscription en ligne ; menus des trois rôles (nombre et cible de chaque lien) ;
chargement sans erreur de toutes les pages du menu administrateur ; inscription au guichet ; **nouvel emprunt
depuis la fiche adhérent** (adhérent présélectionné) avec scan de l'exemplaire et reçu ; **retour par le scan du
Poste de prêt** ; refus d'un retour en double ; emprunt refusé pour un compte suspendu ; réservations ;
**encaissement partiel d'une pénalité** et reçu ; réservation puis annulation par l'adhérent ; favoris ; carte
avec QR code ; onglet Pénalités de l'adhérent ; notifications ; **redirection des anciennes adresses**
(`/admin/poste`, `/admin/auteurs`, `/admin/editeurs`, `/admin/abonnements`, `/admin/parametres-compte`,
`/espace/parametres`) ; onglets Auteurs / Catégories / Éditeurs et Abonnements ; statistiques et graphiques ;
création d'un livre (ISBN en double détecté) et d'exemplaires ; rapports avec export PDF et Excel ; paramètres
appliqués au site public ; **5 emprunts simultanés du même exemplaire : un seul accepté** ; **affichage sans
débordement sur 10 tailles d'écran** (360 px à 2560 px) ; accessibilité automatique (axe) sur plusieurs pages.

**Tests modifiés** (pour suivre la nouvelle structure, aucun n'a été affaibli) : liste des menus, tableau de
bord admin → onglet Vue d'ensemble (3 graphiques au lieu de 5), rapports → onglet Rapports détaillés, emprunt
lancé depuis la fiche adhérent, retour lancé depuis le scan du Poste de prêt. **Tests ajoutés** : anciennes
adresses, onglet Pénalités, menu du bibliothécaire, refus d'un retour sur la page Retours.

**Échec de l'état « avant »** : « inscription en ligne » a échoué une fois sur l'ancienne version et réussi sur la
nouvelle, sans changement du code concerné : test instable, à surveiller.

**Vérification manuelle de l'API** : connexion du bibliothécaire sur l'application locale et lecture du Poste
de prêt (nouveau format de réponse) : OK.

## 10. Limitations restantes

- Les adresses `/gestion/emprunts/nouveau` et `/gestion/retours` existent toujours (elles sont ouvertes par les
  boutons et par le scan) ; elles ne sont simplement plus dans le menu.
- La page complète des notifications existe toujours, accessible par la cloche ; elle n'est plus dans le menu.
- Le site **en ligne** (Vercel) n'a **pas** été mis à jour : la simplification est sur la branche
  `simplification`, à valider avant le déploiement.
- Le test « emprunts simultanés » supposait qu'un exemplaire de « Sapiens » était libre ; il a échoué une fois
  pour cette raison (cause exacte non établie : les données de démonstration sont générées par rapport à la date
  du jour). Il choisit maintenant **n'importe quel** exemplaire libre.
- Le test « inscription en ligne » est instable (un échec sur l'ancienne version, réussite sur la nouvelle).
