import { useRef, useState } from 'react'
import { Check, Copy, Share2 } from 'lucide-react'

export function ChoiceArt({ name, index }: { name: string; index: number }) {
  const food = name.trim().toLowerCase()
  if (['dumplings', 'tacos', 'pizza', 'ramen'].includes(food)) {
    return <span className={`group-art photo photo-${food}`} aria-hidden="true" />
  }
  return <span className="group-art" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
}

export function InviteLink({ sessionId }: { sessionId: string }) {
  const url = `${window.location.origin}/vote/${sessionId}`
  const input = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState<'ready' | 'copied' | 'manual'>('ready')

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setStatus('copied')
    } catch {
      input.current?.focus()
      input.current?.select()
      setStatus('manual')
    }
  }

  async function share() {
    try {
      await navigator.share({ title: 'Fork It • Group vote', text: 'What’s your pick?', url })
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) await copy()
    }
  }

  return (
    <div className="group-invite">
      <div className="group-link">
        <input ref={input} aria-label="Voting link" readOnly value={url} onFocus={event => event.target.select()} />
        <button type="button" onClick={copy} aria-live="polite">
          {status === 'copied' ? <><Check size={18} /> Copied</> : <><Copy size={18} /> Copy link</>}
        </button>
        {typeof navigator.share === 'function' && (
          <button type="button" onClick={share} aria-label="Share voting link" title="Share voting link">
            <Share2 size={19} />
          </button>
        )}
      </div>
      {status === 'manual' && <p role="status">Select and copy the link above to share it.</p>}
    </div>
  )
}
