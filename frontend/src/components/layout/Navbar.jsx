import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Terminal, BarChart2, LogOut, Home } from 'lucide-react'
import { useUser } from '../../store/userStore'
import { Avatar, Badge } from '../ui'
import { getRankColor } from '../../utils/helpers'
import clsx from 'clsx'

export default function Navbar() {
  const { user, logout } = useUser()
  const navigate = useNavigate()
  const location = useLocation()

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  const isActive = (path) => location.pathname === path

  return (
    <nav className="border-b border-arena-border bg-arena-surface/80 backdrop-blur-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 group">
          <div className="w-7 h-7 rounded bg-arena-purple/20 border border-arena-purple/40 flex items-center justify-center group-hover:border-arena-purple transition-colors">
            <Terminal size={14} className="text-arena-purple-light" />
          </div>
          <span className="font-display font-bold text-sm tracking-wide">
            <span className="text-white">PeerCode</span>
            <span className="text-arena-purple-light">Arena</span>
          </span>
        </Link>

        {/* Nav Links */}
        {user && (
          <div className="flex items-center gap-1">
            <NavLink to="/dashboard" active={isActive('/dashboard')} icon={<Home size={14} />}>
              Dashboard
            </NavLink>
            <NavLink to="/stats" active={isActive('/stats')} icon={<BarChart2 size={14} />}>
              Stats
            </NavLink>
          </div>
        )}

        {/* User Info */}
        {user ? (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate('/dashboard')}>
              <Avatar user={user} size="sm" />
              <div className="hidden sm:block">
                <p className="text-xs font-mono text-arena-text leading-tight">{user.nickname}</p>
                <p className={clsx('text-xs capitalize', getRankColor(user.rank))}>{user.rank || 'unrated'}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="p-1.5 rounded hover:bg-arena-card text-arena-muted hover:text-red-400 transition-colors"
              title="Logout"
            >
              <LogOut size={14} />
            </button>
          </div>
        ) : (
          <Link to="/" className="arena-btn-primary text-xs px-3 py-1.5">
            Get Started
          </Link>
        )}
      </div>
    </nav>
  )
}

function NavLink({ to, active, icon, children }) {
  return (
    <Link
      to={to}
      className={clsx(
        'flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-mono transition-colors',
        active
          ? 'bg-arena-card text-arena-text border border-arena-border'
          : 'text-arena-muted hover:text-arena-text'
      )}
    >
      {icon}
      {children}
    </Link>
  )
}
