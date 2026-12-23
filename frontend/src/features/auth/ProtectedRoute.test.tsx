import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'

import { useAuthStore } from './authStore'
import { PERMISSIONS, type PermissionCode } from './permissions'
import { ProtectedRoute } from './ProtectedRoute'

const USER = {
  id: 'u1',
  email: 'ana@example.com',
  full_name: 'Ana',
  role: 'cashier',
  permissions: [PERMISSIONS.SALES_CREATE, PERMISSIONS.USERS_READ] as string[],
}

function renderAt(path: string, permission?: PermissionCode) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<p>Login page</p>} />
        <Route element={<ProtectedRoute permission={permission} />}>
          <Route path="/secret" element={<p>Secret content</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  useAuthStore.setState({ status: 'loading', accessToken: null, user: null })
})

describe('ProtectedRoute', () => {
  it('shows a loading notice while the session is being recovered', () => {
    renderAt('/secret')

    expect(screen.getByRole('status')).toHaveTextContent(/cargando sesión/i)
    expect(screen.queryByText('Secret content')).not.toBeInTheDocument()
    expect(screen.queryByText('Login page')).not.toBeInTheDocument()
  })

  it('redirects anonymous visitors to the login page', () => {
    useAuthStore.getState().clearSession()

    renderAt('/secret')

    expect(screen.getByText('Login page')).toBeInTheDocument()
    expect(screen.queryByText('Secret content')).not.toBeInTheDocument()
  })

  it('lets an authenticated user in', () => {
    useAuthStore.getState().setSession('token', USER)

    renderAt('/secret')

    expect(screen.getByText('Secret content')).toBeInTheDocument()
  })

  it('shows the forbidden page when the permission is missing', () => {
    useAuthStore.getState().setSession('token', USER)

    renderAt('/secret', PERMISSIONS.USERS_MANAGE)

    expect(screen.getByRole('heading', { name: /no tienes permiso/i })).toBeInTheDocument()
    expect(screen.queryByText('Secret content')).not.toBeInTheDocument()
  })

  it('lets the user in when the permission is granted', () => {
    useAuthStore.getState().setSession('token', USER)

    renderAt('/secret', PERMISSIONS.USERS_READ)

    expect(screen.getByText('Secret content')).toBeInTheDocument()
  })
})
