# Démonstration en ligne (temporaire)

Pour la présentation du projet, le site https://dar-lektab.vercel.app fonctionne en **mode démonstration** :

| Élément | Mode démonstration (actuel) | Mode normal |
|---|---|---|
| Base de données utilisée par l'API | `dar_lektab_demo` (copie complète de la base locale) | `dar_lektab` (catalogue + administrateur privé) |
| Encadré « Comptes de démonstration » sur `/connexion` | affiché (`VITE_DEMO_ACCOUNTS=true`) | masqué |
| Comptes disponibles | 5 comptes de démo + administrateur privé | administrateur privé seulement |

Comptes de démonstration (mêmes identifiants qu'en local) :

| Rôle | E-mail | Mot de passe |
|---|---|---|
| Administrateur | admin@bibliohub.ma | Admin@2026 |
| Bibliothécaire | bibliothecaire1@bibliohub.ma (aussi 2 et 3) | Biblio@2026 |
| Adhérent | adherent@bibliohub.ma | Adherent@2026 |

> ⚠️ Ces mots de passe sont publics : n'importe quel visiteur peut se connecter comme administrateur.
> Le mode démonstration doit rester **temporaire**. Toutes les modifications faites pendant la démo restent
> dans `dar_lektab_demo` ; la base réelle `dar_lektab` n'est jamais modifiée.

## Nettoyage après la présentation

Depuis la racine du projet, avec le CLI Vercel connecté (`npx vercel login`).

**1. Revenir à la base réelle (API)**

```bash
cd backend
printf 'dar_lektab' | npx vercel env update DB_DATABASE production --yes
npx vercel deploy --prod --yes
```

**2. Masquer l'encadré des comptes de démonstration (site)**

```bash
cd ../frontend
npx vercel env rm VITE_DEMO_ACCOUNTS production --yes
npx vercel deploy --prod --yes
```

**3. Vérifier**

- `/connexion` n'affiche plus l'encadré « Comptes de démonstration » ;
- `admin@bibliohub.ma` / `Admin@2026` est refusé ;
- l'administrateur privé (`admin@dar-lektab.ma`) se connecte toujours.

**4. (Facultatif) Supprimer la base de démonstration**

Dans la console TiDB Cloud → `dar-lektab-db` → *SQL Editor* :

```sql
DROP DATABASE dar_lektab_demo;
```

À ne faire qu'après l'étape 1 (sinon le site en ligne ne fonctionne plus). Garder la base permet de relancer une
démonstration plus tard : il suffit de refaire les étapes 1 et 2 avec `dar_lektab_demo` et `VITE_DEMO_ACCOUNTS=true`.
