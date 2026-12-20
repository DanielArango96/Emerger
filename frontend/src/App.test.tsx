import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import App from './App'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('App', () => {
  it('renders the EMERGER heading and the backend status on the home route', async () => {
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

    render(<App />)

    expect(screen.getByRole('heading', { name: 'EMERGER' })).toBeInTheDocument()
    expect(await screen.findByText(/base de datos conectada/i)).toBeInTheDocument()
  })
})
