import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, LogIn, Menu, X } from 'lucide-react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Art, Avatar, history, historyKey, modeList, modes } from './play/shared'
import { avatarFor, avatars, type AvatarName } from './play/avatars'
import { ROOM_CODE, useRoom } from './play/rooms'
import Battle from './play/Battle'
import Party from './play/Party'
import Surprise from './play/Surprise'
import Hot from './play/Hot'
import { Home, Spin } from './play/Spin'

type Panel = 'join' | 'how' | 'profile' | 'menu'

function savedAvatar() {
  try { return avatarFor(localStorage.getItem('forkit.face')) }
  catch { return avatars[0] }
}

function Header({ avatar, onSelect }: { avatar: AvatarName, onSelect: (name: AvatarName) => void }) {
  const [panel, setPanel] = useState<Panel>('menu')
  const [code, setCode] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const home = pathname === '/'
  const games = pathname === '/games'
  const close = () => dialog.current?.close()
  const show = (next: Panel) => {
    setPanel(next)
    dialog.current?.showModal()
  }
  useEffect(() => {
    close()
    window.scrollTo(0, 0)
    const mode = modeList.find(m => pathname === '/' + m)
    document.title = 'Fork It — ' + (mode ? modes[mode].title : home ? 'Can’t decide? Fork it.' : games ? 'My games' : 'Game room')
  }, [pathname, home, games])
  const nav = <>
    <Link className={games ? '' : 'active'} onClick={close} to="/">Play</Link>
    <Link className={games ? 'active' : ''} onClick={close} to="/games">My games</Link>
    <button onClick={() => show('how')}>How it works</button>
  </>
  return <header className="header">
    <div className="bar">
      <div className="mobile-nav">
        {home ? <button aria-label="Open menu" onClick={() => show('menu')}><Menu /></button>
          : <Link to="/" aria-label="Back to play"><ArrowLeft /></Link>}
      </div>
      <Link className="wordmark" aria-label="Fork It home" to="/">FORK IT<span /></Link>
      <nav>{nav}</nav>
      <div className="account">
        <button className="join" aria-label="Join room" onClick={() => show('join')}><LogIn /> <span>Join room</span></button>
        <button className="portrait" aria-label="Change avatar" title={avatar} onClick={() => show('profile')}><Avatar name={avatar} /></button>
      </div>
    </div>
    <dialog className="dialog panel" aria-labelledby="panel-title" ref={dialog}
      onClick={e => { if (e.target === dialog.current) close() }}>
      <div key={panel}>
        <button aria-label="Close" onClick={close} className="close-panel"><X /></button>
        <h2 id="panel-title">{{join: 'Join room', how: 'How it works', profile: 'Your avatar', menu: 'Fork it'}[panel]}<em>.</em></h2>
        {panel === 'menu' && <nav>{nav}<button onClick={() => show('join')}>Join room</button></nav>}
        {panel === 'join' && <form onSubmit={e => {
          e.preventDefault()
          if (ROOM_CODE.test(code)) {
            navigate('/room/' + code)
            close()
            setCode('')
          }
        }}>
          <label htmlFor="roomcode">Enter the code from your host.</label>
          <input id="roomcode" required autoFocus autoComplete="off" placeholder="Room code" value={code}
            onChange={e => setCode(e.target.value.toUpperCase().split('/ROOM/').pop()!.replace(/[\s-]/g, ''))} />
          {code && !ROOM_CODE.test(code) && <p>Use 8 letters or digits from 2 to 9.</p>}
          <button className="btn" disabled={!ROOM_CODE.test(code)}>Join room <ArrowRight /></button>
        </form>}
        {panel === 'profile' && <>
          <p>Pick a robot for this browser. Your votes stay anonymous.</p>
          <div className="avatars">{avatars.map(name =>
            <button key={name} title={name} aria-label={'Use ' + name + ' avatar'} aria-pressed={avatar === name}
              onClick={() => { onSelect(name); close() }}>
              <Avatar name={name} />
              {avatar === name && <Check aria-hidden="true" />}
            </button>
          )}</div>
          <Link className="btn" to="/games" onClick={close}>My games <ArrowRight /></Link>
        </>}
        {panel === 'how' && <>
          {modeList.map(m => <Link className="help" to={'/' + m} key={m} onClick={close}><Art name={modes[m].art} />
            <div><strong>{modes[m].title} <ArrowUpRight size={18} /></strong>{modes[m].help}</div>
          </Link>)}
          <p>Rooms last 24 hours. Share the link or code with friends and wait for all votes before you reveal.</p>
        </>}
      </div>
    </dialog>
  </header>
}

function Games() {
  const [items, setItems] = useState(history)
  const [confirming, setConfirming] = useState(false)
  return <section className="games">
    <h1>My games<em>.</em></h1>
    <p>{items.length ? 'Recent results on this browser. Pick a mode to play again.' : 'Your results will appear here after you play.'}</p>
    {!items.length && <Link to="/" className="btn">Let’s play <ArrowRight /></Link>}
    {items.map(({ mode, title, result, time }, i) =>
      <Link to={'/' + mode} className="game-entry" key={time + '-' + i}><Art name={modes[mode].art} />
        <div><small>{modes[mode].title} · {new Date(time).toLocaleDateString()}</small>
          <h2>{title}</h2><p>{result}</p></div><ArrowUpRight /></Link>)}
    {!!items.length && <button className="text-action" onClick={() => {
      if (!confirming) return setConfirming(true)
      localStorage.removeItem(historyKey)
      setItems([])
    }}>{confirming ? 'Confirm clear history' : 'Clear history'}</button>}
    {confirming && !!items.length && <button className="text-action" onClick={() => setConfirming(false)}>Cancel</button>}
  </section>
}

function Multiplayer({ mode }: { mode?: 'hot' | 'battle' }) {
  const { code } = useParams()
  const session = useRoom(code?.toUpperCase())
  if (code && !session.room) return <section className="games" role="status">
    <h1>{session.error ? 'Can’t join.' : 'Joining…'}</h1>
    {session.error && <><p>{session.error}</p>
      <button className="btn" onClick={session.refresh}>Try again <ArrowRight /></button>
      <Link to="/" className="text-action">Back to play</Link></>}
  </section>
  return (mode ?? session.room?.mode) === 'hot'
    ? <Hot key={code} session={session} /> : <Battle key={code} session={session} />
}

export default function App() {
  const [avatar, setAvatar] = useState<AvatarName>(savedAvatar)
  function chooseAvatar(name: AvatarName) {
    setAvatar(name)
    try { localStorage.setItem('forkit.face', name) } catch { /* In-memory only */ }
  }
  return <>
    <Header avatar={avatar} onSelect={chooseAvatar} />
    <main><Routes>
      <Route path="/" element={<Home />} />
      <Route path="/spin" element={<Spin />} />
      <Route path="/battle" element={<Multiplayer mode="battle" />} />
      <Route path="/party" element={<Party avatar={avatar} />} />
      <Route path="/hot" element={<Multiplayer mode="hot" />} />
      <Route path="/surprise" element={<Surprise />} />
      <Route path="/games" element={<Games />} />
      <Route path="/room/:code" element={<Multiplayer />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes></main>
  </>
}
