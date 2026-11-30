export type UserRole = 'client' | 'freelancer' | 'admin'

export interface User {
  id: number
  email: string
  full_name: string
  role: UserRole
  is_active: boolean
  headline?: string
  bio?: string
  location?: string
  website_url?: string
  skills?: string
  hourly_rate?: number | null
  is_available?: boolean
  company_name?: string
  industry?: string
  created_at: string
}

export interface UserProfileUpdate {
  full_name?: string
  headline?: string
  bio?: string
  location?: string
  website_url?: string
  skills?: string
  hourly_rate?: number | null
  is_available?: boolean
  company_name?: string
  industry?: string
}

export interface TokenResponse {
  access_token: string
  token_type: string
  user: User
}