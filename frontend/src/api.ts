import { authToken } from './auth'

export type ClickSource = 'result' | 'suggestion' | 'on_this_day'
export type HistoryItem = { id: number; query: string; createdAt: string }

const bearer = (token: string | null): Record<string, string> => token ? { Authorization: `Bearer ${token}` } : {}

// Fire-and-forget: statistics must never affect the search or show an error.
function send(path: string, body: object, token: string | null = null) {
  fetch(`/api/${path}`, {
    method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', ...bearer(token) },
    body: JSON.stringify({ event_id: crypto.randomUUID(), ...body }),
  }).catch(() => {})
}

/** `results` is null when the Wikipédia request failed. Signed in: the server also writes the history. */
export const countSearch = async (query: string, results: number | null) => send('searches', { query, results }, await authToken())
export const countClick = (title: string, source: ClickSource) => send('clicks', { title, source })

/** Authenticated call; throws the HTTP status (401, 404, 503…) on failure. */
export async function call<T = void>(path: string, method = 'GET'): Promise<T> {
  const token = await authToken()
  if (!token) throw 401
  const response = await fetch(`/api/${path}`, { method, headers: bearer(token) })
  if (!response.ok) throw response.status
  return (response.status === 204 ? undefined : await response.json()) as T
}
