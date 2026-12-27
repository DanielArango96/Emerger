import { apiFetch } from '../../lib/api'
import { PAGE_SIZE, type RoleOut, type UserFilters, type UserOut, type UserPage } from './types'

export function fetchUsers(filters: UserFilters): Promise<UserPage> {
  const params = new URLSearchParams({ page: String(filters.page), page_size: String(PAGE_SIZE) })
  if (filters.q.trim()) {
    params.set('q', filters.q.trim())
  }
  if (filters.roleId) {
    params.set('role_id', filters.roleId)
  }
  if (filters.status !== 'all') {
    params.set('is_active', String(filters.status === 'active'))
  }
  return apiFetch<UserPage>(`/api/v1/users?${params.toString()}`)
}

export function fetchRoles(): Promise<RoleOut[]> {
  return apiFetch<RoleOut[]>('/api/v1/users/roles')
}

export interface CreateUserPayload {
  email: string
  full_name: string
  password: string
  role_id: string
}

export function createUser(payload: CreateUserPayload): Promise<UserOut> {
  return apiFetch<UserOut>('/api/v1/users', { method: 'POST', body: JSON.stringify(payload) })
}

export interface UpdateUserPayload {
  full_name?: string
  role_id?: string
  is_active?: boolean
}

export function updateUser(id: string, payload: UpdateUserPayload): Promise<UserOut> {
  return apiFetch<UserOut>(`/api/v1/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function resetPassword(id: string, password: string): Promise<void> {
  return apiFetch<void>(`/api/v1/users/${id}/password`, {
    method: 'POST',
    body: JSON.stringify({ password }),
  })
}
