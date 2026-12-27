import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from './App'
import { useAuthStore } from './features/auth/authStore'

const HEALTH = {
  status: 'ok',
  database: 'up',
  app: 'Emerger API',
  version: '0.1.0',
  environment: 'development',
}
const SESSION = {
  access_token: 'token',
  token_type: 'bearer',
  expires_in: 900,
  user: {
    id: 'u1',
    email: 'ana@example.com',
    full_name: 'Ana Pérez',
    role: 'admin',
    permissions: [],
  },
}

beforeEach(() => {
  useAuthStore.setState({ status: 'loading', accessToken: null, user: null })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('App', () => {
  it('recovers the session, then shows the home page with the backend status', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).includes('/api/v1/auth/refresh')) {
        return new Response(JSON.stringify(SESSION), { status: 200 })
      }
      return new Response(JSON.stringify(HEALTH), { status: 200 })
    })

    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Hola, Ana' })).toBeInTheDocument()
    expect(await screen.findByText(/base de datos conectada/i)).toBeInTheDocument()
    expect(screen.getByText('Ana Pérez')).toBeInTheDocument()
  })
})
