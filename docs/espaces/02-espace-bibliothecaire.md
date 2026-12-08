# Espace bibliothécaire — Dar Lektab

> **En une phrase :** l'espace bibliothécaire est le **poste de travail du guichet** : il sert à enregistrer les
> **emprunts** et les **retours** (par scan), gérer les **réservations**, encaisser les **pénalités** et suivre
> les **adhérents**.

| | |
|---|---|
| **Qui ?** | Le personnel de la bibliothèque (rôle `bibliothecaire`) |
| **Adresse** | `/gestion` (après connexion) |
| **Compte de démonstration** | `bibliothecaire1@bibliohub.ma` — mot de passe dans [docs/10-demo-en-ligne.md](../10-demo-en-ligne.md) |
| **Ce qu'il ne peut pas faire** | Modifier le catalogue (ajouter/modifier/supprimer des livres), annuler une pénalité, voir les rapports financiers, gérer le personnel et les paramètres : c'est le rôle de l'**administrateur** |

---

## 1. Le menu de l'espace bibliothécaire

Le menu compte **7 pages**. Les **actions du guichet** (nouvel emprunt, retour, inscription) ne sont plus des
entrées du menu : ce sont des **boutons** sur le Poste de prêt et en tête des listes concernées.

| Groupe | Menu | Page | À quoi ça sert |
|---|---|---|---|
| — | Poste de prêt | `/gestion` | Page d'accueil : scan, boutons Nouvel emprunt / Retour / Inscrire, ce qui demande une action aujourd'hui |
| Circulation | Emprunts | `/gestion/emprunts` | Liste de tous les emprunts, prolonger, déclarer perdu, reçus. Boutons **Nouvel emprunt** (`/gestion/emprunts/nouveau`) et **Retour** (`/gestion/retours`) |
| | Réservations | `/gestion/reservations` | Valider ou annuler les réservations, en créer pour un adhérent |
| | Pénalités | `/gestion/penalites` | Encaisser les pénalités (paiement total ou partiel) + reçu |
| Fonds et adhérents | Livres | `/gestion/livres` | Consulter le fonds, exporter en CSV, imprimer les étiquettes QR |
| | Adhérents | `/gestion/adherents` | Inscrire, modifier, renouveler, suspendre, imprimer la carte |
| Pilotage | Rapports | `/gestion/rapports` | Rapports par période, export PDF ou Excel |

En haut de chaque page : la **recherche rapide** (**Ctrl + K**) pour trouver un livre, un adhérent ou une page,
et la **cloche** des notifications. Coordonnées, préférences et mot de passe : **« Mon compte »** (menu du compte,
en haut à droite).

---

## 2. Le champ « Scanner » (utilisé partout au guichet)

Le même champ se trouve sur le **Poste de prêt**, dans **Nouvel emprunt** et dans **Retours**. Il accepte un code
de trois façons :

1. **au clavier** : taper le code puis Entrée ou « Rechercher » ;
2. avec une **douchette USB** (lecteur de codes-barres) : elle tape le code et valide toute seule ;
3. avec la **caméra** : bouton **« Scanner »** → la caméra s'ouvre et lit le code automatiquement.
   Fonctionne sur ordinateur (webcam), Android et iPhone ; QR codes et codes-barres (Code 128, Code 39, EAN).

**Codes reconnus :**

| Code scanné | Exemple | Ce que fait l'application |
|---|---|---|
| Code-barres d'un exemplaire | `BH00000203` | Retrouve l'exemplaire |
| Numéro d'inventaire | `INV-2026-000203` | Retrouve l'exemplaire |
| **QR code de la carte d'adhérent** | `BH-000003` | Retrouve l'adhérent |

Si le code n'existe pas : message « Aucun exemplaire ni adhérent ne correspond au code … ». Si la caméra est
refusée ou absente, un message explique quoi faire, et la saisie manuelle reste possible.

---

## 3. Les pages en détail

### 3.1 Poste de prêt (page d'accueil)

**Trois boutons** en haut : **Nouvel emprunt**, **Retour**, **Inscrire** (un adhérent).

**Le scan rapide** :

| Ce qu'on scanne | Page ouverte |
|---|---|
| Un exemplaire **emprunté** | **Retours**, avec l'emprunt déjà trouvé |
| Un exemplaire **libre** | **Nouvel emprunt**, avec l'exemplaire déjà choisi |
| Une **carte d'adhérent** | **Nouvel emprunt**, avec l'adhérent déjà choisi |

**Quatre chiffres** : emprunts du jour, retours du jour (avec « à rendre aujourd'hui »), **en retard**,
**réservations à traiter** (à valider + à retirer). Les chiffres sont cliquables.

**Trois listes**, uniquement ce qui demande une action :

- emprunts en retard, avec le nombre de jours ;
- réservations à traiter ;
- retours attendus dans les 3 prochains jours.

### 3.2 Nouvel emprunt (assistant en 3 étapes)

**Étape 1 — Adhérent**

- Rechercher l'adhérent par **nom, numéro d'adhérent ou e-mail**, ou **scanner sa carte**.
- L'application vérifie **immédiatement son éligibilité** :
  - **en vert** : adhésion valable jusqu'au …, nombre d'emprunts en cours, pénalités ;
  - **en rouge**, « Emprunt impossible », avec la liste des raisons.
- Si l'adhérent a une **réservation prête**, elle est rappelée, avec un bouton « Sélectionner » qui choisit
  directement l'exemplaire mis de côté pour lui.

**Les 5 raisons qui bloquent un emprunt** (valeurs par défaut) :

1. compte **suspendu** ;
2. adhésion **expirée** ;
3. déjà **3 emprunts** en cours ;
4. au moins **un emprunt en retard** ;
5. **pénalités impayées supérieures à 50 MAD**.

**Étape 2 — Exemplaire**

- **Scanner** le code-barres de l'exemplaire, ou **rechercher le livre** puis choisir l'exemplaire dans la liste
  (seuls les exemplaires disponibles ou réservés pour cet adhérent sont proposés).
- Un exemplaire déjà emprunté, perdu, en maintenance ou **réservé pour quelqu'un d'autre** est refusé avec
  un message clair.

**Étape 3 — Récapitulatif**

- La page affiche : couverture, adhérent, livre, exemplaire, **date de retour prévue** (aujourd'hui + 14 jours)
  et le **tarif de pénalité** (5 MAD/jour).
- Le bouton **« Confirmer l'emprunt »** n'est actif que si tout est valide.

**Après la confirmation :**

- un **reçu d'emprunt imprimable** s'affiche ;
- l'exemplaire passe en « Emprunté » ;
- si c'était une réservation, elle passe en « Terminée ».

> **Sécurité :** si deux bibliothécaires essaient de prêter le **même exemplaire** au même moment, un seul
> emprunt est accepté. L'autre reçoit « Cet exemplaire vient d'être emprunté par quelqu'un d'autre »
> (transaction et verrou en base de données).

### 3.3 Retours

Ouverte par le bouton **Retour** (Poste de prêt ou liste des Emprunts), ou automatiquement quand on scanne un
exemplaire emprunté sur le Poste de prêt.

1. **Scanner** l'exemplaire rendu, ou cliquer « Retour » dans la liste « Ou choisir parmi les emprunts en cours »
   (cette liste a sa propre recherche par adhérent ou par titre).
   - Scanner la **carte d'adhérent** filtre cette liste sur **ses** emprunts en cours.
2. La fiche « **Emprunt trouvé** » s'affiche : livre, adhérent, dates, retard éventuel.
3. Choisir l'**état de l'exemplaire** au retour : **Neuf**, **Bon**, **Moyen** ou **Abîmé**.
   On peut aussi cocher « **Envoyer en maintenance (réparation)** ».
4. Cliquer « **Enregistrer le retour** ».

**Ce que l'application fait automatiquement :**

- **Pénalité de retard** : si le livre est rendu en retard, la pénalité est créée (**jours de retard × taux**).
- **Disponibilité** : l'exemplaire redevient **Disponible**, ou **En maintenance** si la case est cochée.
- **Réservations** : si quelqu'un attend ce livre, l'exemplaire est **mis de côté pour le premier de la file**
  et cet adhérent est prévenu.
- **Notification** : l'adhérent est prévenu que le retour est enregistré, avec la pénalité éventuelle.

Un deuxième retour du même exemplaire est refusé : « Cet exemplaire n'est pas emprunté actuellement ».

### 3.4 Emprunts

- **Filtres** : En cours + en retard, En cours, En retard, Retournés, Perdus, Tous ; recherche par adhérent,
  titre ou code-barres.
- **Colonnes** : livre et n° d'inventaire, adhérent (lien vers sa fiche), dates, statut, jours de retard et
  pénalité estimée.

**Actions sur un emprunt :**

| Action | Effet |
|---|---|
| **Prolonger** | Prolongation au guichet, mêmes règles qu'en ligne : +7 jours, 1 fois maximum, pas si en retard, pas si quelqu'un attend le livre |
| **Déclarer perdu** | Clôture l'emprunt ; l'exemplaire passe « Perdu » ; **pénalité de perte de 200 MAD** ; l'adhérent est prévenu |
| **Reçu** | Réaffiche le reçu d'emprunt (ou de retour) imprimable |

### 3.5 Réservations

- **Filtres** : Actives, En attente, Confirmée, Disponible pour retrait, Annulée, Expirée, Terminée, Toutes.
- **Valider** une réservation « En attente » → elle passe « Confirmée » et l'adhérent est prévenu. Si un
  exemplaire est déjà libre, il est **mis de côté immédiatement**.
- **Annuler** une réservation : le **motif est obligatoire**. L'exemplaire mis de côté est libéré, l'adhérent
  est prévenu, et l'action est inscrite au journal.
- **« Nouvelle réservation »** : réserver pour un adhérent qui le demande au guichet ou par téléphone
  (choisir l'adhérent et le livre).
- Les réservations non retirées à temps (**3 jours**) expirent **automatiquement chaque nuit**.

### 3.6 Pénalités

- **Deux totaux** : « Pénalités impayées » et « Total encaissé ».
- **Filtre** : À régler (par défaut), Impayée, Partiellement payée, Payée, Annulée, Toutes.
- **Encaisser** : saisir le **montant** (paiement **partiel** accepté, jamais plus que le reste dû) et le
  **mode de paiement** (Espèces, Carte bancaire, Virement).

**Après chaque paiement :**

- une **référence unique** est générée (ex. `PAY-20261204-AB12CD`) ;
- la pénalité passe en « Partiellement payée » ou « Payée » ;
- un **reçu de paiement** imprimable est disponible : adhérent, motif, date, mode, montant payé, **reste dû**,
  encaissé par.

> Le bibliothécaire **ne peut pas annuler** une pénalité : seul l'administrateur le peut, avec un motif.

### 3.7 Adhérents

**Liste :**

- recherche par nom, numéro, e-mail ou téléphone ;
- filtre : Actifs, Expirés, Suspendus ;
- tri : plus récents, nom, date d'expiration ;
- colonnes : nom, n° d'adhérent, contact, date d'expiration, emprunts en cours, statut.

**« Inscrire un adhérent »** (au guichet) :

- saisir prénom, nom, e-mail, téléphone et adresse ;
- l'adhésion commence aujourd'hui et dure 12 mois ; les dates restent modifiables ensuite avec « Modifier » ;
- le numéro d'adhérent et le premier abonnement sont créés automatiquement ;
- l'adhérent choisira son mot de passe avec « Mot de passe oublié ».

**Fiche d'un adhérent — actions :**

| Action | Effet |
|---|---|
| Nouvel emprunt | Ouvre l'assistant d'emprunt **avec cet adhérent déjà choisi** |
| **Renouveler** | Nouvel abonnement de 12 mois, à partir de la date de fin actuelle (ou d'aujourd'hui si elle est dépassée) |
| Modifier | Coordonnées et dates |
| **Carte** | Affiche la carte d'adhérent et l'**imprime** au format carte bancaire |
| **Suspendre / Réactiver** | Un compte suspendu ne peut plus se connecter ni emprunter |

**Fiche d'un adhérent — quatre onglets d'historique :**

- **Emprunts** ;
- **Réservations** ;
- **Pénalités**, avec le bouton **Encaisser** ;
- **Abonnements** (inscription et renouvellements, montant, « Par » : membre du personnel ou « En ligne »).

### 3.8 Livres (consultation)

- **Liste** : recherche, filtres (catégorie, actifs/archivés), tri (titre, ajout récent, popularité,
  publication).
- **Exporter CSV** : export de la liste des livres.
- **Fiche d'un livre** :
  - les **exemplaires physiques** : n° d'inventaire, code-barres, état, emplacement, date d'acquisition, statut
    et emprunteur actuel ;
  - les **réservations en cours** ;
  - l'**historique des emprunts**.
- **Étiquette QR code** (icône QR sur chaque exemplaire) : affiche et **imprime** l'étiquette à coller sur le
  livre. C'est ce code qui est scanné au guichet.

> Ajouter, modifier, archiver ou supprimer un livre ou un exemplaire est réservé à l'**administrateur**.

### 3.9 Rapports

- **Huit rapports** accessibles au bibliothécaire :
  - Emprunts ;
  - Retours ;
  - Emprunts en retard ;
  - Inventaire des exemplaires ;
  - Adhérents ;
  - Réservations ;
  - Livres les plus empruntés ;
  - Catégories les plus actives.
- **Période** : choisir les dates « Du » et « Au ». Les données viennent directement de la base.
- **Export** en **PDF** ou en **Excel**.
- Les rapports **financiers** (Pénalités, Paiements) sont réservés à l'administrateur.

---

## 4. Démonstration conseillée (4 minutes)

1. **Poste de prêt** : présenter les chiffres et les listes « à traiter ».
2. **Nouvel emprunt** (bouton du Poste de prêt) :
   - **scanner la carte d'adhérent** (QR code affiché sur un téléphone) → l'adhérent est choisi et son
     éligibilité s'affiche ;
   - **scanner un exemplaire** → récapitulatif → **Confirmer** → montrer le **reçu**.
3. **Retour** : revenir au Poste de prêt et **scanner le même exemplaire** → l'écran de retour s'ouvre → choisir l'état → **Enregistrer le retour**. Montrer qu'il n'y a pas
   de pénalité (aucun retard).
4. **Emprunts** → filtre « En retard » : montrer les jours de retard et la pénalité estimée.
5. **Pénalités** → **Encaisser** un paiement partiel → montrer le **reçu** et le « reste dû ».
6. **Réservations** → **Valider** une réservation en attente.
7. **Rapports** → choisir « Livres les plus empruntés » → **Export PDF**.

## 5. Questions possibles du jury

- **Comment évitez-vous qu'un même livre soit prêté deux fois ?** Chaque emprunt est enregistré dans une
  **transaction** avec un **verrou** sur l'exemplaire. Si deux demandes arrivent en même temps, la seconde est
  refusée. Ce cas est vérifié par un test automatique de bout en bout (« emprunts simultanés du même
  exemplaire : un seul réussit »).
- **Pourquoi distinguer « livre » et « exemplaire » ?** Un livre (titre, ISBN) peut avoir plusieurs
  **exemplaires physiques**, chacun avec son code-barres, son état et son statut. On prête un **exemplaire**,
  pas un titre.
- **Que se passe-t-il au retour d'un livre réservé ?** L'exemplaire est automatiquement **mis de côté** pour le
  premier adhérent de la file d'attente, qui reçoit une notification.
- **Pourquoi le bibliothécaire ne peut-il pas annuler une pénalité ?** C'est une opération **financière** :
  elle est réservée à l'administrateur, avec un motif obligatoire, et elle est tracée dans le journal.
- **Le scan fonctionne-t-il sans matériel spécial ?** Oui : une **webcam** ou la **caméra d'un téléphone**
  suffit. Une douchette USB marche aussi, car elle « tape » le code au clavier.

## 6. Où c'est dans le code

| Élément | Fichier |
|---|---|
| Poste de prêt | `frontend/src/pages/staff/LibrarianDashboard.tsx` |
| Nouvel emprunt, Retours, Emprunts, reçus | `frontend/src/pages/staff/CirculationPages.tsx` |
| Réservations, Pénalités, reçu de paiement | `frontend/src/pages/staff/ReservationPenaltyPages.tsx` |
| Adhérents | `frontend/src/pages/staff/MembersPages.tsx` |
| Livres (consultation) | `frontend/src/pages/staff/BooksPages.tsx` |
| Rapports | `frontend/src/pages/staff/ReportsPage.tsx` |
| Champ « Scanner » et caméra | `frontend/src/components/Scanner.tsx`, `frontend/src/lib/barcodeDetector.ts`, `frontend/src/lib/scan.ts` |
| Règles métier | `backend/app/Services/LoanService.php`, `ReservationService.php`, `PenaltyService.php`, `MemberService.php` |
| API du personnel (`/api/staff/...`) | `backend/routes/api.php` + `backend/app/Http/Controllers/Staff/` |
