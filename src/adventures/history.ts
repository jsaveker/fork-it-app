import type { Plan } from './plans'

export type Adventure = {
  id: string
  plan: Plan
  roll: number
  // Null for a plan saved for later, zero once the first stop has started.
  done: number | null
}

export const historyKey = 'fork-it:adventures:v1'

export function withAdventure(history: Adventure[], item: Adventure) {
  return [item, ...history.filter(entry => entry.id !== item.id)]
}

function isAdventure(item: Adventure) {
  const plan = item?.plan
  const request = plan?.request
  return !!item?.id && typeof item.id === 'string' && Number.isSafeInteger(item.roll) && item.roll >= 0
    && typeof plan?.title === 'string' && plan.title.includes(' & ') && typeof request?.location === 'string'
    && ['Eat', 'Explore', 'Surprise me'].includes(request.mode)
    && (request.choice === undefined || typeof request.choice === 'string')
    && Number.isInteger(request.people) && Number.isFinite(request.budget) && Number.isFinite(request.minutes)
    && Array.isArray(plan.stops) && plan.stops.length > 0
    && plan.stops.every(stop => typeof stop?.title === 'string' && typeof stop.task === 'string'
      && typeof stop.search === 'string' && Number.isFinite(stop.minutes))
    && (item.done === null || (Number.isInteger(item.done) && item.done >= 0 && item.done <= plan.stops.length))
}

export function readHistory(): Adventure[] {
  try {
    const saved = JSON.parse(localStorage.getItem(historyKey) || '[]')
    return Array.isArray(saved) ? saved.filter(isAdventure) : []
  } catch {
    return []
  }
}

export function writeHistory(history: Adventure[]) {
  try {
    if (history.length) localStorage.setItem(historyKey, JSON.stringify(history))
    else localStorage.removeItem(historyKey)
    return true
  } catch {
    return false
  }
}
