# Authentication and authorization

Status: implemented in Phase 2.

## Overview

| Piece | Choice |
|---|---|
| Password storage | Argon2id (pwdlib). 10 to 128 characters, no spaces at the ends. |
| Access token | JWT (HS256) signed with `JWT_SECRET`, valid for 15 minutes. Claims: `sub`, `type=access`, `iat`, `exp`. Sent as `Authorization: Bearer`. Kept in memory by the frontend and never written to browser storage. |
| Refresh token | Opaque random value, valid for 7 days. Only its SHA-256 hash is stored. Delivered in an `httpOnly` cookie (`refresh_token`, `SameSite=Lax`, path `/api/v1/auth`, `Secure` when `COOKIE_SECURE=true`). |
| Sessions | Every login starts a token family. Each refresh replaces the token with a new one of the same family. |
| Authorization | Role based: roles own permissions and endpoints require permissions. |

## Login and refresh flow

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant D as Database
  B->>A: POST /auth/login with email and password
  A->>D: load the user row and lock it
  A->>A: verify the Argon2id hash
  A->>D: reset the failure counter and store the refresh token hash
  A-->>B: 200 access token and refresh cookie
  Note over B: the access token lives in memory only
  B->>A: request with the Authorization Bearer header
  A->>D: load the user and the permissions of the role
  A-->>B: 200, or 401 without a valid token, or 403 without permission
  B->>A: POST /auth/refresh with the cookie
  A->>D: lock the token row, revoke it and store the next token
  A-->>B: 200 new access token and new cookie
```

When the page is reloaded the access token is lost, so the frontend calls `/auth/refresh` once at startup. The browser sends the cookie and the API answers with a new access token. When a request receives a 401 the frontend renews the session once and repeats the request. Concurrent renewals share a single request.

## Login rules

- Unknown email, wrong password, locked account and deactivated user all get the same `401 invalid_credentials` answer, so nobody can learn which accounts exist.
- When the email does not exist, or the account is locked, a dummy hash is still computed so the response time does not reveal it.
- Five failed attempts lock the account for 15 minutes (`MAX_FAILED_LOGIN_ATTEMPTS` and `LOCKOUT_MINUTES` in the settings). A locked account rejects even the correct password. A successful login resets the counter and the lock expires by itself.
- A deactivated user with the right password is rejected but not counted as a failed attempt.
- The user row is locked (`SELECT ... FOR UPDATE`) while the attempt is evaluated, so parallel requests cannot bypass the counter.

## Refresh token rotation

| Situation | Result |
|---|---|
| Valid token | Revoked and replaced by a new token of the same family |
| Unknown or missing token | 401 |
| Expired token | 401 |
| Revoked token presented within 10 seconds | 401, the session survives (parallel tabs and double requests) |
| Revoked token presented after 10 seconds | 401 and the whole family is revoked, because the token may have been stolen |
| User deactivated or deleted | 401 and the whole family is revoked |
| Logout | The whole family is revoked and the cookie is cleared. Always answers 204 |

Deactivating a user, changing their role or resetting their password also revokes all their sessions.

## Authorization

Every request loads the user from the database, so a deactivation or a role change takes effect immediately, without waiting for the access token to expire.

- `401 Unauthorized`: the system does not know who you are (missing, expired or invalid token). Carries `WWW-Authenticate: Bearer`.
- `403 Forbidden`: you are known but your role lacks the permission. The answer never names the missing permission.

The 25 permission codes live in `backend/app/modules/auth/permissions.py` and are seeded by a migration. A test checks that code and database match.

| Role | Permissions |
|---|---|
| Administrator | All 25 |
| Manager | 21: everything except `users:read`, `users:manage`, `settings:manage` and `audit:read` |
| Cashier | 6: `products:read`, `sales:create`, `sales:read`, `customers:read`, `customers:write`, `cash:operate` |

The frontend hides menu entries and protects routes with the same permissions, but only as a convenience. The real control is the backend.

## Endpoints

| Method | Path | Access |
|---|---|---|
| GET | `/health` | Public |
| GET | `/api/v1/setup/status` | Public |
| POST | `/api/v1/setup` | Public while there are no users, then 409 forever |
| POST | `/api/v1/auth/login` | Public |
| POST | `/api/v1/auth/refresh` | Refresh cookie |
| POST | `/api/v1/auth/logout` | Refresh cookie, always 204 |
| GET | `/api/v1/auth/me` | Any signed-in user |
| GET | `/api/v1/users/roles` | `users:read` |
| GET | `/api/v1/users` | `users:read` |
| GET | `/api/v1/users/{id}` | `users:read` |
| POST | `/api/v1/users` | `users:manage` |
| PATCH | `/api/v1/users/{id}` | `users:manage` |
| POST | `/api/v1/users/{id}/password` | `users:manage` |

User rules: users are never deleted, only deactivated. The last active administrator cannot be deactivated or lose the role, and nobody can deactivate themselves or change their own role. These changes are serialized with a database advisory lock.

## Planned hardening (Phase 8)

- Security headers (`X-Content-Type-Options`, CSP) and a stricter CORS review.
- Rate limiting per IP address. Today only the per-account lockout exists.
- Disable `/docs` and `/openapi.json` in production.
- Review of the whole system against the OWASP Top 10.