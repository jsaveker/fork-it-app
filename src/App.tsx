import { useEffect, useState } from 'react'
import { ChevronDown, MapPin } from 'lucide-react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import Adventures, { type PlanRequest } from './adventures/Adventures'
import VotePage from './pages/VotePage'
import Group from './group/Group'
import Planner from './web/Planner'
import Decide from './web/Decide'
import { dishes, readProfile, HowItWorks, LocationForm, ProfileForm, Sheet } from './web/Controls'

const defaultSettings: PlanRequest = { location: 'Soho, London', people: 4, budget: 25, minutes: 120, mode: 'Surprise me' }
type Popup = 'Start a group' | 'Location' | 'Profile' | 'How it works'

function savedLocation() {
  try {
    return localStorage.getItem('fork-it:area')?.trim().slice(0, 48) || defaultSettings.location
  } catch {
    return defaultSettings.location
  }
}

export default function App() {
  const navigate = useNavigate()
  const route = useLocation()
  const [settings, update] = useState<PlanRequest>(() => ({
    ...defaultSettings, location: savedLocation()
  }))
  const [popup, show] = useState<Popup | null>(null)
  const [user, setUser] = useState(readProfile)
  const [choices, setChoices] = useState(dishes)
  const close = () => show(null)

  useEffect(() => {
    show(null)
    window.scrollTo(0, 0)
  }, [route.key])

  function invite(list: string[]) {
    setChoices(list)
    show('Start a group')
  }

  function plan(choice?: string) {
    const request: PlanRequest = { ...settings, mode: choice ? 'Eat' : settings.mode, choice }
    const roll = Math.floor(Math.random() * (request.mode === 'Surprise me' ? 8 : 4))
    navigate('/plan', { state: { request, roll } })
  }

  return <>
    <header className="masthead">
      <div className="nav-content">
        <Link className="wordmark" to="/" aria-label="Fork It home">Fork It<span>.</span></Link>
        <nav aria-label="Main">
          <NavLink to="/" className={({isActive}) => isActive || route.pathname === '/plan' ? 'active' : ''}>Make a plan</NavLink>
          <NavLink to="/decide">Decide</NavLink>
          <NavLink to="/adventures">My adventures</NavLink>
        </nav>
        <div className="nav-personal">
          <button className="place" onClick={() => show('Location')} title="Change location">
            <MapPin fill="currentColor" /><span>{settings.location}</span><ChevronDown strokeWidth={3} />
          </button>
          <button className="account" aria-label="My profile" onClick={() => show('Profile')}>
            {user ? user.name.trim().slice(0,1).toUpperCase() || '?' : <span className="photo face-3" />}
          </button>
        </div>
      </div>
    </header>
    <Routes>
      <Route path="/" element={<Planner settings={settings} update={update} plan={() => plan()}
        decide={() => navigate('/decide')} group={() => invite(dishes)} info={() => show('How it works')} />} />
      <Route path="/decide" element={<Decide people={settings.people} invite={invite} plan={plan} />} />
      <Route path="/vote/:sessionId" element={<VotePage onPlan={plan} />} />
      <Route path="/plan" element={route.state?.request
        ? <Adventures key={route.key} request={route.state.request} roll={route.state.roll} onGoHome={() => navigate('/')} />
        : <Navigate to="/" replace />} />
      <Route path="/adventures" element={<Adventures key={route.key} request={null} onGoHome={() => navigate('/')} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    {popup && <Sheet title={popup} close={close}>
      {popup === 'Start a group' && <Group initialChoices={choices} onClose={close} />}
      {popup === 'Location' && <LocationForm location={settings.location} save={location => {
        update({...settings, location})
        try {
          localStorage.setItem('fork-it:area', location)
        } catch {
          // The area is still available in memory for the current visit.
        }
        close()
      }} />}
      {popup === 'How it works' && <HowItWorks close={close} />}
      {popup === 'Profile' && <ProfileForm close={() => { setUser(readProfile()); close() }} />}
    </Sheet>}
  </>
}
