import { Navigate, Outlet, useLocation } from 'react-router'

import ForbiddenPage from '../../pages/ForbiddenPage'
import { useAuthStore } from './authStore'
import { hasPermission, type PermissionCode } from './permissions'

interface ProtectedRouteProps {
  permission?: PermissionCode
}

export function ProtectedRoute({ permission }: ProtectedRouteProps) {
  const status = useAuthStore((state) => state.status)
  const user = useAuthStore((state) => state.user)
  const location = useLocation()

  if (status === 'loading') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-emerald-50">
        <p role="status" className="text-emerald-700">
          Cargando sesión…
        </p>
      </main>
    )
  }

  if (status === 'anonymous' || user === null) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (permission && !hasPermission(user, permission)) {
    return <ForbiddenPage />
  }

  return <Outlet />
}
