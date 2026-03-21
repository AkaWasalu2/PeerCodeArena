import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ExternalLink, LogOut, Wifi, WifiOff, Zap } from 'lucide-react'
import { Button, Card, Avatar, Badge, LoadingState } from '../components/ui'
import { sessionApi } from '../services/api'
import { useUser } from '../store/userStore'
import { useSessionSocket } from '../hooks/useSessionSocket'
import { formatTime, getSessionRemainingSeconds, getRatingColor } from '../utils/helpers'

export default function Arena() {
  const { sessionId } = useParams()
  const { user } = useUser()
  const navigate = useNavigate()

  const [session, setSession] = useState(null)
  const [leaderboard, setLeaderboard] = useState([])
  const [loading, setLoading] = useState(true)
  const [timeLeft, setTimeLeft] = useState(0)
  const [events, setEvents] = useState([])
  const timerRef = useRef(null)
  const eventsRef = useRef(null)

  const addEvent = (text, color = 'purple') => {
    setEvents(prev => [{ id: Date.now(), text, color }, ...prev].slice(0, 8))
  }

  const loadData = useCallback(async () => {
    try {
      const [sessionRes, lbRes] = await Promise.all([
        sessionApi.get(sessionId),
        sessionApi.getLeaderboard(sessionId),
      ])
      setSession(sessionRes.data)
      setLeaderboard(lbRes.data.leaderboard || [])

      const remaining = getSessionRemainingSeconds(
        sessionRes.data.start_time,
        sessionRes.data.duration_minutes
      )
      setTimeLeft(remaining)

      if (sessionRes.data.status === 'ended') {
        navigate(`/session/${sessionId}/results`)
      }
    } catch {
      navigate('/dashboard')
    } finally {
      setLoading(false)
    }
  }, [sessionId])

  useEffect(() => {
    if (!user) { navigate('/'); return }
    loadData()
  }, [user, loadData])

  // Timer
  useEffect(() => {
    if (timeLeft <= 0) return
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) {
          clearInterval(timerRef.current)
          return 0
        }
        return t - 1
      })
    }, 1000)
    return () => clearInterval(timerRef.current)
  }, [timeLeft > 0])

  const socketHandlers = {
    problem_solved: (data) => {
      // Update leaderboard
      setLeaderboard(prev =>
        prev.map(entry => {
          if (entry.user_id !== data.user_id) return entry
          return {
            ...entry,
            solved_count: entry.solved_count + 1,
            solved_problems: [...(entry.solved_problems || []), data.problem_id],
          }
        }).sort((a, b) => b.solved_count - a.solved_count || 0)
      )
      // Also update session problem solved counts
      setSession(prev => {
        if (!prev) return prev
        return {
          ...prev,
          problems: prev.problems.map(p =>
            p.problem_id === data.problem_id
              ? { ...p, solved_count: (p.solved_count || 0) + 1 }
              : p
          ),
        }
      })
      addEvent(`${data.nickname} solved Problem ${data.problem_index}!`, 'green')
    },
    user_left: (data) => {
      addEvent(`${data.nickname} left (${data.solved_count} solved)`, 'amber')
      setLeaderboard(prev =>
        prev.map(e => e.user_id === data.user_id ? { ...e, status: 'left' } : e)
      )
    },
    user_joined: (data) => {
      addEvent(`${data.nickname} joined`, 'cyan')
    },
    session_end: () => {
      addEvent('Session ended!', 'red')
      setTimeout(() => navigate(`/session/${sessionId}/results`), 2000)
    },
  }

  const { connected } = useSessionSocket(sessionId, socketHandlers)

  const handleLeave = async () => {
    if (!confirm('Leave this session?')) return
    try {
      await sessionApi.leave(sessionId, user.user_id)
      navigate('/dashboard')
    } catch {
      navigate('/dashboard')
    }
  }

  if (loading) return <LoadingState message="Joining arena..." />
  if (!session) return null

  const problems = session.problems || []
  const timerColor = timeLeft < 300 ? 'text-red-400' : timeLeft < 900 ? 'text-amber-400' : 'text-emerald-400'

  return (
    <div className="h-screen flex flex-col bg-arena-bg overflow-hidden">
      {/* Top bar */}
      <div className="border-b border-arena-border bg-arena-surface/90 backdrop-blur-sm px-6 h-13 flex items-center justify-between shrink-0 py-2.5">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-arena-muted">SESSION</span>
            <span className="font-mono font-bold text-arena-purple-light tracking-widest">{sessionId}</span>
          </div>
          <div className="h-4 w-px bg-arena-border" />
          <div className="flex items-center gap-1.5 text-xs font-mono text-arena-muted">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {leaderboard.filter(p => p.status === 'active').length} active
          </div>
          <div className={`flex items-center gap-1 text-xs font-mono ${connected ? 'text-emerald-400' : 'text-red-400'}`}>
            {connected ? <Wifi size={12} /> : <WifiOff size={12} />}
            {connected ? 'live' : 'reconnecting'}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <span className={`font-mono text-2xl font-bold tabular-nums ${timerColor}`}>
            {formatTime(timeLeft)}
          </span>
          <Button variant="danger" className="text-xs px-3 py-1.5 flex items-center gap-1.5" onClick={handleLeave}>
            <LogOut size={12} />
            Leave
          </Button>
        </div>
      </div>

      {/* Main layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left: Problems */}
        <div className="w-72 shrink-0 border-r border-arena-border overflow-y-auto p-4 space-y-2">
          <p className="text-xs font-mono uppercase tracking-wider text-arena-muted mb-3">Problems</p>
          {problems.map((problem, i) => {
            const solvedByUser = leaderboard.find(e => e.user_id === user.user_id)
              ?.solved_problems?.includes(problem.problem_id)
            return (
              <a
                key={problem.problem_id}
                href={problem.problem_url}
                target="_blank"
                rel="noopener noreferrer"
                className={`flex items-start gap-3 p-3 rounded-lg border transition-colors group cursor-pointer
                  ${solvedByUser
                    ? 'border-emerald-800 bg-emerald-900/10'
                    : 'border-arena-border bg-arena-card hover:border-arena-purple/40'}`}
              >
                <span className={`font-mono font-bold text-sm shrink-0 ${solvedByUser ? 'text-emerald-400' : 'text-arena-purple-light'}`}>
                  {String.fromCharCode(65 + i)}
                </span>
                <div className="flex-1 min-w-0">
                  <p className={`text-xs font-medium truncate ${solvedByUser ? 'text-emerald-300' : 'text-arena-text group-hover:text-arena-purple-light'} transition-colors`}>
                    {problem.problem_name || `Problem ${problem.problem_index}`}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    {problem.problem_rating && (
                      <span className="text-xs font-mono" style={{ color: getRatingColor(problem.problem_rating) }}>
                        ★{problem.problem_rating}
                      </span>
                    )}
                    {solvedByUser && <span className="text-xs text-emerald-400">✓ solved</span>}
                  </div>
                </div>
                <ExternalLink size={11} className="text-arena-muted group-hover:text-arena-purple-light shrink-0 mt-0.5" />
              </a>
            )
          })}
        </div>

        {/* Right: Leaderboard + Grid + Events */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Live events feed */}
          {events.length > 0 && (
            <div className="space-y-1">
              {events.map(event => (
                <div key={event.id} className={`flex items-center gap-2 px-3 py-1.5 rounded text-xs font-mono animate-slide-in
                  ${event.color === 'green' ? 'text-emerald-300 bg-emerald-900/20 border border-emerald-800/40' :
                    event.color === 'amber' ? 'text-amber-300 bg-amber-900/20 border border-amber-800/40' :
                    event.color === 'cyan' ? 'text-cyan-300 bg-cyan-900/20 border border-cyan-800/40' :
                    event.color === 'red' ? 'text-red-300 bg-red-900/20 border border-red-800/40' :
                    'text-purple-300 bg-purple-900/20 border border-purple-800/40'}`}
                >
                  <Zap size={10} />
                  {event.text}
                </div>
              ))}
            </div>
          )}

          {/* Leaderboard */}
          <Card className="p-4">
            <h3 className="font-display font-semibold text-arena-text text-sm mb-3">Leaderboard</h3>
            <div className="space-y-2">
              {leaderboard.map((entry, rank) => (
                <div
                  key={entry.user_id}
                  className={`flex items-center gap-3 p-3 rounded-lg border
                    ${entry.user_id === user.user_id
                      ? 'border-arena-purple/30 bg-arena-purple/5'
                      : 'border-arena-border bg-arena-surface'}
                    ${entry.status === 'left' ? 'opacity-50' : ''}`}
                >
                  <span className={`font-mono font-bold text-lg w-6 text-center
                    ${rank === 0 ? 'text-amber-400' : rank === 1 ? 'text-gray-400' : rank === 2 ? 'text-amber-700' : 'text-arena-muted'}`}>
                    {rank + 1}
                  </span>
                  <Avatar user={entry} size="sm" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="font-medium text-arena-text text-sm truncate">{entry.nickname}</p>
                      {entry.status === 'left' && <Badge variant="default">left</Badge>}
                      {entry.user_id === user.user_id && <Badge variant="purple">you</Badge>}
                    </div>
                    <p className="text-arena-muted text-xs font-mono">@{entry.codeforces_handle}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono font-bold text-emerald-400 text-lg">{entry.solved_count}</p>
                    <p className="text-xs text-arena-muted font-mono">solved</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Problem Grid */}
          <Card className="p-4 overflow-x-auto">
            <h3 className="font-display font-semibold text-arena-text text-sm mb-3">Problem Grid</h3>
            <table className="w-full text-xs font-mono">
              <thead>
                <tr>
                  <th className="text-left text-arena-muted py-2 pr-4 font-medium w-32">Participant</th>
                  {problems.map((p, i) => (
                    <th key={p.problem_id} className="text-center text-arena-purple-light py-2 px-2 font-bold">
                      {String.fromCharCode(65 + i)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {leaderboard.map(entry => (
                  <tr key={entry.user_id} className="border-t border-arena-border/50">
                    <td className="py-2 pr-4 truncate max-w-[8rem] text-arena-text font-medium">
                      {entry.nickname}
                    </td>
                    {problems.map(p => {
                      const solved = entry.solved_problems?.includes(p.problem_id)
                      return (
                        <td key={p.problem_id} className="py-2 px-2 text-center">
                          <span className={`inline-flex items-center justify-center w-7 h-7 rounded font-bold
                            ${solved
                              ? 'bg-emerald-900/40 text-emerald-400 border border-emerald-800'
                              : 'bg-arena-surface text-arena-dim border border-arena-border'}`}
                          >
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
      </div>
    </div>
  )
}
