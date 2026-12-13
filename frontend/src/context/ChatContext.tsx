import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { apiRequest } from '../api/client'
import { useAuth } from './AuthContext'

export interface ChatMessageItem {
  id: number
  project_id: number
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
  projectId: number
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
  refreshMessages: () => Promise<void>
  friends: FriendRelationItem[]
  sendFriendRequest: (targetUserId: number) => Promise<void>
  acceptFriendRequest: (friendshipId: number) => Promise<void>
  refreshFriends: () => Promise<void>
}

const ChatContext = createContext<ChatContextValue | null>(null)

export function ChatProvider({ children }: { children: ReactNode }) {
  const { user, token } = useAuth()
  const [isOpen, setIsOpen] = useState(false)
  const [activeTarget, setActiveTarget] = useState<ActiveChatTarget | null>(null)
  const [messages, setMessages] = useState<ChatMessageItem[]>([])
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [friends, setFriends] = useState<FriendRelationItem[]>([])

  const openProjectChat = useCallback((target: ActiveChatTarget) => {
    setActiveTarget(target)
    setIsOpen(true)
  }, [])

  const refreshMessages = useCallback(async () => {
    if (!token || !activeTarget) return
    setLoadingMessages(true)
    try {
      const list = await apiRequest<ChatMessageItem[]>(
        `/social/messages?project_id=${activeTarget.projectId}&peer_id=${activeTarget.peerId}`,
        {},
        token
      )
      setMessages(list)
    } catch {
      // Bỏ qua nếu chưa cấu hình endpoint
    } finally {
      setLoadingMessages(false)
    }
  }, [token, activeTarget])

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
      // Bỏ qua nếu chưa có endpoint
    }
  }, [token, user])

  useEffect(() => {
    if (!user || !token) {
      setIsOpen(false)
      setActiveTarget(null)
      setMessages([])
      setFriends([])
      return
    }
    refreshFriends()
  }, [user?.id, token, refreshFriends])

  useEffect(() => {
    if (!token || !activeTarget || !isOpen) return
    refreshMessages()
  }, [token, activeTarget, isOpen, refreshMessages])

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
              project_id: activeTarget.projectId,
              receiver_id: activeTarget.peerId,
              content: content.trim(),
            }),
          },
          token
        )
        setMessages((prev) => [...prev, created])
      } finally {
        setSending(false)
      }
    },
    [token, activeTarget, sending]
  )

  const sendFriendRequest = useCallback(
    async (targetUserId: number) => {
      if (!token) return
      await apiRequest(
        '/social/friends/request',
        { method: 'POST', body: JSON.stringify({ target_user_id: targetUserId }) },
        token
      )
      await refreshFriends()
    },
    [token, refreshFriends]
  )

  const acceptFriendRequest = useCallback(
    async (friendshipId: number) => {
      if (!token) return
      await apiRequest(`/social/friends/${friendshipId}/accept`, { method: 'POST' }, token)
      await refreshFriends()
    },
    [token, refreshFriends]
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