// Photographies (Wikimedia Commons, licences CC0 / domaine public — voir /credits et docs/credits-photos.md).
// Chaque photo existe en WebP 800 px et 1600 px : le navigateur choisit la bonne taille (srcSet).

export const PHOTOS = {
  'salle-lecture-chantilly': "Salle de lecture boisée aux plafonds peints, rayonnages chargés de livres anciens",
  'salle-lecture': 'Salle de lecture chaleureuse avec une bibliothèque murale éclairée',
  'rayonnage-anciens': 'Dos de livres anciens reliés, serrés sur un rayonnage',
  'livres-cuir': 'Pile de livres reliés en cuir sur une table en bois',
  'lampe-livres': "Livres anciens éclairés par une lampe de bureau dans l'obscurité",
  lectrice: 'Une lectrice tient un livre ouvert sur ses genoux',
  'livre-ouvert': 'Livre ouvert posé sur une table près d’une fenêtre',
  'pile-lampes': 'Pile de livres sous une lampe dans une salle de lecture',
  'collection-anciens': 'Collection de livres anciens aux couvertures colorées',
  'bibliotheque-uppsala': 'Rayonnages d’une bibliothèque universitaire',
  'cafe-livres': 'Tasse de café, fleurs et livre près d’un fauteuil',
  'livres-enfants': 'Rangée de livres pour enfants aux couleurs vives',
  'livres-ordinateur': 'Bureau avec un ordinateur portable et des livres',
  encyclopedies: 'Encyclopédies anciennes alignées sur une étagère',
  'library-of-congress': 'Grande salle de lecture de la Bibliothèque du Congrès',
  'odeur-livres': 'Deux livres reliés et une fleur posés sur un lit',
  'lunettes-lecture': 'Lunettes posées sur les pages d’un livre ouvert',
  'boston-library': 'Tiroirs en bois d’un ancien fichier de bibliothèque',
  'rebord-fenetre': 'Livres empilés sur le rebord d’une fenêtre',
} as const

export type PhotoName = keyof typeof PHOTOS

export function photo(name: PhotoName) {
  return {
    src: `/images/photos/${name}-1600.webp`,
    srcSet: `/images/photos/${name}-800.webp 800w, /images/photos/${name}-1600.webp 1600w`,
    alt: PHOTOS[name],
  }
}

// Photo d'illustration d'une catégorie (d'après des mots du nom) ; sinon, rotation sur une liste.
const RULES: [RegExp, PhotoName][] = [
  [/jeunesse|enfant/i, 'livres-enfants'],
  [/informatique|num[ée]rique/i, 'livres-ordinateur'],
  [/histoire/i, 'encyclopedies'],
  [/philosoph/i, 'lunettes-lecture'],
  [/science(?!-fiction)/i, 'library-of-congress'],
  [/po[ée]sie/i, 'rebord-fenetre'],
  [/biograph/i, 'livre-ouvert'],
  [/d[ée]veloppement|bien-[êe]tre/i, 'cafe-livres'],
  [/policier|thriller/i, 'lampe-livres'],
  [/fantastique|science-fiction/i, 'salle-lecture-chantilly'],
  [/classique|roman/i, 'livres-cuir'],
  [/marocaine/i, 'collection-anciens'],
  [/fran[cç]aise/i, 'rayonnage-anciens'],
  [/[ée]trang[èe]re/i, 'odeur-livres'],
]
const FALLBACK: PhotoName[] = ['bibliotheque-uppsala', 'pile-lampes', 'salle-lecture', 'rayonnage-anciens']

export function categoryPhoto(name: string, index = 0) {
  const match = RULES.find(([re]) => re.test(name))
  return photo(match ? match[1] : FALLBACK[index % FALLBACK.length])
}
