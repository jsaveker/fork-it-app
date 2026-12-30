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

export function matchArea(input: string) {
  return areas.find(area => {
    const name = localName(input, area.currency)
    return [area.location, ...area.aliases].some(alias => normalize(alias) === name)
  })
}

export function areaSuggestions(input: string) {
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
