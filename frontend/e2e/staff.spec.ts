import { expect, test, type Page } from '@playwright/test'
import { apiHeaders, expectAccessible, login, watchConsole } from './helpers'

async function availableBarcode(page: Page, query: string): Promise<string> {
  const books = await (await page.request.get(`/api/staff/books?q=${encodeURIComponent(query)}&available=1`, { headers: await apiHeaders(page) })).json()
  const copies = await (await page.request.get(`/api/staff/books/${books.data[0].id}/available-copies`, { headers: await apiHeaders(page) })).json()
  return copies.find((c: { status: string }) => c.status === 'disponible').barcode
}

test.describe('bibliothécaire', () => {
  test.beforeEach(async ({ page }) => login(page, 'bibliothecaire'))

  test('inscription au guichet, emprunt complet, reçu, puis retour', async ({ page }) => {
    const errors = watchConsole(page)
    // 1. Inscrire un adhérent
    await page.goto('/gestion/adherents?nouveau=1')
    const dialog = page.getByRole('dialog', { name: 'Inscrire un adhérent' })
    await dialog.getByLabel('Prénom').fill('Karim')
    await dialog.getByRole('textbox', { name: 'Nom', exact: true }).fill('Guichet')
    await dialog.getByLabel('Adresse e-mail').fill(`karim.${Date.now()}@exemple.ma`)
    await dialog.getByRole('checkbox').check()
    await dialog.getByRole('button', { name: 'Inscrire' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Karim Guichet' })).toBeVisible()

    // 2. Nouvel emprunt depuis la fiche : l'adhérent est déjà sélectionné, il reste à scanner le livre
    const barcode = await availableBarcode(page, 'Germinal')
    await page.getByRole('link', { name: 'Nouvel emprunt' }).click()
    await expect(page.locator('dd', { hasText: 'Karim Guichet' })).toBeVisible()
    await expect(page.getByText(/Adhésion valide jusqu'au/)).toBeVisible()
    await page.getByLabel(/Scanner ou saisir/).fill(barcode)
    await page.getByRole('button', { name: 'Rechercher', exact: true }).click()
    await expect(page.locator('dd', { hasText: 'Germinal' })).toBeVisible()
    await page.getByRole('button', { name: "Confirmer l'emprunt" }).click()

    // 3. Reçu imprimable
    await expect(page).toHaveURL(/\/gestion\/emprunts\/\d+\/recu/)
    await expect(page.getByText("Reçu d'emprunt").first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Imprimer le reçu' })).toBeVisible()

    // 4. Retour par scan, depuis le scanner du Poste de prêt (exemplaire emprunté -> écran de retour)
    await page.goto('/gestion')
    await page.getByLabel(/Scanner ou saisir/).fill(barcode)
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/gestion\/retours/)
    await expect(page.getByText('Emprunt trouvé')).toBeVisible()
    await page.getByRole('button', { name: 'Enregistrer le retour' }).click()
    await expect(page.getByText(/Retour enregistré/).first()).toBeVisible()
    await expect(page.getByText('Aucun retard.')).toBeVisible()

    // 5. Retour en double impossible : l'exemplaire n'est plus emprunté
    await page.getByLabel(/Scanner ou saisir/).fill(barcode)
    await page.keyboard.press('Enter')
    await expect(page.getByText("Cet exemplaire n'est pas emprunté actuellement.")).toBeVisible()
    expect(errors).toEqual([])
  })

  test('menu du bibliothécaire : 7 pages, actions du guichet sur les pages', async ({ page }) => {
    const nav = page.getByRole('navigation', { name: "Menu de l'application" })
    const links = await nav.getByRole('link').evaluateAll((as) => as.map((a) => a.getAttribute('href')!).filter((h) => h.startsWith('/gestion')))
    expect(links).toEqual(['/gestion', '/gestion/emprunts', '/gestion/reservations', '/gestion/penalites', '/gestion/livres', '/gestion/adherents', '/gestion/rapports'])
    // Retour accessible depuis la liste des emprunts ; « Emprunts » reste allumé dans le menu
    await page.goto('/gestion/emprunts')
    await page.getByRole('link', { name: 'Retour', exact: true }).click()
    await expect(page).toHaveURL(/\/gestion\/retours$/)
    await expect(nav.getByRole('link', { name: 'Emprunts' })).toHaveClass(/bg-ivory/)
  })

  test('page Retours : un exemplaire non emprunté est refusé', async ({ page }) => {
    const errors = watchConsole(page)
    const barcode = await availableBarcode(page, 'Germinal')
    await page.goto('/gestion/retours')
    await page.getByLabel(/Scanner ou saisir/).fill(barcode)
    await page.keyboard.press('Enter')
    await expect(page.getByText("Cet exemplaire n'est pas emprunté actuellement.")).toBeVisible()
    expect(errors).toEqual([])
  })

  test('emprunt refusé pour un adhérent au compte suspendu', async ({ page }) => {
    await page.goto('/gestion/emprunts/nouveau')
    await page.getByLabel('Rechercher un adhérent').fill('Tahiri')
    await page.getByRole('option', { name: /Tahiri/ }).click()
    await expect(page.getByText('Emprunt impossible')).toBeVisible()
    await expect(page.getByText('Le compte de cet adhérent est suspendu.')).toBeVisible()
    await expect(page.getByRole('button', { name: "Confirmer l'emprunt" })).toBeDisabled()
  })

  test('poste de prêt, réservations et pénalités (paiement partiel + reçu)', async ({ page }) => {
    const errors = watchConsole(page)
    await page.goto('/gestion')
    await expect(page.getByRole('heading', { name: 'Poste de prêt' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Emprunts en retard' })).toBeVisible()

    await page.goto('/gestion/reservations')
    await expect(page.getByRole('row').nth(1)).toBeVisible()

    await page.goto('/gestion/penalites')
    await page.getByRole('button', { name: 'Encaisser' }).first().click()
    const dialog = page.getByRole('dialog', { name: 'Encaisser une pénalité' })
    await dialog.getByLabel('Montant (MAD)').fill('1')
    await dialog.getByRole('button', { name: 'Enregistrer le paiement' }).click()
    await expect(dialog.getByText(/Paiement de 1,00 MAD enregistré/)).toBeVisible()
    await dialog.getByRole('link', { name: 'Voir le reçu' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Reçu de paiement', exact: true })).toBeVisible()
    await expectAccessible(page)
    expect(errors).toEqual([])
  })
})

test.describe('administrateur', () => {
  test.beforeEach(async ({ page }) => login(page, 'admin'))

  test("accueil = poste de prêt ; statistiques dans « Statistiques et rapports »", async ({ page }) => {
    const errors = watchConsole(page)
    await expect(page.getByRole('heading', { level: 1, name: 'Poste de prêt' })).toBeVisible()
    await page.goto('/admin/rapports')
    await expect(page.getByRole('tab', { name: "Vue d'ensemble" })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByText('Pénalités encaissées')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Emprunts et retours par mois' })).toBeVisible()
    await expect(page.locator('.recharts-surface').first()).toBeVisible()
    expect(await page.locator('.recharts-surface').count()).toBe(3)
    await expectAccessible(page)
    expect(errors).toEqual([])
  })

  test("toutes les pages de l'administration se chargent sans erreur", async ({ page }) => {
    const errors = watchConsole(page)
    const nav = page.getByRole('navigation', { name: "Menu de l'application" })
    const links = await nav.getByRole('link').evaluateAll((as) => as.map((a) => a.getAttribute('href')!).filter((h) => h.startsWith('/admin')))
    // Menu simplifié : 11 entrées (au lieu de 17)
    expect(links.length).toBe(11)
    for (const href of links) {
      await page.goto(href)
      await expect(page.getByRole('heading', { level: 1 }), href).toBeVisible()
      await expect(page.getByText('Impossible de charger les données'), href).toHaveCount(0)
      await expect(page.getByText('Page introuvable'), href).toHaveCount(0)
    }
    expect(errors).toEqual([])
  })

  test('anciennes adresses redirigées vers les pages regroupées', async ({ page }) => {
    const redirects: [string, RegExp, string][] = [
      ['/admin/poste', /\/admin$/, 'Poste de prêt'],
      ['/admin/auteurs', /referentiels\?type=auteurs$/, 'Auteurs et catégories'],
      ['/admin/editeurs', /referentiels\?type=editeurs$/, 'Auteurs et catégories'],
      ['/admin/abonnements', /adherents\?vue=abonnements$/, 'Adhérents'],
      ['/admin/parametres-compte', /\/admin\/profil$/, 'Mon compte'],
    ]
    for (const [from, to, heading] of redirects) {
      await page.goto(from)
      await expect(page, from).toHaveURL(to)
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
    }
    await page.goto('/admin/abonnements')
    await expect(page.getByRole('tab', { name: 'Abonnements' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByText("Recettes de l'année")).toBeVisible()
    await page.goto('/admin/referentiels?type=editeurs')
    await expect(page.getByRole('tab', { name: 'Éditeurs' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('button', { name: 'Ajouter un éditeur' })).toBeVisible()
  })

  test('créer un livre (ISBN en double détecté), ajouter des exemplaires', async ({ page }) => {
    await page.goto('/admin/livres/nouveau')
    await page.getByLabel('ISBN').fill('9782070360024')
    await page.getByLabel('Titre').click()
    await expect(page.getByText('ISBN déjà présent')).toBeVisible()

    await page.getByLabel('Titre').fill('Livre de test E2E')
    await page.getByLabel('ISBN').fill('9780306406157')
    await page.getByLabel('Auteur(s)').fill('Camus')
    await page.getByRole('option', { name: 'Albert Camus' }).click()
    await page.getByLabel('Catégorie').selectOption({ label: 'Romans classiques' })
    await page.getByRole('button', { name: 'Ajouter le livre' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Livre de test E2E' })).toBeVisible()

    await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
    await page.getByRole('dialog').getByLabel("Nombre d'exemplaires").fill('2')
    await page.getByRole('dialog').getByRole('button', { name: 'Ajouter' }).click()
    await expect(page.getByText('2 exemplaire(s) ajouté(s).')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Exemplaires physiques (2)' })).toBeVisible()
  })

  test('rapport avec export PDF et Excel', async ({ page }) => {
    await page.goto('/admin/rapports')
    await page.getByRole('tab', { name: 'Rapports détaillés' }).click()
    // Période par défaut : le mois en cours
    await expect(page.getByText(/\d+ ligne\(s\)/)).toBeVisible()
    for (const [button, ext] of [['PDF', '.pdf'], ['Excel', '.xlsx']]) {
      const download = page.waitForEvent('download')
      await page.getByRole('button', { name: button }).click()
      expect((await download).suggestedFilename()).toMatch(new RegExp(`${ext.replace('.', '\\.')}$`))
    }
    // Sur une très longue période, le PDF est refusé proprement (limite mémoire) ; l'export Excel reste possible
    await page.getByLabel('Du', { exact: true }).fill('2025-01-01')
    await expect(page.getByText(/\d{3,} ligne\(s\)/)).toBeVisible()
    await page.getByRole('button', { name: 'PDF' }).click()
    await expect(page.getByText(/le PDF est limité à 500 lignes/)).toBeVisible()
  })

  test('paramètres : la modification s\'applique au site public', async ({ page }) => {
    await page.goto('/admin/parametres')
    await page.getByLabel("Durée d'emprunt (jours)").fill('21')
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByText(/Paramètres enregistrés/)).toBeVisible()
    await page.goto('/a-propos')
    await expect(page.getByText('21 jours')).toBeVisible()
    // Remise à la valeur par défaut
    await page.goto('/admin/parametres')
    await page.getByLabel("Durée d'emprunt (jours)").fill('14')
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByText(/Paramètres enregistrés/)).toBeVisible()
  })

  test('annulation de pénalité avec motif obligatoire, visible dans le journal', async ({ page }) => {
    await page.goto('/admin/penalites')
    await page.getByRole('button', { name: 'Annuler' }).first().click()
    const dialog = page.getByRole('dialog', { name: 'Annuler la pénalité' })
    await expect(dialog.getByRole('button', { name: 'Annuler la pénalité' })).toBeDisabled()
    await dialog.getByLabel(/Motif/).fill('Erreur de saisie au guichet')
    await dialog.getByRole('button', { name: 'Annuler la pénalité' }).click()
    await expect(page.getByText('Pénalité annulée.')).toBeVisible()
    await page.goto('/admin/journal')
    await expect(page.getByText(/Annulation de la pénalité/).first()).toBeVisible()
  })
})
