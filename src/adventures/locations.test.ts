import { areaSuggestions, austin, budgetLabel, matchArea, resolveArea } from './locations'
import { makePlan, mapSearch, type PlanRequest } from './plans'

const settings: PlanRequest = {
  location: 'austin texas', budget: 25, minutes: 120, people: 4, mode: 'Eat',
}

describe('location entry', () => {
  test.each(['Austin', 'austin texas', 'Austin, TX', 'Austin,Texas', ' AUSTIN   tx, USA ', 'ATX'])(
    'recognizes %s and suggests local dollar plans', input => {
      expect(resolveArea(input)).toEqual(austin)
      expect(matchArea(input)?.location).toBe('Austin, TX')
      expect(makePlan({ ...settings, location: input }).request).toMatchObject(austin)
    },
  )

  test('offers suggestions during typing, without guessing an unsupported city', () => {
    expect(areaSuggestions('aus').map(area => area.location)).toEqual(['Austin, TX'])
    expect(areaSuggestions('austin texas')).toHaveLength(1)
    expect(matchArea('Austin, MN')).toBeUndefined()
    expect(matchArea('Austin, TN')).toBeUndefined()
    expect(matchArea('Austin, TX County')).toBeUndefined()
    expect(resolveArea('Austin, MN')).toEqual({ location: 'Austin, MN', currency: 'USD' })
    expect(resolveArea('London, UK').currency).toBe('GBP')
    expect(resolveArea('London, KY').currency).toBe('USD')
    expect(resolveArea('Bath', 'GBP').currency).toBe('GBP')
  })

  test.each(['austin texsas', 'Austin, Texs', 'Austin Texax', 'Austin Teaxs', 'Autsin TX'])(
    'recovers a single typo from saved or typed input %s', input => {
      expect(resolveArea(input, 'GBP')).toEqual(austin)
      expect(areaSuggestions(input).map(area => area.location)).toEqual(['Austin, TX'])
    },
  )

  test('switches budgets throughout the itinerary when areas change', () => {
    const us = makePlan({ ...settings, currency: 'GBP', minutes: 180 })
    expect(budgetLabel(25, us.request)).toBe('$25 each')
    expect(us.stops[0].task).toContain('$20 each')
    expect(us.stops[2].task).toContain('$5 each')
    const uk = makePlan({ ...us.request, location: 'Soho, London' })
    expect(budgetLabel(25, uk.request)).toBe('£25 each')
    expect(uk.stops[0].task).toContain('£20 each')
    expect(uk.stops[2].task).toContain('£5 each')
    expect(budgetLabel(0, uk.request)).toBe('Free')
  })
})

describe('Austin adventures', () => {
  test.each([
    ['Dumplings', 'Wu Chow', 'Republic Square'],
    ['Pizza', 'Home Slice Pizza', 'Jo’s Coffee'],
    ['Ramen', 'Ramen Tatsu-Ya', 'Plaza Saltillo'],
    ['Tacos', 'Veracruz All Natural', 'Mexic-Arte Museum'],
  ])('maps %s to a named place and keeps it when rerolling', (choice, start, finish) => {
    const request = { ...settings, choice }
    const plan = makePlan(request)
    expect(plan.stops[0].place).toContain(start)
    expect(plan.stops[1].place).toContain(finish)
    expect(makePlan(request, 1).stops[0].place).toBe(plan.stops[0].place)
    const link = new URL(mapSearch(plan.stops[0].search, plan.request.location))
    expect(link.searchParams.get('q')).toBe(plan.stops[0].place + ', Austin, TX')
    expect(link.hash).toBe('')
  })

  test('keeps a custom group vote intact', () => {
    const custom = makePlan({ ...settings, choice: 'BBQ & brisket' })
    expect(custom.stops[0].search).toContain('BBQ & brisket')
  })

  test.each([30, 60, 120, 180, 240])('respects time and free outings for %i minutes', minutes => {
    for (const mode of ['Eat', 'Explore', 'Surprise me'] as const) {
      for (let i = 0; i < 8; i++) {
        const plan = makePlan({ ...settings, mode, budget: 0, minutes }, i)
        expect(plan.stops.reduce((n, stop) => n + stop.minutes, 0)).toBe(minutes)
        expect(plan.stops.every(s => s.place && s.minutes > 0)).toBe(true)
        expect(JSON.stringify(plan.stops)).not.toMatch(/£|\$|Soho|London|Wu Chow|Home Slice|Veracruz|Tatsu-Ya/)
      }
    }
  })
})
