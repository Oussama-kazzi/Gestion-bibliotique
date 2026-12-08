# Espace adhérent — Dar Lektab

> **En une phrase :** l'espace adhérent permet au lecteur inscrit de **suivre ses emprunts**, **réserver des livres**,
> **consulter ses pénalités** et **présenter sa carte d'adhérent** (avec QR code), sans se déplacer.

| | |
|---|---|
| **Qui ?** | Une personne inscrite à la bibliothèque (rôle `adherent`) |
| **Adresse** | `/espace` (après connexion) |
| **Compte de démonstration** | `adherent@bibliohub.ma` — mot de passe dans [docs/10-demo-en-ligne.md](../10-demo-en-ligne.md) |
| **Ce qu'il ne peut pas faire** | Emprunter ou rendre un livre en ligne : cela se fait **au guichet**, par le bibliothécaire |

---

## 1. Devenir adhérent

En ligne, le lecteur remplit le formulaire et choisit son mode de paiement. Il peut consulter son dossier avec son lien personnel. Au guichet, le personnel peut confirmer les espèces et approuver l’inscription en une seule opération. [Parcours détaillé](../VALIDATION-INSCRIPTION.md).

Une fois le paiement confirmé et l’inscription approuvée, le lecteur dispose des éléments suivants.

- le compte utilisateur et la **fiche adhérent** ;
- un **numéro d'adhérent** unique au format `BH-000042` ;
- une adhésion valable **12 mois** (durée réglable par l'administrateur) ;
- un premier **abonnement** de type « Inscription » (100 MAD par défaut) ;
- une notification « Bienvenue ! » avec le numéro d'adhérent.

---

## 2. Le menu de l'espace adhérent

Le menu compte **7 entrées**, sans sous-titres :

| Menu | Page | À quoi ça sert |
|---|---|---|
| Accueil | `/espace` | L'essentiel : alertes, chiffres clés, livres en cours, suggestions |
| Catalogue | `/espace/catalogue` | Chercher un livre, le réserver, l'ajouter aux favoris |
| Mes emprunts | `/espace/emprunts` | Onglet **Emprunts** (en cours, historique, prolongation) et onglet **Pénalités** (`/espace/penalites`) |
| Mes réservations | `/espace/reservations` | Suivi des réservations et place dans la file d'attente |
| Mes favoris | `/espace/favoris` | Livres mis de côté pour plus tard |
| Ma carte | `/espace/carte` | Carte d'adhérent numérique avec QR code, imprimable |
| Mon compte | `/espace/profil` | Coordonnées, photo de la carte, notifications par e-mail, mot de passe |

En haut de chaque page : une **barre de recherche rapide** (raccourci **Ctrl + K**) pour aller directement à un
livre ou à une page, et une **cloche** qui montre les dernières notifications ; son lien « Voir tout
l'historique » ouvre la page complète `/espace/notifications`.

> L'ancienne adresse `/espace/parametres` redirige vers « Mon compte ». Les liens des notifications déjà
> envoyées (`/espace/penalites`, `/espace/carte`…) fonctionnent toujours.

---

## 3. Les pages en détail

### 3.1 Accueil

C'est la première page après la connexion. Elle ne montre que l'essentiel (le détail est dans les autres pages) :

- **Des alertes en haut, seulement quand c'est utile :**
  - un emprunt est **en retard** → alerte rouge (« une pénalité s'applique chaque jour ») ;
  - une **réservation est prête** → alerte verte avec la date limite de retrait ;
  - l'**adhésion expire dans moins de 30 jours** (ou a expiré) → alerte orange ou rouge.
- **Quatre chiffres clés (cliquables)** : emprunts en cours, emprunts en retard, réservations actives,
  pénalités à régler (en MAD).
- **Mes emprunts en cours**, avec une **barre de progression** qui montre le temps écoulé depuis l'emprunt.
- **Recommandé pour vous** : 6 livres choisis automatiquement dans les **3 catégories que l'adhérent emprunte
  le plus**, en excluant ceux qu'il a déjà lus, classés par popularité.

### 3.2 Catalogue et fiche d'un livre

**Recherche et filtres :**

- recherche par **titre, auteur ou ISBN** ;
- filtres : **catégorie**, **auteur**, **langue**, **« Disponibles uniquement »** ;
- tri : titre (A → Z), nouveautés, les plus empruntés, date de publication ;
- affichage en **grille** ou en **liste** ; les filtres actifs apparaissent en étiquettes que l'on peut retirer.

**Sur la fiche d'un livre**, l'adhérent voit :

- la couverture, le titre, les auteurs, la catégorie, l'éditeur, l'année, la langue, le nombre de pages,
  l'ISBN et l'**emplacement en rayon** ;
- la **disponibilité** : nombre d'exemplaires et nombre de personnes en file d'attente ;
- des **livres similaires**.

Et il peut :

- **Réserver** le livre (voir 3.4) ;
- **Ajouter aux favoris / Retirer des favoris**.

### 3.3 Mes emprunts (onglet « Emprunts »)

- **Filtre** : En cours / Historique / Tous.
- **Pour chaque emprunt** : livre, date d'emprunt, **date de retour prévue** avec un compte à rebours
  (« dans 3 j », « Aujourd'hui », « 2 j de retard » en rouge), date de retour réelle, statut
  (**En cours**, **En retard**, **Retourné**, **Perdu**), pénalité.
- **Pénalité estimée** : si l'emprunt est en retard, la page affiche « ≈ 10,00 MAD », calculée en temps réel.
- **Bouton « Prolonger »** (emprunts en cours) : la prolongation est **accordée ou refusée automatiquement**.

**Règles de prolongation** (valeurs par défaut, modifiables par l'administrateur) :

| Règle | Valeur |
|---|---|
| Durée ajoutée | **+7 jours** |
| Nombre maximum de prolongations par emprunt | **1** |
| Refusée si l'emprunt est **en retard** | oui |
| Refusée si **d'autres adhérents attendent** ce livre | oui |

Une demande refusée est quand même **enregistrée dans l'historique**, avec la raison du refus.

### 3.4 Réserver un livre — Mes réservations

**Le parcours d'une réservation :**

```
Adhérent clique « Réserver »  →  En attente
Bibliothécaire valide         →  Confirmée (l'adhérent entre dans la file d'attente)
Un exemplaire est libre       →  Disponible pour retrait (l'exemplaire est mis de côté)
L'adhérent vient le chercher  →  Terminée (le prêt est enregistré au guichet)
```

- Si l'adhérent ne vient pas à temps (**3 jours** par défaut), la réservation passe en **Expirée**
  automatiquement et l'exemplaire est proposé au suivant.
- La file d'attente est **chronologique** : le premier qui a réservé est le premier servi.

**Une réservation est refusée si :**

- l'adhésion n'est pas active ou à jour ;
- le livre est archivé ;
- l'adhérent a **déjà une réservation** pour ce livre, ou l'a **déjà en sa possession** ;
- il a déjà **5 réservations actives** (maximum).

**Sur la page « Mes réservations »**, chaque réservation affiche : livre, date, statut, puis
« **Position 2 dans la file** » ou « **À retirer avant le …** ». Le bouton **Annuler** (avec confirmation) libère
la place.

### 3.5 Mes pénalités (onglet « Pénalités » de Mes emprunts)

Une pénalité vient toujours d'un emprunt (retard ou perte) : elle est donc un onglet de « Mes emprunts ».

- **Deux compteurs** : « **Reste à payer** » et « **Déjà payé** ».
- **Pour chaque pénalité** : type (**retard** ou **perte**), livre concerné, date, nombre de jours de retard,
  montant, statut (**Impayée**, **Partiellement payée**, **Payée**, **Annulée**).
- Le **détail de chaque paiement** : montant, date, mode (espèces, carte bancaire, virement) et **référence**
  (ex. `PAY-20261204-AB12CD`).
- Si une pénalité a été annulée par l'administrateur, le **motif d'annulation** est affiché.

**Comment une pénalité est calculée :**

| Cas | Montant (valeurs par défaut) |
|---|---|
| Retard | **5 MAD × nombre de jours de retard** (taux mémorisé au moment de l'emprunt) |
| Livre perdu | **200 MAD** de frais de remplacement |

Les pénalités se **paient au guichet** (paiement complet ou en plusieurs fois). Au-delà de **50 MAD impayés**,
l'adhérent **ne peut plus emprunter**.

### 3.6 Mes favoris

La liste des livres ajoutés aux favoris depuis le catalogue, affichés en grille. Utile pour garder une liste
de lecture.

### 3.7 Ma carte d'adhérent

- **Contenu :** une carte numérique avec le logo, le **nom**, le **numéro d'adhérent**, les dates « Membre
  depuis » / « Valable jusqu'au », l'état de l'adhésion (**Adhésion valide**, **expirée** ou **Compte suspendu**)
  et un **QR code**.
- **Le QR code** contient le numéro d'adhérent. Au guichet, le bibliothécaire le **scanne avec le bouton
  « Scanner »** : l'adhérent est sélectionné automatiquement pour un nouvel emprunt.
- **Bouton « Imprimer » :** la carte sort au **format carte bancaire (85,6 × 54 mm)**, en couleurs.
  Il faut cocher « Graphiques d'arrière-plan » et garder l'échelle à 100 %.
- **Adhésion expirée ou compte suspendu :** un avertissement demande de renouveler l'adhésion à l'accueil.

### 3.8 Notifications (cloche)

- La **cloche** affiche le nombre de notifications non lues et les dernières reçues.
- « **Voir tout l'historique** » ouvre la page complète (`/espace/notifications`) :
  **historique complet**, avec un filtre « Toutes / Non lues » et un bouton « Tout marquer comme lu ».
- Un clic sur une notification ouvre la page concernée.

**Les notifications que l'adhérent reçoit :**

| Événement | Notification |
|---|---|
| Inscription | « Bienvenue ! » + numéro d'adhérent |
| Réservation validée | « Réservation validée » |
| Livre disponible | La réservation est prête, avec la date limite de retrait |
| **2 jours avant l'échéance** | « Retour à prévoir » (rappel) |
| Le lendemain de l'échéance | « Emprunt en retard » |
| Retour enregistré | Confirmation, avec la pénalité éventuelle |
| Pénalité / livre perdu | « Nouvelle pénalité » ou « Livre déclaré perdu » |
| Réservation non retirée à temps | Réservation expirée |
| **7 jours avant la fin de l'adhésion** | « Adhésion bientôt expirée » |

Les rappels et retards sont envoyés par une **tâche automatique** qui tourne **chaque nuit**.

### 3.9 Mon compte

Une seule page, en quatre blocs :

- **Coordonnées** : prénom, nom, e-mail, téléphone et adresse ;
- **Photo de la carte d'adhérent** ;
- **Notifications** : activer ou désactiver les **notifications par e-mail** (en plus des notifications dans l'application) ;
- **Changer le mot de passe** (l'ancien mot de passe est demandé).

### 3.10 Assistant virtuel (bouton en bas à droite)

Présent sur toutes les pages de l'espace adhérent (et du site public), sans entrée dans le menu. L'adhérent pose une question en français, en arabe ou en darija :
- « L'Étranger est-il disponible ? » ;
- « livres de Victor Hugo » ;
- « ch7al l'adhésion ? » ;
- « où se trouve ce livre ? ».

L'assistant répond à partir du catalogue en temps réel. Les cartes de livres ouvrent la fiche dans l'espace adhérent, d'où l'on peut réserver. Il ne fait que consulter : il ne réserve pas et ne prolonge pas à la place de l'adhérent. Détails techniques : [docs/CHATBOT.md](../CHATBOT.md).

---

## 4. Ce qui peut bloquer un emprunt (vérifié au guichet)

Quand le bibliothécaire enregistre un emprunt, l'application vérifie **automatiquement** l'éligibilité de
l'adhérent. L'emprunt est refusé si :

1. le compte est **suspendu** ;
2. l'adhésion a **expiré** ;
3. l'adhérent a déjà **3 emprunts en cours** (maximum par défaut) ;
4. il a **au moins un emprunt en retard** ;
5. ses **pénalités impayées dépassent 50 MAD**.

Durée normale d'un prêt : **14 jours**. Toutes ces valeurs sont réglables par l'administrateur.

---

## 5. Démonstration conseillée (3 minutes)

1. Se connecter avec le compte adhérent → montrer l'**Accueil** (alertes, chiffres, recommandations).
2. **Catalogue** → filtrer « Disponibles uniquement » → ouvrir un livre → **Réserver** et **Ajouter aux favoris**.
3. **Mes réservations** → montrer le statut « En attente » et le bouton Annuler.
4. **Mes emprunts** → montrer le compte à rebours et cliquer **Prolonger** (accepté ou refusé avec la raison).
5. Onglet **Pénalités** de « Mes emprunts » → expliquer le calcul (5 MAD/jour) et le blocage au-delà de 50 MAD.
6. **Ma carte** → montrer le QR code et l'**impression** au format carte bancaire.

## 6. Questions possibles du jury

- **Pourquoi l'adhérent ne peut-il pas emprunter en ligne ?** Parce qu'un emprunt concerne un **exemplaire
  physique** : il doit être remis en main propre et scanné au guichet. En ligne, l'adhérent **réserve**.
- **Comment la pénalité est-elle calculée ?** Jours de retard × taux par jour, avec le taux **mémorisé au moment
  de l'emprunt** : si l'administrateur change le tarif, les emprunts déjà en cours ne sont pas touchés.
- **Que se passe-t-il si deux adhérents veulent le même livre ?** File d'attente chronologique ; l'exemplaire
  rendu est automatiquement **mis de côté** pour le premier de la file.
- **Les recommandations, c'est de l'IA ?** Non : une règle simple et explicable, à partir des **catégories les
  plus empruntées** par l'adhérent et de la **popularité** des livres.

## 7. Où c'est dans le code

| Élément | Fichier |
|---|---|
| Pages de l'espace adhérent | `frontend/src/pages/member/MemberDashboard.tsx`, `frontend/src/pages/member/MemberPages.tsx` |
| Fiche livre (Réserver, Favoris) | `frontend/src/pages/public/BookDetailsPage.tsx` |
| Carte d'adhérent | `frontend/src/components/MemberCard.tsx` |
| Mon compte, notifications | `frontend/src/pages/AccountPages.tsx` |
| Onglets (composant commun) | `frontend/src/components/ui/Tabs.tsx` |
| API de l'adhérent (`/api/me/...`) | `backend/app/Http/Controllers/MeController.php` |
| Règles (prolongation, réservation) | `backend/app/Services/LoanService.php`, `backend/app/Services/ReservationService.php` |
| Rappels et retards de la nuit | `backend/app/Console/Commands/DailyTasks.php` |
