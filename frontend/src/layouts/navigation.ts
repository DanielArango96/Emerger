import { hasPermission, PERMISSIONS, type PermissionCode } from '../features/auth/permissions'
import type { AuthUser } from '../features/auth/types'

export interface NavItem {
  label: string
  /** Page of the entry. Entries without a route are shown as «Próximamente». */
  to?: string
  /** Permission needed to see the entry. Without one, every signed-in user sees it. */
  permission?: PermissionCode
}

export interface NavGroup {
  id: string
  title?: string
  items: NavItem[]
}

export const NAVIGATION: NavGroup[] = [
  { id: 'main', items: [{ label: 'Inicio', to: '/' }] },
  {
    id: 'sales',
    title: 'Ventas',
    items: [
      { label: 'Punto de venta', permission: PERMISSIONS.SALES_CREATE },
      { label: 'Clientes', permission: PERMISSIONS.CUSTOMERS_READ },
      { label: 'Caja', permission: PERMISSIONS.CASH_OPERATE },
    ],
  },
  {
    id: 'inventory',
    title: 'Inventario',
    items: [
      { label: 'Productos', permission: PERMISSIONS.PRODUCTS_READ },
      { label: 'Existencias', permission: PERMISSIONS.INVENTORY_READ },
    ],
  },
  {
    id: 'supply',
    title: 'Abastecimiento',
    items: [
      { label: 'Proveedores', permission: PERMISSIONS.SUPPLIERS_READ },
      { label: 'Compras', permission: PERMISSIONS.PURCHASES_READ },
    ],
  },
  {
    id: 'analysis',
    title: 'Análisis',
    items: [{ label: 'Reportes', permission: PERMISSIONS.REPORTS_READ }],
  },
  {
    id: 'admin',
    title: 'Administración',
    items: [{ label: 'Usuarios', to: '/usuarios', permission: PERMISSIONS.USERS_READ }],
  },
]

/** The navigation a user is allowed to see. Groups left empty are removed. */
export function visibleNavigation(
  user: Pick<AuthUser, 'permissions'> | null,
  groups: NavGroup[] = NAVIGATION,
): NavGroup[] {
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.permission || hasPermission(user, item.permission)),
    }))
    .filter((group) => group.items.length > 0)
}
