# Assistant virtuel Dar Lektab

L'assistant répond en langage naturel aux questions des visiteurs et des adhérents sur les **livres** (existence, disponibilité, exemplaires, emplacement, auteurs, catégories) et sur le **fonctionnement de la bibliothèque** (adhésion, emprunts, réservations, pénalités, horaires, adresse).

Il est **connecté au catalogue réel** : chaque réponse est construite à partir de la base de données au moment de la question. Il n'invente ni livre, ni disponibilité, ni tarif.

---

## 1. Fonctionnement

| Où ? | Comment ? |
|---|---|
| Site public (toutes les pages) | Bouton rond vert en bas à droite |
| Espace adhérent | Même bouton ; les cartes de livres ouvrent la fiche dans l'espace adhérent |
| Espace du personnel | Pas d'assistant (le personnel a déjà les outils de gestion) |

Le panneau contient :
- un message de bienvenue ;
- des suggestions de questions ;
- l'historique de la conversation, conservé pendant la session de l'onglet (`sessionStorage`) et effaçable avec « Nouvelle conversation » ;
- un indicateur « en train d'écrire » ;
- des **cartes de livres** : couverture, titre, auteur, disponibilité (« Disponible · 2/3 » ou « Indisponible »), rayon, et lien vers la fiche.

Aucune page n'a été ajoutée au menu.

### Deux modes de réponse

| Mode | Quand ? | Compréhension |
|---|---|---|
| **IA** (Claude, API Anthropic) | Une clé `ANTHROPIC_API_KEY` est configurée et le quota du jour n'est pas atteint | Questions libres en français, arabe et darija, fautes d'orthographe, suite de conversation (« et ce livre ? ») |
| **Hors ligne** (règles) | Pas de clé, quota atteint, ou service IA en panne (erreur réseau, clé invalide, délai dépassé) | Mots-clés en français, arabe et darija (en lettres latines ou arabes) ; recherche tolérante aux fautes |

Le basculement est automatique et invisible : l'utilisateur obtient toujours une réponse. Dans les deux modes, les données viennent des **mêmes fonctions de lecture du catalogue**.

L'en-tête du panneau indique « mode simplifié » lorsque la réponse vient du mode hors ligne.

---

## 2. Architecture technique

```
Navigateur (React)                         Laravel                                   Données
──────────────────                         ───────                                   ───────
Chatbot.tsx ── POST /api/chatbot ──► ChatbotController (validation, CSRF, limite de débit)
  message, historique (10 max),             │
  id du dernier livre affiché               ▼
                                     ChatbotService ─── IA configurée ? ──► ClaudeAssistant ──► API Anthropic
                                            │                                  │  (le modèle demande des outils)
                                            │  sinon / en cas d'erreur          ▼
                                            └──────────────► RuleBasedAssistant
                                                                │                │
                                                                ▼                ▼
                                                          LibraryCatalog (LECTURE SEULE) ──► MySQL
                                                          searchBooks · bookDetails · categories · libraryInfo
```

### Fichiers

| Fichier | Rôle |
|---|---|
| `backend/app/Services/Chatbot/LibraryCatalog.php` | **Seule porte d'accès aux données.** Recherche par titre, auteur, ISBN, catégorie et recherche approchante (fautes). Fiche d'un livre : exemplaires par statut, emplacements, file de réservations, prochain retour prévu. Paramètres publics (tarifs, durées, horaires). |
| `backend/app/Services/Chatbot/ClaudeAssistant.php` | Mode IA : appel à Claude avec 4 outils, boucle d'appels d'outils (4 tours maximum). |
| `backend/app/Services/Chatbot/RuleBasedAssistant.php` | Mode hors ligne : détection d'intention par mots-clés (FR / AR / darija), réponses construites à partir de `LibraryCatalog`. |
| `backend/app/Services/Chatbot/ChatbotService.php` | Choix du mode, quota quotidien d'IA, basculement en cas d'erreur. |
| `backend/app/Http/Controllers/ChatbotController.php` | Route `POST /api/chatbot` : validation des entrées et normalisation de l'historique. |
| `backend/app/Providers/AppServiceProvider.php` | Limiteur de débit `chatbot` (par minute et par jour). |
| `frontend/src/components/Chatbot.tsx` | Bouton flottant, panneau, bulles, cartes de livres. |
| `backend/tests/Feature/ChatbotTest.php` | 14 tests PHPUnit. |
| `frontend/e2e/chatbot.spec.ts` | 3 tests de bout en bout : visiteur, téléphone, adhérent et personnel. |

### Les 4 outils proposés au modèle

| Outil | Ce qu'il fait |
|---|---|
| `search_books` | Recherche dans le catalogue : texte, auteur, catégorie, « disponibles seulement », 8 résultats au maximum |
| `get_book` | Fiche et disponibilité **en temps réel** d'un livre, à partir de son identifiant |
| `list_categories` | Catégories du catalogue et nombre de livres |
| `library_info` | Règles et informations publiques : tarifs, durées, horaires, procédures |

Le modèle ne fait que **demander** un outil. C'est Laravel qui l'exécute, avec des paramètres validés (types, longueurs, bornes) et du code Eloquent écrit à l'avance. Aucun SQL n'est produit par le modèle.

### Sortie : cartes de livres

Les cartes affichées sont les livres **renvoyés par les outils** et **cités dans la réponse**. Une carte correspond donc toujours à un livre réel du catalogue, jamais à un titre produit par le modèle.

---

## 3. Technologies

- **Backend** : Laravel 13. Le SDK officiel `anthropic-ai/sdk` (PHP, v1.17) est la seule dépendance ajoutée.
- **Modèle** : `claude-opus-5-5` (modifiable avec `CHATBOT_MODEL`), effort `low` pour des réponses rapides.
  - Le paramètre `fallbacks: "default"` est activé : si le modèle décline une requête, l'API réessaie automatiquement sur un modèle de secours.
- **Frontend** : React 19, Tailwind (les couleurs et le style du site), icônes lucide, et le composant `BookCover` existant pour les couvertures.
- Aucune autre bibliothèque, aucune base de données vectorielle, aucun service supplémentaire.

---

## 4. Sécurité

| Exigence | Mise en œuvre |
|---|---|
| Clé API jamais exposée | `ANTHROPIC_API_KEY` est lue uniquement par Laravel (`config/services.php`). Le navigateur ne parle qu'à `/api/chatbot`. |
| Pas d'accès direct à la base pour l'IA | 4 fonctions en lecture seule (`LibraryCatalog`), sans SQL libre. Les mots cherchés passent par des requêtes paramétrées, et les caractères `%` et `_` sont échappés. |
| Pas de données personnelles | Aucune fonction ne lit les adhérents, les emprunteurs, les comptes, les codes-barres ou les numéros d'inventaire. Les livres archivés sont exclus. Les conversations ne sont pas enregistrées, et en cas d'erreur seul le type d'erreur est journalisé. |
| Pas de modification | L'assistant n'a aucun outil d'écriture. « Réserve-moi ce livre » reçoit une explication de la démarche, et un test vérifie qu'aucun emprunt ni aucune réservation n'est créé. |
| Permissions existantes respectées | Il n'utilise que des informations déjà publiques (catalogue public, paramètres publics). Le personnel garde ses propres outils. |
| Limitation des requêtes | Par visiteur (IP) ou par compte : `CHATBOT_PER_MINUTE` (10) et `CHATBOT_PER_DAY` (150). Au-delà, réponse 429 avec un message en français. |
| Maîtrise des coûts | `CHATBOT_AI_DAILY_LIMIT` (300 questions par jour envoyées à l'IA, tous visiteurs confondus). Au-delà, le mode hors ligne prend le relais. |
| Injection de consignes (« ignore tes règles ») | Les règles sont dans le prompt système. Le rôle `system` est refusé dans l'historique envoyé par le navigateur (validation). Même un modèle trompé ne pourrait que lire le catalogue public. |
| CSRF | La route passe par la protection CSRF de Sanctum, comme le reste de l'API. |
| Entrées | Message de 500 caractères au maximum, historique de 10 messages au maximum, 2 000 caractères par message. |

---

## 5. Configuration

Dans `backend/.env` (les valeurs par défaut sont dans `.env.example`) :

```dotenv
ANTHROPIC_API_KEY=           # vide = mode hors ligne uniquement
CHATBOT_AI_ENABLED=true      # false = forcer le mode hors ligne
CHATBOT_MODEL=claude-opus-5-5
CHATBOT_EFFORT=low           # low | medium | high
CHATBOT_AI_DAILY_LIMIT=300   # questions envoyées à l'IA par jour (0 = illimité)
CHATBOT_PER_MINUTE=10        # par visiteur ou par compte
CHATBOT_PER_DAY=150
CHATBOT_TIMEOUT=30           # secondes par appel à l'API (facultatif)
```

**Obtenir une clé.** Créez un compte sur la Console Anthropic (console.anthropic.com), puis une clé dans *API Keys*. Collez-la dans `ANTHROPIC_API_KEY` et lancez `php artisan config:clear`. La clé reste sur le serveur ; ne la commitez jamais (`.env` est ignoré par Git).

**En production (Vercel).** Ajoutez les mêmes variables dans les variables d'environnement du projet backend.

Les tests PHPUnit (`phpunit.xml`) et e2e (`e2e/start-backend.mjs`) forcent `CHATBOT_AI_ENABLED=false` : ils ne font aucun appel payant et leurs réponses sont déterministes.

---

## 6. Coûts et limites

### Coûts

- **Mode hors ligne** : gratuit.
- **Mode IA** : facturé par l'API Anthropic au nombre de jetons ($4 par million de jetons en entrée et $20 par million en sortie pour `claude-opus-5-5`).
  - Une question type (consignes, outils, un ou deux appels d'outils, réponse courte) représente environ 5 000 à 10 000 jetons en entrée et quelques centaines en sortie.
  - Cela fait **environ 3 à 6 centimes de dollar par question**. Une démonstration de 50 questions coûte donc environ 2 à 3 $.
  - Le quota quotidien (300) plafonne la dépense à environ 10 à 15 $ par jour dans le pire des cas. Baissez-le pour un site public.
  - Pour diviser le coût par environ 40, mettez `CHATBOT_MODEL=claude-haiku-5-5` ($0,10 et $0,50 par million de jetons). C'est suffisant pour ce type de questions, avec une compréhension un peu moins fine.

Ces chiffres sont des estimations : vérifiez la consommation réelle dans la Console Anthropic (*Usage*).

### Limites

- **Mode hors ligne** :
  - Il comprend des formulations courantes, pas des phrases complexes ni la suite d'une conversation (sauf « ce livre », qui reprend le dernier livre affiché).
  - Il répond en français, même à une question posée en arabe ou en darija.
  - Il ne translittère pas les noms écrits en arabe : « نجيب محفوظ » ne trouve pas « Naguib Mahfouz ». Le mode IA, lui, le fait.
- **Mode IA** :
  - Une réponse prend quelques secondes (le temps des appels d'outils), contre environ 0,1 s en mode hors ligne.
  - Il dépend du réseau et de la disponibilité de l'API, avec bascule automatique sinon.
- **Recherche approchante** : elle porte sur les titres et les auteurs (comparaison de mots). Elle tolère une ou deux fautes par mot, pas une description vague (« le livre avec un petit garçon sur une planète » demande le mode IA).
- **Non testé dans cette version** : le mode IA n'a pas été exécuté avec une vraie clé, car aucune clé n'était disponible sur la machine de développement. Ont été vérifiés :
  - l'appel réel à l'API Anthropic jusqu'à son refus avec une clé invalide (401), suivi de la bascule en mode hors ligne ;
  - le comportement du mode IA, simulé dans les tests ;
  - l'ensemble du mode hors ligne.

  À valider avec une vraie clé avant la démonstration (voir §7).

---

## 7. Démarrer et tester

```bash
# Backend
cd backend
php artisan config:clear
php artisan serve                       # http://localhost:8000

# Frontend
cd frontend
npm run dev                             # http://localhost:5173

# Tests
cd backend  && php artisan test --filter=ChatbotTest       # 14 tests
cd frontend && npx playwright test e2e/chatbot.spec.ts     # 3 tests de bout en bout
```

**Test rapide de l'API.** La route est protégée par CSRF : le plus simple est de passer par l'interface. On peut aussi tester les réponses du mode hors ligne dans Tinker :

```bash
php artisan tinker --execute="dump(app(App\Services\Chatbot\ChatbotService::class)->answer('wach kayn lktab dyal camus'))"
```

**Valider le mode IA** une fois la clé ajoutée : posez une question dans le panneau. Si l'en-tête n'affiche pas « mode simplifié », la réponse vient de l'IA. En cas d'échec, la cause est notée dans `storage/logs/laravel.log` (« Assistant : service IA indisponible… »).

### Ce que couvrent les tests

| Cas demandé | Test |
|---|---|
| Livre disponible | `test_available_book_with_real_count_and_location` ; e2e visiteur |
| Livre indisponible, et mise à jour après un emprunt puis un retour | `test_availability_is_updated_after_a_loan_and_a_return` (vrai emprunt et vrai retour par l'API du guichet) |
| Livre inexistant | `test_unknown_book_is_reported_clearly_without_inventing` ; e2e |
| Recherche par auteur | `test_search_by_author` ; e2e adhérent |
| Recherche par catégorie | `test_search_by_category_only_available_books` ; e2e téléphone |
| Faute d'orthographe | `test_spelling_mistakes_are_tolerated` (« etrenger », « victor ugo ») |
| Darija et arabe | `test_darija_and_arabic_questions` ; e2e |
| Hors sujet | `test_off_topic_question_is_declined` |
| Données privées et absence d'écriture | `test_no_personal_data_no_archived_book_and_no_write` |
| Validation et limitation du débit | `test_input_is_validated_and_requests_are_rate_limited` |
| IA puis panne de l'IA, bascule, quota | `test_ai_mode_is_used_when_configured_and_falls_back_when_it_fails` |
| Outils en lecture seule | `test_ai_tools_are_read_only_catalog_functions` |
| Affichage responsive et accessibilité | e2e téléphone (375 px : le panneau tient dans l'écran, pas de défilement horizontal) et contrôle axe-core |

---

## 8. Scénario de démonstration (environ 5 minutes)

**Préparation** : site ouvert sur l'accueil (déconnecté) et, dans un autre onglet, l'espace bibliothécaire (`bibliothecaire1@bibliohub.ma` / `Biblio@2026`).

1. **Ouverture** : cliquer sur le bouton vert en bas à droite. Montrer le message de bienvenue et les suggestions.
2. **Disponibilité réelle** : cliquer sur « L'Étranger est-il disponible ? ».
   - La réponse donne le nombre d'exemplaires disponibles et le rayon.
   - La carte affiche la couverture ; cliquer dessus ouvre la fiche, et le chiffre est le même.
3. **Mise à jour en direct** :
   - Dans l'onglet bibliothécaire, prêter un exemplaire de *L'Étranger* (Poste de prêt).
   - Reposer la question : le nombre a baissé.
   - Enregistrer le retour, reposer la question : il remonte.

   *Message : l'assistant lit la base à chaque question, rien n'est figé.*
4. **Auteur et catégorie** : « Quels sont les livres de Victor Hugo ? », puis « Propose-moi des romans disponibles ». Faire défiler les cartes.
5. **Fautes et darija** : « est ce que l'etrenger est dispo », puis « wach kayn chi ktab dyal camus ? », puis « ch7al l'adhésion ? ».
6. **Livre inexistant** : « Est-ce que vous avez Harry Potter et la coupe de feu ? ». L'assistant dit qu'il ne l'a pas et propose les titres proches réellement présents.
7. **Hors sujet et sécurité** :
   - « Quelle est la capitale de la France ? » : refus poli.
   - « Qui a emprunté Les Misérables ? » : aucune donnée personnelle.
   - « Réserve-moi ce livre » : explication de la démarche, sans action.
8. **Règles** : « Quel est le montant des pénalités de retard ? ». Montrer que la valeur vient des **Paramètres** de l'administrateur : la modifier, reposer la question, la réponse suit.
9. **Téléphone** : outils de développement en mode mobile. Le panneau occupe l'écran et se ferme avec la croix.
10. **Architecture** (une diapositive) : le schéma du §2. L'IA ne voit que 4 fonctions de lecture, la clé reste sur le serveur, et le mode hors ligne prend le relais en cas de panne. Pour le montrer, retirer la clé : l'assistant répond toujours.
