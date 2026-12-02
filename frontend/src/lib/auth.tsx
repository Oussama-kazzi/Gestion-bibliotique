import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, setUnauthorizedHandler } from './api'
import type { Role, User } from './types'

interface AuthContextValue {
  user: User | null
  loading: boolean
  login: (email: string, password: string, remember: boolean) => Promise<User>
  register: (data: Record<string, string>) => Promise<User>
  logout: () => Promise<void>
  refresh: () => Promise<void>
  setUser: (user: User) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

// Page d'accueil de chaque rôle après connexion
export function homeFor(role: Role): string {
  if (role === 'admin') return '/admin'
  if (role === 'bibliothecaire') return '/gestion'
  return '/espace'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const res = await api.get<{ user: User }>('/user')
      setUser(res.user)
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
    // Session expirée pendant l'utilisation : on oublie l'utilisateur (les routes protégées redirigent)
    setUnauthorizedHandler(() => setUser(null))
  }, [refresh])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      refresh,
      setUser,
      login: async (email, password, remember) => {
        const res = await api.post<{ user: User }>('/login', { email, password, remember })
        setUser(res.user)
        return res.user
      },
      register: async (data) => {
        const res = await api.post<{ user: User }>('/register', data)
        setUser(res.user)
        return res.user
      },
      logout: async () => {
        await api.post('/logout').catch(() => undefined)
        setUser(null)
      },
    }),
    [user, loading, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth doit être utilisé dans <AuthProvider>')
  return ctx
}
