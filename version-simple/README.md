# Gestion d'une Bibliothèque — Sujet N°06

**Groupe 10 :** Nabil Elbokhary · Noureddine Achbili · Oussama Kazzi

Mini-projet : React (frontend) + Laravel (API) + MySQL (base de données).

---

## 1. Structure du projet

```
gestion de bibliotique/
├── backend/                                   ← Laravel (l'API)
│   ├── app/Models/Livre.php                   ← modèle de la table "livres"
│   ├── app/Models/Emprunt.php                 ← modèle de la table "emprunts"
│   ├── app/Http/Controllers/LivreController.php
│   ├── app/Http/Controllers/EmpruntController.php
│   ├── database/migrations/..._create_livres_table.php
│   ├── database/migrations/..._create_emprunts_table.php
│   └── routes/api.php                         ← les 6 routes de l'API
├── frontend/                                  ← React (l'interface)
│   └── src/
│       ├── main.jsx                           ← démarre React
│       ├── App.jsx                            ← titre + navigation
│       ├── Livres.jsx                         ← livres
│       ├── Emprunts.jsx                       ← emprunts, retours, pénalités
│       ├── Adherents.jsx                      ← adhérents (ajout, modification, renouvellement)
│       └── App.css                            ← le seul fichier CSS
└── README.md
```

Les autres fichiers de `backend/` et `frontend/` sont créés automatiquement par Laravel et Vite. On ne les a pas modifiés, sauf :
- `backend/.env` : connexion MySQL
- `backend/bootstrap/app.php` : une ligne pour activer `routes/api.php`
- `backend/config/app.php` : fuseau horaire du Maroc

---

## 2. L'API (11 routes)

| Méthode | Adresse                     | Rôle                          |
|---------|-----------------------------|-------------------------------|
| GET     | /api/livres                 | Liste des livres              |
| POST    | /api/livres                 | Ajouter un livre              |
| DELETE  | /api/livres/{id}            | Supprimer un livre            |
| GET     | /api/emprunts               | Liste des emprunts            |
| POST    | /api/emprunts               | Emprunter un livre            |
| PUT     | /api/emprunts/{id}/retour   | Retourner un livre            |
| GET     | /api/adherents              | Liste des adhérents           |
| POST    | /api/adherents              | Ajouter un adhérent           |
| PUT     | /api/adherents/{id}         | Modifier un adhérent          |
| DELETE  | /api/adherents/{id}         | Supprimer un adhérent         |
| PUT     | /api/adherents/{id}/renouveler | Renouveler l'inscription   |

---

## 3. Installation pas à pas (Windows + XAMPP)

### Ce qu'il faut installer
- **XAMPP** (contient PHP et MySQL) : https://www.apachefriends.org
- **Composer** (installe Laravel) : https://getcomposer.org/download → « Composer-Setup.exe », choisir `C:\xampp\php\php.exe`
- **Node.js** (pour React) : https://nodejs.org

Vérifier dans un terminal :
```bash
php -v
composer -V
node -v
```

### Étape 1 — Créer le projet Laravel
```bash
composer create-project laravel/laravel backend
cd backend
```

### Étape 2 — Configurer MySQL dans `.env`
1. Ouvrir XAMPP et cliquer sur **Start** à côté de **MySQL**.
2. Ouvrir http://localhost/phpmyadmin et créer une base nommée `bibliotheque`
   (ou dans un terminal : `C:\xampp\mysql\bin\mysql -u root -e "CREATE DATABASE bibliotheque"`).
3. Dans le fichier `backend/.env`, remplacer les lignes `DB_...` par :
```
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=bibliotheque
DB_USERNAME=root
DB_PASSWORD=
```

### Étape 3 — Créer les modèles, migrations et controllers
```bash
php artisan make:model Livre -m
php artisan make:model Emprunt -m
php artisan make:controller LivreController
php artisan make:controller EmpruntController
```
L'option `-m` crée la migration en même temps que le modèle.
Ensuite, on remplit ces fichiers avec notre code.

Créer aussi le fichier `routes/api.php`, puis ajouter cette ligne dans `bootstrap/app.php`, sous la ligne `web: ...` :
```php
api: __DIR__.'/../routes/api.php',
```
(On n'utilise pas `php artisan install:api`, car cette commande installe Sanctum, dont on n'a pas besoin.)

### Étape 4 — Lancer les migrations (créer les tables)
```bash
php artisan migrate
```
Les tables `livres` et `emprunts` apparaissent dans phpMyAdmin.

### Étape 5 — Créer le projet React avec Vite
Dans le dossier principal (à côté de `backend`) :
```bash
npm create vite@latest frontend -- --template react
cd frontend
npm install
```
Puis remplacer le contenu de `src/` par nos fichiers (`main.jsx`, `App.jsx`, `Livres.jsx`, `Emprunts.jsx`, `App.css`).

### Étape 6 — Connecter React à Laravel
Dans `Livres.jsx` et `Emprunts.jsx`, on a écrit l'adresse de l'API :
```js
const API = 'http://localhost:8000/api'
```
Ensuite on utilise `fetch(API + '/livres')` pour parler à Laravel.

### Étape 7 — CORS
Le navigateur bloque normalement les appels entre deux adresses différentes
(React sur le port 5173, Laravel sur le port 8000). C'est le **CORS**.
**Rien à faire** : Laravel autorise déjà par défaut les appels vers `/api/*`.

### Étape 8 — Lancer les deux serveurs
Il faut **deux terminaux** (et MySQL démarré dans XAMPP).

Terminal 1 (Laravel) :
```bash
cd backend
php artisan serve
```
→ http://localhost:8000

Terminal 2 (React) :
```bash
cd frontend
npm run dev
```
→ ouvrir http://localhost:5173 dans le navigateur.

### Étape 9 — Tester les fonctionnalités
1. **Livres** : ajouter « Le Petit Prince », auteur « Saint-Exupéry », quantité 1 → il apparaît dans le tableau.
2. **Emprunts** : choisir le livre, taper un nom, mettre un retour prévu → cliquer **Emprunter**.
   Retourner sur **Livres** : la quantité est passée à 0.
3. Essayer d'emprunter encore ce livre → message « Ce livre n'est plus disponible ».
4. Cliquer **Retourner** → la date de retour réelle s'affiche, la quantité remonte à 1, la pénalité est 0 DH.
5. **Tester une pénalité** : faire un emprunt avec une date d'emprunt et une date de retour prévue
   **dans le passé** (exemple : il y a 5 jours), puis cliquer **Retourner** → pénalité = 5 × 2 = 10 DH.
6. Laisser le formulaire vide et cliquer **Ajouter** → un message d'erreur s'affiche.

Remettre la base à zéro (efface toutes les données) :
```bash
php artisan migrate:fresh
```

---

## 4. Présentation devant le professeur

**Quel est l'objectif du projet ?**
Gérer une petite bibliothèque : le catalogue de livres, les emprunts, les retours et les pénalités de retard.

**Pourquoi React ?**
Pour faire l'interface. React met à jour l'écran tout seul quand les données changent, sans recharger la page.

**Pourquoi Laravel ?**
Pour le serveur. Laravel reçoit les demandes de React, vérifie les données et parle à la base de données. Il nous évite d'écrire du SQL à la main grâce à Eloquent (`Livre::all()`, `Livre::create()`...).

**À quoi sert MySQL ?**
À stocker les données de façon permanente (les livres et les emprunts), même quand on ferme l'application.

**Qu'est-ce qu'une API ?**
C'est une liste d'adresses (routes) que React peut appeler pour demander ou envoyer des données. Laravel répond en JSON.
Exemple : `GET /api/livres` renvoie la liste des livres.

**Comment fonctionne un emprunt ?**
1. On remplit le formulaire (livre, nom, dates) et on clique **Emprunter**.
2. React envoie les données à Laravel avec `fetch` (méthode POST).
3. Laravel vérifie que le livre existe et qu'il reste au moins 1 exemplaire.
4. Il enregistre l'emprunt et enlève 1 à la quantité du livre.

**Comment fonctionne un retour ?**
1. On clique **Retourner** (méthode PUT).
2. Laravel vérifie que le livre n'est pas déjà rendu.
3. Il enregistre la date d'aujourd'hui comme date de retour réelle.
4. Il calcule la pénalité et ajoute 1 à la quantité du livre.

**Comment est calculée la pénalité ?**
`jours de retard = date de retour réelle − date de retour prévue`
Si le résultat est négatif (rendu en avance), on met 0.
`pénalité = jours de retard × 2 DH`
Exemple : prévu le 16, rendu le 21 → 5 jours × 2 = **10 DH**.

---

## 5. Questions possibles du professeur

1. **À quoi sert `useState` ?**
   À créer une variable dont React surveille la valeur. Quand elle change, l'écran se met à jour.

2. **À quoi sert `useEffect` ?**
   À exécuter du code au premier affichage du composant. Nous l'utilisons pour charger les livres et les emprunts depuis Laravel.

3. **Comment React communique avec Laravel ?**
   Avec `fetch()`. React envoie une requête HTTP à une adresse de l'API et Laravel répond en JSON.

4. **Qu'est-ce qu'une migration ?**
   Un fichier PHP qui décrit une table. `php artisan migrate` crée la table dans MySQL.

5. **Quelle est la relation entre les deux tables ?**
   Un livre a plusieurs emprunts (`hasMany`), un emprunt appartient à un livre (`belongsTo`). Le lien se fait avec la colonne `livre_id`.

6. **Pourquoi `date_retour_reelle` est nullable ?**
   Parce qu'au moment de l'emprunt, le livre n'est pas encore rendu : la date est vide.

7. **Que se passe-t-il si un livre n'a plus d'exemplaire ?**
   Laravel refuse l'emprunt et renvoie le message « Ce livre n'est plus disponible ».

8. **Peut-on retourner deux fois le même livre ?**
   Non. Si `date_retour_reelle` est déjà remplie, Laravel renvoie une erreur, et le bouton « Retourner » disparaît.

9. **Que fait `$fillable` dans le modèle ?**
   Il indique les colonnes qu'on a le droit de remplir avec `create()`. C'est une protection de Laravel.

10. **Quelle est la différence entre GET, POST, PUT et DELETE ?**
    GET = lire, POST = ajouter, PUT = modifier, DELETE = supprimer.
