import { budgetLabel } from './locations'
import type { Activity, PlanRequest } from './plans'

// The addresses and source links for these pairings are in the README.
// Keep each outing in one area, even when the user has several hours.
type Route = {
  theme: string
  start: string
  finish: string
  hunt: string
  task: string
}

const walks = [
  {
    theme: 'Boats', start: 'Monochrome for Austin, 24th St & Speedway',
    finish: 'Clock Knot, Dean Keeton St & Speedway', hunt: 'Boat count',
    task: 'Count the boats you can see in the sculpture. Take ten steps and count again.',
  },
  {
    theme: 'Gardens', start: 'Waterloo Park, 500 E 12th St',
    finish: 'Hill Country Garden, Waterloo Park', hunt: 'Skywalk',
    task: 'Follow the curves of the Skywalk. Find a patch of the garden that looks like a painting from above.',
  },
  {
    theme: 'Stories', start: 'Austin Central Library, 710 W César Chávez St',
    finish: 'Roof Garden, Austin Central Library', hunt: 'Book hunt',
    task: 'Find a book with a one-word title. Use that word as the theme for a photo of the skyline.',
  },
  {
    theme: 'Domes', start: 'Capitol Visitors Center, 112 E 11th St',
    finish: 'Texas Capitol, 1100 Congress Ave', hunt: 'Castle hunt',
    task: 'Study the old Land Office building from outside. Pick one detail that belongs in a fairy tale.',
  },
]

const foodRoutes = new Map<string, Route>([
  ['Dumplings', {
    theme: 'Oaks', start: 'Wu Chow, 500 W 5th St #168',
    finish: 'Republic Square, 422 Guadalupe St', hunt: 'Branch hunt',
    task: 'Head to Republic Square. Find the most twisted branch you can see and trace its shape in the air.',
  }],
  ['Tacos', {
    theme: 'Art', start: 'Veracruz All Natural at The LINE, 111 E Cesar Chavez St',
    finish: 'Mexic-Arte Museum, 419 Congress Ave', hunt: 'Color chase',
    task: 'Walk up Congress to the outside of Mexic-Arte Museum. Spot a color from your salsa along the way.',
  }],
  ['Pizza', {
    theme: 'Murals', start: 'Home Slice Pizza, 1415 S Congress Ave',
    finish: 'Jo’s Coffee, 1300 S Congress Ave', hunt: 'Love note',
    task: 'Find the “i love you so much” mural at Jo’s. Write your own six-word love note to Austin.',
  }],
  ['Ramen', {
    theme: 'Echoes', start: 'Ramen Tatsu-Ya, 1600 E 6th St',
    finish: 'Plaza Saltillo, 1501 E 5th St', hunt: 'Sound safari',
    task: 'Head over to Plaza Saltillo. Listen for three sounds that could open a song about East Austin.',
  }],
])

function stop(title: string, place: string, task: string): Activity {
  return { title, task, place, search: place }
}

export function austinRoute(request: PlanRequest, explore: boolean, index: number, dish: { name: string; title: string }) {
  const { people, budget, minutes, choice } = request
  const picnic = !explore && budget === 0
  const meal = !explore && !picnic
  const restaurant = meal ? foodRoutes.get(dish.name) : undefined
  const route = restaurant ?? walks[index % walks.length]
  const solo = people === 1
  const lead = explore ? 'Walk' : picnic ? 'Picnic' : dish.name.length > 14 ? 'Your pick' : dish.name
  const activities: Activity[] = []
  const reserve = minutes >= 180 && budget >= 15 ? 5 : 0
  const short = minutes === 30

  if (meal) {
    const limit = budgetLabel(budget - reserve, request)
    if (restaurant) {
      const action = short ? 'Order ahead for pickup.' : 'Check the menu before heading over.'
      activities.push(stop(dish.title, route.start, action + ' Aim for ' + limit + ' including tax and tip.'))
    } else {
      activities.push({
        title: dish.title, search: dish.name + ' near ' + route.start,
        task: 'Look for ' + dish.name + ' near ' + route.start + '. Aim for ' + limit + '.',
      })
    }
  } else if (picnic) {
    activities.push(stop('Pocket picnic', route.start,
      (choice ? 'Pack a snack inspired by ' + choice + '.' : 'Bring a snack from home.') + ' Find a spot outside to enjoy it.'))
  } else {
    activities.push(stop('First look', route.start, 'Find an unexpected detail and give this spot a new name based on it.'))
  }

  // Short meals stay at the first stop. Longer outings add the nearby landmark.
  const finish = route.finish
  if (short && meal) {
    activities.push({ ...activities[0], title: 'Food critic', task: 'Give your pick a three-word review. No adjectives allowed.' })
  } else {
    activities.push(stop(route.hunt, restaurant ? route.finish : route.start, route.task))
  }
  if (minutes >= 180) {
    activities.push(reserve ? {
      title: 'Coffee break', task: 'Keep ' + budgetLabel(reserve, request) + ' for a drink nearby. Sketch the view from your seat.',
      search: 'coffee near ' + finish,
    } : stop('Sketch break', finish, 'Sketch the view in one continuous line. Try it again with your other hand.'))
  }
  if (!short) {
    const photo = solo ? 'Frame a self-portrait' : 'Frame a group photo'
    activities.push(index % 2 === 0
      ? stop('Postcard shot', finish, photo + ' that could only have been taken here. Give it a one-word caption.')
      : stop('Plot twist', finish, solo ? 'Write a two-sentence mystery set here.' : 'Invent a story set here, one sentence per person.'))
  }
  return { title: lead + ' & ' + (short && meal ? 'Reviews' : route.theme), activities }
}
