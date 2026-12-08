# Espace administrateur — Dar Lektab

> **En une phrase :** l'administrateur **pilote** la bibliothèque. Il a **tout ce que fait le bibliothécaire**,
> plus la **gestion du catalogue**, du **personnel**, des **paramètres**, des **abonnements**, les **rapports
> financiers**, l'**annulation des pénalités** et le **journal d'activité**.

| | |
|---|---|
| **Qui ?** | Le responsable de la bibliothèque (rôle `admin`) |
| **Adresse** | `/admin` (après connexion) |
| **Compte de démonstration** | `admin@bibliohub.ma` — mot de passe dans [docs/10-demo-en-ligne.md](../10-demo-en-ligne.md) |

---

## 1. Ce qui est réservé à l'administrateur

L'administrateur **hérite** de toutes les pages du bibliothécaire : poste de prêt (qui est aussi **sa page
d'accueil**), emprunts, retours, réservations, pénalités, adhérents, livres et rapports. Elles sont décrites dans
[02-espace-bibliothecaire.md](02-espace-bibliothecaire.md).

En plus, certaines actions sont **protégées côté serveur** : même en appelant l'API directement, un bibliothécaire
reçoit un refus (erreur 403).

| Droit réservé | Protection dans le code | Exemples |
|---|---|---|
| Gérer le catalogue | Gate `manage-catalog` | Ajouter / modifier / archiver / supprimer un livre ; ajouter / modifier / supprimer un exemplaire ; importer un CSV ; auteurs, catégories, éditeurs |
| Annuler une pénalité | Gate `cancel-penalty` | Bouton « Annuler » sur une pénalité, motif obligatoire |
| Voir les rapports financiers | Gate `view-financial-reports` | Rapports « Pénalités » et « Paiements » |
| Administration | Routes `/api/admin/...` (rôle `admin`) | Personnel, paramètres, abonnements, journal d'activité, suppression d'un adhérent |

---

## 2. Le menu de l'espace administrateur

Le menu compte **11 entrées** (17 avant la simplification) :

| Groupe | Menu | Page | Réservé à l'admin ? |
|---|---|---|---|
| — | Poste de prêt | `/admin` | Non (page d'accueil commune avec le bibliothécaire) |
| Circulation | Emprunts, Réservations, Pénalités | `/admin/...` | Non (mais l'annulation de pénalité, oui). Nouvel emprunt et Retour : boutons du Poste de prêt et de la liste des emprunts |
| Fonds et adhérents | Livres | `/admin/livres` | Modification **oui**, consultation non |
| | Auteurs et catégories | `/admin/referentiels` | **Oui** — trois onglets : Auteurs, Catégories, Éditeurs |
| | Adhérents | `/admin/adherents` | Suppression **oui** ; onglet **Abonnements** **oui** |
| Pilotage | Statistiques et rapports | `/admin/rapports` | Onglet « Vue d'ensemble » et rapports financiers **oui** |
| Administration | Personnel | `/admin/personnel` | **Oui** |
| | Paramètres | `/admin/parametres` | **Oui** |
| | Journal d'activité | `/admin/journal` | **Oui** |

**Anciennes adresses** (redirigées, pour ne casser aucun favori ni lien) : `/admin/poste` → `/admin` ;
`/admin/auteurs`, `/admin/categories`, `/admin/editeurs` → `/admin/referentiels?type=…` ;
`/admin/abonnements` → `/admin/adherents?vue=abonnements` ; `/admin/parametres-compte` → `/admin/profil`.

---

## 3. Les pages réservées en détail

### 3.1 Statistiques et rapports — onglet « Vue d'ensemble »

L'ancien « Tableau de bord » administrateur est devenu le premier onglet de **Statistiques et rapports** :
l'administrateur arrive sur le **Poste de prêt** (le travail du jour) et ouvre les statistiques quand il pilote.

**Six indicateurs**, chacun affiché **une seule fois** (cliquables pour la plupart) :

| Indicateur | Détail sous le chiffre |
|---|---|
| Livres | nombre d'exemplaires · disponibles |
| Adhérents | adhérents actifs |
| Emprunts en cours | dont en retard |
| Réservations en attente | — |
| Pénalités impayées (MAD) | — |
| Pénalités encaissées (MAD) | — |

**Trois graphiques**, chacun avec un **tableau de données** accessible :

- emprunts et retours **par mois** (courbes) ;
- livres les plus empruntés ;
- catégories les plus empruntées.

Enfin, la carte **Activité récente** affiche les dernières actions, avec un lien vers le journal complet.
Le second onglet, **Rapports détaillés**, contient les tableaux par période et l'export (voir 3.9).

### 3.2 Gestion du catalogue (Livres)

**Ajouter / modifier un livre** :

- **champs** : titre, ISBN, langue, auteur(s), catégorie, éditeur, date de publication, nombre de pages,
  emplacement en rayon (ex. `ROM-03`), description, **image de couverture** ;
- **ISBN** : 10 ou 13 chiffres, tirets acceptés. S'il existe déjà, l'application le signale **dès qu'on quitte
  le champ**, avec un lien vers le livre existant ;
- **au moins un auteur** est obligatoire ;
- la couverture est **compressée automatiquement** avant l'envoi ; on peut aussi la retirer.

**Les exemplaires physiques d'un livre :**

| Action | Détail |
|---|---|
| **Ajouter des exemplaires** | De 1 à 50 d'un coup, avec état, date d'acquisition et emplacement. Le **n° d'inventaire** (`INV-2026-000203`) et le **code-barres** (`BH00000203`) sont générés automatiquement |
| **Modifier un exemplaire** | État, emplacement, statut (par ex. passer « En maintenance » ou « Archivé »). Si l'exemplaire est **emprunté ou réservé**, son statut est **verrouillé** : il est géré par l'emprunt ou la réservation en cours |
| **Supprimer un exemplaire** | Possible seulement s'il n'a **jamais été emprunté** |
| **Étiquette QR code** | Impression de l'étiquette à coller sur le livre |

**Archiver ou supprimer un livre :**

- **Archiver** : le livre disparaît du catalogue public, mais son historique est conservé. On peut le
  **réactiver** ensuite.
- **Supprimer** : possible **seulement si le livre n'a aucun exemplaire**. Sinon, on l'archive.

**Import et export CSV :**

- **Exporter CSV** : la liste des livres (aussi disponible pour le bibliothécaire).
- **Importer CSV** : même format que l'export.
  - séparateur `;` ;
  - colonnes **obligatoires** : `isbn;titre;auteurs;categorie` (plusieurs auteurs séparés par `|`) ;
  - colonnes facultatives : `editeur;date_publication;langue;pages;emplacement;description` ;
  - les ISBN déjà présents sont **ignorés** ;
  - les auteurs, catégories et éditeurs inconnus sont **créés automatiquement**.

### 3.3 Auteurs et catégories (Auteurs, Catégories, Éditeurs)

Une seule page, `/admin/referentiels`, avec **trois onglets** qui fonctionnent de la même façon.

| Onglet | Champs |
|---|---|
| Auteurs | Nom, **biographie** |
| Catégories | Nom, **description** |
| Éditeurs | Nom, **pays** |

- **Actions** : ajouter et modifier (dans une fenêtre), supprimer.
- La colonne « **Livres** » affiche le nombre de livres rattachés.
- **La suppression est impossible** tant que des livres y sont rattachés : cela évite de casser le catalogue.

### 3.4 Abonnements (onglet de la page Adhérents)

Un abonnement concerne toujours un adhérent : c'est donc un **onglet** de la page **Adhérents**
(`/admin/adherents?vue=abonnements`), visible uniquement par l'administrateur.

- **Trois indicateurs** :
  - adhésions qui **expirent dans 30 jours** ;
  - adhésions **expirées** ;
  - **recettes de l'année** (MAD).
- **Historique** de toutes les inscriptions et de tous les renouvellements. Pour chacun : adhérent, type
  (**Inscription** / **Renouvellement**), période, montant et « **Enregistré par** » (le membre du personnel, ou
  « En ligne » si l'adhérent s'est inscrit seul).
- **Filtre** : Inscriptions / Renouvellements.
- Le **renouvellement** se fait depuis la **fiche de l'adhérent** (bouton « Renouveler »).

### 3.5 Personnel

- **La liste** : tous les comptes du personnel, avec nom, e-mail, rôle (**Administrateur** ou
  **Bibliothécaire**), **dernière connexion** et statut (Actif / Désactivé).
- **« Nouveau compte »** : nom, e-mail, téléphone, rôle, mot de passe et confirmation.
- **Modifier un compte** : changer le rôle (promouvoir un bibliothécaire en administrateur, ou l'inverse) ou
  **désactiver le compte**. Un compte désactivé ne peut plus se connecter.

### 3.6 Paramètres de la bibliothèque

Toutes les règles de l'application sont **enregistrées en base de données** : on les change ici, sans toucher au
code. Elles s'appliquent immédiatement à toute l'application.

| Section | Paramètre | Valeur par défaut |
|---|---|---|
| **Identité** | Nom de l'application, **logo** | Dar Lektab, logo par défaut |
| | E-mail, téléphone, adresse de contact | — |
| | Horaires d'ouverture, présentation (page « À propos ») | — |
| **Règles de prêt** | Durée d'emprunt | **14 jours** |
| | Emprunts simultanés max. | **3** |
| | Prolongations max. par emprunt | **1** |
| | Durée d'une prolongation | **7 jours** |
| | Délai de retrait d'une réservation | **3 jours** |
| | Durée d'adhésion | **12 mois** |
| **Tarifs et pénalités** | Pénalité par jour de retard (appliquée aux **nouveaux** emprunts) | **5 MAD** |
| | Pénalités impayées max. (au-delà, emprunts bloqués) | **50 MAD** |
| | Frais de livre perdu | **200 MAD** |
| | Prix de l'adhésion | **100 MAD** |
| | Devise | MAD |
| **Notifications** | Envoyer aussi les notifications par e-mail | Oui |
| | Rappel avant échéance (0 = pas de rappel) | **2 jours** |

Le nom, le logo, les coordonnées et les horaires apparaissent aussi sur le **site public**. C'est vérifié par un
test automatique : « la modification s'applique au site public ».

### 3.7 Annuler une pénalité

Sur la page **Pénalités** (ou la fiche d'un adhérent), l'administrateur voit un bouton **« Annuler »** sur les
pénalités impayées ou partiellement payées.

- **Motif obligatoire** (ex. « Retard dû à la fermeture exceptionnelle de la bibliothèque »).
- La pénalité passe en **Annulée** et le motif est **visible par l'adhérent**.
- L'opération est enregistrée dans le **journal d'activité** (qui, quand, pourquoi).

### 3.8 Supprimer un adhérent

Depuis la fiche d'un adhérent (icône corbeille). Ce n'est possible que **si l'adhérent n'a aucun historique**
d'emprunts ni de pénalités : on ne perd jamais de données comptables. Sinon, on **suspend** le compte.

### 3.9 Rapports financiers (onglet « Rapports détaillés »)

En plus des 8 rapports du bibliothécaire, l'administrateur a accès à **« Pénalités »** et **« Paiements »**, sur
une période choisie, avec **export PDF ou Excel**.

### 3.10 Journal d'activité

Il trace toutes les **opérations sensibles**, pour savoir **qui a fait quoi et quand**.

- **Colonnes** : date et heure, **utilisateur** (ou « Système » pour les tâches automatiques), code de l'action,
  description, **adresse IP**.
- **Filtres** :
  - par catégorie : Connexions, Emprunts, Réservations, Pénalités (financier), Adhérents, Livres, Exemplaires,
    Paramètres, Personnel, Rapports ;
  - par **période** (du … au …).
- **Exemples d'actions enregistrées** : connexion, emprunt, retour, prolongation, perte, validation et annulation
  de réservation, paiement, annulation de pénalité, inscription d'un adhérent, modification des paramètres.

---

## 4. Démonstration conseillée (4 minutes)

1. **Statistiques et rapports** : présenter les indicateurs et les graphiques (activité par mois, livres populaires).
2. **Livres → Ajouter un livre** :
   - taper un **ISBN déjà existant** → la détection du doublon s'affiche ;
   - corriger, enregistrer, puis **ajouter 2 exemplaires** → montrer les codes générés et l'**étiquette QR**.
3. **Paramètres** : passer « Emprunts simultanés max. » de 3 à 4 → **Enregistrer**. Expliquer que la règle
   s'applique tout de suite, sans redéploiement.
4. **Pénalités** : **Annuler** une pénalité avec un motif.
5. **Journal d'activité** : filtrer « Pénalités (financier) » → l'annulation apparaît avec l'utilisateur et l'IP.
6. **Personnel** : montrer la création d'un compte bibliothécaire et la désactivation.

## 5. Questions possibles du jury

- **Comment les droits sont-ils protégés ?** À **deux niveaux**. L'interface **cache** les boutons interdits. Et
  surtout, le **serveur refuse** l'action : middleware de rôle sur les routes, plus des **Gates Laravel**
  (`manage-catalog`, `cancel-penalty`, `view-financial-reports`). Cacher un bouton ne suffit pas : la sécurité
  est côté serveur.
- **Pourquoi archiver au lieu de supprimer ?** Pour **garder l'historique** des emprunts et des pénalités. On
  ne supprime que ce qui n'a jamais servi.
- **Que se passe-t-il si on change le tarif des pénalités ?** Il ne s'applique qu'aux **nouveaux emprunts** : le
  taux est **copié dans chaque emprunt** au moment du prêt. C'est plus juste pour l'adhérent.
- **À quoi sert le journal d'activité ?** À la **traçabilité** : en cas de litige (paiement contesté, pénalité
  annulée), on sait qui a agi, quand et depuis quelle adresse IP.
- **Qui crée les comptes du personnel ?** Uniquement l'administrateur. Il n'existe **pas d'inscription publique**
  pour le personnel.

## 6. Où c'est dans le code

| Élément | Fichier |
|---|---|
| Vue d'ensemble et graphiques | `frontend/src/pages/admin/AdminOverview.tsx` (affichée par `frontend/src/pages/staff/ReportsPage.tsx`), `frontend/src/components/Charts.tsx` |
| Auteurs et catégories, abonnements, personnel, paramètres, journal | `frontend/src/pages/admin/AdminPages.tsx` |
| Menus de chaque rôle | `frontend/src/components/layout/AppLayout.tsx` |
| Pages et redirections des anciennes adresses | `frontend/src/App.tsx` |
| Formulaire livre, exemplaires, import CSV | `frontend/src/pages/staff/BooksPages.tsx` |
| Droits (Gates) | `backend/app/Providers/AppServiceProvider.php` |
| Routes admin (`/api/admin/...`) | `backend/routes/api.php` |
| Paramètres et valeurs par défaut | `backend/app/Support/Settings.php` |
| Journal d'activité | `backend/app/Models/ActivityLog.php` |
