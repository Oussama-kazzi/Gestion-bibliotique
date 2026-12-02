import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, api } from './api'

// Charge des données depuis l'API : renvoie { data, loading, error, reload }.
// Exemple : const { data, loading } = useApi<Book[]>('/categories')
export function useApi<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(url !== null)
  const [error, setError] = useState<ApiError | null>(null)
  const requestId = useRef(0)

  const load = useCallback(async () => {
    if (url === null) return
    const id = ++requestId.current
    setLoading(true)
    setError(null)
    try {
      const result = await api.get<T>(url)
      if (id === requestId.current) setData(result) // ignore les réponses d'anciennes requêtes
    } catch (e) {
      if (id === requestId.current) setError(e instanceof ApiError ? e : new ApiError(0, 'Erreur inattendue.'))
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [url])

  useEffect(() => {
    load()
  }, [load])

  return { data, loading, error, reload: load, setData }
}

// Retarde la mise à jour d'une valeur (recherche pendant la frappe)
export function useDebounce<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

export function useDocumentTitle(title: string) {
  useEffect(() => {
    const previous = document.title
    document.title = title ? `${title} · Dar Lektab` : 'Dar Lektab'
    return () => {
      document.title = previous
    }
  }, [title])
}
