import { useNavigate } from 'react-router'

import { useCurrentUser } from '../features/auth/useAuth'
import { logout } from '../features/auth/session'
import { HealthStatus } from '../features/health/HealthStatus'

export default function HomePage() {
  const user = useCurrentUser()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-emerald-50">
      <h1 className="text-4xl font-semibold text-emerald-800">EMERGER</h1>
      {user && (
        <p className="text-emerald-800">
          Hola, <strong>{user.full_name}</strong> · {user.role}
        </p>
      )}
      <HealthStatus />
      <button
        type="button"
        onClick={() => void handleLogout()}
        className="mt-2 rounded-md border border-emerald-600 px-4 py-2 text-emerald-800 hover:bg-emerald-100"
      >
        Cerrar sesión
      </button>
    </main>
  )
}
