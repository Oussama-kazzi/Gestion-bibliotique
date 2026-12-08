# 9. Guide administrateur (`/admin`)

L'administrateur dispose de toutes les fonctions du bibliothécaire (le **Poste de prêt** est aussi sa page d'accueil,
puis le menu « Circulation ») et des fonctions ci-dessous.

## 9.1 Statistiques et rapports
Onglet **Vue d'ensemble** : six indicateurs calculés en direct (livres et exemplaires disponibles, adhérents actifs,
emprunts en cours dont en retard, réservations en attente, pénalités impayées, pénalités encaissées) et trois graphiques
(emprunts et retours par mois, livres et catégories les plus empruntés). Chaque graphique a un lien « Voir les données
sous forme de tableau ». Onglet **Rapports détaillés** : rapports par période, export PDF ou Excel.

## 9.2 Catalogue
- **Livres → Ajouter un livre** : titre, ISBN (un avertissement apparaît si l'ISBN existe déjà), un ou plusieurs auteurs,
  catégorie, éditeur, date, langue, pages, emplacement, description, couverture (JPG / PNG / WEBP, 3 Mo max).
- **Fiche livre** : Modifier, **Archiver** (retire le livre du catalogue public en gardant l'historique ; impossible si un
  exemplaire est emprunté ou réservé), Supprimer (seulement sans exemplaire).
- **Exemplaires** : Ajouter (n° d'inventaire et code-barres générés automatiquement), modifier l'état / l'emplacement /
  le statut (disponible, maintenance, perdu, archivé), imprimer l'étiquette QR code, supprimer (jamais emprunté).
- **Importer CSV** : séparateur `;`, colonnes obligatoires `isbn;titre;auteurs;categorie` (auteurs séparés par `|`),
  facultatives `editeur;date_publication;langue;pages;emplacement;description`. Le plus simple : partir d'un **Export CSV**.
- **Auteurs et catégories** (une page, trois onglets : Auteurs, Catégories, Éditeurs) : ajout, modification,
  suppression (impossible si des livres y sont liés).

## 9.3 Adhérents et abonnements
- Suppression d'un adhérent : seulement s'il n'a ni emprunt ni pénalité ; sinon le **suspendre**.
- **Abonnements** (onglet de la page Adhérents) : historique des inscriptions et renouvellements, adhésions qui expirent dans 30 jours, recettes de l'année.

## 9.4 Pénalités
L'administrateur peut **annuler** une pénalité impayée ; un motif d'au moins 5 caractères est obligatoire et l'opération
est inscrite au journal d'activité.

## 9.5 Personnel
Créer un compte bibliothécaire ou administrateur (mot de passe initial), modifier le rôle, désactiver un compte. Un
administrateur ne peut pas retirer ses propres droits ni désactiver son propre compte.

## 9.6 Paramètres
| Groupe | Paramètres |
|---|---|
| Identité | Nom de l'application (Dar Lektab par défaut), logo, e-mail, téléphone, adresse, horaires, texte « À propos » |
| Règles de prêt | Durée d'emprunt, emprunts simultanés, prolongations (nombre, durée), délai de retrait des réservations, durée d'adhésion |
| Tarifs | Pénalité par jour, plafond de pénalités impayées, frais de livre perdu, prix de l'adhésion, devise |
| Notifications | Envoi par e-mail (oui/non), rappel N jours avant l'échéance |
| Apparence | Thème par défaut |

Les modifications s'appliquent immédiatement. Le **taux de pénalité** ne s'applique qu'aux nouveaux emprunts (le taux est
mémorisé dans chaque emprunt).

## 9.7 Rapports
Tous les rapports, y compris **Pénalités** et **Paiements** (réservés à l'administrateur), avec période et export PDF / Excel.
L'export **PDF est limité à 500 lignes** (la génération PDF consomme beaucoup de mémoire) : pour une longue période,
réduire la période ou utiliser l'export **Excel**, qui n'a pas de limite.

## 9.8 Journal d'activité
Liste de toutes les opérations sensibles : connexions, créations / modifications, emprunts, retours, pertes,
prolongations, réservations, paiements, annulations, exports, changements de paramètres et de personnel. Filtres par
catégorie, texte et période ; l'adresse IP est conservée.

## 9.9 Maintenance
- Sauvegarde : `C:\xampp\mysql\bin\mysqldump -u root bibliotheque > sauvegarde.sql`
- Tâches quotidiennes : `php artisan schedule:work` (ou tâche cron en production).
- Journal technique Laravel : `backend/storage/logs/laravel.log`.
