// Lot 3 : vue /admin dans Chrome, sans réseau, compte ni base (même harnais que session.test.mjs).
// @neon/auth simulé ; /api/me et /api/admin/stats servis par Playwright selon le `sub` du Bearer
// (A = administrateur, B = compte ordinaire → 403). Captures 1440/768/390 clair/sombre dans test-results/admin/.
// Lancer : npm run test:admin
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'

const base = 'http://127.0.0.1:18358'
const jwt = sub => `h.${Buffer.from(JSON.stringify({ sub, exp: Date.now() / 1000 + 900 })).toString('base64url')}.s`
const tokens = { A: jwt('qa-A'), B: jwt('qa-B') }
const subjectOf = header => Object.keys(tokens).find(s => header === `Bearer ${tokens[s]}`) ?? null
const mock = `export const createAuthClient = () => ({
  getSession: async () => { const s = localStorage.getItem('qa-subject')
    return { data: s ? { user: { id: 'qa-' + s, email: s.toLowerCase() + '@example.test' } } : null } },
  token: async () => { const s = localStorage.getItem('qa-subject'); return { data: s ? { token: window.qaTokens[s] } : null } },
  signOut: async () => { localStorage.removeItem('qa-subject'); return {} },
})`
const day = offset => new Date(Date.now() - offset * 864e5).toISOString().slice(0, 10)
const daily = Array.from({ length: 30 }, (_, i) => {
  const searches = (i * 7) % 23, answered = i < 3 ? null : searches - 1
  return { day: day(29 - i), searches, signedIn: Math.floor(searches / 3), anonymous: searches - Math.floor(searches / 3),
    zeroResults: answered ? 1 : 0, failed: searches ? 1 : 0, answered: searches ? answered : (i < 3 ? null : 0), pending: answered === null ? null : 0 }
})
const stats = {
  days: 30, minCount: 5, daily,
  totals: { searches: 320, signedIn: 101, anonymous: 219, failed: 27, previousSearches: 250, answered: 280, zeroResults: 21,
    pending: 2, zeroResultRate: 0.075, unknownDays: 3 },
  topTerms: Array.from({ length: 10 }, (_, i) => ({ label: ['révolution française', 'mercure', 'napoléon ier', 'tour eiffel', 'photosynthèse',
    'marie curie', 'jeux olympiques de 2024', 'victor hugo', 'système solaire', 'la joconde'][i], count: 40 - i * 3 })),
  topArticles: [{ label: 'Révolution française', count: 31 }, { label: 'Mercure (planète)', count: 18 }, { label: 'Tour Eiffel', count: 9 }],
}

process.env.VITE_NEON_AUTH_URL = 'https://auth.test.invalid'
const vite = await createServer({
  root: import.meta.dirname, configFile: false, logLevel: 'silent', optimizeDeps: { exclude: ['@neon/auth'] },
  server: { host: '127.0.0.1', port: 18358, strictPort: true },
  plugins: [{ name: 'qa-auth', enforce: 'pre', resolveId: id => id === '@neon/auth' ? '\0qa-auth' : null, load: id => id === '\0qa-auth' ? mock : null }],
})
await vite.listen()
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await ctx.addInitScript(t => { window.qaTokens = t }, tokens)
  const statsCalls = []
  await ctx.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url())
    const s = subjectOf(request.headers().authorization)
    if (url.origin === base && url.pathname === '/api/me') return s ? route.fulfill({ json: { isAdmin: s === 'A' } }) : route.fulfill({ status: 401 })
    if (url.origin === base && url.pathname === '/api/admin/stats') {
      statsCalls.push({ subject: s, days: url.searchParams.get('days') })
      return !s ? route.fulfill({ status: 401 }) : s === 'A' ? route.fulfill({ json: stats }) : route.fulfill({ status: 403, json: { detail: 'Accès réservé aux administrateurs' } })
    }
    if (url.origin === base && url.pathname === '/api/history') return route.fulfill({ json: [] })
    if (url.origin === base && url.pathname.startsWith('/api/')) return route.fulfill({ status: 204 })
    if (url.origin === base) return route.continue()
    if (url.hostname !== 'fr.wikipedia.org') return route.abort()
    return route.fulfill({ json: { selected: [] } })
  })
  const p = await ctx.newPage()
  const header = p.locator('header.bar'), main = p.locator('main')
  const setUser = user => p.evaluate(u => u ? localStorage.setItem('qa-subject', u) : localStorage.removeItem('qa-subject'), user)

  // 1. Anonyme : pas de lien, /admin direct sans appel aux statistiques.
  await p.goto(base + '/admin')
  await main.getByText('Accès réservé aux administrateurs. Connectez-vous', { exact: false }).waitFor()
  assert.equal(await header.getByRole('link', { name: 'Admin' }).count(), 0)
  assert.deepEqual(statsCalls, [], 'aucun appel sans session')
  console.log('1. Anonyme : lien absent, /admin sans appel ni donnée')

  // 2. Compte ordinaire B : lien absent ; /admin direct → 403 serveur, aucune donnée affichée.
  await setUser('B')
  await p.reload()
  await main.getByText('Accès réservé aux administrateurs.', { exact: true }).waitFor()
  assert.equal(await header.getByRole('link', { name: 'Admin' }).count(), 0, 'lien masqué pour /me.isAdmin = false')
  assert.equal(await main.locator('dl, table, ol').count(), 0, 'aucune donnée pour un 403')
  assert.deepEqual(statsCalls, [{ subject: 'B', days: '30' }])
  console.log('2. Compte ordinaire : lien absent, /admin direct → 403 serveur, aucune donnée')

  // 3. Administrateur A : lien visible, vue complète, puis captures.
  await setUser('A')
  await p.goto(base)
  await header.getByRole('link', { name: 'Admin' }).click()
  assert.equal(new URL(p.url()).pathname, '/admin')
  await main.getByRole('heading', { name: 'Top 10 des mots-clés' }).waitFor()
  assert.equal(await main.locator('#top-terms + ol li').count(), 10)
  assert.equal(await main.locator('table.daily tbody tr').count(), 30)
  const shown = (await main.innerText()).replace(/\s+/g, ' ') // fr-FR : espace fine insécable avant « % »
  for (const text of ['320', '+28 %', '7,5 %', '101 / 219', '3 jour(s) antérieur(s)', 'moins de 5 fois'])
    assert.ok(shown.includes(text), `affiche « ${text} »`)
  assert.equal(await header.getByRole('link', { name: 'Admin' }).getAttribute('aria-current'), 'page')
  console.log('3. Administrateur : lien visible, chiffres, deux Top 10, 30 jours, réserves affichées')

  // 4. Déconnexion depuis /compte puis retour sur /admin : plus de lien ni de données.
  await header.getByRole('link', { name: 'Mon espace' }).click()
  await main.getByRole('button', { name: 'Se déconnecter' }).click()
  await p.evaluate(() => { history.pushState(null, '', '/admin'); dispatchEvent(new PopStateEvent('popstate')) })
  await main.getByText('Connectez-vous avec un compte autorisé', { exact: false }).waitFor()
  assert.equal(await header.getByRole('link', { name: 'Admin' }).count(), 0)
  assert.equal(await main.locator('dl, table').count(), 0)
  console.log('4. Après déconnexion : lien et statistiques retirés')

  await setUser('A')
  for (const [width, height] of [[1440, 900], [768, 1024], [390, 844]]) for (const theme of ['light', 'dark']) {
    await p.setViewportSize({ width, height })
    await p.evaluate(t => localStorage.setItem('wikiapp-theme', t), theme)
    await p.goto(base + '/admin')
    await main.locator('table.daily').waitFor()
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    assert.ok(overflow <= 0, `pas de défilement horizontal de page à ${width}px (${overflow})`)
    await p.screenshot({ path: `test-results/admin/admin-${width}-${theme}.png`, fullPage: true })
  }
  console.log('5. Captures 1440/768/390 clair et sombre, sans débordement horizontal de la page')
  console.log('admin.test : OK (5 scénarios)')
} finally {
  await browser.close()
  await vite.close()
}
