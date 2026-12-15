import { type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import FloatingChatWidget from '../components/FloatingChatWidget'
import Navbar from '../components/Navbar'

const AMBIENT_BANNER_IMAGE =
  'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1400&q=60'

export default function MainLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#1B2632] text-[#EEE9DF]">
      {/* Hình ảnh nền trang trí có hiệu ứng blur giảm dần ở góc trên */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 h-80 overflow-hidden"
      >
        <img
          src={AMBIENT_BANNER_IMAGE}
          alt=""
          style={{
            WebkitMaskImage:
              'linear-gradient(to bottom, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.12) 55%, rgba(0,0,0,0) 100%)',
            maskImage:
              'linear-gradient(to bottom, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.12) 55%, rgba(0,0,0,0) 100%)',
          }}
          className="h-full w-full scale-105 object-cover object-center opacity-35 blur-[2px] transition-all duration-700 ease-in-out"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#1B2632]/50 via-[#1B2632]/75 to-[#1B2632]" />
      </div>

      {/* Khối ảnh mờ giảm dần góc dưới tạo chiều sâu */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-16 -right-16 z-0 h-72 w-96 overflow-hidden rounded-3xl"
      >
        <img
          src={AMBIENT_BANNER_IMAGE}
          alt=""
          style={{
            WebkitMaskImage:
              'radial-gradient(circle at bottom right, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.15) 55%, rgba(0,0,0,0) 85%)',
            maskImage:
              'radial-gradient(circle at bottom right, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.15) 55%, rgba(0,0,0,0) 85%)',
          }}
          className="h-full w-full object-cover opacity-25 blur-sm"
        />
      </div>

      <Navbar />

      <main className="relative z-10 mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div key={pathname} className="page-popup-enter">
          {children}
        </div>
      </main>

      <FloatingChatWidget />
    </div>
  )
}