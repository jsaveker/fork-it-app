const API_BASE = import.meta.env.VITE_API_URL || ''

export interface Option { id: string; name: string }
export type Results = Record<string, number>

export function isSessionId(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value)
}

async function request<T>(path: string, body?: object, onConflict?: () => Promise<T>): Promise<T> {
  const res = await fetch(API_BASE + path, body ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  } : {})
  if (res.status === 409 && onConflict) return onConflict()
  if (!res.ok) throw new Error('Poll request failed')
  return res.json()
}

export function createSession(options: string[]) {
  return request<{ id: string }>('/sessions', { options })
}

export function getOptions(sessionId: string) {
  return request<Option[]>(`/sessions/${sessionId}/options`)
}

export function vote(sessionId: string, optionId: string, userId: string) {
  // The original response may have been lost, or another tab may have voted.
  return request<{ votes: Results }>(`/sessions/${sessionId}/vote`, { optionId, userId },
    async () => ({ votes: await getResults(sessionId) }))
}

export function getResults(sessionId: string) {
  return request<Results>(`/sessions/${sessionId}/results`)
}
