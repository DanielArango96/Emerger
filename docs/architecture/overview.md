# Architecture overview

EMERGER is a point-of-sale and business management system for small neighborhood stores.
It is a **modular monolith**: one backend, one frontend and one PostgreSQL database.

## System context

```mermaid
flowchart LR
  Browser["Browser"]
  Web["nginx serving the React SPA"]
  API["FastAPI backend"]
  DB[("PostgreSQL 17")]
  Browser -->|"static files"| Web
  Browser -->|"REST / JSON"| API
  API -->|"SQLAlchemy"| DB
```

## Components

| Component | Technology | Folder |
|---|---|---|
| Frontend | React, TypeScript (strict), Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, Zustand | `frontend/` |
| Backend | Python 3.13, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic | `backend/` |
| Database | PostgreSQL 17 | `docker-compose.yml` |
| Infrastructure | Docker, Docker Compose, GitHub Actions | `.github/`, Dockerfiles |

## Backend layering

Each business module contains its own `models`, `schemas`, `repository`, `service` and `router` under `backend/app/modules/<module>/`.

1. Flow: `router -> service -> repository -> database`.
2. The router has no business logic, the service writes no SQL and the repository decides no rules.
3. Modules talk to each other through services, never through another module's repository.
4. Transactions are controlled in the service: a sale is a single atomic unit.
5. Dependencies are injected with FastAPI `Depends` so they can be replaced in tests.

Implemented modules: `auth` (login, sessions, setup, permissions) and `users`. Shared pieces live in `app/core` (settings, security, errors, middleware) and `app/db`.

## API conventions

- Business routes live under `/api/v1`. `/health` stays at the root because Docker uses it.
- Every error has the same shape: `{ code, message, details, request_id }`. Validation errors never echo the submitted values. Unexpected errors never leak internals.
- Every response carries an `X-Request-ID` header that also appears in error bodies and logs.
- Lists are paginated with `page` and `page_size` and answer `{ items, total, page, page_size }`.
- Responses that carry tokens use `Cache-Control: no-store`.
- Authentication and permissions are described in [authentication.md](authentication.md).

## Frontend structure

Code is organized by feature under `frontend/src/features/<feature>/` (auth, setup, users, health). Layout and navigation live in `src/layouts/`, reusable form pieces in `src/components/`, and the HTTP client, query client and helpers in `src/lib/`. Server state uses TanStack Query, forms use React Hook Form with Zod, and the session lives in a small Zustand store that never persists.

## Quality gates

Every pull request must pass two required checks before it can be merged into `main`:

- `backend`: Ruff (lint and format), mypy (strict), Alembic migrations and drift check, pytest against a real PostgreSQL.
- `frontend`: ESLint, Prettier, Vitest and a production build.

See [testing.md](../development/testing.md).

## Status

Implemented: project skeleton, Docker stack and CI (Phase 1), and authentication, roles and user administration (Phase 2).

Planned: products and inventory (Phase 3), then point of sale, customers, suppliers, purchases, cash, reports and deployment.