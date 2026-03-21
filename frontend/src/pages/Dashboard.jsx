import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Users, BarChart2, Trophy, Target, Calendar } from 'lucide-react'
import { Button, Card, Avatar, StatCard, Badge, LoadingState, RankDisplay } from '../components/ui'
import { userApi } from '../services/api'
import { useUser } from '../store/userStore'
import { getRatingColor } from '../utils/helpers'

export default function Dashboard() {
  const { user } = useUser()
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) { navigate('/'); return }
    userApi.getProfile(user.user_id)
      .then(res => setProfile(res.data))
      .catch(() => setProfile(null))
      .finally(() => setLoading(false))
  }, [user])

  if (!user) return null
  if (loading) return <LoadingState message="Loading dashboard..." />

  const stats = profile?.quick_stats || {}

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 mb-10">
        <div className="flex items-center gap-4">
          <Avatar user={user} size="xl" />
          <div>
            <h1 className="text-2xl font-display font-bold text-arena-text">{user.nickname}</h1>
            <a
              href={`https://codeforces.com/profile/${user.codeforces_handle}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-arena-purple-light font-mono text-sm hover:underline"
            >
              @{user.codeforces_handle}
            </a>
            <div className="flex items-center gap-2 mt-1">
              <RankDisplay rank={user.rank} />
              {user.rating && (
                <span
                  className="font-mono text-sm font-bold"
                  style={{ color: getRatingColor(user.rating) }}
                >
                  {user.rating}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <Button variant="primary" className="flex items-center gap-2" onClick={() => navigate('/create')}>
            <Plus size={16} />
            Create Session
          </Button>
          <Button variant="secondary" className="flex items-center gap-2" onClick={() => navigate('/join')}>
            <Users size={16} />
            Join Session
          </Button>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        <StatCard
          label="Sessions Played"
          value={stats.sessions_participated ?? 0}
          color="purple"
        />
        <StatCard
          label="Problems Solved"
          value={stats.problems_solved_in_sessions ?? 0}
          sub="in sessions"
          color="green"
        />
        <StatCard
          label="Win Rate"
          value={stats.win_rate ? `${stats.win_rate}%` : '—'}
          color="amber"
        />
        <StatCard
          label="Best Rank"
          value={stats.best_rank ?? '—'}
          color="cyan"
        />
      </div>

      {/* Main content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick actions */}
        <div className="lg:col-span-1 space-y-4">
          <Card className="p-5">
            <h2 className="font-display font-semibold text-arena-text mb-4 flex items-center gap-2">
              <Target size={16} className="text-arena-purple-light" />
              Quick Actions
            </h2>
            <div className="space-y-2">
              <ActionButton
                icon={<Plus size={14} />}
                label="Create New Session"
                desc="Set up a competitive session"
                onClick={() => navigate('/create')}
                accent
              />
              <ActionButton
                icon={<Users size={14} />}
                label="Join Session"
                desc="Enter a session ID to join"
                onClick={() => navigate('/join')}
              />
              <ActionButton
                icon={<BarChart2 size={14} />}
                label="View Statistics"
                desc="Full performance analytics"
                onClick={() => navigate('/stats')}
              />
            </div>
          </Card>

          {/* CF Profile Card */}
          <Card className="p-5">
            <h2 className="font-display font-semibold text-arena-text mb-4 flex items-center gap-2">
              <Trophy size={16} className="text-amber-400" />
              Codeforces Profile
            </h2>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-mono text-arena-muted">Rating</span>
                <span className="font-mono font-bold" style={{ color: getRatingColor(user.rating) }}>
                  {user.rating || 'unrated'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs font-mono text-arena-muted">Rank</span>
                <RankDisplay rank={user.rank} />
              </div>
              <div className="pt-2 border-t border-arena-border">
                <a
                  href={`https://codeforces.com/profile/${user.codeforces_handle}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-arena-purple-light text-xs font-mono hover:underline"
                >
                  View on Codeforces →
                </a>
              </div>
            </div>
          </Card>
        </div>

        {/* Welcome / Getting started */}
        <div className="lg:col-span-2">
          <Card className="p-6 h-full">
            <h2 className="font-display font-semibold text-arena-text mb-2 flex items-center gap-2">
              <Calendar size={16} className="text-cyan-400" />
              Getting Started
            </h2>
            <p className="text-arena-muted text-sm mb-6">
              Welcome to PeerCode Arena! Here's how to get competitive:
            </p>
            <div className="space-y-4">
              {[
                {
                  num: '01',
                  title: 'Create a Session',
                  desc: 'Add Codeforces problem links and set a duration. Invite up to 4 friends.',
                },
                {
                  num: '02',
                  title: 'Share the Session ID',
                  desc: 'Others join via the 6-character session code.',
                },
                {
                  num: '03',
                  title: 'Solve on Codeforces',
                  desc: 'Solve problems directly on CF. Arena tracks your submissions automatically.',
                },
                {
                  num: '04',
                  title: 'Analyze Your Performance',
                  desc: 'Review heatmaps, analytics, and insights after each session.',
                },
              ].map(({ num, title, desc }) => (
                <div key={num} className="flex gap-4">
                  <span className="font-mono text-xs text-arena-purple-light font-bold shrink-0 mt-0.5">{num}</span>
                  <div>
                    <p className="font-medium text-arena-text text-sm">{title}</p>
                    <p className="text-arena-muted text-xs mt-0.5">{desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 pt-5 border-t border-arena-border">
              <Button
                variant="primary"
                className="flex items-center gap-2"
                onClick={() => navigate('/create')}
              >
                <Plus size={14} />
                Start Your First Session
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

function ActionButton({ icon, label, desc, onClick, accent }) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-4 py-3 rounded-lg border transition-all duration-200 group
        ${accent
          ? 'border-arena-purple/40 bg-arena-purple/10 hover:bg-arena-purple/20'
          : 'border-arena-border bg-arena-surface hover:border-arena-purple/30'
        }`}
    >
      <div className="flex items-center gap-2 mb-0.5">
        <span className={accent ? 'text-arena-purple-light' : 'text-arena-muted group-hover:text-arena-purple-light transition-colors'}>
          {icon}
        </span>
        <span className={`text-sm font-medium ${accent ? 'text-arena-text' : 'text-arena-text'}`}>
          {label}
        </span>
      </div>
      <p className="text-xs text-arena-muted pl-5">{desc}</p>
    </button>
  )
}
