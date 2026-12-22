export type ClickSource = 'result' | 'suggestion' | 'on_this_day'

// Fire-and-forget: statistics must never affect the search or show an error.
function send(path: string, body: object) {
  fetch(`/api/${path}`, {
    method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event_id: crypto.randomUUID(), ...body }),
  }).catch(() => {})
}

/** `results` is null when the Wikipédia request failed. */
export const countSearch = (query: string, results: number | null) => send('searches', { query, results })
export const countClick = (title: string, source: ClickSource) => send('clicks', { title, source })
