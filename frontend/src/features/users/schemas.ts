import { z } from 'zod'

import { newPasswordSchema } from '../auth/schemas'

const fullName = z
  .string()
  .trim()
  .min(2, 'Escribe el nombre completo.')
  .max(150, 'El nombre es demasiado largo.')

const email = z
  .string()
  .trim()
  .min(1, 'Escribe el correo electrónico.')
  .pipe(z.email('Escribe un correo electrónico válido.'))

const roleId = z.string().min(1, 'Elige un rol.')

export const createUserSchema = z.object({
  full_name: fullName,
  email,
  password: newPasswordSchema,
  role_id: roleId,
})
export type CreateUserValues = z.infer<typeof createUserSchema>

export const editUserSchema = z.object({
  full_name: fullName,
  role_id: roleId,
  is_active: z.boolean(),
})
export type EditUserValues = z.infer<typeof editUserSchema>

export const resetPasswordSchema = z.object({ password: newPasswordSchema })
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>
