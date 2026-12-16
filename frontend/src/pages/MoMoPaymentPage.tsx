import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { apiRequest } from '../api/client'
import StatusBadge from '../components/StatusBadge'
import { useAuth } from '../context/AuthContext'
import MainLayout from '../layouts/MainLayout'
import type { Contract, Milestone, PaymentResult } from '../types/marketplace'

interface PaymentLocationState {
  contract?: Contract
  milestone?: Milestone
}

type MoMoMethod = 'qr' | 'wallet'

function PaymentSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-32 rounded-3xl border border-[#C9C1B1]/15 bg-[#2C3B4D] p-8" />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="h-72 rounded-3xl border border-[#C9C1B1]/15 bg-[#2C3B4D] p-8 lg:col-span-7" />
        <div className="h-72 rounded-3xl border border-[#C9C1B1]/15 bg-[#2C3B4D] p-8 lg:col-span-5" />
      </div>
    </div>
  )
}

export default function MoMoPaymentPage() {
  const { contractId, milestoneId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { user, token, isLoading } = useAuth()

  const state = (location.state as PaymentLocationState | null) || null
  const [contract, setContract] = useState<Contract | null>(state?.contract || null)
  const [milestone, setMilestone] = useState<Milestone | null>(state?.milestone || null)
  const [loadingData, setLoadingData] = useState(!state?.milestone)

  const [method, setMethod] = useState<MoMoMethod>('qr')
  const [payerPhone, setPayerPhone] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [paidSuccess, setPaidSuccess] = useState(false)
  const [receipt, setReceipt] = useState<PaymentResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const parsedContractId = Number(contractId)
  const parsedMilestoneId = Number(milestoneId)

  useEffect(() => {
    const fetchDetailsIfNeeded = async () => {
      if (!token || !parsedContractId || !parsedMilestoneId) return
      if (contract && milestone && milestone.id === parsedMilestoneId) {
        setLoadingData(false)
        return
      }

      setLoadingData(true)
      setError(null)
      try {
        const contractData = await apiRequest<Contract>(
          `/contracts/${parsedContractId}`,
          {},
          token
        )
        setContract(contractData)
        const found = contractData.milestones?.find((m) => m.id === parsedMilestoneId) || null
        if (!found) {
          setError('Không tìm thấy milestone cần thanh toán trong hợp đồng này.')
        } else {
          setMilestone(found)
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Không tải được thông tin thanh toán')
      } finally {
        setLoadingData(false)
      }
    }

    if (token && user) {
      fetchDetailsIfNeeded()
    }
  }, [token, user, parsedContractId, parsedMilestoneId])

  if (isLoading) {
    return (
      <MainLayout>
        <PaymentSkeleton />
      </MainLayout>
    )
  }

  if (!user || !token) {
    return <Navigate to="/login" replace />
  }

  if (user.role !== 'client') {
    return <Navigate to="/contracts" replace />
  }

  const handleConfirmMoMoPayment = async () => {
    if (!milestone) return
    setError(null)
    setSubmitting(true)

    try {
      // Server tự lấy số tiền từ milestone và sinh mã giao dịch; client không gửi gì cả
      const result = await apiRequest<PaymentResult>(
        `/milestones/${milestone.id}/pay`,
        { method: 'POST' },
        token
      )
      setReceipt(result)
      setMilestone(result.milestone)
      setPaidSuccess(true)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Xác nhận thanh toán & duyệt milestone thất bại'
      )
    } finally {
      setSubmitting(false)
    }
  }

  // Mã ĐƠN để hiển thị trước khi thanh toán. Mã GIAO DỊCH thật do server cấp sau khi trả tiền.
  const orderCode = `CT${parsedContractId || 0}-MS${parsedMilestoneId || 0}`

  return (
    <MainLayout>
      <div className="space-y-8">
        {/* Header */}
        <section className="rounded-3xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-7 shadow-2xl md:p-9">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center rounded-full border border-[#FFB162]/40 bg-[#1B2632]/90 px-3 py-0.5 text-xs font-semibold text-[#FFB162]">
                  MoMo Dev Test / Sandbox
                </span>
                <span className="text-xs font-semibold text-[#C9C1B1]">
                  Mã đơn: <strong className="text-[#EEE9DF]">{orderCode}</strong>
                </span>
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#EEE9DF] sm:text-3xl">
                Thanh toán &amp; Nghiệm thu <span className="text-[#FFB162]">MoMo</span>
              </h1>
              <p className="text-xs text-[#C9C1B1] sm:text-sm">
                Xác nhận thanh toán cột mốc để duyệt bàn giao và cập nhật trạng thái hợp đồng.
              </p>
            </div>

            <Link
              to="/contracts"
              className="rounded-xl border border-[#C9C1B1]/30 bg-[#1B2632]/80 px-4 py-2 text-xs font-bold text-[#EEE9DF] transition-all duration-300 ease-in-out hover:border-[#FFB162] hover:text-[#FFB162]"
            >
              ← Quay lại Hợp đồng
            </Link>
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

        {loadingData ? (
          <PaymentSkeleton />
        ) : !milestone ? (
          <div className="rounded-3xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-8 text-center">
            <p className="text-sm font-bold text-[#EEE9DF]">
              Không có dữ liệu cột mốc để thanh toán.
            </p>
            <Link
              to="/contracts"
              className="mt-4 inline-block rounded-xl bg-[#FFB162] px-5 py-2.5 text-xs font-bold text-[#1B2632]"
            >
              Về danh sách hợp đồng
            </Link>
          </div>
        ) : paidSuccess ? (
          <div className="space-y-5 rounded-3xl border border-emerald-400/35 bg-[#2C3B4D] p-8 shadow-2xl">
            <div className="inline-flex rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-1 text-xs font-bold text-emerald-300">
              ✓ Thanh toán &amp; duyệt milestone thành công
            </div>
            <h2 className="text-2xl font-extrabold text-[#EEE9DF]">
              Đã hoàn tất thanh toán cho &ldquo;{milestone.title}&rdquo;
            </h2>
            <div className="space-y-2.5 rounded-2xl border border-[#C9C1B1]/20 bg-[#1B2632]/80 p-4 text-xs sm:text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[#C9C1B1]">Số tiền</span>
                <strong className="text-lg text-[#FFB162]">
                  {Number(receipt?.payment.amount ?? milestone.amount).toLocaleString()}
                </strong>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#C9C1B1]">Mã giao dịch</span>
                <strong className="break-all text-right text-[#EEE9DF]">
                  {receipt?.payment.transaction_code ?? '—'}
                </strong>
              </div>
              {receipt?.payment.paid_at && (
                <div className="flex items-center justify-between">
                  <span className="text-[#C9C1B1]">Thời gian</span>
                  <strong className="text-[#EEE9DF]">
                    {new Date(receipt.payment.paid_at).toLocaleString()}
                  </strong>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-[#C9C1B1]">Trạng thái cột mốc</span>
                <strong className="text-emerald-300">approved</strong>
              </div>
            </div>
            <p className="text-xs text-[#C9C1B1] sm:text-sm">
              {receipt?.contract_status === 'completed'
                ? 'Đây là cột mốc cuối cùng: hợp đồng và dự án đã chuyển sang hoàn tất.'
                : 'Hợp đồng và dự án sẽ hoàn tất khi mọi cột mốc được thanh toán đủ giá trị hợp đồng.'}
            </p>
            <p className="rounded-xl border border-[#FFB162]/30 bg-[#FFB162]/10 px-3.5 py-2 text-xs font-semibold text-[#FFB162]">
              Giao dịch mô phỏng (sandbox): hệ thống ghi nhận thanh toán nhưng không có tiền thật được chuyển.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/contracts')}
                className="rounded-xl border border-[#FFB162] bg-[#FFB162] px-6 py-3 text-sm font-bold text-[#1B2632] transition-all duration-300 ease-in-out hover:border-[#EEE9DF] hover:bg-[#EEE9DF]"
              >
                Quay lại Hợp đồng &amp; Đánh giá
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Cột trái: Thông tin cột mốc & hợp đồng */}
            <section className="space-y-5 rounded-3xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-7 shadow-xl lg:col-span-7">
              <div className="flex items-center justify-between border-b border-[#C9C1B1]/15 pb-4">
                <h2 className="text-lg font-extrabold text-[#EEE9DF]">Chi tiết khoản thanh toán</h2>
                <StatusBadge status={milestone.status} />
              </div>

              <div className="space-y-3.5 text-xs sm:text-sm">
                <div className="flex items-center justify-between border-b border-[#C9C1B1]/10 pb-2.5">
                  <span className="text-[#C9C1B1]">Hợp đồng</span>
                  <strong className="text-[#EEE9DF]">
                    #{contract?.id ?? parsedContractId} (Dự án #{contract?.project_id ?? '-'})
                  </strong>
                </div>

                <div className="flex items-center justify-between border-b border-[#C9C1B1]/10 pb-2.5">
                  <span className="text-[#C9C1B1]">Cột mốc (Milestone)</span>
                  <strong className="text-[#EEE9DF]">
                    #{milestone.id} — {milestone.title}
                  </strong>
                </div>

                {milestone.description && (
                  <div className="border-b border-[#C9C1B1]/10 pb-2.5">
                    <span className="block text-[#C9C1B1]">Mô tả cột mốc</span>
                    <p className="mt-1 text-[#EEE9DF]">{milestone.description}</p>
                  </div>
                )}

                {milestone.submission_note && (
                  <div className="rounded-2xl border border-[#FFB162]/25 bg-[#1B2632]/80 p-3.5">
                    <span className="block text-xs font-semibold text-[#FFB162]">
                      Ghi chú bàn giao từ Freelancer
                    </span>
                    <p className="mt-1 text-xs text-[#EEE9DF]">{milestone.submission_note}</p>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2">
                  <span className="text-sm font-bold text-[#EEE9DF]">Tổng tiền thanh toán</span>
                  <span className="text-2xl font-extrabold text-[#FFB162]">
                    {Number(milestone.amount).toLocaleString()}
                  </span>
                </div>
              </div>
            </section>

            {/* Cột phải: Khung thanh toán MoMo (Dev Test) */}
            <aside className="space-y-5 rounded-3xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-7 shadow-xl lg:col-span-5">
              <div className="border-b border-[#C9C1B1]/15 pb-4">
                <h2 className="text-lg font-extrabold text-[#EEE9DF]">Cổng thanh toán MoMo</h2>
                <p className="mt-1 text-xs text-[#C9C1B1]">
                  Đang chạy chế độ mô phỏng Dev Test để kiểm thử duyệt cột mốc. Khi tích hợp API
                  MoMo Sandbox chính thức, bạn có thể nối tạo payment URL/QR ở bước này.
                </p>
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#C9C1B1]">
                  Hình thức test MoMo
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setMethod('qr')}
                    className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-all ${
                      method === 'qr'
                        ? 'border-[#FFB162] bg-[#FFB162] text-[#1B2632]'
                        : 'border-[#C9C1B1]/20 bg-[#1B2632] text-[#EEE9DF]'
                    }`}
                  >
                    Quét mã QR MoMo
                  </button>
                  <button
                    type="button"
                    onClick={() => setMethod('wallet')}
                    className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-all ${
                      method === 'wallet'
                        ? 'border-[#FFB162] bg-[#FFB162] text-[#1B2632]'
                        : 'border-[#C9C1B1]/20 bg-[#1B2632] text-[#EEE9DF]'
                    }`}
                  >
                    Ví MoMo (SĐT)
                  </button>
                </div>
              </div>

              {method === 'qr' ? (
                <div className="rounded-2xl border border-dashed border-[#FFB162]/45 bg-[#1B2632] p-5 text-center">
                  <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-2xl border border-[#FFB162]/40 bg-[#2C3B4D] text-xs font-extrabold text-[#FFB162]">
                    QR DEV TEST
                    <br />
                    {orderCode}
                  </div>
                  <p className="mt-3 text-xs text-[#C9C1B1]">
                    Mô phỏng quét QR ứng dụng MoMo cho đơn{' '}
                    <strong className="text-[#EEE9DF]">{orderCode}</strong>.
                  </p>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#C9C1B1]">
                    Số điện thoại ví MoMo (tùy chọn khi test)
                  </label>
                  <input
                    type="tel"
                    value={payerPhone}
                    onChange={(e) => setPayerPhone(e.target.value)}
                    placeholder="VD: 0901234567"
                    className="mt-1.5 w-full rounded-xl border border-[#C9C1B1]/25 bg-[#1B2632] px-4 py-2.5 text-sm text-[#EEE9DF] placeholder-[#C9C1B1]/50 focus:border-[#FFB162] focus:outline-none"
                  />
                </div>
              )}

              <button
                type="button"
                disabled={submitting || milestone.status !== 'submitted'}
                onClick={handleConfirmMoMoPayment}
                className="w-full rounded-xl border border-[#FFB162] bg-[#FFB162] px-6 py-3 text-sm font-bold text-[#1B2632] shadow-md transition-all duration-300 ease-in-out hover:-translate-y-0.5 hover:border-[#EEE9DF] hover:bg-[#EEE9DF] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {submitting
                  ? 'Đang xác nhận thanh toán...'
                  : 'Xác nhận đã thanh toán MoMo & Duyệt'}
              </button>
            </aside>
          </div>
        )}
      </div>
    </MainLayout>
  )
}