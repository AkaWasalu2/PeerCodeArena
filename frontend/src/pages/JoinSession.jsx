import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Users, ArrowRight } from 'lucide-react'
import { Button, Card, Input, Spinner } from '../components/ui'
import { sessionApi } from '../services/api'
import { useUser } from '../store/userStore'

export default function JoinSession() {
  const { user } = useUser()
  const navigate = useNavigate()
  const [sessionId, setSessionId] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  if (!user) { navigate('/'); return null }

  const handleJoin = async (e) => {
    e.preventDefault()
    const id = sessionId.trim().toUpperCase()
    if (!id) { setError('Enter a session ID'); return }

    setLoading(true)
    setError('')

    try {
      await sessionApi.join(id, user.user_id)
      navigate(`/session/${id}/lobby`)
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to join session')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-md mx-auto px-6 py-20 animate-fade-in">
      <Card className="p-8">
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-arena-purple/10 border border-arena-purple/30 flex items-center justify-center mx-auto mb-4">
            <Users size={24} className="text-arena-purple-light" />
          </div>
          <h1 className="text-xl font-display font-bold text-arena-text">Join Session</h1>
          <p className="text-arena-muted text-sm mt-1">Enter the 6-character session code</p>
        </div>

        <form onSubmit={handleJoin} className="space-y-4">
          <div>
            <input
              value={sessionId}
              onChange={e => setSessionId(e.target.value.toUpperCase())}
              placeholder="AB12CD"
              maxLength={6}
              autoFocus
              className="w-full text-center text-3xl font-mono font-bold tracking-widest
                         bg-arena-surface border border-arena-border rounded-xl px-4 py-5
                         text-arena-text placeholder-arena-dim
                         focus:outline-none focus:border-arena-purple focus:ring-1 focus:ring-arena-purple
                         transition-all duration-200 uppercase"
            />
          </div>

          {error && (
            <p className="text-red-400 text-xs font-mono text-center">{error}</p>
          )}

          <Button
            type="submit"
            variant="primary"
            className="w-full py-3 flex items-center justify-center gap-2"
            disabled={loading || sessionId.length < 4}
          >
            {loading ? <Spinner size="sm" /> : <ArrowRight size={16} />}
            {loading ? 'Joining...' : 'Join Session'}
          </Button>

          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => navigate('/dashboard')}
          >
            Back to Dashboard
          </Button>
        </form>
      </Card>
    </div>
  )
}
