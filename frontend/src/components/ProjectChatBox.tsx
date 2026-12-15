import { useEffect, useState, type FormEvent } from 'react'
import { apiRequest } from '../api/client'
import { useAuth } from '../context/AuthContext'
import UserAvatarBadge from './UserAvatarBadge'

interface ChatMessageItem {
  id: number
  project_id: number
  sender_id: number
  receiver_id: number
  content: string
  created_at: string
}

interface FriendStatusResponse {
  status: 'self' | 'none' | 'pending' | 'accepted' | 'rejected'
  friendship_id: number | null
  is_requester?: boolean
}

interface ProjectChatBoxProps {
  projectId: number
  peerId: number
  peerLabel?: string
}

export default function ProjectChatBox({
  projectId,
  peerId,
  peerLabel,
}: ProjectChatBoxProps) {
  const { user, token } = useAuth()
  const [friendState, setFriendState] = useState<FriendStatusResponse>({
    status: 'none',
    friendship_id: null,
  })
  const [messages, setMessages] = useState<ChatMessageItem[]>([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [friendBusy, setFriendBusy] = useState(false)

  const loadFriendStatus = async () => {
    if (!token || !peerId || user?.id === peerId) return
    try {
      const res = await apiRequest<FriendStatusResponse>(
        `/social/friends/status/${peerId}`,
        {},
        token
      )
      setFriendState(res)
    } catch {
      // Bỏ qua nếu chưa có endpoint
    }
  }

  const loadMessages = async () => {
    if (!token || !projectId || !peerId) return
    try {
      const list = await apiRequest<ChatMessageItem[]>(
        `/social/messages?project_id=${projectId}&peer_id=${peerId}`,
        {},
        token
      )
      setMessages(list)
    } catch {
      // Bỏ qua nếu chưa có endpoint
    }
  }

  useEffect(() => {
    loadFriendStatus()
    loadMessages()
  }, [token, projectId, peerId, user?.id])

  const handleFriendAction = async () => {
    if (!token || friendBusy) return
    setFriendBusy(true)
    try {
      if (friendState.status === 'pending' && !friendState.is_requester && friendState.friendship_id) {
        await apiRequest(`/social/friends/${friendState.friendship_id}/accept`, { method: 'POST' }, token)
      } else {
        await apiRequest(
          '/social/friends/request',
          { method: 'POST', body: JSON.stringify({ target_user_id: peerId }) },
          token
        )
      }
      await loadFriendStatus()
    } finally {
      setFriendBusy(false)
    }
  }

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault()
    if (!token || !draft.trim() || sending) return
    setSending(true)
    try {
      const created = await apiRequest<ChatMessageItem>(
        '/social/messages',
        {
          method: 'POST',
          body: JSON.stringify({
            project_id: projectId,
            receiver_id: peerId,
            content: draft.trim(),
          }),
        },
        token
      )
      setMessages((prev) => [...prev, created])
      setDraft('')
    } finally {
      setSending(false)
    }
  }

  if (!user || user.id === peerId) return null

  return (
    <section className="space-y-4 rounded-3xl border border-[#C9C1B1]/20 bg-[#2C3B4D] p-6 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C9C1B1]/15 pb-4">
        <div className="space-y-1">
          <h2 className="text-base font-extrabold text-[#EEE9DF]">
            Kết bạn &amp; Trao đổi dự án
          </h2>
          <UserAvatarBadge
            userId={peerId}
            fallbackLabel={peerLabel || `Người dùng #${peerId}`}
            subtitle="Nhấn vào tên hoặc avatar để xem hồ sơ"
          />
        </div>

        <button
          type="button"
          disabled={friendBusy || friendState.status === 'accepted' || (friendState.status === 'pending' && Boolean(friendState.is_requester))}
          onClick={handleFriendAction}
          className="rounded-xl border border-[#FFB162] bg-[#FFB162] px-4 py-2 text-xs font-bold text-[#1B2632] transition-all hover:bg-[#EEE9DF] disabled:cursor-default disabled:opacity-70"
        >
          {friendState.status === 'accepted'
            ? '✓ Đã là bạn bè'
            : friendState.status === 'pending' && friendState.is_requester
              ? 'Đã gửi lời mời kết bạn'
              : friendState.status === 'pending' && !friendState.is_requester
                ? 'Chấp nhận kết bạn'
                : '+ Kết bạn'}
        </button>
      </div>

      <div className="max-h-72 space-y-2.5 overflow-y-auto rounded-2xl border border-[#C9C1B1]/15 bg-[#1B2632] p-4">
        {messages.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#C9C1B1]">
            Chưa có tin nhắn nào trong dự án này. Hãy bắt đầu trao đổi tiến độ!
          </p>
        ) : (
          messages.map((m) => {
            const mine = m.sender_id === user.id
            return (
              <div
                key={m.id}
                className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed sm:text-sm ${
                    mine
                      ? 'bg-[#FFB162] font-medium text-[#1B2632]'
                      : 'bg-[#2C3B4D] text-[#EEE9DF]'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            )
          })
        )}
      </div>

      <form onSubmit={handleSendMessage} className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Nhập tin nhắn trao đổi về dự án..."
          className="flex-1 rounded-xl border border-[#C9C1B1]/25 bg-[#1B2632] px-4 py-2.5 text-xs text-[#EEE9DF] placeholder-[#C9C1B1]/50 focus:border-[#FFB162] focus:outline-none sm:text-sm"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className="rounded-xl border border-[#FFB162] bg-[#FFB162] px-5 py-2.5 text-xs font-bold text-[#1B2632] transition-all hover:bg-[#EEE9DF] disabled:opacity-60"
        >
          {sending ? 'Đang gửi...' : 'Gửi'}
        </button>
      </form>
    </section>
  )
}