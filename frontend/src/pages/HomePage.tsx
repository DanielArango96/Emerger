import { HealthStatus } from '../features/health/HealthStatus'

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-emerald-50">
      <h1 className="text-4xl font-semibold text-emerald-800">EMERGER</h1>
      <HealthStatus />
    </main>
  )
}
