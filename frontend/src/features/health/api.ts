import { apiFetch } from '../../lib/api'

export interface HealthResponse {
  status: 'ok' | 'degraded'
  database: 'up' | 'down'
  app: string
  version: string
  environment: string
}

export function fetchHealth(): Promise<HealthResponse> {
  return apiFetch<HealthResponse>('/health')
}
