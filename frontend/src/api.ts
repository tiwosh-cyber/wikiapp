import { authToken, cachedToken } from './auth'

export type ClickSource = 'result' | 'suggestion' | 'on_this_day'
export type HistoryItem = { id: number; query: string; createdAt: string }
type Day = { day: string; searches: number; signedIn: number; anonymous: number; zeroResults: number; failed: number; answered: number | null; pending: number | null }
type Ranked = { label: string; count: number }[]
export type Stats = {
  days: number; minCount: number; daily: Day[]; topTerms: Ranked; topArticles: Ranked
  totals: { searches: number; signedIn: number; anonymous: number; failed: number; previousSearches: number; answered: number; zeroResults: number; pending: number; zeroResultRate: number | null; unknownDays: number }
}

const bearer = (token: string | null): Record<string, string> => token ? { Authorization: `Bearer ${token}` } : {}

// Fire-and-forget: statistics must never affect the search or show an error.
// keepalive: the request survives the tab being closed right after it is sent.
function send(path: string, body: object, token: string | null = null) {
  fetch(`/api/${path}`, {
    method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', ...bearer(token) },
    body: JSON.stringify(body),
  }).catch(() => {})
}

/**
 * Counts the submission now (results "pending"), before Wikipédia answers, so closing the tab
 * still counts it. Call the returned function with the real result (null: Wikipédia failed);
 * same event_id, so the server adds the outcome without counting the search twice.
 * Signed in: both phases carry the token captured at submission (in-memory cache: sent at once;
 * otherwise after GET /token), so a sign-out or account switch in between never moves the event to
 * another owner; the server also writes the history once. No usable token (GET /token down, session
 * expired, account switched meanwhile): nothing is sent, never an anonymous count in its place.
 * Anonymous: sent synchronously (no token request), unchanged from lot 1.
 */
export function countSearch(query: string, signedIn: boolean) {
  const event_id = crypto.randomUUID()
  const token = signedIn ? cachedToken() ?? authToken() : null
  const post = (t: string | null, results: number | 'pending' | null) => {
    if (t || !signedIn) send('searches', { event_id, query, results }, t)
  }
  const report = (results: number | 'pending' | null) =>
    token instanceof Promise ? void token.then(t => post(t, results)) : post(token, results)
  report('pending')
  return (results: number | null) => report(results)
}

export const countClick = (title: string, source: ClickSource) =>
  send('clicks', { event_id: crypto.randomUUID(), title, source })

/** Authenticated call; throws the HTTP status (401, 404, 503…) on failure. */
export async function call<T = void>(path: string, method = 'GET'): Promise<T> {
  const token = await authToken()
  if (!token) throw 401
  const response = await fetch(`/api/${path}`, { method, headers: bearer(token) })
  if (!response.ok) throw response.status
  return (response.status === 204 ? undefined : await response.json()) as T
}
