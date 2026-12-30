# Data model

Status: **in progress**. Tables are created progressively with Alembic migrations. Implemented so far: the authentication tables, described in [auth-schema.md](auth-schema.md). The rest are planned.

## Conventions

- UUID primary keys.
- `created_at` and `updated_at` as `timestamptz` in UTC.
- Table names in English, plural, `snake_case`.
- Money as `NUMERIC(12,2)`, quantities as `NUMERIC(12,3)`.
- Statuses as `VARCHAR` with `CHECK` constraints (native enums are hard to migrate).
- Soft deactivation with `is_active`.
- Sale prices include tax, which is itemized with `tax_rate`.

## Entity relationships

```mermaid
erDiagram
  ROLES ||--o{ USERS : has
  ROLES }o--o{ PERMISSIONS : role_permissions
  USERS ||--o{ REFRESH_TOKENS : owns
  CATEGORIES ||--o{ PRODUCTS : groups
  PRODUCTS ||--o{ INVENTORY_MOVEMENTS : tracks
  USERS ||--o{ INVENTORY_MOVEMENTS : registers
  CUSTOMERS |o--o{ SALES : buys
  USERS ||--o{ SALES : sells
  CASH_SESSIONS ||--o{ SALES : contains
  SALES ||--|{ SALE_ITEMS : has
  PRODUCTS ||--o{ SALE_ITEMS : sold_as
  SALES ||--|{ SALE_PAYMENTS : paid_with
  PAYMENT_METHODS ||--o{ SALE_PAYMENTS : used_in
  SUPPLIERS ||--o{ PURCHASES : supplies
  PURCHASES ||--|{ PURCHASE_ITEMS : has
  PRODUCTS ||--o{ PURCHASE_ITEMS : bought_as
  CASH_REGISTERS ||--o{ CASH_SESSIONS : runs
  USERS ||--o{ CASH_SESSIONS : opens
  CASH_SESSIONS ||--o{ CASH_MOVEMENTS : records
  EXPENSE_CATEGORIES ||--o{ EXPENSES : classifies
  USERS ||--o{ EXPENSES : registers
  USERS ||--o{ AUDIT_LOGS : performs
```

## Key integrity rules

- `products.stock_quantity` equals the sum of `inventory_movements.quantity_delta`. Only the inventory service changes it.
- Sales require an open cash session. Only one session can be open per cash register (partial unique index).
- Totals are computed on the server. Prices come from the database.
- Inventory movements, cash movements, sales and purchases are never updated or deleted. They are voided with a counter-movement.
- Sale items keep a snapshot of product name, SKU, price and cost.
- Sale numbers come from a PostgreSQL sequence.