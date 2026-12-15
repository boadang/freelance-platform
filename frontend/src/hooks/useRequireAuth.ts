import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

export function useRequireAuth() {
  const { user, token } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  const isAuthenticated = Boolean(user && token)

  const guardNavigate = useCallback(
    (to: string, message = 'Vui lòng đăng nhập để sử dụng dịch vụ này') => {
      if (isAuthenticated) {
        navigate(to)
        return true
      }

      showToast('Yêu cầu đăng nhập', message, 'info')
      navigate('/login', {
        state: { from: to || location.pathname },
      })
      return false
    },
    [isAuthenticated, navigate, location.pathname, showToast]
  )

  return { isAuthenticated, guardNavigate }
}