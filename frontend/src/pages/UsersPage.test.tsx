import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useAuthStore } from '../features/auth/authStore'
import { PERMISSIONS } from '../features/auth/permissions'
import type { RoleOut, UserOut } from '../features/users/types'
import UsersPage from './UsersPage'

const ROLES: RoleOut[] = [
  { id: 'r-admin', name: 'admin', description: 'Admin' },
  { id: 'r-manager', name: 'manager', description: 'Manager' },
  { id: 'r-cashier', name: 'cashier', description: 'Cashier' },
]
const CAN_MANAGE: string[] = [PERMISSIONS.USERS_READ, PERMISSIONS.USERS_MANAGE]
const CONFLICT = { code: 'conflict', message: 'Conflict.', details: null, request_id: 'r1' }
const NOT_FOUND = { code: 'not_found', message: 'Not found.', details: null, request_id: 'r2' }

interface Call {
  method: string
  path: string
  body: Record<string, unknown> | null
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status })
}

function makeUser(overrides: Partial<UserOut> & { id: string }): UserOut {
  return {
    email: `${overrides.id}@example.com`,
    full_name: `Usuario ${overrides.id}`,
    role: 'cashier',
    is_active: true,
    locked: false,
    last_login_at: null,
    created_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

function standardUsers(): UserOut[] {
  return [
    makeUser({
      id: 'me',
      full_name: 'Admin Yo',
      email: 'me@example.com',
      role: 'admin',
      last_login_at: '2026-12-20T15:00:00Z',
    }),
    makeUser({
      id: 'ana',
      full_name: 'Ana Gómez',
      email: 'ana@example.com',
      last_login_at: '2026-12-19T10:30:00Z',
    }),
    makeUser({
      id: 'bob',
      full_name: 'Bob Ruiz',
      email: 'bob@example.com',
      role: 'manager',
      is_active: false,
    }),
    makeUser({ id: 'carla', full_name: 'Carla Díaz', email: 'carla@example.com', locked: true }),
  ]
}

function startFakeApi(initial: UserOut[], options: { conflictOnUpdate?: boolean } = {}) {
  const users = [...initial]
  const calls: Call[] = []

  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input))
    const method = (init?.method ?? 'GET').toUpperCase()
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null
    calls.push({ method, path: `${url.pathname}${url.search}`, body })

    if (url.pathname === '/api/v1/users/roles') {
      return json(ROLES)
    }

    if (url.pathname === '/api/v1/users' && method === 'GET') {
      const q = (url.searchParams.get('q') ?? '').toLowerCase()
      const page = Number(url.searchParams.get('page') ?? '1')
      const pageSize = Number(url.searchParams.get('page_size') ?? '10')
      const roleName = ROLES.find((role) => role.id === url.searchParams.get('role_id'))?.name
      const active = url.searchParams.get('is_active')
      let items = users.filter(
        (u) => !q || u.email.toLowerCase().includes(q) || u.full_name.toLowerCase().includes(q),
      )
      if (roleName) {
        items = items.filter((u) => u.role === roleName)
      }
      if (active !== null) {
        items = items.filter((u) => u.is_active === (active === 'true'))
      }
      const start = (page - 1) * pageSize
      return json({
        items: items.slice(start, start + pageSize),
        total: items.length,
        page,
        page_size: pageSize,
      })
    }

    if (url.pathname === '/api/v1/users' && method === 'POST') {
      const email = String(body?.email).toLowerCase()
      if (users.some((u) => u.email === email)) {
        return json(CONFLICT, 409)
      }
      const role = ROLES.find((r) => r.id === body?.role_id)
      const created = makeUser({
        id: `new-${users.length}`,
        email,
        full_name: String(body?.full_name),
        role: role?.name ?? 'cashier',
      })
      users.push(created)
      return json(created, 201)
    }

    const match = url.pathname.match(/^\/api\/v1\/users\/([^/]+)(\/password)?$/)
    const target = users.find((u) => u.id === match?.[1])
    if (!match || !target) {
      return json(NOT_FOUND, 404)
    }
    if (match[2] && method === 'POST') {
      return new Response(null, { status: 204 })
    }
    if (method === 'PATCH') {
      if (options.conflictOnUpdate) {
        return json(CONFLICT, 409)
      }
      if (typeof body?.full_name === 'string') {
        target.full_name = body.full_name
      }
      if (typeof body?.is_active === 'boolean') {
        target.is_active = body.is_active
      }
      const role = ROLES.find((r) => r.id === body?.role_id)
      if (role) {
        target.role = role.name
      }
      return json(target)
    }
    return json(NOT_FOUND, 404)
  })

  return { calls }
}

function mountPage(permissions: string[] = CAN_MANAGE) {
  useAuthStore.getState().setSession('token', {
    id: 'me',
    email: 'me@example.com',
    full_name: 'Admin Yo',
    role: 'admin',
    permissions,
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <UsersPage />
    </QueryClientProvider>,
  )
}

async function loadPage(permissions: string[] = CAN_MANAGE) {
  mountPage(permissions)
  await screen.findByRole('table')
  await screen.findByRole('option', { name: 'Gerente' })
}

function table() {
  return within(screen.getByRole('table'))
}

async function openDialog(user: ReturnType<typeof userEvent.setup>, name: RegExp) {
  await user.click(screen.getByRole('button', { name }))
  return screen.findByRole('dialog')
}

beforeEach(() => {
  useAuthStore.setState({ status: 'anonymous', accessToken: null, user: null })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('UsersPage list', () => {
  it('shows every user with the role in Spanish and the state of the account', async () => {
    startFakeApi(standardUsers())
    await loadPage()

    expect(table().getByText('Ana Gómez')).toBeInTheDocument()
    expect(table().getByText('Administrador')).toBeInTheDocument()
    expect(table().getByText('Gerente')).toBeInTheDocument()
    expect(table().getAllByText('Activo')).toHaveLength(2)
    expect(table().getByText('Inactivo')).toBeInTheDocument()
    expect(table().getByText('Bloqueado')).toBeInTheDocument()
    expect(table().getAllByText('Nunca')).toHaveLength(2)
  })

  it('marks the row of the signed-in user', async () => {
    startFakeApi(standardUsers())
    await loadPage()

    expect(table().getByText('(tú)')).toBeInTheDocument()
  })

  it('searches by name after a short pause', async () => {
    const api = startFakeApi(standardUsers())
    const user = userEvent.setup()
    await loadPage()

    await user.type(screen.getByRole('searchbox', { name: /buscar/i }), 'carla')

    await waitFor(() => expect(api.calls.some((c) => c.path.includes('q=carla'))).toBe(true))
    await waitFor(() => expect(table().queryByText('Ana Gómez')).not.toBeInTheDocument())
    expect(table().getByText('Carla Díaz')).toBeInTheDocument()
  })

  it('filters by role', async () => {
    const api = startFakeApi(standardUsers())
    const user = userEvent.setup()
    await loadPage()

    await user.selectOptions(screen.getByLabelText(/filtrar por rol/i), 'Gerente')

    await waitFor(() =>
      expect(api.calls.some((c) => c.path.includes('role_id=r-manager'))).toBe(true),
    )
    await waitFor(() => expect(table().queryByText('Ana Gómez')).not.toBeInTheDocument())
    expect(table().getByText('Bob Ruiz')).toBeInTheDocument()
  })

  it('filters by account state', async () => {
    const api = startFakeApi(standardUsers())
    const user = userEvent.setup()
    await loadPage()

    await user.selectOptions(screen.getByLabelText(/filtrar por estado/i), 'Inactivos')

    await waitFor(() =>
      expect(api.calls.some((c) => c.path.includes('is_active=false'))).toBe(true),
    )
    await waitFor(() => expect(table().queryByText('Ana Gómez')).not.toBeInTheDocument())
    expect(table().getByText('Bob Ruiz')).toBeInTheDocument()
  })

  it('paginates ten users at a time', async () => {
    const many = Array.from({ length: 12 }, (_, i) =>
      makeUser({ id: `u${i + 1}`, full_name: `Persona ${String(i + 1).padStart(2, '0')}` }),
    )
    startFakeApi(many)
    const user = userEvent.setup()
    await loadPage()

    expect(table().getAllByRole('row')).toHaveLength(11)
    expect(screen.getByText(/página 1 de 2/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /anterior/i })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: /siguiente/i }))

    expect(await table().findByText('Persona 11')).toBeInTheDocument()
    expect(screen.getByText(/página 2 de 2/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /siguiente/i })).toBeDisabled()
  })

  it('explains when nothing matches', async () => {
    startFakeApi([])
    mountPage()

    expect(await screen.findByText(/no hay usuarios que coincidan/i)).toBeInTheDocument()
  })

  it('offers a retry when the list cannot be loaded', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))
    mountPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /no se pudieron cargar los usuarios/i,
    )
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument()
  })
})

describe('UsersPage permissions', () => {
  it('lets a reader see the list without any management control', async () => {
    startFakeApi(standardUsers())
    await loadPage([PERMISSIONS.USERS_READ])

    expect(screen.queryByRole('button', { name: /nuevo usuario/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /editar a/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: /acciones/i })).not.toBeInTheDocument()
  })

  it('shows the management controls to who can manage users', async () => {
    startFakeApi(standardUsers())
    await loadPage()

    expect(screen.getByRole('button', { name: /nuevo usuario/i })).toBeEnabled()
    expect(screen.getByRole('button', { name: /editar a ana gómez/i })).toBeEnabled()
    expect(
      screen.getByRole('button', { name: /restablecer contraseña de ana gómez/i }),
    ).toBeEnabled()
  })
})

describe('UsersPage create', () => {
  it('creates a user and shows it in the list', async () => {
    const api = startFakeApi(standardUsers())
    const user = userEvent.setup()
    await loadPage()

    const dialog = await openDialog(user, /nuevo usuario/i)
    await user.type(within(dialog).getByLabelText(/nombre completo/i), 'Nuevo Cajero')
    await user.type(within(dialog).getByLabelText(/correo electrónico/i), 'nuevo@example.com')
    await user.type(within(dialog).getByLabelText(/^contraseña$/i), 'a-long-secret-password')
    await user.selectOptions(within(dialog).getByLabelText(/^rol$/i), 'Cajero')
    await user.click(within(dialog).getByRole('button', { name: /crear usuario/i }))

    expect(await screen.findByText(/usuario creado: nuevo cajero/i)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(api.calls.find((c) => c.method === 'POST')?.body).toEqual({
      full_name: 'Nuevo Cajero',
      email: 'nuevo@example.com',
      password: 'a-long-secret-password',
      role_id: 'r-cashier',
    })
    expect(await table().findByText('Nuevo Cajero')).toBeInTheDocument()
  })

  it('validates the form without calling the server', async () => {
    const api = startFakeApi(standardUsers())
    const user = userEvent.setup()
    await loadPage()

    const dialog = await openDialog(user, /nuevo usuario/i)
    await user.click(within(dialog).getByRole('button', { name: /crear usuario/i }))

    expect(await within(dialog).findByText('Escribe el nombre completo.')).toBeInTheDocument()
    expect(within(dialog).getByText('Escribe el correo electrónico.')).toBeInTheDocument()
    expect(within(dialog).getByText(/al menos 10 caracteres/i)).toBeInTheDocument()
    expect(within(dialog).getByText('Elige un rol.')).toBeInTheDocument()
    expect(api.calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('explains that the email is already registered and keeps the form open', async () => {
    startFakeApi(standardUsers())
    const user = userEvent.setup()
    await loadPage()

    const dialog = await openDialog(user, /nuevo usuario/i)
    await user.type(within(dialog).getByLabelText(/nombre completo/i), 'Otra Ana')
    await user.type(within(dialog).getByLabelText(/correo electrónico/i), 'ana@example.com')
    await user.type(within(dialog).getByLabelText(/^contraseña$/i), 'a-long-secret-password')
    await user.selectOptions(within(dialog).getByLabelText(/^rol$/i), 'Cajero')
    await user.click(within(dialog).getByRole('button', { name: /crear usuario/i }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Ya existe un usuario con ese correo.',
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('closes the dialog with the Escape key', async () => {
    startFakeApi(standardUsers())
    const user = userEvent.setup()
    await loadPage()

    await openDialog(user, /nuevo usuario/i)
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('UsersPage edit', () => {
  it('changes the name and the role, sending only what changed', async () => {
    const api = startFakeApi(standardUsers())
    const user = userEvent.setup()
    await loadPage()

    const dialog = await openDialog(user, /editar a ana gómez/i)
    expect(within(dialog).getByLabelText(/^rol$/i)).toHaveValue('r-cashier')
    const name = within(dialog).getByLabelText(/nombre completo/i)
    await user.clear(name)
    await user.type(name, 'Ana María Gómez')
    await user.selectOptions(within(dialog).getByLabelText(/^rol$/i), 'Gerente')
    await user.click(within(dialog).getByRole('button', { name: /guardar cambios/i }))

    expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument()
    const patch = api.calls.find((c) => c.method === 'PATCH')
    expect(patch?.path).toBe('/api/v1/users/ana')
    expect(patch?.body).toEqual({ full_name: 'Ana María Gómez', role_id: 'r-manager' })
    expect(await table().findByText('Ana María Gómez')).toBeInTheDocument()
  })

  it('sends nothing when nothing changed', async () => {
    const api = startFakeApi(standardUsers())
    const user = userEvent.setup()
    await loadPage()

    const dialog = await openDialog(user, /editar a ana gómez/i)
    await user.click(within(dialog).getByRole('button', { name: /guardar cambios/i }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(api.calls.some((c) => c.method === 'PATCH')).toBe(false)
  })

  it('warns that deactivating closes the sessions and deactivates the account', async () => {
    const api = startFakeApi(standardUsers())
    const user = userEvent.setup()
    await loadPage()

    const dialog = await openDialog(user, /editar a ana gómez/i)
    await user.click(within(dialog).getByLabelText(/cuenta activa/i))
    expect(within(dialog).getByText(/se cerrarán todas sus sesiones/i)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: /guardar cambios/i }))

    expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument()
    expect(api.calls.find((c) => c.method === 'PATCH')?.body).toEqual({ is_active: false })
    await waitFor(() => expect(table().getAllByText('Inactivo')).toHaveLength(2))
  })

  it('does not let you change your own role or deactivate yourself', async () => {
    const api = startFakeApi(standardUsers())
    const user = userEvent.setup()
    await loadPage()

    const dialog = await openDialog(user, /editar a admin yo/i)
    expect(within(dialog).queryByLabelText(/^rol$/i)).not.toBeInTheDocument()
    expect(within(dialog).queryByLabelText(/cuenta activa/i)).not.toBeInTheDocument()
    expect(within(dialog).getByText(/no puedes cambiar tu propio rol/i)).toBeInTheDocument()

    const name = within(dialog).getByLabelText(/nombre completo/i)
    await user.clear(name)
    await user.type(name, 'Admin Pérez')
    await user.click(within(dialog).getByRole('button', { name: /guardar cambios/i }))

    expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument()
    expect(api.calls.find((c) => c.method === 'PATCH')?.body).toEqual({ full_name: 'Admin Pérez' })
  })

  it('explains the conflict when the server refuses the change', async () => {
    startFakeApi(standardUsers(), { conflictOnUpdate: true })
    const user = userEvent.setup()
    await loadPage()

    const dialog = await openDialog(user, /editar a ana gómez/i)
    await user.click(within(dialog).getByLabelText(/cuenta activa/i))
    await user.click(within(dialog).getByRole('button', { name: /guardar cambios/i }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      /al menos un administrador activo/i,
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})

describe('UsersPage password reset', () => {
  it('rejects a short password without calling the server', async () => {
    const api = startFakeApi(standardUsers())
    const user = userEvent.setup()
    await loadPage()

    const dialog = await openDialog(user, /restablecer contraseña de ana gómez/i)
    await user.type(within(dialog).getByLabelText(/nueva contraseña/i), 'short')
    await user.click(within(dialog).getByRole('button', { name: /^restablecer contraseña$/i }))

    expect(await within(dialog).findByText(/al menos 10 caracteres/i)).toBeInTheDocument()
    expect(api.calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('resets the password and confirms it', async () => {
    const api = startFakeApi(standardUsers())
    const user = userEvent.setup()
    await loadPage()

    const dialog = await openDialog(user, /restablecer contraseña de ana gómez/i)
    await user.type(within(dialog).getByLabelText(/nueva contraseña/i), 'a-brand-new-password')
    await user.click(within(dialog).getByRole('button', { name: /^restablecer contraseña$/i }))

    expect(await screen.findByText('Contraseña restablecida para Ana Gómez.')).toBeInTheDocument()
    const post = api.calls.find((c) => c.method === 'POST')
    expect(post?.path).toBe('/api/v1/users/ana/password')
    expect(post?.body).toEqual({ password: 'a-brand-new-password' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
