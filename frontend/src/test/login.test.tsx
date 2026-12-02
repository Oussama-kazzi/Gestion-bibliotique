import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../lib/auth'
import { SettingsProvider } from '../lib/settings'
import { LoginPage } from '../pages/public/AuthPages'

// Faux serveur : on remplace fetch pour simuler les réponses de l'API Laravel
function mockApi(handler: (url: string, init?: RequestInit) => { status: number; body: unknown }) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const { status, body } = handler(url, init)
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  }))
}

function renderLogin() {
  document.cookie = 'XSRF-TOKEN=test-token; path=/'
  return render(
    <SettingsProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={['/connexion']}>
          <Routes>
            <Route path="/connexion" element={<LoginPage />} />
            <Route path="/espace" element={<p>Espace adhérent</p>} />
            <Route path="/admin" element={<p>Tableau de bord admin</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </SettingsProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('page de connexion', () => {
  it("affiche l'erreur renvoyée par le serveur sous le champ e-mail", async () => {
    mockApi((url) => url.endsWith('/login')
      ? { status: 422, body: { message: 'Erreur', errors: { email: ['Adresse e-mail ou mot de passe incorrect.'] } } }
      : url.endsWith('/user') ? { status: 401, body: {} } : { status: 200, body: {} })
    renderLogin()
    await userEvent.type(screen.getByLabelText(/Adresse e-mail/), 'x@exemple.ma')
    await userEvent.type(screen.getByLabelText(/Mot de passe/), 'mauvais')
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }))
    expect(await screen.findByText('Adresse e-mail ou mot de passe incorrect.')).toBeInTheDocument()
  })

  it("redirige l'administrateur vers son tableau de bord et envoie le jeton CSRF", async () => {
    const user = { id: 1, name: 'Admin', email: 'admin@bibliohub.ma', role: 'admin', role_label: 'Administrateur', member: null }
    mockApi((url) => url.endsWith('/login') ? { status: 200, body: { user } } : url.endsWith('/user') ? { status: 401, body: {} } : { status: 200, body: {} })
    renderLogin()
    await userEvent.type(screen.getByLabelText(/Adresse e-mail/), 'admin@bibliohub.ma')
    await userEvent.type(screen.getByLabelText(/Mot de passe/), 'Admin@2026')
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }))
    expect(await screen.findByText('Tableau de bord admin')).toBeInTheDocument()

    const loginCall = vi.mocked(fetch).mock.calls.find(([url]) => String(url).endsWith('/login'))!
    expect((loginCall[1]?.headers as Record<string, string>)['X-XSRF-TOKEN']).toBe('test-token')
  })
})
