import { useEffect, useState } from 'react'
import { ArrowUpRight, Check, Pause, Play, RotateCw, Shuffle, Timer, X } from 'lucide-react'
import { Art, saveGame } from './shared'
import { challenges, clockText, shuffle } from './challenges'
import './social.css'

export default function Surprise() {
  const [deck, setDeck] = useState(() => [challenges[0], ...shuffle(challenges.slice(1))])
  const [deadline, setDeadline] = useState<number | null>(null)
  const [remaining, setRemaining] = useState<number | null>(null)
  const [complete, setComplete] = useState(false)
  const card = deck[0]
  const duration = card.minutes * 60
  const [first, last] = card.title.split(' ')

  // Background tabs throttle intervals. Use the deadline instead of counting ticks.
  useEffect(() => {
    if (deadline === null) return
    const interval = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      setRemaining(left)
      if (!left) setDeadline(null)
    }, 250)
    return () => clearInterval(interval)
  }, [deadline])

  function start(seconds = duration) {
    setRemaining(seconds)
    setDeadline(Date.now() + seconds * 1000)
    setComplete(false)
  }

  function reset() {
    setRemaining(null)
    setDeadline(null)
    setComplete(false)
  }

  function next() {
    reset()
    setDeck(deck.length > 1 ? deck.slice(1) : shuffle(challenges, card))
  }

  function finish() {
    setDeadline(null)
    setComplete(true)
    saveGame('surprise', card.title, `Completed in ${clockText(duration - (remaining ?? 0))}`)
  }

  const ready = remaining === null
  const expired = remaining === 0
  const status = complete ? 'Challenge complete!' : expired ? 'Time’s up!' : ready ? `${card.minutes} min` : !deadline ? 'Paused' : ''

  return <section className="social surprise">
    <div className="social-layout">
      <div className="social-badge"><Art name="surprise" />Surprise me</div>
      <h1 className="social-heading" aria-live="polite">{first} <span>{last}<em>.</em></span></h1>
      <div className="social-picture" key={card.title}><Art name={card.art} /></div>
      <div className="social-copy">
        <div className="surprise-clock">
          {complete ? <Check /> : <Timer />}
          <span role="status">{status}</span>
          {!ready && !complete && !expired && <span role="timer">{clockText(remaining)}</span>}
        </div>
        {!ready && !complete && <progress aria-label="Time remaining" max={duration} value={remaining} />}
        <p>{card.prompt}</p>
      </div>
      <div className="social-actions">
        {complete ? <button className="btn" onClick={next}>Next challenge <ArrowUpRight /></button>
          : ready ? <button className="btn" onClick={() => start()}>Start challenge <ArrowUpRight /></button>
          : expired ? <button className="btn" onClick={() => start()}>Try again <RotateCw /></button>
          : <button className="btn" onClick={finish}>We did it! <Check /></button>}
        <div className="social-tools">
          {(ready || expired) && <button className="social-link" onClick={next}><Shuffle size={18} /> New challenge</button>}
          {complete && <button className="social-link" onClick={() => start()}><RotateCw size={18} /> Play again</button>}
          {!ready && !expired && !complete && <>
            {deadline
              ? <button className="social-link" onClick={() => setDeadline(null)}><Pause size={18} /> Pause</button>
              : <button className="social-link" onClick={() => start(remaining)}><Play size={18} /> Resume</button>}
            <button className="social-link" onClick={reset}><X size={18} /> Cancel</button>
          </>}
        </div>
      </div>
    </div>
  </section>
}
