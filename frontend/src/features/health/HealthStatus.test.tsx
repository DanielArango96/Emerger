import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { HealthStatus } from './HealthStatus'

function renderWithClient() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <HealthStatus />
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('HealthStatus', () => {
  it('shows the connected state when the API and database are up', async () => {
    const body = {
      status: 'ok',
      database: 'up',
      app: 'Emerger API',
      version: '0.1.0',
      environment: 'development',
    }
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(body), { status: 200 }),
    )

    renderWithClient()

    expect(await screen.findByText(/base de datos conectada/i)).toBeInTheDocument()
  })

  it('warns when the API answers but the database is down', async () => {
    const body = { status: 'degraded', database: 'down' }
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(body), { status: 503 }),
    )

    renderWithClient()

    expect(await screen.findByText(/la base de datos no/i)).toBeInTheDocument()
  })

  it('shows an error when the API cannot be reached', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))

    renderWithClient()

    expect(await screen.findByText(/no se pudo conectar con la api/i)).toBeInTheDocument()
  })
})
