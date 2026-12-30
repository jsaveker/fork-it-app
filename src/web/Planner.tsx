import { useState } from 'react'
import { ArrowRight, ArrowUpRight, ChevronDown, Clock3, Database, Dice5, Map, Plus, Sparkles, Users, UtensilsCrossed } from 'lucide-react'
import type { PlanRequest } from '../adventures/Adventures'
import { budgetLabel } from '../adventures/locations'
import { duration } from '../adventures/plans'
import { Faces } from './Controls'
import './planner.css'

const modes = [
  ['Eat', UtensilsCrossed], ['Explore', Map], ['Decide', Dice5], ['Surprise me', Sparkles],
] as const

const fields = [
  { field: 'people', label: 'Group size', Icon: Users, options: Array.from({length: 12}, (_, i) => i + 1),
    format: (n: number) => n === 1 ? '1 person' : `${n} people` },
  { field: 'budget', label: 'Budget per person', Icon: Database, options: [0, 10, 15, 25, 50, 100],
    format: budgetLabel },
  { field: 'minutes', label: 'Time available', Icon: Clock3, options: [30, 60, 120, 180, 240], format: duration },
] as const

type Props = {
  settings: PlanRequest
  update: (s: PlanRequest) => void
  plan: () => void
  decide: () => void
  group: () => void
  info: () => void
}

export default function Planner({settings, update, plan, decide, group, info}: Props) {
  const [hop, setHop] = useState(false)
  return <main className="planner">
    <div className="home-stage">
      <div className="home-body">
        <div className="home-heading">
          <h1 className="poster">No plans?<br /><span>Fork it<i>.</i></span></h1>
          <p>The cure for ‘I don’t mind’.</p>
        </div>
        <div className="home-controls">
          <div className="modes" role="group" aria-label="Type of plan">
            {modes.map(([mode, Icon]) =>
              <button key={mode} aria-pressed={mode === settings.mode}
                onClick={() => mode === 'Decide' ? decide() : update({...settings, mode})}>
                <Icon strokeWidth={2.5} />{mode}
              </button>)}
          </div>
          <div className="filters">
            {fields.map(({field, label, Icon, options, format}) =>
              <label key={field}>
                <Icon aria-hidden="true" />
                <span>{format(settings[field], settings)}</span><ChevronDown className="down" strokeWidth={3.5} />
                <select aria-label={label} value={settings[field]}
                  onChange={e => update({...settings, [field]: Number(e.target.value)})}>
                  {options.map(n => <option value={n} key={n}>{format(n, settings)}</option>)}
                </select>
              </label>)}
          </div>
          <button className="big-action" onClick={plan}><span>Fork it!</span> <ArrowUpRight strokeWidth={3.3} /></button>
        </div>
        <div className="mascot" aria-hidden="true">
          <img src="/images/fork.webp" className={hop ? 'hop' : ''} alt="" draggable="false"
            onClick={() => setHop(true)} onAnimationEnd={() => setHop(false)} />
        </div>
      </div>
    </div>
    <div className="group-strip"><div>
      <Faces /><strong>Going with friends?</strong>
      <button className="invite" onClick={group}><Plus strokeWidth={3} />Start a group</button>
      <button className="instructions" onClick={info}>How it works <ArrowRight strokeWidth={2.6} /></button>
    </div></div>
  </main>
}
