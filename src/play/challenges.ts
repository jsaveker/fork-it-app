export const challenges = [
  { title: 'Album cover', art: 'album', minutes: 5, prompt: 'Recreate an album cover with your friends.' },
  { title: 'Sock bowl', art: 'bowling', minutes: 3, prompt: 'Line up six empty cups. Bowl a strike with a rolled-up pair of socks.' },
  { title: 'Mic drop', art: 'karaoke', minutes: 2, prompt: 'Sing a dramatic ballad about the last thing you ate.' },
  { title: 'Sofa fort', art: 'sofa', minutes: 5, prompt: 'Build a blanket fort with a secret entrance. Give it a name.' },
  { title: 'Tiny win', art: 'trophy', minutes: 1, prompt: 'Give an awards speech for your most ordinary achievement today.' },
  { title: 'Dance loop', art: 'disco', minutes: 3, prompt: 'Invent a four-move dance. Get everyone doing it in sync.' },
  { title: 'Fork art', art: 'think', minutes: 2, prompt: 'Draw the fork mascot with your eyes closed. No peeking!' },
  { title: 'Hot pitch', art: 'hot', minutes: 1, prompt: 'Pick an ordinary object. Sell it like it’s the invention of the century.' },
  { title: 'Freeze frame', art: 'hero', minutes: 3, prompt: 'Stage a photo where everybody looks frozen in midair.' },
  { title: 'Silent gig', art: 'karaoke', minutes: 2, prompt: 'Mime a famous song without making a sound. Can anyone name it?' },
  { title: 'Odd award', art: 'trophy', minutes: 3, prompt: 'Make a trophy from three things within reach. Award it to a friend.' },
  { title: 'Mirror move', art: 'disco', minutes: 2, prompt: 'Pair up. Copy every move your partner makes, then switch roles halfway.' },
] as const

export const dares = [
  'Narrate the next 20 seconds like a wildlife documentary.',
  'Mime a movie until someone guesses the title.',
  'Give the person on your left a very specific compliment.',
  'Show us your best slow-motion victory dance.',
  'Talk like a pirate until the next spin.',
  'Pose like a statue. Let the group name your masterpiece.',
  'Describe your day in exactly six words.',
  'Deliver a breaking news report about something in this room.',
  'Hum the chorus of a song. First correct guess gets an encore.',
  'Invent a secret handshake with the player opposite you.',
  'Tell two truths and a lie. Make the group guess.',
  'Act out your morning routine in ten seconds.',
]

// Deal a whole deck before repeating a card, including across reshuffles.
export function shuffle<T>(cards: readonly T[], previous?: T): T[] {
  const copy = [...cards]
  for (let i = copy.length - 1; i > 0; --i) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  if (copy.length > 1 && copy[0] === previous) copy.push(copy.shift()!)
  return copy
}

export function landingAngle(start: number, player: number, count: number, direction: number) {
  const target = player * 360 / count
  const distance = ((target - start) * direction % 360 + 360) % 360
  return start + direction * (4 * 360 + distance)
}

export function clockText(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`
}
