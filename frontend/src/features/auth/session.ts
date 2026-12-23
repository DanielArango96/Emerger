import { ApiError, configureAuth } from '../../lib/api'
import { queryClient } from '../../lib/queryClient'
import { requestLogin, requestLogout, requestRefresh } from './api'
import { useAuthStore } from './authStore'
import type { AuthUser } from './types'

let refreshInFlight: Promise<string | null> | null = null

async function runRefresh(): Promise<string | null> {
  try {
    const data = await requestRefresh()
    useAuthStore.getState().setSession(data.access_token, data.user)
    return data.access_token
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      useAuthStore.getState().clearSession()
      return null
    }
    throw error
  }
}

/** Renew the session. Concurrent callers share a single request. */
export function refreshSession(): Promise<string | null> {
  refreshInFlight ??= runRefresh().finally(() => {
    refreshInFlight = null
  })
  return refreshInFlight
}

/** Recover the session on page load using the refresh cookie. */
export async function bootstrapSession(): Promise<void> {
  try {
    await refreshSession()
  } catch {
    useAuthStore.getState().clearSession()
  }
}

export async function login(email: string, password: string): Promise<AuthUser> {
  const data = await requestLogin(email, password)
  useAuthStore.getState().setSession(data.access_token, data.user)
  return data.user
}

export async function logout(): Promise<void> {
  try {
    await requestLogout()
  } catch {
    // The local session is cleared even if the server cannot be reached.
  }
  useAuthStore.getState().clearSession()
  queryClient.clear()
}

export function installAuthHandlers(): void {
  configureAuth({
    getAccessToken: () => useAuthStore.getState().accessToken,
    refresh: refreshSession,
    onSessionExpired: () => {
      useAuthStore.getState().clearSession()
      queryClient.clear()
    },
  })
}
