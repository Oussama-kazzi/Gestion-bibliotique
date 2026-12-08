# Démonstration — Dar Lektab en 8 minutes

Un seul fil conducteur : **un livre passe du catalogue aux mains d'un lecteur, puis revient**. On montre chaque
rôle une fois, au moment où il agit, sans parcourir toutes les pages.

| Étape | Rôle | Durée | Ce que le professeur doit retenir |
|---|---|---|---|
| 1 | Visiteur | 1 min | Le catalogue est public, la recherche est immédiate |
| 2 | Adhérent | 2 min | Le lecteur réserve en ligne et présente une carte avec QR code |
| 3 | Bibliothécaire | 3 min | Au guichet, tout passe par **un seul champ de scan** ; les règles sont vérifiées automatiquement |
| 4 | Administrateur | 1 min 30 | Il pilote : statistiques, règles modifiables sans toucher au code, traçabilité |
| 5 | Sécurité | 30 s | Les droits sont contrôlés par le serveur |

---

## Avant de commencer (5 minutes avant)

- Ouvrir le site (en ligne ou `http://localhost:5173` en local) : la première requête « réveille » le serveur.
- Préparer **trois onglets** (ou trois fenêtres de navigation privée), un par rôle :

| Rôle | E-mail | Mot de passe | Arrive sur |
|---|---|---|---|
| Adhérent | `adherent@bibliohub.ma` | `Adherent@2026` | Accueil de l'espace adhérent (`/espace`) |
| Bibliothécaire | `bibliothecaire1@bibliohub.ma` | `Biblio@2026` | Poste de prêt (`/gestion`) |
| Administrateur | `admin@bibliohub.ma` | `Admin@2026` | Poste de prêt (`/admin`) |

- Sur le téléphone, ouvrir **Ma carte** de l'adhérent : son QR code servira au guichet.
- Avoir sous la main un **code-barres d'exemplaire disponible** (fiche d'un livre → exemplaires, par exemple
  « Dune » ou « Germinal » dans les données de démonstration).

---

## 1. Visiteur — le catalogue (1 min)

1. Page d'accueil → cliquer **Catalogue**.
2. Rechercher « Camus » ; filtrer une catégorie ; cocher « Disponibles uniquement ».
3. Ouvrir une fiche livre : disponibilité, emplacement en rayon, bouton « Se connecter pour réserver ».

> À dire : « Le catalogue est consultable sans compte. Pour réserver, il faut être adhérent. »

## 2. Adhérent — réserver et présenter sa carte (2 min)

1. Onglet adhérent → **Accueil** : les alertes n'apparaissent que si elles sont utiles (ici, une réservation
   « disponible pour retrait »), quatre chiffres cliquables, les livres en cours.
2. **Catalogue** → ouvrir un livre déjà emprunté par d'autres → **Réserver** → statut « En attente ».
3. **Mes emprunts** → bouton **Prolonger** sur un emprunt : accepté ou refusé **avec la raison** (règle
   appliquée par le serveur). Ouvrir l'onglet **Pénalités** : reste à payer et détail des paiements.
4. **Ma carte** → le QR code contient le numéro d'adhérent (`BH-000003` dans les données de démonstration).

> À dire : « L'adhérent ne peut pas emprunter en ligne : on prête un **exemplaire physique**, remis au guichet.
> En ligne, il **réserve**. »

## 3. Bibliothécaire — le guichet (3 min)

Tout part du **Poste de prêt**, la page d'accueil du bibliothécaire.

1. Présenter l'écran : trois boutons (**Nouvel emprunt**, **Retour**, **Inscrire**), le champ de scan, quatre
   chiffres et trois listes « à traiter » (retards, réservations, retours attendus).
2. **Emprunt :** cliquer **Scanner** et présenter le QR code du téléphone (ou taper `BH-000003`) → l'écran
   d'emprunt s'ouvre avec l'adhérent choisi et son **éligibilité** (adhésion, nombre d'emprunts, pénalités).
   Scanner ou saisir le code-barres d'un exemplaire → **Confirmer l'emprunt** → **reçu** imprimable.
3. **Retour :** revenir au **Poste de prêt** et scanner **le même exemplaire** → l'application reconnaît un
   exemplaire emprunté et ouvre directement l'écran de **retour** → **Enregistrer le retour**. Pas de retard,
   donc pas de pénalité.
4. **Pénalités** → **Encaisser** sur une ligne → saisir un paiement **partiel** → **Voir le reçu** (référence
   unique, reste dû).
5. *(si le temps le permet)* **Réservations** → **Valider** la réservation faite à l'étape 2.

> À dire : « Un seul champ de scan : l'application devine l'opération. Si deux postes prêtent le même
> exemplaire au même instant, un seul emprunt est accepté (transaction et verrou en base). »

## 4. Administrateur — piloter (1 min 30)

1. **Statistiques et rapports** → onglet **Vue d'ensemble** : six chiffres (chacun une seule fois) et trois
   graphiques. Onglet **Rapports détaillés** → « Livres les plus empruntés » → **PDF**.
2. **Paramètres** → passer « Emprunts simultanés max. » de 3 à 4 → **Enregistrer** : la règle s'applique tout
   de suite, sans redéploiement (remettre 3 ensuite).
3. **Pénalités** → **Annuler** une pénalité : le **motif est obligatoire**.
4. **Journal d'activité** → filtre « Pénalités (financier) » : l'annulation apparaît avec l'utilisateur, la date
   et l'adresse IP.

> À dire : « Les règles métier sont en base et dans le backend, pas dans l'interface. Les opérations sensibles
> sont tracées. »

## 5. Sécurité (30 s)

Dans l'onglet adhérent, taper l'adresse `/admin` → l'application renvoie vers l'espace adhérent. Même en
appelant l'API directement, le serveur répond **403** : cacher un bouton ne suffit pas, le contrôle est côté
serveur.

---

## Si quelque chose ne marche pas pendant la démonstration

| Problème | Solution immédiate |
|---|---|
| La caméra est refusée ou absente | Taper le code dans le champ de scan (même résultat) |
| « Emprunt impossible » pour l'adhérent | C'est une règle qui fonctionne : lire la raison affichée, puis choisir un autre adhérent |
| Le site en ligne est lent au premier clic | Normal (serveur en veille) : attendre quelques secondes |
| Une page ne s'affiche pas | Recharger (Ctrl + Maj + R) ; les données sont en base, rien n'est perdu |

## Questions probables

- **Pourquoi le Poste de prêt et pas un tableau de bord avec des graphiques ?** Le bibliothécaire et
  l'administrateur commencent leur journée au guichet. Les graphiques servent à piloter : ils sont dans
  « Statistiques et rapports », à un clic.
- **Pourquoi si peu d'entrées dans le menu ?** Les actions (nouvel emprunt, retour, inscription) sont des
  boutons sur les pages où on en a besoin ; le menu ne liste que des pages. Moins de choix, moins d'erreurs.
- **Que devient une pénalité ?** Calculée au retour (jours de retard × taux mémorisé au moment de l'emprunt),
  payable en plusieurs fois au guichet, annulable seulement par l'administrateur avec un motif.
