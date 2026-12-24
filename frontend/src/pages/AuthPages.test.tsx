import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppRoutes } from '../app/AppRoutes'
import { useAuthStore } from '../features/auth/authStore'

const USER = {
  id: 'u1',
  email: 'ana@example.com',
  full_name: 'Ana Pérez',
  role: 'admin',
  permissions: [] as string[],
}

function mockApi(setupRequired: boolean) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input)
    if (url.endsWith('/api/v1/setup/status')) {
      return new Response(JSON.stringify({ setup_required: setupRequired }), { status: 200 })
    }
    if (url.endsWith('/health')) {
      return new Response(
        JSON.stringify({
          status: 'ok',
          database: 'up',
          app: 'Emerger API',
          version: '0.1.0',
          environment: 'development',
        }),
        { status: 200 },
      )
    }
    return new Response(JSON.stringify({}), { status: 200 })
  })
}

function renderAt(path: string | { pathname: string; state?: unknown }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  useAuthStore.setState({ status: 'anonymous', accessToken: null, user: null })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('authentication pages', () => {
  it('sends an anonymous visitor from the home page to the login page', async () => {
    mockApi(false)

    renderAt('/')

    expect(await screen.findByRole('button', { name: /entrar/i })).toBeInTheDocument()
  })

  it('shows the login page when the system is already configured', async () => {
    mockApi(false)

    renderAt('/login')

    expect(await screen.findByRole('button', { name: /entrar/i })).toBeInTheDocument()
  })

  it('sends the visitor from login to the setup wizard when there are no users', async () => {
    mockApi(true)

    renderAt('/login')

    expect(
      await screen.findByRole('heading', { name: /bienvenido a emerger/i }),
    ).toBeInTheDocument()
  })

  it('sends the visitor from the setup wizard to login once it was completed', async () => {
    mockApi(false)

    renderAt('/setup')

    expect(await screen.findByRole('button', { name: /entrar/i })).toBeInTheDocument()
  })

  it('shows a confirmation on the login page after creating the administrator', async () => {
    mockApi(false)

    renderAt({ pathname: '/login', state: { setupDone: true } })

    expect(await screen.findByText(/administrador creado/i)).toBeInTheDocument()
  })

  it('lets an authenticated user see the home page with their name', async () => {
    mockApi(false)
    useAuthStore.getState().setSession('token', USER)

    renderAt('/')

    expect(await screen.findByText(/ana pérez/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /cerrar sesión/i })).toBeInTheDocument()
  })

  it('sends an authenticated user away from the login page', async () => {
    mockApi(false)
    useAuthStore.getState().setSession('token', USER)

    renderAt('/login')

    expect(await screen.findByText(/ana pérez/i)).toBeInTheDocument()
  })

  it('ignores an external address as post-login destination', async () => {
    mockApi(false)
    useAuthStore.getState().setSession('token', USER)

    renderAt({ pathname: '/login', state: { from: '//evil.example.com' } })

    expect(await screen.findByText(/ana pérez/i)).toBeInTheDocument()
  })
})
