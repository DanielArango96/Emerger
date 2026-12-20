# ADR-0001: Modular monolith in a monorepo

- Status: Accepted
- Date: 2026-12-19

## Context
The system has about ten business modules and a single developer. Microservices would add operational cost without benefit at this scale.

## Decision
One repository with `backend/` and `frontend/`. The backend is a modular monolith where each module owns its models, schemas, repository, service and router.

## Consequences
One deployment unit and simple local development. Module boundaries are enforced by convention and review: modules interact only through services.