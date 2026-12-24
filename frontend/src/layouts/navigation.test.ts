import { describe, expect, it } from 'vitest'

import { PERMISSIONS } from '../features/auth/permissions'
import { visibleNavigation } from './navigation'

const ADMIN: string[] = Object.values(PERMISSIONS)
const MANAGER_EXCLUDED: string[] = [
  PERMISSIONS.USERS_READ,
  PERMISSIONS.USERS_MANAGE,
  PERMISSIONS.SETTINGS_MANAGE,
  PERMISSIONS.AUDIT_READ,
]
const MANAGER = ADMIN.filter((code) => !MANAGER_EXCLUDED.includes(code))
const CASHIER: string[] = [
  PERMISSIONS.PRODUCTS_READ,
  PERMISSIONS.SALES_CREATE,
  PERMISSIONS.SALES_READ,
  PERMISSIONS.CUSTOMERS_READ,
  PERMISSIONS.CUSTOMERS_WRITE,
  PERMISSIONS.CASH_OPERATE,
]

function labels(permissions: string[] | null): string[] {
  const user = permissions === null ? null : { permissions }
  return visibleNavigation(user).flatMap((group) => group.items.map((item) => item.label))
}

describe('visibleNavigation', () => {
  it('shows only the home page when there is no user', () => {
    expect(labels(null)).toEqual(['Inicio'])
  })

  it('shows only the home page to a user without permissions', () => {
    expect(labels([])).toEqual(['Inicio'])
  })

  it('shows a cashier the sales entries and the product catalog', () => {
    expect(labels(CASHIER)).toEqual(['Inicio', 'Punto de venta', 'Clientes', 'Caja', 'Productos'])
  })

  it('shows a manager everything except user administration', () => {
    expect(labels(MANAGER)).toEqual([
      'Inicio',
      'Punto de venta',
      'Clientes',
      'Caja',
      'Productos',
      'Existencias',
      'Proveedores',
      'Compras',
      'Reportes',
    ])
  })

  it('shows an administrator every entry', () => {
    expect(labels(ADMIN)).toEqual([
      'Inicio',
      'Punto de venta',
      'Clientes',
      'Caja',
      'Productos',
      'Existencias',
      'Proveedores',
      'Compras',
      'Reportes',
      'Usuarios',
    ])
  })

  it('removes the groups that end up empty', () => {
    const groups = visibleNavigation({ permissions: CASHIER }).map((group) => group.id)

    expect(groups).toEqual(['main', 'sales', 'inventory'])
  })
})
