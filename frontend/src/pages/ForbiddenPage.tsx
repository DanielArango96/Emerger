import { Link } from 'react-router'

export default function ForbiddenPage() {
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <h1 className="text-3xl font-semibold text-emerald-800">No tienes permiso</h1>
      <p className="text-emerald-700">Tu rol no permite ver esta página.</p>
      <Link to="/" className="text-emerald-700 underline">
        Volver al inicio
      </Link>
    </section>
  )
}
