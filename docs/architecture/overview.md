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
| Frontend | React, TypeScript (strict), Vite, Tailwind CSS, React Router, TanStack Query | `frontend/` |
| Backend | Python 3.13, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic | `backend/` |
| Database | PostgreSQL 17 | `docker-compose.yml` |
| Infrastructure | Docker, Docker Compose, GitHub Actions | `.github/`, Dockerfiles |

## Backend layering

Each business module will contain its own `models`, `schemas`, `repository`, `service` and `router`.

1. Flow: `router -> service -> repository -> database`.
2. The router has no business logic, the service writes no SQL and the repository decides no rules.
3. Modules talk to each other through services, never through another module's repository.
4. Transactions are controlled in the service: a sale is a single atomic unit.
5. Dependencies are injected with FastAPI `Depends` so they can be replaced in tests.

## Frontend structure

Code is organized by feature under `frontend/src/features/<feature>/` (api, hooks, components, tests).
Shared code lives in `frontend/src/lib/` and `frontend/src/components/`.
Server state is managed with TanStack Query. Forms will use React Hook Form and Zod.

## Quality gates

Every pull request must pass two required checks before it can be merged into `main`:

- `backend`: Ruff (lint and format), mypy (strict), Alembic migrations and drift check, pytest against a real PostgreSQL.
- `frontend`: ESLint, Prettier, Vitest and a production build.

## Status

Implemented in Phase 1: project skeleton, `GET /health` (reports database status), database connection, Alembic, Docker stack, CI and the health status page.

Planned: the `/api/v1` prefix, uniform error format and pagination arrive with the first business endpoints (Phase 2).