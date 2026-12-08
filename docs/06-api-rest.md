# 6. API REST

La documentation complète et interactive (Swagger UI) est disponible sur **http://localhost:8000/api/docs**
(fichier source : `backend/public/openapi.yaml`). La liste exacte des routes s'obtient avec :

```bash
cd backend
php artisan route:list --path=api
```

## 6.1 Conventions

- Préfixe `/api`, échanges en JSON (`Accept: application/json`).
- Authentification : cookie de session Sanctum. Avant un `POST`/`PUT`/`DELETE`, appeler `GET /sanctum/csrf-cookie`
  puis envoyer l'en-tête `X-XSRF-TOKEN` (valeur du cookie `XSRF-TOKEN`).
- Listes paginées : `{ data: [...], current_page, last_page, per_page, total, from, to }`.
- Erreurs : `401` non connecté, `403` rôle insuffisant, `404` introuvable, `422` validation
  (`{ message, errors: { champ: ["message en français"] } }`), `429` trop de requêtes.

## 6.2 Résumé des routes

| Groupe | Accès | Routes principales |
|---|---|---|
| Public | tous | `GET /settings/public`, `/home`, `/categories`, `/authors`, `/publishers`, `/languages`, `/catalog`, `/catalog/{id}` |
| Authentification | visiteur | `POST /login`, `/register`, `/registration-status`, `/forgot-password`, `/reset-password` |
| Compte | connecté | `GET /user`, `POST /logout`, `PUT /profile`, `/profile/password`, `/profile/preferences`, `POST /profile/photo`, `GET /notifications`, `/notifications/unread-count`, `POST /notifications/read-all`, `/notifications/{id}/read` |
| Espace adhérent | `adherent` | `GET /me/dashboard`, `/me/loans`, `POST /me/loans/{id}/extend`, `GET|POST /me/reservations`, `POST /me/reservations/{id}/cancel`, `GET /me/penalties`, `/me/favorites`, `POST /me/favorites/{book}`, `GET /me/card` |
| Personnel | `admin`, `bibliothecaire` | `GET /staff/dashboard`, adhérents (`/staff/members…`), livres en lecture (`/staff/books…`, `/staff/copies/lookup`), emprunts (`/staff/loans…`), réservations, pénalités, reçus, rapports |
| Administration | `admin` | `GET /admin/dashboard`, écriture des livres et exemplaires, import CSV, référentiels, suppression d'adhérent, abonnements, personnel, paramètres, logo, journal d'activité |

## 6.3 Exemple : enregistrer un emprunt

```http
POST /api/staff/loans
Content-Type: application/json
X-XSRF-TOKEN: …

{ "member_id": 12, "book_copy_id": 87 }
```

Réponse `201` :

```json
{
  "message": "Emprunt enregistré. Retour prévu le 14/12/2026.",
  "loan": { "id": 1570, "status": "en_cours", "borrowed_at": "2026-11-30", "due_at": "2026-12-14", "daily_penalty_rate": "5.00" }
}
```

Réponse `422` si l'adhérent ne peut pas emprunter :

```json
{ "message": "Limite atteinte : 3 emprunt(s) en cours sur 3 autorisé(s).", "errors": { "member_id": ["Limite atteinte : 3 emprunt(s) en cours sur 3 autorisé(s)."] } }
```
