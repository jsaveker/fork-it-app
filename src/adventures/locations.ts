export type Currency = 'USD' | 'GBP'
export type Area = { location: string; currency: Currency }

export const austin: Area = { location: 'Austin, TX', currency: 'USD' }

const areas = [
  { ...austin, aliases: ['Austin', 'Austin Texas', 'ATX'] },
  { location: 'Soho, London', currency: 'GBP', aliases: ['Soho', 'London Soho'] },
  { location: 'Shoreditch, London', currency: 'GBP', aliases: ['Shoreditch', 'London Shoreditch'] },
  { location: 'Bristol', currency: 'GBP', aliases: [] },
  { location: 'Manchester', currency: 'GBP', aliases: [] },
] as const

function normalize(value: string) {
  return value.toLowerCase().replace(/[.,]/g, ' ').trim().replace(/\s+/g, ' ')
}

function localName(value: string, currency: Currency) {
  const suffix = currency === 'USD' ? / (usa?|u s a?|united states(?: of america)?)$/ : / (uk|u k|england|united kingdom)$/
  return normalize(value).replace(suffix, '')
}

function oneTypo(a: string, b: string) {
  if (a.length < b.length) return oneTypo(b, a)
  if (a.length - b.length > 1 || a === b) return false
  let i = 0
  while (a[i] === b[i]) i++
  if (a.length > b.length) return a.slice(i + 1) === b.slice(i)
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
}

function matches(name: string, alias: string) {
  const expected = normalize(alias)
  if (name === expected) return true
  // Only correct a long word with an exact second word for context.
  // State codes must always match exactly (Austin, TN is not Austin, TX).
  const words = name.split(' ')
  const parts = expected.split(' ')
  if (words.length !== 2 || parts.length !== 2) return false
  return parts.some((part, i) => part.length >= 5 && words[1 - i] === parts[1 - i] && oneTypo(words[i], part))
}

export function matchArea(input: string) {
  return areas.find(area => {
    const name = localName(input, area.currency)
    return [area.location, ...area.aliases].some(alias => matches(name, alias))
  })
}

export function areaSuggestions(input: string) {
  const match = matchArea(input)
  if (match) return [match]
  const prefix = normalize(input)
  return areas.filter(area => [area.location, ...area.aliases].some(alias => normalize(alias).startsWith(prefix)))
}

export function resolveArea(input: string, customCurrency?: Currency): Area {
  const name = input.trim().replace(/\s+/g, ' ')
  if (!name) return austin
  const match = matchArea(name)
  if (match) return { location: match.location, currency: match.currency }
  const uk = localName(name, 'GBP') !== normalize(name) || /^london$/i.test(name)
  return { location: name, currency: customCurrency ?? (uk ? 'GBP' : 'USD') }
}

export function money(amount: number, area: { location: string; currency?: Currency }) {
  const code = area.currency ?? resolveArea(area.location).currency
  return (code === 'USD' ? '$' : '£') + amount
}

export function budgetLabel(amount: number, area: { location: string; currency?: Currency; people: number }) {
  return amount ? money(amount, area) + (area.people === 1 ? '' : ' each') : 'Free'
}
