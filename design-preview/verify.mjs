import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const preview = process.env.WIKIAPP_URL ?? 'http://localhost:5173'
const browser = await chromium.launch({ channel: 'chrome' })
const evidence = new URL('./evidence/', import.meta.url)
await mkdir(evidence, { recursive: true })
const pageSearch = 'https://fr.wikipedia.org/w/rest.php/v1/search/page?*'
const titleSearch = 'https://fr.wikipedia.org/w/rest.php/v1/search/title?*'

try {
  for (const [device, viewport] of [
    ['desktop', { width: 1440, height: 900 }],
    ['mobile', { width: 390, height: 844 }],
  ]) {
    for (const colorScheme of ['light', 'dark']) {
      const context = await browser.newContext({
        viewport, colorScheme, locale: 'fr-FR', isMobile: device === 'mobile',
        hasTouch: device === 'mobile',
      })
      const page = await context.newPage()
      const consoleIssues = []
      const expectedNetworkErrors = []
      let injecting = false
      page.on('pageerror', error => consoleIssues.push(error.message))
      page.on('console', message => {
        if (!['error', 'warning'].includes(message.type())) return
        const url = message.location().url
        if (injecting && url.includes('/search/') && message.text().includes('503')) {
          expectedNetworkErrors.push(message.text())
        } else {
          consoleIssues.push(message.text())
        }
      })

      await page.goto(preview)
      const input = page.getByRole('textbox', { name: 'Rechercher sur Wikipédia' })
      const history = page.getByRole('heading', { name: 'Ce jour dans l’histoire' })
      await history.waitFor()
      assert.equal(await page.locator('html').getAttribute('data-theme'), colorScheme)
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width)
      assert.equal(await page.locator('time').textContent(), await page.evaluate(() =>
        new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' }).format(new Date())))
      assert.equal(await page.locator('.card').count(), 3)
      await page.locator('.card img').evaluateAll(images => Promise.all(images.map(image => image.decode().catch(() => {}))))
      const filename = new URL(`${device}-${colorScheme === 'light' ? 'clair' : 'sombre'}.png`, evidence)
      await page.screenshot({ path: decodeURIComponent(filename.pathname).replace(/^\/(?=[A-Z]:)/i, '') })

      await page.keyboard.press('Tab')
      assert.equal(await page.locator(':focus-visible').innerText(), 'W\nWikiApp')
      await page.keyboard.press('Tab')
      await page.keyboard.press('Tab')
      await page.keyboard.press('Tab')
      assert.equal(await page.locator(':focus-visible').getAttribute('id'), 'search-input')
      await input.fill('Mercure')
      const suggestions = page.getByRole('list', { name: 'Suggestions Wikipédia' })
      await suggestions.getByRole('link').first().waitFor()
      await input.press('ArrowDown')
      assert.equal(await suggestions.locator('a:focus-visible').count(), 1)
      await page.keyboard.press('Escape')
      await suggestions.waitFor({ state: 'hidden' })
      assert.equal(await page.locator(':focus').getAttribute('id'), 'search-input')

      await input.fill('Mercu')
      const firstLink = suggestions.getByRole('link').first()
      const target = await firstLink.getAttribute('href')
      const [article] = await Promise.all([page.waitForEvent('popup'), firstLink.click()])
      await article.waitForURL(target)
      assert.ok(article.url().startsWith('https://fr.wikipedia.org/wiki/'))
      await article.close()
      assert.equal(await history.isVisible(), true)

      await input.fill('Mercure')
      const realSearch = page.waitForResponse(response => response.url().includes('/search/page?') && response.ok())
      await input.press('Enter')
      await realSearch
      const resultTitle = page.getByRole('heading', { name: 'Résultats pour « Mercure »' })
      await resultTitle.waitFor()
      const mercure = page.locator('.results').getByRole('link', { name: 'Mercure (nouvel onglet)', exact: true })
      await mercure.waitFor()
      assert.equal(await mercure.getAttribute('href'), 'https://fr.wikipedia.org/wiki/Mercure')
      assert.equal(await history.isVisible(), false)
      assert.equal(await page.locator(':focus').getAttribute('id'), 'results-title')

      assert.equal(await mercure.locator('xpath=ancestor::li').locator('img').count(), 0)
      const [resultArticle] = await Promise.all([page.waitForEvent('popup'), mercure.click()])
      await resultArticle.waitForURL('https://fr.wikipedia.org/wiki/Mercure')
      await resultArticle.close()
      const toggle = page.getByRole('button', { name: /Activer le thème/ })
      await toggle.click()
      assert.notEqual(await page.locator('html').getAttribute('data-theme'), colorScheme)
      assert.equal(await mercure.isVisible(), true)
      assert.equal(await input.inputValue(), 'Mercure')
      await toggle.click()

      await input.fill('zzzzzzqzxwvvkjqzzzz')
      await page.getByRole('button', { name: 'Rechercher', exact: true }).click()
      await page.getByText('Aucun résultat. Essayez d’autres mots-clés.').waitFor()
      assert.equal(await input.inputValue(), 'zzzzzzqzxwvvkjqzzzz')
      await page.getByRole('button', { name: 'Effacer la recherche' }).click()
      await history.waitFor()
      await input.press('Enter')
      assert.equal(await history.isVisible(), true)

      injecting = true
      await page.route(titleSearch, route => route.fulfill({ status: 503, headers: { 'Access-Control-Allow-Origin': '*' } }))
      await input.fill('Mercure')
      await page.getByText('Suggestions indisponibles. Vous pouvez lancer la recherche.').waitFor({ state: 'attached' })
      await page.unroute(titleSearch)
      await page.route(pageSearch, async route => {
        await new Promise(resolve => setTimeout(resolve, 350))
        await route.fulfill({ status: 503, headers: { 'Access-Control-Allow-Origin': '*' } })
      })
      await input.press('Enter')
      await page.getByText('Recherche en cours…').waitFor()
      await page.getByText('Wikipédia est momentanément inaccessible.', { exact: false }).waitFor()
      assert.equal(await input.inputValue(), 'Mercure')
      await page.unroute(pageSearch)
      injecting = false
      await page.getByRole('button', { name: 'Réessayer' }).click()
      await mercure.waitFor()

      await page.getByRole('button', { name: 'Connexion' }).click()
      await page.getByRole('dialog').getByText('La connexion n’est pas encore disponible', { exact: false }).waitFor()
      await page.keyboard.press('Escape')
      assert.equal(await page.getByRole('dialog').isVisible(), false)
      assert.equal(await input.inputValue(), 'Mercure')
      assert.deepEqual(consoleIssues, [])
      console.log(`${device} ${colorScheme}: OK (${expectedNetworkErrors.length} erreurs HTTP 503 injectées)`)
      await context.close()
    }
  }

  const page = await browser.newPage()
  await page.route('https://fr.wikipedia.org/api/rest_v1/feed/onthisday/**', route =>
    route.fulfill({ status: 503, headers: { 'Access-Control-Allow-Origin': '*' } }))
  const feedFailure = page.waitForResponse(response => response.url().includes('/onthisday/') && response.status() === 503)
  await page.goto(preview)
  await feedFailure
  assert.equal(await page.locator('#history-title').count(), 0)
  await page.getByRole('textbox', { name: 'Rechercher sur Wikipédia' }).fill('Mercure')
  await page.getByRole('button', { name: 'Rechercher', exact: true }).click()
  await page.locator('.results').getByRole('link', { name: 'Mercure (nouvel onglet)', exact: true }).waitFor()
  console.log('Éphéméride indisponible : masquée, recherche réelle opérationnelle')
} finally {
  await browser.close()
}