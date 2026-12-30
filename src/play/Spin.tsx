import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, Plus, RotateCw, X } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Art, modeList, modes, saveGame } from './shared'
import './spin.css'

const defaults = ['Go out', 'Stay in']
function issue(choices: string[]) {
  const values = choices.map(c => c.trim().toLowerCase())
  if (values.includes('')) return 'Enter a name for each choice.'
  return new Set(values).size !== values.length ? 'Give each choice a different name.' : ''
}

export function Home() {
  const navigate = useNavigate()
  const [choices, setChoices] = useState(defaults)
  const [error, setError] = useState('')
  return <section className="home">
    <div className="home-frame">
      <div className="home-body">
        <h1><span>Can’t decide?</span> <strong>Fork it<i>.</i></strong></h1>
        <Art name="hero" className="hero" />
        <form onSubmit={e => {
          e.preventDefault()
          if (issue(choices)) return setError(issue(choices))
          navigate('/spin', { state: { choices: choices.map(c => c.trim()) } })
        }}>
          <p>Two choices. One spin.</p>
          <div className="pair">
            {choices.map((c,i) => <input key={i} value={c} placeholder={defaults[i]} aria-label={'Choice ' + (i + 1)}
              maxLength={32} onFocus={e => e.target.select()} onChange={e => {
                setError('')
                setChoices(choices.map((s,j) => i === j ? e.target.value : s))
              }} />)}
            <span>or</span>
          </div>
          {error && <div role="alert">{error}</div>}
          <button className="btn"><span>Spin it!</span> <RotateCw /></button>
        </form>
      </div>
    </div>
    <nav className="dock" aria-label="Game modes"><div>
      {modeList.map(mode => <Link key={mode} to={'/' + mode}>
        <Art name={modes[mode].art} /> {modes[mode].title} <ArrowUpRight />
      </Link>)}
    </div></nav>
  </section>
}

type Phase = 'edit' | 'spinning' | 'gut' | 'result'

function Wheel({ choices, phase, winner }: { choices: string[], phase: Phase, winner: number }) {
  const step = 360 / choices.length
  const colors = choices.map((_,i) => {
    const fill = i === choices.length - 1 && i % 2 === 0 ? '#ffc08c' : i % 2 ? 'var(--paper)' : 'var(--orange)'
    return fill + ' ' + i*step + 'deg ' + (i+1)*step + 'deg'
  })
  return <div className={'wheel ' + phase} aria-hidden="true">
    <div className="wheel-inner" style={{ background: 'conic-gradient(from ' + (-90-step/2) + 'deg,' + colors.join(',') + ')' }}>
      {choices.map((label,i) => {
        const r = (i*step-90)*Math.PI/180
        const art = choices.length === 2 && defaults[i] === label
        return <span className={'segment' + (choices.length === 2 ? ' dual' : '')} key={i}
          style={{left: (50 + 30*Math.sin(r)) + '%', top:(50 - 30*Math.cos(r)) + '%'}}>
          {art && <Art name={i ? 'sofa' : 'disco'} />}
          {choices.length === 2 && label.length <= 9 ? label : i+1}
        </span>
      })}
    </div>
    <Art name="fork" className="needle" />
    {phase === 'result' && <div className="landed" style={{transform:'rotate(' + (winner*step-90) + 'deg)'}}><Art name="fork" /></div>}
  </div>
}

export function Spin() {
  const { state } = useLocation()
  const [choices, setChoices] = useState<string[]>(state?.choices ?? defaults)
  const [phase, setPhase] = useState<Phase>(state?.choices ? 'spinning' : 'edit')
  const [winner, setWinner] = useState(() => Math.floor(Math.random() * choices.length))
  const [hope, setHope] = useState<number>()
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (phase === 'spinning') {
      const instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const timer = window.setTimeout(() => setPhase('gut'), instant ? 250 : 2080)
      return () => clearTimeout(timer)
    }
    if (phase !== 'edit') {
      window.scrollTo(0,0)
      heading.current?.focus({preventScroll:true})
    }
  }, [phase])

  function spin() {
    if (issue(choices)) return setError(issue(choices))
    setChoices(choices.map(c => c.trim()))
    setWinner(Math.floor(Math.random()*choices.length))
    setHope(undefined)
    setPhase('spinning')
    window.scrollTo(0,0)
  }
  function reveal() {
    saveGame('spin', choices.join(' or '), choices[winner])
    setPhase('result')
  }
  const gut = phase === 'gut'
  return <section className={'spin-page ' + (gut ? 'gut' : 'night')}>
    <div className="spin-layout">
      <h1 ref={heading} tabIndex={-1} aria-live="polite">
        {{edit:'Spin it', spinning:'Spinning', gut:'Gut check', result:'It’s in'}[phase]}<em>.</em>
      </h1>
      <div className="spin-visual">{gut ? <Art name="think" /> : <Wheel choices={choices} phase={phase} winner={winner} />}</div>
      {phase === 'edit' && <form className="spin-controls" onSubmit={e => {e.preventDefault(); spin()}}>
        {choices.map((c,i) => <div className="spin-choice" key={i}>
          <label htmlFor={'choice'+i}>{i+1}</label>
          <input value={c} id={'choice'+i} aria-label={'Choice ' + (i+1)} maxLength={32}
            placeholder="Add a choice" onFocus={e => e.target.select()} onChange={e => {
              setError('')
              setChoices(choices.map((s,j) => i === j ? e.target.value : s))
            }}/>
          {choices.length > 2 && <button type="button" aria-label={'Remove choice ' + (i+1)}
            onClick={() => {setError(''); setChoices(choices.filter((_,j) => i !== j))}}><X /></button>}
        </div>)}
        {choices.length < 8 && <button className="text-action" type="button" onClick={() => {
          setChoices([...choices,''])
          requestAnimationFrame(() => document.getElementById('choice'+choices.length)?.focus())
        }}><Plus /> Add a choice</button>}
        {error && <p role="alert">{error}</p>}
        <button className="btn">Spin it! <RotateCw /></button>
      </form>}
      {phase === 'spinning' && <p className="spin-caption">What’s your gut telling you?</p>}
      {gut && <div className="spin-controls">
        <p className="spin-caption">Which one are you hoping for?</p>
        <div className="hope-options">{choices.map((c,i) => <button key={i} aria-pressed={hope === i} onClick={() => setHope(i)}>
          {c} {hope === i && <Check />}</button>)}</div>
        <button onClick={reveal} className="btn dark">Reveal result <ArrowRight /></button>
      </div>}
      {phase === 'result' && <div className="spin-controls">
        <h2 role="status">{choices[winner]}</h2>
        {hope !== undefined && <p className="spin-caption">{hope === winner ? 'Your gut agrees!' : 'You were hoping for ' + choices[hope] + '. Trust your gut?'}</p>}
        <button className="btn" onClick={spin}>Spin again <RotateCw /></button>
        <button className="text-action" onClick={() => setPhase('edit')}>Edit choices <ArrowUpRight /></button>
      </div>}
    </div>
  </section>
}
