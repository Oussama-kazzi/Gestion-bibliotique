import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { api } from './api'
import { useAuth } from './auth'
import { useToast } from './toast'
import type { Book } from './types'

// Favoris de l'adhérent connecté, partagés par toutes les cartes de livre.
// Un visiteur qui clique sur le cœur est invité à se connecter.
interface FavoritesValue {
  isFavorite: (bookId: number) => boolean
  toggle: (bookId: number) => Promise<void>
  enabled: boolean
}

const FavoritesContext = createContext<FavoritesValue>({ isFavorite: () => false, toggle: async () => {}, enabled: false })

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [ids, setIds] = useState<Set<number>>(new Set())
  const enabled = user?.role === 'adherent'

  useEffect(() => {
    if (!enabled) { setIds(new Set()); return }
    api.get<Book[]>('/me/favorites').then((books) => setIds(new Set(books.map((b) => b.id)))).catch(() => undefined)
  }, [enabled])

  const toggle = useCallback(async (bookId: number) => {
    if (!user) {
      navigate(`/connexion?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`)
      return
    }
    if (!enabled) {
      toast.info('Les favoris sont réservés aux adhérents.')
      return
    }
    try {
      const res = await api.post<{ is_favorite: boolean; message: string }>(`/me/favorites/${bookId}`)
      setIds((prev) => {
        const next = new Set(prev)
        if (res.is_favorite) next.add(bookId)
        else next.delete(bookId)
        return next
      })
      toast.success(res.message)
    } catch (e) { toast.error(e) }
  }, [user, enabled, navigate, toast])

  return (
    <FavoritesContext.Provider value={{ isFavorite: (id) => ids.has(id), toggle, enabled }}>
      {children}
    </FavoritesContext.Provider>
  )
}

export function useFavorites() {
  return useContext(FavoritesContext)
}
