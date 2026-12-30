import { austin, budgetLabel, money, resolveArea, type Currency } from './locations'
import { austinRoute } from './austin'

export type PlanRequest = {
  currency?: Currency
  mode: 'Eat' | 'Explore' | 'Surprise me'
  location: string
  people: number
  budget: number
  minutes: number
  choice?: string
}

export type Activity = {
  place?: string
  title: string
  task: string
  search: string
}

export interface Plan {
  request: PlanRequest
  title: string
  stops: (Activity & { minutes: number })[]
}

export function duration(minutes: number) {
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  return `${hours} ${hours === 1 ? 'hour' : 'hours'}` + (minutes % 60 ? ` ${minutes % 60} min` : '')
}

export function mapSearch(search: string, location: string) {
  const query = new URLSearchParams({ q: `${search}, ${location}` })
  return `https://maps.apple.com/?${query}`
}

const dishes = [
  { name: 'Dumplings', title: 'Dumpling run', tip: 'Try a filling you’ve never had before.' },
  { name: 'Tacos', title: 'Taco stop', tip: 'Pick a salsa by its color.' },
  { name: 'Pizza', title: 'Slice hunt', tip: 'Seek out a slice with a topping you’d usually skip.' },
  { name: 'Ramen', title: 'Noodle stop', tip: 'Ask which broth the kitchen loves most.' },
]

function foodStop(request: PlanRequest, dish: typeof dishes[number], soho: boolean): Activity {
  const { budget, people, minutes, choice } = request
  if (budget === 0) {
    return {
      title: 'Pocket picnic',
      task: (choice ? `Pack a picnic from home inspired by ${choice}. ` : 'Bring a favorite snack from home. ') +
        (people === 1 ? 'Find a bench with a view.' : 'Pick a patch of grass and swap a bite.'),
      search: soho ? 'Soho Square' : 'park',
    }
  }

  const spending = minutes >= 180 && budget >= 15 ? budget - 5 : budget
  const takeaway = minutes < 60 || spending <= 10
  const area = soho && dish.name === 'Dumplings' ? ' on Gerrard Street' : ''
  const limit = budgetLabel(spending, request)
  const opening = takeaway ? `Look for a takeaway${area} within ${limit}.`
    : `Find a table for ${people}${area}. Allow up to ${limit}.`
  return {
    title: dish.title,
    task: `${opening} ${dish.tip}`,
    search: dish.name + area,
  }
}

// Each pair is a short challenge and its payoff. Short outings keep the challenge.
function challenges(soho: boolean, solo: boolean) {
  return [
    {
      theme: 'Vinyl',
      hunt: {
        title: 'Record hunt',
        task: (soho ? 'Look for a record shop on Berwick Street.' : 'Browse a record shop or its window.') +
          ' Find an orange album cover and snap a photo.',
        search: soho ? 'record shops Berwick Street' : 'record shops',
      },
      finale: {
        title: 'Neon alley',
        task: (soho ? 'Head for Carnaby Street.' : 'Find a bright shop sign.') +
          ` Recreate the cover with ${solo ? 'a self-portrait' : 'a group photo'} under the lights.`,
        search: soho ? 'Carnaby Street' : 'shopping street',
      },
    },
    {
      theme: 'Street art',
      hunt: {
        title: 'Colour chase',
        task: 'Pick a colour from a mural or shopfront. Find three shades of it on the same street.',
        search: soho ? 'Carnaby Street' : 'street art',
      },
      finale: {
        title: 'Postcard shot',
        task: `Frame ${solo ? 'your shadow' : 'each other'} against the boldest colour. Give the photo a one-word title.`,
        search: soho ? 'Kingly Court' : 'public square',
      },
    },
    {
      theme: 'Stories',
      hunt: {
        title: 'Book hunt',
        task: 'Look through a bookshop window. Find a title that could describe today.',
        search: soho ? 'bookshops Charing Cross Road' : 'bookshops',
      },
      finale: {
        title: 'Plot twist',
        task: solo ? 'Settle on a bench. Write the last three lines of the story behind that title.'
          : 'Grab a bench. Take turns telling the story behind that title, one sentence each.',
        search: soho ? 'Golden Square' : 'park bench',
      },
    },
    {
      theme: 'Echoes',
      hunt: {
        title: 'Sound safari',
        task: 'Find a busy corner. Close your eyes for a moment and pick out three distinct sounds.',
        search: soho ? 'Old Compton Street' : 'market',
      },
      finale: {
        title: 'Quiet corner',
        task: `Find a green space. Listen for a minute, then ${solo ? 'note what you hear' : 'compare what you heard'}.`,
        search: soho ? 'Soho Square' : 'public gardens',
      },
    },
  ]
}

const trails = [
  { name: 'Signs', title: 'Letter spotting', task: 'Spot all the letters of your name on street signs. No repeats from the same sign.', search: 'high street' },
  { name: 'Parks', title: 'Leaf trail', task: 'Take a loop around a park. Find three different leaf shapes and pick a favourite.', search: 'park' },
  { name: 'Markets', title: 'Market maze', task: 'Wander a market or a row of shops. Spot something made by hand and guess how long it took.', search: 'market' },
  { name: 'Corners', title: 'Side street', task: 'Take a street you usually pass by. Find a plaque or building date older than you.', search: 'historic buildings' },
]

const startingPoints = [
  { location: 'Shoreditch, London', area: 'Brick Lane', offset: 3 },
  { location: 'Bristol', area: 'Park Street', offset: 1 },
  { location: 'Manchester', area: 'the Northern Quarter', offset: 2 },
]

export function makePlan(input: PlanRequest, roll = 0): Plan {
  const request = { ...input, ...resolveArea(input.location, input.currency) }
  const { mode, location, people, minutes, budget } = request
  const choice = request.choice?.trim()
  const soho = location === 'Soho, London'
  const explore = !choice && (mode === 'Explore' || (mode === 'Surprise me' && roll % 2 === 1))
  const startPoint = !choice && startingPoints.find(point => point.location === location)
  const offset = soho || choice || location === austin.location ? 0 : startPoint ? startPoint.offset
    : Array.from(location.toLowerCase()).reduce((sum, letter) => sum + letter.charCodeAt(0), 0)
  const index = offset + (mode === 'Surprise me' && !choice ? Math.floor(roll / 2) : roll)
  const known = dishes.findIndex(item => item.name.toLowerCase() === choice?.toLowerCase())
  const dish = choice && known < 0
    ? { name: choice, title: choice, tip: 'Ask for the house favourite.' }
    : dishes[known < 0 ? index % dishes.length : known]
  if (location === austin.location) {
    const route = austinRoute(request, explore, index, dish)
    return schedule(request, route.title, route.activities, explore)
  }
  const trail = trails[index % trails.length]
  const themes = challenges(soho, people === 1)
  const theme = themes[(index + (explore ? 1 : Math.max(0, known))) % themes.length]
  const first = explore
    ? { ...trail, search: soho && trail.name === 'Signs' ? 'Broadwick Street' : trail.search }
    : foodStop(request, dish, soho)
  if (startPoint) {
    first.task = `Start around ${startPoint.area}. ${first.task}`
    first.search += ` near ${startPoint.area}`
  }
  const lead = explore ? trail.name : !choice && budget === 0 ? 'Picnic' : dish.name.length > 14 ? 'Your pick' : dish.name
  const activities: Activity[] = [first, theme.hunt]
  if (minutes >= 180) {
    activities.push(budget >= 15 ? {
      title: 'Café interlude',
      task: `Keep ${money(5, request)} ${people === 1 ? 'aside' : 'each'} for a drink. Pick a window seat and sketch the scene outside.`,
      search: 'café',
    } : {
      title: 'Sketch break',
      task: 'Find a bench and draw the view without lifting your pen. A finger on a phone screen works too.',
      search: 'public square',
    })
  }
  if (minutes >= 60) activities.push(theme.finale)

  return schedule(request, `${lead} & ${theme.theme}`, activities, explore)
}

function schedule(request: PlanRequest, title: string, activities: Activity[], explore: boolean): Plan {
  const { minutes } = request
  // Leave time for moving between stops within each suggested time slot.
  const remaining = activities.length - 1
  const start = minutes === 30 ? 15 : Math.ceil(minutes / (explore ? activities.length : remaining) / 5) * 5
  const slot = Math.floor((minutes - start) / remaining / 5) * 5
  const stops = activities.map((activity, i) => ({
    ...activity,
    minutes: i === 0 ? start : i === remaining ? minutes - start - slot * (i - 1) : slot,
  }))
  return { request, title, stops }
}
