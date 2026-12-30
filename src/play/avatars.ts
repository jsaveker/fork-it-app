// Names follow the rows of the four-by-four robot sprite sheet.
export const avatars = [
  'Bolt', 'Mint', 'Pixel Cat', 'Gizmo',
  'Echo', 'Bunny', 'Orbit', 'Byte',
  'Hoot', 'Copper', 'Frost', 'Vinyl',
  'Rocket', 'Panda', 'Buzz', 'Cosmo',
] as const
export type AvatarName = typeof avatars[number]

export function avatarFor(value: string | null): AvatarName {
  return avatars.find(name => name === value) ?? avatars[0]
}

export function avatarPosition(name: AvatarName) {
  const index = avatars.indexOf(name)
  return `${index % 4 * 100 / 3}% ${Math.floor(index / 4) * 100 / 3}%`
}

// Swap the host's robot into seat one, keeping the other seats stable.
export function seatAvatar(host: AvatarName, seat: number) {
  if (seat === 0) return host
  return avatars[seat] === host ? avatars[0] : avatars[seat]
}
