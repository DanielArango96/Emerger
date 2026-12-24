import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { configureAuth } from '../../lib/api'
import { useAuthStore } from './authStore'
import { LoginForm } from './LoginForm'

const SESSION = {
  access_token: 'access-1',
  token_type: 'bearer',
  expires_in: 900,
  user: { id: 'u1', email: 'ana@example.com', full_name: 'Ana', role: 'admin', permissions: [] },
}
const BAD_CREDENTIALS = {
  code: 'invalid_credentials',
  message: 'Invalid email or password.',
  details: null,
  request_id: 'r1',
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status })
}

beforeEach(() => {
  useAuthStore.setState({ status: 'anonymous', accessToken: null, user: null })
})

afterEach(() => {
  vi.restoreAllMocks()
  configureAuth(null)
})

async function fill(email: string, password: string) {
  const user = userEvent.setup()
  if (email) await user.type(screen.getByLabelText(/correo electrónico/i), email)
  if (password) await user.type(screen.getByLabelText(/contraseña/i), password)
  await user.click(screen.getByRole('button', { name: /entrar/i }))
}

describe('LoginForm', () => {
  it('asks for the email and the password when they are empty', async () => {
    const spy = vi.spyOn(globalThis, 'fetch')
    render(<LoginForm onSuccess={vi.fn()} />)

    await fill('', '')

    expect(await screen.findByText('Escribe tu correo electrónico.')).toBeInTheDocument()
    expect(screen.getByText('Escribe tu contraseña.')).toBeInTheDocument()
    expect(spy).not.toHaveBeenCalled()
  })

  it('rejects an invalid email without calling the server', async () => {
    const spy = vi.spyOn(globalThis, 'fetch')
    render(<LoginForm onSuccess={vi.fn()} />)

    await fill('not-an-email', 'whatever-password')

    expect(await screen.findByText('Escribe un correo electrónico válido.')).toBeInTheDocument()
    expect(spy).not.toHaveBeenCalled()
  })

  it('signs in and reports success', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json(SESSION))
    const onSuccess = vi.fn()
    render(<LoginForm onSuccess={onSuccess} />)

    await fill('ana@example.com', 'a-long-password')

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
    expect(useAuthStore.getState().status).toBe('authenticated')
  })

  it('shows a generic message when the credentials are wrong', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json(BAD_CREDENTIALS, 401))
    const onSuccess = vi.fn()
    render(<LoginForm onSuccess={onSuccess} />)

    await fill('ana@example.com', 'wrong-password')

    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos.')
    expect(onSuccess).not.toHaveBeenCalled()
    expect(useAuthStore.getState().accessToken).toBeNull()
  })

  it('never mentions that an account is locked', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json(BAD_CREDENTIALS, 401))
    render(<LoginForm onSuccess={vi.fn()} />)

    await fill('ana@example.com', 'wrong-password')

    const message = (await screen.findByRole('alert')).textContent ?? ''
    expect(message.toLowerCase()).not.toContain('bloque')
  })

  it('shows a connection message when the server cannot be reached', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))
    render(<LoginForm onSuccess={vi.fn()} />)

    await fill('ana@example.com', 'a-long-password')

    expect(await screen.findByRole('alert')).toHaveTextContent(/no se pudo conectar/i)
  })

  it('uses the right autocomplete hints for password managers', () => {
    render(<LoginForm onSuccess={vi.fn()} />)

    expect(screen.getByLabelText(/correo electrónico/i)).toHaveAttribute('autocomplete', 'username')
    expect(screen.getByLabelText(/contraseña/i)).toHaveAttribute('autocomplete', 'current-password')
    expect(screen.getByLabelText(/contraseña/i)).toHaveAttribute('type', 'password')
  })
})
