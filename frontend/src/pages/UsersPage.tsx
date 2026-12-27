import { useCallback, useState } from 'react'

import { SelectField, TextField } from '../components/FormFields'
import { PERMISSIONS } from '../features/auth/permissions'
import { roleLabel } from '../features/auth/roles'
import { useCurrentUser, useHasPermission } from '../features/auth/useAuth'
import { CreateUserDialog } from '../features/users/CreateUserDialog'
import { EditUserDialog } from '../features/users/EditUserDialog'
import { formatDateTime } from '../features/users/format'
import { useRoles, useUsers } from '../features/users/hooks'
import { ResetPasswordDialog } from '../features/users/ResetPasswordDialog'
import type { UserFilters, UserOut } from '../features/users/types'
import { useDebouncedValue } from '../lib/useDebouncedValue'

type DialogState =
  { type: 'create' } | { type: 'edit'; user: UserOut } | { type: 'password'; user: UserOut } | null

function StatusBadge({ user }: { user: UserOut }) {
  if (!user.is_active) {
    return (
      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">Inactivo</span>
    )
  }
  if (user.locked) {
    return (
      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
        Bloqueado
      </span>
    )
  }
  return (
    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">Activo</span>
  )
}

const SECONDARY_BUTTON =
  'rounded-md border border-emerald-300 px-3 py-1 text-sm text-emerald-800 hover:bg-emerald-50 disabled:opacity-50'

export default function UsersPage() {
  const me = useCurrentUser()
  const canManage = useHasPermission(PERMISSIONS.USERS_MANAGE)
  const [search, setSearch] = useState('')
  const [roleId, setRoleId] = useState('')
  const [status, setStatus] = useState<UserFilters['status']>('all')
  const [page, setPage] = useState(1)
  const [dialog, setDialog] = useState<DialogState>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const debouncedSearch = useDebouncedValue(search, 300)
  const users = useUsers({ q: debouncedSearch, roleId, status, page })
  const roles = useRoles().data

  const closeDialog = useCallback(() => setDialog(null), [])

  function open(next: DialogState) {
    setNotice(null)
    setDialog(next)
  }

  function finish(message: string) {
    setDialog(null)
    setNotice(message)
  }

  const total = users.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / (users.data?.page_size ?? 10)))

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-emerald-900">Usuarios</h1>
          <p className="text-sm text-emerald-700">
            Administra quién puede entrar al sistema y qué puede hacer.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            disabled={!roles}
            onClick={() => open({ type: 'create' })}
            className="rounded-md bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            Nuevo usuario
          </button>
        )}
      </div>

      {notice && (
        <p role="status" className="rounded-md bg-emerald-100 px-3 py-2 text-sm text-emerald-900">
          {notice}
        </p>
      )}

      <div className="grid gap-3 rounded-xl bg-white p-4 ring-1 ring-emerald-100 sm:grid-cols-3">
        <TextField
          label="Buscar por nombre o correo"
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value)
            setPage(1)
          }}
        />
        <SelectField
          label="Filtrar por rol"
          value={roleId}
          onChange={(event) => {
            setRoleId(event.target.value)
            setPage(1)
          }}
        >
          <option value="">Todos los roles</option>
          {roles?.map((role) => (
            <option key={role.id} value={role.id}>
              {roleLabel(role.name)}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Filtrar por estado"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as UserFilters['status'])
            setPage(1)
          }}
        >
          <option value="all">Todos los estados</option>
          <option value="active">Activos</option>
          <option value="inactive">Inactivos</option>
        </SelectField>
      </div>

      <div
        aria-busy={users.isFetching}
        className="overflow-x-auto rounded-xl bg-white ring-1 ring-emerald-100"
      >
        {users.isPending ? (
          <p role="status" className="p-6 text-emerald-700">
            Cargando usuarios…
          </p>
        ) : users.isError ? (
          <div role="alert" className="flex flex-col items-start gap-3 p-6">
            <p className="text-red-700">No se pudieron cargar los usuarios.</p>
            <button type="button" onClick={() => void users.refetch()} className={SECONDARY_BUTTON}>
              Reintentar
            </button>
          </div>
        ) : users.data.items.length === 0 ? (
          <p className="p-6 text-emerald-700">No hay usuarios que coincidan con los filtros.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Lista de usuarios</caption>
            <thead className="border-b border-emerald-100 text-xs uppercase tracking-wide text-emerald-600">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Nombre
                </th>
                <th scope="col" className="px-4 py-3">
                  Correo
                </th>
                <th scope="col" className="px-4 py-3">
                  Rol
                </th>
                <th scope="col" className="px-4 py-3">
                  Estado
                </th>
                <th scope="col" className="px-4 py-3">
                  Último acceso
                </th>
                {canManage && (
                  <th scope="col" className="px-4 py-3 text-right">
                    Acciones
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {users.data.items.map((user) => (
                <tr key={user.id} className="border-b border-emerald-50 last:border-0">
                  <td className="px-4 py-3 font-medium text-emerald-950">
                    {user.full_name}
                    {user.id === me?.id && (
                      <span className="ml-2 text-xs font-normal text-emerald-600">(tú)</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-emerald-800">{user.email}</td>
                  <td className="px-4 py-3 text-emerald-800">{roleLabel(user.role)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge user={user} />
                  </td>
                  <td className="px-4 py-3 text-emerald-800">
                    {formatDateTime(user.last_login_at)}
                  </td>
                  {canManage && (
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          disabled={!roles}
                          aria-label={`Editar a ${user.full_name}`}
                          onClick={() => open({ type: 'edit', user })}
                          className={SECONDARY_BUTTON}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          aria-label={`Restablecer contraseña de ${user.full_name}`}
                          onClick={() => open({ type: 'password', user })}
                          className={SECONDARY_BUTTON}
                        >
                          Contraseña
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {users.data && total > 0 && (
        <div className="flex items-center justify-between text-sm text-emerald-800">
          <p>
            Página {page} de {totalPages} · {total} usuarios
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((current) => current - 1)}
              className={SECONDARY_BUTTON}
            >
              Anterior
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((current) => current + 1)}
              className={SECONDARY_BUTTON}
            >
              Siguiente
            </button>
          </div>
        </div>
      )}

      {dialog?.type === 'create' && roles && (
        <CreateUserDialog
          roles={roles}
          onClose={closeDialog}
          onCreated={(created) => finish(`Usuario creado: ${created.full_name}.`)}
        />
      )}
      {dialog?.type === 'edit' && roles && (
        <EditUserDialog
          key={dialog.user.id}
          user={dialog.user}
          roles={roles}
          isSelf={dialog.user.id === me?.id}
          onClose={closeDialog}
          onSaved={() => finish('Cambios guardados.')}
        />
      )}
      {dialog?.type === 'password' && (
        <ResetPasswordDialog
          key={dialog.user.id}
          user={dialog.user}
          onClose={closeDialog}
          onDone={() => finish(`Contraseña restablecida para ${dialog.user.full_name}.`)}
        />
      )}
    </div>
  )
}
