import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiRequest } from '../api/client'
import StatusBadge from '../components/StatusBadge'
import { useAuth } from '../context/AuthContext'
import MainLayout from '../layouts/MainLayout'
import type { Contract, Project } from '../types/marketplace'
import FriendActionButtons from '../components/FriendActionButtons'

const PROFILE_BANNER_IMAGE =
  'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1400&q=60'

type ProfileTab = 'overview' | 'work' | 'security'

interface UserProfileData {
  id: number
  email: string
  full_name: string
  role: 'client' | 'freelancer' | string
  headline?: string | null
  bio?: string | null
  location?: string | null
  website_url?: string | null
  avatar_url?: string | null
  education?: string | null
  experience?: string | null
  skills?: string | null
  hourly_rate?: number | null
  is_available?: boolean | null
  company_name?: string | null
  industry?: string | null
}

function getInitials(name?: string) {
  if (!name) return 'U'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase()
}

function formatMonthKey(dateStr?: string) {
  const d = dateStr ? new Date(dateStr) : new Date()
  if (Number.isNaN(d.getTime())) return 'Hiện tại'
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(-2)}`
}

function ProfileSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-44 rounded-3xl border border-[#C9C1B1]/15 bg-[#2C3B4D] p-8" />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="h-80 rounded-3xl border border-[#C9C1B1]/15 bg-[#2C3B4D] p-6 lg:col-span-4" />
        <div className="h-80 rounded-3xl border border-[#C9C1B1]/15 bg-[#2C3B4D] p-6 lg:col-span-8" />
      </div>
    </div>
  )
}

export default function ProfilePage() {
  const { id } = useParams()
  const { user: currentUser, token, isLoading: authLoading } = useAuth()
  const securityCardRef = useRef<HTMLDivElement | null>(null)

  const parsedId = id ? Number(id) : null
  const targetUserId = parsedId && !Number.isNaN(parsedId) ? parsedId : currentUser?.id
  const isOwner = Boolean(
    currentUser && token && (!id || (parsedId !== null && parsedId === currentUser.id))
  )

  const [activeTab, setActiveTab] = useState<ProfileTab>('overview')
  const [profile, setProfile] = useState<UserProfileData | null>(null)
  const [loadingProfile, setLoadingProfile] = useState(true)
  const [isEditing, setIsEditing] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)

  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  // Form chỉnh sửa hồ sơ
  const [fullName, setFullName] = useState('')
  const [headline, setHeadline] = useState('')
  const [bio, setBio] = useState('')
  const [location, setLocation] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [education, setEducation] = useState('')
  const [experience, setExperience] = useState('')
  const [skills, setSkills] = useState('')
  const [hourlyRate, setHourlyRate] = useState('')
  const [isAvailable, setIsAvailable] = useState(true)
  const [companyName, setCompanyName] = useState('')
  const [industry, setIndustry] = useState('')

  // Dữ liệu công việc đã nhận / đã giao cho mini-page công việc & biểu đồ đường
  const [postedProjects, setPostedProjects] = useState<Project[]>([])
  const [contracts, setContracts] = useState<Contract[]>([])
  const [loadingWork, setLoadingWork] = useState(false)

  // State đổi mật khẩu OTP Gmail (2 bước)
  const [currentPassword, setCurrentPassword] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [sendingOtp, setSendingOtp] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)
  const [countdown, setCountdown] = useState(0)

  const syncFormFromProfile = (data: UserProfileData) => {
    setFullName(data.full_name || '')
    setHeadline(data.headline || '')
    setBio(data.bio || '')
    setLocation(data.location || '')
    setWebsiteUrl(data.website_url || '')
    setEducation(data.education || '')
    setExperience(data.experience || '')
    setSkills(data.skills || '')
    setHourlyRate(data.hourly_rate != null ? String(data.hourly_rate) : '')
    setIsAvailable(data.is_available ?? true)
    setCompanyName(data.company_name || '')
    setIndustry(data.industry || '')
  }

  useEffect(() => {
    const loadProfile = async () => {
      setLoadingProfile(true)
      setError(null)
      try {
        let data: UserProfileData
        if (isOwner && token) {
          data = await apiRequest<UserProfileData>('/users/me', {}, token)
        } else if (targetUserId) {
          data = await apiRequest<UserProfileData>(
            `/users/${targetUserId}`,
            {},
            token || undefined
          )
        } else if (currentUser) {
          data = currentUser as unknown as UserProfileData
        } else {
          throw new Error('Không tìm thấy thông tin hồ sơ người dùng.')
        }
        setProfile(data)
        syncFormFromProfile(data)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Không tải được hồ sơ')
      } finally {
        setLoadingProfile(false)
      }
    }

    if (!authLoading) {
      loadProfile()
    }
  }, [authLoading, isOwner, targetUserId, token, currentUser?.id])

  useEffect(() => {
    const loadWorkHistory = async () => {
      if (!token || !profile) return
      setLoadingWork(true)
      try {
        const [projList, contractList] = await Promise.allSettled([
          apiRequest<Project[]>('/projects', {}, token),
          apiRequest<Contract[]>('/contracts', {}, token),
        ])

        if (projList.status === 'fulfilled') {
          setPostedProjects(projList.value.filter((p) => p.client_id === profile.id))
        }
        if (contractList.status === 'fulfilled') {
          setContracts(
            contractList.value.filter(
              (c) => c.client_id === profile.id || c.freelancer_id === profile.id
            )
          )
        }
      } finally {
        setLoadingWork(false)
      }
    }

    loadWorkHistory()
  }, [token, profile?.id])

  useEffect(() => {
    if (countdown <= 0) return
    const timer = window.setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [countdown])

  useEffect(() => {
    setIsEditing(false)
    if (!isOwner && activeTab === 'security') {
      setActiveTab('overview')
    }
  }, [isOwner, targetUserId, activeTab])

  // Dữ liệu biểu đồ đường: Thời gian x Jobs đã nhận / Jobs đã giao (không đếm trùng)
  const chartSeries = useMemo(() => {
    const bucketMap = new Map<
      string,
      { label: string; assignedJobs: number; receivedJobs: number }
    >()

    const ensureBucket = (key: string) => {
      if (!bucketMap.has(key)) {
        bucketMap.set(key, { label: key, assignedJobs: 0, receivedJobs: 0 })
      }
      return bucketMap.get(key)!
    }

    const postedProjectIds = new Set<number>()
    for (const proj of postedProjects) {
      postedProjectIds.add(proj.id)
      const key = formatMonthKey(proj.created_at)
      ensureBucket(key).assignedJobs += 1
    }

    for (const ct of contracts) {
      const key = formatMonthKey(ct.started_at)
      if (profile && ct.client_id === profile.id && !postedProjectIds.has(ct.project_id)) {
        ensureBucket(key).assignedJobs += 1
      }
      if (profile && ct.freelancer_id === profile.id) {
        ensureBucket(key).receivedJobs += 1
      }
    }

    const rows = Array.from(bucketMap.values())
    if (rows.length === 0) {
      return [
        {
          label: 'Hiện tại',
          assignedJobs: postedProjects.length,
          receivedJobs: contracts.filter((c) => c.freelancer_id === profile?.id).length,
        },
      ]
    }
    return rows.slice(-6)
  }, [postedProjects, contracts, profile?.id])

  // Toàn bộ hooks useMemo nằm trước mọi early return
  const chartGeometry = useMemo(() => {
    const svgW = 640
    const svgH = 210
    const padX = 44
    const padTop = 20
    const padBot = 32
    const innerW = svgW - padX * 2
    const innerH = svgH - padTop - padBot
    const maxVal = Math.max(
      1,
      ...chartSeries.flatMap((d) => [d.assignedJobs, d.receivedJobs])
    )

    const toCoord = (idx: number, val: number) => {
      const x =
        chartSeries.length === 1
          ? padX + innerW / 2
          : padX + (idx / (chartSeries.length - 1)) * innerW
      const y = padTop + innerH - (val / maxVal) * innerH
      return { x, y }
    }

    const buildPath = (pick: (item: (typeof chartSeries)[number]) => number) => {
      if (chartSeries.length === 0) return ''
      if (chartSeries.length === 1) {
        const p = toCoord(0, pick(chartSeries[0]))
        return `M ${(p.x - 36).toFixed(1)} ${p.y.toFixed(1)} L ${(p.x + 36).toFixed(1)} ${p.y.toFixed(1)}`
      }
      return chartSeries
        .map((d, i) => {
          const { x, y } = toCoord(i, pick(d))
          return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
        })
        .join(' ')
    }

    return {
      svgW,
      svgH,
      padX,
      padTop,
      innerW,
      innerH,
      maxVal,
      toCoord,
      assignedLine: buildPath((d) => d.assignedJobs),
      receivedLine: buildPath((d) => d.receivedJobs),
    }
  }, [chartSeries])

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault()
    if (!isOwner || !token || !profile) return
    setError(null)
    setInfo(null)
    setSavingProfile(true)

    try {
      const payload: Record<string, unknown> = {
        full_name: fullName.trim(),
        headline: headline.trim(),
        bio: bio.trim(),
        location: location.trim(),
        website_url: websiteUrl.trim(),
        education: education.trim(),
        experience: experience.trim(),
      }

      if (profile.role === 'freelancer') {
        payload.skills = skills.trim()
        payload.hourly_rate = hourlyRate ? Number(hourlyRate) : null
        payload.is_available = isAvailable
      } else {
        payload.company_name = companyName.trim()
        payload.industry = industry.trim()
      }

      const updated = await apiRequest<UserProfileData>(
        '/users/me',
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        },
        token
      )
      setProfile(updated)
      syncFormFromProfile(updated)
      setIsEditing(false)
      setInfo('Đã cập nhật thông tin hồ sơ thành công!')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cập nhật hồ sơ thất bại')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleCancelEdit = () => {
    if (profile) syncFormFromProfile(profile)
    setIsEditing(false)
    setError(null)
  }

  const handleSendOtp = async () => {
    if (!isOwner || !token) return
    if (!currentPassword.trim()) {
      setError('Vui lòng nhập mật khẩu hiện tại trước khi gửi mã OTP.')
      return
    }
    setError(null)
    setInfo(null)
    setSendingOtp(true)
    try {
      await apiRequest(
        '/users/me/password-otp',
        {
          method: 'POST',
          body: JSON.stringify({ current_password: currentPassword }),
        },
        token
      )
      setOtpSent(true)
      setCountdown(60)
      setInfo('Mã OTP 6 số đã được gửi về Gmail của bạn. Vui lòng kiểm tra hộp thư.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gửi mã OTP qua Gmail')
    } finally {
      setSendingOtp(false)
    }
  }

  const handleConfirmChangePassword = async (e: FormEvent) => {
    e.preventDefault()
    if (!isOwner || !token) return
    setError(null)
    setInfo(null)

    if (newPassword.length < 6) {
      setError('Mật khẩu mới cần ít nhất 6 ký tự.')
      return
    }
    if (newPassword !== confirmNewPassword) {
      setError('Mật khẩu xác nhận không khớp.')
      return
    }

    setChangingPassword(true)
    try {
      await apiRequest(
        '/users/me/change-password',
        {
          method: 'POST',
          body: JSON.stringify({
            current_password: currentPassword,
            otp_code: otpCode.trim(),
            new_password: newPassword,
          }),
        },
        token
      )
      setCurrentPassword('')
      setOtpCode('')
      setNewPassword('')
      setConfirmNewPassword('')
      setOtpSent(false)
      setCountdown(0)
      setInfo('Đổi mật khẩu thành công!')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đổi mật khẩu thất bại')
    } finally {
      setChangingPassword(false)
    }
  }

  const scrollToSecurity = () => {
    setActiveTab('security')
    window.setTimeout(() => {
      securityCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 60)
  }

  if (authLoading || loadingProfile) {
    return (
      <MainLayout>
        <ProfileSkeleton />
      </MainLayout>
    )
  }

  if (!profile) {
    return (
      <MainLayout>
        <div className="rounded-3xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-8 text-center">
          <p className="text-base font-bold text-[#EEE9DF]">Không tìm thấy hồ sơ người dùng.</p>
          <Link
            to="/projects"
            className="mt-4 inline-block rounded-xl bg-[#FFB162] px-5 py-2.5 text-xs font-bold text-[#1B2632]"
          >
            Quay lại danh sách dự án
          </Link>
        </div>
      </MainLayout>
    )
  }

  const isFreelancer = profile.role === 'freelancer'
  const initials = getInitials(profile.full_name)
  const {
    svgW,
    svgH,
    padX,
    padTop,
    innerW,
    innerH,
    maxVal,
    toCoord,
    assignedLine,
    receivedLine,
  } = chartGeometry

  return (
    <MainLayout>
      <div className="space-y-8">
        {/* Banner trên cùng */}
        <section className="relative overflow-hidden rounded-3xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-6 shadow-2xl md:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-0 w-full lg:w-1/2"
          >
            <img
              src={PROFILE_BANNER_IMAGE}
              alt=""
              style={{
                WebkitMaskImage:
                  'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0.45) 45%, rgba(0,0,0,0.9) 100%)',
                maskImage:
                  'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0.45) 45%, rgba(0,0,0,0.9) 100%)',
              }}
              className="h-full w-full object-cover opacity-35 blur-[1.5px]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#2C3B4D] via-[#2C3B4D]/85 to-transparent" />
          </div>

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
            <div className="flex flex-wrap items-center gap-5">
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.full_name}
                  className="h-20 w-20 shrink-0 rounded-2xl border-2 border-[#EEE9DF] object-cover shadow-lg sm:h-24 sm:w-24"
                />
              ) : (
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-2 border-[#EEE9DF] bg-[#1B2632] text-2xl font-extrabold text-[#FFB162] shadow-lg sm:h-24 sm:w-24 sm:text-3xl">
                  {initials}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-extrabold tracking-tight text-[#EEE9DF] sm:text-3xl">
                    {profile.full_name}
                  </h1>
                  <span className="rounded-full border border-[#FFB162]/50 bg-[#1B2632]/90 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-[#FFB162]">
                    {isFreelancer ? 'Freelancer' : 'Client'}
                  </span>
                  {!isOwner && (
                    <span className="rounded-full border border-[#C9C1B1]/30 bg-[#1B2632]/80 px-2.5 py-0.5 text-[11px] text-[#C9C1B1]">
                      Chế độ xem hồ sơ
                    </span>
                  )}
                </div>

                <p className="max-w-2xl text-xs text-[#C9C1B1] sm:text-sm">
                  {profile.headline ||
                    (isFreelancer
                      ? 'Thành viên Freelancer trên FreelanceHub'
                      : 'Nhà tuyển dụng / Client trên FreelanceHub')}
                </p>
              </div>

              {!isOwner && profile?.id && (
                <FriendActionButtons
                  targetUserId={profile.id}
                  targetUserName={profile.full_name}
                />
              )}
            </div>

            {isOwner && (
              <div className="flex flex-wrap items-center gap-2.5">
                {!isEditing && activeTab === 'overview' && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditing(true)
                      setError(null)
                      setInfo(null)
                    }}
                    className="rounded-xl border border-[#FFB162] bg-[#FFB162] px-4 py-2.5 text-xs font-bold text-[#1B2632] transition-all duration-200 hover:bg-[#EEE9DF]"
                  >
                    Chỉnh sửa hồ sơ
                  </button>
                )}
                <button
                  type="button"
                  onClick={scrollToSecurity}
                  className="rounded-xl border border-[#C9C1B1]/30 bg-[#1B2632]/90 px-4 py-2.5 text-xs font-semibold text-[#EEE9DF] transition-all duration-200 hover:border-[#FFB162] hover:text-[#FFB162]"
                >
                  Đổi mật khẩu OTP
                </button>
              </div>
            )}
          </div>

          <div className="relative z-10 mt-6 flex flex-wrap gap-2 border-t border-[#C9C1B1]/15 pt-4">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                activeTab === 'overview'
                  ? 'bg-[#FFB162] text-[#1B2632]'
                  : 'bg-[#1B2632]/80 text-[#C9C1B1] hover:text-[#EEE9DF]'
              }`}
            >
              Tổng quan &amp; Hồ sơ
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('work')}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                activeTab === 'work'
                  ? 'bg-[#FFB162] text-[#1B2632]'
                  : 'bg-[#1B2632]/80 text-[#C9C1B1] hover:text-[#EEE9DF]'
              }`}
            >
              Lịch sử công việc ({postedProjects.length + contracts.length})
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={() => setActiveTab('security')}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                  activeTab === 'security'
                    ? 'bg-[#FFB162] text-[#1B2632]'
                    : 'bg-[#1B2632]/80 text-[#C9C1B1] hover:text-[#EEE9DF]'
                }`}
              >
                Bảo mật &amp; OTP Gmail
              </button>
            )}
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-[#A35139] bg-[#A35139]/25 p-4 text-xs font-medium text-[#EEE9DF] sm:text-sm"
          >
            {error}
          </div>
        )}

        {info && (
          <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/15 p-4 text-xs font-medium text-emerald-200 sm:text-sm">
            {info}
          </div>
        )}

        {/* Mini-page 1: Tổng quan & Hồ sơ */}
        {activeTab === 'overview' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <aside className="space-y-5 rounded-3xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-6 shadow-xl lg:col-span-4">
              <div className="flex items-center justify-between border-b border-[#C9C1B1]/15 pb-3.5">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#EEE9DF]">
                  Tóm tắt hồ sơ
                </h2>
                {isFreelancer ? (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      (isEditing ? isAvailable : profile.is_available)
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-[#1B2632] text-[#C9C1B1]'
                    }`}
                  >
                    {(isEditing ? isAvailable : profile.is_available)
                      ? 'Sẵn sàng nhận job'
                      : 'Tạm bận'}
                  </span>
                ) : (
                  <span className="rounded-full bg-[#1B2632] px-2.5 py-0.5 text-[11px] font-semibold text-[#FFB162]">
                    {profile.industry || 'Doanh nghiệp / Client'}
                  </span>
                )}
              </div>

              <div className="space-y-4 text-xs sm:text-sm">
                <div>
                  <span className="block text-[11px] uppercase tracking-wider text-[#C9C1B1]">
                    Địa điểm
                  </span>
                  {isEditing && isOwner ? (
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="VD: Đà Nẵng, Việt Nam"
                      className="mt-1 w-full rounded-xl border border-[#FFB162] bg-[#1B2632] px-3.5 py-2 text-xs text-[#EEE9DF] ring-2 ring-[#FFB162]/35 focus:outline-none"
                    />
                  ) : (
                    <p className="mt-0.5 font-medium text-[#EEE9DF]">
                      {profile.location || 'Chưa cập nhật'}
                    </p>
                  )}
                </div>

                <div>
                  <span className="block text-[11px] uppercase tracking-wider text-[#C9C1B1]">
                    Liên kết / Portfolio
                  </span>
                  {isEditing && isOwner ? (
                    <input
                      type="text"
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                      placeholder="https://..."
                      className="mt-1 w-full rounded-xl border border-[#FFB162] bg-[#1B2632] px-3.5 py-2 text-xs text-[#EEE9DF] ring-2 ring-[#FFB162]/35 focus:outline-none"
                    />
                  ) : profile.website_url ? (
                    <a
                      href={profile.website_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-0.5 inline-block break-all font-medium text-[#FFB162] hover:underline"
                    >
                      {profile.website_url}
                    </a>
                  ) : (
                    <p className="mt-0.5 text-[#C9C1B1]">Chưa có liên kết</p>
                  )}
                </div>

                {isFreelancer && isEditing && isOwner && (
                  <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[#FFB162]/40 bg-[#1B2632]/80 px-3.5 py-2.5 text-xs">
                    <span className="font-semibold text-[#EEE9DF]">Trạng thái sẵn sàng nhận job</span>
                    <input
                      type="checkbox"
                      checked={isAvailable}
                      onChange={(e) => setIsAvailable(e.target.checked)}
                      className="h-4 w-4 accent-[#FFB162]"
                    />
                  </label>
                )}

                <div className="grid grid-cols-2 gap-3 border-t border-[#C9C1B1]/15 pt-3.5">
                  <div className="rounded-2xl bg-[#1B2632]/80 p-3">
                    <p className="text-[11px] text-[#C9C1B1]">Bài đã đăng</p>
                    <p className="mt-0.5 text-lg font-extrabold text-[#FFB162]">
                      {postedProjects.length}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#1B2632]/80 p-3">
                    <p className="text-[11px] text-[#C9C1B1]">Hợp đồng</p>
                    <p className="mt-0.5 text-lg font-extrabold text-[#EEE9DF]">
                      {contracts.length}
                    </p>
                  </div>
                </div>
              </div>
            </aside>

            <form
              onSubmit={handleSaveProfile}
              className="space-y-6 rounded-3xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-6 shadow-xl md:p-8 lg:col-span-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C9C1B1]/15 pb-4">
                <div>
                  <h2 className="text-base font-extrabold text-[#EEE9DF] sm:text-lg">
                    Thông tin chi tiết &amp; Giới thiệu
                  </h2>
                  <p className="text-xs text-[#C9C1B1]">
                    {isEditing && isOwner
                      ? 'Đang chỉnh sửa: các ô có viền nổi bật là vùng nhập liệu.'
                      : 'Tổng quan năng lực, giới thiệu và thông tin chuyên môn.'}
                  </p>
                </div>

                {isEditing && isOwner && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="rounded-xl border border-[#C9C1B1]/35 bg-[#1B2632] px-4 py-2 text-xs font-bold text-[#EEE9DF] hover:border-[#EEE9DF]"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="rounded-xl border border-[#FFB162] bg-[#FFB162] px-4 py-2 text-xs font-bold text-[#1B2632] hover:bg-[#EEE9DF] disabled:opacity-60"
                    >
                      {savingProfile ? 'Đang lưu...' : 'Lưu thay đổi'}
                    </button>
                  </div>
                )}
              </div>

              {isEditing && isOwner && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#C9C1B1]">Họ và tên</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#FFB162] bg-[#1B2632] px-3.5 py-2.5 text-sm text-[#EEE9DF] ring-2 ring-[#FFB162]/35 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#C9C1B1]">
                      Chức danh / Câu giới thiệu ngắn
                    </label>
                    <input
                      type="text"
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      placeholder="VD: Full-stack Developer | FastAPI & React"
                      className="mt-1.5 w-full rounded-xl border border-[#FFB162] bg-[#1B2632] px-3.5 py-2.5 text-sm text-[#EEE9DF] ring-2 ring-[#FFB162]/35 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#FFB162]">
                  Giới thiệu tổng quan
                </h3>
                {isEditing && isOwner ? (
                  <textarea
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Viết đoạn giới thiệu ngắn gọn về phong cách làm việc và thế mạnh..."
                    className="w-full rounded-xl border border-[#FFB162] bg-[#1B2632] px-4 py-2.5 text-sm text-[#EEE9DF] ring-2 ring-[#FFB162]/35 focus:outline-none"
                  />
                ) : (
                  <p className="whitespace-pre-line text-xs leading-relaxed text-[#EEE9DF] sm:text-sm">
                    {profile.bio || 'Người dùng chưa thêm phần giới thiệu chi tiết.'}
                  </p>
                )}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-[#C9C1B1]/15 bg-[#1B2632]/75 p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#FFB162]">
                    Học vấn
                  </h3>
                  {isEditing && isOwner ? (
                    <textarea
                      rows={3}
                      value={education}
                      onChange={(e) => setEducation(e.target.value)}
                      placeholder="Trường học, chuyên ngành, chứng chỉ..."
                      className="mt-2 w-full rounded-xl border border-[#FFB162] bg-[#2C3B4D] px-3 py-2 text-xs text-[#EEE9DF] ring-2 ring-[#FFB162]/35 focus:outline-none"
                    />
                  ) : (
                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#C9C1B1] sm:text-sm">
                      {profile.education || 'Chưa cập nhật học vấn.'}
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-[#C9C1B1]/15 bg-[#1B2632]/75 p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#FFB162]">
                    Kinh nghiệm làm việc
                  </h3>
                  {isEditing && isOwner ? (
                    <textarea
                      rows={3}
                      value={experience}
                      onChange={(e) => setExperience(e.target.value)}
                      placeholder="Các dự án nổi bật, vị trí hoặc năm kinh nghiệm..."
                      className="mt-2 w-full rounded-xl border border-[#FFB162] bg-[#2C3B4D] px-3 py-2 text-xs text-[#EEE9DF] ring-2 ring-[#FFB162]/35 focus:outline-none"
                    />
                  ) : (
                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#C9C1B1] sm:text-sm">
                      {profile.experience || 'Chưa cập nhật kinh nghiệm.'}
                    </p>
                  )}
                </div>
              </div>

              <div className="border-t border-[#C9C1B1]/15 pt-5">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#EEE9DF]">
                  {isFreelancer ? 'Thông tin Freelancer' : 'Thông tin Client'}
                </h3>

                {isFreelancer ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <span className="block text-xs text-[#C9C1B1]">Kỹ năng chuyên môn</span>
                      {isEditing && isOwner ? (
                        <input
                          type="text"
                          value={skills}
                          onChange={(e) => setSkills(e.target.value)}
                          placeholder="React, TypeScript, FastAPI, PostgreSQL"
                          className="mt-1.5 w-full rounded-xl border border-[#FFB162] bg-[#1B2632] px-3.5 py-2 text-xs text-[#EEE9DF] ring-2 ring-[#FFB162]/35 focus:outline-none"
                        />
                      ) : profile.skills ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {profile.skills
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean)
                            .map((skill) => (
                              <span
                                key={skill}
                                className="rounded-lg border border-[#FFB162]/30 bg-[#1B2632] px-2.5 py-1 text-xs font-semibold text-[#FFB162]"
                              >
                                {skill}
                              </span>
                            ))}
                        </div>
                      ) : (
                        <p className="mt-1 text-xs text-[#C9C1B1]">Chưa khai báo kỹ năng</p>
                      )}
                    </div>

                    <div>
                      <span className="block text-xs text-[#C9C1B1]">Mức thù lao tham khảo / giờ</span>
                      {isEditing && isOwner ? (
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={hourlyRate}
                          onChange={(e) => setHourlyRate(e.target.value)}
                          placeholder="VD: 250000"
                          className="mt-1.5 w-full rounded-xl border border-[#FFB162] bg-[#1B2632] px-3.5 py-2 text-xs text-[#EEE9DF] ring-2 ring-[#FFB162]/35 focus:outline-none"
                        />
                      ) : (
                        <p className="mt-1.5 text-sm font-extrabold text-[#FFB162]">
                          {profile.hourly_rate != null
                            ? `${Number(profile.hourly_rate).toLocaleString()} / giờ`
                            : 'Thỏa thuận theo dự án'}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <span className="block text-xs text-[#C9C1B1]">Tên công ty / Tổ chức</span>
                      {isEditing && isOwner ? (
                        <input
                          type="text"
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          placeholder="Tên công ty hoặc studio"
                          className="mt-1.5 w-full rounded-xl border border-[#FFB162] bg-[#1B2632] px-3.5 py-2 text-xs text-[#EEE9DF] ring-2 ring-[#FFB162]/35 focus:outline-none"
                        />
                      ) : (
                        <p className="mt-1.5 text-sm font-bold text-[#EEE9DF]">
                          {profile.company_name || 'Khách hàng cá nhân'}
                        </p>
                      )}
                    </div>

                    <div>
                      <span className="block text-xs text-[#C9C1B1]">Lĩnh vực hoạt động</span>
                      {isEditing && isOwner ? (
                        <input
                          type="text"
                          value={industry}
                          onChange={(e) => setIndustry(e.target.value)}
                          placeholder="VD: Công nghệ, Thương mại điện tử, Giáo dục"
                          className="mt-1.5 w-full rounded-xl border border-[#FFB162] bg-[#1B2632] px-3.5 py-2 text-xs text-[#EEE9DF] ring-2 ring-[#FFB162]/35 focus:outline-none"
                        />
                      ) : (
                        <p className="mt-1.5 text-sm font-semibold text-[#FFB162]">
                          {profile.industry || 'Chưa cập nhật lĩnh vực'}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </form>
          </div>
        )}

        {/* Mini-page 2: Lịch sử công việc */}
        {activeTab === 'work' && (
          <div className="space-y-6">
            <section className="rounded-3xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-6 shadow-xl md:p-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-[#EEE9DF] sm:text-lg">
                    Biểu đồ hoạt động công việc theo thời gian
                  </h2>
                  <p className="text-xs text-[#C9C1B1]">
                    Trục ngang: Thời gian • Trục dọc: Số lượng jobs đã giao / jobs đã nhận
                  </p>
                </div>

                <div className="flex items-center gap-4 text-xs font-semibold">
                  <span className="flex items-center gap-1.5 text-[#FFB162]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#FFB162]" />
                    Jobs đã giao
                  </span>
                  <span className="flex items-center gap-1.5 text-emerald-300">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
                    Jobs đã nhận
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-[#C9C1B1]/15 bg-[#1B2632] p-4">
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="h-52 w-full min-w-[460px]"
                  role="img"
                  aria-label="Biểu đồ đường số lượng jobs đã nhận và jobs đã giao theo thời gian"
                >
                  {[0, 0.5, 1].map((ratio, idx) => {
                    const y = padTop + innerH - ratio * innerH
                    const tickVal = Math.round(ratio * maxVal)
                    return (
                      <g key={idx}>
                        <line
                          x1={padX}
                          y1={y}
                          x2={svgW - padX}
                          y2={y}
                          stroke="#C9C1B1"
                          strokeOpacity="0.14"
                          strokeDasharray="4 4"
                        />
                        <text
                          x={padX - 10}
                          y={y + 4}
                          textAnchor="end"
                          fill="#C9C1B1"
                          fontSize="11"
                        >
                          {tickVal}
                        </text>
                      </g>
                    )
                  })}

                  <path
                    d={assignedLine}
                    fill="none"
                    stroke="#FFB162"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  <path
                    d={receivedLine}
                    fill="none"
                    stroke="#6EE7B7"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {chartSeries.map((d, i) => {
                    const pAssigned = toCoord(i, d.assignedJobs)
                    const pReceived = toCoord(i, d.receivedJobs)
                    return (
                      <g key={d.label}>
                        <circle cx={pAssigned.x} cy={pAssigned.y} r="4" fill="#FFB162" />
                        <circle cx={pReceived.x} cy={pReceived.y} r="4" fill="#6EE7B7" />
                        <text
                          x={pAssigned.x}
                          y={svgH - 10}
                          textAnchor="middle"
                          fill="#C9C1B1"
                          fontSize="11"
                        >
                          {d.label}
                        </text>
                      </g>
                    )
                  })}
                </svg>
              </div>
            </section>

            <section className="space-y-4 rounded-3xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-6 shadow-xl md:p-8">
              <h2 className="text-base font-extrabold text-[#EEE9DF] sm:text-lg">
                Danh sách chi tiết công việc đã giao &amp; đã nhận
              </h2>

              {loadingWork ? (
                <p className="text-xs text-[#C9C1B1]">Đang tải dữ liệu công việc...</p>
              ) : (
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#FFB162]">
                      Bài đăng / Job đã giao ({postedProjects.length})
                    </h3>
                    {postedProjects.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[#C9C1B1]/20 bg-[#1B2632]/60 p-4 text-xs text-[#C9C1B1]">
                        Chưa có bài đăng dự án nào.
                      </div>
                    ) : (
                      postedProjects.map((proj) => (
                        <Link
                          key={proj.id}
                          to={`/projects/${proj.id}`}
                          className="block rounded-2xl border border-[#C9C1B1]/15 bg-[#1B2632] p-4 transition-all hover:border-[#FFB162]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-bold text-[#EEE9DF]">{proj.title}</p>
                            <StatusBadge status={proj.status} />
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs text-[#C9C1B1]">
                            {proj.description}
                          </p>
                          <p className="mt-2 text-xs font-semibold text-[#FFB162]">
                            Ngân sách: {Number(proj.budget_min).toLocaleString()} –{' '}
                            {Number(proj.budget_max).toLocaleString()}
                          </p>
                        </Link>
                      ))
                    )}
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                      Hợp đồng / Job tham gia ({contracts.length})
                    </h3>
                    {contracts.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[#C9C1B1]/20 bg-[#1B2632]/60 p-4 text-xs text-[#C9C1B1]">
                        Chưa có hợp đồng công việc nào.
                      </div>
                    ) : (
                      contracts.map((ct) => (
                        <Link
                          key={ct.id}
                          to="/contracts"
                          className="block rounded-2xl border border-[#C9C1B1]/15 bg-[#1B2632] p-4 transition-all hover:border-[#FFB162]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-bold text-[#EEE9DF]">
                              Hợp đồng #{ct.id} • Dự án #{ct.project_id}
                            </p>
                            <StatusBadge status={ct.status} />
                          </div>
                          <p className="mt-1 text-xs text-[#C9C1B1]">
                            Vai trò:{' '}
                            <strong className="text-[#EEE9DF]">
                              {ct.freelancer_id === profile.id
                                ? 'Freelancer nhận job'
                                : 'Client giao job'}
                            </strong>
                          </p>
                          <p className="mt-1.5 text-xs font-semibold text-[#FFB162]">
                            Giá trị: {Number(ct.agreed_amount).toLocaleString()}
                          </p>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {/* Mini-page 3: Đổi mật khẩu OTP Gmail */}
        {isOwner && activeTab === 'security' && (
          <section
            ref={securityCardRef}
            className="space-y-5 rounded-3xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-6 shadow-xl md:p-8"
          >
            <div className="border-b border-[#C9C1B1]/15 pb-4">
              <h2 className="text-base font-extrabold text-[#EEE9DF] sm:text-lg">
                Đổi mật khẩu xác thực OTP qua Gmail
              </h2>
              <p className="mt-1 text-xs text-[#C9C1B1]">
                Email nhận mã: <strong className="text-[#FFB162]">{profile.email}</strong> • Thực
                hiện lần lượt 2 bước bên dưới.
              </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 rounded-2xl border border-[#C9C1B1]/15 bg-[#1B2632]/85 p-5 lg:col-span-5">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FFB162] text-xs font-extrabold text-[#1B2632]">
                    1
                  </span>
                  <h3 className="text-sm font-bold text-[#EEE9DF]">Gửi mã OTP qua Gmail</h3>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#C9C1B1]">
                    Mật khẩu hiện tại
                  </label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Nhập mật khẩu hiện tại..."
                    className="mt-1.5 w-full rounded-xl border border-[#C9C1B1]/25 bg-[#2C3B4D] px-3.5 py-2.5 text-sm text-[#EEE9DF] focus:border-[#FFB162] focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  disabled={sendingOtp || countdown > 0}
                  onClick={handleSendOtp}
                  className="w-full rounded-xl border border-[#FFB162] bg-[#FFB162] px-4 py-2.5 text-xs font-bold text-[#1B2632] transition-all hover:bg-[#EEE9DF] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {sendingOtp
                    ? 'Đang gửi OTP...'
                    : countdown > 0
                      ? `Gửi lại mã sau ${countdown}s`
                      : otpSent
                        ? 'Gửi lại mã OTP qua Gmail'
                        : 'Gửi mã OTP qua Gmail'}
                </button>
              </div>

              <form
                onSubmit={handleConfirmChangePassword}
                className="space-y-4 rounded-2xl border border-[#C9C1B1]/15 bg-[#1B2632]/85 p-5 lg:col-span-7"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FFB162] text-xs font-extrabold text-[#1B2632]">
                    2
                  </span>
                  <h3 className="text-sm font-bold text-[#EEE9DF]">
                    Nhập mã OTP &amp; Mật khẩu mới
                  </h3>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#C9C1B1]">Mã OTP</label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="6 số"
                      className="mt-1.5 w-full rounded-xl border border-[#C9C1B1]/25 bg-[#2C3B4D] px-3.5 py-2.5 text-sm text-[#EEE9DF] focus:border-[#FFB162] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#C9C1B1]">
                      Mật khẩu mới
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Tối thiểu 6 ký tự"
                      className="mt-1.5 w-full rounded-xl border border-[#C9C1B1]/25 bg-[#2C3B4D] px-3.5 py-2.5 text-sm text-[#EEE9DF] focus:border-[#FFB162] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#C9C1B1]">
                      Xác nhận mật khẩu
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu"
                      className="mt-1.5 w-full rounded-xl border border-[#C9C1B1]/25 bg-[#2C3B4D] px-3.5 py-2.5 text-sm text-[#EEE9DF] focus:border-[#FFB162] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={changingPassword}
                  className="rounded-xl border border-[#FFB162] bg-[#FFB162] px-5 py-2.5 text-xs font-bold text-[#1B2632] transition-all hover:bg-[#EEE9DF] disabled:opacity-60"
                >
                  {changingPassword ? 'Đang cập nhật...' : 'Xác nhận đổi mật khẩu'}
                </button>
              </form>
            </div>
          </section>
        )}
      </div>
    </MainLayout>
  )
}