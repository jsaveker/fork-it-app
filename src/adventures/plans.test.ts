import { duration, makePlan, mapSearch, type PlanRequest } from './plans'
import { historyKey, readHistory, withAdventure, writeHistory, type Adventure } from './history'

const request: PlanRequest = {
  mode: 'Surprise me', location: 'Soho, London', people: 4, budget: 25, minutes: 120,
}

describe('itinerary', () => {
  test('starts in Soho and cycles through different outings without changing the request', () => {
    const first = makePlan(request)
    expect(first.title).toBe('Dumplings & Vinyl')
    expect(first.stops.map(stop => stop.title)).toEqual(['Dumpling run', 'Record hunt', 'Neon alley'])
    expect(first.stops[0].search).toContain('Gerrard Street')
    expect(first.stops[0].task).toContain('table for 4')
    expect(first.stops[1].task).toContain('orange album cover')
    expect(first.stops[2].task).toContain('group photo')
    const reroll = makePlan(request, 1)
    expect(reroll.title).not.toBe(first.title)
    expect(reroll.request).toEqual(first.request)
  })

  test.each([30, 60, 120, 180, 240])('accounts for a %i minute outing', minutes => {
    for (const mode of ['Eat', 'Explore', 'Surprise me'] as const) {
      const { stops } = makePlan({ ...request, mode, minutes })
      expect(stops.length).toBe(minutes < 60 ? 2 : minutes >= 180 ? 4 : 3)
      expect(stops.reduce((sum, stop) => sum + stop.minutes, 0)).toBe(minutes)
      expect(stops.every(stop => stop.minutes >= 10)).toBe(true)
    }
  })

  test('prefers a free picnic on a zero budget and leaves money for the café on longer outings', () => {
    const free = makePlan({ ...request, mode: 'Eat', minutes: 180, budget: 0 })
    expect(free.stops[0].title).toBe('Pocket picnic')
    expect(free.stops.every(stop => !stop.task.includes('£'))).toBe(true)
    const paid = makePlan({ ...request, minutes: 180, budget: 15 })
    expect(paid.stops[0].task).toContain('£10 each')
    expect(paid.stops[2].task).toContain('£5 each')
  })

  test('exploration focuses on local activities, with a solo version outside London', () => {
    const trail = makePlan({ ...request, mode: 'Explore' })
    expect(trail.stops[0].title).toBe('Letter spotting')
    const solo = makePlan({ ...request, people: 1, choice: 'Dumplings', location: 'SoHo, New York' })
    expect(solo.stops[2].task).toContain('self-portrait')
    expect(JSON.stringify(solo.stops)).not.toMatch(/Gerrard|Berwick|Carnaby/)
  })

  test.each([
    ['Shoreditch, London', 'Brick Lane'], ['Bristol', 'Park Street'], ['Manchester', 'Northern Quarter'],
  ])('starts around a local landmark in %s while respecting a custom vote', (location, landmark) => {
    const area = { ...request, location }
    expect(makePlan(area).stops[0].search).toContain(landmark)
    expect(makePlan({ ...area, choice: 'Katsu' }).stops[0].search).toBe('Katsu')
  })

  test('keeps a wheel or group pick on reroll, encoding user text in one map query', () => {
    const choice = 'Katsu & Co #1?'
    const location = 'Bath, UK'
    const options = { ...request, choice, location }
    const first = makePlan(options)
    const second = makePlan(options, 1)
    expect(first.title).not.toBe(second.title)
    for (const { stops } of [first, second]) {
      expect(stops[0].title).toBe(choice)
      const link = new URL(mapSearch(stops[0].search, location))
      expect(link.origin).toBe('https://maps.apple.com')
      expect([...link.searchParams]).toEqual([['q', choice + ', ' + location]])
    }
    expect(makePlan({ ...request, choice: 'Pizza' }, 1).stops[0].title).toBe('Slice hunt')
  })

  test('formats minutes and hours', () => {
    expect([15, 60, 90, 120].map(duration)).toEqual(['15 min', '1 hour', '1 hour 30 min', '2 hours'])
  })
})

describe('local adventures', () => {
  const saved: Adventure = { id: 'one', plan: makePlan(request), roll: 0, done: null }
  const storage = new Map<string, string>()
  beforeEach(() => {
    storage.clear()
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => storage.get(key),
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
      },
    })
  })

  test('starting and finishing a saved plan updates one entry and leaves other plans alone', () => {
    const other = { ...saved, id: 'other' }
    expect(writeHistory([other, saved])).toBe(true)
    for (const done of [0, 1, 2, 3]) {
      const current = { ...saved, done }
      expect(writeHistory(withAdventure(readHistory(), current))).toBe(true)
      expect(readHistory()).toEqual([current, other])
    }
    expect(writeHistory([])).toBe(true)
    expect(storage.has(historyKey)).toBe(false)
  })

  test('skips broken records and survives malformed storage', () => {
    storage.set(historyKey, JSON.stringify([null, { ...saved, done: 99 }, saved, { ...saved, plan: {} }]))
    expect(readHistory()).toEqual([saved])
    storage.set(historyKey, '{')
    expect(readHistory()).toEqual([])
  })

  test('keeps historical budgets in pounds and new Austin plans in dollars', () => {
    const legacy = JSON.parse(JSON.stringify(saved))
    legacy.plan.request.location = 'austin texas'
    delete legacy.plan.request.currency
    const current = { ...saved, id: 'new', plan: makePlan({ ...request, location: 'ATX' }) }
    writeHistory([legacy, current])
    expect(readHistory().map(item => item.plan.request.currency)).toEqual(['GBP', 'USD'])
  })

  test('reports rejected writes to the caller', () => {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => { throw new Error('blocked') } })
    expect(readHistory()).toEqual([])
    expect(writeHistory([saved])).toBe(false)
  })
})
