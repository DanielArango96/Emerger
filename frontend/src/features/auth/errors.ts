import { ApiError } from '../../lib/api'

export function loginErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return 'Correo o contraseña incorrectos.'
    }
    if (error.status >= 500) {
      return 'El servidor tuvo un problema. Inténtalo de nuevo en unos minutos.'
    }
  }
  return 'No se pudo conectar con el servidor. Revisa tu conexión.'
}

export function setupErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 409) {
      return 'La configuración inicial ya se completó. Inicia sesión.'
    }
    if (error.status === 422) {
      return 'Revisa los datos del formulario.'
    }
    if (error.status >= 500) {
      return 'El servidor tuvo un problema. Inténtalo de nuevo en unos minutos.'
    }
  }
  return 'No se pudo conectar con el servidor. Revisa tu conexión.'
}
