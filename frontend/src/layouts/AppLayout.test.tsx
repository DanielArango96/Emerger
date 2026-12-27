import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppRoutes } from '../app/AppRoutes'
import { useAuthStore } from '../features/auth/authStore'
import { PERMISSIONS } from '../features/auth/permissions'

const HEALTH = {
  status: 'ok',
  database: 'up',
  app: 'Emerger API',
  version: '0.1.0',
  environment: 'development',
}
const ADMIN: string[] = Object.values(PERMISSIONS)
const CASHIER: string[] = [
  PERMISSIONS.PRODUCTS_READ,
  PERMISSIONS.SALES_CREATE,
  PERMISSIONS.SALES_READ,
  PERMISSIONS.CUSTOMERS_READ,
  PERMISSIONS.CUSTOMERS_WRITE,
  PERMISSIONS.CASH_OPERATE,
]

function mockApi() {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input)
    if (url.endsWith('/api/v1/auth/logout')) {
      return new Response(null, { status: 204 })
    }
    if (url.endsWith('/api/v1/setup/status')) {
      return new Response(JSON.stringify({ setup_required: false }), { status: 200 })
    }
    if (url.endsWith('/api/v1/users/roles')) {
      return new Response(JSON.stringify([]), { status: 200 })
    }
    if (url.includes('/api/v1/users?')) {
      const empty = { items: [], total: 0, page: 1, page_size: 10 }
      return new Response(JSON.stringify(empty), { status: 200 })
    }
    if (url.endsWith('/health')) {
      return new Response(JSON.stringify(HEALTH), { status: 200 })
    }
    return new Response(JSON.stringify({}), { status: 200 })
  })
}

function signIn(role: string, permissions: string[]) {
  useAuthStore.getState().setSession('token', {
    id: 'u1',
    email: 'ana@example.com',
    full_name: 'Ana Pérez',
    role,
    permissions,
  })
}

function renderAt(path = '/') {
  mockApi()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function navigation() {
  return screen.getByRole('navigation', { name: /navegación principal/i })
}

beforeEach(() => {
  useAuthStore.setState({ status: 'anonymous', accessToken: null, user: null })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('AppLayout', () => {
  it('shows the name and the role of the user in the header', () => {
    signIn('cashier', CASHIER)
    renderAt()

    const header = screen.getByRole('banner')
    expect(within(header).getByText('Ana Pérez')).toBeInTheDocument()
    expect(within(header).getByText('Cajero')).toBeInTheDocument()
  })

  it('greets the user and shows the state of the system on the home page', async () => {
    signIn('admin', ADMIN)
    renderAt()

    expect(screen.getByRole('heading', { name: 'Hola, Ana' })).toBeInTheDocument()
    expect(await screen.findByText(/base de datos conectada/i)).toBeInTheDocument()
  })

  it('shows a cashier only what a cashier can use', () => {
    signIn('cashier', CASHIER)
    renderAt()

    const nav = navigation()
    expect(within(nav).getByRole('link', { name: 'Inicio' })).toBeInTheDocument()
    for (const label of ['Punto de venta', 'Clientes', 'Caja', 'Productos']) {
      expect(within(nav).getByText(label)).toBeInTheDocument()
    }
    for (const label of ['Usuarios', 'Reportes', 'Existencias', 'Proveedores', 'Compras']) {
      expect(within(nav).queryByText(label)).not.toBeInTheDocument()
    }
  })

  it('shows the users page link to an administrator', () => {
    signIn('admin', ADMIN)
    renderAt()

    expect(within(navigation()).getByRole('link', { name: 'Usuarios' })).toHaveAttribute(
      'href',
      '/usuarios',
    )
  })

  it('lists the modules that do not exist yet as disabled entries, not as links', () => {
    signIn('admin', ADMIN)
    renderAt()

    const nav = navigation()
    expect(within(nav).queryByRole('link', { name: /productos/i })).not.toBeInTheDocument()
    expect(within(nav).getByText('Productos')).toHaveAttribute('aria-disabled', 'true')
    expect(within(nav).getAllByText('Próximamente').length).toBeGreaterThan(0)
  })

  it('opens and closes the mobile menu with the button and the Escape key', async () => {
    const user = userEvent.setup()
    signIn('admin', ADMIN)
    renderAt()

    const opener = screen.getByRole('button', { name: /abrir menú/i })
    expect(opener).toHaveAttribute('aria-expanded', 'false')
    expect(opener).toHaveAttribute('aria-controls', 'app-sidebar')

    await user.click(opener)
    expect(screen.getByRole('button', { name: /cerrar menú/i })).toHaveAttribute(
      'aria-expanded',
      'true',
    )

    await user.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: /abrir menú/i })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })

  it('closes the mobile menu after choosing a page', async () => {
    const user = userEvent.setup()
    signIn('admin', ADMIN)
    renderAt()

    await user.click(screen.getByRole('button', { name: /abrir menú/i }))
    await user.click(within(navigation()).getByRole('link', { name: 'Usuarios' }))

    expect(await screen.findByRole('heading', { name: 'Usuarios' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /abrir menú/i })).toBeInTheDocument()
  })

  it('signs out from the header and goes back to the login page', async () => {
    const user = userEvent.setup()
    signIn('admin', ADMIN)
    renderAt()

    await user.click(screen.getByRole('button', { name: /cerrar sesión/i }))

    expect(await screen.findByRole('button', { name: /entrar/i })).toBeInTheDocument()
    expect(useAuthStore.getState().status).toBe('anonymous')
  })

  it('shows the forbidden page inside the layout when the permission is missing', async () => {
    signIn('cashier', CASHIER)
    renderAt('/usuarios')

    const main = await screen.findByRole('main')
    expect(within(main).getByRole('heading', { name: /no tienes permiso/i })).toBeInTheDocument()
    expect(navigation()).toBeInTheDocument()
  })

  it('shows the users page to an administrator', async () => {
    signIn('admin', ADMIN)
    renderAt('/usuarios')

    expect(await screen.findByRole('heading', { name: 'Usuarios' })).toBeInTheDocument()
  })

  it('offers a skip link and keeps a single main landmark', () => {
    signIn('admin', ADMIN)
    renderAt()

    expect(screen.getByRole('link', { name: /saltar al contenido/i })).toHaveAttribute(
      'href',
      '#contenido',
    )
    expect(screen.getAllByRole('main')).toHaveLength(1)
  })
})
