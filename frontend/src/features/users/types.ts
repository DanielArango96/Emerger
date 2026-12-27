export interface UserOut {
  id: string
  email: string
  full_name: string
  role: string
  is_active: boolean
  locked: boolean
  last_login_at: string | null
  created_at: string
}

export interface UserPage {
  items: UserOut[]
  total: number
  page: number
  page_size: number
}

export interface RoleOut {
  id: string
  name: string
  description: string
}

export interface UserFilters {
  q: string
  roleId: string
  status: 'all' | 'active' | 'inactive'
  page: number
}

export const PAGE_SIZE = 10
