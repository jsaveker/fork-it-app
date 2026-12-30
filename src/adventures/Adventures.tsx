import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft, ArrowUpRight, Bookmark, BookOpen, Camera, Check, ChevronRight, Clock3,
  Coffee, Coins, Dices, Headphones, MapPin, Medal, Palette, RotateCcw, Signpost,
  Trees, Trash2, Users, Utensils, Zap,
} from 'lucide-react'
import { budgetLabel } from './locations'
import { duration, makePlan, mapSearch, type PlanRequest } from './plans'
import { readHistory, withAdventure, writeHistory, type Adventure } from './history'
import './adventures.css'

export type { PlanRequest } from './plans'

type Props = {
  roll?: number
  request: PlanRequest | null
  onGoHome: () => void
}

function preview(request: PlanRequest, roll = 0): Adventure {
  return { id: '', plan: makePlan(request, roll), roll, done: null }
}

function progress({ done, plan }: Adventure) {
  if (done === null) return 'Saved for later'
  if (done === plan.stops.length) return 'Complete'
  return `Stop ${done + 1} of ${plan.stops.length}`
}

const stamps: Record<string, typeof Camera> = {
  'Neon alley': Zap, 'Book hunt': BookOpen, 'Colour chase': Palette, 'Sound safari': Headphones,
  'Café interlude': Coffee, 'Leaf trail': Trees, 'Letter spotting': Signpost, 'Pocket picnic': Trees,
  'Plot twist': BookOpen, 'Quiet corner': Trees,
}

function Stamp({ title, first }: { title: string; first: boolean }) {
  const food = ['Dumpling run', 'Taco stop', 'Slice hunt', 'Noodle stop'].indexOf(title)
  const Icon = Object.prototype.hasOwnProperty.call(stamps, title) ? stamps[title] : first ? Utensils : Camera
  return (
    <span className="adv-stamp" aria-hidden="true">
      {food >= 0 ? <span className={`adv-food adv-food-${food}`} />
        : title === 'Record hunt' ? <span className="adv-vinyl" />
        : <Icon className={title === 'Neon alley' ? 'adv-neon' : undefined} />}
    </span>
  )
}

function Library({ entries, onGoHome, onOpen, onRemove }: {
  entries: Adventure[]
  onGoHome: () => void
  onOpen: (item: Adventure) => void
  onRemove: (item: Adventure) => void
}) {
  const [removing, setRemoving] = useState('')
  return (
    <div className="adv-layout">
      <div className="adv-intro">
        <h1>My<br />adventures<span>.</span></h1>
        <p className="adv-note">{entries.length
          ? 'Saved on this device.'
          : 'Start an adventure or save a plan for later. You’ll find it here on this device.'}</p>
        <button className="adv-primary" onClick={onGoHome}>Make a plan <ArrowUpRight /></button>
      </div>
      {!entries.length
        ? <img className="adv-art" src="/images/fork.webp" alt="" />
        : <ul className="adv-library">
          {entries.map(item => {
            const { title, request, stops } = item.plan
            const complete = item.done === stops.length
            return (
              <li key={item.id}>
                {removing === item.id ? (
                  <div className="adv-confirm">
                    <p>Remove “{title}” and its progress?</p>
                    <button className="adv-action" onClick={() => setRemoving('')}>Cancel</button>
                    <button className="adv-small" onClick={() => { onRemove(item); setRemoving('') }}>Remove</button>
                  </div>
                ) : (
                  <>
                    <button className="adv-open" onClick={() => { onOpen(item); window.scrollTo(0, 0) }}>
                      <span className="adv-open-info">
                        <span className="adv-tag">{complete && <Medal size={16} />}{progress(item)}</span>
                        <strong>{title.startsWith('Your pick & ') && request.choice ? request.choice : title}</strong>
                        <span>{request.location} · {duration(request.minutes)} · {request.people === 1 ? 'Solo' : `${request.people} people`}</span>
                      </span>
                      <ChevronRight />
                    </button>
                    <button className="adv-delete" aria-label={`Remove ${title}`} onClick={() => setRemoving(item.id)}>
                      <Trash2 size={19} />
                    </button>
                  </>
                )}
              </li>
            )
          })}
        </ul>}
    </div>
  )
}

function RouteList({ item, onCheck }: { item: Adventure; onCheck: () => void }) {
  const { plan, done } = item
  const current = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (done !== null) current.current?.focus()
  }, [done])

  return (
    <ol className="adv-stops" aria-label="Itinerary">
      {plan.stops.map((stop, i) => {
        const checked = done !== null && done > i
        const active = done === i
        return (
          <li key={i} className={active ? 'adv-current' : checked ? 'adv-checked' : ''}
            aria-current={active ? 'step' : undefined} tabIndex={-1} ref={active ? current : null}>
            <span className="adv-marker" aria-hidden="true">{checked ? <Check strokeWidth={3.5} /> : i + 1}</span>
            <div>
              <div className="adv-stop-title">
                <h2>{stop.title}</h2>
                <span>{checked ? 'Done' : duration(stop.minutes)}</span>
              </div>
              {stop.place && <p className="adv-place">{stop.place}</p>}
              <p>{stop.task}</p>
              <div className="adv-actions">
                <a className="adv-action" href={mapSearch(stop.search, plan.request.location)} target="_blank"
                  rel="noopener noreferrer" aria-label={`Search Maps for ${stop.search} in ${plan.request.location} (Apple Maps)`}>
                  {stop.place ? 'Open in Maps' : 'Search Maps'} <ArrowUpRight size={18} />
                </a>
                {active && (
                  <button className="adv-small" onClick={onCheck}>
                    <Check size={19} /> {i === plan.stops.length - 1 ? 'Finish adventure' : 'Mark done'}
                  </button>
                )}
              </div>
            </div>
            <Stamp title={stop.title} first={i === 0} />
          </li>
        )
      })}
    </ol>
  )
}

export default function Adventures({ request, roll, onGoHome }: Props) {
  const [entries, setEntries] = useState(readHistory)
  const [item, setItem] = useState(() => request ? preview(request, roll) : null)
  const [reward, setReward] = useState(false)
  const [failed, setFailed] = useState(false)

  function save(next: Adventure | null, remove?: Adventure) {
    const previous = failed ? entries : readHistory()
    const updated = next ? withAdventure(previous, next) : previous.filter(entry => entry.id !== remove?.id)
    setFailed(!writeHistory(updated))
    setEntries(updated)
    setItem(next)
  }

  const warning = failed && <p role="alert" className="adv-warning">Couldn’t save changes on this device. They’ll be lost if you leave.</p>
  if (!item) return (
    <main className="adv">
      {warning}
      <Library entries={entries} onGoHome={onGoHome} onOpen={setItem} onRemove={entry => save(null, entry)} />
    </main>
  )

  const { plan, done, id } = item
  const { location, minutes, budget, people } = plan.request
  const complete = done === plan.stops.length
  const split = plan.title.lastIndexOf(' & ')
  const back = () => {
    setReward(false)
    setItem(null)
    window.scrollTo(0, 0)
  }
  const showReward = () => {
    setReward(true)
    window.scrollTo(0, 0)
  }
  const record = (count: number | null) => {
    save({ ...item, id: id || crypto.randomUUID?.() || Date.now().toString(36), done: count })
    if (count === plan.stops.length) showReward()
  }

  if (reward) return (
    <main className="adv adv-reward">
      {warning}
      <div className="adv-layout">
        <div className="adv-intro">
          <h1 aria-live="polite">Quest<br />complete<span>!</span></h1>
          <h2>{plan.title}</h2>
          <p>{location} · {done}/{plan.stops.length} stops</p>
          {request
            ? <Link to="/adventures" className="adv-primary">My adventures <ArrowUpRight /></Link>
            : <button className="adv-primary" onClick={back}>My adventures <ArrowUpRight /></button>}
          <button className="adv-action" onClick={() => setReward(false)}><ArrowLeft /> View itinerary</button>
        </div>
        <img className="adv-art" src="/images/badge.webp" alt="A collectible vinyl and dumpling badge" />
      </div>
    </main>
  )

  return (
    <main className="adv">
      {warning}
      <div className="adv-layout">
        <div className="adv-intro">
          <button className="adv-action adv-back" onClick={request ? onGoHome : back}>
            <ArrowLeft /> {request ? 'Make a plan' : 'My adventures'}
          </button>
          <h1 className={split > 9 || plan.title.endsWith('& Street art') ? 'adv-long' : undefined} aria-live="polite">
            {plan.title.slice(0, split)}<br />{plan.title.slice(split + 1)}<span>.</span>
          </h1>
          <p className="adv-location"><MapPin /> {location}</p>
          <div className="adv-meta">
            <span><Users />{people === 1 ? 'Solo' : `${people} people`}</span>
            <span><Coins />{budgetLabel(budget, plan.request)}</span>
            <span><Clock3 />{duration(minutes)}</span>
          </div>
          {plan.stops.some(stop => stop.place) && <p className="adv-disclaimer">
            {budget ? 'Check hours and prices before you go. ' : ''}Times are estimates.
          </p>}
          {done === null ? (
            <>
              <button className="adv-primary" onClick={() => record(0)}>Start adventure <ArrowUpRight /></button>
              <div className="adv-options">
                {id && !failed ? <span role="status"><Check /> Saved for later</span>
                  : <button className="adv-action" onClick={() => record(null)}><Bookmark /> Save for later</button>}
                <button className="adv-action" onClick={() => setItem(preview(plan.request, item.roll + 1))}>
                  <Dices /> Reroll
                </button>
              </div>
            </>
          ) : complete ? (
            <button className="adv-primary" onClick={showReward}>View reward <Medal /></button>
          ) : (
            <div className="adv-progress">
              <div className="adv-options">
                <strong role="status">{progress(item)}</strong>
                {done > 0 && <button className="adv-action" onClick={() => record(done - 1)}><RotateCcw /> Undo last</button>}
              </div>
              <progress value={done} max={plan.stops.length} aria-label="Stops completed" />
            </div>
          )}
        </div>
        <RouteList item={item} onCheck={() => record((done ?? 0) + 1)} />
      </div>
    </main>
  )
}
