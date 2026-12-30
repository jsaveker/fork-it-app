import { useEffect, useState } from 'react'
import { ChevronDown, MapPin } from 'lucide-react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import Adventures, { type PlanRequest } from './adventures/Adventures'
import VotePage from './pages/VotePage'
import Group from './group/Group'
import Planner from './web/Planner'
import Decide from './web/Decide'
import { dishes, readProfile, HowItWorks, LocationForm, ProfileForm, Sheet } from './web/Controls'
import { austin, resolveArea, type Area } from './adventures/locations'

const defaultSettings: PlanRequest = { ...austin, people: 4, budget: 25, minutes: 120, mode: 'Surprise me' }
type Popup = 'Start a group' | 'Location' | 'Profile' | 'How it works'

function savedLocation() {
  try {
    const city = localStorage.getItem('fork-it:area')?.slice(0, 48) || ''
    const currency = localStorage.getItem('fork-it:currency')
    return resolveArea(city, currency === 'USD' || currency === 'GBP' ? currency : undefined)
  } catch {
    return austin
  }
}

export default function App() {
  const navigate = useNavigate()
  const route = useLocation()
  const [settings, update] = useState<PlanRequest>(() => ({
    ...defaultSettings, ...savedLocation()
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

  function changeArea(area: Area) {
    update({ ...settings, ...area })
    try {
      localStorage.setItem('fork-it:area', area.location)
      localStorage.setItem('fork-it:currency', area.currency)
    } catch {
      // The current visit can still use the new area.
    }
    // Rebuild an open plan with the same preferences. Keep saved adventures intact.
    if (route.pathname === '/plan' && route.state?.request &&
      (route.state.request.location !== area.location || route.state.request.currency !== area.currency)) {
      const request = { ...route.state.request, ...area }
      navigate('/plan', { replace: true, state: { request, roll: route.state.roll } })
    }
    close()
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
      {popup === 'Location' && <LocationForm current={settings} save={changeArea} />}
      {popup === 'How it works' && <HowItWorks close={close} />}
      {popup === 'Profile' && <ProfileForm close={() => { setUser(readProfile()); close() }} />}
    </Sheet>}
  </>
}
