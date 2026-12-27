import { ApiError } from '../../lib/api'

const OFFLINE = 'No se pudo conectar con el servidor. Revisa tu conexión.'
const SERVER = 'El servidor tuvo un problema. Inténtalo de nuevo en unos minutos.'

function fallback(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 403) return 'No tienes permiso para hacer esto.'
    if (error.status === 404) return 'El usuario ya no existe. Recarga la lista.'
    if (error.status === 422) return 'Revisa los datos del formulario.'
    if (error.status >= 500) return SERVER
    return 'No se pudo completar la acción.'
  }
  return OFFLINE
}

export function createUserErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 409) {
    return 'Ya existe un usuario con ese correo.'
  }
  return fallback(error)
}

export function updateUserErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 409) {
    return 'No se puede hacer este cambio: el sistema necesita al menos un administrador activo, y no puedes desactivarte ni cambiarte el rol a ti mismo.'
  }
  return fallback(error)
}

export const resetPasswordErrorMessage = fallback
