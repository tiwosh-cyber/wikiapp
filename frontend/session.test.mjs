// Régression QA NO GO lot 2 (602f78f) : transitions de session dans Chrome, sans réseau, compte ni base.
// @neon/auth et l'API sont simulés (session lue dans localStorage, retenue par window.qaGate ; historique et
// POST /api/searches servis par Playwright selon le `sub` du Bearer). Lancer : npm run test:session
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'

const base = 'http://127.0.0.1:18357'
const jwt = sub => `h.${Buffer.from(JSON.stringify({ sub, exp: Date.now() / 1000 + 900 })).toString('base64url')}.s`
const tokens = { A: jwt('qa-A'), B: jwt('qa-B') }
const subjectOf = header => Object.keys(tokens).find(s => header === `Bearer ${tokens[s]}`) ?? null
const histories = { A: 'Astronomie', B: 'Géologie' }
const mock = `export const createAuthClient = () => ({
  getSession: async () => { const s = localStorage.getItem('qa-subject'); if (window.qaGate) await window.qaGate
    if (window.qaSessionError === 'throw') throw new Error('QA session down')
    if (window.qaSessionError) return { data: null, error: { status: 503 } }
    return { data: s ? { user: { id: 'qa-' + s, email: s.toLowerCase() + '@example.test' } } : null } },
  token: async () => { const s = localStorage.getItem('qa-subject'); return { data: s ? { token: window.qaTokens[s] } : null } },
  signOut: async () => { localStorage.removeItem('qa-subject'); return {} },
})`

process.env.VITE_NEON_AUTH_URL = 'https://auth.test.invalid'
const vite = await createServer({
  root: import.meta.dirname, configFile: false, logLevel: 'silent', optimizeDeps: { exclude: ['@neon/auth'] },
  server: { host: '127.0.0.1', port: 18357, strictPort: true },
  plugins: [{ name: 'qa-auth', enforce: 'pre', resolveId: id => id === '@neon/auth' ? '\0qa-auth' : null, load: id => id === '\0qa-auth' ? mock : null }],
})
await vite.listen()
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await ctx.addInitScript(t => { window.qaTokens = t }, tokens)
  const posts = []
  let holdA = null // promesse retenant la réponse d'historique de A
  await ctx.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url())
    if (url.origin === base && url.pathname === '/api/history') {
      const s = subjectOf(request.headers().authorization)
      if (!s) return route.fulfill({ status: 401 })
      if (s === 'A' && holdA) await holdA
      return route.fulfill({ json: [{ id: s === 'A' ? 1 : 2, query: histories[s], createdAt: new Date().toISOString() }] })
    }
    if (url.origin === base && url.pathname === '/api/searches') {
      posts.push({ subject: subjectOf(request.headers().authorization), ...request.postDataJSON() })
      return route.fulfill({ status: 204 })
    }
    if (url.origin === base && url.pathname.startsWith('/api/')) return route.fulfill({ status: 204 })
    if (url.origin === base) return route.continue()
    if (url.hostname !== 'fr.wikipedia.org') return route.abort()
    const q = url.searchParams.get('q')
    return route.fulfill({ json: q ? { pages: [{ title: q, key: q, excerpt: 'Article de test' }] } : { selected: [] } })
  })
  const p = await ctx.newPage()
  const main = p.locator('main')
  const relaunch = name => main.getByRole('button', { name: new RegExp(`Relancer.*${name}`) })
  const setUser = user => p.evaluate(u => u ? localStorage.setItem('qa-subject', u) : localStorage.removeItem('qa-subject'), user)
  const gate = () => p.evaluate(() => { window.qaGate = new Promise(r => { window.qaRelease = r }) })
  const release = () => p.evaluate(() => { window.qaRelease(); window.qaGate = null })
  const tabReturn = () => p.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
    document.dispatchEvent(new Event('visibilitychange'))
  })

  // 1. Changement de compte ailleurs, relecture lente : l'historique de B disparaît dès le retour sur l'onglet.
  await p.goto(base + '/compte')
  await setUser('B')
  await p.reload()
  await relaunch('Géologie').waitFor()
  await gate()
  await setUser('A')
  await tabReturn()
  assert.equal(await relaunch('').count(), 0, 'aucun historique pendant la relecture')
  assert.equal(await main.getByText('b@example.test').count(), 0, 'aucune identité pendant la relecture')
  await main.getByText('Vérification de la session…').waitFor()
  await release()
  await relaunch('Astronomie').waitFor()
  assert.equal(await relaunch('Géologie').count(), 0)
  console.log('1. Relecture différée B → A : compte et historique masqués aussitôt, puis historique A seul')

  // 2. Réponse d'historique de A arrivée après l'affichage de B : ignorée.
  let freeA
  holdA = new Promise(r => { freeA = r })
  await p.reload()
  await main.getByText('a@example.test').waitFor()
  await setUser('B')
  await tabReturn()
  await relaunch('Géologie').waitFor()
  freeA(); holdA = null
  await p.waitForTimeout(500)
  assert.equal(await relaunch('Astronomie').count(), 0, 'réponse tardive de A jamais affichée sous B')
  assert.equal(await main.getByText('b@example.test').isVisible(), true)
  console.log('2. Réponse historique tardive de A sous B : ignorée, liste de B intacte')

  // 3. Soumission pendant la lecture initiale d'une session A : rien d'anonyme, envoi avec le jeton de A ensuite.
  await setUser('A')
  const cold = await ctx.newPage()
  await cold.addInitScript(() => { window.qaGate = new Promise(r => { window.qaRelease = r }) })
  await cold.goto(base)
  posts.length = 0
  const coldField = cold.locator('#search-input')
  await coldField.fill('Session en relecture')
  await coldField.press('Enter')
  await cold.getByRole('link', { name: /Session en relecture.*nouvel onglet/ }).waitFor() // recherche publique non bloquée
  assert.deepEqual(posts, [], 'aucun envoi avant l’issue de la session')
  assert.equal(await cold.getByRole('button', { name: 'Connexion', exact: true }).count(), 0, 'pas d’anonyme affiché par défaut')
  await cold.evaluate(() => { window.qaRelease(); window.qaGate = null })
  await cold.getByRole('link', { name: 'Mon espace' }).waitFor()
  for (let i = 0; i < 20 && posts.length < 2; i++) await p.waitForTimeout(100)
  assert.deepEqual(posts.map(e => [e.subject, e.results]), [['A', 'pending'], ['A', 1]])
  assert.equal(new Set(posts.map(e => e.event_id)).size, 1)
  console.log('3. Soumission pendant la lecture initiale (session A) : mise en file, deux phases avec le jeton de A')

  // 4. Relecture au retour d'onglet, anonyme confirmé : l'événement part anonyme après l'issue, sans perte.
  const field = p.locator('#search-input')
  await p.goto(base)
  await setUser(null)
  await gate()
  await tabReturn()
  posts.length = 0
  await field.fill('Visiteur')
  await field.press('Enter')
  await p.getByRole('link', { name: /Visiteur.*nouvel onglet/ }).waitFor()
  assert.deepEqual(posts, [])
  await release()
  for (let i = 0; i < 20 && posts.length < 2; i++) await p.waitForTimeout(100)
  assert.deepEqual(posts.map(e => [e.subject, e.results]), [[null, 'pending'], [null, 1]])
  console.log('4. Soumission pendant la relecture (anonyme confirmé) : deux phases anonymes après l’issue')

  // 5-6. RQ-01 : B toujours connecté, lecture de session en échec (exception, puis 503) : jamais anonyme.
  const header = p.locator('header')
  const waitPosts = async n => { for (let i = 0; i < 20 && posts.length < n; i++) await p.waitForTimeout(100) }
  for (const mode of ['throw', '503']) {
    await setUser('B')
    await p.goto(base)
    await header.getByRole('link', { name: 'Mon espace' }).waitFor()
    await gate()
    await tabReturn()
    posts.length = 0
    await field.fill(`Panne ${mode}`)
    await field.press('Enter')
    await p.getByRole('link', { name: new RegExp(`Panne ${mode}.*nouvel onglet`) }).waitFor()
    await p.evaluate(m => { window.qaSessionError = m }, mode)
    await release()
    await header.getByRole('button', { name: /Session indisponible/ }).waitFor()
    assert.equal(await header.getByRole('button', { name: 'Connexion', exact: true }).count(), 0, 'pas de repli anonyme')
    await field.fill(`Pendant la panne ${mode}`)
    await field.press('Enter')
    await p.getByRole('link', { name: new RegExp(`Pendant la panne ${mode}.*nouvel onglet`) }).waitFor() // recherche publique intacte
    await p.waitForTimeout(500)
    assert.deepEqual(posts, [], 'aucun POST (ni anonyme, ni attribué) tant que le compte est inconnu')
    await p.evaluate(() => { history.pushState(null, '', '/compte'); dispatchEvent(new PopStateEvent('popstate')) })
    await main.getByText('Session momentanément indisponible.', { exact: false }).waitFor()
    assert.equal(await main.getByText('b@example.test').count(), 0, 'identité masquée')
    assert.equal(await relaunch('').count(), 0, 'historique masqué')
    await p.evaluate(() => { window.qaSessionError = null })
    await main.getByRole('button', { name: 'Vérifier à nouveau' }).click()
    await relaunch('Géologie').waitFor()
    await p.waitForTimeout(300)
    assert.deepEqual(posts, [], 'les recherches de la panne ne sont pas attribuées après coup')
    console.log(`${mode === 'throw' ? 5 : 6}. Lecture en échec (${mode}) : état indisponible, données privées masquées, aucun POST, B retrouvé par nouvelle vérification`)
  }

  // 7. RQ-02 : la lecture A ne résout jamais, B est confirmé ensuite : la file part aussitôt sous B.
  await p.goto(base)
  await header.getByRole('link', { name: 'Mon espace' }).waitFor()
  await setUser('A')
  await gate()
  await tabReturn() // lecture A retenue
  posts.length = 0
  await field.fill('File remplacée')
  await field.press('Enter')
  await p.getByRole('link', { name: /File remplacée.*nouvel onglet/ }).waitFor()
  assert.deepEqual(posts, [])
  await setUser('B')
  await p.evaluate(() => { window.qaGate = null }) // la lecture B, elle, répond aussitôt
  await tabReturn()
  await header.getByRole('link', { name: 'Mon espace' }).waitFor()
  await waitPosts(2)
  assert.deepEqual(posts.map(e => [e.subject, e.results]), [['B', 'pending'], ['B', 1]], 'envoi sous B sans attendre la lecture A')
  assert.equal(new Set(posts.map(e => e.event_id)).size, 1)
  await p.evaluate(() => window.qaRelease()) // la lecture A obsolète arrive enfin : ignorée
  await p.waitForTimeout(500)
  assert.equal(posts.length, 2, 'aucun envoi supplémentaire')
  await p.evaluate(() => { history.pushState(null, '', '/compte'); dispatchEvent(new PopStateEvent('popstate')) })
  await relaunch('Géologie').waitFor()
  assert.equal(await relaunch('Astronomie').count(), 0, 'la lecture A obsolète ne remplace pas B')
  console.log('7. Lecture A jamais résolue puis B confirmé : deux phases sous B aussitôt, A tardive ignorée')

  console.log('session.test : OK (7 scénarios)')
} finally {
  await browser.close()
  await vite.close()
}
