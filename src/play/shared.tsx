import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { avatarPosition, type AvatarName } from './avatars'

export const modes = {
  spin: { title: 'Spin it', art: 'spin', help: 'Enter two or more choices. While the fork spins, ask yourself which one you want to win.' },
  battle: { title: 'Battle it', art: 'trophy', help: 'Build a bracket with four or eight choices. Pick a winner in each match or invite friends to vote.' },
  party: { title: 'Party mode', art: 'party', help: 'Add the players around the table, then flick the fork. Whoever it points to gets a dare.' },
  hot: { title: 'Hot takes', art: 'hot', help: 'Pass one phone or share a room code. Lock in secret votes, then reveal the group split.' },
  surprise: { title: 'Surprise me', art: 'surprise', help: 'Draw a challenge, start the clock and finish before time runs out.' },
} as const
export type Mode = keyof typeof modes
export const modeList = Object.keys(modes) as Mode[]

export function Avatar({ name }: { name: AvatarName }) {
  return <span className="avatar" aria-hidden="true" style={{ backgroundPosition: avatarPosition(name) }} />
}

type Artwork = typeof modes[Mode]['art'] | 'hero' | 'takes' | 'think' | 'bowling' | 'karaoke'
  | 'movies' | 'arcade' | 'album' | 'disco' | 'sofa' | 'fork'

export function Art({ name, className = '' }: { name: Artwork, className?: string }) {
  return <span aria-hidden="true" className={'art art-' + name + ' ' + className} />
}

export function RoomLink({ code }: { code: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    const url = location.origin + '/room/' + code
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    } catch {
      window.prompt('Copy your room link', url)
    }
  }
  return <button className="room-link" onClick={copy} aria-live="polite" title="Copy room link">
    {copied ? <>Copied <Check /></> : <>{code} <Copy aria-label="Copy room link" /></>}
  </button>
}

type Game = { mode: Mode, title: string, result: string, time: number }
export const historyKey = 'forkit.play.history'
export function history(): Game[] {
  try {
    const list = JSON.parse(localStorage.getItem(historyKey) || '[]')
    return Array.isArray(list) ? list.filter(g => modeList.includes(g?.mode)
      && typeof g.title === 'string' && typeof g.result === 'string' && Number.isFinite(g.time)) : []
  } catch { return [] }
}

export function saveGame(mode: Mode, title: string, result: string) {
  const past = history()
  const recent = past[0]
  if (recent?.mode === mode && recent.title === title && recent.result === result) return
  try {
    localStorage.setItem(historyKey, JSON.stringify([{ mode, title, result, time: Date.now() }, ...past.slice(0, 29)]))
  } catch { /* Solo play also works when browser storage is disabled. */ }
}
