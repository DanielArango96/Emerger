import { Link } from 'react-router'

export default function ForbiddenPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-emerald-50">
      <h1 className="text-3xl font-semibold text-emerald-800">No tienes permiso</h1>
      <p className="text-emerald-700">Tu rol no permite ver esta página.</p>
      <Link to="/" className="text-emerald-700 underline">
        Volver al inicio
      </Link>
    </main>
  )
}
