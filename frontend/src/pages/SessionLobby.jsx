import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Copy, Play, Users, ExternalLink, CheckCircle, Clock } from 'lucide-react'
import { Button, Card, Avatar, Badge, LoadingState, RankDisplay } from '../components/ui'
import { sessionApi } from '../services/api'
import { useUser } from '../store/userStore'
import { useSessionSocket } from '../hooks/useSessionSocket'
import { getRatingColor } from '../utils/helpers'

export default function SessionLobby() {
  const { sessionId } = useParams()
  const { user } = useUser()
  const navigate = useNavigate()

  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)
  const [starting, setStarting] = useState(false)

  const isHost = session?.creator_id === user?.user_id
  const activeParticipants = session?.participants?.filter(p => p.status === 'active') || []

  const loadSession = useCallback(async () => {
    try {
      const res = await sessionApi.get(sessionId)
      setSession(res.data)
      // If session started, redirect to arena
      if (res.data.status === 'active') {
        navigate(`/session/${sessionId}/arena`)
      }
    } catch {
      navigate('/dashboard')
    } finally {
      setLoading(false)
    }
  }, [sessionId])

  useEffect(() => {
    if (!user) { navigate('/'); return }
    loadSession()
  }, [user, loadSession])

  const socketHandlers = {
    user_joined: (data) => {
      setSession(prev => {
        if (!prev) return prev
        const exists = prev.participants.some(p => p.user_id === data.user_id)
        if (exists) return prev
        return {
          ...prev,
          participants: [...prev.participants, { ...data, status: 'active', is_creator: false }],
        }
      })
    },
    user_left: (data) => {
      setSession(prev => {
        if (!prev) return prev
        return {
          ...prev,
          participants: prev.participants.map(p =>
            p.user_id === data.user_id ? { ...p, status: 'left' } : p
          ),
        }
      })
    },
    session_start: () => {
      navigate(`/session/${sessionId}/arena`)
    },
  }

  useSessionSocket(sessionId, socketHandlers)

  const copySessionId = () => {
    navigator.clipboard.writeText(sessionId)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleStart = async () => {
    setStarting(true)
    try {
      await sessionApi.start(sessionId, user.user_id)
      navigate(`/session/${sessionId}/arena`)
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to start session')
    } finally {
      setStarting(false)
    }
  }

  if (loading) return <LoadingState message="Loading lobby..." />
  if (!session) return null

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <Badge variant="amber">LOBBY</Badge>
            <span className="text-arena-muted font-mono text-xs">Waiting for host to start</span>
          </div>
          <h1 className="text-2xl font-display font-bold text-arena-text">Session Lobby</h1>
        </div>

        {/* Session ID */}
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-xs font-mono text-arena-muted">Session ID</p>
            <p className="text-2xl font-mono font-bold text-arena-purple-light tracking-widest">
              {sessionId}
            </p>
          </div>
          <button
            onClick={copySessionId}
            className="p-2.5 rounded-lg border border-arena-border hover:border-arena-purple/50 text-arena-muted hover:text-arena-text transition-colors"
            title="Copy session ID"
          >
            {copied ? <CheckCircle size={18} className="text-emerald-400" /> : <Copy size={18} />}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Participants */}
        <div className="lg:col-span-2 space-y-4">
          <Card className="p-5">
            <h2 className="font-display font-semibold text-arena-text mb-4 flex items-center gap-2">
              <Users size={16} className="text-arena-purple-light" />
              Participants
              <span className="text-arena-muted font-mono text-xs">
                {activeParticipants.length} / 5
              </span>
            </h2>

            <div className="space-y-3">
              {activeParticipants.map(p => (
                <div key={p.user_id} className={`flex items-center gap-3 p-3 rounded-lg border transition-colors
                  ${p.user_id === user.user_id
                    ? 'border-arena-purple/30 bg-arena-purple/5'
                    : 'border-arena-border bg-arena-surface'}`}
                >
                  <Avatar user={p} size="md" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-arena-text text-sm truncate">{p.nickname}</p>
                      {p.is_creator && (
                        <Badge variant="purple">HOST</Badge>
                      )}
                      {p.user_id === user.user_id && (
                        <Badge variant="cyan">YOU</Badge>
                      )}
                    </div>
                    <p className="text-arena-muted text-xs font-mono">@{p.codeforces_handle}</p>
                  </div>
                  {p.rating && (
                    <span className="font-mono text-xs font-bold shrink-0" style={{ color: getRatingColor(p.rating) }}>
                      {p.rating}
                    </span>
                  )}
                </div>
              ))}

              {/* Empty slots */}
              {Array.from({ length: 5 - activeParticipants.length }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 p-3 rounded-lg border border-dashed border-arena-dim text-arena-dim">
                  <div className="w-9 h-9 rounded-full border-2 border-dashed border-arena-dim flex items-center justify-center">
                    <Users size={14} />
                  </div>
                  <span className="text-xs font-mono">Waiting for player...</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Host controls */}
          {isHost ? (
            <Card className="p-5">
              <p className="text-xs font-mono text-arena-muted mb-3">Host Controls</p>
              <Button
                variant="success"
                className="w-full flex items-center justify-center gap-2 py-3"
                onClick={handleStart}
                disabled={starting || activeParticipants.length < 1}
              >
                {starting ? null : <Play size={16} />}
                {starting ? 'Starting...' : 'Start Session'}
              </Button>
              <p className="text-xs text-arena-muted font-mono mt-2 text-center">
                All participants will be redirected automatically
              </p>
            </Card>
          ) : (
            <Card className="p-5 text-center">
              <Clock size={24} className="text-arena-muted mx-auto mb-2" />
              <p className="text-arena-muted text-sm font-mono">Waiting for host to start the session...</p>
            </Card>
          )}
        </div>

        {/* Problems */}
        <div className="lg:col-span-3">
          <Card className="p-5">
            <h2 className="font-display font-semibold text-arena-text mb-4">
              Problems <span className="text-arena-muted font-mono text-sm">({session.problems?.length})</span>
            </h2>

            <div className="space-y-2">
              {session.problems?.map((problem, i) => (
                <div
                  key={problem.problem_id}
                  className="flex items-center gap-4 p-4 rounded-lg border border-arena-border bg-arena-surface hover:border-arena-purple/30 transition-colors group"
                >
                  <span className="font-mono font-bold text-arena-purple-light w-5 shrink-0">
                    {String.fromCharCode(65 + i)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-arena-text text-sm group-hover:text-arena-purple-light transition-colors truncate">
                      {problem.problem_name || `Problem ${problem.problem_index}`}
                    </p>
                    <p className="text-arena-muted text-xs font-mono">
                      CF {problem.contest_id} / {problem.problem_index}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {problem.problem_rating && (
                      <span className="font-mono text-xs" style={{ color: getRatingColor(problem.problem_rating) }}>
                        ★ {problem.problem_rating}
                      </span>
                    )}
                    <a
                      href={problem.problem_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-arena-muted hover:text-arena-purple-light transition-colors"
                    >
                      <ExternalLink size={14} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
