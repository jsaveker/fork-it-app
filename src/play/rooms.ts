import { useCallback, useEffect, useRef, useState } from 'react'

export const ROOM_CODE = /^[A-Z2-9]{8}$/
export type RoundInput = { question: string; choices: [string, string]; state?: string }
export type Room = Required<RoundInput> & {
  code: string
  mode: 'battle' | 'hot'
  round: number
  count: number
  results: [number, number] | null
}

type Snapshot = Room & { voted: boolean }
type Identity = { player: string; hostKey?: string }
type Action = { path: 'vote'; round: number; choice: 0 | 1 }
  | { path: 'reveal'; round: number }
  | ({ path: 'next'; round: number } & RoundInput)

class RoomError extends Error {}

function identity(code: string, hostKey?: string): Identity {
  // Only this browser can advance a game it created. Never put a host
  // credential in the link shared with guests, or reuse a voter ID across games.
  const key = 'forkit.room.' + code
  try {
    const saved = localStorage.getItem(key)
    if (saved && !hostKey) return JSON.parse(saved)
    const value = { player: crypto.randomUUID(), hostKey }
    localStorage.setItem(key, JSON.stringify(value))
    return value
  } catch {
    throw new RoomError('Allow site storage to host or join a room.')
  }
}

async function request<T>(path: string, signal: AbortSignal, body?: object, player?: string): Promise<T> {
  const response = await fetch('/sessions/rooms' + path, {
    signal,
    method: body ? 'POST' : 'GET',
    headers: {
      ...(player && { 'X-Fork-Player': player }),
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: JSON.stringify(body),
  })
  const data = await response.json()
  if (!response.ok) throw new RoomError(data.error || 'Room unavailable. Try again.')
  return data
}

export function useRoom(code?: string) {
  const [snapshot, setSnapshot] = useState<(Snapshot & { host: boolean }) | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const active = useRef<AbortController | null>(null)
  const lastChange = useRef(0)
  const room = snapshot && snapshot.code === code ? snapshot : null

  // Polling should never block a button or replace a newer action response.
  const run = useCallback(async <T,>(task: (signal: AbortSignal) => Promise<T>, background = false) => {
    if (background && active.current) return null
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    const timeout = window.setTimeout(() => controller.abort(), 12000)
    if (!background) {
      setBusy(true)
      setError('')
    }
    try {
      const value = await task(controller.signal)
      if (active.current !== controller) return null
      setError('')
      return value
    } catch (cause) {
      if (active.current === controller) {
        setError(cause instanceof RoomError ? cause.message : 'Could not reach the room. Please try again.')
      }
      return null
    } finally {
      window.clearTimeout(timeout)
      if (active.current === controller) {
        active.current = null
        setBusy(false)
      }
    }
  }, [])

  async function create(input: RoundInput & { mode: Room['mode'] }) {
    return run(async signal => {
      const result = await request<{ code: string; hostKey: string }>('', signal, input)
      identity(result.code, result.hostKey)
      return result.code
    })
  }

  const sync = useCallback(async (action?: Action, background = false) => {
    if (!code || !ROOM_CODE.test(code)) {
      setError('Enter the eight-character room code.')
      return false
    }
    const updated = await run(async signal => {
      const { player, hostKey } = identity(code)
      const path = '/' + code + (action ? '/' + action.path : '')
      const body = action && { ...action, hostKey: action.path === 'vote' ? undefined : hostKey }
      const data = await request<Snapshot>(path, signal, body, player)
      return { ...data, host: Boolean(hostKey) }
    }, background)
    if (!updated) return false
    setSnapshot(previous => {
      // KV reads at another edge may briefly reflect an earlier point in time.
      if (!previous || previous.code !== code || updated.round > previous.round) return updated
      if (previous.round > updated.round || previous.results) return previous
      if (!updated.results && updated.count <= previous.count && updated.voted === previous.voted) return previous
      return {
        ...updated,
        voted: previous.voted || updated.voted,
        count: updated.results ? updated.count : Math.max(previous.count, updated.count),
      }
    })
    return true
  }, [code, run])

  useEffect(() => { lastChange.current = Date.now() }, [room])

  useEffect(() => {
    let timer: number
    let disposed = false
    let delay = 8000
    async function poll() {
      window.clearTimeout(timer)
      if (!code || document.hidden || disposed) return
      const ok = await sync(undefined, true)
      // Slow down unattended rooms. A vote or new round resumes active polling.
      const idle = Date.now() - lastChange.current
      const interval = idle > 600000 ? 120000 : idle > 120000 ? 30000 : 8000
      delay = ok ? interval : Math.min(120000, delay * 2)
      window.clearTimeout(timer)
      if (!disposed) timer = window.setTimeout(poll, delay)
    }
    setBusy(false)
    setError('')
    void poll()
    document.addEventListener('visibilitychange', poll)
    return () => {
      disposed = true
      active.current?.abort()
      active.current = null
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', poll)
    }
  }, [code, sync])

  const round = room?.round ?? 0
  return {
    room,
    host: room?.host ?? false,
    voted: room?.voted ?? false,
    busy,
    error,
    create,
    vote: (choice: 0 | 1) => sync({ path: 'vote', round, choice }),
    reveal: () => sync({ path: 'reveal', round }),
    next: (input: RoundInput) => sync({ ...input, path: 'next', round }),
    refresh: () => sync(),
  }
}

export type RoomController = ReturnType<typeof useRoom>
