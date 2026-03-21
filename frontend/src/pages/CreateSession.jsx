import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Trash2, AlertTriangle, CheckCircle, Link as LinkIcon, Clock } from 'lucide-react'
import { Button, Card, Input, Badge, Spinner, LoadingState } from '../components/ui'
import { sessionApi } from '../services/api'
import { useUser } from '../store/userStore'

export default function CreateSession() {
  const { user } = useUser()
  const navigate = useNavigate()

  const [duration, setDuration] = useState(60)
  const [problemUrls, setProblemUrls] = useState(['', '', ''])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [balanceCheck, setBalanceCheck] = useState(null)

  if (!user) { navigate('/'); return null }

  const addProblemUrl = () => {
    if (problemUrls.length < 10) setProblemUrls(p => [...p, ''])
  }

  const removeProblemUrl = (i) => {
    setProblemUrls(p => p.filter((_, idx) => idx !== i))
  }

  const updateUrl = (i, val) => {
    setProblemUrls(p => p.map((u, idx) => idx === i ? val : u))
  }

  const handleCreate = async () => {
    const validUrls = problemUrls.filter(u => u.trim())
    if (!validUrls.length) {
      setError('Add at least one problem URL')
      return
    }
    if (duration < 10 || duration > 300) {
      setError('Duration must be 10–300 minutes')
      return
    }

    setLoading(true)
    setError('')
    setBalanceCheck(null)

    try {
      const res = await sessionApi.create(user.user_id, duration, validUrls)
      const { session_id, balance_check } = res.data

      if (balance_check?.warning) {
        setBalanceCheck(balance_check)
        // Show warning but still allow proceeding
        setTimeout(() => navigate(`/session/${session_id}/lobby`), 3000)
      } else {
        navigate(`/session/${session_id}/lobby`)
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create session')
    } finally {
      setLoading(false)
    }
  }

  const exampleUrls = [
    'https://codeforces.com/problemset/problem/4/A',
    'https://codeforces.com/problemset/problem/71/A',
    'https://codeforces.com/problemset/problem/282/A',
  ]

  return (
    <div className="max-w-3xl mx-auto px-6 py-10 animate-fade-in">
      <div className="mb-8">
        <h1 className="text-2xl font-display font-bold text-arena-text mb-1">Create Session</h1>
        <p className="text-arena-muted text-sm">Configure your competitive programming session</p>
      </div>

      <div className="space-y-6">
        {/* Duration */}
        <Card className="p-6">
          <h2 className="font-display font-semibold text-arena-text mb-4 flex items-center gap-2">
            <Clock size={16} className="text-arena-purple-light" />
            Session Duration
          </h2>
          <div className="space-y-3">
            <div className="flex items-center gap-4">
              <input
                type="range"
                min={10}
                max={300}
                step={5}
                value={duration}
                onChange={e => setDuration(Number(e.target.value))}
                className="flex-1 accent-arena-purple"
              />
              <div className="w-24 text-right">
                <span className="font-mono text-xl font-bold text-arena-purple-light">{duration}</span>
                <span className="text-arena-muted text-xs font-mono"> min</span>
              </div>
            </div>
            <div className="flex gap-2">
              {[30, 60, 90, 120].map(m => (
                <button
                  key={m}
                  onClick={() => setDuration(m)}
                  className={`px-3 py-1 rounded font-mono text-xs border transition-colors
                    ${duration === m
                      ? 'bg-arena-purple/20 border-arena-purple text-purple-300'
                      : 'border-arena-border text-arena-muted hover:border-arena-purple/40'}`}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>
        </Card>

        {/* Problems */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-arena-text flex items-center gap-2">
              <LinkIcon size={16} className="text-cyan-400" />
              Problems
              <Badge variant="default">{problemUrls.filter(u => u.trim()).length} / 10</Badge>
            </h2>
          </div>

          <div className="space-y-2 mb-4">
            {problemUrls.map((url, i) => (
              <div key={i} className="flex gap-2">
                <div className="flex items-center justify-center w-7 h-11 shrink-0">
                  <span className="font-mono text-xs text-arena-muted">{String.fromCharCode(65 + i)}</span>
                </div>
                <input
                  value={url}
                  onChange={e => updateUrl(i, e.target.value)}
                  placeholder={exampleUrls[i] || 'https://codeforces.com/problemset/problem/...'}
                  className="flex-1 bg-arena-surface border border-arena-border rounded-lg px-4 py-2.5 
                             text-arena-text placeholder-arena-dim font-mono text-xs
                             focus:outline-none focus:border-arena-purple transition-colors"
                />
                {problemUrls.length > 1 && (
                  <button
                    onClick={() => removeProblemUrl(i)}
                    className="p-2.5 rounded-lg border border-arena-border hover:border-red-800 
                               hover:text-red-400 text-arena-muted transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>

          {problemUrls.length < 10 && (
            <button
              onClick={addProblemUrl}
              className="flex items-center gap-2 text-arena-muted hover:text-arena-purple-light 
                         text-xs font-mono transition-colors"
            >
              <Plus size={14} />
              Add problem
            </button>
          )}

          <div className="mt-4 p-3 rounded-lg bg-arena-surface border border-arena-border">
            <p className="text-xs font-mono text-arena-muted mb-1">Supported URL formats:</p>
            <p className="text-xs font-mono text-arena-dim">codeforces.com/problemset/problem/{'{contest_id}'}/{'{index}'}</p>
            <p className="text-xs font-mono text-arena-dim">codeforces.com/contest/{'{contest_id}'}/problem/{'{index}'}</p>
          </div>
        </Card>

        {/* Balance warning */}
        {balanceCheck?.warning && (
          <div className="flex gap-3 p-4 rounded-lg border border-amber-800 bg-amber-900/20 animate-slide-in">
            <AlertTriangle size={18} className="text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-amber-300 text-sm font-medium mb-1">Difficulty Imbalance Detected</p>
              <p className="text-amber-400/80 text-xs font-mono">{balanceCheck.warning}</p>
              {balanceCheck.avg_rating && (
                <p className="text-amber-400/60 text-xs font-mono mt-1">
                  Average difficulty: {balanceCheck.avg_rating} • Redirecting to lobby...
                </p>
              )}
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="flex gap-3 p-4 rounded-lg border border-red-800 bg-red-900/20">
            <AlertTriangle size={16} className="text-red-400 shrink-0 mt-0.5" />
            <p className="text-red-400 text-sm font-mono">{error}</p>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          <Button variant="secondary" onClick={() => navigate('/dashboard')}>
            Cancel
          </Button>
          <Button
            variant="primary"
            className="flex-1 flex items-center justify-center gap-2 py-3"
            onClick={handleCreate}
            disabled={loading}
          >
            {loading ? <Spinner size="sm" /> : <Plus size={16} />}
            {loading ? 'Creating session...' : 'Create Session →'}
          </Button>
        </div>
      </div>
    </div>
  )
}
