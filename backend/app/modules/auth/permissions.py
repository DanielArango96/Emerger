from enum import StrEnum


class PermissionCode(StrEnum):
    USERS_READ = "users:read"
    USERS_MANAGE = "users:manage"
    PRODUCTS_READ = "products:read"
    PRODUCTS_WRITE = "products:write"
    COSTS_READ = "costs:read"
    INVENTORY_READ = "inventory:read"
    INVENTORY_ADJUST = "inventory:adjust"
    SALES_CREATE = "sales:create"
    SALES_READ = "sales:read"
    SALES_VOID = "sales:void"
    CUSTOMERS_READ = "customers:read"
    CUSTOMERS_WRITE = "customers:write"
    SUPPLIERS_READ = "suppliers:read"
    SUPPLIERS_WRITE = "suppliers:write"
    PURCHASES_READ = "purchases:read"
    PURCHASES_CREATE = "purchases:create"
    PURCHASES_VOID = "purchases:void"
    CASH_OPERATE = "cash:operate"
    CASH_READ_ALL = "cash:read_all"
    EXPENSES_READ = "expenses:read"
    EXPENSES_WRITE = "expenses:write"
    REPORTS_READ = "reports:read"
    DASHBOARD_READ = "dashboard:read"
    SETTINGS_MANAGE = "settings:manage"
    AUDIT_READ = "audit:read"


class RoleName(StrEnum):
    ADMIN = "admin"
    MANAGER = "manager"
    CASHIER = "cashier"


_MANAGER_EXCLUDED = frozenset(
    {
        PermissionCode.USERS_READ,
        PermissionCode.USERS_MANAGE,
        PermissionCode.SETTINGS_MANAGE,
        PermissionCode.AUDIT_READ,
    }
)

ROLE_PERMISSIONS: dict[RoleName, frozenset[PermissionCode]] = {
    RoleName.ADMIN: frozenset(PermissionCode),
    RoleName.MANAGER: frozenset(PermissionCode) - _MANAGER_EXCLUDED,
    RoleName.CASHIER: frozenset(
        {
            PermissionCode.PRODUCTS_READ,
            PermissionCode.SALES_CREATE,
            PermissionCode.SALES_READ,
            PermissionCode.CUSTOMERS_READ,
            PermissionCode.CUSTOMERS_WRITE,
            PermissionCode.CASH_OPERATE,
        }
    ),
}
