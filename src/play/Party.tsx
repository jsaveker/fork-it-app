import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Pencil, Plus, RotateCw, Shuffle, X } from 'lucide-react'
import { Art, Avatar, saveGame } from './shared'
import { seatAvatar, type AvatarName } from './avatars'
import { dares, landingAngle, shuffle } from './challenges'
import './social.css'

function Players({ names, onSave }: { names: string[], onSave: (names: string[]) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(names)
  const trimmed = draft.map(name => name.trim())
  const filled = trimmed.filter(Boolean)
  const duplicate = new Set(filled.map(name => name.toLowerCase())).size < filled.length

  return <>
    <button className="social-link" onClick={() => {
      setDraft(names)
      dialog.current?.showModal()
    }}><Pencil size={18} /> Edit players</button>
    <dialog className="dialog party-dialog" ref={dialog} aria-labelledby="players-title">
      <form onSubmit={event => {
        event.preventDefault()
        if (duplicate || !trimmed.every(Boolean)) return
        onSave(trimmed)
        dialog.current?.close()
      }}>
        <div className="party-row">
          <h2 id="players-title">Edit players</h2>
          <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
        </div>
        <p>2–8 players, clockwise from the top.</p>
        {draft.map((name, i) => <div key={i} className="party-row">
          <label htmlFor={`party-name-${i}`}>{i + 1}</label>
          <input id={`party-name-${i}`} value={name} required maxLength={16}
            placeholder={`Player ${i + 1}`} aria-label={`Player ${i + 1}`}
            onChange={event => setDraft(draft.map((item, j) => j === i ? event.target.value : item))} />
          <button type="button" aria-label={`Remove player ${i + 1}`} disabled={draft.length <= 2}
            onClick={() => setDraft(draft.filter((_, j) => j !== i))}><X size={19} /></button>
        </div>)}
        {draft.length < 8 && <button type="button" className="social-link" onClick={() => {
          setDraft([...draft, ''])
          requestAnimationFrame(() => dialog.current?.querySelector<HTMLInputElement>(`#party-name-${draft.length}`)?.focus())
        }}><Plus size={18} /> Add player</button>}
        {duplicate && <p role="alert">Give each player a different name.</p>}
        <button className="btn" disabled={duplicate || !trimmed.every(Boolean)}>Save players</button>
      </form>
    </dialog>
  </>
}

function pointerAngle(event: PointerEvent<HTMLButtonElement>) {
  const bounds = event.currentTarget.getBoundingClientRect()
  return Math.atan2(event.clientY - bounds.y - bounds.height / 2, event.clientX - bounds.x - bounds.width / 2) * 180 / Math.PI
}

export default function Party({ avatar }: { avatar: AvatarName }) {
  const [names, setNames] = useState(['Mia', 'Jay', 'Leo', 'Sam'])
  const [angle, setAngle] = useState(45)
  const [spinning, setSpinning] = useState(false)
  const [winner, setWinner] = useState<number | null>(null)
  const [cards, setCards] = useState(() => shuffle(dares))
  const drag = useRef<{ start: number, last: number, travel: number } | null>(null)
  const timeout = useRef<number>()
  useEffect(() => () => clearTimeout(timeout.current), [])

  function nextDare() {
    return cards.length > 1 ? cards.slice(1) : shuffle(dares, cards[0])
  }

  function spin(direction = 1) {
    if (spinning) return
    const player = Math.floor(Math.random() * names.length)
    const deck = winner === null ? cards : nextDare()
    setCards(deck)
    setWinner(null)
    setSpinning(true)
    setAngle(landingAngle(angle, player, names.length, direction))
    const instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    timeout.current = window.setTimeout(() => {
      setWinner(player)
      setSpinning(false)
      saveGame('party', names[player], deck[0])
    }, instant ? 0 : 2750)
  }

  const picked = winner === null ? null : names[winner]
  const instruction = picked ? cards[0] : null
  return <section className="social night party">
    <div className="social-layout">
      <div className="social-badge"><Art name="party" />Party mode</div>
      <h1 className="social-heading" style={picked ? { '--name-size': `${84 / (picked.length + 1)}cqw` } as CSSProperties : undefined}>
        {picked ? `${picked}’s` : 'Who’s'} <span>up{picked ? '!' : '?'}</span>
      </h1>
      <p className="social-copy" aria-live="polite" aria-atomic="true">
        {picked && <span className="party-announcement">{picked}’s up! </span>}
        {instruction ?? <><span className="tabletop">Put your phone on the table.</span><span className="desktop-party">Add your friends and spin the fork.</span></>}
      </p>
      <button className={`party-board social-picture${names.length > 4 ? ' crowded' : ''}${spinning ? ' spinning' : ''}`}
        aria-label={`Spin the fork for ${names.join(', ')}`} disabled={spinning}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return
          event.currentTarget.setPointerCapture(event.pointerId)
          drag.current = { start: angle, last: pointerAngle(event), travel: 0 }
        }}
        onPointerMove={event => {
          if (!drag.current || !event.isPrimary) return
          const current = pointerAngle(event)
          const delta = (current - drag.current.last + 540) % 360 - 180
          drag.current.last = current
          drag.current.travel += delta
          setAngle(value => value + delta)
        }}
        onPointerCancel={() => {
          if (drag.current) setAngle(drag.current.start)
          drag.current = null
        }}
        onPointerUp={event => {
          if (!drag.current || !event.isPrimary) return
          spin(drag.current.travel < -5 ? -1 : 1)
          drag.current = null
        }}
        onClick={event => { if (!event.detail) spin() }}>
        <span className="party-track" />
        {names.map((name, i) => {
          const radians = i * 2 * Math.PI / names.length
          return <span className={`party-person${winner === i ? ' picked' : ''}`} key={i}
            style={{ left: `${50 + Math.sin(radians) * 39}%`, top: `${50 - Math.cos(radians) * 39}%` }}>
            <span className="party-face">
              <Avatar name={seatAvatar(avatar, i)} />
            </span>
            <span className="party-name" title={name}>{name}</span>
          </span>
        })}
        <span className={`party-pointer${spinning || picked ? '' : ' ready'}`} style={{ transform: `rotate(${angle}deg)` }}>
          <Art name="fork" />
        </span>
      </button>
      <div className="social-actions">
        <button className="btn" onClick={() => spin()} disabled={spinning}>
          {spinning ? 'Spinning…' : picked ? 'Next turn' : 'Flick to spin'} <RotateCw />
        </button>
        <div className="social-tools">
          {picked && <button className="social-link" onClick={() => {
            const deck = nextDare()
            setCards(deck)
            saveGame('party', picked, deck[0])
          }}><Shuffle size={18} /> New dare</button>}
          {!spinning && <Players names={names} onSave={saved => {
            setNames(saved)
            setWinner(null)
            setAngle(180 / saved.length)
            if (picked) setCards(nextDare())
          }} />}
        </div>
      </div>
    </div>
  </section>
}
