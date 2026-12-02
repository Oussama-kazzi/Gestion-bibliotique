# 1. Cahier des charges — Dar Lektab

## 1.1 Contexte

Projet universitaire « Gestion d'une bibliothèque » (Sujet n° 06). La première version (React + Laravel + MySQL) gérait
seulement une liste de livres, des emprunts saisis à la main et des adhérents simples. Elle a été transformée en une
application complète, nommée provisoirement **Dar Lektab** (nom modifiable dans les paramètres).

## 1.2 Objectifs

- Informatiser le catalogue (livres et exemplaires physiques), les adhérents et toute la circulation des documents
  (emprunts, retours, prolongations, réservations, pénalités).
- Offrir un site public (catalogue, recherche, réservation en ligne) et trois espaces selon le rôle.
- Fournir des statistiques et des rapports fiables pour piloter la bibliothèque.
- Garantir la sécurité des données personnelles et la traçabilité des opérations financières.

## 1.3 Acteurs

| Acteur | Description |
|---|---|
| Visiteur | Consulte le site public et le catalogue, peut s'inscrire. |
| Adhérent | Membre inscrit : réserve, consulte ses emprunts, pénalités, favoris, carte numérique. |
| Bibliothécaire | Agent d'accueil : inscriptions, emprunts, retours, réservations, encaissements. |
| Administrateur | Responsable : catalogue, personnel, paramètres, statistiques, rapports, journal d'audit. |
| Système (planificateur) | Tâches automatiques quotidiennes : retards, rappels, expiration des réservations. |

## 1.4 Périmètre fonctionnel

1. Site public : accueil, catalogue, fiche livre, nouveautés, populaires, catégories, à propos, contact,
   connexion, inscription, mot de passe oublié, réinitialisation.
2. Authentification et contrôle d'accès par rôle (RBAC), vérifié côté serveur.
3. Gestion des livres, auteurs, catégories, éditeurs et exemplaires (import / export CSV, archivage, couverture).
4. Gestion des adhérents et des abonnements (inscription, renouvellement, suspension, carte avec QR code).
5. Emprunts, retours, pertes, prolongations, avec reçus imprimables.
6. Pénalités automatiques, paiements partiels, annulation motivée, historique.
7. Réservations avec file d'attente chronologique et délai de retrait.
8. Notifications dans l'application (et par e-mail si activé).
9. Tableaux de bord (administrateur, bibliothécaire, adhérent) et rapports PDF / Excel.
10. Paramètres centralisés, journal d'activité.

## 1.5 Règles de gestion (valeurs par défaut, modifiables)

| Règle | Valeur |
|---|---|
| Durée d'un emprunt | 14 jours |
| Emprunts simultanés maximum | 3 |
| Pénalité de retard | 5 MAD par jour |
| Prolongations maximum | 1 (de 7 jours) |
| Pénalités impayées au-delà desquelles l'emprunt est bloqué | 50 MAD |
| Frais pour un livre perdu | 200 MAD |
| Délai de retrait d'une réservation | 3 jours |
| Durée d'adhésion | 12 mois (100 MAD) |

**Formule** : jours de retard = max(0, date de retour réelle − date de retour prévue) ;
pénalité = jours de retard × taux journalier. Le taux est **mémorisé à la création de l'emprunt** : une modification
ultérieure du paramètre ne change pas les emprunts déjà en cours.

## 1.6 Contraintes

- Technologies : React + TypeScript, Tailwind CSS, Laravel (API REST), MySQL, Laravel Sanctum, Lucide, Recharts, OpenAPI.
- Interface entièrement en français, dates au format français, montants en dirhams (MAD).
- Aucun service payant. E-mails écrits dans le journal Laravel en développement.
- Application responsive (téléphone → écran 27 pouces), modes clair et sombre, accessible au clavier.
