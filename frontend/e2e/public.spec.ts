import { expect, test } from '@playwright/test'
import { expectAccessible, watchConsole } from './helpers'

test.describe('site public', () => {
  test("page d'accueil : hero, bandeau, catégories, chiffres, FAQ", async ({ page }) => {
    const errors = watchConsole(page)
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('nouveau monde')
    await expect(page.getByRole('heading', { name: 'Explorer les rayons' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Nouveautés' })).toBeVisible()
    // la section « Les incontournables » a été retirée de l'accueil
    await expect(page.getByRole('heading', { name: 'Les incontournables' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Comment emprunter ?' })).toBeVisible()
    // Le nombre de livres d'une catégorie vient de l'API
    await expect(page.locator('section[aria-labelledby="cat-title"] a[href^="/catalogue?category="]').first()).toContainText(/\d+ livres?/)
    // Rayons : la grande carte est « Littérature marocaine » ; 5 cartes en tout. Seules les vraies couvertures
    // sont affichées (0 à 3 : la base de test n'a pas de couvertures téléchargées, la carte reste lisible sans)
    const shelves = page.locator('section[aria-labelledby="cat-title"] a[href^="/catalogue?category="]')
    await expect(shelves).toHaveCount(5)
    await expect(shelves.first()).toHaveAttribute('href', '/catalogue?category=litterature-marocaine')
    await expect(shelves.first()).toContainText('Littérature marocaine')
    expect(await shelves.first().locator('img').count()).toBeLessThanOrEqual(3)
    // FAQ : réponses construites à partir des paramètres réels (14 jours par défaut)
    await page.getByRole('button', { name: "Quelle est la durée d'un emprunt ?" }).click()
    await expect(page.getByText(/^14 jours\./)).toBeVisible()
    // Les catégories mènent au catalogue filtré
    // (la page d'accueil affiche les 8 catégories les plus fournies : on prend la première)
    const category = page.locator('section[aria-labelledby="cat-title"] a[href^="/catalogue?category="]').first()
    const slug = (await category.getAttribute('href'))!.split('=')[1]
    await category.click()
    await expect(page).toHaveURL(`/catalogue?category=${slug}`)
    await page.getByLabel('Rechercher par titre, auteur ou ISBN').fill('Camus')
    await expect(page).toHaveURL(/q=Camus/)
    expect(errors).toEqual([])
  })

  test('parcours : accueil → catégorie → catalogue filtré → fiche livre, puis recherche, tri, pagination', async ({ page }) => {
    const errors = watchConsole(page)
    await page.goto('/')
    const category = page.locator('section[aria-labelledby="cat-title"] a[href^="/catalogue?category="]').first()
    const name = (await category.locator('h3').textContent())!.trim()
    await category.click()
    await expect(page).toHaveURL(/\/catalogue\?category=/)
    await expect(page.getByRole('button', { name: `Retirer le filtre Catégorie : ${name}` })).toBeVisible()
    await expect(page.getByLabel('Catégorie', { exact: true })).not.toHaveValue('')

    // Fiche livre depuis la grille filtrée
    const first = page.locator('[data-book] article a').first()
    const title = (await first.locator('h3').textContent())!.trim()
    await first.click()
    await expect(page).toHaveURL(/\/catalogue\/\d+$/)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()

    // Recherche
    await page.goto('/catalogue')
    await page.getByLabel('Rechercher par titre, auteur ou ISBN').fill('Camus')
    await expect(page).toHaveURL(/q=Camus/)
    await expect(page.getByRole('link', { name: /La Peste/ }).first()).toBeVisible()
    await expect(page.getByText(/^\d+ livres?$/)).toBeVisible()

    // Tri
    await page.getByRole('button', { name: /Retirer le filtre Recherche/ }).click()
    await page.getByLabel('Trier par').selectOption('recent')
    await expect(page).toHaveURL(/sort=recent/)

    // Pagination
    const before = await page.locator('[data-book] h3').first().textContent()
    await page.getByRole('button', { name: /Suivant/ }).click()
    await expect(page).toHaveURL(/page=2/)
    await expect(page.locator('[data-book] h3').first()).not.toHaveText(before!)

    // Vue liste puis état sans résultat
    await page.getByRole('button', { name: 'Vue en liste' }).click()
    await expect(page).toHaveURL(/vue=liste/)
    await page.goto('/catalogue?q=zzzzzzzz')
    await expect(page.getByText('Aucun livre ne correspond à votre recherche')).toBeVisible()
    expect(errors).toEqual([])
  })

  test('couverture manquante : remplacement lisible ; livres accessibles au clavier', async ({ page }) => {
    // Simule l'échec de toutes les images de couverture
    await page.route(/\/storage\/covers\/|covers\.openlibrary\.org/, (route) => route.abort())
    await page.goto('/catalogue')
    const fallback = page.getByRole('img', { name: /^Couverture de « / }).first()
    await expect(fallback).toBeVisible()
    await expect(fallback).toContainText(/\w+/)
    // Navigation au clavier : la recherche puis les fiches sont atteignables avec Tab
    await page.getByLabel('Rechercher par titre, auteur ou ISBN').focus()
    let reachedBook = false
    for (let i = 0; i < 25 && !reachedBook; i++) {
      await page.keyboard.press('Tab')
      reachedBook = await page.evaluate(() => !!document.activeElement?.closest('[data-book]'))
    }
    expect(reachedBook).toBe(true)
  })

  test('mouvement réduit : contenu visible sans animation', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Explorer les rayons' })).toBeVisible()
    // La photo du hero est affichée directement (aucune animation d'entrée en cours)
    const opacity = await page.locator('[data-hero-image]').evaluate((el) => getComputedStyle(el).opacity)
    expect(opacity).toBe('1')
    await ctx.close()
  })

  test('catalogue : filtres, tri, pagination et fiche livre', async ({ page }) => {
    const errors = watchConsole(page)
    await page.goto('/catalogue')
    await expect(page.getByText(/sur 10\d/)).toBeVisible()
    await page.getByLabel('Catégorie', { exact: true }).selectOption('informatique')
    await expect(page.getByRole('link', { name: /Clean Code/ }).first()).toBeVisible()
    await page.getByLabel('Catégorie', { exact: true }).selectOption('')
    await page.getByRole('button', { name: /Suivant/ }).click()
    await expect(page).toHaveURL(/page=2/)

    await page.goto('/catalogue?q=dune')
    await page.getByRole('link', { name: /Dune/ }).first().click()
    await expect(page.getByRole('heading', { level: 1, name: 'Dune' })).toBeVisible()
    await expect(page.getByText('Frank Herbert').first()).toBeVisible()
    await expect(page.getByRole('link', { name: 'Se connecter pour réserver' })).toBeVisible()
    expect(errors).toEqual([])
  })

  test("pages d'information et page introuvable", async ({ page }) => {
    for (const [url, heading] of [['/categories', 'Catégories'], ['/a-propos', 'À propos de Dar Lektab'], ['/contact', 'Contact'], ['/nouveautes', 'Nouveautés'], ['/populaires', 'Livres populaires']]) {
      await page.goto(url)
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
    }
    await page.goto('/cette-page-nexiste-pas')
    await expect(page.getByRole('heading', { name: 'Page introuvable' })).toBeVisible()
  })

  test('aucun lien cassé dans la navigation publique', async ({ page }) => {
    await page.goto('/')
    const hrefs = await page.locator('header a[href^="/"], footer a[href^="/"], main a[href^="/"]').evaluateAll((links) =>
      [...new Set(links.map((a) => a.getAttribute('href')!))])
    expect(hrefs.length).toBeGreaterThanOrEqual(8)
    for (const href of hrefs) {
      await page.goto(href)
      await expect(page.getByRole('heading', { name: 'Page introuvable' }), `lien ${href}`).toHaveCount(0)
    }
  })

  test('accessibilité (axe) : accueil, catalogue, connexion, inscription', async ({ page }) => {
    for (const url of ['/', '/catalogue', '/connexion', '/inscription', '/a-propos']) {
      await page.goto(url)
      await page.waitForLoadState('networkidle')
      await expectAccessible(page)
    }
  })

  test('toujours en mode clair, même si le système est en sombre', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.addInitScript(() => localStorage.setItem('theme', 'dark')) // ancien choix mémorisé
    await page.goto('/')
    await expect(page.getByRole('button', { name: /Thème/ })).toHaveCount(0)
    await expect(page.locator('html')).not.toHaveClass(/dark/)
    await expectAccessible(page)
  })
})

test.describe('carte cookies', () => {
  test.use({ storageState: { cookies: [], origins: [] } }) // premier passage : rien n'a encore été accepté

  test("affichée au premier passage, détail dépliable, ne revient plus une fois acceptée", async ({ page }) => {
    await page.goto('/')
    const card = page.getByRole('region', { name: 'Information sur les cookies' })
    await expect(card).toBeVisible()
    await card.getByRole('button', { name: 'En savoir plus' }).click()
    await expect(card.getByText('XSRF-TOKEN')).toBeVisible()
    await card.getByRole('button', { name: "J'ai compris" }).click()
    await expect(card).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(card).toHaveCount(0)
  })
})
