import { useQuery } from '@tanstack/react-query'

import { apiFetch } from '../../lib/api'

interface SetupStatus {
  setup_required: boolean
}

export function useSetupStatus() {
  return useQuery({
    queryKey: ['setup-status'],
    queryFn: () => apiFetch<SetupStatus>('/api/v1/setup/status', undefined, { skipAuth: true }),
    retry: false,
    staleTime: 0,
  })
}
