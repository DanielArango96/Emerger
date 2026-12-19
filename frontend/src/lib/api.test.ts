import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApiError, apiFetch } from './api'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('apiFetch', () => {
  it('returns the parsed JSON body on success', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ status: 'ok' }), { status: 200 }),
    )

    await expect(apiFetch<{ status: string }>('/health')).resolves.toEqual({ status: 'ok' })
  })

  it('throws an ApiError carrying the HTTP status on failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('error', { status: 503 }))

    const request = apiFetch('/health')

    await expect(request).rejects.toBeInstanceOf(ApiError)
    await expect(request).rejects.toMatchObject({ status: 503 })
  })
})
