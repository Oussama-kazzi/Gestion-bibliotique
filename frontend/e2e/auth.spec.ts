import { expect, test } from '@playwright/test'
import { accounts, apiHeaders, login } from './helpers'

test.describe('authentification et permissions', () => {
  for (const role of ['admin', 'bibliothecaire', 'adherent'] as const) {
    test(`connexion ${role} -> son espace`, async ({ page }) => {
      await login(page, role)
      await expect(page.getByRole('navigation', { name: "Menu de l'application" })).toBeVisible()
    })
  }

  test('mot de passe incorrect : message en français', async ({ page }) => {
    await page.goto('/connexion')
    await page.getByLabel('Adresse e-mail').fill(accounts.adherent.email)
    await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill('mauvais-mot-de-passe')
    await page.getByRole('button', { name: 'Se connecter' }).click()
    await expect(page.getByText('Adresse e-mail ou mot de passe incorrect.')).toBeVisible()
  })

  test('visiteur redirigé vers la connexion puis vers la page demandée', async ({ page }) => {
    await page.goto('/espace/emprunts')
    await expect(page).toHaveURL(/\/connexion\?redirect=%2Fespace%2Femprunts/)
    await page.getByLabel('Adresse e-mail').fill(accounts.adherent.email)
    await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(accounts.adherent.password)
    await page.getByRole('button', { name: 'Se connecter' }).click()
    await expect(page).toHaveURL(/\/espace\/emprunts$/)
  })

  test("un adhérent ne peut pas ouvrir l'administration (frontend ET API)", async ({ page }) => {
    await login(page, 'adherent')
    await page.goto('/admin')
    await expect(page).toHaveURL(/\/espace$/)
    const api = await page.request.get('/api/admin/dashboard', { headers: await apiHeaders(page) })
    expect(api.status()).toBe(403)
  })

  test("le bibliothécaire n'a pas accès aux paramètres sensibles", async ({ page }) => {
    await login(page, 'bibliothecaire')
    const nav = page.getByRole('navigation', { name: "Menu de l'application" })
    await expect(nav.getByRole('link', { name: 'Paramètres' })).toHaveCount(0)
    await expect(nav.getByRole('link', { name: "Journal d'activité" })).toHaveCount(0)
    await page.goto('/admin/parametres')
    await expect(page).toHaveURL(/\/gestion$/)
    expect((await page.request.put('/api/admin/settings', { data: {}, headers: await apiHeaders(page) })).status()).toBe(403)
  })

  test('déconnexion', async ({ page }) => {
    await login(page, 'adherent')
    await page.getByRole('button', { name: 'Menu du compte' }).click()
    await page.getByRole('menuitem', { name: 'Se déconnecter' }).click()
    await expect(page).toHaveURL(/\/connexion/)
    await page.goto('/espace')
    await expect(page).toHaveURL(/\/connexion/)
  })

  test('inscription en ligne', async ({ page }) => {
    await page.goto('/inscription')
    await page.getByLabel('Prénom').fill('Lina')
    await page.getByRole('textbox', { name: 'Nom', exact: true }).fill('Testeuse')
    await page.getByLabel('Adresse e-mail').fill(`lina.${Date.now()}@exemple.ma`)
    await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill('court')
    await page.getByLabel('Confirmer le mot de passe').fill('court')
    await page.getByRole('button', { name: 'Créer mon compte' }).click()
    await expect(page.getByText(/au moins 8 caractères/)).toBeVisible()

    await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill('MotDePasse2026')
    await page.getByLabel('Confirmer le mot de passe').fill('MotDePasse2026')
    await page.getByRole('button', { name: 'Créer mon compte' }).click()
    await expect(page).toHaveURL(/\/espace$/)
    await expect(page.getByRole('heading', { name: /Lina/ })).toBeVisible()
  })
})
