import { useQueryClient } from '@tanstack/react-query'
import { Navigate, useNavigate } from 'react-router'

import { useSetupStatus } from '../features/auth/useSetupStatus'
import { SetupForm } from '../features/setup/SetupForm'

export default function SetupPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const setup = useSetupStatus()

  if (setup.isPending) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-emerald-50">
        <p role="status" className="text-emerald-700">
          Comprobando el estado del sistema…
        </p>
      </main>
    )
  }

  if (setup.isError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-emerald-50 px-4">
        <p role="alert" className="text-center text-red-700">
          No se pudo conectar con el servidor. Revisa que esté en marcha y recarga la página.
        </p>
      </main>
    )
  }

  if (!setup.data.setup_required) {
    return <Navigate to="/login" replace />
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-emerald-50 px-4 py-8">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-sm ring-1 ring-emerald-100">
        <h1 className="mb-1 text-3xl font-semibold text-emerald-800">Bienvenido a EMERGER</h1>
        <p className="mb-6 text-sm text-emerald-700">
          Crea la cuenta de administrador. Será la primera de tu negocio y podrá crear a los demás
          usuarios.
        </p>
        <SetupForm
          onSuccess={() => {
            void queryClient.invalidateQueries({ queryKey: ['setup-status'] })
            navigate('/login', { replace: true, state: { setupDone: true } })
          }}
        />
      </div>
    </main>
  )
}
