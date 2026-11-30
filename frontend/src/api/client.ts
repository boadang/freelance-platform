const API_BASE_URL = 'http://127.0.0.1:8000/api/v1'

function extractErrorMessage(detail: unknown, status: number): string {
  if (typeof detail === 'string' && detail.trim()) {
    return detail
  }

  if (Array.isArray(detail) && detail.length > 0) {
    const formatted = detail
      .map((item) => {
        if (typeof item === 'string') return item
        if (item && typeof item === 'object') {
          const loc = Array.isArray((item as { loc?: unknown[] }).loc)
            ? (item as { loc: unknown[] }).loc.filter((part) => part !== 'body').join('.')
            : ''
          const msg =
            typeof (item as { msg?: unknown }).msg === 'string'
              ? (item as { msg: string }).msg
              : 'Dữ liệu không hợp lệ'
          return loc ? `${loc}: ${msg}` : msg
        }
        return null
      })
      .filter(Boolean)

    if (formatted.length > 0) {
      return formatted.join(' • ')
    }
  }

  return `Lỗi hệ thống (${status})`
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  })

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    const message = extractErrorMessage(data?.detail, response.status)
    throw new Error(message)
  }

  return data as T
}