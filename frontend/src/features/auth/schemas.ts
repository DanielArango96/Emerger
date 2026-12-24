import { z } from 'zod'

export const MIN_PASSWORD_LENGTH = 10
export const MAX_PASSWORD_LENGTH = 128

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Escribe tu correo electrónico.')
  .pipe(z.email('Escribe un correo electrónico válido.'))

export const newPasswordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`)
  .max(MAX_PASSWORD_LENGTH, `La contraseña no puede superar ${MAX_PASSWORD_LENGTH} caracteres.`)
  .refine(
    (value) => value === value.trim(),
    'La contraseña no puede empezar ni terminar con espacios.',
  )

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, 'Escribe tu contraseña.')
    .max(MAX_PASSWORD_LENGTH, `La contraseña no puede superar ${MAX_PASSWORD_LENGTH} caracteres.`),
})

export type LoginValues = z.infer<typeof loginSchema>
