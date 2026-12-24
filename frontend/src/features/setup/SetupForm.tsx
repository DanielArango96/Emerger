import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import { setupErrorMessage } from '../auth/errors'
import { requestSetup } from './api'
import { setupSchema, type SetupValues } from './schemas'

interface SetupFormProps {
  onSuccess: () => void
}

const INPUT_CLASS =
  'rounded-md border border-emerald-300 bg-white px-3 py-2 text-emerald-950 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-200'

export function SetupForm({ onSuccess }: SetupFormProps) {
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SetupValues>({ resolver: zodResolver(setupSchema) })

  async function onSubmit(values: SetupValues) {
    setServerError(null)
    try {
      await requestSetup({
        email: values.email,
        full_name: values.full_name,
        password: values.password,
      })
      onSuccess()
    } catch (error) {
      setServerError(setupErrorMessage(error))
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="full_name" className="text-sm font-medium text-emerald-900">
          Nombre completo
        </label>
        <input
          id="full_name"
          type="text"
          autoComplete="name"
          aria-invalid={errors.full_name ? true : undefined}
          aria-describedby={errors.full_name ? 'full_name-error' : undefined}
          className={INPUT_CLASS}
          {...register('full_name')}
        />
        {errors.full_name && (
          <p id="full_name-error" className="text-sm text-red-700">
            {errors.full_name.message}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="email" className="text-sm font-medium text-emerald-900">
          Correo electrónico
        </label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? 'email-error' : undefined}
          className={INPUT_CLASS}
          {...register('email')}
        />
        {errors.email && (
          <p id="email-error" className="text-sm text-red-700">
            {errors.email.message}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="password" className="text-sm font-medium text-emerald-900">
          Contraseña
        </label>
        <input
          id="password"
          type="password"
          autoComplete="new-password"
          aria-invalid={errors.password ? true : undefined}
          aria-describedby="password-help password-error"
          className={INPUT_CLASS}
          {...register('password')}
        />
        <p id="password-help" className="text-xs text-emerald-700">
          Mínimo 10 caracteres.
        </p>
        {errors.password && (
          <p id="password-error" className="text-sm text-red-700">
            {errors.password.message}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="confirm_password" className="text-sm font-medium text-emerald-900">
          Repetir contraseña
        </label>
        <input
          id="confirm_password"
          type="password"
          autoComplete="new-password"
          aria-invalid={errors.confirm_password ? true : undefined}
          aria-describedby={errors.confirm_password ? 'confirm_password-error' : undefined}
          className={INPUT_CLASS}
          {...register('confirm_password')}
        />
        {errors.confirm_password && (
          <p id="confirm_password-error" className="text-sm text-red-700">
            {errors.confirm_password.message}
          </p>
        )}
      </div>

      {serverError && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {serverError}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="rounded-md bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-400 disabled:opacity-60"
      >
        {isSubmitting ? 'Creando…' : 'Crear administrador'}
      </button>
    </form>
  )
}
