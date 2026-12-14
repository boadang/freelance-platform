import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { apiRequest } from '../api/client'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'

export interface ChatMessageItem {
  id: number
  project_id: number | null
  sender_id: number
  receiver_id: number
  content: string
  created_at: string
}

export interface FriendRelationItem {
  id: number
  requester_id: number
  addressee_id: number
  status: 'pending' | 'accepted' | 'rejected'
  peer_id: number
  is_requester: boolean
}

export interface ActiveChatTarget {
  projectId?: number | null
  peerId: number
  peerLabel?: string
}

interface ChatContextValue {
  isOpen: boolean
  setIsOpen: (open: boolean) => void
  activeTarget: ActiveChatTarget | null
  openProjectChat: (target: ActiveChatTarget) => void
  messages: ChatMessageItem[]
  loadingMessages: boolean
  sending: boolean
  sendMessage: (content: string) => Promise<void>
  refreshMessages: (options?: { silent?: boolean }) => Promise<void>
  unreadMessages: number
  clearUnreadMessages: () => void
  friends: FriendRelationItem[]
  sendFriendRequest: (targetUserId: number) => Promise<void>
  acceptFriendRequest: (friendshipId: number) => Promise<void>
  refreshFriends: () => Promise<void>
}

const ChatContext = createContext<ChatContextValue | null>(null)

export function ChatProvider({ children }: { children: ReactNode }) {
  const { user, token } = useAuth()
  const { showToast } = useToast()

  const [isOpen, setIsOpen] = useState(false)
  const [activeTarget, setActiveTarget] = useState<ActiveChatTarget | null>(null)
  const [messages, setMessages] = useState<ChatMessageItem[]>([])
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [unreadMessages, setUnreadMessages] = useState(0)
  const [friends, setFriends] = useState<FriendRelationItem[]>([])

  const isOpenRef = useRef(isOpen)
  isOpenRef.current = isOpen

  const lastSeenIncomingCountRef = useRef(0)
  const isPollingMessagesRef = useRef(false)

  const clearUnreadMessages = useCallback(() => {
    setUnreadMessages(0)
  }, [])

  const openProjectChat = useCallback((target: ActiveChatTarget) => {
    if (!user || target.peerId === user.id) return
    setActiveTarget(target)
    setIsOpen(true)
    setUnreadMessages(0)
  }, [user])

  const refreshMessages = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!token || !activeTarget || !user) return
      if (isPollingMessagesRef.current) return

      isPollingMessagesRef.current = true
      if (!options?.silent) {
        setLoadingMessages(true)
      }

      try {
        const projectQuery =
          activeTarget.projectId != null ? `project_id=${activeTarget.projectId}&` : ''

        const list = await apiRequest<ChatMessageItem[]>(
          `/social/messages?${projectQuery}peer_id=${activeTarget.peerId}`,
          {},
          token
        )
        setMessages(list)

        const incomingFromOthers = list.filter((m) => m.sender_id !== user.id)
        if (incomingFromOthers.length > lastSeenIncomingCountRef.current) {
          const latest = incomingFromOthers[incomingFromOthers.length - 1]
          lastSeenIncomingCountRef.current = incomingFromOthers.length

          const isViewingThisThread =
            isOpenRef.current &&
            activeTarget.peerId === latest.sender_id &&
            (activeTarget.projectId ?? null) === (latest.project_id ?? null)

          if (!isViewingThisThread) {
            if (!isOpenRef.current) {
              setUnreadMessages((prev) => prev + 1)
            }
            const title =
              latest.project_id != null
                ? `Tin nhắn mới trong Dự án #${latest.project_id}`
                : 'Tin nhắn mới từ bạn bè'
            showToast(title, latest.content, 'info')
          }
        }
      } catch {
        // Bỏ qua lỗi tạm thời khi polling
      } finally {
        if (!options?.silent) {
          setLoadingMessages(false)
        }
        isPollingMessagesRef.current = false
      }
    },
    [token, activeTarget, user, showToast]
  )

  const refreshFriends = useCallback(async () => {
    if (!token || !user) return
    try {
      const raw = await apiRequest<
        Array<{
          id: number
          requester_id: number
          addressee_id: number
          status: 'pending' | 'accepted' | 'rejected'
        }>
      >('/social/friends', {}, token)

      setFriends(
        raw.map((item) => ({
          ...item,
          is_requester: item.requester_id === user.id,
          peer_id: item.requester_id === user.id ? item.addressee_id : item.requester_id,
        }))
      )
    } catch {
      // Bỏ qua nếu endpoint chưa sẵn sàng
    }
  }, [token, user])

  // Khởi tạo & polling danh sách bạn bè mỗi 5 giây
  useEffect(() => {
    if (!user || !token) {
      setIsOpen(false)
      setActiveTarget(null)
      setMessages([])
      setFriends([])
      setUnreadMessages(0)
      lastSeenIncomingCountRef.current = 0
      return
    }

    refreshFriends()
    const friendTimer = window.setInterval(() => {
      refreshFriends()
    }, 5000)

    return () => window.clearInterval(friendTimer)
  }, [user?.id, token, refreshFriends])

  // Tải lại tin nhắn khi đổi projectId hoặc peerId
  useEffect(() => {
    lastSeenIncomingCountRef.current = 0
    setMessages([])
    if (token && activeTarget && user) {
      refreshMessages()
    }
  }, [token, activeTarget?.projectId, activeTarget?.peerId, user?.id, refreshMessages])

  // Polling tin nhắn mới mỗi 3 giây khi đang có activeTarget
  useEffect(() => {
    if (!token || !activeTarget || !user) return

    const msgTimer = window.setInterval(() => {
      refreshMessages({ silent: true })
    }, 3000)

    return () => window.clearInterval(msgTimer)
  }, [token, activeTarget, user, refreshMessages])

  const sendMessage = useCallback(
    async (content: string) => {
      if (!token || !activeTarget || !content.trim() || sending) return
      setSending(true)
      try {
        const created = await apiRequest<ChatMessageItem>(
          '/social/messages',
          {
            method: 'POST',
            body: JSON.stringify({
              project_id: activeTarget.projectId ?? null,
              receiver_id: activeTarget.peerId,
              content: content.trim(),
            }),
          },
          token
        )
        setMessages((prev) => {
          const next = [...prev, created]
          if (user) {
            lastSeenIncomingCountRef.current = next.filter(
              (m) => m.sender_id !== user.id
            ).length
          }
          return next
        })
      } catch (err) {
        showToast(
          'Gửi tin nhắn thất bại',
          err instanceof Error ? err.message : 'Vui lòng thử lại',
          'error'
        )
      } finally {
        setSending(false)
      }
    },
    [token, activeTarget, sending, user, showToast]
  )

  const sendFriendRequest = useCallback(
    async (targetUserId: number) => {
      if (!token) return
      try {
        await apiRequest(
          '/social/friends/request',
          { method: 'POST', body: JSON.stringify({ target_user_id: targetUserId }) },
          token
        )
        await refreshFriends()
        showToast('Đã gửi lời mời kết bạn', undefined, 'success')
      } catch (err) {
        showToast(
          'Không thể gửi lời mời kết bạn',
          err instanceof Error ? err.message : 'Vui lòng thử lại',
          'error'
        )
      }
    },
    [token, refreshFriends, showToast]
  )

  const acceptFriendRequest = useCallback(
    async (friendshipId: number) => {
      if (!token) return
      try {
        await apiRequest(`/social/friends/${friendshipId}/accept`, { method: 'POST' }, token)
        await refreshFriends()
        showToast('Đã chấp nhận kết bạn', undefined, 'success')
      } catch (err) {
        showToast(
          'Không thể chấp nhận kết bạn',
          err instanceof Error ? err.message : 'Vui lòng thử lại',
          'error'
        )
      }
    },
    [token, refreshFriends, showToast]
  )

  return (
    <ChatContext.Provider
      value={{
        isOpen,
        setIsOpen,
        activeTarget,
        openProjectChat,
        messages,
        loadingMessages,
        sending,
        sendMessage,
        refreshMessages,
        unreadMessages,
        clearUnreadMessages,
        friends,
        sendFriendRequest,
        acceptFriendRequest,
        refreshFriends,
      }}
    >
      {children}
    </ChatContext.Provider>
  )
}

export function useChat() {
  const ctx = useContext(ChatContext)
  if (!ctx) throw new Error('useChat must be used inside ChatProvider')
  return ctx
}