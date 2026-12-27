const ROLE_LABELS: Record<string, string | undefined> = {
  admin: 'Administrador',
  manager: 'Gerente',
  cashier: 'Cajero',
}

export function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role
}
