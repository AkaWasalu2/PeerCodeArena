import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Trophy, Home, BarChart2, ExternalLink } from 'lucide-react'
import { Button, Card, Avatar, Badge, LoadingState } from '../components/ui'
import { sessionApi, statsApi } from '../services/api'
import { useUser } from '../store/userStore'
import { getRatingColor } from '../utils/helpers'

export default function SessionResults() {
  const { sessionId } = useParams()
  const { user } = useUser()
  const navigate = useNavigate()

  const [session, setSession] = useState(null)
  const [leaderboard, setLeaderboard] = useState([])
  const [heatmap, setHeatmap] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) { navigate('/'); return }
    Promise.all([
      sessionApi.get(sessionId),
      sessionApi.getLeaderboard(sessionId),
      statsApi.getSessionHeatmap(sessionId).catch(() => null),
    ]).then(([sessionRes, lbRes, hmRes]) => {
      setSession(sessionRes.data)
      setLeaderboard(lbRes.data.leaderboard || [])
      setHeatmap(hmRes?.data || null)
    }).catch(() => navigate('/dashboard'))
    .finally(() => setLoading(false))
  }, [sessionId, user])

  if (loading) return <LoadingState message="Loading results..." />
  if (!session) return null

  const problems = session.problems || []
  const winner = leaderboard[0]

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 animate-fade-in">
      {/* Header */}
      <div className="text-center mb-10">
        <Badge variant="amber" className="mb-4">SESSION ENDED</Badge>
        <h1 className="text-3xl font-display font-bold text-arena-text mb-2">Final Results</h1>
        <p className="text-arena-muted font-mono text-sm">
          Session {sessionId} · {session.duration_minutes} minutes
        </p>
      </div>

      {/* Winner */}
      {winner && winner.solved_count > 0 && (
        <Card className="p-6 mb-6 border-amber-800/40 bg-amber-900/5 text-center">
          <Trophy size={32} className="text-amber-400 mx-auto mb-3" />
          <p className="text-arena-muted text-sm font-mono mb-2">Winner</p>
          <div className="flex items-center justify-center gap-3">
            <Avatar user={winner} size="lg" />
            <div className="text-left">
              <p className="font-display font-bold text-xl text-arena-text">{winner.nickname}</p>
              <p className="text-arena-muted text-sm font-mono">@{winner.codeforces_handle}</p>
            </div>
          </div>
          <p className="mt-3 text-amber-400 font-mono font-bold text-2xl">{winner.solved_count} solved</p>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Final Leaderboard */}
        <Card className="p-5">
          <h2 className="font-display font-semibold text-arena-text mb-4 flex items-center gap-2">
            <Trophy size={16} className="text-amber-400" />
            Final Standings
          </h2>
          <div className="space-y-2">
            {leaderboard.map((entry, rank) => (
              <div
                key={entry.user_id}
                className={`flex items-center gap-3 p-3 rounded-lg border
                  ${rank === 0 ? 'border-amber-800/50 bg-amber-900/10' :
                    rank === 1 ? 'border-gray-700/50 bg-gray-900/10' :
                    rank === 2 ? 'border-amber-900/30 bg-amber-900/5' :
                    'border-arena-border bg-arena-surface'}`}
              >
                <span className={`font-mono font-bold text-lg w-6 text-center
                  ${rank === 0 ? 'text-amber-400' : rank === 1 ? 'text-gray-400' : rank === 2 ? 'text-amber-700' : 'text-arena-muted'}`}>
                  {rank + 1}
                </span>
                <Avatar user={entry} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-arena-text text-sm truncate">{entry.nickname}</p>
                  {entry.rating && (
                    <span className="text-xs font-mono" style={{ color: getRatingColor(entry.rating) }}>
                      {entry.rating}
                    </span>
                  )}
                </div>
                <span className="font-mono font-bold text-emerald-400">{entry.solved_count}</span>
              </div>
            ))}
          </div>
        </Card>

        {/* Problem Grid */}
        <Card className="p-5 overflow-x-auto">
          <h2 className="font-display font-semibold text-arena-text mb-4">Problem Results</h2>
          <table className="w-full text-xs font-mono">
            <thead>
              <tr>
                <th className="text-left text-arena-muted py-2 pr-3 font-medium">User</th>
                {problems.map((p, i) => (
                  <th key={p.problem_id} className="text-center py-2 px-1.5">
                    <a
                      href={p.problem_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-arena-purple-light hover:underline font-bold"
                    >
                      {String.fromCharCode(65 + i)}
                    </a>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {leaderboard.map(entry => (
                <tr key={entry.user_id} className="border-t border-arena-border/50">
                  <td className="py-2 pr-3 truncate max-w-[7rem] text-arena-text">{entry.nickname}</td>
                  {problems.map(p => {
                    const solved = entry.solved_problems?.includes(p.problem_id)
                    return (
                      <td key={p.problem_id} className="py-2 px-1.5 text-center">
                        <span className={`inline-flex items-center justify-center w-6 h-6 rounded text-xs font-bold
                          ${solved ? 'bg-emerald-900/40 text-emerald-400' : 'text-arena-dim'}`}>
                          {solved ? '✓' : '✗'}
                        </span>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      {/* Actions */}
      <div className="flex gap-3 justify-center">
        <Button variant="secondary" className="flex items-center gap-2" onClick={() => navigate('/dashboard')}>
          <Home size={14} />
          Dashboard
        </Button>
        <Button variant="primary" className="flex items-center gap-2" onClick={() => navigate('/create')}>
          Create New Session
        </Button>
        <Button variant="secondary" className="flex items-center gap-2" onClick={() => navigate('/stats')}>
          <BarChart2 size={14} />
          View Statistics
        </Button>
      </div>
    </div>
  )
}
