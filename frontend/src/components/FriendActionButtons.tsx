import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useChat } from '../context/ChatContext'
import { useRequireAuth } from '../hooks/useRequireAuth'

interface FriendActionButtonsProps {
  targetUserId: number
  targetUserName?: string
}

export default function FriendActionButtons({
  targetUserId,
  targetUserName,
}: FriendActionButtonsProps) {
  const { user, token } = useAuth()
  const { friends, sendFriendRequest, acceptFriendRequest, openProjectChat } = useChat()
  const { guardNavigate } = useRequireAuth()
  const [busy, setBusy] = useState(false)

  // Không hiển thị nút kết bạn trên chính trang cá nhân của mình
  if (user && user.id === targetUserId) return null

  const relation = friends.find((f) => f.peer_id === targetUserId)

  const handleFriendClick = async () => {
    if (!user || !token) {
      guardNavigate('/login', 'Vui lòng đăng nhập để kết bạn với người dùng này.')
      return
    }
    if (busy) return

    setBusy(true)
    try {
      if (relation?.status === 'pending' && !relation.is_requester) {
        await acceptFriendRequest(relation.id)
      } else {
        await sendFriendRequest(targetUserId)
      }
    } finally {
      setBusy(false)
    }
  }

  const handleMessageClick = () => {
    if (!user || !token) {
      guardNavigate('/login', 'Vui lòng đăng nhập để nhắn tin với người dùng này.')
      return
    }
    openProjectChat({
      projectId: null,
      peerId: targetUserId,
      peerLabel: targetUserName,
    })
  }

  if (relation?.status === 'accepted') {
    return (
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-300">
          ✓ Bạn bè
        </span>
        <button
          type="button"
          onClick={handleMessageClick}
          className="rounded-xl border border-[#FFB162] bg-[#FFB162] px-4 py-2 text-xs font-bold text-[#1B2632] transition-all duration-300 ease-in-out hover:-translate-y-0.5 hover:border-[#EEE9DF] hover:bg-[#EEE9DF]"
        >
          💬 Nhắn tin
        </button>
      </div>
    )
  }

  const isSentPending = relation?.status === 'pending' && relation.is_requester
  const isIncomingPending = relation?.status === 'pending' && !relation.is_requester

  return (
    <button
      type="button"
      disabled={busy || Boolean(isSentPending)}
      onClick={handleFriendClick}
      className={`rounded-xl border px-4 py-2 text-xs font-bold transition-all duration-300 ease-in-out ${
        isSentPending
          ? 'cursor-default border-[#C9C1B1]/30 bg-[#1B2632]/80 text-[#C9C1B1] opacity-80'
          : 'border-[#FFB162] bg-[#FFB162] text-[#1B2632] hover:-translate-y-0.5 hover:border-[#EEE9DF] hover:bg-[#EEE9DF]'
      }`}
    >
      {busy
        ? 'Đang xử lý...'
        : isSentPending
          ? 'Đã gửi lời mời kết bạn'
          : isIncomingPending
            ? '✓ Chấp nhận kết bạn'
            : '+ Thêm bạn bè'}
    </button>
  )
}