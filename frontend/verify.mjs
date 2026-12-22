// Parcours réels (Wikipédia en direct) + contrat des envois /api du lot 1.
// /api est intercepté : ce test vérifie ce que le frontend envoie, pas l'écriture en base (voir api/tests).
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const app = process.env.WIKIAPP_URL ?? 'http://localhost:5174'
const browser = await chromium.launch({ channel: 'chrome' })
const pageSearch = 'https://fr.wikipedia.org/w/rest.php/v1/search/page?*'
const titleSearch = 'https://fr.wikipedia.org/w/rest.php/v1/search/title?*'
// Seulement l'API WikiApp (même origine), pas fr.wikipedia.org/api/…
const isApi = url => url.origin === new URL(app).origin && url.pathname.startsWith('/api/')
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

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
      const sent = []
      let injecting = false
      await page.route(isApi, async route => {
        const request = route.request()
        sent.push({ path: new URL(request.url()).pathname, method: request.method(), body: request.postDataJSON() })
        await route.fulfill({ status: 204 })
      })
      const of = path => sent.filter(event => event.path === path).map(event => event.body)
      // Chaque soumission envoie « pending » à la validation puis son résultat (même event_id) : on lit les résultats.
      const resolved = () => of('/api/searches').filter(body => body.results !== 'pending')
      const settle = () => page.waitForTimeout(150)
      page.on('pageerror', error => consoleIssues.push(error.message))
      page.on('console', message => {
        if (!['error', 'warning'].includes(message.type())) return
        if (injecting && message.location().url.includes('/search/') && message.text().includes('503')) return
        consoleIssues.push(message.text())
      })

      await page.goto(app)
      const input = page.getByRole('textbox', { name: 'Rechercher sur Wikipédia' })
      const history = page.getByRole('heading', { name: 'Ce jour dans l’histoire' })
      await history.waitFor()
      assert.equal(await page.locator('html').getAttribute('data-theme'), colorScheme)
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width)
      assert.equal(await page.locator('.card').count(), 3)

      // Carte du jour : clic compté « on_this_day », aucune recherche.
      const cardLink = page.locator('.card h3 a').first()
      const cardTitle = (await cardLink.getAttribute('aria-label')).replace(' (nouvel onglet)', '')
      const [cardArticle] = await Promise.all([page.waitForEvent('popup'), cardLink.click()])
      await cardArticle.close()
      await settle()
      assert.deepEqual(of('/api/clicks').map(({ title, source }) => ({ title, source })), [{ title: cardTitle, source: 'on_this_day' }])

      await page.keyboard.press('Tab')
      await input.fill('Mercure')
      const suggestions = page.getByRole('list', { name: 'Suggestions Wikipédia' })
      await suggestions.getByRole('link').first().waitFor()
      await input.press('ArrowDown')
      assert.equal(await suggestions.locator('a:focus-visible').count(), 1)
      await page.keyboard.press('Escape')
      await suggestions.waitFor({ state: 'hidden' })
      assert.equal(await page.locator(':focus').getAttribute('id'), 'search-input')
      await settle()
      assert.equal(of('/api/searches').length, 0, 'la frappe seule ne doit rien envoyer')

      // Suggestion : clic compté « suggestion », toujours aucune recherche.
      await input.fill('Mercu')
      const firstLink = suggestions.getByRole('link').first()
      const target = await firstLink.getAttribute('href')
      const suggestionTitle = await firstLink.locator('span').innerText()
      const [article] = await Promise.all([page.waitForEvent('popup'), firstLink.click()])
      await article.waitForURL(target)
      await article.close()
      await settle()
      assert.deepEqual(of('/api/clicks').at(-1).source, 'suggestion')
      assert.equal(of('/api/clicks').at(-1).title, suggestionTitle)
      assert.equal(of('/api/searches').length, 0)
      assert.equal(await history.isVisible(), true)

      // Recherche soumise : un seul envoi, après la réponse, avec le nombre de résultats.
      await input.fill('Mercure')
      await input.press('Enter')
      const mercure = page.locator('.results').getByRole('link', { name: 'Mercure (nouvel onglet)', exact: true })
      await mercure.waitFor()
      await settle()
      const [first] = resolved()
      assert.equal(resolved().length, 1)
      assert.deepEqual(of('/api/searches')[0], { ...first, results: 'pending' })
      assert.equal(first.query, 'Mercure')
      assert.ok(first.results > 0)
      assert.match(first.event_id, uuid)
      assert.deepEqual(Object.keys(first).sort(), ['event_id', 'query', 'results'])
      assert.equal(await page.locator(':focus').getAttribute('id'), 'results-title')

      const [resultArticle] = await Promise.all([page.waitForEvent('popup'), mercure.click()])
      await resultArticle.close()
      await settle()
      assert.equal(of('/api/clicks').at(-1).title, 'Mercure')
      assert.equal(of('/api/clicks').at(-1).source, 'result')

      const toggle = page.getByRole('button', { name: /Activer le thème/ })
      await toggle.click()
      assert.equal(await mercure.isVisible(), true)
      await toggle.click()

      // 0 résultat ; Effacer puis Entrée sur champ vide n'envoie rien.
      await input.fill('zzzzzzqzxwvvkjqzzzz')
      await page.getByRole('button', { name: 'Rechercher', exact: true }).click()
      await page.getByText('Aucun résultat. Essayez d’autres mots-clés.').waitFor()
      await settle()
      assert.equal(resolved().at(-1).results, 0)
      await page.getByRole('button', { name: 'Effacer la recherche' }).click()
      await history.waitFor()
      await input.press('Enter')
      await settle()
      assert.equal(of('/api/searches').length, 4)

      // Échec Wikipédia : results null ; « Réessayer » ne compte pas (hypothèse DEV Q3).
      injecting = true
      await page.route(titleSearch, route => route.fulfill({ status: 503, headers: { 'Access-Control-Allow-Origin': '*' } }))
      await input.fill('Mercure')
      await page.getByText('Suggestions indisponibles. Vous pouvez lancer la recherche.').waitFor({ state: 'attached' })
      await page.unroute(titleSearch)
      await page.route(pageSearch, route => route.fulfill({ status: 503, headers: { 'Access-Control-Allow-Origin': '*' } }))
      await input.press('Enter')
      await page.getByText('Wikipédia est momentanément inaccessible.', { exact: false }).waitFor()
      await page.unroute(pageSearch)
      injecting = false
      await settle()
      assert.equal(resolved().at(-1).results, null)
      await page.getByRole('button', { name: 'Réessayer' }).click()
      await mercure.waitFor()
      await settle()
      assert.equal(of('/api/searches').length, 6)

      // Cas limites QA : 300 caractères, emoji, espaces (trim côté client, normalisation côté serveur).
      for (const value of ['a'.repeat(300), 'Paris 😀', '   Mercure   ']) {
        await input.fill(value)
        await input.press('Enter')
        await page.getByRole('heading', { name: /Résultats pour/ }).waitFor()
        await page.locator('.results, .result-status').first().waitFor()
        await page.waitForFunction(() => !document.querySelector('.spinner'))
        await settle()
        assert.equal(resolved().at(-1).query, value.trim())
      }
      await input.fill('b'.repeat(301))
      assert.equal((await input.inputValue()).length, 300)
      // Limite en points Unicode, comme l'API : 300 emoji acceptés (et non 150), le 301e retiré.
      await input.fill('😀'.repeat(301))
      assert.equal(Array.from(await input.inputValue()).length, 300)

      assert.ok(sent.every(event => event.method === 'POST' && uuid.test(event.body.event_id)))
      // Chaque résultat suit son « pending » (même event_id, même requête) ; identifiants distincts entre événements.
      const pendings = of('/api/searches').filter(body => body.results === 'pending')
      assert.deepEqual(pendings.map(({ event_id, query }) => ({ event_id, query })),
        resolved().map(({ event_id, query }) => ({ event_id, query })))
      const ids = [...pendings, ...of('/api/clicks')].map(body => body.event_id)
      assert.equal(new Set(ids).size, ids.length)
      assert.deepEqual(consoleIssues, [])
      console.log(`${device} ${colorScheme}: OK (${pendings.length} recherches, ${of('/api/clicks').length} clics envoyés)`)
      await context.close()
    }
  }

  // API indisponible : la recherche fonctionne et aucune erreur n'est visible.
  const page = await browser.newPage()
  await page.route(isApi, route => route.fulfill({ status: 503 }))
  await page.goto(app)
  await page.getByRole('textbox', { name: 'Rechercher sur Wikipédia' }).fill('Mercure')
  await page.getByRole('button', { name: 'Rechercher', exact: true }).click()
  const mercure = page.locator('.results').getByRole('link', { name: 'Mercure (nouvel onglet)', exact: true })
  await mercure.waitFor()
  const [popup] = await Promise.all([page.waitForEvent('popup'), mercure.click()])
  await popup.close()
  assert.equal(await page.getByText(/erreur|indisponible|inaccessible/i).count(), 0)
  await page.unroute(isApi)
  await page.route(isApi, route => route.abort())
  await page.getByRole('button', { name: 'Rechercher', exact: true }).click()
  await mercure.waitFor()
  assert.equal(await page.getByText(/erreur|indisponible|inaccessible/i).count(), 0)
  console.log('API indisponible (503 puis coupure réseau) : recherche opérationnelle, aucune erreur visible')

  const feed = await browser.newPage()
  await feed.route('https://fr.wikipedia.org/api/rest_v1/feed/onthisday/**', route =>
    route.fulfill({ status: 503, headers: { 'Access-Control-Allow-Origin': '*' } }))
  await feed.route(isApi, route => route.fulfill({ status: 204 }))
  await feed.goto(app)
  await feed.getByRole('textbox', { name: 'Rechercher sur Wikipédia' }).fill('Mercure')
  await feed.getByRole('button', { name: 'Rechercher', exact: true }).click()
  await feed.locator('.results').getByRole('link', { name: 'Mercure (nouvel onglet)', exact: true }).waitFor()
  assert.equal(await feed.locator('#history-title').count(), 0)
  console.log('Éphéméride indisponible : masquée, recherche réelle opérationnelle')

  // Régression R-STAT-01 (QA Codex, NO GO) : réponses Wikipédia figées et retenues à la demande.
  // Une soumission dont l'affichage est annulé (soumission suivante ou « Effacer ») compte quand même, une seule fois.
  const race = await browser.newPage()
  const cors = { 'Access-Control-Allow-Origin': '*' }
  const raced = []
  const gates = {}
  const gate = q => { let open; gates[q] = new Promise(resolve => { open = resolve }); return open }
  let down = false
  await race.route(isApi, route => {
    raced.push({ path: new URL(route.request().url()).pathname, body: route.request().postDataJSON() })
    return route.fulfill({ status: 204 })
  })
  await race.route('https://fr.wikipedia.org/api/rest_v1/feed/onthisday/**', route => route.fulfill({ status: 503, headers: cors }))
  await race.route(titleSearch, route => route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: '{"pages":[]}' }))
  await race.route(pageSearch, async route => {
    const q = new URL(route.request().url()).searchParams.get('q')
    await gates[q]
    if (down) return route.fulfill({ status: 503, headers: cors })
    const n = { Lente: 2, Rapide: 3, Abandon: 0 }[q] ?? 1
    route.fulfill({ status: 200, contentType: 'application/json', headers: cors,
      body: JSON.stringify({ pages: Array.from({ length: n }, (_, i) => ({ key: `${q}_${i}`, title: `${q} ${i}` })) }) })
  })
  const all = () => raced.filter(event => event.path === '/api/searches').map(event => event.body)
  const searches = () => all().filter(body => body.results !== 'pending')
  const until = async count => {
    for (let i = 0; searches().length < count && i < 100; i++) await race.waitForTimeout(50)
    await race.waitForTimeout(150)
    assert.equal(searches().length, count)
  }
  await race.goto(app)
  const raceInput = race.getByRole('textbox', { name: 'Rechercher sur Wikipédia' })
  const status = race.locator('main p[role="status"]')

  // 1) « Lente » retenue, « Rapide » soumise juste après : seul « Rapide » s'affiche, les deux comptent.
  const openLente = gate('Lente')
  await raceInput.fill('Lente')
  await raceInput.press('Enter')
  await raceInput.fill('Rapide')
  await raceInput.press('Enter')
  await status.getByText('3 résultats affichés.').waitFor({ state: 'attached' })
  await until(1)
  // « Lente » est déjà comptée (pending) alors que Wikipédia n'a pas encore répondu.
  assert.deepEqual(all().filter(b => b.results === 'pending').map(b => b.query), ['Lente', 'Rapide'])
  openLente()
  await until(2)
  assert.deepEqual(searches().map(({ query, results }) => ({ query, results })),
    [{ query: 'Rapide', results: 3 }, { query: 'Lente', results: 2 }])
  assert.equal(await race.getByRole('heading', { name: 'Résultats pour « Rapide »' }).count(), 1)
  assert.equal(await status.innerText(), '3 résultats affichés.')

  // 2) « Abandon » retenue puis « Effacer » : accueil affiché, la soumission compte avec son vrai résultat (0, pas un échec).
  const openAbandon = gate('Abandon')
  await raceInput.fill('Abandon')
  await raceInput.press('Enter')
  await race.getByRole('button', { name: 'Effacer la recherche' }).click()
  await race.locator('#results-title').waitFor({ state: 'detached' })
  openAbandon()
  await until(3)
  assert.deepEqual(searches().at(-1).query, 'Abandon')
  assert.equal(searches().at(-1).results, 0)
  assert.equal(await race.locator('#results-title').count(), 0)

  // 3) Échec Wikipédia : 1 envoi results null ; « Réessayer » (réussi) n'ajoute rien (Q3).
  down = true
  await raceInput.fill('Panne')
  await raceInput.press('Enter')
  await race.getByRole('button', { name: 'Réessayer' }).waitFor()
  await until(4)
  assert.equal(searches().at(-1).results, null)
  down = false
  await race.getByRole('button', { name: 'Réessayer' }).click()
  await status.getByText('1 résultats affichés.').waitFor({ state: 'attached' })
  await until(4)
  assert.equal(new Set(searches().map(event => event.event_id)).size, 4)
  assert.equal(all().filter(b => b.results === 'pending').length, 4)
  console.log('Soumissions rapprochées / annulées : 1 événement chacune (4 distincts, pending puis résultat), « Réessayer » sans doublon')

  // Régression R-STAT-01 (QA Codex, NO GO n° 2) : onglet fermé juste après la soumission, avant la réponse Wikipédia.
  // La soumission est envoyée dès la validation (keepalive) : +1 et non 0. Aucun résultat n'arrive, donc ni 0 ni échec.
  const closing = await browser.newContext()
  const closed = []
  await closing.route(isApi, route => {
    closed.push(route.request().postDataJSON())
    return route.fulfill({ status: 204 })
  })
  await closing.route('https://fr.wikipedia.org/**', route =>
    new URL(route.request().url()).pathname.startsWith('/w/rest.php/v1/search/page') ? undefined // jamais de réponse
      : route.fulfill({ status: 503, headers: cors }))
  const tab = await closing.newPage()
  await tab.goto(app)
  await tab.getByRole('textbox', { name: 'Rechercher sur Wikipédia' }).fill('Fermeture')
  await tab.getByRole('textbox', { name: 'Rechercher sur Wikipédia' }).press('Enter')
  await tab.close()
  await new Promise(resolve => setTimeout(resolve, 300))
  assert.equal(closed.length, 1)
  assert.equal(closed[0].query, 'Fermeture')
  assert.equal(closed[0].results, 'pending')
  assert.match(closed[0].event_id, uuid)
  await closing.close()
  console.log('Onglet fermé avant la réponse Wikipédia : 1 soumission envoyée (pending), aucun résultat inventé')
} finally {
  await browser.close()
}
