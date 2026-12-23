import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import App from './App'

const HEALTH = {
  status: 'ok',
  database: 'up',
  app: 'Emerger API',
  version: '0.1.0',
  environment: 'development',
}
const NO_SESSION = {
  code: 'invalid_refresh_token',
  message: 'No session.',
  details: null,
  request_id: 'test-request',
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('App', () => {
  it('renders the EMERGER heading and the backend status on the home route', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).includes('/api/v1/auth/refresh')) {
        return new Response(JSON.stringify(NO_SESSION), { status: 401 })
      }
      return new Response(JSON.stringify(HEALTH), { status: 200 })
    })

    render(<App />)

    expect(screen.getByRole('heading', { name: 'EMERGER' })).toBeInTheDocument()
    expect(await screen.findByText(/base de datos conectada/i)).toBeInTheDocument()
  })
})
