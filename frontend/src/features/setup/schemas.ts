import { z } from 'zod'

import { emailSchema, newPasswordSchema } from '../auth/schemas'

export const setupSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, 'Escribe tu nombre completo.')
      .max(150, 'El nombre es demasiado largo.'),
    email: emailSchema,
    password: newPasswordSchema,
    confirm_password: z.string().min(1, 'Repite la contraseña.'),
  })
  .refine((values) => values.password === values.confirm_password, {
    path: ['confirm_password'],
    message: 'Las contraseñas no coinciden.',
  })

export type SetupValues = z.infer<typeof setupSchema>
