import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../api/client'
import { useRequireAuth } from '../hooks/useRequireAuth'

interface FeaturedFreelancer {
  id: string | number
  name: string
  role: string
  rate: string
  rating: string
  shortDesc: string
  avatar: string
  backdrop: string
  skills: string[]
  location: string
}

interface FeatureBlockItem {
  id: string
  glyph: string
  title: string
  description: string
}

const HERO_VIDEO_URL =
  'https://assets.mixkit.co/videos/preview/mixkit-people-working-in-a-modern-office-4354-large.mp4'
const HERO_VIDEO_POSTER =
  'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1600&q=70'

const FALLBACK_AVATAR =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=600&q=75'
const FALLBACK_BACKDROP =
  'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1400&q=65'

const LAYER2_FEATURE_BLOCKS: FeatureBlockItem[] = [
  {
    id: 'client-post-projects',
    glyph: '✦',
    title: 'Client đăng dự án rõ ràng',
    description:
      'Tạo tin tuyển chọn nhanh với ngân sách, kỹ năng yêu cầu và phạm vi công việc minh bạch.',
  },
  {
    id: 'freelancer-proposals',
    glyph: '◈',
    title: 'Freelancer gửi chào giá chuẩn',
    description:
      'Đề xuất chi phí, thời gian hoàn thiện và thư chào hàng trực tiếp trên từng dự án đang mở.',
  },
  {
    id: 'contracts-milestones',
    glyph: '❖',
    title: 'Hợp đồng & cột mốc chặt chẽ',
    description:
      'Chốt hợp đồng tự động khi duyệt proposal, chia nhỏ milestone để nộp bài và nghiệm thu từng bước.',
  },
  {
    id: 'reviews-trust',
    glyph: '★',
    title: 'Đánh giá hai chiều uy tín',
    description:
      'Chấm điểm và nhận xét sau khi hoàn tất hợp đồng để xây dựng hồ sơ tin cậy cho cả hai phía.',
  },
  {
    id: 'role-rbac',
    glyph: '⬡',
    title: 'Phân quyền Client & Freelancer',
    description:
      'Tách biệt luồng thao tác và kiểm soát quyền truy cập chuẩn xác trên từng dự án lẫn hợp đồng.',
  },
  {
    id: 'multi-domain-jobs',
    glyph: '⌘',
    title: 'Đa dạng nhóm việc thực tế',
    description:
      'Hỗ trợ từ Web/Full-stack, UI/UX, Mobile, AI/Automation đến QA, DevOps và tối ưu sản phẩm.',
  },
]

const PLATFORM_BENEFITS = [
  {
    step: '01',
    title: 'Khởi tạo dự án & Chào giá minh bạch',
    desc: 'Client mô tả rõ ngân sách và kỹ năng cần thiết; Freelancer gửi đề xuất giá, thời gian và thư chào hàng trực tiếp trên từng dự án.',
  },
  {
    step: '02',
    title: 'Chốt hợp đồng & Chia nhỏ Milestone',
    desc: 'Khi duyệt proposal, hợp đồng được tạo ngay. Công việc chia theo từng cột mốc giúp nộp bài và nghiệm thu rõ ràng từng giai đoạn.',
  },
  {
    step: '03',
    title: 'Phân quyền chặt chẽ & Bảo mật chuẩn mực',
    desc: 'Tách biệt rõ quyền Client và Freelancer, xác thực JWT, băm mật khẩu an toàn và kiểm soát quyền truy cập trên từng tài nguyên.',
  },
  {
    step: '04',
    title: 'Đánh giá hai chiều xây dựng uy tín',
    desc: 'Sau khi hoàn tất hợp đồng, cả hai bên có thể chấm sao và để lại nhận xét thực tế để nâng cao độ tin cậy cho cộng đồng.',
  },
]

const FALLBACK_FREELANCERS: FeaturedFreelancer[] = [
  {
    id: 'minh-khoa',
    name: 'Trần Minh Khoa',
    role: 'Full-stack Engineer (FastAPI & React)',
    rate: '$28 / giờ',
    rating: '4.9 ★ (24 dự án)',
    shortDesc:
      'Chuyên xây dựng hệ thống web API hiệu năng cao, phân quyền chặt chẽ và giao diện React/TypeScript gọn gàng.',
    avatar:
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=75',
    backdrop:
      'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1400&q=65',
    skills: ['FastAPI', 'React', 'PostgreSQL', 'Docker'],
    location: 'Đà Nẵng, VN',
  },
  {
    id: 'thao-vy',
    name: 'Lê Thảo Vy',
    role: 'Senior UI/UX & Product Designer',
    rate: '$24 / giờ',
    rating: '5.0 ★ (31 dự án)',
    shortDesc:
      'Thiết kế giao diện sản phẩm số dễ dùng, giàu tính tương tác và đồng bộ hệ thống màu sắc cho startup & doanh nghiệp.',
    avatar:
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=600&q=75',
    backdrop:
      'https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=1400&q=65',
    skills: ['Figma', 'UI/UX', 'Design System', 'Motion'],
    location: 'TP. Hồ Chí Minh, VN',
  },
  {
    id: 'hoang-nam',
    name: 'Nguyễn Hoàng Nam',
    role: 'Backend & Automation Specialist',
    rate: '$30 / giờ',
    rating: '4.8 ★ (19 dự án)',
    shortDesc:
      'Tối ưu cơ sở dữ liệu quan hệ, tự động hóa quy trình xử lý dữ liệu và tích hợp dịch vụ bên thứ ba ổn định.',
    avatar:
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=75',
    backdrop:
      'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1400&q=65',
    skills: ['Python', 'SQL', 'Automation', 'Linux'],
    location: 'Hà Nội, VN',
  },
]

function useScrollReveal() {
  const ref = useRef<HTMLDivElement | null>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true)
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.12 }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return { ref, visible }
}

export default function GuestDashboard() {
  const { guardNavigate } = useRequireAuth()

  const [freelancers, setFreelancers] = useState<FeaturedFreelancer[]>(FALLBACK_FREELANCERS)
  const [isUsingDbData, setIsUsingDbData] = useState(false)
  const [loadingFreelancers, setLoadingFreelancers] = useState(false)
  const [slideIndex, setSlideIndex] = useState(0)

  const secJobs = useScrollReveal()
  const secBenefits = useScrollReveal()
  const secCinema = useScrollReveal()

  useEffect(() => {
    let active = true

    const fetchFreelancers = async () => {
      setLoadingFreelancers(true)
      try {
        const rows = await apiRequest<FeaturedFreelancer[]>(
          '/users/featured-freelancers?limit=6'
        )
        if (active && Array.isArray(rows) && rows.length > 0) {
          setFreelancers(
            rows.map((item, index) => ({
              ...item,
              avatar: item.avatar || FALLBACK_AVATAR,
              backdrop:
                item.backdrop ||
                FALLBACK_FREELANCERS[index % FALLBACK_FREELANCERS.length].backdrop ||
                FALLBACK_BACKDROP,
              skills:
                Array.isArray(item.skills) && item.skills.length > 0
                  ? item.skills
                  : ['Freelance'],
            }))
          )
          setIsUsingDbData(true)
          setSlideIndex(0)
        }
      } catch {
        if (active) {
          setIsUsingDbData(false)
        }
      } finally {
        if (active) {
          setLoadingFreelancers(false)
        }
      }
    }

    fetchFreelancers()
    return () => {
      active = false
    }
  }, [])

  const safeIndex = slideIndex < freelancers.length ? slideIndex : 0
  const currentFreelancer = freelancers[safeIndex] || FALLBACK_FREELANCERS[0]

  const handlePrevSlide = () => {
    setSlideIndex((prev) => (prev === 0 ? freelancers.length - 1 : prev - 1))
  }

  const handleNextSlide = () => {
    setSlideIndex((prev) => (prev === freelancers.length - 1 ? 0 : prev + 1))
  }

  return (
    <div className="space-y-20 pb-8">
      {/* =====================================================================
          HERO SECTION
      ===================================================================== */}
      <section
        id="layout-invite"
        className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden rounded-3xl border border-[#C9C1B1]/20 bg-[#1B2632] shadow-2xl"
      >
        <video
          autoPlay
          loop
          muted
          playsInline
          poster={HERO_VIDEO_POSTER}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover object-center"
        >
          <source src={HERO_VIDEO_URL} type="video/mp4" />
        </video>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-b from-[#1B2632]/75 via-[#1B2632]/55 to-[#1B2632]/90"
        />

        <div className="relative z-20 mt-auto w-full px-6 pb-10 pt-16 md:px-10 md:pb-14">
          <div className="mx-auto max-w-6xl">
            <div className="flex max-w-2xl flex-col items-start space-y-5 text-left">
              <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-[#EEE9DF] sm:text-4xl lg:text-5xl">
                Kết nối <span className="text-[#FFB162]">Client</span> &{' '}
                <span className="text-[#FFB162]">Freelancer</span> trong một không gian minh bạch
              </h1>

              <p className="max-w-xl text-sm leading-relaxed text-[#C9C1B1] sm:text-base">
                Đăng dự án rõ ràng, gửi đề xuất chào giá nhanh chóng, theo dõi hợp đồng theo từng
                cột mốc thanh toán và đánh giá hai chiều ngay trên một nền tảng thống nhất.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <Link
                  to="/register"
                  className="rounded-full border border-[#FFB162] bg-[#FFB162] px-6 py-3 text-sm font-bold text-[#1B2632] shadow-md transition-all duration-300 ease-in-out hover:-translate-y-0.5 hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:text-[#1B2632] hover:shadow-xl"
                >
                  Đăng ký ngay
                </Link>
                <Link
                  to="/login"
                  className="rounded-full border border-[#C9C1B1]/50 bg-[#2C3B4D]/80 px-6 py-3 text-sm font-semibold text-[#EEE9DF] backdrop-blur-sm transition-all duration-300 ease-in-out hover:-translate-y-0.5 hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:text-[#1B2632] hover:shadow-xl"
                >
                  Đăng nhập
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    guardNavigate(
                      '/projects',
                      'Vui lòng đăng nhập để khám phá dự án và sử dụng dịch vụ.'
                    )
                  }
                  className="rounded-full border border-[#FFB162]/60 bg-[#1B2632]/85 px-6 py-3 text-sm font-semibold text-[#FFB162] transition-all duration-300 ease-in-out hover:-translate-y-0.5 hover:bg-[#FFB162] hover:text-[#1B2632]"
                >
                  Khám phá dịch vụ
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          LAYOUT 2: TÍNH NĂNG CỐT LÕI
      ===================================================================== */}
      <section
        id="layout-jobs"
        ref={secJobs.ref}
        className={`scroll-mt-24 transition-all duration-700 ease-in-out ${
          secJobs.visible ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
        }`}
      >
        <div className="mx-4 sm:mx-8 lg:mx-10">
          <div className="relative overflow-hidden rounded-3xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-7 shadow-2xl md:p-10">
            <div
              aria-hidden="true"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(238,233,223,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(238,233,223,0.08) 1px, transparent 1px)',
                backgroundSize: '28px 28px',
                WebkitMaskImage:
                  'polygon(35% 0%, 100% 0%, 100% 100%, 45% 100%)',
                maskImage:
                  'polygon(35% 0%, 100% 0%, 100% 100%, 45% 100%)',
              }}
              className="pointer-events-none absolute inset-0 z-0 opacity-70"
            />

            <div className="relative z-10">
              <div className="max-h-[540px] overflow-y-auto pr-1 pb-24 [scrollbar-width:thin]">
                <div className="grid grid-cols-1 gap-8 xl:grid-cols-[1.35fr_1fr_1fr] xl:gap-10">
                  <div className="flex flex-col items-start space-y-5 text-left">
                    <h2 className="text-2xl font-extrabold leading-tight tracking-tight text-[#EEE9DF] sm:text-3xl lg:text-4xl">
                      Mọi luồng việc cho <span className="text-[#FFB162]">Client</span> &{' '}
                      <span className="text-[#FFB162]">Freelancer</span>
                    </h2>

                    <p className="max-w-md text-sm leading-relaxed text-[#C9C1B1] sm:text-base">
                      Dù bạn cần đăng dự án tìm nhân sự chuyên môn hay nhận việc theo từng cột mốc
                      minh bạch, hệ thống đều sắp xếp quy trình rõ ràng từ lúc khởi tạo đến nghiệm
                      thu.
                    </p>

                    <button
                      type="button"
                      onClick={() =>
                        guardNavigate(
                          '/projects',
                          'Đăng nhập để xem danh sách dự án và bắt đầu làm việc.'
                        )
                      }
                      className="group/link inline-flex items-center gap-2 text-sm font-bold text-[#FFB162] transition-all duration-300 ease-in-out hover:text-[#EEE9DF]"
                    >
                      <span>Vào khu vực dự án</span>
                      <span
                        aria-hidden="true"
                        className="transition-transform duration-300 ease-in-out group-hover/link:translate-x-1"
                      >
                        →
                      </span>
                    </button>
                  </div>

                  <div className="flex flex-col space-y-6">
                    {LAYER2_FEATURE_BLOCKS.filter((_, idx) => idx % 2 === 0).map((item) => (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() =>
                          guardNavigate(
                            '/projects',
                            `Đăng nhập để sử dụng dịch vụ "${item.title}".`
                          )
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            guardNavigate(
                              '/projects',
                              `Đăng nhập để sử dụng dịch vụ "${item.title}".`
                            )
                          }
                        }}
                        className="group flex cursor-pointer flex-col items-start rounded-2xl border border-[#C9C1B1]/15 bg-[#1B2632]/90 p-5 text-left transition-all duration-300 ease-in-out hover:-translate-y-1 hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:shadow-xl"
                      >
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#FFB162]/40 bg-[#2C3B4D] text-base font-bold text-[#FFB162] transition-all duration-300 ease-in-out group-hover:border-[#1B2632] group-hover:bg-[#1B2632] group-hover:text-[#FFB162]">
                          {item.glyph}
                        </div>
                        <h3 className="mt-4 text-base font-bold text-[#EEE9DF] transition-colors duration-300 ease-in-out group-hover:text-[#1B2632]">
                          {item.title}
                        </h3>
                        <p className="mt-2 text-xs leading-relaxed text-[#C9C1B1] transition-colors duration-300 ease-in-out group-hover:text-[#2C3B4D]">
                          {item.description}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-col space-y-6">
                    {LAYER2_FEATURE_BLOCKS.filter((_, idx) => idx % 2 === 1).map((item) => (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() =>
                          guardNavigate(
                            '/contracts',
                            `Đăng nhập để sử dụng dịch vụ "${item.title}".`
                          )
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            guardNavigate(
                              '/contracts',
                              `Đăng nhập để sử dụng dịch vụ "${item.title}".`
                            )
                          }
                        }}
                        className="group flex cursor-pointer flex-col items-start rounded-2xl border border-[#C9C1B1]/15 bg-[#1B2632]/90 p-5 text-left transition-all duration-300 ease-in-out hover:-translate-y-1 hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:shadow-xl"
                      >
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#FFB162]/40 bg-[#2C3B4D] text-base font-bold text-[#FFB162] transition-all duration-300 ease-in-out group-hover:border-[#1B2632] group-hover:bg-[#1B2632] group-hover:text-[#FFB162]">
                          {item.glyph}
                        </div>
                        <h3 className="mt-4 text-base font-bold text-[#EEE9DF] transition-colors duration-300 ease-in-out group-hover:text-[#1B2632]">
                          {item.title}
                        </h3>
                        <p className="mt-2 text-xs leading-relaxed text-[#C9C1B1] transition-colors duration-300 ease-in-out group-hover:text-[#2C3B4D]">
                          {item.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-20 bg-gradient-to-t from-[#2C3B4D] via-[#2C3B4D]/80 to-transparent backdrop-blur-[2px]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          LAYOUT 3: LỢI ÍCH CỦA TRANG WEB
      ===================================================================== */}
      <section
        id="layout-benefits"
        ref={secBenefits.ref}
        className={`scroll-mt-24 space-y-8 rounded-3xl border border-[#C9C1B1]/15 bg-[#1B2632]/90 p-8 shadow-xl transition-all duration-700 ease-in-out md:p-10 ${
          secBenefits.visible ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
        }`}
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-widest text-[#FFB162]">
              03 • Giá trị cốt lõi
            </span>
            <h2 className="text-2xl font-extrabold text-[#EEE9DF] sm:text-3xl">
              Lợi ích khi làm việc trên FreelanceHub
            </h2>
          </div>
          <button
            type="button"
            onClick={() =>
              guardNavigate(
                '/projects',
                'Đăng nhập để trải nghiệm đầy đủ quy trình dự án và hợp đồng.'
              )
            }
            className="rounded-full border border-[#FFB162] bg-[#FFB162] px-5 py-2.5 text-xs font-bold text-[#1B2632] transition-all duration-300 ease-in-out hover:-translate-y-0.5 hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:text-[#1B2632]"
          >
            Trải nghiệm ngay
          </button>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {PLATFORM_BENEFITS.map((item) => (
            <div
              key={item.step}
              className="group flex flex-col justify-between rounded-2xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-7 transition-all duration-300 ease-in-out hover:-translate-y-1 hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:shadow-2xl"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1B2632] text-sm font-extrabold text-[#FFB162] transition-colors duration-300 ease-in-out group-hover:bg-[#1B2632] group-hover:text-[#FFB162]">
                    {item.step}
                  </span>
                  <span className="text-xs font-semibold text-[#C9C1B1] transition-colors duration-300 ease-in-out group-hover:text-[#A35139]">
                    Quy trình chuẩn
                  </span>
                </div>
                <h3 className="mt-5 text-lg font-bold text-[#EEE9DF] transition-colors duration-300 ease-in-out group-hover:text-[#1B2632]">
                  {item.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#C9C1B1] transition-colors duration-300 ease-in-out group-hover:text-[#2C3B4D]">
                  {item.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* =====================================================================
          LAYOUT 4: FREELANCER TỪ DATABASE & ĐIỀU HƯỚNG ĐĂNG NHẬP KHI DÙNG DỊCH VỤ
      ===================================================================== */}
      <section
        id="layout-cinema"
        ref={secCinema.ref}
        className={`scroll-mt-24 transition-all duration-700 ease-in-out ${
          secCinema.visible ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
        }`}
      >
        <div className="relative overflow-hidden rounded-3xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-7 shadow-2xl md:p-10">
          <div
            aria-hidden="true"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(238,233,223,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(238,233,223,0.08) 1px, transparent 1px)',
              backgroundSize: '28px 28px',
              WebkitMaskImage:
                'polygon(0% 0%, 60% 0%, 40% 100%, 0% 100%)',
              maskImage:
                'polygon(0% 0%, 60% 0%, 40% 100%, 0% 100%)',
            }}
            className="pointer-events-none absolute inset-0 z-0 opacity-70"
          />

          <div className="relative z-10 grid grid-cols-1 gap-8 xl:grid-cols-[1.15fr_2fr] xl:gap-10">
            {/* CỘT TRÁI: DANH SÁCH FREELANCER */}
            <div className="flex flex-col justify-between space-y-6 text-left">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#FFB162]/35 bg-[#1B2632]/85 px-3.5 py-1 text-xs font-semibold text-[#FFB162]">
                    04 • Cinema Spotlight
                  </span>
                  <span className="rounded-full border border-[#C9C1B1]/20 bg-[#1B2632]/70 px-3 py-1 text-[11px] font-medium text-[#C9C1B1]">
                    {loadingFreelancers
                      ? 'Đang tải từ DB...'
                      : isUsingDbData
                        ? 'Dữ liệu thực từ hệ thống'
                        : 'Hồ sơ mẫu'}
                  </span>
                </div>

                <h2 className="text-2xl font-extrabold leading-tight tracking-tight text-[#EEE9DF] sm:text-3xl lg:text-4xl">
                  Kết nối trực tiếp <span className="text-[#FFB162]">Freelancer</span> tiêu biểu
                </h2>

                <p className="max-w-md text-sm leading-relaxed text-[#C9C1B1]">
                  Khám phá hồ sơ năng lực, mức giá tham khảo và đăng nhập để kết bạn, nhắn tin hoặc
                  giao dự án trực tiếp.
                </p>
              </div>

              <div className="space-y-2.5">
                {freelancers.map((fl, idx) => {
                  const isSelected = idx === safeIndex
                  return (
                    <button
                      key={fl.id}
                      type="button"
                      onClick={() => setSlideIndex(idx)}
                      className={`group flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-all duration-300 ease-in-out ${
                        isSelected
                          ? 'border-[#FFB162] bg-[#1B2632] text-[#EEE9DF] shadow-md'
                          : 'border-[#C9C1B1]/15 bg-[#1B2632]/55 text-[#C9C1B1] hover:-translate-y-0.5 hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:text-[#1B2632]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <img
                          src={fl.avatar || FALLBACK_AVATAR}
                          alt={fl.name}
                          className="h-9 w-9 shrink-0 rounded-xl border border-[#C9C1B1]/30 object-cover"
                        />
                        <div className="min-w-0">
                          <p
                            className={`truncate text-xs font-bold transition-colors duration-300 ease-in-out ${
                              isSelected
                                ? 'text-[#FFB162]'
                                : 'text-[#EEE9DF] group-hover:text-[#1B2632]'
                            }`}
                          >
                            {fl.name}
                          </p>
                          <p
                            className={`truncate text-[11px] transition-colors duration-300 ease-in-out ${
                              isSelected
                                ? 'text-[#C9C1B1]'
                                : 'text-[#C9C1B1] group-hover:text-[#2C3B4D]'
                            }`}
                          >
                            {fl.role}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 text-xs font-bold transition-colors duration-300 ease-in-out ${
                          isSelected
                            ? 'text-[#FFB162]'
                            : 'text-[#C9C1B1] group-hover:text-[#A35139]'
                        }`}
                      >
                        {fl.rate}
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-2">
                  {freelancers.map((fl, idx) => (
                    <button
                      key={fl.id}
                      type="button"
                      onClick={() => setSlideIndex(idx)}
                      aria-label={`Chọn ${fl.name}`}
                      className={`h-2 rounded-full transition-all duration-300 ease-in-out ${
                        idx === safeIndex
                          ? 'w-8 bg-[#FFB162]'
                          : 'w-2 bg-[#C9C1B1]/40 hover:bg-[#EEE9DF]'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrevSlide}
                    aria-label="Slide trước"
                    className="rounded-full border border-[#C9C1B1]/30 bg-[#1B2632] px-4 py-2 text-xs font-bold text-[#EEE9DF] transition-all duration-300 ease-in-out hover:-translate-y-0.5 hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:text-[#1B2632]"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={handleNextSlide}
                    aria-label="Slide tiếp theo"
                    className="rounded-full border border-[#C9C1B1]/30 bg-[#1B2632] px-4 py-2 text-xs font-bold text-[#EEE9DF] transition-all duration-300 ease-in-out hover:-translate-y-0.5 hover:border-[#EEE9DF] hover:bg-[#EEE9DF] hover:text-[#1B2632]"
                  >
                    →
                  </button>
                </div>
              </div>
            </div>

            {/* CỘT PHẢI: KHUNG CHI TIẾT FREELANCER */}
            <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[#C9C1B1]/20 bg-[#1B2632] p-6 shadow-2xl sm:p-8">
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
                <img
                  src={currentFreelancer.backdrop || FALLBACK_BACKDROP}
                  alt=""
                  className="h-full w-full object-cover opacity-20"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1B2632] via-[#1B2632]/85 to-[#1B2632]/70" />
              </div>

              <div className="relative z-10 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <img
                      src={currentFreelancer.avatar || FALLBACK_AVATAR}
                      alt={currentFreelancer.name}
                      className="h-16 w-16 rounded-2xl border border-[#FFB162]/50 object-cover"
                    />
                    <div>
                      <h3 className="text-xl font-extrabold text-[#EEE9DF]">
                        {currentFreelancer.name}
                      </h3>
                      <p className="text-xs font-medium text-[#FFB162]">
                        {currentFreelancer.role}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#C9C1B1]">
                        {currentFreelancer.location} • {currentFreelancer.rating}
                      </p>
                    </div>
                  </div>

                  <span className="rounded-xl border border-[#FFB162]/40 bg-[#2C3B4D] px-3.5 py-1.5 text-xs font-bold text-[#FFB162]">
                    {currentFreelancer.rate}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-[#C9C1B1]">
                  {currentFreelancer.shortDesc}
                </p>

                <div className="flex flex-wrap gap-2">
                  {currentFreelancer.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-lg border border-[#C9C1B1]/20 bg-[#2C3B4D] px-3 py-1 text-xs font-medium text-[#EEE9DF]"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              <div className="relative z-10 mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#C9C1B1]/15 pt-5">
                <span className="text-xs text-[#C9C1B1]">
                  Cần đăng nhập để nhắn tin, kết bạn hoặc tạo dự án với freelancer này.
                </span>
                <button
                  type="button"
                  onClick={() =>
                    guardNavigate(
                      '/projects',
                      `Vui lòng đăng nhập để làm việc và kết nối với ${currentFreelancer.name}.`
                    )
                  }
                  className="rounded-full bg-[#FFB162] px-5 py-2.5 text-xs font-bold text-[#1B2632] transition-all duration-300 ease-in-out hover:-translate-y-0.5 hover:bg-[#EEE9DF]"
                >
                  Liên hệ &amp; Thuê ngay
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}