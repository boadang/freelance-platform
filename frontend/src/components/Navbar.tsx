import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import NotificationBell from './NotificationBell'
import { useAuth } from '../context/AuthContext'
import { useRequireAuth } from '../hooks/useRequireAuth'
import { scrollToSection } from '../utils/scrollToSection'

function getInitials(name?: string) {
  if (!name) return 'U'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase()
}

export default function Navbar() {
  const { user, logout } = useAuth()
  const { guardNavigate } = useRequireAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const handleLogout = () => {
    logout()
    setMobileMenuOpen(false)
    navigate('/login')
  }

  const handleSectionScroll = (sectionId: string) => {
    setMobileMenuOpen(false)
    scrollToSection(sectionId, navigate, 'dashboardguest')
  }

  const handleServiceNav = (path: string, label: string) => {
    setMobileMenuOpen(false)
    guardNavigate(path, `Vui lòng đăng nhập để sử dụng dịch vụ "${label}".`)
  }

  const navItemClass = (path: string) => {
    const isActive = pathname === path
    return `rounded-xl px-3.5 py-2 text-xs font-semibold transition-all duration-300 ease-in-out ${
      isActive
        ? 'bg-[#FFB162] text-[#1B2632] shadow-sm hover:bg-[#EEE9DF] hover:text-[#1B2632]'
        : 'text-[#EEE9DF] hover:bg-[#EEE9DF] hover:text-[#1B2632]'
    }`
  }

  const isProfileActive = pathname.startsWith('/profile')
  const userInitials = getInitials(user?.full_name)
  const logoTarget = user ? '/dashboard' : '/dashboardguest'
  return (
    <header className="sticky top-0 z-30 border-b border-[#C9C1B1]/15 bg-[#1B2632]/80 backdrop-blur-md transition-all duration-300 ease-in-out">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        <Link
          to={logoTarget}
          onClick={() => setMobileMenuOpen(false)}
          className="group flex items-center gap-3 rounded-xl px-2 py-1 text-base font-bold tracking-tight text-[#EEE9DF] transition-all duration-300 ease-in-out hover:bg-[#EEE9DF] hover:text-[#1B2632]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFB162] text-xs font-extrabold text-[#1B2632] transition-all duration-300 ease-in-out group-hover:bg-[#1B2632] group-hover:text-[#FFB162]">
            FH
          </span>
          <span>FreelanceHub</span>
        </Link>

        {/* Desktop horizontal navigation */}
        <nav aria-label="Điều hướng chính" className="hidden items-center gap-2 md:flex">
          {!user && (
            <>
              <button
                type="button"
                onClick={() => handleSectionScroll('layout-jobs')}
                className="rounded-xl px-3.5 py-2 text-xs font-semibold text-[#EEE9DF] transition-all duration-300 ease-in-out hover:bg-[#EEE9DF] hover:text-[#1B2632]"
              >
                Công việc
              </button>
              <button
                type="button"
                onClick={() => handleSectionScroll('layout-benefits')}
                className="rounded-xl px-3.5 py-2 text-xs font-semibold text-[#EEE9DF] transition-all duration-300 ease-in-out hover:bg-[#EEE9DF] hover:text-[#1B2632]"
              >
                Lợi ích
              </button>
              <button
                type="button"
                onClick={() => handleSectionScroll('layout-cinema')}
                className="rounded-xl px-3.5 py-2 text-xs font-semibold text-[#EEE9DF] transition-all duration-300 ease-in-out hover:bg-[#EEE9DF] hover:text-[#1B2632]"
              >
                Freelancer &amp; Liên hệ
              </button>
              <button
                type="button"
                onClick={() => handleServiceNav('/projects', 'Dự án & Dịch vụ')}
                className="rounded-xl border border-[#FFB162]/45 bg-[#2C3B4D]/70 px-3.5 py-2 text-xs font-semibold text-[#FFB162] transition-all duration-300 ease-in-out hover:bg-[#FFB162] hover:text-[#1B2632]"
              >
                Dịch vụ
              </button>
            </>
          )}

          {user && (
            <>
              <Link to="/dashboard" className={navItemClass('/dashboard')}>
                Dashboard
              </Link>
              <Link to="/projects" className={navItemClass('/projects')}>
                Dự án
              </Link>
              <Link to="/contracts" className={navItemClass('/contracts')}>
                Hợp đồng
              </Link>
              <span
                className={`cursor-default rounded-full border px-3 py-1 text-[11px] font-semibold transition-all duration-300 ease-in-out ${
                  user.role === 'client'
                    ? 'border-[#FFB162]/40 bg-[#2C3B4D] text-[#FFB162] hover:border-[#FFB162] hover:bg-[#FFB162] hover:text-[#1B2632]'
                    : 'border-[#C9C1B1]/40 bg-[#2C3B4D] text-[#EEE9DF] hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:text-[#1B2632]'
                }`}
              >
                {user.role === 'client' ? 'Client' : 'Freelancer'}
              </span>
            </>
          )}

          {/* Chuông thông báo trên Desktop */}
          {user && <NotificationBell />}

          <div className="ml-2 flex items-center gap-2.5">
            {user ? (
              <>
                <Link
                  to="/profile"
                  title="Xem và chỉnh sửa hồ sơ cá nhân"
                  className={`group/profile flex items-center gap-2.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all duration-300 ease-in-out ${
                    isProfileActive
                      ? 'border-[#FFB162] bg-[#FFB162] text-[#1B2632] shadow-sm hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:text-[#1B2632]'
                      : 'border-[#C9C1B1]/25 bg-[#2C3B4D]/85 text-[#EEE9DF] hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:text-[#1B2632]'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold transition-all duration-300 ease-in-out ${
                      isProfileActive
                        ? 'bg-[#1B2632] text-[#FFB162]'
                        : 'bg-[#FFB162] text-[#1B2632] group-hover/profile:bg-[#1B2632] group-hover/profile:text-[#FFB162]'
                    }`}
                  >
                    {userInitials}
                  </span>
                  <span className="max-w-36 truncate">{user.full_name}</span>
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-xl border border-[#A35139] bg-[#A35139] px-3.5 py-2 text-xs font-semibold text-[#EEE9DF] transition-all duration-300 ease-in-out hover:bg-[#EEE9DF] hover:text-[#1B2632]"
                >
                  Đăng xuất
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl border border-[#C9C1B1]/35 bg-[#2C3B4D]/80 px-4 py-2 text-xs font-semibold text-[#EEE9DF] transition-all duration-300 ease-in-out hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:text-[#1B2632]"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl border border-[#FFB162] bg-[#FFB162] px-4 py-2 text-xs font-bold text-[#1B2632] transition-all duration-300 ease-in-out hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:text-[#1B2632]"
                >
                  Đăng ký
                </Link>
              </>
            )}
          </div>
        </nav>

        {/* Mobile chuông thông báo + menu button on narrow viewports */}
        <div className="flex items-center gap-2 md:hidden">
          {user && <NotificationBell />}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label="Mở hoặc đóng menu điều hướng"
            className="rounded-xl border border-[#C9C1B1]/35 bg-[#2C3B4D]/85 px-3.5 py-2 text-xs font-bold text-[#EEE9DF] transition-all duration-300 ease-in-out hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:text-[#1B2632]"
          >
            {mobileMenuOpen ? 'Đóng ✕' : 'Menu ☰'}
          </button>
        </div>
      </div>

      {/* Mobile collapsed menu preserving reading order */}
      {mobileMenuOpen && (
        <div className="border-t border-[#C9C1B1]/15 bg-[#1B2632]/95 px-4 py-4 backdrop-blur-md md:hidden">
          <div className="flex flex-col space-y-2 text-sm">
            {!user && (
              <>
                <button
                  type="button"
                  onClick={() => handleSectionScroll('layout-jobs')}
                  className="rounded-xl px-3.5 py-2.5 text-left font-medium text-[#EEE9DF] transition-all duration-300 ease-in-out hover:bg-[#EEE9DF] hover:text-[#1B2632]"
                >
                  Công việc
                </button>
                <button
                  type="button"
                  onClick={() => handleSectionScroll('layout-benefits')}
                  className="rounded-xl px-3.5 py-2.5 text-left font-medium text-[#EEE9DF] transition-all duration-300 ease-in-out hover:bg-[#EEE9DF] hover:text-[#1B2632]"
                >
                  Lợi ích
                </button>
                <button
                  type="button"
                  onClick={() => handleSectionScroll('layout-cinema')}
                  className="rounded-xl px-3.5 py-2.5 text-left font-medium text-[#EEE9DF] transition-all duration-300 ease-in-out hover:bg-[#EEE9DF] hover:text-[#1B2632]"
                >
                  Freelancer &amp; Liên hệ
                </button>
                <button
                  type="button"
                  onClick={() => handleServiceNav('/projects', 'Dự án & Dịch vụ')}
                  className="rounded-xl border border-[#FFB162]/45 bg-[#2C3B4D]/70 px-3.5 py-2.5 text-left font-semibold text-[#FFB162] transition-all duration-300 ease-in-out hover:bg-[#FFB162] hover:text-[#1B2632]"
                >
                  Dịch vụ
                </button>
              </>
            )}

            {user && (
              <>
                <Link
                  to="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3.5 py-2.5 font-medium text-[#EEE9DF] transition-all duration-300 ease-in-out hover:bg-[#EEE9DF] hover:text-[#1B2632]"
                >
                  Dashboard
                </Link>
                <Link
                  to="/projects"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3.5 py-2.5 font-medium text-[#EEE9DF] transition-all duration-300 ease-in-out hover:bg-[#EEE9DF] hover:text-[#1B2632]"
                >
                  Dự án
                </Link>
                <Link
                  to="/contracts"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3.5 py-2.5 font-medium text-[#EEE9DF] transition-all duration-300 ease-in-out hover:bg-[#EEE9DF] hover:text-[#1B2632]"
                >
                  Hợp đồng
                </Link>

                <Link
                  to="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-all duration-300 ease-in-out ${
                    isProfileActive
                      ? 'border-[#FFB162] bg-[#FFB162] text-[#1B2632]'
                      : 'border-[#C9C1B1]/20 bg-[#2C3B4D] text-[#EEE9DF] hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:text-[#1B2632]'
                  }`}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFB162] text-[11px] font-extrabold text-[#1B2632]">
                    {userInitials}
                  </span>
                  <span className="truncate">{user.full_name}</span>
                </Link>
              </>
            )}

            <div className="flex flex-col gap-2 pt-2">
              {user ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-xl bg-[#A35139] px-4 py-2.5 text-xs font-semibold text-[#EEE9DF] transition-all duration-300 ease-in-out hover:bg-[#EEE9DF] hover:text-[#1B2632]"
                >
                  Đăng xuất
                </button>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-xl border border-[#C9C1B1]/35 bg-[#2C3B4D] px-4 py-2.5 text-center text-xs font-semibold text-[#EEE9DF] transition-all duration-300 ease-in-out hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:text-[#1B2632]"
                  >
                    Đăng nhập
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-xl bg-[#FFB162] px-4 py-2.5 text-center text-xs font-bold text-[#1B2632] transition-all duration-300 ease-in-out hover:bg-[#EEE9DF] hover:text-[#1B2632]"
                  >
                    Đăng ký
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  )
}