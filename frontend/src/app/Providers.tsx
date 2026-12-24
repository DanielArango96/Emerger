import { QueryClientProvider } from '@tanstack/react-query'
import { useEffect, type ReactNode } from 'react'
import { BrowserRouter } from 'react-router'

import { bootstrapSession } from '../features/auth/session'
import { queryClient } from '../lib/queryClient'

function AuthBootstrap({ children }: { children: ReactNode }) {
  useEffect(() => {
    void bootstrapSession()
  }, [])

  return <>{children}</>
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthBootstrap>{children}</AuthBootstrap>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
