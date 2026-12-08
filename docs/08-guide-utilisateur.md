# 8. Guide utilisateur

## 8.1 Visiteur

- **Accueil** : barre de recherche, nouveautés, catégories, livres les plus empruntés.
- **Catalogue** : recherche par titre, auteur ou ISBN ; filtres catégorie / auteur / langue / « disponibles uniquement » ;
  tri (titre, nouveautés, popularité, date de publication). Les filtres sont dans l'adresse de la page : on peut la partager.
- **Fiche livre** : résumé, auteurs, éditeur, emplacement en rayon, nombre d'exemplaires disponibles, file d'attente.
- **S'inscrire** : prénom, nom, e-mail, mot de passe (8 caractères, lettres et chiffres). Choisissez votre mode de paiement et conservez votre lien de suivi. Le personnel active votre adhésion après confirmation du paiement. [Suivre une demande](VALIDATION-INSCRIPTION.md).
- **Mot de passe oublié** : un lien est envoyé par e-mail (valable 60 minutes).
- Bouton soleil / lune en haut à droite : thème clair, sombre ou selon le système.

## 8.2 Adhérent (`/espace`)

| Page | Ce qu'on peut faire |
|---|---|
| Accueil | Alertes (retard, réservation prête, adhésion qui expire), 4 chiffres clés, emprunts en cours, recommandations |
| Catalogue | Comme le site public, avec les boutons **Réserver** et **Ajouter aux favoris** sur chaque fiche |
| Mes emprunts | Onglet **Emprunts** : en cours / historique ; **Prolonger** (1 fois, 7 jours, si personne n'attend le livre et sans retard). Onglet **Pénalités** : montant, motif, paiements effectués, reste à payer |
| Mes réservations | Statut et position dans la file ; **Annuler** |
| Mes favoris | Livres mis de côté |
| Ma carte | Carte numérique avec QR code (à présenter à l'accueil), bouton **Imprimer** |
| Mon compte | Coordonnées, photo de la carte, notifications par e-mail, changement de mot de passe |

Les **notifications** sont dans la **cloche** en haut de l'écran (« Voir tout l'historique » pour la liste complète).

**Cycle d'une réservation** : *En attente* (demande envoyée) → *Confirmée* (validée par la bibliothèque, vous êtes dans la
file) → *Disponible pour retrait* (un exemplaire vous attend, notification reçue, 3 jours pour venir) → *Terminée*
(emprunté). Sans retrait dans le délai : *Expirée*, et le livre passe à la personne suivante.

## 8.3 Bibliothécaire (`/gestion`)

### Poste de prêt
Écran d'accueil : champ **code-barres / QR code** (douchette USB : le code est tapé puis « Entrée »), statistiques du jour,
retours attendus, retards, réservations à traiter, derniers inscrits. Scanner un exemplaire emprunté ouvre directement
l'écran de retour ; un exemplaire disponible ouvre l'écran d'emprunt.

### Nouvel emprunt
1. Rechercher l'adhérent (nom, numéro, e-mail). Les contrôles s'affichent : adhésion valide, nombre d'emprunts,
   retards, pénalités impayées. Si un problème existe, le bouton de confirmation est désactivé.
2. Scanner l'exemplaire, ou rechercher le livre puis choisir un exemplaire disponible. Les réservations prêtes de
   l'adhérent sont proposées.
3. Vérifier le récapitulatif (date de retour calculée) puis **Confirmer l'emprunt** → reçu imprimable.

### Retour
Scanner l'exemplaire (ou le choisir dans la liste des emprunts en cours). L'écran affiche le retard et la pénalité
calculée. Indiquer l'état du livre, cocher « maintenance » si nécessaire, puis **Enregistrer le retour**. Si quelqu'un
attend ce livre, l'exemplaire lui est réservé automatiquement et il est notifié.

### Autres écrans
- **Emprunts** : filtres par statut et dates ; prolonger, déclarer perdu, reçu.
- **Réservations** : valider, annuler (motif obligatoire), prêter une réservation disponible, réserver pour un adhérent.
- **Pénalités** : encaisser (montant partiel possible, espèces / carte / virement) → reçu de paiement.
- **Livres** : recherche, fiche avec exemplaires (étiquette QR code imprimable), historique des emprunts, export CSV.
- **Adhérents** : inscrire (l'adhérent reçoit un lien pour choisir son mot de passe), modifier, renouveler, suspendre /
  activer, imprimer la carte, encaisser une pénalité depuis la fiche.
- **Rapports** : emprunts, retours, retards, inventaire, adhérents, réservations, livres et catégories populaires ;
  export PDF ou Excel.

Le bibliothécaire **n'a pas accès** : aux paramètres, au personnel, au journal d'activité, aux rapports financiers, à la
création/modification des livres, ni à l'annulation des pénalités.
