import { getGoogleProfile, loadProfile, saveProfile } from '../profile'

function memoryStorage() {
  const entries = new Map<string, string>()
  return {
    entries,
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
    removeItem: (key: string) => entries.delete(key),
  }
}

afterEach(() => {
  jest.restoreAllMocks()
})

it('persists only the Google account ID and display fields through reload', async () => {
  const storage = memoryStorage()
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({
    sub: '123', name: 'Sam', email: 'sam@example.org', extra: 'ignored',
  }))
  const user = await getGoogleProfile('synthetic')
  expect(fetch).toHaveBeenCalledWith('https://www.googleapis.com/oauth2/v3/userinfo',
    expect.objectContaining({ headers: { Authorization: 'Bearer synthetic' } }))
  saveProfile(storage, user)
  const expected = { id: 'google:123', name: 'Sam', email: 'sam@example.org' }
  expect([...storage.entries.values()].map(value => JSON.parse(value))).toEqual([expected])
  expect(loadProfile(storage)).toEqual(expected)
  saveProfile(storage, null)
  expect(loadProfile(storage)).toBeNull()
})

it.each([
  { status: 401, sub: '123' },
  { status: 200, sub: undefined },
  { status: 200, sub: '  ' },
  { status: 200, sub: 123 },
])('rejects invalid userinfo responses (%j)', async ({ status, sub }) => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ sub }, { status }))
  await expect(getGoogleProfile('synthetic')).rejects.toThrow()
})

it.each(['{', JSON.stringify({ id: 'synthetic', name: 'Sam', email: '' })])(
  'removes old credentials even if the saved profile is invalid',
  raw => {
    const storage = memoryStorage()
    storage.setItem('user', raw)
    expect(loadProfile(storage)).toBeNull()
    expect(storage.entries.size).toBe(0)
  },
)

it('migrates a manual profile without copying the old identifier', () => {
  const storage = memoryStorage()
  const id = crypto.randomUUID()
  storage.setItem('user', JSON.stringify({ id, name: 'Sam', email: '' }))
  const user = loadProfile(storage)
  expect(user).toMatchObject({ name: 'Sam', email: '' })
  expect(user?.id).not.toEqual(id)
  expect(storage.getItem('user')).toBeNull()
  expect(loadProfile(storage)).toEqual(user)
})
