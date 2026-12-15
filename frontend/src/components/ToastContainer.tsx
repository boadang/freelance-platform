import { useToast } from '../context/ToastContext'

export default function ToastContainer() {
  const { toasts, dismissToast } = useToast()

  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed top-20 right-5 z-50 flex w-80 max-w-[calc(100vw-2.5rem)] flex-col gap-2.5"
    >
      {toasts.map((item) => {
        const borderColor =
          item.type === 'error'
            ? 'border-[#A35139]'
            : item.type === 'info'
              ? 'border-[#FFB162]/70'
              : 'border-emerald-400/50'

        const badgeText =
          item.type === 'error' ? '!' : item.type === 'info' ? 'i' : '✓'

        const badgeStyle =
          item.type === 'error'
            ? 'bg-[#A35139] text-[#EEE9DF]'
            : 'bg-[#FFB162] text-[#1B2632]'

        return (
          <div
            key={item.id}
            className={`pointer-events-auto flex items-start justify-between gap-3 rounded-2xl border ${borderColor} bg-[#1B2632]/95 p-3.5 text-xs text-[#EEE9DF] shadow-2xl backdrop-blur-md`}
          >
            <div className="flex items-start gap-2.5">
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${badgeStyle}`}
              >
                {badgeText}
              </span>
              <div className="space-y-0.5">
                <p className="font-bold text-[#EEE9DF]">{item.title}</p>
                {item.message && (
                  <p className="leading-relaxed text-[#C9C1B1]">{item.message}</p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => dismissToast(item.id)}
              aria-label="Đóng thông báo"
              className="rounded-lg px-1.5 py-0.5 text-[11px] text-[#C9C1B1] hover:bg-[#2C3B4D] hover:text-[#EEE9DF]"
            >
              ✕
            </button>
          </div>
        )
      })}
    </div>
  )
}