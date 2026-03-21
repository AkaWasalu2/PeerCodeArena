import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { RefreshCw, ExternalLink, TrendingUp, Target, Zap, Activity } from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, CartesianGrid, RadarChart,
  PolarGrid, PolarAngleAxis, Radar
} from 'recharts'
import { Button, Card, Badge, LoadingState, StatCard, Avatar } from '../components/ui'
import { statsApi } from '../services/api'
import { useUser } from '../store/userStore'
import { getRatingColor, getRankColor } from '../utils/helpers'
import clsx from 'clsx'

const CHART_COLORS = ['#7c3aed', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#14b8a6']

export default function Statistics() {
  const { user } = useUser()
  const navigate = useNavigate()
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  if (!user) { navigate('/'); return null }

  const loadStats = async (force = false) => {
    if (force) setRefreshing(true)
    else setLoading(true)
    try {
      const res = await statsApi.getUserStats(user.user_id, force)
      setStats(res.data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => { loadStats() }, [user])

  if (loading) return <LoadingState message="Computing analytics..." />
  if (!stats) return (
    <div className="text-center py-20 text-arena-muted font-mono">Failed to load statistics</div>
  )

  const { problem_solving_profile, tag_analysis, difficulty_distribution,
          submission_behavior, activity_pattern, session_performance, insights, suggestions } = stats

  // Prepare chart data
  const tagChartData = Object.entries(tag_analysis?.all || {})
    .sort(([, a], [, b]) => b - a)
    .slice(0, 12)
    .map(([tag, count]) => ({ tag, count }))

  const diffChartData = Object.entries(difficulty_distribution || {})
    .map(([range, count]) => ({ range, count }))

  const weekdayData = activity_pattern?.weekday_distribution || []

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-display font-bold text-arena-text">Performance Analytics</h1>
          <p className="text-arena-muted text-sm mt-1">Powered by Codeforces submission history</p>
        </div>
        <Button
          variant="secondary"
          className="flex items-center gap-2 text-xs"
          onClick={() => loadStats(true)}
          disabled={refreshing}
        >
          <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} />
          Refresh Data
        </Button>
      </div>

      {/* Profile summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          label="Problems Solved"
          value={problem_solving_profile?.total_problems_solved ?? 0}
          color="purple"
        />
        <StatCard
          label="Avg Difficulty"
          value={problem_solving_profile?.avg_difficulty || '—'}
          sub="rating"
          color="cyan"
        />
        <StatCard
          label="Avg Attempts"
          value={submission_behavior?.avg_attempts_per_solve || '—'}
          sub="per solved problem"
          color="amber"
        />
        <StatCard
          label="Sessions Played"
          value={session_performance?.sessions_played ?? 0}
          color="green"
        />
      </div>

      {/* Hardest problem */}
      {problem_solving_profile?.hardest_problem_solved?.rating > 0 && (
        <Card className="p-4 mb-6 border-arena-purple/30 bg-arena-purple/5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-arena-purple/20 flex items-center justify-center">
              <Zap size={18} className="text-arena-purple-light" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-mono text-arena-muted">Hardest Problem Solved</p>
              <p className="font-display font-semibold text-arena-text">
                {problem_solving_profile.hardest_problem_solved.name}
              </p>
            </div>
            <span
              className="font-mono font-bold text-xl"
              style={{ color: getRatingColor(problem_solving_profile.hardest_problem_solved.rating) }}
            >
              ★ {problem_solving_profile.hardest_problem_solved.rating}
            </span>
          </div>
        </Card>
      )}

      {/* Insights */}
      {insights && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {insights.strengths?.length > 0 && (
            <Card className="p-5 border-emerald-800/40">
              <h3 className="font-display font-semibold text-emerald-400 mb-3 flex items-center gap-2 text-sm">
                <TrendingUp size={14} />
                Strengths
              </h3>
              <ul className="space-y-2">
                {insights.strengths.map((s, i) => (
                  <li key={i} className="text-arena-text text-xs leading-relaxed flex gap-2">
                    <span className="text-emerald-400 shrink-0">→</span>
                    {s}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {insights.weaknesses?.length > 0 && (
            <Card className="p-5 border-red-800/40">
              <h3 className="font-display font-semibold text-red-400 mb-3 flex items-center gap-2 text-sm">
                <Target size={14} />
                Areas to Improve
              </h3>
              <ul className="space-y-2">
                {insights.weaknesses.map((w, i) => (
                  <li key={i} className="text-arena-text text-xs leading-relaxed flex gap-2">
                    <span className="text-red-400 shrink-0">→</span>
                    {w}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {insights.recommendations?.length > 0 && (
            <Card className="p-5 border-arena-purple/30">
              <h3 className="font-display font-semibold text-arena-purple-light mb-3 flex items-center gap-2 text-sm">
                <Zap size={14} />
                Recommendations
              </h3>
              <ul className="space-y-2">
                {insights.recommendations.map((r, i) => (
                  <li key={i} className="text-arena-text text-xs leading-relaxed flex gap-2">
                    <span className="text-arena-purple-light shrink-0">→</span>
                    {r}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}

      {/* Charts grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Tag Analysis Chart */}
        <Card className="p-5">
          <h2 className="font-display font-semibold text-arena-text mb-4 text-sm">Problems by Tag</h2>
          {tagChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={tagChartData} layout="vertical" margin={{ left: 0 }}>
                <XAxis type="number" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis type="category" dataKey="tag" tick={{ fontSize: 10, fill: '#94a3b8' }} width={100} />
                <Tooltip
                  contentStyle={{ background: '#16161f', border: '1px solid #1e1e2e', borderRadius: 8 }}
                  labelStyle={{ color: '#e2e8f0', fontSize: 11 }}
                  itemStyle={{ color: '#a855f7', fontSize: 11 }}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                  {tagChartData.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-64 flex items-center justify-center text-arena-muted text-sm font-mono">
              No data yet
            </div>
          )}
        </Card>

        {/* Difficulty Distribution */}
        <Card className="p-5">
          <h2 className="font-display font-semibold text-arena-text mb-4 text-sm">Difficulty Distribution</h2>
          {diffChartData.some(d => d.count > 0) ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={diffChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e1e2e" />
                <XAxis dataKey="range" tick={{ fontSize: 9, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ background: '#16161f', border: '1px solid #1e1e2e', borderRadius: 8 }}
                  itemStyle={{ color: '#06b6d4', fontSize: 11 }}
                />
                <Bar dataKey="count" fill="#06b6d4" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-64 flex items-center justify-center text-arena-muted text-sm font-mono">No data yet</div>
          )}
        </Card>

        {/* Activity by weekday */}
        <Card className="p-5">
          <h2 className="font-display font-semibold text-arena-text mb-1 text-sm">Weekly Activity</h2>
          {activity_pattern?.most_active_weekday && (
            <p className="text-xs font-mono text-arena-muted mb-3">
              Most active: <span className="text-arena-purple-light">{activity_pattern.most_active_weekday}</span>
            </p>
          )}
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={weekdayData}>
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#64748b' }}
                tickFormatter={d => d.slice(0, 3)} />
              <YAxis tick={{ fontSize: 10, fill: '#64748b' }} />
              <Tooltip
                contentStyle={{ background: '#16161f', border: '1px solid #1e1e2e', borderRadius: 8 }}
                itemStyle={{ color: '#10b981', fontSize: 11 }}
              />
              <Bar dataKey="submissions" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Tag Strength Analysis */}
        <Card className="p-5">
          <h2 className="font-display font-semibold text-arena-text mb-4 text-sm">Tag Strength Analysis</h2>
          <div className="space-y-4">
            {[
              { label: 'Strong', tags: tag_analysis?.strong || [], color: 'green' },
              { label: 'Moderate', tags: tag_analysis?.moderate || [], color: 'amber' },
              { label: 'Weak', tags: tag_analysis?.weak || [], color: 'red' },
            ].map(({ label, tags, color }) => (
              <div key={label}>
                <p className={`text-xs font-mono mb-2 ${
                  color === 'green' ? 'text-emerald-400' :
                  color === 'amber' ? 'text-amber-400' : 'text-red-400'
                }`}>{label}</p>
                <div className="flex flex-wrap gap-1.5">
                  {tags.length > 0 ? tags.slice(0, 6).map(tag => (
                    <Badge
                      key={tag}
                      variant={color === 'green' ? 'green' : color === 'amber' ? 'amber' : 'red'}
                    >
                      {tag}
                    </Badge>
                  )) : (
                    <span className="text-arena-dim text-xs font-mono">—</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Suggestions */}
      {suggestions?.length > 0 && (
        <Card className="p-5">
          <h2 className="font-display font-semibold text-arena-text mb-4 flex items-center gap-2">
            <Target size={16} className="text-arena-purple-light" />
            Personalized Practice Suggestions
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {suggestions.map((s, i) => (
              <a
                key={i}
                href={s.cf_url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-4 rounded-lg border border-arena-border bg-arena-surface hover:border-arena-purple/40 transition-colors group"
              >
                <div className="flex items-center justify-between mb-2">
                  <Badge variant="purple">{s.tag}</Badge>
                  <ExternalLink size={12} className="text-arena-muted group-hover:text-arena-purple-light transition-colors" />
                </div>
                <p className="text-arena-text text-sm font-medium mb-1">{s.message}</p>
                <p className="text-arena-muted text-xs font-mono">Rating: {s.difficulty_range}</p>
              </a>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
