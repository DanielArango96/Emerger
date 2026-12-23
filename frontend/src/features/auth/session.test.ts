import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError, apiFetch, configureAuth } from '../../lib/api'
import { queryClient } from '../../lib/queryClient'
import { useAuthStore } from './authStore'
import { bootstrapSession, installAuthHandlers, login, logout, refreshSession } from './session'

const USER = {
  id: 'u1',
  email: 'ana@example.com',
  full_name: 'Ana',
  role: 'admin',
  permissions: ['users:read'],
}
const SESSION = { access_token: 'access-1', token_type: 'bearer', expires_in: 900, user: USER }
const REFRESH_REJECTED = {
  code: 'invalid_refresh_token',
  message: 'Sign in again.',
  details: null,
  request_id: 'r1',
}
const BAD_CREDENTIALS = {
  code: 'invalid_credentials',
  message: 'Invalid email or password.',
  details: null,
  request_id: 'r2',
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status })
}

beforeEach(() => {
  useAuthStore.setState({ status: 'loading', accessToken: null, user: null })
  installAuthHandlers()
})

afterEach(() => {
  vi.restoreAllMocks()
  configureAuth(null)
  queryClient.clear()
})

describe('session bootstrap', () => {
  it('recovers the session from the refresh cookie', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json(SESSION))

    await bootstrapSession()

    const state = useAuthStore.getState()
    expect(state.status).toBe('authenticated')
    expect(state.accessToken).toBe('access-1')
    expect(state.user).toEqual(USER)
  })

  it('stores nothing in the browser storage', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json(SESSION))

    await bootstrapSession()

    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('becomes anonymous when there is no valid session', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json(REFRESH_REJECTED, 401))

    await bootstrapSession()

    const state = useAuthStore.getState()
    expect(state.status).toBe('anonymous')
    expect(state.accessToken).toBeNull()
  })

  it('becomes anonymous when the API cannot be reached', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))

    await bootstrapSession()

    expect(useAuthStore.getState().status).toBe('anonymous')
  })

  it('shares a single request between concurrent renewals', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json(SESSION))

    await Promise.all([refreshSession(), refreshSession(), bootstrapSession()])

    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('makes a new request once the previous renewal finished', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json(SESSION))

    await refreshSession()
    await refreshSession()

    expect(spy).toHaveBeenCalledTimes(2)
  })
})

describe('login and logout', () => {
  it('login stores the session in memory and returns the user', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json(SESSION))

    const user = await login('ana@example.com', 'a-long-password')

    expect(user).toEqual(USER)
    expect(useAuthStore.getState().accessToken).toBe('access-1')
    const [url, init] = spy.mock.calls[0] ?? []
    expect(String(url)).toMatch(/\/api\/v1\/auth\/login$/)
    expect(JSON.parse(String((init as RequestInit).body))).toEqual({
      email: 'ana@example.com',
      password: 'a-long-password',
    })
  })

  it('a failed login does not trigger a session renewal and keeps the user out', async () => {
    useAuthStore.getState().clearSession()
    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => json(BAD_CREDENTIALS, 401))

    await expect(login('ana@example.com', 'wrong-password')).rejects.toMatchObject({
      status: 401,
      code: 'invalid_credentials',
    })

    expect(spy).toHaveBeenCalledTimes(1)
    expect(useAuthStore.getState().accessToken).toBeNull()
  })

  it('logout calls the API and clears the session and the cached data', async () => {
    useAuthStore.getState().setSession('access-1', USER)
    queryClient.setQueryData(['private'], 'secret')
    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => new Response(null, { status: 204 }))

    await logout()

    const [url, init] = spy.mock.calls[0] ?? []
    expect(String(url)).toMatch(/\/api\/v1\/auth\/logout$/)
    expect((init as RequestInit).method).toBe('POST')
    expect(useAuthStore.getState().status).toBe('anonymous')
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(queryClient.getQueryData(['private'])).toBeUndefined()
  })

  it('logout clears the local session even when the request fails', async () => {
    useAuthStore.getState().setSession('access-1', USER)
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))

    await logout()

    expect(useAuthStore.getState().status).toBe('anonymous')
  })
})

describe('automatic renewal', () => {
  it('renews the session transparently when the access token expired', async () => {
    useAuthStore.getState().setSession('expired-token', USER)
    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(json(REFRESH_REJECTED, 401))
      .mockResolvedValueOnce(json({ ...SESSION, access_token: 'access-2' }))
      .mockResolvedValueOnce(json({ ok: true }))

    await expect(apiFetch('/api/v1/auth/me')).resolves.toEqual({ ok: true })

    expect(useAuthStore.getState().accessToken).toBe('access-2')
    const retryInit = spy.mock.calls[2]?.[1] as RequestInit
    expect(new Headers(retryInit.headers).get('Authorization')).toBe('Bearer access-2')
  })

  it('signs the user out when the session cannot be renewed', async () => {
    useAuthStore.getState().setSession('expired-token', USER)
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json(REFRESH_REJECTED, 401))

    await expect(apiFetch('/api/v1/auth/me')).rejects.toBeInstanceOf(ApiError)

    expect(useAuthStore.getState().status).toBe('anonymous')
    expect(useAuthStore.getState().accessToken).toBeNull()
  })
})
