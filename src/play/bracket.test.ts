import { fridayNight, matchInput, readMatch, setupError, standings, voteWinner, type Bracket } from './bracket'

it('advances winners in order and can replay a pick', () => {
  const game: Bracket = { ...fridayNight, picks: [] }
  expect(standings(game).stage).toBe('Semifinal 1 of 2')
  game.picks.push(1)
  expect(matchInput(game).choices).toEqual(['Arcade', 'Movies'])
  game.picks.push(0)
  expect(standings(game).stage).toBe('Final')
  expect(matchInput(game).choices).toEqual(['Karaoke', 'Arcade'])
  game.picks.push(0)
  expect(standings(game).alive).toEqual([1])
  game.picks.pop()
  game.picks.push(1)
  expect(standings(game).alive).toEqual([2])
  expect(() => matchInput(game)).toThrow()
})

it('preserves all seven matches across eight-choice room snapshots', () => {
  const options = 'ABCDEFGH'.split('')
  const game: Bracket = { title: 'Test', options, picks: [] }
  const pairs = ['AB', 'CD', 'EF', 'GH', 'BD', 'FH', 'DH']
  for (const pair of pairs) {
    const input = matchInput(game)
    expect(input.choices.join('')).toEqual(pair)
    expect(readMatch(input)).toEqual(game)
    game.picks.push(1)
  }
  expect(standings(game)).toEqual({ stage: 'Champion', alive: [7] })
})

it('rejects duplicates, forged pairings and invalid snapshots', () => {
  expect(setupError('Test', ['Cat', 'Dog', 'cat', 'Cow'])).toBeTruthy()
  const input = matchInput(fridayNight)
  expect(readMatch({ ...input, choices: ['Bowling', 'Movies'] })).toBeNull()
  for (const state of ['bad', '{}', 'null', '[1]', ...[[1, 1, 1], [3], ['0']].map(picks =>
    JSON.stringify({ ...fridayNight, picks }))]) {
    expect(readMatch({ ...input, state })).toBeNull()
  }
})

it('settles ties consistently for all participants and takes the majority otherwise', () => {
  expect(voteWinner([3, 1], 'BCDEFGHJ', 2)).toBe(0)
  expect(voteWinner([0, 2], 'BCDEFGHJ', 1)).toBe(1)
  expect(voteWinner([2, 2], 'BCDEFGHJ', 1)).toBe(0)
  expect(voteWinner([2, 2], 'BCDEFGHJ', 8)).toBe(1)
})
