/**
 * Format seconds into MM:SS or HH:MM:SS
 */
export function formatTime(totalSeconds) {
  if (totalSeconds == null || totalSeconds < 0) return '00:00'
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  if (h > 0) {
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

/**
 * Get CSS class for Codeforces rank color
 */
export function getRankColor(rank) {
  if (!rank) return 'text-arena-muted'
  const r = rank.toLowerCase().replace(/ /g, '-')
  const map = {
    'newbie': 'text-gray-400',
    'pupil': 'text-green-400',
    'specialist': 'text-cyan-400',
    'expert': 'text-blue-400',
    'candidate-master': 'text-purple-400',
    'master': 'text-orange-400',
    'international-master': 'text-orange-400',
    'grandmaster': 'text-red-400',
    'international-grandmaster': 'text-red-400',
    'legendary-grandmaster': 'text-red-400',
  }
  return map[r] || 'text-arena-muted'
}

/**
 * Get rating color
 */
export function getRatingColor(rating) {
  if (!rating) return '#64748b'
  if (rating < 1200) return '#9ca3af'
  if (rating < 1400) return '#4ade80'
  if (rating < 1600) return '#22d3ee'
  if (rating < 1900) return '#60a5fa'
  if (rating < 2100) return '#c084fc'
  if (rating < 2400) return '#fb923c'
  return '#f87171'
}

/**
 * Truncate text
 */
export function truncate(str, n = 30) {
  return str?.length > n ? str.substring(0, n) + '…' : str
}

/**
 * Generate avatar fallback from nickname
 */
export function getInitials(nickname) {
  return nickname?.slice(0, 2).toUpperCase() || '??'
}

/**
 * Calculate remaining seconds in a session
 */
export function getSessionRemainingSeconds(startTime, durationMinutes) {
  if (!startTime) return durationMinutes * 60
  const start = new Date(startTime).getTime()
  const end = start + durationMinutes * 60 * 1000
  const now = Date.now()
  return Math.max(0, Math.floor((end - now) / 1000))
}
