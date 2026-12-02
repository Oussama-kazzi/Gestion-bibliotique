import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

export const accounts = {
  admin: { email: 'admin@bibliohub.ma', password: 'Admin@2026', home: '/admin' },
  bibliothecaire: { email: 'bibliothecaire1@bibliohub.ma', password: 'Biblio@2026', home: '/gestion' },
  adherent: { email: 'adherent@bibliohub.ma', password: 'Adherent@2026', home: '/espace' },
}

export async function login(page: Page, role: keyof typeof accounts) {
  const a = accounts[role]
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill(a.email)
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(a.password)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(new RegExp(`${a.home}$`))
}

// Erreurs JavaScript et erreurs console pendant le test.
// Les couvertures absentes d'Open Library (404 attendus, remplacés par une couverture générée) sont ignorées.
export function watchConsole(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return
    const text = msg.text()
    if (text.includes('Failed to load resource') || text.includes('openlibrary')) return
    errors.push(text)
  })
  return errors
}

// Aucun débordement horizontal de la page
export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, `pas de défilement horizontal sur ${page.url()}`).toBeLessThanOrEqual(1)
}

// Contrôle d'accessibilité automatique (axe-core) : aucune violation grave ou critique
export async function expectAccessible(page: Page) {
  // Les éléments en cours de fondu ont une opacité partielle : on attend la fin des animations d'entrée
  await page.waitForTimeout(1800)
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
}

// En-têtes pour appeler l'API directement depuis un test, comme le ferait le navigateur
export async function apiHeaders(page: Page): Promise<Record<string, string>> {
  const xsrf = (await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN')?.value ?? ''
  return { Accept: 'application/json', Origin: 'http://localhost:5174', Referer: 'http://localhost:5174/', 'X-XSRF-TOKEN': decodeURIComponent(xsrf) }
}
