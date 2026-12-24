import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { SetupForm } from './SetupForm'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status })
}

afterEach(() => {
  vi.restoreAllMocks()
})

interface Values {
  name?: string
  email?: string
  password?: string
  confirm?: string
}

async function fill({ name, email, password, confirm }: Values) {
  const user = userEvent.setup()
  if (name) await user.type(screen.getByLabelText(/nombre completo/i), name)
  if (email) await user.type(screen.getByLabelText(/correo electrónico/i), email)
  if (password) await user.type(screen.getByLabelText(/^contraseña$/i), password)
  if (confirm) await user.type(screen.getByLabelText(/repetir contraseña/i), confirm)
  await user.click(screen.getByRole('button', { name: /crear administrador/i }))
}

const VALID: Values = {
  name: 'Store Owner',
  email: 'owner@example.com',
  password: 'a-long-secret-password',
  confirm: 'a-long-secret-password',
}

describe('SetupForm', () => {
  it('requires every field', async () => {
    const spy = vi.spyOn(globalThis, 'fetch')
    render(<SetupForm onSuccess={vi.fn()} />)

    await fill({})

    expect(await screen.findByText('Escribe tu nombre completo.')).toBeInTheDocument()
    expect(screen.getByText('Escribe tu correo electrónico.')).toBeInTheDocument()
    expect(screen.getByText('Repite la contraseña.')).toBeInTheDocument()
    expect(spy).not.toHaveBeenCalled()
  })

  it('rejects a short password', async () => {
    render(<SetupForm onSuccess={vi.fn()} />)

    await fill({ ...VALID, password: 'short', confirm: 'short' })

    expect(await screen.findByText(/al menos 10 caracteres/i)).toBeInTheDocument()
  })

  it('rejects a password with spaces at the ends', async () => {
    render(<SetupForm onSuccess={vi.fn()} />)

    await fill({
      ...VALID,
      password: ' a-long-secret-password',
      confirm: ' a-long-secret-password',
    })

    expect(await screen.findByText(/empezar ni terminar con espacios/i)).toBeInTheDocument()
  })

  it('rejects passwords that do not match', async () => {
    const spy = vi.spyOn(globalThis, 'fetch')
    render(<SetupForm onSuccess={vi.fn()} />)

    await fill({ ...VALID, confirm: 'a-different-password' })

    expect(await screen.findByText('Las contraseñas no coinciden.')).toBeInTheDocument()
    expect(spy).not.toHaveBeenCalled()
  })

  it('sends the data without the repeated password and reports success', async () => {
    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => json({ id: 'u1' }, 201))
    const onSuccess = vi.fn()
    render(<SetupForm onSuccess={onSuccess} />)

    await fill(VALID)

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
    const [url, init] = spy.mock.calls[0] ?? []
    expect(String(url)).toMatch(/\/api\/v1\/setup$/)
    expect(JSON.parse(String((init as RequestInit).body))).toEqual({
      email: 'owner@example.com',
      full_name: 'Store Owner',
      password: 'a-long-secret-password',
    })
  })

  it('explains that the setup was already completed', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      json({ code: 'conflict', message: 'Done.', details: null, request_id: 'r1' }, 409),
    )
    const onSuccess = vi.fn()
    render(<SetupForm onSuccess={onSuccess} />)

    await fill(VALID)

    expect(await screen.findByRole('alert')).toHaveTextContent(/ya se completó/i)
    expect(onSuccess).not.toHaveBeenCalled()
  })

  it('uses new-password autocomplete on both password fields', () => {
    render(<SetupForm onSuccess={vi.fn()} />)

    expect(screen.getByLabelText(/^contraseña$/i)).toHaveAttribute('autocomplete', 'new-password')
    expect(screen.getByLabelText(/repetir contraseña/i)).toHaveAttribute(
      'autocomplete',
      'new-password',
    )
  })
})
