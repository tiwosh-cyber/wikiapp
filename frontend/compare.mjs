// Critère lot 1 : captures de frontend et de design-preview identiques pixel par pixel,
// prises dans la même exécution avec des réponses Wikipédia figées par le test
// (première réponse réelle mise en cache puis servie à l'identique aux deux applications).
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const apps = {
  preview: process.env.PREVIEW_URL ?? 'http://localhost:5175',
  frontend: process.env.WIKIAPP_URL ?? 'http://localhost:5174',
}
const frozen = new Map()
const browser = await chromium.launch({ channel: 'chrome' })
const failures = []

async function freeze(route) {
  const url = route.request().url()
  if (!frozen.has(url)) {
    const response = await route.fetch()
    frozen.set(url, { status: response.status(), headers: response.headers(), body: await response.body() })
  }
  await route.fulfill(frozen.get(url))
}

async function capture(name, viewport, colorScheme, mobile) {
  const context = await browser.newContext({ viewport, colorScheme, locale: 'fr-FR', isMobile: mobile, hasTouch: mobile })
  await context.route(url => /(^|\.)wiki(pedia|media)\.org$/.test(url.hostname), freeze)
  await context.route(url => url.pathname.startsWith('/api/') && url.port, route => route.fulfill({ status: 204 }))
  const page = await context.newPage()
  await page.goto(apps[name])
  await page.getByRole('heading', { name: 'Ce jour dans l’histoire' }).waitFor()
  await page.locator('.card img').evaluateAll(images => Promise.all(images.map(image => image.decode().catch(() => {}))))
  const home = await page.screenshot()
  const input = page.getByRole('textbox', { name: 'Rechercher sur Wikipédia' })
  await input.fill('Mercure')
  await input.press('Enter')
  await page.locator('.results').getByRole('link', { name: 'Mercure (nouvel onglet)', exact: true }).waitFor()
  await page.locator('.results img').evaluateAll(images => Promise.all(images.map(image => image.decode().catch(() => {}))))
  await page.mouse.move(0, 0)
  const results = await page.screenshot()
  await context.close()
  return { home, results }
}

try {
  for (const [device, viewport] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
    for (const colorScheme of ['light', 'dark']) {
      const mobile = device === 'mobile'
      const preview = await capture('preview', viewport, colorScheme, mobile)
      const frontend = await capture('frontend', viewport, colorScheme, mobile)
      for (const state of ['home', 'results']) {
        const label = `${device}-${colorScheme}-${state}`
        if (preview[state].equals(frontend[state])) {
          console.log(`${label} : identique`)
        } else {
          failures.push(label)
          const out = new URL('./test-results/', import.meta.url)
          await mkdir(out, { recursive: true })
          await writeFile(new URL(`${label}-preview.png`, out), preview[state])
          await writeFile(new URL(`${label}-frontend.png`, out), frontend[state])
          console.log(`${label} : DIFFÉRENT (captures dans frontend/test-results/)`)
        }
      }
    }
  }
  assert.deepEqual(failures, [], 'captures différentes')
  console.log('8 paires identiques pixel par pixel')
} finally {
  await browser.close()
}
