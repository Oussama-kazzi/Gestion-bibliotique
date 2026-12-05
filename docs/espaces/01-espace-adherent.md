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

Deux façons de s'inscrire :

1. **En ligne** : page « S'inscrire » du site public (prénom, nom, e-mail, téléphone, adresse, mot de passe).
2. **Au guichet** : le bibliothécaire crée le compte ; l'adhérent choisit ensuite son mot de passe avec
   « Mot de passe oublié ».

Dans les deux cas, l'application crée **automatiquement** :

- le compte utilisateur et la **fiche adhérent** ;
- un **numéro d'adhérent** unique au format `BH-000042` ;
- une adhésion valable **12 mois** (durée réglable par l'administrateur) ;
- un premier **abonnement** de type « Inscription » (100 MAD par défaut) ;
- une notification « Bienvenue ! » avec le numéro d'adhérent.

---

## 2. Le menu de l'espace adhérent

| Menu | Page | À quoi ça sert |
|---|---|---|
| Mon tableau de bord | `/espace` | Vue d'ensemble : alertes, chiffres clés, emprunts, recommandations |
| Catalogue | `/espace/catalogue` | Chercher un livre, le réserver, l'ajouter aux favoris |
| Mes emprunts | `/espace/emprunts` | Emprunts en cours et historique, demande de prolongation |
| Mes réservations | `/espace/reservations` | Suivi des réservations et place dans la file d'attente |
| Mes pénalités | `/espace/penalites` | Montants dus, déjà payés, détail des paiements |
| Mes favoris | `/espace/favoris` | Livres mis de côté pour plus tard |
| Ma carte | `/espace/carte` | Carte d'adhérent numérique avec QR code, imprimable |
| Mes notifications | `/espace/notifications` | Historique des messages de la bibliothèque |
| Mon profil | `/espace/profil` | Coordonnées et photo de la carte |
| Paramètres | `/espace/parametres` | Notifications par e-mail et mot de passe |

En haut de chaque page : une **barre de recherche rapide** (raccourci **Ctrl + K**) pour aller directement à un
livre ou à une page, et une **cloche** pour les notifications non lues.

---

## 3. Les pages en détail

### 3.1 Mon tableau de bord

C'est la première page après la connexion. Elle affiche :

- **Des alertes en haut, seulement quand c'est utile :**
  - un emprunt est **en retard** → alerte rouge (« une pénalité s'applique chaque jour ») ;
  - une **réservation est prête** → alerte verte avec la date limite de retrait ;
  - l'**adhésion expire dans moins de 30 jours** (ou a expiré) → alerte orange ou rouge.
- **Quatre chiffres clés (cliquables)** : emprunts en cours, emprunts en retard, réservations actives,
  pénalités à régler (en MAD).
- **Mes emprunts en cours**, avec une **barre de progression** qui montre le temps écoulé depuis l'emprunt.
- **Mon adhésion** : numéro, dates de validité, lien vers la carte.
- **Mes réservations actives.**
- **Recommandé pour vous** : 6 livres choisis automatiquement dans les **3 catégories que l'adhérent emprunte
  le plus**, en excluant ceux qu'il a déjà lus, classés par popularité.
- **Mes favoris** et **Mes dernières lectures** (historique).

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

### 3.3 Mes emprunts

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

### 3.5 Mes pénalités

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

### 3.8 Mes notifications

- **Historique complet**, avec un filtre « Toutes / Non lues » et un bouton « Tout marquer comme lu ».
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

### 3.9 Mon profil et Paramètres

**Mon profil :**

- modifier prénom, nom, e-mail, téléphone et adresse ;
- **ajouter une photo**, qui apparaît sur la carte d'adhérent.

**Paramètres :**

- activer ou désactiver les **notifications par e-mail** (en plus des notifications dans l'application) ;
- **changer le mot de passe** (l'ancien mot de passe est demandé).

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

1. Se connecter avec le compte adhérent → montrer le **tableau de bord** (alertes, chiffres, recommandations).
2. **Catalogue** → filtrer « Disponibles uniquement » → ouvrir un livre → **Réserver** et **Ajouter aux favoris**.
3. **Mes réservations** → montrer le statut « En attente » et le bouton Annuler.
4. **Mes emprunts** → montrer le compte à rebours et cliquer **Prolonger** (accepté ou refusé avec la raison).
5. **Mes pénalités** → expliquer le calcul (5 MAD/jour) et le blocage au-delà de 50 MAD.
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
| Profil, paramètres, notifications | `frontend/src/pages/AccountPages.tsx` |
| API de l'adhérent (`/api/me/...`) | `backend/app/Http/Controllers/MeController.php` |
| Règles (prolongation, réservation) | `backend/app/Services/LoanService.php`, `backend/app/Services/ReservationService.php` |
| Rappels et retards de la nuit | `backend/app/Console/Commands/DailyTasks.php` |
