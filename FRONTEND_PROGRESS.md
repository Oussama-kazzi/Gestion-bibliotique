# FRONTEND_PROGRESS — Refonte « Bibliothèque éditoriale moderne »

Refonte visuelle complète du frontend React de Dar Lektab, sans changer la logique métier ni l'intégration Laravel.
Concept : **« Modern Editorial Library — Where Knowledge Comes Alive »**, d'après les références fournies
(photographie chaleureuse de bibliothèque, grande typographie serif sur ivoire, palette Encre / Bois / Or / Forêt / Ivoire).

## 1. Système de design (`src/index.css`)

| Élément | Choix |
|---|---|
| Couleurs | Encre `#202420`, Bois `#684B36`, Or `#B99558`, Forêt `#183D32`, Ivoire `#F5F1E8`, Papier `#FAF9F6`. Les utilitaires existants `brand-*` (vert forêt) et `accent-*` (or) ont été redéfinis : **toute l'application** adopte la nouvelle identité. |
| Mode sombre | Conservé : surfaces vert très sombre / encre, textes ivoire, liens éclaircis (contraste AA). |
| Typographie | Titres **Playfair Display** (italique pour les accents et citations), texte **Manrope**. Échelles fluides `display-xl/lg/md` avec `clamp()`, chiffres alignés pour les statistiques, étiquettes de chapitre (`chapter-label`). |
| Formes | Rayons réduits (0,19 → 0,75 rem), ombres chaudes, filets fins, tranche de livre (`book-spine`), grain de papier SVG inline (`paper-grain`). |
| Mouvement | Tokens dans `src/lib/motion.ts` : durées (0,35 / 0,7 / 1,1 / 1,5 s), easings (`power3.out`, `expo.out`), décalages. |
| Graphiques | Palette catégorielle **validée** par le script de la compétence dataviz (daltonisme, contraste, clair et sombre) : `#16774f` / `#c07f2a` (clair), `#2fa58a` / `#c98d3a` (sombre). |
| Logo | Livre ouvert + marque-page doré (SVG original), aussi utilisé comme favicon. |

## 2. Système d'animation GSAP

Fichiers : `src/lib/motion.ts` (enregistrement de GSAP, ScrollTrigger, SplitText, `useGSAP`) et `src/components/motion/`.

| Composant / hook | Rôle |
|---|---|
| `AnimatedHeading` | Titres révélés ligne par ligne (SplitText + masque) |
| `Reveal` | Fondu + glissement au défilement (FadeIn / ScrollReveal) |
| `StaggerReveal` | Apparition en cascade des enfants `[data-stagger]` |
| `ImageReveal` | Image dévoilée par `clip-path` + zoom arrière |
| `ParallaxImage` | Parallaxe douce (scrub) |
| `AnimatedCounter` | Compteurs déclenchés au défilement |
| `Magnetic` | Bouton « magnétique » (souris uniquement) |
| `BookTilt` | Inclinaison 3D des couvertures au survol (BookCardHover) |
| `Marquee` | Bandeau infini de couvertures (pause au survol **et au focus clavier**) |
| `HorizontalScroll` | Rayonnage épinglé à défilement horizontal + barre de progression ; le focus clavier ramène l'élément à l'écran |
| `useScrollRefresh`, `refreshOnImages` | Recalcul de ScrollTrigger quand le contenu ou les images changent |
| Transition de page | Voile « papier » qui se retire + filet doré (`PublicLayout`), sans retarder la navigation ni bloquer les clics ; le focus passe au contenu principal |

Règles appliquées partout :
- chaque animation vit dans `useGSAP` (nettoyage automatique au démontage : pas de ScrollTrigger dupliqué entre les pages) ;
- `gsap.matchMedia()` : **aucune animation** si `prefers-reduced-motion: reduce` (le contenu est simplement affiché, le bandeau devient défilable à la main, le rayonnage devient une rangée normale) ;
- seules `transform`, `opacity` et `clip-path` sont animées ;
- les animations « cinéma » sont réservées au site public ; l'administration n'a que des transitions courtes (palette, modales).

**Lenis n'a pas été ajouté** : le défilement natif + ScrollTrigger suffit, et Lenis aurait gêné le défilement au clavier et les lecteurs d'écran.

## 3. Pages refaites

| Page | Contenu |
|---|---|
| Barre de navigation | Collante, fond qui apparaît au défilement, entrée animée, soulignements animés, menu mobile plein écran vert forêt (Échap pour fermer) |
| Accueil | 01 Navigation · 02 Hero (titre SplitText, photo en arche dévoilée, couvertures réelles en parallaxe, indicateur de défilement) · 03 Bandeau de couvertures sur 2 rangées en sens opposés · 04 Catégories en grille « bento » avec photos et couvertures réelles · 05 **Rayonnage horizontal épinglé** (livres les plus empruntés, planche en bois, progression) · 06 Nouveautés avec favoris · 07 Chiffres animés (API) · 08 Parcours du lecteur en 4 chapitres (photos, masques, parallaxe) · 09 Citation (Montesquieu, domaine public) révélée mot à mot · 10 FAQ animée construite avec les **paramètres réels** · 11 Pied de page « dernière page du livre » avec grand nom en mouvement |
| Catalogue | Grand titre éditorial, recherche instantanée, filtres catégorie / auteur / langue / disponibilité, tri, **vue grille / liste**, pastilles de filtres actifs supprimables, squelettes, entrée rapide des résultats |
| Fiche livre | Couverture en relief qui pivote à l'apparition, titre serif, lettrine, « colophon », réservation, favori, biographie, livres de la même étagère |
| Connexion / inscription / mot de passe | Écran partagé photo + formulaire, citation de Descartes, bouton afficher / masquer le mot de passe, entrée animée |
| À propos, Contact, Catégories, 404 | Mise en page éditoriale, photos révélées, règlement de prêt réel |
| Crédits | Nouvelle page `/credits` listant source, auteur et licence de chaque photo |
| Espace adhérent | Bandeau d'accueil personnalisé, **barre de progression de chaque prêt**, historique « Mes dernières lectures », favoris, notifications |
| Administration / bibliothécaire | Barre latérale vert forêt repliable, **palette de commandes Ctrl + K** (pages + recherche réelle de livres et d'adhérents), recherche globale dans l'en-tête, titres serif, **actions rapides** et **activité récente** sur le tableau de bord, graphiques aux nouvelles couleurs |

Ajouts côté API (lecture seule, sans donnée personnelle) : `stats.loans_completed`, `stats.authors` et couvertures
d'exemple par catégorie dans `/api/home` ; règles de prolongation / pénalités dans `/api/settings/public` (pour la FAQ) ;
`recent_activity` dans `/api/admin/dashboard`.

## 4. 21st.dev

**Aucun composant 21st.dev n'a été utilisé.** Le serveur MCP de 21st.dev n'est pas disponible dans cette session
(recherche d'outils effectuée), et l'outil de récupération web n'était pas disponible pour consulter le site.
Tous les composants ci-dessus sont des **créations originales** inspirées des catégories demandées (hero éditorial,
bandeau, défilement horizontal, révélations de texte, bento, palette de commandes, pied de page), écrites directement
avec GSAP et Tailwind. Il n'y a donc aucune question de licence de composant tiers.

## 5. Images

- 19 photographies **Wikimedia Commons** (18 CC0, 1 domaine public), choisies sur une planche contact puis converties
  en **WebP** 800 / 1600 px (5 Mo au total) ; `srcset` + `sizes`, `loading="lazy"` sous la ligne de flottaison,
  `fetchpriority="high"` pour la photo du hero, ratios fixes (pas de décalage de mise en page), textes alternatifs en français.
- Détail des sources et licences : `docs/credits-photos.md` et page `/credits`.
- Couvertures : **toutes les 102 couvertures sont réelles**, téléchargées une fois depuis Open Library par la commande
  `php artisan bibliotheque:couvertures` (recherche par titre + auteur, puis titre seul, ISBN, recherche libre ;
  options `--book`, `--query`, `--cover-id`, `--force`) et enregistrées dans `storage/app/public/covers`.
  Elles ont été vérifiées sur une planche contact ; 6 couvertures erronées ont été remplacées à la main.
  Pour un livre ajouté sans couverture, une couverture est générée aux couleurs de la palette.

## 6. Vérifications réalisées (30/11/2026)

| Vérification | Résultat |
|---|---|
| TypeScript (`npm run typecheck`) | 0 erreur |
| Lint (`npm run lint`) | 0 erreur, 42 avertissements de style React (règles « set-state-in-effect », « only-export-components ») |
| Tests de composants (`npm test`) | 16 / 16 réussis |
| Build de production (`npm run build`) | réussi |
| Tests Laravel (`php artisan test`) | 59 / 59 réussis (243 assertions) |
| Tests de bout en bout (`npm run test:e2e`) | voir ci-dessous |
| Captures d'écran relues | 19 captures dans `docs/captures/` (bureau 1440 px et mobile 390 px) ; aucune erreur console |

Problèmes trouvés à la relecture des captures, puis corrigés : couvertures du hero sur la légende, couvertures sur le titre
de la grande carte de catégorie, numéros illisibles sur photos claires, texte des couvertures générées coupé, sélecteurs du
catalogue en pleine largeur et boutons non arrondis (conflit d'ordre des classes Tailwind), colonnes du colophon collées,
chiffres « elzéviriens » de Playfair dans les statistiques, citation d'authentification mal attribuée (remplacée par Descartes).

## 7. Performance

- GSAP + ScrollTrigger + SplitText ≈ 120 Ko (non compressé) dans le paquet `vendor` ; Recharts reste dans un fichier séparé
  chargé seulement par les tableaux de bord ; chaque espace connecté est chargé à la demande.
- Animations limitées à `transform` / `opacity` / `clip-path` ; `will-change` seulement sur les pistes en mouvement.
- Polices Google avec `display=swap` ; photos WebP de 40 à 400 Ko selon la taille.

## 8. Limites connues

- 21st.dev non utilisé (voir §4).
- Les captures de `docs/captures/` ont été prises pendant la recette ; deux derniers ajustements (chiffres alignés,
  6 colonnes au catalogue) sont postérieurs.
- Certaines couvertures correspondent à une autre édition (anglaise, espagnole…) du même livre.
- Le bandeau et le rayonnage chargent ~24 couvertures externes sur la page d'accueil.

---

# Refonte 2 — Accueil et catalogue « bibliothèque de quartier »

Objectif : une page d'accueil plus calme et plus utile, et un catalogue centré sur la recherche.
Identité conservée : vert profond, ivoire, titres serif, vraies couvertures.

## Accueil (`src/pages/public/HomePage.tsx`, réécrit)

| Section | Fond | Contenu |
|---|---|---|
| Hero | vert profond | « Chaque livre ouvre un nouveau monde », phrase courte, bouton « Explorer le catalogue », lien secondaire « Voir les nouveautés », grande photo de bibliothèque à droite |
| Explorer les catégories | ivoire | en-tête sur deux colonnes ; grande carte + 4 cartes photo (les 5 catégories les plus fournies, données de `/api/home`), nom et nombre de livres sur la photo avec un dégradé de contraste ; lien « Toutes les catégories » |
| Les incontournables | blanc papier | le livre le plus emprunté mis en avant (couverture, catégorie, auteur, résumé, disponibilité, lien vers la fiche) à côté des 3 suivants |
| Nouveautés | vert doux | une rangée : 6 livres sur grand écran, 4 sur tablette, 2 × 2 sur téléphone ; couverture, titre, auteur, disponibilité, sans cadre de carte ; lien « Voir toutes les nouveautés » |
| Comment emprunter ? | ivoire | photo à gauche, 3 étapes à droite (Trouver un livre, Réserver, Emprunter), texte construit avec les paramètres réels (délai de retrait, nombre et durée des emprunts, prolongation) |
| FAQ + pied de page | blanc / vert profond | FAQ des règles réelles ; pied de page compact (liens, contact, horaires) |

Supprimés : bandeau défilant de couvertures, rayonnage horizontal épinglé, chiffres animés, 4 grandes rangées du
parcours lecteur, citation pleine page, surtitres espacés, filets décoratifs, numéros géants, grand nom en filigrane.

## Couvertures « absentes » : causes trouvées

1. Le rayonnage horizontal déplaçait ses couvertures hors de l'écran avec une transformation CSS ; avec
   `loading="lazy"`, le navigateur ne les chargeait pas tant qu'elles n'apparaissaient pas → vides sur une capture.
   La section a été supprimée.
2. Sur une base sans couvertures téléchargées (par exemple base neuve, avant `php artisan bibliotheque:couvertures`),
   la couverture de remplacement ressemblait à un bloc vide. Elle est maintenant compacte, centrée, avec titre et
   auteur lisibles à toute taille. Elle s'affiche aussi quand une image échoue (`onError`).

## Catalogue (`src/pages/public/CatalogPage.tsx`, réécrit ; `src/components/BookCard.tsx`, `BookCover.tsx`)

- En-tête sur deux colonnes ; un seul panneau regroupe la recherche (grand champ), les filtres avec libellés visibles
  (catégorie, auteur, langue), le tri, « Disponibles » et la bascule grille / liste. Sur téléphone, filtres et tri sont
  repliés derrière un bouton « Filtres et tri (n) » pour que les livres restent visibles.
- Nombre de résultats et filtres actifs (« Catégorie : … », supprimables) juste au-dessus de la grille ; « Tout effacer ».
- Grille : 2 colonnes (téléphone), 3 (≥ 640 px), 4 (≥ 768 px), 5 (≥ 1024 px), 6 (≥ 1280 px).
- Couvertures : cadre au ratio 2:3, image **entière, non rognée** (`object-contain`), posée en bas du cadre.
- Hiérarchie : titre (serif, 2 lignes max, titre complet en infobulle), auteur, disponibilité en toutes lettres
  (« 2 disponibles », « Indisponible · réservable ») avec contraste AA.
- Chaque carte est un seul lien (nom = titre + auteur + disponibilité) ; le bouton favori reste séparé.
- États : chargement (squelettes), aucun résultat (message + « Effacer tous les filtres »), couverture manquante.

Nettoyage : `components/motion/Scrollers.tsx` (bandeau, rayonnage) et 5 aides d'animation devenues inutilisées supprimés.

## Vérifié réellement

- Rendu relu sur captures : accueil bureau (1440 px) et mobile (390 px), catalogue bureau, tablette (834 px),
  mobile, état sans résultat (`docs/captures/*-v2.jpg`) ; aucune erreur console.
- Nouveau test de bout en bout du parcours accueil → catégorie → catalogue filtré → fiche livre, puis recherche,
  tri, pagination, vue liste et état sans résultat ; test d'échec de toutes les images (remplacement lisible) et de
  navigation au clavier jusqu'aux fiches.
- Les captures de référence « Dar Lektab » et « Chill Surfer » mentionnées dans la demande n'étaient pas jointes :
  la composition suit la description écrite.

## « Les incontournables » — carrousel en arc affiné

- Panneau de l'arc ramené à **520 px** de haut ; colonne de l'arc fixée à 440 px, fiche à 48 px de l'arc,
  les deux colonnes centrées verticalement (la fiche est alignée sur la couverture active, mesuré au pixel).
- Couverture active droite (rotation nulle), entière, légèrement agrandie ; deux voisines de chaque côté avec
  léger chevauchement ; seules les couvertures aux extrémités (±2) sont coupées par le cadre.
- Fiche : catégorie, titre, auteur, disponibilité, description courte (3 lignes max), bouton principal
  « Voir le livre » ; flèches et **un seul compteur « 12 / 16 »** regroupés à côté du bouton
  (« Livre 12 sur 16 » pour les lecteurs d'écran). Suppression de « Livre X sur N », du compteur dans le panneau
  et de l'astuce clavier — les flèches du clavier fonctionnent toujours.
- Mobile : rangée horizontale tactile, fiche juste en dessous, défilement de page normal.
- Test E2E mis à jour : compteur unique, absence d'astuce, couverture active entièrement dans le cadre,
  lien « Voir le livre » = livre de la fiche = couverture active.

### Couverture d'Anna Karénine

L'ancienne image venait d'une édition sans rapport avec l'exemplaire (adaptation). Open Library n'a pas de
couverture pour l'ISBN du catalogue (9782070392438, Folio) : on utilise la couverture confirmée de l'édition
**Gallimard / Folio 1972** (ISBN 9782070360390, « Anna Karénine I », préface de Louis Pauwels, cover id 11589222) :
`php artisan bibliotheque:couvertures --force --book=58 --cover-id=11589222`.
`FetchCovers` enregistre désormais `covers/{titre}-{id}-{coverId}.jpg` : un changement de couverture change le nom
du fichier, le navigateur n'affiche donc plus l'ancienne image en cache.

### Livres en volume (3D)

- Couvertures agrandies (144 px de large au lieu de 124 ; panneau de 560 px).
- Composant `Book3D` : couverture légèrement tournée (`perspective` + `rotateY`), tranche des pages ligné
  à droite, dos cartonné en arrière, pli du dos et reflet sur la couverture, ombre portée plus marquée
  pour le livre actif. Même rendu dans la rangée mobile (marge basse agrandie pour ne pas couper l'ombre).

## « Les incontournables » — panneau vert unique (v3)

- Titre et lien « Voir les livres populaires » restent sur le fond ivoire ; en dessous, **un seul panneau vert
  profond** (`brand-900`, coins 28 px) réunit l'arc et la fiche. Le cadre beige autour de l'arc est supprimé.
- Arc : centre de la roue 150 px à gauche du panneau (rayon 400 px, 30° entre deux livres) : les couvertures
  entrent par le bord gauche. Active droite, entière, ombre douce ; voisines partiellement visibles, léger chevauchement.
- Fiche : catégorie (or clair), titre en grand serif ivoire, auteur, disponibilité, description (3 lignes max),
  bouton ivoire « Voir le livre » sous le texte, centrée verticalement sur la couverture active.
- Flèches + compteur « n / 16 » en bas à droite du panneau, positionnés indépendamment du texte : ils ne bougent
  pas quand le titre passe sur deux lignes (vérifié à 1024 px avec « Le Vieil Homme et la Mer »).
- Animation : rotation de l'arc et entrée du texte partagent la même durée (`ARC_DURATION` = 600 ms) ;
  `motion-reduce:transition-none` + GSAP limité à `prefers-reduced-motion: no-preference`. Navigation manuelle
  uniquement (flèches, clic sur une couverture, clavier).
- Mobile : rangée tactile de couvertures et fiche en dessous, dans le même panneau vert.
- Vérifié sur les 16 livres (bureau) : couverture active, titre, lien « Voir le livre » et `data-active-book`
  désignent toujours le même livre.

## « Explorer les rayons » et « Coups de cœur »

- **Explorer les rayons** (ex-« Explorer les catégories ») : grande carte « Littérature marocaine » sur vert profond
  (titre serif ivoire, 3 vraies couvertures en éventail), 4 petites cartes sur fonds doux (2 couvertures), nom et
  nombre réel de livres sous les couvertures. Cartes entièrement cliquables vers le catalogue filtré ; au survol les
  couvertures s'écartent et la flèche avance (`motion-safe:`). Seules les couvertures réelles sont affichées
  (l'API choisit d'abord les livres qui en ont). Mobile : grande carte puis petites en 2 colonnes dès 360 px.
- **Coups de cœur** : nouveau composant `components/ui/book-orbit-carousel.tsx`, adapté du « Dish Orbit Carousel »
  (21st.dev) — couvertures en orbite, titre en deux graisses, carte Résumé / Détails, arc coloré. Données réelles :
  5 livres les plus empruntés (emprunts, rayon, année, pages, disponibilité, liens « Voir le livre » / « Même rayon »).
  La scène se fixe sous l'en-tête et le défilement de la page fait passer les livres. Adaptations : textes français,
  jetons de couleur et police du site, pas d'image ni de police base64, pas de boucle infinie (l'original renvoyait
  au dernier élément en remontant, ce qui bloquait la page).

## Retrait de « Les incontournables »

Section supprimée de l’accueil à la demande (carrousel en arc, Book3D, fiche active) ; ses deux tests E2E retirés,
le test d’accueil vérifie désormais son absence. Ordre actuel : Hero → Coups de cœur → Explorer les rayons → Nouveautés → Comment emprunter ? → FAQ.
