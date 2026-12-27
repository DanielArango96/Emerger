import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import { SelectField, TextField } from '../../components/FormFields'
import { Modal } from '../../components/Modal'
import { roleLabel } from '../auth/roles'
import type { UpdateUserPayload } from './api'
import { updateUserErrorMessage } from './errors'
import { useUpdateUser } from './hooks'
import { editUserSchema, type EditUserValues } from './schemas'
import type { RoleOut, UserOut } from './types'

interface EditUserDialogProps {
  user: UserOut
  roles: RoleOut[]
  isSelf: boolean
  onClose: () => void
  onSaved: () => void
}

export function EditUserDialog({ user, roles, isSelf, onClose, onSaved }: EditUserDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null)
  const update = useUpdateUser()
  const currentRoleId = roles.find((role) => role.name === user.role)?.id ?? ''
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<EditUserValues>({
    resolver: zodResolver(editUserSchema),
    defaultValues: { full_name: user.full_name, role_id: currentRoleId, is_active: user.is_active },
  })
  const isActive = watch('is_active')

  async function onSubmit(values: EditUserValues) {
    setServerError(null)
    const payload: UpdateUserPayload = {}
    if (values.full_name !== user.full_name) {
      payload.full_name = values.full_name
    }
    if (!isSelf && values.role_id !== currentRoleId) {
      payload.role_id = values.role_id
    }
    if (!isSelf && values.is_active !== user.is_active) {
      payload.is_active = values.is_active
    }
    if (Object.keys(payload).length === 0) {
      onClose()
      return
    }

    try {
      await update.mutateAsync({ id: user.id, payload })
      onSaved()
    } catch (error) {
      setServerError(updateUserErrorMessage(error))
    }
  }

  return (
    <Modal title="Editar usuario" onClose={onClose}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <p className="text-sm text-emerald-700">{user.email} · el correo no se puede cambiar.</p>

        <TextField
          label="Nombre completo"
          autoComplete="off"
          autoFocus
          error={errors.full_name?.message}
          {...register('full_name')}
        />

        {isSelf ? (
          <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            Rol: {roleLabel(user.role)}. No puedes cambiar tu propio rol ni desactivarte.
          </p>
        ) : (
          <>
            <SelectField label="Rol" error={errors.role_id?.message} {...register('role_id')}>
              <option value="">Elige un rol</option>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {roleLabel(role.name)}
                </option>
              ))}
            </SelectField>

            <label className="flex items-center gap-2 text-sm text-emerald-900">
              <input
                type="checkbox"
                className="h-4 w-4 accent-emerald-700"
                {...register('is_active')}
              />
              Cuenta activa
            </label>
            {user.is_active && !isActive && (
              <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Al desactivar la cuenta se cerrarán todas sus sesiones.
              </p>
            )}
          </>
        )}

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
            {isSubmitting ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
