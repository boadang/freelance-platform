import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { apiRequest } from '../api/client'
import { useAuth } from '../context/AuthContext'
import MainLayout from '../layouts/MainLayout'
import type { User, UserProfileUpdate } from '../types/auth'

const PROFILE_BANNER_IMAGE =
  'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1400&q=60'

type ProfileTab = 'info' | 'password'

function ProfileSkeleton() {
  return (
    <div className="space-y-8 animate-pulse">
      <div className="h-44 rounded-3xl border border-[#C9C1B1]/15 bg-[#2C3B4D] p-8" />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="h-80 rounded-3xl border border-[#C9C1B1]/15 bg-[#2C3B4D] p-8 lg:col-span-4" />
        <div className="h-96 rounded-3xl border border-[#C9C1B1]/15 bg-[#2C3B4D] p-8 lg:col-span-8" />
      </div>
    </div>
  )
}

export default function ProfilePage() {
  const { id } = useParams()
  const { user, token, isLoading, refreshUser } = useAuth()

  const isOwnProfile = !id || Number(id) === user?.id
  const [activeTab, setActiveTab] = useState<ProfileTab>('info')
  const [isEditing, setIsEditing] = useState(false)

  const [profileUser, setProfileUser] = useState<User | null>(null)
  const [loadingProfile, setLoadingProfile] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  // Form state hồ sơ
  const [fullName, setFullName] = useState('')
  const [headline, setHeadline] = useState('')
  const [bio, setBio] = useState('')
  const [location, setLocation] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('')
  // Freelancer
  const [skills, setSkills] = useState('')
  const [hourlyRate, setHourlyRate] = useState('')
  const [isAvailable, setIsAvailable] = useState(true)
  // Client
  const [companyName, setCompanyName] = useState('')
  const [industry, setIndustry] = useState('')

  // State đổi mật khẩu qua OTP Gmail
  const [currentPassword, setCurrentPassword] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [sendingOtp, setSendingOtp] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [otpCode, setOtpCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)

  const syncFormFromUser = (target: User) => {
    setFullName(target.full_name || '')
    setHeadline(target.headline || '')
    setBio(target.bio || '')
    setLocation(target.location || '')
    setWebsiteUrl(target.website_url || '')
    setSkills(target.skills || '')
    setHourlyRate(
      target.hourly_rate !== null && target.hourly_rate !== undefined
        ? String(target.hourly_rate)
        : ''
    )
    setIsAvailable(target.is_available ?? true)
    setCompanyName(target.company_name || '')
    setIndustry(target.industry || '')
  }

  const loadProfile = async () => {
    if (!token || !user) return
    setLoadingProfile(true)
    setError(null)
    setIsEditing(false)
    try {
      const endpoint = isOwnProfile ? '/users/me' : `/users/${id}`
      const data = await apiRequest<User>(endpoint, {}, token)
      setProfileUser(data)
      if (isOwnProfile) {
        syncFormFromUser(data)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được thông tin hồ sơ')
    } finally {
      setLoadingProfile(false)
    }
  }

  useEffect(() => {
    if (token && user) {
      setActiveTab('info')
      loadProfile()
    }
  }, [token, user?.id, id])

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [resendCooldown])

  if (isLoading) {
    return (
      <MainLayout>
        <ProfileSkeleton />
      </MainLayout>
    )
  }

  if (!user || !token) {
    return <Navigate to="/login" replace />
  }

  const handleSelectTab = (tab: ProfileTab) => {
    setError(null)
    setInfo(null)
    if (tab !== 'info') {
      setIsEditing(false)
    }
    setActiveTab(tab)
  }

  const handleEnableEdit = () => {
    setError(null)
    setInfo(null)
    setIsEditing(true)
  }

  const handleCancelEdit = () => {
    const current = profileUser || user
    syncFormFromUser(current)
    setError(null)
    setInfo(null)
    setIsEditing(false)
  }

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault()
    if (!isOwnProfile || !isEditing) return
    setError(null)
    setInfo(null)
    setSaving(true)

    try {
      const payload: UserProfileUpdate = {
        full_name: fullName.trim(),
        headline: headline.trim(),
        bio: bio.trim(),
        location: location.trim(),
        website_url: websiteUrl.trim(),
      }

      if (user.role === 'freelancer') {
        payload.skills = skills.trim()
        payload.hourly_rate = hourlyRate.trim() === '' ? null : Number(hourlyRate)
        payload.is_available = isAvailable
      }

      if (user.role === 'client') {
        payload.company_name = companyName.trim()
        payload.industry = industry.trim()
      }

      const updated = await apiRequest<User>(
        '/users/me',
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        },
        token
      )
      setProfileUser(updated)
      syncFormFromUser(updated)
      await refreshUser()
      setIsEditing(false)
      setInfo('Đã cập nhật hồ sơ cá nhân thành công!')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cập nhật hồ sơ thất bại')
    } finally {
      setSaving(false)
    }
  }

  const handleRequestOtp = async () => {
    setError(null)
    setInfo(null)

    if (!currentPassword.trim()) {
      setError('Vui lòng nhập mật khẩu hiện tại trước khi gửi mã OTP.')
      return
    }

    setSendingOtp(true)
    try {
      const res = await apiRequest<{ message: string }>(
        '/users/me/password-otp',
        {
          method: 'POST',
          body: JSON.stringify({ current_password: currentPassword }),
        },
        token
      )
      setOtpSent(true)
      setResendCooldown(60)
      setInfo(res.message)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gửi mã OTP về Gmail')
    } finally {
      setSendingOtp(false)
    }
  }

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setInfo(null)

    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError('Mã OTP phải gồm đúng 6 chữ số.')
      return
    }
    if (newPassword.length < 8) {
      setError('Mật khẩu mới phải có ít nhất 8 ký tự.')
      return
    }
    if (newPassword !== confirmNewPassword) {
      setError('Xác nhận mật khẩu mới không khớp.')
      return
    }

    setChangingPassword(true)
    try {
      const res = await apiRequest<{ message: string }>(
        '/users/me/change-password',
        {
          method: 'POST',
          body: JSON.stringify({
            otp_code: otpCode.trim(),
            new_password: newPassword,
          }),
        },
        token
      )
      setInfo(res.message)
      setCurrentPassword('')
      setOtpCode('')
      setNewPassword('')
      setConfirmNewPassword('')
      setOtpSent(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đổi mật khẩu thất bại')
    } finally {
      setChangingPassword(false)
    }
  }

  const target = profileUser || user
  const isTargetClient = target.role === 'client'
  const skillTags = (target.skills || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  const initials = (target.full_name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((part) => part[0]?.toUpperCase())
    .join('')

  const fieldClass = `mt-1.5 w-full rounded-xl border px-4 py-2.5 text-sm transition-all duration-300 ease-in-out focus:outline-none ${
    isEditing
      ? 'border-[#FFB162]/60 bg-[#1B2632] text-[#EEE9DF] placeholder-[#C9C1B1]/50 focus:border-[#FFB162]'
      : 'cursor-not-allowed border-[#C9C1B1]/15 bg-[#1B2632]/55 text-[#EEE9DF]/80 placeholder-[#C9C1B1]/40'
  }`

  return (
    <MainLayout>
      <div className="space-y-8">
        {/* Banner đầu trang đồng bộ với hệ thống */}
        <section className="relative overflow-hidden rounded-3xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-7 shadow-2xl md:p-9">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-0 w-full lg:w-1/2"
          >
            <img
              src={PROFILE_BANNER_IMAGE}
              alt=""
              style={{
                WebkitMaskImage:
                  'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0.4) 40%, rgba(0,0,0,0.85) 100%)',
                maskImage:
                  'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0.4) 40%, rgba(0,0,0,0.85) 100%)',
              }}
              className="h-full w-full object-cover opacity-30 blur-[1.5px]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#2C3B4D] via-[#2C3B4D]/80 to-transparent" />
          </div>

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#FFB162]/40 bg-[#1B2632] text-xl font-extrabold text-[#FFB162] shadow-lg sm:h-20 sm:w-20 sm:text-2xl">
                {initials}
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center rounded-full border border-[#FFB162]/35 bg-[#1B2632]/85 px-3 py-0.5 text-xs font-semibold text-[#FFB162]">
                    {isTargetClient ? 'Hồ sơ Client' : 'Hồ sơ Freelancer'}
                  </span>
                  {!isTargetClient && (
                    <span
                      className={`inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold ${
                        target.is_available
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                          : 'bg-[#A35139]/25 text-[#FFB162] border border-[#A35139]/40'
                      }`}
                    >
                      {target.is_available ? '● Sẵn sàng nhận dự án' : '○ Đang bận'}
                    </span>
                  )}
                </div>

                <h1 className="text-2xl font-extrabold tracking-tight text-[#EEE9DF] sm:text-3xl">
                  {target.full_name}
                </h1>
                <p className="text-xs text-[#C9C1B1] sm:text-sm">
                  {target.headline ||
                    (isTargetClient
                      ? 'Nhà tuyển dụng & Quản lý dự án trên FreelanceHub'
                      : 'Chuyên gia Freelancer trên FreelanceHub')}
                </p>
              </div>
            </div>

            {!isOwnProfile && (
              <Link
                to="/profile"
                className="rounded-xl border border-[#FFB162] bg-[#FFB162] px-4 py-2 text-xs font-bold text-[#1B2632] transition-all duration-300 ease-in-out hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:text-[#1B2632]"
              >
                Hồ sơ của tôi →
              </Link>
            )}
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#A35139] bg-[#A35139]/25 p-4 text-xs font-medium text-[#EEE9DF] sm:text-sm"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={loadProfile}
              className="rounded-xl bg-[#FFB162] px-4 py-1.5 text-xs font-bold text-[#1B2632] transition-all duration-300 ease-in-out hover:bg-[#EEE9DF] hover:text-[#1B2632]"
            >
              Thử lại
            </button>
          </div>
        )}

        {info && (
          <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/15 p-4 text-xs font-medium text-emerald-200 sm:text-sm">
            {info}
          </div>
        )}

        {loadingProfile ? (
          <ProfileSkeleton />
        ) : (
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Cột trái: Thẻ tóm tắt hồ sơ (đảo màu khi hover) */}
            <aside className="space-y-6 lg:col-span-4">
              <div className="group rounded-3xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-7 shadow-xl transition-all duration-300 ease-in-out hover:border-[#EEE9DF] hover:bg-[#EEE9DF]">
                <h2 className="text-lg font-extrabold text-[#EEE9DF] transition-colors duration-300 ease-in-out group-hover:text-[#1B2632]">
                  Tổng quan thông tin
                </h2>

                <div className="mt-5 space-y-3.5 text-xs sm:text-sm">
                  <div className="flex items-center justify-between border-b border-[#C9C1B1]/15 pb-2.5 transition-colors duration-300 ease-in-out group-hover:border-[#2C3B4D]/20">
                    <span className="text-[#C9C1B1] group-hover:text-[#2C3B4D]">Email</span>
                    <strong className="text-[#EEE9DF] group-hover:text-[#1B2632]">
                      {target.email}
                    </strong>
                  </div>

                  <div className="flex items-center justify-between border-b border-[#C9C1B1]/15 pb-2.5 transition-colors duration-300 ease-in-out group-hover:border-[#2C3B4D]/20">
                    <span className="text-[#C9C1B1] group-hover:text-[#2C3B4D]">Khu vực</span>
                    <strong className="text-[#EEE9DF] group-hover:text-[#1B2632]">
                      {target.location || 'Chưa cập nhật'}
                    </strong>
                  </div>

                  {isTargetClient ? (
                    <>
                      <div className="flex items-center justify-between border-b border-[#C9C1B1]/15 pb-2.5 transition-colors duration-300 ease-in-out group-hover:border-[#2C3B4D]/20">
                        <span className="text-[#C9C1B1] group-hover:text-[#2C3B4D]">Công ty</span>
                        <strong className="text-[#FFB162] group-hover:text-[#A35139]">
                          {target.company_name || 'Cá nhân / Chưa cập nhật'}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between border-b border-[#C9C1B1]/15 pb-2.5 transition-colors duration-300 ease-in-out group-hover:border-[#2C3B4D]/20">
                        <span className="text-[#C9C1B1] group-hover:text-[#2C3B4D]">Lĩnh vực</span>
                        <strong className="text-[#EEE9DF] group-hover:text-[#1B2632]">
                          {target.industry || 'Chưa cập nhật'}
                        </strong>
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center justify-between border-b border-[#C9C1B1]/15 pb-2.5 transition-colors duration-300 ease-in-out group-hover:border-[#2C3B4D]/20">
                      <span className="text-[#C9C1B1] group-hover:text-[#2C3B4D]">
                        Mức giá tham khảo
                      </span>
                      <strong className="text-[#FFB162] group-hover:text-[#A35139]">
                        {target.hourly_rate
                          ? `${Number(target.hourly_rate).toLocaleString()} / giờ`
                          : 'Thỏa thuận'}
                      </strong>
                    </div>
                  )}

                  {target.website_url && (
                    <div className="pt-1">
                      <a
                        href={target.website_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block font-bold text-[#FFB162] underline transition-colors duration-300 ease-in-out group-hover:text-[#A35139]"
                      >
                        Xem Website / Portfolio ↗
                      </a>
                    </div>
                  )}
                </div>

                {!isTargetClient && skillTags.length > 0 && (
                  <div className="mt-6">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#C9C1B1] group-hover:text-[#2C3B4D]">
                      Kỹ năng chuyên môn
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {skillTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-lg border border-[#FFB162]/35 bg-[#1B2632] px-2.5 py-1 text-xs font-semibold text-[#FFB162]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </aside>

            {/* Cột phải: Danh sách options bên trên + Nội dung option bên dưới */}
            <section className="space-y-6 lg:col-span-8">
              {!isOwnProfile ? (
                <div className="rounded-3xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-7 shadow-xl md:p-9">
                  <h2 className="text-xl font-extrabold text-[#EEE9DF]">Giới thiệu chi tiết</h2>
                  <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[#C9C1B1]">
                    {target.bio || 'Người dùng này chưa thêm phần giới thiệu chi tiết.'}
                  </p>
                </div>
              ) : (
                <>
                  {/* Thanh danh sách options (Thông tin user / Đổi mật khẩu OTP) */}
                  <div className="rounded-2xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-2 shadow-lg">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => handleSelectTab('info')}
                        className={`flex items-center justify-between rounded-xl px-4 py-3 text-left text-xs font-bold transition-all duration-300 ease-in-out sm:text-sm ${
                          activeTab === 'info'
                            ? 'bg-[#FFB162] text-[#1B2632] shadow-md'
                            : 'bg-[#1B2632]/50 text-[#EEE9DF] hover:bg-[#1B2632]'
                        }`}
                      >
                        <span>01. Thông tin {isTargetClient ? 'Client' : 'Freelancer'}</span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] ${
                            activeTab === 'info'
                              ? 'bg-[#1B2632]/15 text-[#1B2632]'
                              : 'bg-[#2C3B4D] text-[#C9C1B1]'
                          }`}
                        >
                          {isEditing ? 'Đang mở khóa' : 'Đang khóa'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSelectTab('password')}
                        className={`flex items-center justify-between rounded-xl px-4 py-3 text-left text-xs font-bold transition-all duration-300 ease-in-out sm:text-sm ${
                          activeTab === 'password'
                            ? 'bg-[#FFB162] text-[#1B2632] shadow-md'
                            : 'bg-[#1B2632]/50 text-[#EEE9DF] hover:bg-[#1B2632]'
                        }`}
                      >
                        <span>02. Đổi mật khẩu (OTP Gmail)</span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] ${
                            activeTab === 'password'
                              ? 'bg-[#1B2632]/15 text-[#1B2632]'
                              : 'bg-[#2C3B4D] text-[#FFB162]'
                          }`}
                        >
                          Bảo mật
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Option 1: Thông tin user (Mặc định disable, bấm Chỉnh sửa mới enable) */}
                  {activeTab === 'info' && (
                    <form
                      onSubmit={handleSaveProfile}
                      className="space-y-5 rounded-3xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-7 shadow-xl md:p-9"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C9C1B1]/15 pb-4">
                        <div>
                          <h2 className="text-xl font-extrabold text-[#EEE9DF]">
                            Thông tin hồ sơ {isTargetClient ? 'Client' : 'Freelancer'}
                          </h2>
                          <p className="mt-1 text-xs text-[#C9C1B1]">
                            {isEditing
                              ? 'Các trường đang mở khóa để bạn cập nhật. Nhớ bấm Lưu thay đổi hồ sơ.'
                              : 'Các trường đang bị khóa để bảo vệ dữ liệu. Bấm "Chỉnh sửa thông tin" để mở khóa.'}
                          </p>
                        </div>

                        {!isEditing ? (
                          <button
                            type="button"
                            onClick={handleEnableEdit}
                            className="rounded-xl border border-[#FFB162] bg-[#FFB162] px-4 py-2 text-xs font-bold text-[#1B2632] transition-all duration-300 ease-in-out hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:text-[#1B2632]"
                          >
                            Chỉnh sửa thông tin
                          </button>
                        ) : (
                          <span className="rounded-full border border-[#FFB162]/40 bg-[#FFB162]/15 px-3 py-1 text-xs font-semibold text-[#FFB162]">
                            Chế độ chỉnh sửa
                          </span>
                        )}
                      </div>

                      <div className="grid gap-4 md:grid-cols-2">
                        <div>
                          <label className="block text-xs font-semibold uppercase tracking-wider text-[#C9C1B1]">
                            Họ và tên
                          </label>
                          <input
                            type="text"
                            disabled={!isEditing}
                            required
                            minLength={2}
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className={fieldClass}
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold uppercase tracking-wider text-[#C9C1B1]">
                            Chức danh / Tiêu đề ngắn
                          </label>
                          <input
                            type="text"
                            disabled={!isEditing}
                            value={headline}
                            onChange={(e) => setHeadline(e.target.value)}
                            placeholder={
                              isTargetClient
                                ? 'VD: Product Manager tại Công ty ABC'
                                : 'VD: Fullstack Developer (React & FastAPI)'
                            }
                            className={fieldClass}
                          />
                        </div>
                      </div>

                      {/* Trường chuyên biệt theo vai trò */}
                      {isTargetClient ? (
                        <div className="grid gap-4 md:grid-cols-2">
                          <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-[#C9C1B1]">
                              Tên công ty / Tổ chức
                            </label>
                            <input
                              type="text"
                              disabled={!isEditing}
                              value={companyName}
                              onChange={(e) => setCompanyName(e.target.value)}
                              placeholder="VD: Công ty Công nghệ XYZ"
                              className={fieldClass}
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-[#C9C1B1]">
                              Lĩnh vực hoạt động
                            </label>
                            <input
                              type="text"
                              disabled={!isEditing}
                              value={industry}
                              onChange={(e) => setIndustry(e.target.value)}
                              placeholder="VD: Thương mại điện tử, Fintech, EdTech..."
                              className={fieldClass}
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="grid gap-4 md:grid-cols-2">
                          <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-[#C9C1B1]">
                              Kỹ năng (phân tách bằng dấu phẩy)
                            </label>
                            <input
                              type="text"
                              disabled={!isEditing}
                              value={skills}
                              onChange={(e) => setSkills(e.target.value)}
                              placeholder="React, TypeScript, FastAPI, PostgreSQL"
                              className={fieldClass}
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-[#C9C1B1]">
                              Mức giá theo giờ (tùy chọn)
                            </label>
                            <input
                              type="number"
                              disabled={!isEditing}
                              min={0}
                              step="any"
                              value={hourlyRate}
                              onChange={(e) => setHourlyRate(e.target.value)}
                              placeholder="VD: 25"
                              className={fieldClass}
                            />
                          </div>
                        </div>
                      )}

                      <div className="grid gap-4 md:grid-cols-2">
                        <div>
                          <label className="block text-xs font-semibold uppercase tracking-wider text-[#C9C1B1]">
                            Địa điểm / Thành phố
                          </label>
                          <input
                            type="text"
                            disabled={!isEditing}
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            placeholder="VD: Đà Nẵng, Việt Nam"
                            className={fieldClass}
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold uppercase tracking-wider text-[#C9C1B1]">
                            Website / Portfolio / LinkedIn
                          </label>
                          <input
                            type="url"
                            disabled={!isEditing}
                            value={websiteUrl}
                            onChange={(e) => setWebsiteUrl(e.target.value)}
                            placeholder="https://portfolio-cua-ban.com"
                            className={fieldClass}
                          />
                        </div>
                      </div>

                      {!isTargetClient && (
                        <div>
                          <label
                            className={`inline-flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-all duration-300 ease-in-out ${
                              isEditing
                                ? 'cursor-pointer border-[#FFB162]/50 bg-[#1B2632] text-[#EEE9DF] hover:border-[#FFB162]'
                                : 'cursor-not-allowed border-[#C9C1B1]/15 bg-[#1B2632]/50 text-[#EEE9DF]/70'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={!isEditing}
                              checked={isAvailable}
                              onChange={(e) => setIsAvailable(e.target.checked)}
                              className="h-4 w-4 rounded accent-[#FFB162] disabled:cursor-not-allowed"
                            />
                            Đang sẵn sàng nhận dự án mới
                          </label>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-[#C9C1B1]">
                          Giới thiệu bản thân / Kinh nghiệm
                        </label>
                        <textarea
                          rows={4}
                          disabled={!isEditing}
                          value={bio}
                          onChange={(e) => setBio(e.target.value)}
                          placeholder={
                            isTargetClient
                              ? 'Mô tả về doanh nghiệp, phong cách làm việc và loại dự án bạn thường triển khai...'
                              : 'Tóm tắt kinh nghiệm làm việc, các dự án tiêu biểu và thế mạnh chuyên môn của bạn...'
                          }
                          className={fieldClass}
                        />
                      </div>

                      {isEditing && (
                        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#C9C1B1]/15 pt-4">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={handleCancelEdit}
                            className="rounded-xl border border-[#C9C1B1]/30 bg-[#1B2632]/70 px-5 py-2.5 text-sm font-semibold text-[#EEE9DF] transition-all duration-300 ease-in-out hover:border-[#EEE9DF] hover:bg-[#1B2632] disabled:opacity-60"
                          >
                            Hủy
                          </button>
                          <button
                            type="submit"
                            disabled={saving}
                            className="rounded-xl border border-[#FFB162] bg-[#FFB162] px-6 py-2.5 text-sm font-bold text-[#1B2632] shadow-md transition-all duration-300 ease-in-out hover:-translate-y-0.5 hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:text-[#1B2632] hover:shadow-xl disabled:opacity-60"
                          >
                            {saving ? 'Đang lưu hồ sơ...' : 'Lưu thay đổi hồ sơ'}
                          </button>
                        </div>
                      )}
                    </form>
                  )}

                  {/* Option 2: Đổi mật khẩu qua OTP gửi về Gmail */}
                  {activeTab === 'password' && (
                    <div className="space-y-6 rounded-3xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-7 shadow-xl md:p-9">
                      <div className="border-b border-[#C9C1B1]/15 pb-4">
                        <h2 className="text-xl font-extrabold text-[#EEE9DF]">
                          Đổi mật khẩu qua mã OTP Gmail
                        </h2>
                        <p className="mt-1 text-xs text-[#C9C1B1]">
                          Mã xác thực OTP 6 số sẽ được gửi tới địa chỉ Gmail{' '}
                          <span className="font-semibold text-[#FFB162]">{target.email}</span>{' '}
                          (hiệu lực 5 phút).
                        </p>
                      </div>

                      {/* Bước 1: Xác nhận mật khẩu cũ & gửi OTP */}
                      <div className="grid gap-4 md:grid-cols-12 md:items-end">
                        <div className="md:col-span-7">
                          <label className="block text-xs font-semibold uppercase tracking-wider text-[#C9C1B1]">
                            Bước 1: Mật khẩu hiện tại
                          </label>
                          <input
                            type="password"
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            placeholder="Nhập mật khẩu hiện tại"
                            className="mt-1.5 w-full rounded-xl border border-[#C9C1B1]/25 bg-[#1B2632] px-4 py-2.5 text-sm text-[#EEE9DF] placeholder-[#C9C1B1]/50 transition-all duration-300 ease-in-out focus:border-[#FFB162] focus:outline-none"
                          />
                        </div>

                        <div className="md:col-span-5">
                          <button
                            type="button"
                            disabled={sendingOtp || resendCooldown > 0}
                            onClick={handleRequestOtp}
                            className="w-full rounded-xl border border-[#FFB162] bg-[#1B2632] px-4 py-2.5 text-xs font-bold text-[#FFB162] transition-all duration-300 ease-in-out hover:border-[#EEE9DF] hover:bg-[#FFB162] hover:text-[#1B2632] disabled:cursor-not-allowed disabled:opacity-55 sm:text-sm"
                          >
                            {sendingOtp
                              ? 'Đang gửi OTP...'
                              : resendCooldown > 0
                                ? `Gửi lại sau ${resendCooldown}s`
                                : otpSent
                                  ? 'Gửi lại mã OTP'
                                  : 'Gửi mã OTP về Gmail'}
                          </button>
                        </div>
                      </div>

                      {/* Bước 2: Nhập OTP 6 số & mật khẩu mới */}
                      {otpSent && (
                        <form
                          onSubmit={handleChangePassword}
                          className="space-y-4 border-t border-[#C9C1B1]/15 pt-5"
                        >
                          <div className="grid gap-4 md:grid-cols-3">
                            <div>
                              <label className="block text-xs font-semibold uppercase tracking-wider text-[#C9C1B1]">
                                Mã OTP (6 chữ số)
                              </label>
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                required
                                value={otpCode}
                                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                                placeholder="000000"
                                className="mt-1.5 w-full rounded-xl border border-[#FFB162]/60 bg-[#1B2632] px-4 py-2.5 text-center text-base font-extrabold tracking-[0.35em] text-[#FFB162] placeholder-[#C9C1B1]/35 transition-all duration-300 ease-in-out focus:border-[#FFB162] focus:outline-none"
                              />
                            </div>

                            <div>
                              <label className="block text-xs font-semibold uppercase tracking-wider text-[#C9C1B1]">
                                Mật khẩu mới (≥ 8 ký tự)
                              </label>
                              <input
                                type="password"
                                minLength={8}
                                required
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                placeholder="Nhập mật khẩu mới"
                                className="mt-1.5 w-full rounded-xl border border-[#C9C1B1]/25 bg-[#1B2632] px-4 py-2.5 text-sm text-[#EEE9DF] placeholder-[#C9C1B1]/50 transition-all duration-300 ease-in-out focus:border-[#FFB162] focus:outline-none"
                              />
                            </div>

                            <div>
                              <label className="block text-xs font-semibold uppercase tracking-wider text-[#C9C1B1]">
                                Xác nhận mật khẩu mới
                              </label>
                              <input
                                type="password"
                                minLength={8}
                                required
                                value={confirmNewPassword}
                                onChange={(e) => setConfirmNewPassword(e.target.value)}
                                placeholder="Nhập lại mật khẩu mới"
                                className="mt-1.5 w-full rounded-xl border border-[#C9C1B1]/25 bg-[#1B2632] px-4 py-2.5 text-sm text-[#EEE9DF] placeholder-[#C9C1B1]/50 transition-all duration-300 ease-in-out focus:border-[#FFB162] focus:outline-none"
                              />
                            </div>
                          </div>

                          <div className="pt-2">
                            <button
                              type="submit"
                              disabled={changingPassword}
                              className="rounded-xl border border-[#FFB162] bg-[#FFB162] px-6 py-3 text-sm font-bold text-[#1B2632] shadow-md transition-all duration-300 ease-in-out hover:-translate-y-0.5 hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:text-[#1B2632] hover:shadow-xl disabled:opacity-60"
                            >
                              {changingPassword ? 'Đang cập nhật mật khẩu...' : 'Xác nhận đổi mật khẩu'}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </MainLayout>
  )
}