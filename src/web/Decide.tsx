import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Plus, RotateCw, X } from 'lucide-react'
import { dishes, Faces, Sheet } from './Controls'
import './decide.css'

type Props = {
  people: number
  invite: (choices: string[]) => void
  plan: (choice: string) => void
}

// The first wedge ends at twelve o'clock. Angles increase clockwise.
function angle(index: number, count: number) {
  return (index - .5) * 360 / count
}

function CustomWheel({ choices }: { choices: string[] }) {
  const step = 360 / choices.length
  const wedges = choices.map((_, i) => {
    const colour = i % 2 ? 'var(--paper)' : i === choices.length - 1 ? '#ffad29' : 'var(--orange)'
    return colour + ' ' + i * step + 'deg ' + (i + 1) * step + 'deg'
  })
  return <div className="custom-wheel" style={{ background: 'conic-gradient(from -' + step + 'deg,' + wedges.join(',') + ')' }}>
    {choices.map((name, i) => {
      const rad = (angle(i, choices.length) + 14) * Math.PI / 180
      return <span key={name} style={{ top: 50 - 33 * Math.cos(rad) + '%', left: 50 + 33 * Math.sin(rad) + '%' }}>
        {String(i + 1).padStart(2, '0')}
      </span>
    })}
  </div>
}

function Marks() {
  return <svg className="marks" viewBox="0 0 100 100" aria-hidden="true">
    <g fill="currentColor">
      <path d="M5 70Q10 47 31 12C34 6 42 10 38 17L10 72Q3 81 5 70Z" />
      <path d="M23 81Q41 51 75 22C82 15 91 23 82 31L29 84Q19 91 23 81Z" />
      <path d="M41 90Q62 73 90 66C99 63 100 71 93 74L45 95Q34 99 41 90Z" />
    </g>
  </svg>
}

export default function Decide({ people, invite, plan }: Props) {
  const [choices, setChoices] = useState(dishes)
  const [rotation, setRotation] = useState(-41)
  const [spinning, setSpinning] = useState(false)
  const [winner, setWinner] = useState('')
  const [adding, setAdding] = useState(false)
  const [candidate, setCandidate] = useState('')
  const timer = useRef<number | undefined>()
  const name = candidate.trim()
  const duplicate = choices.some(c => c.toLowerCase() === name.toLowerCase())
  const original = choices.length === dishes.length && choices.every((c, i) => c === dishes[i])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function spin() {
    if (spinning) return
    const i = Math.floor(Math.random() * choices.length)
    setWinner('')
    setSpinning(true)
    setRotation((Math.ceil(rotation / 360) + 4) * 360 + angle(i, choices.length))
    timer.current = window.setTimeout(() => {
      setSpinning(false)
      setWinner(choices[i])
    }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 3000)
  }

  return <main className="decide">
    <div className="decide-frame">
      <div className="decide-layout">
        <div className="spin-heading">
          <p>Decide &nbsp;/&nbsp; Spin the fork</p>
          <h1 className="poster">You pick<i>.</i><br /><span>We spin<i>.</i></span></h1>
        </div>
        <div className="spin-options">
          <ol className={choices.length > 4 ? 'compact' : ''}>
            {choices.map((choice, index) => (
              <li key={choice}>
                {dishes.includes(choice) && <span className={'photo photo-' + choice.toLowerCase()} />}
                <b>{String(index + 1).padStart(2, '0')}</b>
                <span className="choice-name" title={choice}>{choice}</span>
                <button onClick={() => setChoices(choices.filter(c => c !== choice))}
                  aria-label={'Remove ' + choice} disabled={spinning || choices.length <= 2}><X strokeWidth={3} /></button>
              </li>
            ))}
          </ol>
          <div className="choice-actions">
            <button disabled={spinning || choices.length >= 8} onClick={() => { setCandidate(''); setAdding(true) }}>
              <Plus />{choices.length >= 8 ? '8 choices max' : 'Add a choice'}
            </button>
            {!original && <button disabled={spinning} onClick={() => setChoices(dishes)}>Reset</button>}
          </div>
        </div>
        <button className="big-action spin" disabled={spinning} onClick={spin}>
          <span>{spinning ? 'Spinning…' : 'Spin it!'}</span> <RotateCw strokeWidth={2.25} />
        </button>
        <div className="wheel-wrap">
          <div className="wheel" aria-hidden="true">
            <Marks /><Marks />
            <img className="rim" src="/images/wheel.webp" alt="" draggable="false" />
            {!original && <CustomWheel choices={choices} />}
            <img className="pointer" src="/images/pointer.webp" alt="" draggable="false"
              style={{ transform: 'translate(-50%, -50%) rotate(' + rotation + 'deg)' }} />
          </div>
          <div className="spin-group">
            <Faces count={people} /><strong>{people === 1 ? 'Solo' : people + ' friends'}</strong>
            <button className="invite" disabled={spinning} onClick={() => invite(choices)}>Invite <Plus strokeWidth={3} /></button>
          </div>
        </div>
      </div>
    </div>
    {adding && <Sheet title="Add a choice" close={() => setAdding(false)}>
      <form className="simple-form" onSubmit={e => {
        e.preventDefault()
        if (!name || duplicate) return
        setChoices([...choices, dishes.find(c => c.toLowerCase() === name.toLowerCase()) || name])
        setAdding(false)
      }}>
        <h2>One more<span>?</span></h2>
        <label htmlFor="new-choice">Add a choice</label>
        <input id="new-choice" value={candidate} maxLength={40} onChange={e => setCandidate(e.target.value)}
          required placeholder="Sushi, curry, a picnic…" />
        {duplicate && <p role="alert">That one’s already on the wheel.</p>}
        <button className="sheet-action" disabled={!name || duplicate}>Add to wheel <Plus /></button>
      </form>
    </Sheet>}
    {winner && <Sheet title="Spin result" close={() => setWinner('')}>
      <div className="simple-form">
        <p>The fork has spoken.</p>
        <h2>{winner}<span>!</span></h2>
        <button className="sheet-action" onClick={() => plan(winner)}>Make a plan <ArrowUpRight /></button>
        <button className="text-link" onClick={spin}>Spin again <RotateCw size={18} /></button>
      </div>
    </Sheet>}
  </main>
}
