import { expect, test } from '@playwright/test'
import { expectAccessible, expectNoHorizontalOverflow, login, watchConsole } from './helpers'

// Assistant virtuel. Le serveur e2e tourne en mode hors ligne (CHATBOT_AI_ENABLED=false, cf. start-backend.mjs) :
// réponses déterministes construites à partir du vrai catalogue de démonstration.
test.describe('assistant virtuel', () => {
  test('visiteur : suggestions, carte livre, livre inconnu, darija, historique conservé', async ({ page }) => {
    const errors = watchConsole(page)
    await page.goto('/')
    await page.getByRole('button', { name: "Ouvrir l'assistant virtuel" }).click()
    const chat = page.getByRole('dialog', { name: 'Assistant virtuel de la bibliothèque' })
    await expect(chat.getByText(/Je suis l'assistant de Dar Lektab/)).toBeVisible()

    // Suggestion → réponse avec disponibilité réelle et carte vers la fiche
    await chat.getByRole('button', { name: "L'Étranger est-il disponible ?" }).click()
    await expect(chat.getByText(/« L'Étranger » d'Albert Camus/)).toBeVisible()
    await expect(chat.getByText(/Disponible : \d exemplaire|Aucun exemplaire disponible/)).toBeVisible()
    const card = chat.getByRole('link', { name: /L'Étranger/ })
    await expect(card).toHaveAttribute('href', /^\/catalogue\/\d+$/)

    // Livre inexistant : signalé clairement, aucune carte inventée
    await chat.getByLabel('Votre question').fill('Est-ce que Harry Potter et la coupe de feu est disponible ?')
    await chat.getByRole('button', { name: 'Envoyer' }).click()
    await expect(chat.getByText(/Je n'ai pas trouvé exactement|Je ne trouve aucun livre/).last()).toBeVisible()

    // Darija
    await chat.getByLabel('Votre question').fill('ch7al thaman l2ichtirak ? bghit nsjel')
    await chat.getByLabel('Votre question').press('Enter')
    await expect(chat.getByText(/L'adhésion coûte \d+ MAD/)).toBeVisible()

    await expectAccessible(page)

    // La carte ouvre la fiche du livre ; la conversation est conservée pendant la session
    await card.click()
    await expect(page).toHaveURL(/\/catalogue\/\d+$/)
    await expect(page.getByRole('heading', { level: 1, name: "L'Étranger" })).toBeVisible()
    await page.reload()
    await page.getByRole('button', { name: "Ouvrir l'assistant virtuel" }).click()
    await expect(chat.getByText(/L'adhésion coûte/)).toBeVisible()
    // Nouvelle conversation
    await chat.getByRole('button', { name: 'Nouvelle conversation' }).click()
    await expect(chat.getByRole('button', { name: 'Comment réserver un livre ?' })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('téléphone : le panneau tient dans l’écran et se ferme', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 })
    await page.goto('/catalogue')
    await page.getByRole('button', { name: "Ouvrir l'assistant virtuel" }).click()
    const chat = page.getByRole('dialog', { name: 'Assistant virtuel de la bibliothèque' })
    await chat.getByRole('button', { name: 'Livres de programmation disponibles' }).click()
    await expect(chat.getByRole('link', { name: /Clean Code|Introduction to Algorithms|Design Patterns/ }).first()).toBeVisible()
    const box = (await chat.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(375)
    expect(box.y + box.height).toBeLessThanOrEqual(740)
    await expectNoHorizontalOverflow(page)
    await chat.getByRole('button', { name: "Fermer l'assistant" }).click()
    await expect(chat).toHaveCount(0)
    await expect(page.getByRole('button', { name: "Ouvrir l'assistant virtuel" })).toBeVisible()
  })

  test("adhérent : assistant dans l'espace, cartes vers le catalogue de l'espace ; absent pour le personnel", async ({ page }) => {
    await login(page, 'adherent')
    await page.getByRole('button', { name: "Ouvrir l'assistant virtuel" }).click()
    const chat = page.getByRole('dialog', { name: 'Assistant virtuel de la bibliothèque' })
    await chat.getByLabel('Votre question').fill('Les livres de Victor Hugo')
    await chat.getByLabel('Votre question').press('Enter')
    await expect(chat.getByRole('link', { name: /Les Misérables/ })).toHaveAttribute('href', /^\/espace\/catalogue\/\d+$/)
    await page.context().clearCookies()

    await login(page, 'bibliothecaire')
    await expect(page.getByRole('button', { name: "Ouvrir l'assistant virtuel" })).toHaveCount(0)
  })
})
