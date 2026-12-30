import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, Check, MapPin, X } from 'lucide-react'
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

export function LocationForm({ location, save }: { location: string; save: (s: string) => void }) {
  const [area, setArea] = useState(location)
  return (
    <form className="simple-form" onSubmit={e => { e.preventDefault(); if (area.trim()) save(area.trim()) }}>
      <h2>Where to<span>?</span></h2>
      <label htmlFor="area">Town, city or neighbourhood</label>
      <input id="area" value={area} onFocus={e => e.target.select()} onChange={e => setArea(e.target.value)}
        maxLength={48} required placeholder="Soho, London" />
      <div className="area-suggestions">
        {['Soho, London', 'Shoreditch, London', 'Bristol', 'Manchester'].map(option =>
          <button type="button" key={option} onClick={() => setArea(option)}><MapPin size={16} />{option}</button>)}
      </div>
      <p>We’ll use this area for map searches. Your location stays on this device until you open a map.</p>
      <button className="sheet-action" disabled={!area.trim()}>Set location <Check /></button>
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
