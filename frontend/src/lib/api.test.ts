import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApiError, apiFetch, configureAuth } from './api'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status })
}

const EXPIRED = { code: 'unauthorized', message: 'Expired.', details: null, request_id: 'r1' }

function sentHeaders(spy: { mock: { calls: unknown[][] } }, call = 0): Headers {
  const init = spy.mock.calls[call]?.[1] as RequestInit | undefined
  return new Headers(init?.headers)
}

afterEach(() => {
  vi.restoreAllMocks()
  configureAuth(null)
})

describe('apiFetch', () => {
  it('returns the parsed JSON body on success', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json({ status: 'ok' }))

    await expect(apiFetch<{ status: string }>('/health')).resolves.toEqual({ status: 'ok' })
  })

  it('throws an ApiError carrying the HTTP status when the body is not JSON', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      async () => new Response('error', { status: 503 }),
    )

    const request = apiFetch('/health')

    await expect(request).rejects.toBeInstanceOf(ApiError)
    await expect(request).rejects.toMatchObject({ status: 503, code: 'http_error' })
  })

  it('reads the uniform error body of the API', async () => {
    const body = {
      code: 'conflict',
      message: 'Taken.',
      details: { field: 'email' },
      request_id: 'abc',
    }
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(body, 409))

    await expect(apiFetch('/api/v1/users')).rejects.toMatchObject({
      status: 409,
      code: 'conflict',
      message: 'Taken.',
      details: { field: 'email' },
      requestId: 'abc',
    })
  })

  it('returns undefined for an empty 204 response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }))

    await expect(apiFetch<void>('/api/v1/auth/logout', { method: 'POST' })).resolves.toBeUndefined()
  })

  it('sends credentials so the refresh cookie travels', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json({}))

    await apiFetch('/health')

    expect(spy.mock.calls[0]?.[1]).toMatchObject({ credentials: 'include' })
  })

  it('attaches the bearer token when there is a session', async () => {
    configureAuth({
      getAccessToken: () => 'my-token',
      refresh: vi.fn(),
      onSessionExpired: vi.fn(),
    })
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json({}))

    await apiFetch('/api/v1/auth/me')

    expect(sentHeaders(spy).get('Authorization')).toBe('Bearer my-token')
  })

  it('does not attach the token with skipAuth', async () => {
    configureAuth({
      getAccessToken: () => 'my-token',
      refresh: vi.fn(),
      onSessionExpired: vi.fn(),
    })
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json({}))

    await apiFetch('/api/v1/auth/login', { method: 'POST' }, { skipAuth: true })

    expect(sentHeaders(spy).get('Authorization')).toBeNull()
  })

  it('renews the session once on 401 and repeats the request with the new token', async () => {
    const refresh = vi.fn().mockResolvedValue('new-token')
    configureAuth({
      getAccessToken: () => 'old-token',
      refresh,
      onSessionExpired: vi.fn(),
    })
    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(json(EXPIRED, 401))
      .mockResolvedValueOnce(json({ ok: true }))

    await expect(apiFetch('/api/v1/auth/me')).resolves.toEqual({ ok: true })

    expect(refresh).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledTimes(2)
    expect(sentHeaders(spy, 0).get('Authorization')).toBe('Bearer old-token')
    expect(sentHeaders(spy, 1).get('Authorization')).toBe('Bearer new-token')
  })

  it('never retries more than once', async () => {
    const refresh = vi.fn().mockResolvedValue('new-token')
    configureAuth({
      getAccessToken: () => 'old-token',
      refresh,
      onSessionExpired: vi.fn(),
    })
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json(EXPIRED, 401))

    await expect(apiFetch('/api/v1/auth/me')).rejects.toMatchObject({ status: 401 })

    expect(refresh).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledTimes(2)
  })

  it('notifies when the session cannot be renewed', async () => {
    const onSessionExpired = vi.fn()
    configureAuth({
      getAccessToken: () => 'old-token',
      refresh: vi.fn().mockResolvedValue(null),
      onSessionExpired,
    })
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(EXPIRED, 401))

    await expect(apiFetch('/api/v1/auth/me')).rejects.toBeInstanceOf(ApiError)

    expect(onSessionExpired).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('does not try to renew the session with skipAuth', async () => {
    const refresh = vi.fn()
    configureAuth({
      getAccessToken: () => null,
      refresh,
      onSessionExpired: vi.fn(),
    })
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(EXPIRED, 401))

    await expect(
      apiFetch('/api/v1/auth/login', { method: 'POST' }, { skipAuth: true }),
    ).rejects.toMatchObject({ status: 401 })

    expect(refresh).not.toHaveBeenCalled()
  })
})
