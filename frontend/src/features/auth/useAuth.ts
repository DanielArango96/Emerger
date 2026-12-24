import { useAuthStore } from './authStore'
import { hasPermission, type PermissionCode } from './permissions'

export function useAuthStatus() {
  return useAuthStore((state) => state.status)
}

export function useCurrentUser() {
  return useAuthStore((state) => state.user)
}

export function useHasPermission(code: PermissionCode): boolean {
  return useAuthStore((state) => hasPermission(state.user, code))
}
