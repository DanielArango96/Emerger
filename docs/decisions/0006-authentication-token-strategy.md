# ADR-0006: Authentication token strategy

- Status: Accepted (implemented in Phase 2)
- Date: 2026-12-19

## Context
Storing tokens in `localStorage` exposes them to theft through XSS.

## Decision
A short-lived JWT access token (15 minutes) kept in memory, and an opaque rotating refresh token (7 days) stored as a hash in the database and delivered in an `httpOnly` cookie. Passwords use Argon2id.

## Consequences
Better protection against XSS. The API needs a strict CORS allow-list and `SameSite` cookies.