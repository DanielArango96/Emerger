import { apiFetch } from '../../lib/api'
import type { TokenResponse } from './types'

export function requestLogin(email: string, password: string): Promise<TokenResponse> {
  return apiFetch<TokenResponse>(
    '/api/v1/auth/login',
    { method: 'POST', body: JSON.stringify({ email, password }) },
    { skipAuth: true },
  )
}

export function requestRefresh(): Promise<TokenResponse> {
  return apiFetch<TokenResponse>('/api/v1/auth/refresh', { method: 'POST' }, { skipAuth: true })
}

export function requestLogout(): Promise<void> {
  return apiFetch<void>('/api/v1/auth/logout', { method: 'POST' }, { skipAuth: true })
}
