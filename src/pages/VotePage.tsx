import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, Check, Heart, Trophy, Users } from 'lucide-react'
import { getOptions, vote, getResults, isSessionId, type Option, type Results } from '../services/optionsApi'
import { ChoiceArt, InviteLink } from '../group/PollTools'
import '../group/group.css'

interface VoteProps {
  onPlan: (choice: string) => void
}

export default function VotePage({ onPlan }: VoteProps) {
  const { sessionId } = useParams()
  if (!sessionId || !isSessionId(sessionId)) {
    return (
      <section className="group-page">
        <div>
          <h1 className="group-title">Wrong <span>turn.</span></h1>
          <p role="alert">This voting link isn’t valid. Check the link with whoever sent it.</p>
          <Link className="group-home" to="/"><ArrowLeft size={18} /> Back home</Link>
        </div>
      </section>
    )
  }

  return <Poll key={sessionId} sessionId={sessionId} onPlan={onPlan} />
}

function hasVoted(sessionId: string) {
  try {
    return localStorage.getItem('voted:' + sessionId) === 'true'
  } catch {
    return false
  }
}

function Poll({ sessionId, onPlan }: VoteProps & { sessionId: string }) {
  const [options, setOptions] = useState<Option[]>([])
  const [results, setResults] = useState<Results | null>(null)
  const [voted, setVoted] = useState(() => hasVoted(sessionId))
  const [pending, setPending] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [voteError, setVoteError] = useState('')
  const [tiePick, setTiePick] = useState('')
  const revision = useRef(0)

  useEffect(() => {
    let active = true
    let loaded = false
    let loading = false
    let delay = 5000
    let timer: number
    const load = async () => {
      if (!active || document.hidden || loading) return
      loading = true
      const requested = revision.current
      try {
        if (!loaded) {
          const choices = await getOptions(sessionId)
          if (!active) return
          setOptions(choices)
          loaded = true
          if (document.hidden) return
        }
        const counts = await getResults(sessionId)
        delay = 5000
        // An in-flight refresh must not overwrite the response to a newer vote.
        if (active && requested === revision.current) {
          setResults(counts)
          setLoadError(false)
        }
      } catch {
        if (active && requested === revision.current) {
          delay = Math.min(delay * 2, 60000)
          setLoadError(true)
        }
      } finally {
        loading = false
        if (active && !document.hidden) timer = window.setTimeout(load, delay)
      }
    }
    function onVisibilityChange() {
      window.clearTimeout(timer)
      if (!document.hidden) load()
    }
    function syncVote(event: StorageEvent) {
      if (event.key === 'voted:' + sessionId && event.newValue === 'true') setVoted(true)
    }
    load()
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('storage', syncVote)
    return () => {
      active = false
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('storage', syncVote)
    }
  }, [sessionId])

  async function handleVote(optionId: string) {
    if (pending || voted) return
    if (hasVoted(sessionId)) return setVoted(true)
    let voter: string
    try {
      // Persist before submitting so retries reuse the same anonymous ID for this poll.
      const key = 'voter:' + sessionId
      voter = localStorage.getItem(key) || crypto.randomUUID()
      localStorage.setItem(key, voter)
    } catch {
      setVoteError('Enable browser storage to vote. You can still follow the results.')
      return
    }
    setPending(true)
    setVoteError('')
    try {
      const { votes } = await vote(sessionId, optionId, voter)
      revision.current++
      setVoted(true)
      setResults(votes)
      setLoadError(false)
      try {
        localStorage.setItem('voted:' + sessionId, 'true')
      } catch {
        // The vote was accepted. The saved voter ID also protects against a retry.
      }
    } catch {
      setVoteError('We couldn’t confirm your vote. Please try again.')
    } finally {
      setPending(false)
    }
  }

  const counts = options.map(option => results?.[option.id] || 0)
  const total = counts.reduce((sum, count) => sum + count, 0)
  const top = Math.max(0, ...counts)
  const leaders = options.filter((_, index) => top > 0 && counts[index] === top)
  const pick = leaders.find(option => option.id === tiePick) || leaders[0]

  return (
    <section className="group-page">
      <div className="group-intro">
        <h1 className="group-title">Group <span>vote.</span></h1>
        <p role="status">
          {voted ? <><Check size={23} strokeWidth={3} /> Your vote’s in!</> :
            pending ? 'Sending your vote…' : 'Choose your favourite. One vote each.'}
        </p>
        {results && options.length > 0 && <InviteLink sessionId={sessionId} />}
      </div>
      <div className="group-ballot">
        {loadError && <p role="alert">Poll unavailable or expired. Retrying…</p>}
        {!results && !loadError && <p role="status">Loading the poll…</p>}
        {results && options.length === 0 && <p>This poll has no choices.</p>}
        {results && options.length > 0 && (
          <>
            <div className="group-tally">
              <Users size={22} />
              <strong aria-live="polite">{total} {total === 1 ? 'vote' : 'votes'}</strong>
              <small>{loadError ? 'Last known totals' : 'Updates every 5s'}</small>
            </div>
            <ul className="group-list">
              {options.map((option, index) => (
                <li key={option.id}>
                  <button type="button" disabled={voted || pending}
                    aria-label={`${voted ? '' : 'Vote for '}${option.name}, ${counts[index]} ${counts[index] === 1 ? 'vote' : 'votes'}`}
                    onClick={() => handleVote(option.id)}>
                    <ChoiceArt name={option.name} index={index} />
                    <span className="group-choice">
                      {option.name}
                      <span className="group-track">
                        <span style={{ width: `${total ? 100 * counts[index] / total : 0}%` }} />
                      </span>
                    </span>
                    <strong>{counts[index]}</strong>
                    {!voted && <span className="group-heart"><Heart size={22} /></span>}
                  </button>
                </li>
              ))}
            </ul>
            {voteError && !voted && <p role="alert">{voteError}</p>}
            {pick && (
              <div className="group-leader">
                <div>
                  <Trophy size={22} />
                  {leaders.length === 1 ? <>In the lead</> : 'Tied for first. Pick one to plan.'}
                </div>
                {leaders.length > 1 ? (
                  <select aria-label="Pick a tied winner" value={pick.id} onChange={event => setTiePick(event.target.value)}>
                    {leaders.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
                  </select>
                ) : <strong>{pick.name}</strong>}
                <button type="button" className="group-cta" onClick={() => onPlan(pick.name)}>
                  Make a plan <ArrowUpRight />
                </button>
              </div>
            )}
          </>
        )}
        {(loadError || (results && !options.length)) && (
          <Link className="group-home" to="/"><ArrowLeft size={18} /> Back home</Link>
        )}
      </div>
    </section>
  )
}
