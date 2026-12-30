import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, History, Link2, Plus, X } from 'lucide-react'
import { loadProfile } from '../contexts/profile'
import { createSession, isSessionId } from '../services/optionsApi'
import { ChoiceArt, InviteLink } from './PollTools'
import './group.css'

const maxChoices = 50
const maxLength = 100

function readDraft() {
  let key = ''
  try {
    key = 'lunch-draft:' + (loadProfile(localStorage)?.id ?? 'guest')
    const names: unknown = JSON.parse(localStorage.getItem(key) || '[]')
    if (Array.isArray(names) && names.length <= maxChoices &&
      names.every(name => typeof name === 'string' && name.trim() && name.length <= maxLength)) {
      return { key, names: names as string[] }
    }
  } catch {
    // A missing draft or blocked storage shouldn't prevent starting a poll.
  }
  return { key, names: [] }
}

export default function Group({ initialChoices, onClose }: { initialChoices: string[]; onClose: () => void }) {
  const [draft] = useState(readDraft)
  const [choices, setChoices] = useState(() => initialChoices.length ? initialChoices.slice(0, maxChoices) : [''])
  const [sessionId, setSessionId] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [unsaved, setUnsaved] = useState(false)
  const lastInput = useRef<HTMLInputElement>(null)
  const valid = choices.every(name => name.trim() && name.length <= maxLength)
  const canRestore = draft.names.length > 0 && JSON.stringify(draft.names) !== JSON.stringify(choices)

  function edit(names: string[]) {
    setChoices(names)
    setError('')
    if (!draft.key) return setUnsaved(true)
    try {
      localStorage.setItem(draft.key, JSON.stringify(names.map(name => name.trim()).filter(Boolean)))
      setUnsaved(false)
    } catch {
      setUnsaved(true)
    }
  }

  async function create(event: FormEvent) {
    event.preventDefault()
    if (!valid || pending) return
    setPending(true)
    setError('')
    try {
      const { id } = await createSession(choices.map(name => name.trim()))
      if (!isSessionId(id)) throw new Error('Invalid poll link')
      setSessionId(id)
    } catch {
      setError('We couldn’t create a link. Please try again.')
    } finally {
      setPending(false)
    }
  }

  if (sessionId) {
    return (
      <div className="group-editor">
        <h2 className="group-title" role="status">Poll’s <span>live!</span></h2>
        <p>Drop this link in the group chat. Anyone with the link can vote and see the totals for 24 hours.</p>
        <InviteLink sessionId={sessionId} />
        <Link className="group-cta" to={`/vote/${sessionId}`} onClick={onClose}>
          Open poll <ArrowUpRight />
        </Link>
      </div>
    )
  }

  return (
    <form className="group-editor" onSubmit={create}>
      <h2 className="group-title">Group <span>vote.</span></h2>
      <p>Pick the options. Let your friends decide.</p>
      <div className="group-fields">
        {choices.map((name, index) => (
          <div className="group-field" key={index}>
            <ChoiceArt name={name} index={index} />
            <input
              aria-label={`Choice ${index + 1}`}
              placeholder="Add a choice"
              maxLength={maxLength}
              value={name}
              disabled={pending}
              ref={index === choices.length - 1 ? lastInput : null}
              onChange={event => edit(choices.map((item, i) => i === index ? event.target.value : item))}
            />
            {choices.length > 1 && (
              <button type="button" aria-label={`Remove ${name || 'choice ' + (index + 1)}`} disabled={pending}
                onClick={() => edit(choices.filter((_, i) => i !== index))}>
                <X size={20} />
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="group-edit-actions">
        <button type="button" disabled={pending || choices.length >= maxChoices} onClick={() => {
          edit([...choices, ''])
          requestAnimationFrame(() => lastInput.current?.focus())
        }}>
          <Plus size={20} /> {choices.length >= maxChoices ? '50 choices max' : 'Add a choice'}
        </button>
        {canRestore && (
          <button type="button" disabled={pending} onClick={() => edit(draft.names)}>
            <History size={17} /> Restore draft
          </button>
        )}
      </div>
      {unsaved && <p role="status">Browser storage is unavailable. Your draft won’t be saved.</p>}
      {error && <p role="alert">{error}</p>}
      <button className="group-cta" disabled={!valid || pending} type="submit">
        {pending ? 'Creating…' : 'Create link'} <Link2 />
      </button>
      <small>Anyone with the link can vote and see the totals for 24 hours.</small>
    </form>
  )
}
