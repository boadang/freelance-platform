import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../api/client'
import { useAuth } from '../context/AuthContext'

interface PublicUserSummary {
  id: number
  full_name: string
  role?: string
  avatar_url?: string | null
  headline?: string | null
}

const userCache = new Map<number, PublicUserSummary>()

function getInitials(name?: string) {
  if (!name) return 'U'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase()
}

interface UserAvatarBadgeProps {
  userId: number
  fallbackLabel?: string
  subtitle?: string
  size?: 'sm' | 'md'
}

export default function UserAvatarBadge({
  userId,
  fallbackLabel,
  subtitle,
  size = 'sm',
}: UserAvatarBadgeProps) {
  const { token } = useAuth()
  const [summary, setSummary] = useState<PublicUserSummary | null>(
    () => userCache.get(userId) ?? null
  )

  useEffect(() => {
    if (userCache.has(userId)) {
      setSummary(userCache.get(userId)!)
      return
    }
    let active = true
    apiRequest<PublicUserSummary>(`/users/${userId}`, {}, token || undefined)
      .then((data) => {
        userCache.set(userId, data)
        if (active) setSummary(data)
      })
      .catch(() => {
        // Giữ fallback nếu chưa có dữ liệu hoặc lỗi mạng
      })
    return () => {
      active = false
    }
  }, [userId, token])

  const displayName = summary?.full_name || fallbackLabel || `User #${userId}`
  const initials = getInitials(displayName)
  const circleClass =
    size === 'md' ? 'h-10 w-10 text-xs' : 'h-7 w-7 text-[11px]'

  return (
    <Link
      to={`/profile/${userId}`}
      onClick={(e) => e.stopPropagation()}
      title={`Xem hồ sơ của ${displayName}`}
      className="group/user inline-flex items-center gap-2.5 rounded-full pr-2 transition-colors hover:text-[#FFB162]"
    >
      {summary?.avatar_url ? (
        <img
          src={summary.avatar_url}
          alt={displayName}
          className={`${circleClass} shrink-0 rounded-full border border-[#FFB162]/60 object-cover`}
        />
      ) : (
        <span
          className={`${circleClass} flex shrink-0 items-center justify-center rounded-full border border-[#FFB162]/60 bg-[#1B2632] font-extrabold text-[#FFB162] transition-colors group-hover/user:border-[#FFB162] group-hover/user:bg-[#FFB162] group-hover/user:text-[#1B2632]`}
        >
          {initials}
        </span>
      )}
      <span className="leading-tight">
        <span className="block text-xs font-bold text-[#EEE9DF] underline-offset-2 group-hover/user:text-[#FFB162] group-hover/user:underline sm:text-sm">
          {displayName}
        </span>
        {subtitle && (
          <span className="block text-[11px] text-[#C9C1B1]">{subtitle}</span>
        )}
      </span>
    </Link>
  )
}