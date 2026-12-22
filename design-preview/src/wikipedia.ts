const wiki = 'https://fr.wikipedia.org'

export type Article = { title: string; url: string; text?: string; image?: string }
export type HistoryEntry = Article & { year: number; text: string }

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : {}
}

async function get(path: string, signal: AbortSignal) {
  const response = await fetch(wiki + path, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]),
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) throw new Error(`Wikipédia: HTTP ${response.status}`)
  const body: unknown = await response.json()
  return record(body)
}

function thumbnail(value: unknown) {
  if (typeof value !== 'string') return
  const url = URL.canParse(value, wiki) ? new URL(value, wiki) : null
  return url && ['https://upload.wikimedia.org', 'https://thumb.wikimedia.org'].includes(url.origin) ? url.href : undefined
}

function articleUrl(key: string) {
  return wiki + '/wiki/' + encodeURIComponent(key.replaceAll(' ', '_'))
}

function plainExcerpt(value: string) {
  const text = document.createElement('textarea')
  text.innerHTML = value.replace(/<[^>]*>/g, '')
  return text.value.trim()
}

export async function search(query: string, mode: 'title' | 'page', signal: AbortSignal) {
  const params = new URLSearchParams({ q: query, limit: mode === 'title' ? '5' : '12' })
  const { pages } = await get(`/w/rest.php/v1/search/${mode}?${params}`, signal)
  if (!Array.isArray(pages)) throw new Error('Réponse de recherche invalide')
  return pages.flatMap((item): Article[] => {
    const { key, title, excerpt, description, thumbnail: image } = record(item)
    if (typeof title !== 'string' || typeof key !== 'string') return []
    return [{
      title, url: articleUrl(key),
      text: typeof excerpt === 'string' ? plainExcerpt(excerpt) : typeof description === 'string' ? description : undefined,
      image: thumbnail(record(image).url),
    }]
  })
}

export async function onThisDay(date: Date, signal: AbortSignal) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const base = '/api/rest_v1/feed/onthisday'
  const selected = await get(`${base}/selected/${month}/${day}`, signal)
  const data = Array.isArray(selected.selected) && selected.selected.length
    ? selected
    : await get(`${base}/all/${month}/${day}`, signal)
  const entries = [data.selected, data.events, data.births].flatMap(group => Array.isArray(group) ? group : [])
  const unique = new Set<string>()
  const cards: HistoryEntry[] = []
  for (const entry of entries) {
    const { year, text, pages } = record(entry)
    if (typeof year !== 'number' || typeof text !== 'string' || !Array.isArray(pages) || unique.has(text)) continue
    const articles = pages.map(record).filter(page => typeof page.title === 'string' && typeof page.normalizedtitle === 'string')
    const page = articles[0]
    if (!page || typeof page.normalizedtitle !== 'string') continue
    unique.add(text)
    cards.push({
      year, text, title: page.normalizedtitle, url: articleUrl(page.normalizedtitle),
      image: thumbnail(record(page.thumbnail).source),
    })
    if (cards.length === 3) break
  }
  return cards
}

export function mediaCredit(image: string) {
  const parts = new URL(image).pathname.split('/')
  const file = parts.at(parts.includes('thumb') ? -2 : -1)
  if (!file) return undefined
  return (parts.includes('commons') ? 'https://commons.wikimedia.org' : wiki) + '/wiki/Fichier:' + file
}