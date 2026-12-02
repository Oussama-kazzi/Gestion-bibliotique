// Allège une image AVANT l'envoi (couverture, photo, logo) : redimensionnement dans le navigateur.
// - envoi plus rapide et stockage plus léger (le serveur Vercel ne dispose pas de GD pour le faire lui-même) ;
// - reste sous la limite de 4,5 Mo des requêtes Vercel.
// Le serveur valide toujours le fichier reçu (type réel, extension, taille) : ceci n'est PAS une mesure de sécurité.
// En cas d'échec (format exotique, navigateur ancien), le fichier d'origine est envoyé tel quel.

type Options = {
  maxSize: number // plus grand côté, en pixels
  keepTransparency?: boolean // PNG/WebP transparents (logo) : on garde la transparence
  quality?: number
}

export const IMAGE_PRESETS = {
  cover: { maxSize: 1200, quality: 0.85 },
  photo: { maxSize: 800, quality: 0.85 },
  logo: { maxSize: 512, keepTransparency: true, quality: 0.9 },
} satisfies Record<string, Options>

const RESIZABLE = ['image/jpeg', 'image/png', 'image/webp']

export async function prepareImage(file: File, { maxSize, keepTransparency = false, quality = 0.85 }: Options): Promise<File> {
  if (!RESIZABLE.includes(file.type) || typeof createImageBitmap !== 'function') return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
    // Déjà petite et légère : inutile de la réencoder (évite de perdre en qualité)
    if (scale === 1 && file.size <= 400 * 1024) {
      bitmap.close()
      return file
    }
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    const transparent = keepTransparency && file.type !== 'image/jpeg'
    if (!transparent) {
      ctx.fillStyle = '#ffffff' // fond blanc sous les zones transparentes d'un PNG converti en JPEG
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const type = transparent ? 'image/png' : 'image/jpeg'
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
    if (!blob || blob.size >= file.size) return file // aucun gain : on garde l'original
    const name = file.name.replace(/\.[^.]+$/, '') + (type === 'image/png' ? '.png' : '.jpg')
    return new File([blob], name, { type, lastModified: Date.now() })
  } catch {
    return file
  }
}
