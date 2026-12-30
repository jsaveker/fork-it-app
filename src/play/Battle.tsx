import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, Crown, Pencil, Plus, Sparkles, Undo2, X } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { fridayNight, matchInput, readMatch, setupError, standings, voteWinner, type Bracket, type Side } from './bracket'
import { Art, RoomLink, saveGame } from './shared'
import type { RoomController } from './rooms'
import './battle.css'

function BattleSetup({ game, start, close }: {
  game: Bracket
  start: (game: Bracket) => void
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [title, setTitle] = useState(game.title)
  const [choices, setChoices] = useState(game.options)
  const [error, setError] = useState('')
  useEffect(() => { dialog.current?.showModal() }, [])
  return (
    <dialog className="dialog battle-setup" aria-labelledby="battle-edit" ref={dialog} onClose={close}>
      <form onSubmit={event => {
        event.preventDefault()
        const options = choices.map(s => s.trim())
        const issue = setupError(title.trim(), options)
        if (issue) return setError(issue)
        start({ title: title.trim(), options, picks: [] })
        dialog.current?.close()
      }}>
        <div className="battle-form-row">
          <h2 id="battle-edit">Edit battle</h2>
          <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
        </div>
        <label>Battle title
          <input required maxLength={36} value={title} onChange={event => setTitle(event.target.value)} />
        </label>
        <div className="battle-form-row">
          <strong>Matchups</strong>
          <button type="button" onClick={() => setChoices(choices.length === 8
            ? choices.slice(0, 4) : [...choices, '', '', '', ''])}>
            {choices.length === 8 ? 'Use 4 choices' : 'Use 8 choices'}
          </button>
        </div>
        <div className="battle-fields">
          {choices.map((choice, i) => (
            <input key={i} required maxLength={28} aria-label={`Choice ${i + 1}`} placeholder={`Choice ${i + 1}`}
              value={choice} onChange={event => setChoices(choices.map((c, j) => i === j ? event.target.value : c))} />
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="btn">{game.picks.length ? 'Restart battle' : 'Start battle'} <ArrowRight /></button>
      </form>
    </dialog>
  )
}

function BracketTree({ options, alive, active }: { options: string[], alive: number[], active: number[] }) {
  const n = options.length
  const depth = Math.log2(n)
  const width = 100 / depth
  return (
    <div className={`battle-tree ${n === 8 || options.some(name => name.length > 9) ? 'compact' : ''}`}>
      <ol aria-label="Bracket">
        {options.map((name, index) => (
          <li key={index} className={active.includes(index) ? 'current' : ''}>
            {alive.includes(index) ? name : <s>{name}</s>}
          </li>
        ))}
      </ol>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {Array.from({ length: depth }, (_, level) => {
          const count = n / (2 ** (level + 1))
          return Array.from({ length: count }, (_, row) => {
            const y = (100 * row + 25) / count
            return <path key={row} d={`M${level * width} ${y} h${width} v${50 / count} h-${width}`} />
          })
        })}
      </svg>
      <Crown aria-hidden="true" fill="currentColor" />
    </div>
  )
}

function Contender({ name, index }: { name: string, index: number }) {
  const key = name.toLowerCase()
  if (key === 'bowling' || key === 'karaoke' || key === 'arcade' || key === 'movies') {
    return <Art name={key} className="battle-art" />
  }
  return (
    <span className="battle-medal" aria-hidden="true">
      <Sparkles />{String(index + 1).padStart(2, '0')}
    </span>
  )
}

function Champion({ name, title, score, tied, session, replay, edit }: {
  name: string, title: string, score?: string, tied: boolean, session: RoomController, replay: () => void, edit: () => void
}) {
  useEffect(() => { saveGame('battle', title, name) }, [name, title])
  return (
    <div className="battle-champ">
      <div role="status">
        <p className="battle-round">Champion</p>
        <h2>We have a winner!</h2>
        <Art name="trophy" />
        <h3>{name}</h3>
        {score && <p>{score}{tied && ' · Tie broken by a fork flip'}</p>}
      </div>
      {session.room && !session.host
        ? <><p>Waiting for a rematch</p><Link className="battle-tool" to="/battle">Start your own battle <ArrowRight /></Link></>
        : <>
            <button className="btn" disabled={session.busy} onClick={replay}>Play again <ArrowRight /></button>
            <button className="battle-tool" disabled={session.busy} onClick={edit}>New battle <Pencil /></button>
          </>}
    </div>
  )
}

export default function Battle({ session }: { session: RoomController }) {
  const [local, setLocal] = useState(fridayNight)
  const [editing, setEditing] = useState(false)
  const navigate = useNavigate()
  const { room, error, busy, host, voted } = session
  const game = room ? readMatch(room) : local
  if (!game) return <section className="night battle">This bracket is invalid. <Link to="/battle">Start a new battle</Link></section>

  const { alive, stage } = standings(game)
  const results = room?.results
  const winner = results ? voteWinner(results, room.code, room.round) : null
  const tied = !!results && results[0] === results[1]
  const advance = (side: Side) => ({ ...game, picks: [...game.picks, side] })
  const survivors = winner === null ? alive : standings(advance(winner)).alive
  const done = survivors.length === 1
  const change = (next: Bracket) => {
    if (room) void session.next(matchInput(next))
    else setLocal(next)
  }
  const invite = async () => {
    const code = await session.create({ mode: 'battle', ...matchInput(game) })
    if (code) navigate(`/room/${code}`)
  }

  return (
    <section className="night battle">
      <div className="battle-layout">
        <aside className="battle-side">
          <div className="battle-brand">
            <h1><span>Battle</span> <span>it.<Art name="trophy" /></span></h1>
            <h2>{game.title}</h2>
          </div>
          <BracketTree options={game.options} alive={survivors}
            active={winner === null ? alive.slice(0, 2) : [alive[winner]]} />
        </aside>
        <div className="battle-stage">
          {done ? (
            <Champion name={game.options[survivors[0]]} title={game.title} tied={tied} session={session}
              score={results && winner !== null ? `${results[winner]} – ${results[1 - winner]} vs ${game.options[alive[1 - winner]]}` : undefined}
              replay={() => change({ ...game, picks: [] })} edit={() => setEditing(true)} />
          ) : (
            <>
              <div role="status">
                <p className="battle-round">{stage}</p>
                <h2>{results ? 'Votes in.' : room && voted ? 'Vote locked.' : 'Pick a winner.'}</h2>
              </div>
              <div className="battle-choices">
                {([0, 1] as const).map(side => {
                  const index = alive[side]
                  const name = game.options[index]
                  return (
                    <button key={side} className="battle-pick" disabled={busy || !!room && (voted || !!results)}
                      onClick={() => room ? session.vote(side) : setLocal(advance(side))}>
                      <span className="battle-object" key={index}><Contender name={name} index={index} /></span>
                      <span className={`btn battle-label ${name.length > 8 ? 'long' : ''} ${results && winner !== side ? 'out' : ''}`}>
                        <span>{name}</span>
                        {results ? <strong>{results[side]} {winner === side && <Check aria-label="Won" />}</strong> : <ArrowUpRight />}
                      </span>
                    </button>
                  )
                })}
                <span className="battle-versus" aria-hidden="true">VS</span>
              </div>
              {tied && <p role="status">Tie broken by a fork flip.</p>}
              <div className="battle-tools">
                {room ? (
                  <>
                    <RoomLink code={room.code} />
                    <span role="status">{room.count} {room.count === 1 ? 'vote' : 'votes'}</span>
                    {host && (winner !== null
                      ? <button className="battle-tool" disabled={busy} onClick={() => session.next(matchInput(advance(winner)))}>Next match <ArrowRight /></button>
                      : <button className="battle-tool" disabled={busy || !room.count} onClick={session.reveal}>Reveal votes</button>)}
                    {!host && (voted || results) && <span>Waiting for host</span>}
                  </>
                ) : (
                  <>
                    {game.picks.length > 0 &&
                      <button className="battle-tool" disabled={busy} onClick={() => change({ ...game, picks: game.picks.slice(0, -1) })}>
                        <Undo2 /> Undo
                      </button>}
                    <button className="battle-tool" disabled={busy} onClick={() => setEditing(true)}><Pencil /> Edit choices</button>
                    <button className="battle-tool" disabled={busy} onClick={invite}>{busy ? 'Creating room…' : 'Invite'} <Plus /></button>
                  </>
                )}
              </div>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      </div>
      {editing && <BattleSetup game={game} start={change} close={() => setEditing(false)} />}
    </section>
  )
}
