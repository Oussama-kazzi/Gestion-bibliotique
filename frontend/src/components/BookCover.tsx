import { useState } from 'react'
import type { Book } from '../lib/types'

// Couverture d'un livre :
// 1. image enregistrée par la bibliothèque (téléchargée depuis Open Library ou envoyée par l'administrateur) ;
// 2. sinon, couverture publique Open Library retrouvée par ISBN ;
// 3. sinon (ou si l'image échoue), couverture de remplacement compacte qui garde le titre lisible.
//
// fit="contain" : l'image entière est affichée dans un cadre au ratio 2:3, sans être rognée (catalogue).
const palettes = [
  ['#183d32', '#2f6452'], ['#5a2a27', '#8a3f35'], ['#684b36', '#94704f'], ['#202420', '#3d433b'],
  ['#1f3a4d', '#36607a'], ['#7a5f31', '#b99558'], ['#3b2f4a', '#5d4a72'], ['#2d4a3a', '#55765d'],
]

function hash(text: string) {
  let h = 0
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0
  return Math.abs(h)
}

export function BookCover({ book, className = '', fit = 'cover', eager = false }: {
  book: Pick<Book, 'title' | 'isbn' | 'cover_url'> & { authors?: { name: string }[] }
  className?: string
  fit?: 'cover' | 'contain'
  eager?: boolean
}) {
  const openLibrary = /^\d{10}(\d{3})?$/.test(book.isbn) ? `https://covers.openlibrary.org/b/isbn/${book.isbn}-M.jpg?default=false` : null
  const sources = [book.cover_url, openLibrary].filter(Boolean) as string[]
  const [index, setIndex] = useState(0)
  const [c1, c2] = palettes[hash(book.title) % palettes.length]

  if (index < sources.length) {
    const img = (
      <img
        src={sources[index]}
        alt={`Couverture de « ${book.title} »`}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        onError={() => setIndex((i) => i + 1)}
        className={fit === 'contain' ? 'max-h-full max-w-full object-contain shadow-md' : `aspect-[2/3] w-full bg-surface-3 object-cover ${className}`}
      />
    )
    // En mode « contain », le cadre garde le ratio 2:3 et l'image est centrée en bas (comme posée sur une étagère)
    return fit === 'contain'
      ? <div className={`flex aspect-[2/3] w-full items-end justify-center ${className}`}>{img}</div>
      : img
  }

  return (
    // Remplacement compact : couleur calculée à partir du titre, titre et auteur lisibles à toute taille (unités cqw)
    <div
      role="img"
      aria-label={`Couverture de « ${book.title} »`}
      className={`aspect-[2/3] w-full overflow-hidden shadow-md [container-type:inline-size] ${className}`}
      style={{ background: `linear-gradient(150deg, ${c1}, ${c2})` }}
    >
      <div className="flex h-full flex-col justify-center gap-[6cqw] p-[9cqw] text-center text-[#f5f1e8]">
        <span className="font-display text-[clamp(9px,12cqw,24px)] font-semibold leading-tight hyphens-auto line-clamp-5" lang="fr">{book.title}</span>
        <span className="text-[clamp(7px,7cqw,13px)] leading-snug opacity-85 line-clamp-2">{book.authors?.map((a) => a.name).join(', ')}</span>
      </div>
    </div>
  )
}
