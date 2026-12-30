# ADR-0006: Authentication token strategy

- Status: Accepted (implemented in Phase 2)
- Date: 2026-12-19

## Context
Storing tokens in `localStorage` exposes them to theft through XSS.

## Decision
A short-lived JWT access token (15 minutes) kept in memory, and an opaque rotating refresh token (7 days) stored as a SHA-256 hash in the database and delivered in an `httpOnly` cookie scoped to `/api/v1/auth`. Passwords use Argon2id.

Every login starts a token family. Each refresh revokes the used token and issues a new one of the same family. Presenting a revoked token after a 10 second grace period revokes the whole family, because it is the sign of a stolen token. The grace period covers parallel tabs and double requests.

The user is loaded from the database on every request, so deactivations and role changes apply immediately.

## Consequences
Better protection against XSS. The API needs a strict CORS allow-list and `SameSite` cookies. The frontend must renew the session at startup and after a 401. Details are in `docs/architecture/authentication.md`.