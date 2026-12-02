# 3. Conception UML

Les diagrammes sont écrits en Mermaid (affichés directement par GitHub, GitLab ou VS Code avec l'extension Mermaid).

## 3.1 Diagrammes de cas d'utilisation

Mermaid n'a pas de type « cas d'utilisation » : on utilise un organigramme. Les acteurs sont à gauche, les cas
d'utilisation (ovales) à droite, dans le cadre du système. Pour rester lisible, le diagramme est découpé en trois
parties. Généralisations entre acteurs :

- l'**adhérent** hérite des cas du **visiteur** (il peut toujours consulter le catalogue) ;
- l'**administrateur** hérite des cas du **bibliothécaire** (mêmes pages de circulation sous `/admin`).

### 3.1.1 Site public et espace adhérent

```mermaid
flowchart LR
    V["👤 Visiteur"]
    A["👤 Adhérent"]
    A -. «hérite» .-> V

    subgraph SYS1["Site public et espace adhérent"]
        direction TB
        UC1([Consulter le catalogue et les fiches livres])
        UC2([Rechercher, filtrer, trier les livres])
        UC3([S'inscrire])
        UC4([Se connecter])
        UC5([Réinitialiser son mot de passe])
        UC6([Réserver un livre])
        UC7([Annuler une réservation])
        UC8([Consulter ses emprunts])
        UC9([Demander une prolongation])
        UC10([Consulter ses pénalités])
        UC11([Gérer ses favoris])
        UC12([Afficher sa carte avec QR code])
        UC13([Gérer son profil et ses notifications])
    end

    V --- UC1 & UC2 & UC3 & UC4 & UC5
    A --- UC6 & UC7 & UC8 & UC9 & UC10 & UC11 & UC12 & UC13
    UC6 -. «include» .-> UC4
    UC9 -. «extend» .-> UC8
```

### 3.1.2 Circulation (bibliothécaire)

```mermaid
flowchart LR
    B["👤 Bibliothécaire"]
    D["👤 Administrateur"]
    D -. «hérite» .-> B

    subgraph SYS2["Circulation"]
        direction TB
        UC14([Inscrire un adhérent au guichet])
        UC15([Renouveler / suspendre un adhérent])
        UC16([Enregistrer un emprunt])
        UC19([Enregistrer un retour])
        UC20([Déclarer un exemplaire perdu])
        UC21([Valider / annuler une réservation])
        UC22([Encaisser une pénalité])
        UC24([Consulter les rapports])
        UC17([Vérifier l'éligibilité de l'adhérent])
        UC23([Imprimer un reçu])
        UC18([Scanner un code-barres])
    end

    B --- UC14 & UC15 & UC16 & UC19 & UC20 & UC21 & UC22 & UC24
    UC16 -. «include» .-> UC17
    UC16 -. «include» .-> UC23
    UC22 -. «include» .-> UC23
    UC18 -. «extend» .-> UC16
    UC18 -. «extend» .-> UC19
```

### 3.1.3 Administration et tâches automatiques

```mermaid
flowchart LR
    D["👤 Administrateur"]
    S["⏱ Système<br/>(tâche quotidienne 00:05)"]

    subgraph SYS3["Administration"]
        direction TB
        UC25([Gérer les livres et les exemplaires])
        UC26([Importer des livres])
        UC27([Gérer auteurs, catégories, éditeurs])
        UC28([Gérer les abonnements])
        UC29([Gérer le personnel])
        UC30([Configurer la bibliothèque])
        UC31([Annuler une pénalité avec motif])
        UC32([Consulter le journal d'activité])
        UC33([Exporter les rapports PDF / Excel])
        UC34([Marquer les retards])
        UC35([Envoyer les rappels d'échéance])
        UC36([Expirer les réservations non retirées])
        UC37([Prévenir les adhésions qui expirent sous 7 jours])
    end

    D --- UC25 & UC26 & UC27 & UC28 & UC29 & UC30 & UC31 & UC32 & UC33
    S --- UC34 & UC35 & UC36 & UC37
    UC26 -. «extend» .-> UC25
```

## 3.2 Diagramme de classes

### Modèles (Eloquent) et énumérations

Chaque classe correspond à un modèle de `backend/app/Models` et à une table de la base. Les losanges pleins
(composition) indiquent qu'un élément n'existe pas sans son parent : un exemplaire appartient à un livre, une
prolongation à un emprunt, un paiement à une pénalité.

```mermaid
classDiagram
    direction TB

    class Role {
        +int id
        +string name
        +string label
    }
    class User {
        +int id
        +string name
        +string email
        +string phone
        -string password
        +bool is_active
        +bool email_notifications
        +datetime last_login_at
        +hasRole(roles) bool
        +isStaff() bool
    }
    class Member {
        +int id
        +string membership_number
        +string first_name
        +string last_name
        +string phone
        +string address
        +date registered_at
        +date expires_at
        +MemberStatus status
        +string photo_path
        +fullName() string
        +isValid() bool
        +unpaidPenaltiesTotal() float
    }
    class Subscription {
        +date starts_at
        +date ends_at
        +decimal amount
        +string type
    }
    class Category {
        +string name
        +string slug
        +string description
    }
    class Publisher {
        +string name
        +string country
    }
    class Author {
        +string name
        +string biography
    }
    class Book {
        +int id
        +string title
        +string isbn
        +date published_at
        +string language
        +string description
        +int pages
        +string shelf_location
        +string cover_path
        +bool is_archived
        +coverUrl() string
    }
    class BookCopy {
        +string inventory_number
        +string barcode
        +string condition
        +date acquired_at
        +string location
        +CopyStatus status
    }
    class Loan {
        +datetime borrowed_at
        +date due_at
        +datetime returned_at
        +LoanStatus status
        +decimal daily_penalty_rate
        +int extensions_count
        +string return_condition
        +isOpen() bool
        +daysLate() int
        +estimatedPenalty() decimal
    }
    class LoanExtension {
        +date previous_due_at
        +date new_due_at
        +string status
        +string reason
    }
    class Reservation {
        +ReservationStatus status
        +datetime reserved_at
        +datetime available_at
        +datetime pickup_deadline
        +string cancel_reason
    }
    class Penalty {
        +string type
        +int days_late
        +decimal amount
        +decimal paid_amount
        +PenaltyStatus status
        +string cancel_reason
        +remainingAmount() decimal
    }
    class Payment {
        +decimal amount
        +string method
        +string reference
        +datetime paid_at
    }
    class ActivityLog {
        +string action
        +string description
        +json properties
        +string ip_address
        +record(action, description, subject)$ ActivityLog
    }
    class Setting {
        +string key
        +string value
    }

    class MemberStatus {
        <<enumeration>>
        actif
        suspendu
    }
    class CopyStatus {
        <<enumeration>>
        disponible
        emprunte
        reserve
        maintenance
        perdu
        archive
    }
    class LoanStatus {
        <<enumeration>>
        en_cours
        en_retard
        retourne
        perdu
    }
    class ReservationStatus {
        <<enumeration>>
        en_attente
        confirmee
        disponible
        annulee
        expiree
        terminee
    }
    class PenaltyStatus {
        <<enumeration>>
        impayee
        partielle
        payee
        annulee
    }

    Role "1" -- "*" User : attribue
    User "1" -- "0..1" Member : compte de
    Member "1" *-- "*" Subscription
    Member "1" -- "*" Loan : emprunte
    Member "1" -- "*" Reservation : réserve
    Member "1" -- "*" Penalty : doit
    Member "*" -- "*" Book : favoris
    Category "1" -- "*" Book : classe
    Publisher "0..1" -- "*" Book : publie
    Author "*" -- "*" Book : écrit
    Book "1" *-- "*" BookCopy : exemplaires
    BookCopy "1" -- "*" Loan : prêté par
    User "1" -- "*" Loan : enregistre
    Loan "1" *-- "*" LoanExtension : prolongations
    Loan "1" -- "0..1" Penalty : génère
    Penalty "1" *-- "*" Payment : réglée par
    User "1" -- "*" Payment : encaisse
    Book "1" -- "*" Reservation : demandé dans
    Reservation "*" -- "0..1" BookCopy : exemplaire mis de côté
    User "0..1" -- "*" ActivityLog : auteur

    Member ..> MemberStatus
    BookCopy ..> CopyStatus
    Loan ..> LoanStatus
    Reservation ..> ReservationStatus
    Penalty ..> PenaltyStatus
```

### Services métier

Les règles de gestion (éligibilité, calcul des pénalités, file d'attente des réservations…) sont dans
`backend/app/Services` : les contrôleurs ne font qu'appeler ces services.

```mermaid
classDiagram
    direction LR

    class MemberService {
        +register(data, password, createdBy) Member
        +renew(member, by, months) Member
    }
    class LoanService {
        +eligibilityProblems(member) array
        +borrow(member, copyId, librarian) Loan
        +return(loan, condition, toMaintenance, librarian) Loan
        +markLost(loan) Loan
        +extend(loan, requestedBy) LoanExtension
    }
    class ReservationService {
        +reserve(member, book) Reservation
        +confirm(reservation, by) Reservation
        +cancel(reservation, by, reason) Reservation
        +assignNextCopy(bookId) void
        +expireOverdue() int
        +queuePosition(reservation) int
    }
    class PenaltyService {
        +pay(penalty, amount, method, by) Payment
        +cancel(penalty, reason, by) Penalty
    }

    MemberService ..> Member : crée / renouvelle
    MemberService ..> Subscription : crée
    LoanService ..> Loan : crée / clôture
    LoanService ..> BookCopy : change le statut
    LoanService ..> Penalty : crée (retard, perte)
    LoanService ..> LoanExtension : crée
    LoanService ..> ReservationService : libère l'exemplaire
    ReservationService ..> Reservation : gère la file
    ReservationService ..> BookCopy : met de côté
    PenaltyService ..> Payment : enregistre
    PenaltyService ..> Penalty : met à jour
```

## 3.3 Diagramme de séquence — emprunt

```mermaid
sequenceDiagram
    actor B as Bibliothécaire
    participant R as React (Nouvel emprunt)
    participant API as LoanController
    participant S as LoanService
    participant DB as MySQL
    B->>R: Choisit l'adhérent
    R->>API: GET /staff/members/{id}/eligibility
    API->>S: eligibilityProblems(adhérent)
    S->>DB: adhésion, emprunts ouverts, retards, pénalités impayées
    API-->>R: liste des problèmes (vide = OK)
    B->>R: Scanne le code-barres
    R->>API: GET /staff/copies/lookup?code=…
    B->>R: Confirme l'emprunt
    R->>API: POST /staff/loans {member_id, book_copy_id}
    API->>S: borrow()
    S->>DB: BEGIN, SELECT exemplaire FOR UPDATE
    alt exemplaire disponible (ou réservé pour cet adhérent)
        S->>DB: INSERT loan (due_at = aujourd'hui + 14 j, taux mémorisé)
        S->>DB: UPDATE exemplaire → emprunté, réservation → terminée
        S->>DB: COMMIT, INSERT activity_log, notification
        API-->>R: 201 + emprunt
        R-->>B: Reçu imprimable
    else indisponible / limite / adhésion expirée
        S->>DB: ROLLBACK
        API-->>R: 422 + message en français
    end
```

## 3.4 Diagramme de séquence — retour

```mermaid
sequenceDiagram
    actor B as Bibliothécaire
    participant API as LoanController
    participant S as LoanService
    participant RS as ReservationService
    participant DB as MySQL
    B->>API: POST /staff/loans/{id}/return {condition, maintenance}
    API->>S: return()
    S->>DB: BEGIN, SELECT emprunt FOR UPDATE
    alt emprunt déjà clôturé
        S-->>API: 422 « retour déjà enregistré »
    else emprunt ouvert
        S->>DB: returned_at = aujourd'hui, statut = retourné
        S->>S: jours = max(0, retour − prévu), pénalité = jours × taux mémorisé
        opt jours > 0
            S->>DB: INSERT penalty (impayée)
        end
        S->>DB: exemplaire → disponible (ou maintenance), état mis à jour, COMMIT
        S->>RS: assignNextCopy(livre)
        RS->>DB: 1re réservation confirmée (ordre chronologique) → disponible, exemplaire → réservé
        RS-->>B: notification « Votre livre est disponible » à l'adhérent suivant
        API-->>B: 200 + pénalité éventuelle + lien du reçu
    end
```

## 3.5 Diagramme de séquence — réservation

```mermaid
sequenceDiagram
    actor A as Adhérent
    actor B as Bibliothécaire
    participant RS as ReservationService
    participant DB as MySQL
    participant P as Planificateur (quotidien)
    A->>RS: POST /me/reservations {book_id}
    RS->>DB: verrou adhérent, pas de doublon actif, pas déjà emprunté, max 5
    RS->>DB: INSERT reservation (en_attente)
    B->>RS: POST /staff/reservations/{id}/confirm
    RS->>DB: statut → confirmée
    RS->>RS: assignNextCopy()
    alt un exemplaire est libre
        RS->>DB: exemplaire → réservé, réservation → disponible, retrait avant J+3
        RS-->>A: notification « Votre livre est disponible »
    else tous empruntés
        Note over RS,DB: la réservation attend dans la file (ordre de reserved_at)
    end
    alt l'adhérent vient chercher le livre
        B->>DB: emprunt de l'exemplaire réservé → réservation terminée
    else délai dépassé
        P->>RS: expireOverdue()
        RS->>DB: réservation → expirée, exemplaire → suivant de la file
        RS-->>A: notification « Réservation expirée »
    end
```

## 3.6 Diagramme d'états — exemplaire

```mermaid
stateDiagram-v2
    [*] --> Disponible
    Disponible --> Emprunté : emprunt
    Disponible --> Réservé : mis de côté pour une réservation
    Réservé --> Emprunté : retrait par l'adhérent
    Réservé --> Disponible : réservation annulée / expirée
    Emprunté --> Disponible : retour
    Emprunté --> EnMaintenance : retour abîmé
    Emprunté --> Perdu : déclaré perdu
    EnMaintenance --> Disponible : réparé
    Disponible --> Archivé
    Perdu --> [*]
    Archivé --> [*]
```
