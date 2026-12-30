import { createSession, isSessionId, vote } from '../optionsApi'

afterEach(() => {
  jest.restoreAllMocks()
})

it('sends only the draft names when creating a poll', async () => {
  const id = crypto.randomUUID()
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ id }, { status: 201 }))
  await expect(createSession(['Cafe'])).resolves.toEqual({ id })
  expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/sessions$/), expect.objectContaining({
    method: 'POST',
    body: JSON.stringify({ options: ['Cafe'] }),
  }))
})

it('treats a duplicate response as a recorded ballot and fetches the totals', async () => {
  const sessionId = crypto.randomUUID()
  const optionId = crypto.randomUUID()
  const votes = { [optionId]: 1 }
  const fetchMock = jest.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ error: 'Already voted' }, { status: 409 }))
    .mockResolvedValueOnce(Response.json(votes))
  await expect(vote(sessionId, optionId, crypto.randomUUID())).resolves.toEqual({ votes })
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(fetchMock.mock.calls[1][0]).toEqual(expect.stringContaining(`/sessions/${sessionId}/results`))
})

it('does not treat an invalid ballot as a successful vote', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ error: 'Invalid ballot' }, { status: 400 }))
  await expect(vote(crypto.randomUUID(), 'unknown', crypto.randomUUID())).rejects.toThrow()
})

it('accepts only session UUIDs in shared links', () => {
  const id = crypto.randomUUID()
  expect(isSessionId(id)).toBe(true)
  for (const invalid of ['..', 'options', id + '/extra', id + '?query', id + '#fragment']) {
    expect(isSessionId(invalid)).toBe(false)
  }
})
