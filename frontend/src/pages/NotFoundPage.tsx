import { Link } from 'react-router'

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-emerald-50">
      <h1 className="text-3xl font-semibold text-emerald-800">Página no encontrada</h1>
      <Link to="/" className="text-emerald-700 underline">
        Volver al inicio
      </Link>
    </main>
  )
}
