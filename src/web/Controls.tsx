import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, Check, MapPin, X } from 'lucide-react'
import { areaSuggestions, austin, matchArea, resolveArea, type Area, type Currency } from '../adventures/locations'
import { loadProfile, saveProfile } from '../contexts/profile'

export const dishes = ['Dumplings', 'Tacos', 'Pizza', 'Ramen']

export function Faces({ count = 3 }: { count?: number }) {
  return <span className="faces" aria-hidden="true">
    {[0, 1, 2, 3].slice(0, count).map(i => <span key={i} className={`photo face-${i}`} />)}
  </span>
}

export function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const modal = ref.current!
    modal.showModal()
    return () => modal.close()
  }, [])
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onCancel={close}
      onClick={e => { if (e.target === ref.current) close() }}>
      <div className="sheet-content">
        <button className="dismiss" aria-label="Close" onClick={close}><X /></button>
        {children}
      </div>
    </dialog>
  )
}

export function LocationForm({ current, save }: {
  current: { location: string; currency?: Currency }
  save: (area: Area) => void
}) {
  const [input, setInput] = useState(current.location)
  const [currency, setCurrency] = useState(current.currency)
  const area = resolveArea(input, currency)
  const match = matchArea(input)
  const suggestions = areaSuggestions(input)
  const ready = !!input.trim()

  return (
    <form className="simple-form" onSubmit={e => { e.preventDefault(); if (ready) save(area) }}>
      <h2>Where to<span>?</span></h2>
      <label htmlFor="area">City or neighborhood</label>
      <input id="area" value={input} onFocus={e => e.target.select()} onChange={e => {
        setInput(e.target.value)
        setCurrency(undefined)
      }} maxLength={48} required placeholder="Austin, Texas" autoComplete="off" />
      {suggestions.length > 0 && <div className="area-suggestions">
        {suggestions.map(option =>
          <button type="button" key={option.location} aria-pressed={option.location === match?.location}
            onClick={() => setInput(option.location)}><MapPin size={16} />{option.location}</button>)}
      </div>}
      <div aria-live="polite">
        {match ? <>
          <strong className="area-match"><Check size={18} />{match.location} · {match.currency === 'USD' ? 'US dollars ($)' : 'British pounds (£)'}</strong>
          <p>{match.location === austin.location
            ? 'Try a local pairing like Home Slice Pizza and the mural at Jo’s on South Congress.'
            : 'Local starting points and map searches are available.'}</p>
        </> : ready && <p>We don’t have local picks here yet. You can still get general ideas and search this area in Maps.</p>}
      </div>
      {!match && ready && <label className="area-currency">Budget currency
        <select value={area.currency} onChange={e => setCurrency(e.target.value === 'USD' ? 'USD' : 'GBP')}>
          <option value="USD">US dollars ($)</option>
          <option value="GBP">British pounds (£)</option>
        </select>
      </label>}
      <button className="sheet-action" disabled={!ready}>Set location <Check /></button>
    </form>
  )
}

export function readProfile() {
  try {
    return loadProfile(localStorage)
  } catch {
    return null
  }
}

export function ProfileForm({ close }: { close: () => void }) {
  const [profile] = useState(readProfile)
  const [error, setError] = useState(false)
  function save(value: ReturnType<typeof readProfile>) {
    try {
      saveProfile(localStorage, value)
      close()
    } catch {
      setError(true)
    }
  }
  const [name, setName] = useState(profile?.name ?? '')
  return (
    <form className="simple-form" onSubmit={e => {
      e.preventDefault()
      if (!name.trim()) return
      save({ id: profile?.id ?? crypto.randomUUID(), name: name.trim(), email: '' })
    }}>
      <h2>My profile<span>.</span></h2>
      <label htmlFor="display-name">Display name</label>
      <input id="display-name" value={name} onChange={e => setName(e.target.value)} maxLength={40} required placeholder="Your name" />
      <p>Optional and local to this browser. Your name won’t appear on ballots. Adventures stay on this device.</p>
      <button className="sheet-action" disabled={!name.trim()}>Save profile <Check /></button>
      {error && <p role="alert">Enable browser storage to change your profile.</p>}
      {profile && <button type="button" className="text-link" onClick={() => save(null)}>Remove local profile</button>}
    </form>
  )
}

export function HowItWorks({ close }: {close: () => void}) {
  return <div className="simple-form">
    <h2>How it works<span>.</span></h2>
    <ol className="guide">
      <li>Pick an area, how many people are coming, your budget and how long you’ve got.</li>
      <li>Choose food, exploring or a surprise. Hit Fork It for a plan you can save or reroll.</li>
      <li>Can’t agree? Spin the fork or start a group vote. Invite friends with a link that lasts 24 hours.</li>
    </ol>
    <button className="sheet-action" onClick={close}>Got it <ArrowRight /></button>
  </div>
}
