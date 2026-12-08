import { defineConfig, devices } from '@playwright/test'

// Tests de bout en bout : un Laravel dédié (port 8001, base "bibliotheque_e2e" recréée avec les données de démo)
// et un serveur Vite dédié (port 5174). La base de développement n'est jamais modifiée.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5174',
    locale: 'fr-FR',
    timezoneId: 'Africa/Casablanca',
    trace: 'retain-on-failure',
    // Carte « Cookies » déjà acceptée : elle ne gêne pas les clics. Elle a son propre test (public.spec.ts).
    storageState: { cookies: [], origins: [{ origin: 'http://localhost:5174', localStorage: [{ name: 'cookies-ok', value: '1' }] }] },
  },
  projects: [
    { name: 'ordinateur', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: [
    {
      // Base e2e recréée puis serveur API
      command: 'node e2e/start-backend.mjs',
      url: 'http://localhost:8001/up',
      timeout: 180_000,
      reuseExistingServer: false,
    },
    {
      command: 'npx vite --port 5174 --strictPort',
      env: { VITE_BACKEND_URL: 'http://localhost:8001' },
      url: 'http://localhost:5174',
      timeout: 60_000,
      reuseExistingServer: false,
    },
  ],
})
