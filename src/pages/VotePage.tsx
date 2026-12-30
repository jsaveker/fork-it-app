import { useEffect, useState } from 'react'
import { Alert, Box, Button, List, ListItem, Typography } from '@mui/material'
import { useParams } from 'react-router-dom'
import { getOptions, vote, getResults, isSessionId, type Option, type Results } from '../services/optionsApi'

export default function VotePage() {
  const { sessionId } = useParams()
  if (!sessionId || !isSessionId(sessionId)) return <Alert severity="error">Invalid voting link.</Alert>
  return <Poll key={sessionId} sessionId={sessionId} />
}

function Poll({ sessionId }: { sessionId: string }) {
  const [options, setOptions] = useState<Option[]>([])
  const [results, setResults] = useState<Results>({})
  const [voted, setVoted] = useState(() => localStorage.getItem('voted:' + sessionId) === 'true')
  const [submitting, setSubmitting] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [voteError, setVoteError] = useState(false)

  useEffect(() => {
    let active = true
    let loaded = false
    let timer: number
    const load = async () => {
      try {
        if (!loaded) {
          const choices = await getOptions(sessionId)
          if (!active) return
          setOptions(choices)
          loaded = true
        }
        const counts = await getResults(sessionId)
        if (active) {
          setResults(counts)
          setLoadError(false)
        }
      } catch {
        if (active) setLoadError(true)
      } finally {
        if (active) timer = window.setTimeout(load, 5000)
      }
    }
    load()
    return () => { active = false; window.clearTimeout(timer) }
  }, [sessionId])

  const handleVote = async (optionId: string) => {
    if (submitting || voted) return
    setSubmitting(true)
    setVoteError(false)
    try {
      // Retry with the same anonymous identifier only within this poll.
      const key = 'voter:' + sessionId
      const voter = localStorage.getItem(key) || crypto.randomUUID()
      localStorage.setItem(key, voter)
      const res = await vote(sessionId, optionId, voter)
      setVoted(true)
      setResults(res.votes)
      localStorage.setItem('voted:' + sessionId, 'true')
    } catch {
      setVoteError(true)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h6" gutterBottom>Vote for lunch</Typography>
      {loadError && <Alert severity="warning">Poll unavailable or expired. Retrying…</Alert>}
      {voteError && <Alert severity="error">Could not submit your vote. Please try again.</Alert>}
      <List>
        {options.map(o => (
          <ListItem key={o.id}>
            <Button variant="outlined" onClick={() => handleVote(o.id)} disabled={voted || submitting}>{o.name}</Button>
            <Box sx={{ ml: 2 }}>{results[o.id] || 0}</Box>
          </ListItem>
        ))}
      </List>
    </Box>
  )
}
