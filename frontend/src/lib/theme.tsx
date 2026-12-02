import { createContext, useContext, useEffect, type ReactNode } from 'react'

// Le site est toujours en mode clair : le mode sombre a été retiré (aucun bouton, et le réglage
// « sombre » du système est ignoré). Les styles `dark:` restent dans le code mais ne s'activent plus.
const ThemeContext = createContext<{ isDark: boolean }>({ isDark: false })

export function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.remove('dark')
    try {
      localStorage.removeItem('theme') // ancien choix « sombre » mémorisé par le navigateur
    } catch {
      /* stockage indisponible : rien à nettoyer */
    }
  }, [])

  return <ThemeContext.Provider value={{ isDark: false }}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  return useContext(ThemeContext)
}
