import { roleLabel } from '../features/auth/roles'
import { useCurrentUser } from '../features/auth/useAuth'
import { HealthStatus } from '../features/health/HealthStatus'

export default function HomePage() {
  const user = useCurrentUser()
  const firstName = user?.full_name.split(' ')[0] ?? ''

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-emerald-900">Hola, {firstName}</h1>
        <p className="mt-1 text-emerald-700">Bienvenido a EMERGER.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <section
          aria-labelledby="account-title"
          className="rounded-xl bg-white p-5 ring-1 ring-emerald-100"
        >
          <h2
            id="account-title"
            className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-600"
          >
            Tu cuenta
          </h2>
          <p className="text-emerald-950">{user?.email}</p>
          <p className="text-sm text-emerald-700">{user ? roleLabel(user.role) : ''}</p>
        </section>

        <section
          aria-labelledby="system-title"
          className="rounded-xl bg-white p-5 ring-1 ring-emerald-100"
        >
          <h2
            id="system-title"
            className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-600"
          >
            Estado del sistema
          </h2>
          <HealthStatus />
        </section>
      </div>
    </div>
  )
}
