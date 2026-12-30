# Authentication schema

Status: implemented in Phase 2. Migrations: `98ee890e43bd` (empty base), `7886a2238e25` (tables) and `8c6289f36bfc` (roles and permissions seed).

```mermaid
erDiagram
  ROLES ||--o{ USERS : has
  ROLES }o--o{ PERMISSIONS : role_permissions
  USERS ||--o{ REFRESH_TOKENS : owns
  USERS {
    uuid id PK
    string email UK
    string full_name
    string password_hash
    uuid role_id FK
    bool is_active
    int failed_login_attempts
    timestamptz locked_until
    timestamptz last_login_at
  }
  ROLES {
    uuid id PK
    string name UK
    string description
  }
  PERMISSIONS {
    uuid id PK
    string code UK
    string description
  }
  REFRESH_TOKENS {
    uuid id PK
    uuid user_id FK
    uuid family_id
    string token_hash UK
    timestamptz expires_at
    timestamptz revoked_at
    string user_agent
  }
```

## Tables

| Table | Notes |
|---|---|
| `users` | `email` is unique and must be lowercase (`CHECK email = lower(email)`). `role_id` uses `ON DELETE RESTRICT`. Index on `role_id`. |
| `roles` | Three seeded roles: `admin`, `manager`, `cashier`. |
| `permissions` | 25 seeded codes such as `users:manage`. |
| `role_permissions` | Composite primary key. Both foreign keys cascade on delete. |
| `refresh_tokens` | Stores only the SHA-256 hash of the token. `family_id` groups the tokens of one session. Deleting a user deletes their tokens. Indexes on `user_id` and `family_id`. |

## Differences from the planned model

- The planned unique index on `lower(email)` was replaced by a lowercase `CHECK` plus a plain `UNIQUE`. The application lowercases emails before saving, and Alembic cannot compare functional indexes reliably.
- `refresh_tokens.family_id` was added to detect token theft and revoke a whole session.
- `users.failed_login_attempts` and `users.locked_until` support the temporary lockout.

## Seed data

The seed lives in a migration so every new database, including the CI one, is born with the roles and permissions. `backend/app/modules/auth/permissions.py` is the source of truth in code and a test compares it with the database.