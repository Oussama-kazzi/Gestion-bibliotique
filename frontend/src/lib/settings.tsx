import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from './api'
import type { PublicSettings } from './types'

// Paramètres publics de la bibliothèque (nom, logo, contact, règles de prêt), chargés une fois.
const fallback: PublicSettings = {
  library_name: 'Dar Lektab',
  logo_url: null,
  contact_email: '',
  contact_phone: '',
  contact_address: '',
  opening_hours: '',
  about_text: '',
  loan_duration_days: 14,
  max_active_loans: 3,
  daily_penalty_rate: 5,
  reservation_pickup_days: 3,
  membership_fee: 100,
  membership_duration_months: 12,
  currency: 'MAD',
  default_theme: 'system',
  max_extensions: 1,
  extension_days: 7,
  lost_book_fee: 200,
  max_unpaid_penalties: 50,
}

const SettingsContext = createContext<{ settings: PublicSettings; reload: () => void }>({ settings: fallback, reload: () => {} })

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<PublicSettings>(fallback)

  const reload = () => {
    api.get<PublicSettings>('/settings/public').then(setSettings).catch(() => undefined)
  }

  useEffect(reload, [])

  return <SettingsContext.Provider value={{ settings, reload }}>{children}</SettingsContext.Provider>
}

export function useSettings() {
  return useContext(SettingsContext)
}
