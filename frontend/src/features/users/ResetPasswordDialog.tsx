import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import { TextField } from '../../components/FormFields'
import { Modal } from '../../components/Modal'
import { resetPasswordErrorMessage } from './errors'
import { useResetPassword } from './hooks'
import { resetPasswordSchema, type ResetPasswordValues } from './schemas'
import type { UserOut } from './types'

interface ResetPasswordDialogProps {
  user: UserOut
  onClose: () => void
  onDone: () => void
}

export function ResetPasswordDialog({ user, onClose, onDone }: ResetPasswordDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null)
  const reset = useResetPassword()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '' },
  })

  async function onSubmit(values: ResetPasswordValues) {
    setServerError(null)
    try {
      await reset.mutateAsync({ id: user.id, password: values.password })
      onDone()
    } catch (error) {
      setServerError(resetPasswordErrorMessage(error))
    }
  }

  return (
    <Modal title="Restablecer contraseña" onClose={onClose}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <p className="text-sm text-emerald-700">
          Nueva contraseña para <strong>{user.full_name}</strong>. Se cerrarán todas sus sesiones y
          se levantará cualquier bloqueo de la cuenta.
        </p>

        <TextField
          label="Nueva contraseña"
          type="password"
          autoComplete="new-password"
          autoFocus
          help="Mínimo 10 caracteres. Compártela por un canal seguro."
          error={errors.password?.message}
          {...register('password')}
        />

        {serverError && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
            {serverError}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-emerald-300 px-4 py-2 text-emerald-800 hover:bg-emerald-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-md bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {isSubmitting ? 'Guardando…' : 'Restablecer contraseña'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
