import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import { SelectField, TextField } from '../../components/FormFields'
import { Modal } from '../../components/Modal'
import { roleLabel } from '../auth/roles'
import { createUserErrorMessage } from './errors'
import { useCreateUser } from './hooks'
import { createUserSchema, type CreateUserValues } from './schemas'
import type { RoleOut, UserOut } from './types'

interface CreateUserDialogProps {
  roles: RoleOut[]
  onClose: () => void
  onCreated: (user: UserOut) => void
}

export function CreateUserDialog({ roles, onClose, onCreated }: CreateUserDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null)
  const create = useCreateUser()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateUserValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { full_name: '', email: '', password: '', role_id: '' },
  })

  async function onSubmit(values: CreateUserValues) {
    setServerError(null)
    try {
      const user = await create.mutateAsync(values)
      onCreated(user)
    } catch (error) {
      setServerError(createUserErrorMessage(error))
    }
  }

  return (
    <Modal title="Nuevo usuario" onClose={onClose}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <TextField
          label="Nombre completo"
          autoComplete="off"
          autoFocus
          error={errors.full_name?.message}
          {...register('full_name')}
        />
        <TextField
          label="Correo electrónico"
          type="email"
          autoComplete="off"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Contraseña"
          type="password"
          autoComplete="new-password"
          help="Mínimo 10 caracteres. Compártela por un canal seguro."
          error={errors.password?.message}
          {...register('password')}
        />
        <SelectField label="Rol" error={errors.role_id?.message} {...register('role_id')}>
          <option value="">Elige un rol</option>
          {roles.map((role) => (
            <option key={role.id} value={role.id}>
              {roleLabel(role.name)}
            </option>
          ))}
        </SelectField>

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
            {isSubmitting ? 'Creando…' : 'Crear usuario'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
