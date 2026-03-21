import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Terminal, Zap, Users, BarChart2, Clock, ChevronRight, Code2 } from 'lucide-react'
import { Button, Input, Card, Spinner } from '../components/ui'
import { userApi } from '../services/api'
import { useUser } from '../store/userStore'

export default function Landing() {
  const navigate = useNavigate()
  const { user, setUser } = useUser()
  const [mode, setMode] = useState(null) // 'create' | 'join'
  const [form, setForm] = useState({ nickname: '', codeforces_handle: '', session_id: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // If already logged in, redirect to dashboard
  if (user) {
    navigate('/dashboard')
    return null
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.nickname.trim() || !form.codeforces_handle.trim()) {
      setError('Both fields are required')
      return
    }

    setLoading(true)
    setError('')

    try {
      const res = await userApi.onboard(form.nickname, form.codeforces_handle)
      setUser(res.data)
      
      if (mode === 'create') {
        navigate('/create')
      } else {
        if (form.session_id.trim()) {
          navigate(`/session/${form.session_id.trim().toUpperCase()}/lobby`)
        } else {
          navigate('/dashboard')
        }
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to verify Codeforces handle')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-arena-bg grid-bg relative overflow-hidden">
      {/* Background glow */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-arena-purple/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-0 w-[400px] h-[400px] bg-cyan-500/5 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-7xl mx-auto px-6 pt-24 pb-16">
        {/* Header */}
        <div className="text-center mb-16 animate-fade-in">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-arena-purple/30 bg-arena-purple/10 text-purple-300 text-xs font-mono mb-8">
            <span className="w-1.5 h-1.5 rounded-full bg-arena-purple animate-pulse" />
            Competitive Programming Platform
          </div>
          
          <h1 className="text-6xl sm:text-7xl font-display font-bold mb-6 leading-tight">
            <span className="text-white">PeerCode</span>
            <br />
            <span className="bg-gradient-to-r from-arena-purple via-purple-400 to-cyan-400 bg-clip-text text-transparent">
              Arena
            </span>
          </h1>
          
          <p className="text-arena-muted text-lg max-w-2xl mx-auto font-light leading-relaxed mb-3">
            Create private competitive programming sessions with friends
            and track problem solving performance in real time.
          </p>
          <p className="text-arena-muted/60 text-sm font-mono">
            Powered by Codeforces API · Real-time via WebSockets
          </p>
        </div>

        {/* Feature pills */}
        <div className="flex flex-wrap justify-center gap-3 mb-16">
          {[
            { icon: <Zap size={14} />, text: 'Real-time tracking' },
            { icon: <Users size={14} />, text: 'Up to 5 participants' },
            { icon: <BarChart2 size={14} />, text: 'Performance analytics' },
            { icon: <Clock size={14} />, text: 'Timed sessions' },
          ].map(({ icon, text }) => (
            <div key={text} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-arena-border bg-arena-card text-arena-muted text-xs font-mono">
              <span className="text-arena-purple-light">{icon}</span>
              {text}
            </div>
          ))}
        </div>

        {/* CTA Buttons or Form */}
        {!mode ? (
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <Button
              variant="primary"
              className="w-full sm:w-auto text-base px-8 py-3 flex items-center gap-2"
              onClick={() => setMode('create')}
            >
              <Code2 size={18} />
              Create Session
              <ChevronRight size={16} />
            </Button>
            <Button
              variant="secondary"
              className="w-full sm:w-auto text-base px-8 py-3 flex items-center gap-2"
              onClick={() => setMode('join')}
            >
              <Users size={18} />
              Join Session
            </Button>
          </div>
        ) : (
          <div className="max-w-md mx-auto animate-slide-in">
            <Card className="p-6">
              <div className="flex items-center gap-3 mb-6">
                <button
                  onClick={() => { setMode(null); setError('') }}
                  className="text-arena-muted hover:text-arena-text text-xs font-mono"
                >
                  ← back
                </button>
                <h2 className="font-display font-semibold text-arena-text">
                  {mode === 'create' ? 'Create Session' : 'Join Session'}
                </h2>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <Input
                  label="Nickname"
                  placeholder="your display name"
                  value={form.nickname}
                  onChange={e => setForm(f => ({ ...f, nickname: e.target.value }))}
                  autoFocus
                />
                <Input
                  label="Codeforces Handle"
                  placeholder="tourist"
                  value={form.codeforces_handle}
                  onChange={e => setForm(f => ({ ...f, codeforces_handle: e.target.value }))}
                />
                {mode === 'join' && (
                  <Input
                    label="Session ID (optional)"
                    placeholder="AB12CD"
                    value={form.session_id}
                    onChange={e => setForm(f => ({ ...f, session_id: e.target.value }))}
                  />
                )}

                {error && (
                  <div className="bg-red-900/20 border border-red-800 rounded-lg px-4 py-3 text-red-400 text-xs font-mono">
                    {error}
                  </div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  className="w-full py-3 flex items-center justify-center gap-2"
                  disabled={loading}
                >
                  {loading ? <Spinner size="sm" /> : null}
                  {loading ? 'Verifying handle...' : 'Continue →'}
                </Button>
              </form>

              <p className="text-arena-muted text-xs font-mono text-center mt-4">
                Your Codeforces handle is verified against the CF API
              </p>
            </Card>
          </div>
        )}

        {/* Features grid */}
        <div className="mt-24 grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: <Terminal className="text-arena-purple-light" size={20} />,
              title: 'Live Arena',
              desc: 'Solve problems on Codeforces. PeerCode Arena automatically tracks your submissions via the CF API.',
            },
            {
              icon: <BarChart2 className="text-cyan-400" size={20} />,
              title: 'Deep Analytics',
              desc: 'Understand your strengths and weaknesses. Tag analysis, difficulty distribution, and activity heatmaps.',
            },
            {
              icon: <Zap className="text-amber-400" size={20} />,
              title: 'Real-time Updates',
              desc: 'WebSocket-powered leaderboard. See who solves what, the moment it happens.',
            },
          ].map(({ icon, title, desc }) => (
            <Card key={title} className="p-6 hover:border-arena-purple/40 transition-colors">
              <div className="w-9 h-9 rounded-lg bg-arena-surface border border-arena-border flex items-center justify-center mb-4">
                {icon}
              </div>
              <h3 className="font-display font-semibold text-arena-text mb-2">{title}</h3>
              <p className="text-arena-muted text-sm leading-relaxed">{desc}</p>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
