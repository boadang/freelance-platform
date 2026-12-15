import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiRequest } from '../api/client'
import { useAuth } from '../context/AuthContext'

export interface AppNotification {
  id: number
  recipient_id: number
  title: string
  message: string
  link: string
  is_read: boolean
  created_at: string
}

export default function NotificationBell() {
  const { token, user } = useAuth()
  const navigate = useNavigate()
  const [items, setItems] = useState<AppNotification[]>([])
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)

  const fetchNotifications = async () => {
    if (!token) return
    try {
      const data = await apiRequest<AppNotification[]>('/notifications?limit=15', {}, token)
      setItems(data)
    } catch {
      // Bỏ qua lỗi mạng tạm thời khi polling ngầm
    }
  }

  useEffect(() => {
    if (!token || !user) return
    fetchNotifications()
    const timer = window.setInterval(fetchNotifications, 15000)
    return () => window.clearInterval(timer)
  }, [token, user?.id])

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const unreadCount = items.filter((n) => !n.is_read).length

  const handleClickItem = async (notif: AppNotification) => {
    setOpen(false)
    if (!notif.is_read && token) {
      setItems((prev) =>
        prev.map((item) => (item.id === notif.id ? { ...item, is_read: true } : item))
      )
      apiRequest(`/notifications/${notif.id}/read`, { method: 'PATCH' }, token).catch(() => {})
    }
    navigate(notif.link)
  }

  const handleMarkAllRead = async () => {
    if (!token || unreadCount === 0) return
    setItems((prev) => prev.map((item) => ({ ...item, is_read: true })))
    await apiRequest('/notifications/read-all', { method: 'POST' }, token).catch(() => {})
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="Thông báo"
        onClick={() => {
          const next = !open
          setOpen(next)
          if (next) fetchNotifications()
        }}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#C9C1B1]/25 bg-[#1B2632] text-[#EEE9DF] transition-all duration-200 hover:border-[#FFB162] hover:text-[#FFB162]"
      >
        {/* Icon chuông SVG */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          className="h-5 w-5"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
          />
        </svg>

        {unreadCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FFB162] px-1 text-[11px] font-extrabold text-[#1B2632] shadow">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2.5 w-80 overflow-hidden rounded-2xl border border-[#C9C1B1]/25 bg-[#2C3B4D] shadow-2xl sm:w-96">
          <div className="flex items-center justify-between border-b border-[#C9C1B1]/15 bg-[#1B2632] px-4 py-3">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#EEE9DF]">
              Thông báo ({unreadCount} mới)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-[11px] font-semibold text-[#FFB162] hover:underline"
              >
                Đọc tất cả
              </button>
            )}
          </div>

          <div className="max-h-96 divide-y divide-[#C9C1B1]/10 overflow-y-auto">
            {items.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#C9C1B1]">
                Chưa có thông báo nào.
              </p>
            ) : (
              items.map((notif) => (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() => handleClickItem(notif)}
                  className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#1B2632]/80 ${
                    notif.is_read ? 'opacity-75' : 'bg-[#1B2632]/45'
                  }`}
                >
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      notif.is_read ? 'bg-transparent' : 'bg-[#FFB162]'
                    }`}
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="line-clamp-1 text-xs font-bold text-[#EEE9DF]">
                      {notif.title}
                    </p>
                    <p className="line-clamp-2 text-[11px] leading-relaxed text-[#C9C1B1]">
                      {notif.message}
                    </p>
                    <p className="text-[10px] text-[#FFB162]">
                      {new Date(notif.created_at).toLocaleString('vi-VN')}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}