import { challenges, clockText, dares, landingAngle, shuffle } from './challenges'

it('spins at least four full turns and lands exactly on each player in either direction', () => {
  for (let count = 2; count <= 8; count++) {
    for (let player = 0; player < count; player++) {
      for (const start of [-1093.75, 0, 45, 1440.1]) {
        for (const direction of [-1, 1]) {
          const end = landingAngle(start, player, count, direction)
          const turns = (end - start) * direction / 360
          expect(turns).toBeGreaterThanOrEqual(4)
          expect(turns).toBeLessThan(5)
          const aligned = (end - player * 360 / count) / 360
          expect(aligned).toBeCloseTo(Math.round(aligned))
        }
      }
    }
  }
})

it('starts with Album cover and deals each challenge or dare once per deck', () => {
  expect(challenges[0]).toMatchObject({ title: 'Album cover', minutes: 5 })
  for (const cards of [challenges.map(card => card.title), dares]) {
    expect(new Set(cards).size).toBe(cards.length)
    const original = [...cards]
    for (const previous of cards) {
      const deck = shuffle(cards, previous)
      expect(deck[0]).not.toBe(previous)
      expect([...deck].sort()).toEqual([...cards].sort())
    }
    expect(cards).toEqual(original)
  }
})

it('formats each side of the minute boundary and expiry', () => {
  expect([300, 61, 60, 59, 5, 0].map(clockText)).toEqual(['5:00', '1:01', '1:00', '0:59', '0:05', '0:00'])
})
