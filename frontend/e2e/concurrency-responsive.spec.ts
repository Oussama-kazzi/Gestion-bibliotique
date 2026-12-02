import { expect, test } from '@playwright/test'
import { apiHeaders, expectNoHorizontalOverflow, login } from './helpers'

test('emprunts simultanés du même exemplaire : un seul réussit', async ({ page }) => {
  await login(page, 'bibliothecaire')
  const headers = await apiHeaders(page)

  const books = await (await page.request.get('/api/staff/books?q=Sapiens&available=1', { headers })).json()
  const copies = await (await page.request.get(`/api/staff/books/${books.data[0].id}/available-copies`, { headers: await apiHeaders(page) })).json()
  const copy = copies.find((c: { status: string }) => c.status === 'disponible')

  // 5 adhérents différents, sans retard et sans pénalité bloquante
  const created = []
  for (let i = 0; i < 5; i++) {
    const res = await page.request.post('/api/staff/members', { headers, data: { first_name: 'Course', last_name: `Test${i}`, email: `course${i}.${Date.now()}@exemple.ma` } })
    created.push((await res.json()).member.id)
  }

  // 5 demandes d'emprunt envoyées EN MÊME TEMPS pour le même exemplaire
  const results = await Promise.all(created.map((memberId) =>
    page.request.post('/api/staff/loans', { headers, data: { member_id: memberId, book_copy_id: copy.id } })))
  const statuses = results.map((r) => r.status()).sort()
  expect(statuses.filter((s) => s === 201)).toHaveLength(1)
  expect(statuses.filter((s) => s === 422)).toHaveLength(4)
})

// Tailles d'écran : téléphone, tablette, portables 13/14/16 pouces, écrans 24/27 pouces
const viewports = [
  ['téléphone S', 360, 780], ['téléphone', 390, 844], ['grand téléphone', 430, 932], ['tablette', 768, 1024], ['tablette paysage', 1024, 768],
  ['portable 13"', 1280, 800], ['portable 14"', 1440, 900], ['portable 16"', 1512, 982], ['écran 24"', 1920, 1080], ['écran 27"', 2560, 1440],
] as const

for (const [name, width, height] of viewports) {
  test(`affichage sans débordement — ${name} (${width}×${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    for (const url of ['/', '/catalogue', '/catalogue/1', '/connexion']) {
      await page.goto(url)
      await page.waitForLoadState('networkidle')
      await expectNoHorizontalOverflow(page)
    }
    await login(page, 'admin')
    for (const url of ['/admin', '/admin/livres', '/admin/emprunts', '/admin/adherents', '/admin/emprunts/nouveau', '/admin/parametres']) {
      await page.goto(url)
      await page.waitForLoadState('networkidle')
      await expectNoHorizontalOverflow(page)
    }
    if (width < 1024) {
      // Menu latéral en tiroir sur petit écran
      await page.getByRole('button', { name: 'Ouvrir le menu' }).click()
      await expect(page.getByRole('link', { name: 'Adhérents' }).last()).toBeVisible()
    }
  })
}
