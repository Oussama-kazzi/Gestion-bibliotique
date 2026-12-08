import { ChevronDown, Cookie } from 'lucide-react'
import { useState } from 'react'
import { Button } from './ui/Button'

const KEY = 'cookies-ok'

// Carte d'information sur les cookies, affichée une fois par navigateur (en bas à gauche, sous les toasts).
// Le site n'utilise que des cookies indispensables à son fonctionnement (session, sécurité) et aucun traceur :
// ils ne demandent pas de consentement, d'où un simple « J'ai compris » et pas de bouton « Refuser »
// (refuser ne désactiverait rien).
export function CookieNotice() {
  const [visible, setVisible] = useState(() => {
    try { return localStorage.getItem(KEY) !== '1' } catch { return true }
  })
  const [details, setDetails] = useState(false)
  if (!visible) return null

  const accept = () => {
    try { localStorage.setItem(KEY, '1') } catch { /* stockage indisponible : la carte reviendra au prochain chargement */ }
    setVisible(false)
  }

  return (
    <section
      role="region"
      aria-label="Information sur les cookies"
      className="no-print animate-fade-in fixed bottom-24 left-4 right-4 z-40 sm:bottom-4 max-w-md rounded-2xl border border-line/80 bg-surface p-5 shadow-xl sm:right-auto"
    >
      <div className="flex gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" aria-hidden>
          <Cookie className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 className="font-semibold text-ink">Cookies</h2>
          <p className="mt-1 text-sm text-ink-2">
            Dar Lektab utilise uniquement des cookies <strong className="font-medium text-ink">indispensables</strong> au
            fonctionnement du site : votre connexion et la sécurité des formulaires. Aucun cookie publicitaire ni de mesure
            d'audience.
          </p>
        </div>
      </div>

      {details && (
        <ul id="cookies-details" className="mt-4 space-y-2 rounded-xl bg-surface-2 p-3 text-xs text-ink-2">
          <li><span className="font-mono text-ink">dar-lektab-session</span> · garde votre connexion ouverte ; il expire après une période d'inactivité ou à la déconnexion.</li>
          <li><span className="font-mono text-ink">XSRF-TOKEN</span> · protège les formulaires contre les envois frauduleux.</li>
          <li><span className="font-mono text-ink">Stockage local</span> · retient vos préférences d'affichage (menu replié, cette carte) sur cet appareil uniquement.</li>
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setDetails(!details)}
          aria-expanded={details}
          aria-controls="cookies-details"
          className="mr-auto inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-brand-600 hover:bg-surface-3"
        >
          {details ? 'Masquer le détail' : 'En savoir plus'}
          <ChevronDown className={`size-4 transition-transform ${details ? 'rotate-180' : ''}`} aria-hidden />
        </button>
        <Button onClick={accept}>J'ai compris</Button>
      </div>
    </section>
  )
}
