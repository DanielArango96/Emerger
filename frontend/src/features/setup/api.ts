import { apiFetch } from '../../lib/api'

export interface SetupPayload {
  email: string
  full_name: string
  password: string
}

export function requestSetup(payload: SetupPayload): Promise<unknown> {
  return apiFetch(
    '/api/v1/setup',
    { method: 'POST', body: JSON.stringify(payload) },
    { skipAuth: true },
  )
}
