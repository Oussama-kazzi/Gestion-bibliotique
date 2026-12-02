# 3. Conception UML

Les diagrammes sont écrits en Mermaid (affichés directement par GitHub, GitLab ou VS Code avec l'extension Mermaid).

## 3.1 Diagramme de cas d'utilisation

```mermaid
flowchart LR
    V([Visiteur])
    A([Adhérent])
    B([Bibliothécaire])
    D([Administrateur])
    S([Système / planificateur])

    subgraph Public
        UC1(Consulter le catalogue)
        UC2(S'inscrire)
        UC3(Se connecter)
    end
    subgraph Espace adhérent
        UC4(Réserver un livre)
        UC5(Consulter ses emprunts / pénalités)
        UC6(Demander une prolongation)
        UC7(Gérer ses favoris)
        UC8(Afficher sa carte numérique)
    end
    subgraph Circulation
        UC9(Inscrire / renouveler un adhérent)
        UC10(Enregistrer un emprunt)
        UC11(Enregistrer un retour)
        UC12(Valider une réservation)
        UC13(Encaisser une pénalité)
        UC14(Scanner un code-barres)
    end
    subgraph Administration
        UC15(Gérer le catalogue et les exemplaires)
        UC16(Gérer le personnel)
        UC17(Configurer les paramètres)
        UC18(Consulter statistiques et rapports)
        UC19(Annuler une pénalité)
        UC20(Consulter le journal d'activité)
    end
    UC21(Marquer les retards / envoyer les rappels / expirer les réservations)

    V --> UC1 & UC2 & UC3
    A --> UC1 & UC4 & UC5 & UC6 & UC7 & UC8
    B --> UC9 & UC10 & UC11 & UC12 & UC13 & UC14 & UC18
    D --> UC9 & UC10 & UC11 & UC12 & UC13 & UC15 & UC16 & UC17 & UC18 & UC19 & UC20
    S --> UC21
    UC10 -. include .-> UC14
    UC11 -. include .-> UC14
```

## 3.2 Diagramme de classes (modèles Eloquent et services)

```mermaid
classDiagram
    class User { +id; +name; +email; +password (haché); +is_active; +theme; +hasRole(); +isStaff() }
    class Role { +id; +name; +label }
    class Member { +membership_number; +first_name; +last_name; +registered_at; +expires_at; +status; +is_valid(); +unpaidPenaltiesTotal() }
    class Subscription { +starts_at; +ends_at; +amount; +type }
    class Book { +title; +isbn; +published_at; +language; +is_archived; +cover_path }
    class Author { +name; +biography }
    class Category { +name; +slug }
    class Publisher { +name; +country }
    class BookCopy { +inventory_number; +barcode; +condition; +status }
    class Loan { +borrowed_at; +due_at; +returned_at; +status; +daily_penalty_rate; +extensions_count; +days_late(); +estimated_penalty() }
    class LoanExtension { +previous_due_at; +new_due_at; +status; +reason }
    class Reservation { +status; +reserved_at; +pickup_deadline }
    class Penalty { +type; +days_late; +amount; +paid_amount; +status; +remaining_amount() }
    class Payment { +amount; +method; +reference; +paid_at }
    class ActivityLog { +action; +description; +ip_address; +record() }
    class Setting { +key; +value }
    class LoanService { +eligibilityProblems(); +borrow(); +return(); +markLost(); +extend() }
    class ReservationService { +reserve(); +confirm(); +cancel(); +assignNextCopy(); +expireOverdue() }
    class PenaltyService { +pay(); +cancel() }
    class MemberService { +register(); +renew() }

    Role "1" -- "*" User
    User "1" -- "0..1" Member
    Member "1" -- "*" Subscription
    Member "1" -- "*" Loan
    Member "1" -- "*" Reservation
    Member "1" -- "*" Penalty
    Member "*" -- "*" Book : favoris
    Book "*" -- "*" Author
    Category "1" -- "*" Book
    Publisher "0..1" -- "*" Book
    Book "1" -- "*" BookCopy
    BookCopy "1" -- "*" Loan
    Loan "1" -- "*" LoanExtension
    Loan "1" -- "0..1" Penalty
    Penalty "1" -- "*" Payment
    Book "1" -- "*" Reservation
    Reservation "*" -- "0..1" BookCopy : exemplaire mis de côté
    User "1" -- "*" ActivityLog
    LoanService ..> Loan
    ReservationService ..> Reservation
    PenaltyService ..> Payment
    MemberService ..> Member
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
    S->>DB: BEGIN ; SELECT exemplaire FOR UPDATE
    alt exemplaire disponible (ou réservé pour cet adhérent)
        S->>DB: INSERT loan (due_at = aujourd'hui + 14 j, taux mémorisé)
        S->>DB: UPDATE exemplaire → emprunté ; réservation → terminée
        S->>DB: COMMIT ; INSERT activity_log ; notification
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
    S->>DB: BEGIN ; SELECT emprunt FOR UPDATE
    alt emprunt déjà clôturé
        S-->>API: 422 « retour déjà enregistré »
    else emprunt ouvert
        S->>DB: returned_at = aujourd'hui, statut = retourné
        S->>S: jours = max(0, retour − prévu) ; pénalité = jours × taux mémorisé
        opt jours > 0
            S->>DB: INSERT penalty (impayée)
        end
        S->>DB: exemplaire → disponible (ou maintenance), état mis à jour ; COMMIT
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
    RS->>DB: verrou adhérent ; pas de doublon actif, pas déjà emprunté, max 5
    RS->>DB: INSERT reservation (en_attente)
    B->>RS: POST /staff/reservations/{id}/confirm
    RS->>DB: statut → confirmée
    RS->>RS: assignNextCopy()
    alt un exemplaire est libre
        RS->>DB: exemplaire → réservé ; réservation → disponible, retrait avant J+3
        RS-->>A: notification « Votre livre est disponible »
    else tous empruntés
        Note over RS,DB: la réservation attend dans la file (ordre de reserved_at)
    end
    alt l'adhérent vient chercher le livre
        B->>DB: emprunt de l'exemplaire réservé → réservation terminée
    else délai dépassé
        P->>RS: expireOverdue()
        RS->>DB: réservation → expirée ; exemplaire → suivant de la file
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
