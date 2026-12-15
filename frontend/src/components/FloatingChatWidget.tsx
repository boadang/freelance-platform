import { useState, type FormEvent } from 'react'
import { useAuth } from '../context/AuthContext'
import { useChat } from '../context/ChatContext'
import UserAvatarBadge from './UserAvatarBadge'

export default function FloatingChatWidget() {
  const { user, token } = useAuth()
  const {
    isOpen,
    setIsOpen,
    activeTarget,
    openProjectChat,
    messages,
    loadingMessages,
    sending,
    sendMessage,
    unreadMessages,
    clearUnreadMessages,
    friends,
    sendFriendRequest,
    acceptFriendRequest,
  } = useChat()

  const [tab, setTab] = useState<'chat' | 'friends'>('chat')
  const [draft, setDraft] = useState('')
  const [friendBusyId, setFriendBusyId] = useState<number | null>(null)

  if (!user || !token) return null

  const currentRelation = activeTarget
    ? friends.find((f) => f.peer_id === activeTarget.peerId)
    : undefined

  const pendingIncomingCount = friends.filter(
    (f) => f.status === 'pending' && !f.is_requester
  ).length

  const totalBadgeCount = unreadMessages + pendingIncomingCount

  const handleExpand = () => {
    setIsOpen(true)
    clearUnreadMessages()
  }

  const handleFriendBtn = async () => {
    if (!activeTarget || friendBusyId !== null) return
    setFriendBusyId(activeTarget.peerId)
    try {
      if (currentRelation?.status === 'pending' && !currentRelation.is_requester) {
        await acceptFriendRequest(currentRelation.id)
      } else {
        await sendFriendRequest(activeTarget.peerId)
      }
    } finally {
      setFriendBusyId(null)
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!draft.trim()) return
    const text = draft
    setDraft('')
    await sendMessage(text)
  }

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={handleExpand}
        className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-full border border-[#FFB162] bg-[#1B2632] px-4 py-3 text-xs font-bold text-[#EEE9DF] shadow-2xl transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#FFB162] hover:text-[#1B2632]"
      >
        <span>💬 Chat &amp; Bạn bè</span>
        {totalBadgeCount > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#A35139] px-1.5 text-[11px] font-extrabold text-[#EEE9DF]">
            {totalBadgeCount}
          </span>
        )}
      </button>
    )
  }

  return (
    <aside className="fixed bottom-5 right-5 z-50 flex w-[360px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-3xl border border-[#C9C1B1]/25 bg-[#2C3B4D] shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#C9C1B1]/15 bg-[#1B2632] px-4 py-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab('chat')}
            className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors ${
              tab === 'chat'
                ? 'bg-[#FFB162] text-[#1B2632]'
                : 'text-[#C9C1B1] hover:text-[#EEE9DF]'
            }`}
          >
            Trò chuyện
          </button>
          <button
            type="button"
            onClick={() => setTab('friends')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition-colors ${
              tab === 'friends'
                ? 'bg-[#FFB162] text-[#1B2632]'
                : 'text-[#C9C1B1] hover:text-[#EEE9DF]'
            }`}
          >
            <span>Bạn bè ({friends.filter((f) => f.status === 'accepted').length})</span>
            {pendingIncomingCount > 0 && (
              <span className="rounded-full bg-[#A35139] px-1.5 text-[10px] text-[#EEE9DF]">
                {pendingIncomingCount}
              </span>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label="Thu gọn khung chat"
          className="rounded-lg px-2 py-1 text-xs font-bold text-[#C9C1B1] hover:bg-[#2C3B4D] hover:text-[#EEE9DF]"
        >
          ✕
        </button>
      </div>

      {/* Tab Trò chuyện */}
      {tab === 'chat' && (
        <div className="flex flex-col">
          {!activeTarget ? (
            <div className="space-y-2 p-5 text-center text-xs text-[#C9C1B1]">
              <p>
                Chuyển sang tab <strong>Bạn bè</strong> để nhắn tin trực tiếp với bạn bè bất cứ
                lúc nào, hoặc bấm <strong>Nhắn tin</strong> trong trang chi tiết dự án.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 border-b border-[#C9C1B1]/15 bg-[#2C3B4D]/80 px-4 py-2.5">
                <UserAvatarBadge
                  userId={activeTarget.peerId}
                  fallbackLabel={activeTarget.peerLabel}
                  subtitle={
                    activeTarget.projectId != null
                      ? `Dự án #${activeTarget.projectId}`
                      : 'Chat trực tiếp (Bạn bè)'
                  }
                />

                <button
                  type="button"
                  disabled={
                    friendBusyId === activeTarget.peerId ||
                    currentRelation?.status === 'accepted' ||
                    (currentRelation?.status === 'pending' && currentRelation.is_requester)
                  }
                  onClick={handleFriendBtn}
                  className="shrink-0 rounded-lg border border-[#FFB162]/60 bg-[#1B2632] px-2.5 py-1 text-[11px] font-bold text-[#FFB162] hover:bg-[#FFB162] hover:text-[#1B2632] disabled:cursor-default disabled:opacity-75"
                >
                  {friendBusyId === activeTarget.peerId
                    ? 'Đang xử lý...'
                    : currentRelation?.status === 'accepted'
                      ? 'Đã kết bạn'
                      : currentRelation?.status === 'pending' && currentRelation.is_requester
                        ? 'Đã gửi kết bạn'
                        : currentRelation?.status === 'pending' && !currentRelation.is_requester
                          ? 'Đồng ý kết bạn'
                          : '+ Kết bạn'}
                </button>
              </div>

              <div className="h-64 space-y-2 overflow-y-auto bg-[#1B2632] p-3.5">
                {loadingMessages ? (
                  <p className="py-8 text-center text-xs text-[#C9C1B1]">Đang tải tin nhắn...</p>
                ) : messages.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#C9C1B1]">
                    Chưa có tin nhắn nào. Hãy bắt đầu cuộc trò chuyện ngay!
                  </p>
                ) : (
                  messages.map((m) => {
                    const mine = m.sender_id === user.id
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                      >
                        {m.project_id != null && (
                          <span className="mb-0.5 px-1 text-[10px] text-[#C9C1B1]/75">
                            Dự án #{m.project_id}
                          </span>
                        )}
                        <div
                          className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                            mine
                              ? 'bg-[#FFB162] font-semibold text-[#1B2632]'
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

              <form
                onSubmit={handleSubmit}
                className="flex gap-2 border-t border-[#C9C1B1]/15 bg-[#2C3B4D] p-3"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Nhập tin nhắn..."
                  className="flex-1 rounded-xl border border-[#C9C1B1]/25 bg-[#1B2632] px-3 py-2 text-xs text-[#EEE9DF] placeholder-[#C9C1B1]/50 focus:border-[#FFB162] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="rounded-xl bg-[#FFB162] px-3.5 py-2 text-xs font-bold text-[#1B2632] hover:bg-[#EEE9DF] disabled:opacity-50"
                >
                  Gửi
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {/* Tab Bạn bè / Lời mời kết bạn */}
      {tab === 'friends' && (
        <div className="max-h-80 space-y-2.5 overflow-y-auto bg-[#1B2632] p-3.5">
          {friends.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#C9C1B1]">
              Chưa có danh sách bạn bè hoặc lời mời kết bạn.
            </p>
          ) : (
            friends.map((rel) => (
              <div
                key={rel.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[#C9C1B1]/15 bg-[#2C3B4D] p-2.5"
              >
                <UserAvatarBadge
                  userId={rel.peer_id}
                  subtitle={
                    rel.status === 'accepted'
                      ? 'Bạn bè'
                      : rel.is_requester
                        ? 'Đã gửi lời mời'
                        : 'Muốn kết bạn'
                  }
                />

                {rel.status === 'pending' && !rel.is_requester && (
                  <button
                    type="button"
                    onClick={() => acceptFriendRequest(rel.id)}
                    className="rounded-lg bg-[#FFB162] px-2.5 py-1 text-[11px] font-bold text-[#1B2632] hover:bg-[#EEE9DF]"
                  >
                    Chấp nhận
                  </button>
                )}

                {rel.status === 'accepted' && (
                  <button
                    type="button"
                    onClick={() => {
                      openProjectChat({
                        projectId: null,
                        peerId: rel.peer_id,
                      })
                      setTab('chat')
                    }}
                    className="rounded-lg border border-[#FFB162]/60 bg-[#1B2632] px-2.5 py-1 text-[11px] font-bold text-[#FFB162] hover:bg-[#FFB162] hover:text-[#1B2632]"
                  >
                    Nhắn tin
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </aside>
  )
}