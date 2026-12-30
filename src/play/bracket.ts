export type Side = 0 | 1
export type Bracket = {
  title: string
  options: string[]
  picks: Side[]
}

export const fridayNight: Bracket = {
  title: 'Friday night',
  options: ['Bowling', 'Karaoke', 'Arcade', 'Movies'],
  picks: [],
}

export function setupError(title: string, options: string[]) {
  if (!title || title.length > 36) return 'Give the battle a title of up to 36 characters.'
  if (![4, 8].includes(options.length) || options.some(name => !name || name.length > 28)) {
    return 'Fill in every choice with up to 28 characters.'
  }
  if (new Set(options.map(name => name.toLowerCase())).size !== options.length) {
    return 'Give each choice a different name.'
  }
  return ''
}

// Winners join the back of the queue. Storing only a side per match means
// undoing a pick or restoring a shared bracket never needs a second tree.
export function standings(game: Bracket) {
  const alive = game.options.map((_, index) => index)
  for (const side of game.picks) {
    const selected = alive[side]
    alive.splice(0, 2)
    alive.push(selected)
  }
  const remaining = alive.length - 1
  const stage = remaining >= 4 ? `Quarterfinal ${8 - remaining} of 4`
    : remaining >= 2 ? `Semifinal ${4 - remaining} of 2`
      : remaining === 1 ? 'Final' : 'Champion'
  return { alive, stage }
}

export function matchInput(game: Bracket) {
  const { alive } = standings(game)
  if (alive.length < 2) throw new Error('This battle has ended.')
  const choices: [string, string] = [game.options[alive[0]], game.options[alive[1]]]
  return { question: game.title, choices, state: JSON.stringify(game) }
}

// A room host supplies the bracket snapshot. Reject malformed snapshots
// and mismatched labels before accepting votes from a guest.
export function readMatch(input: { state: string, question: string, choices: [string, string] }): Bracket | null {
  try {
    const { title, options, picks } = JSON.parse(input.state)
    const isLabel = (s: unknown) => typeof s === 'string' && s.trim() === s
    if (!isLabel(title) || !Array.isArray(options) || !options.every(isLabel) || setupError(title, options)) return null
    if (!Array.isArray(picks) || picks.length >= options.length - 1 || !picks.every(p => p === 0 || p === 1)) return null
    const game = { title, options, picks }
    const { choices } = matchInput(game)
    return title === input.question && choices.every((c, i) => c === input.choices[i]) ? game : null
  } catch {
    return null
  }
}

// The random room code supplies a different character per match. Every
// guest sees the same tie-break, including after reloading a final result.
export function voteWinner([a, b]: [number, number], code: string, round: number): Side {
  // The 32-symbol alphabet splits evenly at J (2–9 and A–H vs J–Z, excluding O).
  if (a === b) return code[(round - 1) % code.length] < 'J' ? 0 : 1
  return a > b ? 0 : 1
}
