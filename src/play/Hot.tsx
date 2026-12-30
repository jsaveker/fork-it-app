import { useEffect, useState } from 'react'
import { ArrowRight, Check, LockKeyhole, Plus, RefreshCw, Shuffle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Art, RoomLink, saveGame } from './shared'
import type { RoomController, RoundInput } from './rooms'
import './hot.css'

const rounds: RoundInput[] = [
  {question: 'Give up coffee or cheese?', choices: ['Coffee', 'Cheese']},
  {question: 'Never sing or never dance?', choices: ['Sing', 'Dance']},
  {question: 'Always early or always late?', choices: ['Early', 'Late']},
  {question: 'Go out or stay in?', choices: ['Go out', 'Stay in']},
  {question: 'Read minds or fly?', choices: ['Read minds', 'Fly']},
  {question: 'Give up music or movies?', choices: ['Music', 'Movies']},
  {question: 'Beach or mountains?', choices: ['Beach', 'Mountains']},
  {question: 'Only sweet or only salty?', choices: ['Sweet', 'Salty']},
  {question: 'Time travel or teleport?', choices: ['Time travel', 'Teleport']},
  {question: 'Always whisper or always shout?', choices: ['Whisper', 'Shout']},
  {question: 'Dogs or cats?', choices: ['Dogs', 'Cats']},
  {question: 'Win a medal or win an Oscar?', choices: ['Medal', 'Oscar']},
]

function Breakdown({ question, choices, results }: RoundInput & { results: [number, number] }) {
  const [a,b] = results
  const first = Math.round(100*a / (a+b))
  const [left,right] = choices
  useEffect(() => {
    saveGame('hot', question, left + ' ' + first + '% · ' + right + ' ' + (100-first) + '%')
  }, [question, left, right, first])
  return <div className="breakdown" role="status">
    {choices.map((label, i) => {
      const value = i ? 100 - first : first
      return <div key={i} className="vote-bar">
        <div><span>{label}</span><span aria-hidden="true" style={{clipPath:'inset(0 ' + (100-value) + '% 0 0 round 99px)'}}>{label}</span></div>
        <strong>{value}%</strong>
      </div>
    })}
  </div>
}

export default function Hot({ session }: { session: RoomController }) {
  const {room, busy, error, host} = session
  const navigate = useNavigate()
  const [turn,setTurn] = useState(1)
  const [picked,setPicked] = useState<0 | 1>()
  const [totals,setTotals] = useState<[number,number]>([0,0])
  const [passed,setPassed] = useState(false)
  const [shown,setShown] = useState(false)
  const number = room?.round ?? turn
  const current = room ?? rounds[(number-1) % rounds.length]
  const {question, choices} = current
  const count = room?.count ?? totals[0]+totals[1]
  const results = room ? room.results : shown ? totals : null
  const waiting = room ? session.voted : passed
  const art = question === rounds[0].question ? 'takes' : number % 2 ? 'think' : 'hero'
  useEffect(() => { setPicked(undefined) }, [number])

  async function invite() {
    const code = await session.create({mode:'hot', question, choices})
    if (code) navigate('/room/' + code)
  }
  function confirm() {
    if (picked === undefined) return
    if (room) return session.vote(picked)
    const updated: [number,number] = [...totals]
    updated[picked]++
    setTotals(updated)
    setPassed(true)
    setPicked(undefined)
  }
  function next() {
    if (room) {
      const i = rounds.findIndex(r => r.question === question)
      return session.next(rounds[(i+1) % rounds.length])
    }
    setShown(false)
    setPassed(false)
    setTotals([0,0])
    setPicked(undefined)
    setTurn(turn + 1)
  }
  return <section className="hot">
    <div className="hot-frame">
      <div className="hot-body">
        <div className="hot-badge"><Art name="hot" />Hot takes <span>/</span> Round {String(number).padStart(2,'0')}</div>
        <h1 className={question.length > 26 ? 'long' : ''}>{question}</h1>
        <Art className="hot-mascot" name={art} />
        <div className="hot-controls">
          {results ? <Breakdown {...current} results={results} /> : waiting ? <h2 role="status">Vote locked! <LockKeyhole /></h2>
            : <div className="vote-choices">
              {([0,1] as const).map(i => <button key={i} onClick={() => setPicked(i)} disabled={busy} aria-pressed={picked === i}>
                {choices[i]} {picked === i && <Check />}
              </button>)}
            </div>}
          <div className="hot-meta">
            {room && <RoomLink code={room.code} />}
            <span role="status"><LockKeyhole /> {count ? count + (count === 1 ? ' vote' : ' votes') : 'Secret vote'}</span>
            {room && !results && <button onClick={session.refresh} disabled={busy} aria-label="Refresh votes"><RefreshCw /></button>}
            {!room && !count && <>
              <button onClick={invite} disabled={busy}>{busy ? 'Creating room…' : 'Invite'} <Plus /></button>
              <button onClick={next} disabled={busy}>Skip <Shuffle /></button>
            </>}
          </div>
          {results ? (!room || host ? <button className="btn dark" onClick={next} disabled={busy}>Next round <ArrowRight /></button>
            : <p>Waiting for the host to start the next round.</p>)
            : <>
              {!waiting && <button className="btn dark" disabled={picked === undefined || busy} onClick={confirm}>Lock in vote <ArrowRight /></button>}
              {!room && waiting && <button className="btn dark" onClick={() => setPassed(false)}>Pass to next player <ArrowRight /></button>}
              {room && !host && waiting && <p>Waiting for the host to reveal the votes.</p>}
              {room && host && <p>Wait for everyone’s vote before revealing.</p>}
              {((!room && count > 0) || host) && <button className={room && waiting ? 'btn dark' : 'text-action'}
                disabled={!count || busy} onClick={() => room ? session.reveal() : setShown(true)}>Reveal votes <ArrowRight /></button>}
            </>}
          {error && <p role="alert">{error}</p>}
        </div>
      </div>
    </div>
  </section>
}
