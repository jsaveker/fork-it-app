import { useState } from 'react'
import { Alert, Box, Button, TextField, List, ListItem, IconButton } from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import EditIcon from '@mui/icons-material/Edit'
import { createSession } from '../services/optionsApi'

function readDraft(key: string): string[] {
  try {
    const options = JSON.parse(localStorage.getItem(key) || '[]')
    if (Array.isArray(options) && options.length <= 50 &&
        options.every(name => typeof name === 'string' && name.trim() && name.length <= 100)) {
      return options
    }
  } catch {
    // Ignore invalid browser state.
  }
  return []
}

export default function LunchOptions({ profileId }: { profileId: string }) {
  const key = 'lunch-draft:' + profileId
  const [options, setOptions] = useState(() => readDraft(key))
  const [name, setName] = useState('')
  const [editing, setEditing] = useState<number | null>(null)
  const [link, setLink] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  const resetEditor = () => {
    setEditing(null)
    setName('')
  }

  const saveDraft = (next: string[]) => {
    setOptions(next)
    setLink('')
    resetEditor()
    setError('')
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      setError('Your changes will be lost on reload. Browser storage is unavailable.')
    }
  }

  const saveOption = () => {
    if (!name.trim()) return
    const next = [...options]
    next[editing ?? next.length] = name.trim()
    saveDraft(next)
  }

  const startSession = async () => {
    setPending(true)
    setError('')
    try {
      const session = await createSession(options)
      setLink(`${window.location.origin}/vote/${session.id}`)
    } catch {
      setError('Could not create a poll. Please try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <Box sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
        <TextField value={name} onChange={e => setName(e.target.value)}
          label={editing === null ? 'Add option' : 'Edit option'} inputProps={{ maxLength: 100 }} />
        <Button onClick={saveOption} disabled={pending || !name.trim() || (editing === null && options.length >= 50)}>
          {editing === null ? 'Add' : 'Save'}
        </Button>
        {editing !== null && <Button onClick={resetEditor}>Cancel</Button>}
      </Box>
      <List>
        {options.map((option, index) => (
          <ListItem key={index} secondaryAction={
            <>
              <IconButton disabled={pending} aria-label={`Edit ${option}`}
                onClick={() => { setEditing(index); setName(option) }}><EditIcon /></IconButton>
              <IconButton disabled={pending} aria-label={`Delete ${option}`}
                onClick={() => saveDraft(options.filter((_, i) => i !== index))}><DeleteIcon /></IconButton>
            </>
          }>
            {option}
          </ListItem>
        ))}
      </List>
      <Button variant="contained" disabled={pending || !options.length || editing !== null} onClick={startSession}>
        Create Voting Link
      </Button>
      {error && <Alert severity="error">{error}</Alert>}
      {link && <Box sx={{ mt: 2 }}><a href={link}>{link}</a></Box>}
    </Box>
  )
}
