# 4. Base de données

SGBD : MySQL / MariaDB (XAMPP). Base `bibliotheque`. Toutes les tables sont créées par les migrations Laravel
(`backend/database/migrations`). Les tables de la première version (`livres`, `emprunts`, `adherents`) sont
conservées en lecture ; leurs données ont été reprises dans les nouvelles tables par la migration
`2026_11_30_000006_import_legacy_data`.

## 4.1 MCD (modèle conceptuel)

```mermaid
erDiagram
    ROLE ||--o{ UTILISATEUR : "possède"
    UTILISATEUR ||--o| ADHERENT : "est"
    ADHERENT ||--o{ ABONNEMENT : "souscrit"
    ADHERENT ||--o{ EMPRUNT : "effectue"
    ADHERENT ||--o{ RESERVATION : "demande"
    ADHERENT ||--o{ PENALITE : "doit"
    ADHERENT }o--o{ LIVRE : "favori"
    CATEGORIE ||--o{ LIVRE : "classe"
    EDITEUR |o--o{ LIVRE : "publie"
    AUTEUR }o--o{ LIVRE : "écrit"
    LIVRE ||--o{ EXEMPLAIRE : "existe en"
    EXEMPLAIRE ||--o{ EMPRUNT : "concerne"
    EMPRUNT ||--o{ PROLONGATION : "a"
    EMPRUNT |o--o| PENALITE : "génère"
    PENALITE ||--o{ PAIEMENT : "réglée par"
    LIVRE ||--o{ RESERVATION : "visé par"
    EXEMPLAIRE |o--o{ RESERVATION : "mis de côté pour"
    UTILISATEUR ||--o{ JOURNAL : "trace"
    UTILISATEUR ||--o{ NOTIFICATION : "reçoit"
```

## 4.2 MLD (modèle logique)

Notation : **clé primaire** soulignée par `PK`, clés étrangères `#`.

- **roles** (`PK id`, name UNIQUE, label)
- **users** (`PK id`, #role_id, name, email UNIQUE, phone, password, is_active, theme, email_notifications, last_login_at, email_verified_at, remember_token)
- **members** (`PK id`, #user_id UNIQUE, membership_number UNIQUE, first_name, last_name, phone, address, registered_at, expires_at, status, photo_path)
- **subscriptions** (`PK id`, #member_id, starts_at, ends_at, amount, type, #created_by → users)
- **authors** (`PK id`, name UNIQUE, biography)
- **categories** (`PK id`, name UNIQUE, slug UNIQUE, description)
- **publishers** (`PK id`, name UNIQUE, country)
- **books** (`PK id`, title, isbn UNIQUE, #category_id, #publisher_id, published_at, language, description, cover_path, pages, shelf_location, is_archived)
- **book_author** (`PK (#book_id, #author_id)`)
- **book_copies** (`PK id`, #book_id, inventory_number UNIQUE, barcode UNIQUE, condition, acquired_at, location, status)
- **loans** (`PK id`, #member_id, #book_copy_id, #librarian_id → users, borrowed_at, due_at, returned_at, status, daily_penalty_rate, extensions_count, return_condition, notes, open_copy_id UNIQUE *(colonne calculée)*)
- **loan_extensions** (`PK id`, #loan_id, previous_due_at, new_due_at, status, reason, #requested_by → users)
- **reservations** (`PK id`, #member_id, #book_id, #book_copy_id, status, reserved_at, available_at, pickup_deadline, #processed_by → users, cancel_reason)
- **penalties** (`PK id`, #member_id, #loan_id, type, days_late, amount, paid_amount, status, cancel_reason, #cancelled_by → users)
- **payments** (`PK id`, #penalty_id, amount, method, reference UNIQUE, #received_by → users, paid_at)
- **favorites** (`PK id`, #member_id, #book_id, UNIQUE(member_id, book_id))
- **notifications** (`PK id` UUID, type, notifiable_type, notifiable_id, data, read_at) — format standard Laravel
- **activity_logs** (`PK id`, #user_id, action, subject_type, subject_id, description, properties JSON, ip_address, created_at)
- **settings** (`PK id`, key UNIQUE, value)

## 4.3 Règles d'intégrité

| Règle | Mise en œuvre |
|---|---|
| Un exemplaire n'a qu'un seul emprunt ouvert | colonne calculée `open_copy_id = CASE WHEN status IN ('en_cours','en_retard') THEN book_copy_id END` + index UNIQUE |
| On ne supprime pas un livre, un exemplaire ou un adhérent qui a un historique | clés étrangères `RESTRICT` + contrôles dans les contrôleurs (archivage / suspension à la place) |
| Supprimer un livre supprime ses liens auteurs, réservations et favoris | `CASCADE` sur `book_author`, `reservations`, `favorites` |
| Un utilisateur supprimé ne casse pas l'historique | `SET NULL` sur `librarian_id`, `received_by`, `processed_by`, `cancelled_by`, `activity_logs.user_id` |
| Montants exacts | `DECIMAL(10,2)` (`DECIMAL(8,2)` pour le taux journalier) |
| Statuts contrôlés | colonnes `ENUM` |

## 4.4 Index

`books(title)`, `books(is_archived, created_at)`, `book_copies(book_id, status)`, `loans(status, due_at)`,
`loans(borrowed_at)`, `loans(returned_at)`, `reservations(book_id, status, reserved_at)` (file d'attente),
`reservations(member_id, status)`, `penalties(member_id, status)`, `payments(paid_at)`, `members(last_name, first_name)`,
`members(expires_at)`, `activity_logs(subject_type, subject_id)`, `activity_logs(created_at)`, `activity_logs(action)`.

## 4.5 Dictionnaire de données (tables principales)

### books
| Colonne | Type | Contraintes | Description |
|---|---|---|---|
| id | BIGINT | PK | Identifiant |
| title | VARCHAR(255) | NOT NULL, index | Titre |
| isbn | VARCHAR(17) | UNIQUE | ISBN-10 ou ISBN-13 normalisé (chiffres uniquement) |
| category_id | BIGINT | FK categories, RESTRICT | Catégorie |
| publisher_id | BIGINT | FK publishers, SET NULL, nullable | Éditeur |
| published_at | DATE | nullable | Date de publication |
| language | VARCHAR(30) | défaut « Français » | Langue |
| description | TEXT | nullable | Résumé |
| cover_path | VARCHAR(255) | nullable | Chemin de la couverture (disque public) |
| pages | INT UNSIGNED | nullable | Nombre de pages |
| shelf_location | VARCHAR(50) | nullable | Emplacement en rayon |
| is_archived | BOOLEAN | défaut 0 | Retiré du catalogue public |

### book_copies
| Colonne | Type | Contraintes | Description |
|---|---|---|---|
| inventory_number | VARCHAR(40) | UNIQUE | N° d'inventaire (ex. INV-2026-000123) |
| barcode | VARCHAR(64) | UNIQUE | Code-barres / contenu du QR code (ex. BH00000123) |
| condition | ENUM | neuf, bon, moyen, abime | État physique |
| acquired_at | DATE | nullable | Date d'acquisition |
| location | VARCHAR(50) | nullable | Emplacement physique |
| status | ENUM | disponible, emprunte, reserve, maintenance, perdu, archive | Statut courant |

### members
| Colonne | Type | Contraintes | Description |
|---|---|---|---|
| user_id | BIGINT | FK users UNIQUE, RESTRICT | Compte de connexion |
| membership_number | VARCHAR(20) | UNIQUE | N° d'adhérent (BH-000042), encodé dans le QR code de la carte |
| first_name / last_name | VARCHAR(80) | NOT NULL | Identité |
| phone / address | VARCHAR | nullable | Coordonnées |
| registered_at | DATE | NOT NULL | Date d'inscription |
| expires_at | DATE | index | Fin de validité de l'adhésion |
| status | ENUM | actif, suspendu | État du compte |
| photo_path | VARCHAR | nullable | Photo de la carte |

### loans
| Colonne | Type | Contraintes | Description |
|---|---|---|---|
| member_id | BIGINT | FK, RESTRICT | Emprunteur |
| book_copy_id | BIGINT | FK, RESTRICT | Exemplaire emprunté |
| librarian_id | BIGINT | FK users, SET NULL | Agent qui a enregistré l'emprunt |
| borrowed_at / due_at / returned_at | DATE | returned_at nullable | Dates d'emprunt, de retour prévue et réelle |
| status | ENUM | en_cours, en_retard, retourne, perdu | Statut |
| daily_penalty_rate | DECIMAL(8,2) | NOT NULL | Taux appliqué, mémorisé à l'emprunt |
| extensions_count | TINYINT | défaut 0 | Prolongations accordées |
| return_condition | ENUM | nullable | État constaté au retour |
| open_copy_id | BIGINT | calculée, UNIQUE | Garantit un seul emprunt ouvert par exemplaire |

### reservations
| Colonne | Type | Description |
|---|---|---|
| status | ENUM | en_attente, confirmee, disponible, annulee, expiree, terminee |
| reserved_at | TIMESTAMP | Ordre de la file d'attente |
| book_copy_id | BIGINT nullable | Exemplaire mis de côté (statut « disponible ») |
| available_at / pickup_deadline | TIMESTAMP / DATE | Date de mise à disposition et date limite de retrait |
| cancel_reason | VARCHAR nullable | Motif d'annulation |

### penalties / payments
| Table.Colonne | Type | Description |
|---|---|---|
| penalties.type | ENUM | retard, perte, degradation |
| penalties.days_late | INT | Jours de retard |
| penalties.amount / paid_amount | DECIMAL(10,2) | Montant dû / déjà payé |
| penalties.status | ENUM | impayee, partielle, payee, annulee |
| penalties.cancel_reason / cancelled_by | VARCHAR / FK users | Annulation motivée (administrateur) |
| payments.amount | DECIMAL(10,2) | Montant encaissé |
| payments.method | ENUM | especes, carte, virement |
| payments.reference | VARCHAR(30) UNIQUE | Référence du reçu (PAY-AAAAMMJJ-XXXXXX) |

### settings
Paires clé / valeur. Clés : `library_name`, `logo_path`, `contact_email`, `contact_phone`, `contact_address`,
`opening_hours`, `about_text`, `loan_duration_days`, `max_active_loans`, `max_extensions`, `extension_days`,
`daily_penalty_rate`, `max_unpaid_penalties`, `lost_book_fee`, `reservation_pickup_days`, `membership_duration_months`,
`membership_fee`, `email_notifications_enabled`, `reminder_days_before_due`, `currency`, `default_theme`.
Les valeurs par défaut sont définies dans `App\Support\Settings::DEFAULTS` ; une ligne en base remplace la valeur par défaut.
