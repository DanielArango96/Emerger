import { Navigate, useLocation, useNavigate } from 'react-router'

import { LoginForm } from '../features/auth/LoginForm'
import { useAuthStore } from '../features/auth/authStore'
import { useSetupStatus } from '../features/auth/useSetupStatus'

function safeDestination(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/'
}

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const status = useAuthStore((state) => state.status)
  const setup = useSetupStatus()
  const setupDone = (location.state as { setupDone?: boolean } | null)?.setupDone === true
  const destination = safeDestination(location.state)

  if (status === 'authenticated') {
    return <Navigate to={destination} replace />
  }
  if (setup.data?.setup_required) {
    return <Navigate to="/setup" replace />
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-emerald-50 px-4">
      <div className="w-full max-w-sm rounded-xl bg-white p-8 shadow-sm ring-1 ring-emerald-100">
        <h1 className="mb-1 text-3xl font-semibold text-emerald-800">EMERGER</h1>
        <p className="mb-6 text-sm text-emerald-700">Inicia sesión para continuar.</p>

        {setupDone && (
          <p
            role="status"
            className="mb-4 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
          >
            Administrador creado. Ya puedes iniciar sesión.
          </p>
        )}

        <LoginForm onSuccess={() => navigate(destination, { replace: true })} />
      </div>
    </main>
  )
}
