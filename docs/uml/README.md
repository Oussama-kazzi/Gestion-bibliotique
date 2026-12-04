# Diagrammes UML — Dar Lektab

Deux diagrammes prêts à être insérés dans la présentation (format 16:9, fond blanc).

| Fichier | Contenu |
|---|---|
| `cas-utilisation.svg` / `.png` | Diagramme de cas d'utilisation (vectoriel / 3840 × 2160) |
| `diagramme-classes.svg` / `.png` | Diagramme de classes (vectoriel / 3840 × 2160) |
| `cas-utilisation.puml` | Source PlantUML modifiable du diagramme de cas d'utilisation |
| `diagramme-classes.puml` | Source PlantUML modifiable du diagramme de classes |
| `generer-diagrammes.py` | Script qui produit les SVG avec la mise en page 16:9 |

> **Dans PowerPoint :** *Insertion → Images* puis choisir le **SVG** (net à toutes les tailles) ou le **PNG**.
>
> **Sources PlantUML et images :** les fichiers `.puml` décrivent exactement les mêmes éléments et relations,
> mais PlantUML place les éléments automatiquement. Les SVG / PNG livrés utilisent une mise en page ajustée
> à la main pour tenir sur une diapositive 16:9, sans chevauchement. Pour modifier le contenu, éditer le `.puml`
> (rendu : `java -jar plantuml.jar -tsvg fichier.puml`) ou le script `generer-diagrammes.py`
> (`python generer-diagrammes.py docs/uml`).

Les deux diagrammes sont tirés **uniquement du code existant** : rôles et routes de l'API
(`backend/routes/api.php`), droits réservés à l'administrateur (Gates `manage-catalog`, `cancel-penalty`),
modèles Laravel (`backend/app/Models`) et migrations (`backend/database/migrations`).

---

## 1. Diagramme de cas d'utilisation

![Cas d'utilisation](cas-utilisation.png)

### À dire pendant la présentation

> « Ce diagramme montre **qui fait quoi** dans Dar Lektab. Le grand cadre représente le système ; les acteurs
> sont à l'extérieur.
>
> Nous avons **cinq acteurs**. À gauche, le **visiteur**, qui consulte le catalogue, s'inscrit et se connecte,
> et l'**adhérent**, qui hérite de tout ce que fait le visiteur (flèche de généralisation) et dispose en plus
> de son espace : suivi de ses emprunts et pénalités, favoris, carte avec QR code, annulation de réservation.
> En haut à gauche, le **planificateur** : c'est le système lui-même, qui chaque nuit marque les retards,
> envoie les rappels et fait expirer les réservations non retirées.
>
> À droite, le **bibliothécaire** gère la circulation : emprunts, retours, pertes, réservations, encaissement
> des pénalités, adhérents et rapports. L'**administrateur** hérite de tout ce que fait le bibliothécaire et
> ajoute l'administration : catalogue, personnel, paramètres de la bibliothèque, annulation de pénalités et
> journal d'activité.
>
> En bas, trois cas sont **communs** à l'adhérent et au personnel : gérer son profil, réserver un livre et
> prolonger un emprunt — l'adhérent le fait en ligne, le bibliothécaire au guichet.
>
> Les flèches pointillées précisent les liens : **enregistrer un emprunt inclut toujours** la vérification de
> l'éligibilité de l'adhérent ; **déclarer un exemplaire perdu inclut** l'application d'une pénalité ;
> le retour est **étendu** par une pénalité **seulement en cas de retard** ; l'impression d'un reçu est une
> option de l'encaissement ; l'import CSV est une option de la gestion des livres. »

### Choix de modélisation

| Élément | Justification dans le projet |
|---|---|
| Adhérent → Visiteur (généralisation) | Un adhérent connecté a toujours accès au catalogue public |
| Administrateur → Bibliothécaire (généralisation) | Les routes `/staff` sont ouvertes aux rôles `admin` et `bibliothecaire` |
| Administration réservée à l'admin | Préfixe `/admin` (rôle `admin`) et Gates `manage-catalog`, `cancel-penalty` |
| « Enregistrer un emprunt » `<<include>>` « Vérifier l'éligibilité » | `LoanService::borrow()` appelle toujours `eligibilityProblems()` |
| « Déclarer perdu » `<<include>>` « Appliquer une pénalité » | `LoanService::markLost()` crée toujours une pénalité de type *perte* |
| « Appliquer une pénalité » `<<extend>>` « Enregistrer un retour » | Pénalité de retard créée seulement si le livre est rendu en retard |
| « Imprimer un reçu » `<<extend>>` « Encaisser » | Le reçu est disponible après paiement (`/staff/payments/{id}`), sans être obligatoire |
| « Importer des livres » `<<extend>>` « Gérer les livres » | Import CSV facultatif (`/admin/books/import`) |
| « Réinitialiser son mot de passe » `<<extend>>` « Se connecter » | Lien « mot de passe oublié » de la page de connexion |
| Planificateur | Commande `bibliotheque:taches-quotidiennes`, lancée chaque jour à 00h05 |

---

## 2. Diagramme de classes

![Diagramme de classes](diagramme-classes.png)

### À dire pendant la présentation

> « Ce diagramme montre **les données** de l'application : chaque classe correspond à un modèle Laravel et à
> une table de la base MySQL.
>
> Au centre, la **chaîne principale** se lit de gauche à droite : un **utilisateur** a un **rôle** ; s'il est
> adhérent, il possède une fiche **Adhérent** ; l'adhérent fait des **emprunts** ; chaque emprunt porte sur un
> **exemplaire** ; chaque exemplaire appartient à un **livre**. C'est le point clé : on distingue le **livre**
> (la notice : titre, ISBN…) de ses **exemplaires** physiques, chacun avec son code-barres et son statut.
>
> Un livre est écrit par un ou plusieurs **auteurs**, classé dans une **catégorie** et publié par un **éditeur**.
>
> Autour de l'emprunt : il peut être **prolongé** et peut **générer une pénalité** en cas de retard ou de perte ;
> une pénalité peut être réglée en plusieurs **paiements**. En haut, la **réservation** : un adhérent réserve un
> livre, et quand un exemplaire revient, il est mis de côté pour lui.
>
> Les **losanges pleins** sont des compositions : un exemplaire, une prolongation ou un abonnement n'existe pas
> sans son livre, son emprunt ou son adhérent — ils sont supprimés en cascade dans la base. Les **énumérations**
> en bas listent les statuts possibles, par exemple un exemplaire est disponible, emprunté, réservé, en
> maintenance, perdu ou archivé.
>
> Enfin, le **journal d'activité** enregistre chaque action sensible et qui l'a faite. »

### Correspondance avec le code

| Diagramme | Modèle Laravel / table | Méthodes réelles |
|---|---|---|
| Rôle | `Role` / `roles` | `idPour()` = `Role::idFor()` |
| Utilisateur | `User` / `users` | `aLeRôle()` = `hasRole()`, `estPersonnel()` = `isStaff()` |
| Adhérent | `Member` / `members` | `nomComplet()` = `full_name`, `estValide()` = `is_valid`, `pénalitésImpayées()` = `unpaidPenaltiesTotal()` |
| Abonnement | `Subscription` / `subscriptions` | — |
| Livre | `Book` / `books` | `urlCouverture()` = `cover_url` |
| Exemplaire | `BookCopy` / `book_copies` | — |
| Auteur, Catégorie, Éditeur | `Author`, `Category`, `Publisher` | — |
| Emprunt | `Loan` / `loans` | `estOuvert()` = `isOpen()`, `joursDeRetard()` = `days_late`, `pénalitéEstimée()` = `estimated_penalty` |
| Prolongation | `LoanExtension` / `loan_extensions` | — |
| Réservation | `Reservation` / `reservations` | — |
| Pénalité | `Penalty` / `penalties` | `montantRestant()` = `remaining_amount` |
| Paiement | `Payment` / `payments` | — |
| JournalActivité | `ActivityLog` / `activity_logs` | `enregistrer()` = `ActivityLog::record()` |

Les valeurs des énumérations sont celles des colonnes `status` de la base (`emprunte`, `en_cours`…).

### Multiplicités importantes (issues des clés étrangères)

- **Utilisateur 1 — 0..1 Adhérent** : `members.user_id` est unique et obligatoire ; le personnel n'a pas de fiche adhérent.
- **Livre 1 ◆ 0..* Exemplaire** : `book_copies.book_id` avec suppression en cascade.
- **Emprunt 0..1 — 0..1 Pénalité** : un emprunt génère au plus une pénalité (retard ou perte) ; côté base, `penalties.loan_id` est facultatif (la pénalité est conservée si l'emprunt est supprimé).
- **Livre 0..* — 1..* Auteur** : un livre doit avoir au moins un auteur (validation `author_ids` obligatoire).
- **Réservation 0..* — 0..1 Exemplaire** : l'exemplaire n'est attribué que lorsqu'il est mis de côté.

### Volontairement omis (détails techniques secondaires)

Identifiants et dates techniques (`id`, `created_at`…), table `settings` (paramètres clé / valeur), tables
techniques de Laravel (`sessions`, `cache`, `jobs`, `notifications`) et quelques liens secondaires vers le membre
du personnel qui a agi (`librarian_id` d'un emprunt, `created_by` d'un abonnement, `cancelled_by` d'une pénalité).
