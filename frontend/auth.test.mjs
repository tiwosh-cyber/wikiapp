// Contrat jeton ↔ compteurs de src/api.ts + src/auth.ts, sans réseau ni compte : @neon/auth est remplacé par
// un faux client dont GET /token est piloté ici, et fetch est intercepté. Lancer : npm run test:auth
import assert from 'node:assert/strict'
import { createServer } from 'vite'

process.env.VITE_NEON_AUTH_URL = 'http://auth.test' // active `auth` dans src/auth.ts
const fake = { token: async () => ({ data: null }) }
globalThis.fakeAuth = fake
const vite = await createServer({
  configFile: false, root: import.meta.dirname, logLevel: 'silent', appType: 'custom',
  server: { middlewareMode: true, hmr: false },
  // Sans noExternal, Vite SSR externalise @neon/auth avant resolveId : le vrai SDK serait chargé à la place du faux.
  ssr: { noExternal: ['@neon/auth'] },
  plugins: [{
    name: 'fake-neon-auth', enforce: 'pre',
    resolveId: id => id === '@neon/auth' ? '\0fake-neon-auth' : null,
    load: id => id === '\0fake-neon-auth' ? 'export const createAuthClient = () => globalThis.fakeAuth' : null,
  }],
})

const sent = []
globalThis.fetch = async (url, init) => {
  sent.push({ url, auth: init.headers.Authorization ?? null, body: JSON.parse(init.body) })
  return new Response(null, { status: 204 })
}
const jwt = (name, exp = Date.now() / 1000 + 900) =>
  `h.${Buffer.from(JSON.stringify({ sub: name, exp })).toString('base64url')}.s`
const A = jwt('A'), B = jwt('B')
const flush = () => new Promise(resolve => setTimeout(resolve))

try {
  const { countSearch } = await vite.ssrLoadModule('/src/api.ts')
  const { auth, authToken, forgetToken } = await vite.ssrLoadModule('/src/auth.ts')
  // Garde-fou : sinon les scénarios « rien n'est envoyé » passeraient à vide (auth null ou vrai SDK).
  assert.equal(auth, fake, 'src/auth.ts doit utiliser le faux client (VITE_NEON_AUTH_URL + alias @neon/auth)')
  const searches = () => sent.filter(e => e.url === '/api/searches')
  const reset = () => { sent.length = 0; forgetToken('A') } // compte A affiché

  // 1. Connecté mais GET /token en panne ou session expirée : rien n'est envoyé, surtout pas en anonyme.
  for (const failure of [async () => { throw new Error('réseau') }, async () => ({ data: null })]) {
    reset(); fake.token = failure
    countSearch('Panne', true)(3)
    await flush()
    assert.deepEqual(searches(), [], 'aucun repli anonyme sans jeton')
  }

  // 2. Anonyme : envoi synchrone sans Authorization, inchangé, et sans demander de jeton.
  reset(); fake.token = async () => { throw new Error('ne doit pas être appelé') }
  countSearch('Libre', false)
  assert.equal(searches().length, 1)
  assert.equal(searches()[0].auth, null)

  // 3. Jeton préchargé : la phase « pending » part sans attendre (onglet fermé aussitôt), avec Bearer.
  reset(); fake.token = async () => ({ data: { token: A } })
  assert.equal(await authToken(), A)
  let calls = 0
  fake.token = async () => { calls++; return { data: { token: A } } }
  countSearch('Rapide', true)
  assert.equal(searches().length, 1, 'envoi synchrone depuis le cache')
  assert.equal(searches()[0].auth, `Bearer ${A}`)
  assert.equal(calls, 0, 'cache utilisé, pas de GET /token')

  // 4. Changement de compte entre les deux phases : l'événement garde son propriétaire et son jeton.
  const finishA = countSearch('De A', true)
  forgetToken('B'); fake.token = async () => ({ data: { token: B } })
  assert.equal(await authToken(), B)
  finishA(2)
  countSearch('De B', true)(5)
  await flush()
  const byEvent = Object.groupBy(searches(), e => e.body.event_id)
  for (const events of Object.values(byEvent)) assert.equal(new Set(events.map(e => e.auth)).size, 1, 'un seul jeton par event_id')
  const owner = q => searches().filter(e => e.body.query === q).map(e => e.auth)
  assert.deepEqual(owner('De A'), [`Bearer ${A}`, `Bearer ${A}`])
  assert.deepEqual(owner('De B'), [`Bearer ${B}`, `Bearer ${B}`])

  // 5. GET /token de A encore en vol quand le compte change : jeton ni mis en cache ni utilisé.
  reset()
  let release
  fake.token = () => new Promise(resolve => { release = () => resolve({ data: { token: A } }) })
  const finish = countSearch('Course', true)
  await flush()
  forgetToken('B') // déconnexion de A, puis connexion de B
  release(); finish(1)
  await flush()
  assert.deepEqual(searches(), [], 'jeton du compte précédent jamais envoyé')
  fake.token = async () => ({ data: { token: B } })
  assert.equal(await authToken(), B, 'le cache ne garde pas le jeton de A')

  // 6. Jeton du cache proche de l'expiration (< 60 s) : non réutilisé, on redemande.
  reset(); fake.token = async () => ({ data: { token: jwt('A', Date.now() / 1000 + 30) } })
  await authToken()
  fake.token = async () => ({ data: { token: A } })
  countSearch('Expire', true)
  assert.equal(searches().length, 0, 'pas d’envoi synchrone avec un jeton presque expiré')
  await flush()
  assert.equal(searches()[0].auth, `Bearer ${A}`)

  // 7. Session en relecture (compte inconnu) : aucun jeton demandé ni rendu, rien n'est envoyé.
  reset(); forgetToken(); calls = 0
  fake.token = async () => { calls++; return { data: { token: A } } }
  assert.equal(await authToken(), null)
  assert.equal(calls, 0, 'pas de GET /token sans compte confirmé')

  // 8. Session changée ailleurs (cookie de B) alors que A est affiché : jeton de B ni rendu ni mis en cache.
  reset(); fake.token = async () => ({ data: { token: B } })
  assert.equal(await authToken(), null, 'jeton d’un autre compte refusé')
  countSearch('Mauvais compte', true)(1)
  await flush()
  assert.deepEqual(searches(), [])

  console.log('auth.test : OK (8 scénarios)')
} finally {
  await vite.close()
}
