import { avatarFor, avatarPosition, avatars, seatAvatar } from './avatars'

it('restores chosen robots and falls back for old photo or missing preferences', () => {
  for (const name of avatars) expect(avatarFor(name)).toBe(name)
  for (const saved of ['mia', 'jay', 'leo', 'sam', 'unknown', null]) {
    expect(avatarFor(saved)).toBe(avatars[0])
  }
})

it('assigns a different sprite cell to every robot', () => {
  expect(new Set(avatars.map(avatarPosition)).size).toBe(16)
  expect(avatarPosition(avatars[0])).toBe('0% 0%')
  expect(avatarPosition(avatars[15])).toBe('100% 100%')
})

it('gives the first seat the selected avatar and keeps all eight seats distinct', () => {
  for (const host of avatars) {
    const robots = Array.from({ length: 8 }, (_, seat) => seatAvatar(host, seat))
    expect(robots[0]).toBe(host)
    expect(new Set(robots).size).toBe(8)
    expect(robots.every(name => avatars.includes(name))).toBe(true)
  }
})
