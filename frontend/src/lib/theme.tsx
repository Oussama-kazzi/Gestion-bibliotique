import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type ThemeChoice = 'light' | 'dark' | 'system'

const ThemeContext = createContext<{ theme: ThemeChoice; setTheme: (t: ThemeChoice) => void; isDark: boolean }>({
  theme: 'system',
  setTheme: () => {},
  isDark: false,
})

function systemPrefersDark() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
}

function readStored(): ThemeChoice {
  try {
    const value = localStorage.getItem('theme')
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return 'system'
  }
}

// Mode clair / sombre : la classe "dark" est ajoutée sur <html>. Le choix est mémorisé dans le navigateur.
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeChoice>(readStored)
  const [isDark, setIsDark] = useState(() => theme === 'dark' || (theme === 'system' && systemPrefersDark()))

  useEffect(() => {
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && systemPrefersDark())
      document.documentElement.classList.toggle('dark', dark)
      setIsDark(dark)
    }
    apply()
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    media?.addEventListener('change', apply)
    return () => media?.removeEventListener('change', apply)
  }, [theme])

  const setTheme = (t: ThemeChoice) => {
    setThemeState(t)
    try {
      localStorage.setItem('theme', t)
    } catch {
      /* stockage indisponible : le thème reste valable pour la session */
    }
  }

  return <ThemeContext.Provider value={{ theme, setTheme, isDark }}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  return useContext(ThemeContext)
}
