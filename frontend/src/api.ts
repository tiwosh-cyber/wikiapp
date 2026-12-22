export type ClickSource = 'result' | 'suggestion' | 'on_this_day'

// Fire-and-forget: statistics must never affect the search or show an error.
// keepalive: the request survives the tab being closed right after it is sent.
function send(path: string, body: object) {
  fetch(`/api/${path}`, {
    method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => {})
}

/**
 * Counts the submission now (results "pending"), before Wikipédia answers, so closing the tab
 * still counts it. Call the returned function with the real result (null: Wikipédia failed);
 * same event_id, so the server adds the outcome without counting the search twice.
 */
export function countSearch(query: string) {
  const event_id = crypto.randomUUID()
  send('searches', { event_id, query, results: 'pending' })
  return (results: number | null) => send('searches', { event_id, query, results })
}

export const countClick = (title: string, source: ClickSource) =>
  send('clicks', { event_id: crypto.randomUUID(), title, source })
