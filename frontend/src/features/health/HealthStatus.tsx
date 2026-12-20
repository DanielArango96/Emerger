import { ApiError } from '../../lib/api'
import { useHealth } from './useHealth'

export function HealthStatus() {
  const query = useHealth()

  if (query.isPending) {
    return (
      <p role="status" className="text-sm text-emerald-700">
        Comprobando conexión…
      </p>
    )
  }

  if (query.isError) {
    const databaseDown = query.error instanceof ApiError && query.error.status === 503
    return (
      <p role="status" className="text-sm text-red-700">
        {databaseDown
          ? 'La API responde, pero la base de datos no.'
          : 'No se pudo conectar con la API.'}
      </p>
    )
  }

  return (
    <p role="status" className="text-sm text-emerald-700">
      API {query.data.version} · base de datos conectada · {query.data.environment}
    </p>
  )
}
