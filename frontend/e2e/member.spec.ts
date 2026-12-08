import { expect, test } from '@playwright/test'
import { expectAccessible, login, watchConsole } from './helpers'

test.describe('espace adhérent', () => {
  test.beforeEach(async ({ page }) => login(page, 'adherent'))

  test('tableau de bord avec données réelles', async ({ page }) => {
    const errors = watchConsole(page)
    await page.reload()
    await expect(page.getByRole('heading', { name: /Bonjour|Bonsoir/ })).toBeVisible()
    await expect(page.getByText('Votre réservation est disponible')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Mes emprunts en cours' })).toBeVisible()
    await expectAccessible(page)
    expect(errors).toEqual([])
  })

  test('toutes les pages du menu adhérent se chargent', async ({ page }) => {
    const errors = watchConsole(page)
    const nav = page.getByRole('navigation', { name: "Menu de l'application" })
    // Menu simplifié : 7 entrées, sans sous-titres (notifications dans la cloche)
    await expect(nav.getByRole('link')).toHaveCount(8) // + le logo (lien vers le site public)
    const pages: [string, RegExp][] = [
      ['Catalogue', /espace\/catalogue/], ['Mes emprunts', /emprunts/], ['Mes réservations', /reservations/],
      ['Mes favoris', /favoris/], ['Ma carte', /carte/], ['Mon compte', /profil/], ['Accueil', /espace$/],
    ]
    for (const [label, url] of pages) {
      await page.getByRole('navigation', { name: "Menu de l'application" }).getByRole('link', { name: label }).click()
      await expect(page).toHaveURL(url)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByText('Impossible de charger les données')).toHaveCount(0)
    }
    expect(errors).toEqual([])
  })

  test('mes emprunts : onglet pénalités et anciennes adresses', async ({ page }) => {
    const errors = watchConsole(page)
    await page.goto('/espace/emprunts')
    await page.getByRole('tab', { name: 'Pénalités' }).click()
    await expect(page).toHaveURL(/\/espace\/penalites$/)
    await expect(page.getByText('Reste à payer')).toBeVisible()
    // La page « Mes emprunts » reste allumée dans le menu
    await expect(page.getByRole('navigation', { name: "Menu de l'application" }).getByRole('link', { name: 'Mes emprunts' })).toHaveClass(/bg-ivory/)
    // Ancienne page « Paramètres » -> « Mon compte » (préférences et mot de passe compris)
    await page.goto('/espace/parametres')
    await expect(page).toHaveURL(/\/espace\/profil$/)
    await expect(page.getByRole('heading', { name: 'Changer le mot de passe' })).toBeVisible()
    // Les notifications restent accessibles (cloche -> historique)
    await page.goto('/espace/notifications')
    await expect(page.getByRole('heading', { level: 1, name: 'Notifications' })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('réserver un livre puis annuler', async ({ page }) => {
    await page.goto('/espace/catalogue?q=Fondation')
    await page.getByRole('link', { name: /Fondation/ }).first().click()
    await page.getByRole('button', { name: 'Réserver' }).click()
    await expect(page.getByText('Réservation enregistrée')).toBeVisible()
    await expect(page.getByText(/Réservation : En attente/)).toBeVisible()
    // Une deuxième réservation du même livre est impossible (le bouton disparaît)
    await expect(page.getByRole('button', { name: 'Réserver' })).toHaveCount(0)

    await page.goto('/espace/reservations')
    const row = page.getByRole('row', { name: /Fondation/ })
    await row.getByRole('button', { name: 'Annuler' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Annuler la réservation' }).click()
    await expect(page.getByText('Réservation annulée.')).toBeVisible()
    await expect(row.getByText('Annulée', { exact: true })).toBeVisible()
  })

  test('favoris et carte avec QR code', async ({ page }) => {
    await page.goto('/espace/catalogue?q=Hobbit')
    await page.getByRole('link', { name: /Le Hobbit/ }).first().click()
    const button = page.getByRole('button', { name: /^(Ajouter aux|Retirer des) favoris$/ })
    const before = await button.textContent()
    await button.click()
    await expect(button).not.toHaveText(before!)

    await page.goto('/espace/carte')
    await expect(page.getByText(/BH-\d{6}/).first()).toBeVisible()
    await expect(page.getByLabel(/QR code du numéro/)).toBeVisible()
  })

  test('notifications : tout marquer comme lu', async ({ page }) => {
    await page.goto('/espace/notifications')
    await page.getByRole('button', { name: 'Tout marquer comme lu' }).click()
    await expect(page.getByRole('button', { name: /Notifications \(\d+ non lues\)/ })).toHaveCount(0)
  })
})
