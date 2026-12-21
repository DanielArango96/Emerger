"""seed roles and permissions

Revision ID: 8c6289f36bfc
Revises: 7886a2238e25
Create Date: 2026-12-19 22:35:02.444282

"""

from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "8c6289f36bfc"
down_revision: str | None = "7886a2238e25"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


PERMISSIONS = [
    ("users:read", "View users"),
    ("users:manage", "Create, edit and deactivate users"),
    ("products:read", "View products and categories"),
    ("products:write", "Create, edit and deactivate products and categories"),
    ("costs:read", "View purchase costs and margins"),
    ("inventory:read", "View stock levels and inventory movements"),
    ("inventory:adjust", "Register inventory entries, exits and adjustments"),
    ("sales:create", "Register sales"),
    ("sales:read", "View sales"),
    ("sales:void", "Void sales"),
    ("customers:read", "View customers"),
    ("customers:write", "Create and edit customers"),
    ("suppliers:read", "View suppliers"),
    ("suppliers:write", "Create and edit suppliers"),
    ("purchases:read", "View purchases"),
    ("purchases:create", "Register purchases"),
    ("purchases:void", "Void purchases"),
    ("cash:operate", "Open and close the own cash session and register cash movements"),
    ("cash:read_all", "View every cash session"),
    ("expenses:read", "View expenses"),
    ("expenses:write", "Register expenses"),
    ("reports:read", "View reports"),
    ("dashboard:read", "View the dashboard"),
    ("settings:manage", "Manage business settings"),
    ("audit:read", "View the audit log"),
]

ROLES = [
    ("admin", "Full access to the system"),
    ("manager", "Catalog, inventory, purchases, cash and reports"),
    ("cashier", "Point of sale, customers and own cash session"),
]

MANAGER_EXCLUDED = {"users:read", "users:manage", "settings:manage", "audit:read"}
CASHIER_CODES = [
    "products:read",
    "sales:create",
    "sales:read",
    "customers:read",
    "customers:write",
    "cash:operate",
]


def upgrade() -> None:
    bind = op.get_bind()
    bind.execute(
        sa.text(
            "INSERT INTO permissions (id, code, description) "
            "VALUES (gen_random_uuid(), :code, :description)"
        ),
        [
            {"code": code, "description": description}
            for code, description in PERMISSIONS
        ],
    )
    bind.execute(
        sa.text(
            "INSERT INTO roles (id, name, description) "
            "VALUES (gen_random_uuid(), :name, :description)"
        ),
        [{"name": name, "description": description} for name, description in ROLES],
    )
    grants = {
        "admin": [code for code, _ in PERMISSIONS],
        "manager": [code for code, _ in PERMISSIONS if code not in MANAGER_EXCLUDED],
        "cashier": CASHIER_CODES,
    }
    statement = sa.text(
        "INSERT INTO role_permissions (role_id, permission_id) "
        "SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN :codes "
        "WHERE r.name = :role"
    ).bindparams(sa.bindparam("codes", expanding=True))
    for role, codes in grants.items():
        bind.execute(statement, {"role": role, "codes": codes})


def downgrade() -> None:
    bind = op.get_bind()
    names = [name for name, _ in ROLES]
    codes = [code for code, _ in PERMISSIONS]
    bind.execute(
        sa.text(
            "DELETE FROM role_permissions WHERE role_id IN "
            "(SELECT id FROM roles WHERE name IN :names)"
        ).bindparams(sa.bindparam("names", expanding=True)),
        {"names": names},
    )
    bind.execute(
        sa.text("DELETE FROM roles WHERE name IN :names").bindparams(
            sa.bindparam("names", expanding=True)
        ),
        {"names": names},
    )
    bind.execute(
        sa.text("DELETE FROM permissions WHERE code IN :codes").bindparams(
            sa.bindparam("codes", expanding=True)
        ),
        {"codes": codes},
    )
