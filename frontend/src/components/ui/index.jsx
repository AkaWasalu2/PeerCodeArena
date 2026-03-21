import { clsx } from 'clsx'
import { getRankColor, getInitials } from '../../utils/helpers'

export function Button({ variant = 'primary', className = '', children, ...props }) {
  const variants = {
    primary: 'bg-arena-purple hover:bg-arena-purple-light text-white',
    secondary: 'border border-arena-border hover:border-arena-purple text-arena-muted hover:text-arena-text bg-arena-surface',
    ghost: 'text-arena-muted hover:text-arena-text hover:bg-arena-surface',
    danger: 'bg-red-600 hover:bg-red-500 text-white',
    success: 'bg-emerald-600 hover:bg-emerald-500 text-white',
  }
  
  return (
    <button
      className={clsx(
        'px-4 py-2 rounded-lg font-medium transition-all duration-200 text-sm',
        'disabled:opacity-40 disabled:cursor-not-allowed',
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}

export function Input({ label, error, className = '', ...props }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label className="text-xs font-mono uppercase tracking-wider text-arena-muted block">
          {label}
        </label>
      )}
      <input
        className={clsx(
          'w-full bg-arena-surface border rounded-lg px-4 py-3',
          'text-arena-text placeholder-arena-muted font-mono text-sm',
          'focus:outline-none focus:ring-1 transition-all duration-200',
          error
            ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
            : 'border-arena-border focus:border-arena-purple focus:ring-arena-purple',
          className
        )}
        {...props}
      />
      {error && <p className="text-red-400 text-xs font-mono">{error}</p>}
    </div>
  )
}

export function Card({ className = '', children, ...props }) {
  return (
    <div
      className={clsx('bg-arena-card border border-arena-border rounded-xl', className)}
      {...props}
    >
      {children}
    </div>
  )
}

export function Badge({ children, variant = 'default', className = '' }) {
  const variants = {
    default: 'bg-arena-surface text-arena-muted border-arena-border',
    purple: 'bg-purple-900/30 text-purple-300 border-purple-800',
    green: 'bg-emerald-900/30 text-emerald-300 border-emerald-800',
    red: 'bg-red-900/30 text-red-300 border-red-800',
    cyan: 'bg-cyan-900/30 text-cyan-300 border-cyan-800',
    amber: 'bg-amber-900/30 text-amber-300 border-amber-800',
  }
  return (
    <span className={clsx(
      'px-2 py-0.5 rounded border text-xs font-mono font-medium',
      variants[variant],
      className
    )}>
      {children}
    </span>
  )
}

export function Avatar({ user, size = 'md', className = '' }) {
  const sizes = { sm: 'w-7 h-7 text-xs', md: 'w-9 h-9 text-sm', lg: 'w-12 h-12 text-base', xl: 'w-16 h-16 text-xl' }
  
  if (user?.avatar_url) {
    return (
      <img
        src={user.avatar_url}
        alt={user.nickname || user.codeforces_handle}
        className={clsx('rounded-full object-cover border border-arena-border', sizes[size], className)}
        onError={(e) => { e.target.style.display = 'none' }}
      />
    )
  }
  
  return (
    <div className={clsx(
      'rounded-full bg-arena-purple-dim border border-arena-purple/30',
      'flex items-center justify-center font-mono font-bold text-purple-300',
      sizes[size],
      className
    )}>
      {getInitials(user?.nickname || user?.codeforces_handle)}
    </div>
  )
}

export function Spinner({ size = 'md' }) {
  const sizes = { sm: 'w-4 h-4', md: 'w-6 h-6', lg: 'w-8 h-8' }
  return (
    <div className={clsx(
      'border-2 border-arena-border border-t-arena-purple rounded-full animate-spin',
      sizes[size]
    )} />
  )
}

export function LoadingState({ message = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-4">
      <Spinner size="lg" />
      <p className="text-arena-muted font-mono text-sm">{message}</p>
    </div>
  )
}

export function EmptyState({ icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
      {icon && <div className="text-arena-muted text-4xl">{icon}</div>}
      <div>
        <h3 className="font-display font-semibold text-arena-text mb-1">{title}</h3>
        {description && <p className="text-arena-muted text-sm">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function StatCard({ label, value, sub, color = 'default' }) {
  const colors = {
    default: 'text-arena-text',
    purple: 'text-purple-400',
    green: 'text-emerald-400',
    cyan: 'text-cyan-400',
    amber: 'text-amber-400',
  }
  return (
    <Card className="p-5">
      <p className="text-xs font-mono uppercase tracking-wider text-arena-muted mb-2">{label}</p>
      <p className={clsx('text-2xl font-display font-bold', colors[color])}>{value ?? '—'}</p>
      {sub && <p className="text-xs text-arena-muted mt-1">{sub}</p>}
    </Card>
  )
}

export function RankDisplay({ rank }) {
  return <span className={clsx('capitalize font-mono text-sm', getRankColor(rank))}>{rank || 'unrated'}</span>
}

export function Tooltip({ children, tip }) {
  return (
    <div className="relative group">
      {children}
      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-arena-surface border border-arena-border rounded text-xs font-mono text-arena-text whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
        {tip}
      </div>
    </div>
  )
}
