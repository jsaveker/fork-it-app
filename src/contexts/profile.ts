export interface User {
  id: string
  name: string
  email: string
}

// A display profile is local UI state and never proof of identity to the API.
const profileKey = 'fork-it:profile:v2'
type ProfileStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export async function getGoogleProfile(accessToken: string): Promise<User> {
  const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
    redirect: 'error',
  })
  if (!response.ok) throw new Error('Google profile request failed')
  const data = await response.json()
  if (typeof data?.sub !== 'string' || !data.sub.trim()) {
    throw new Error('Missing Google account ID')
  }
  return {
    id: `google:${data.sub}`,
    name: typeof data.name === 'string' && data.name ? data.name : 'Google User',
    email: typeof data.email === 'string' ? data.email : '',
  }
}

export function saveProfile(storage: ProfileStorage, profile: User | null) {
  if (!profile) {
    storage.removeItem(profileKey)
    return
  }
  const { id, name, email } = profile
  storage.setItem(profileKey, JSON.stringify({ id, name, email }))
}

export function loadProfile(storage: ProfileStorage): User | null {
  // The old key mixed manual UUIDs and Google bearer tokens. Never reuse its ID.
  const legacy = storage.getItem('user')
  if (legacy !== null) storage.removeItem('user')
  const saved = storage.getItem(profileKey)
  const raw = saved ?? legacy
  if (!raw) return null

  let profile
  try {
    profile = JSON.parse(raw)
  } catch {
    return null
  }
  if (typeof profile?.id !== 'string' || !profile.id ||
      typeof profile.name !== 'string' || typeof profile.email !== 'string') return null

  const { id, name, email } = profile
  if (saved !== null) return { id, name, email }
  if (email || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id)) return null
  const manual = { id: crypto.randomUUID(), name, email }
  saveProfile(storage, manual)
  return manual
}
