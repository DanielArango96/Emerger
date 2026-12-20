# ADR-0003: Single-tenant deployment

- Status: Accepted
- Date: 2026-12-19

## Context
The target users are individual stores. Multi-tenancy adds complexity to every query, migration and test.

## Decision
One deployment serves one business. There is no `tenant_id` column.

## Consequences
Simpler and safer data model. Serving several businesses means several deployments, or a future migration that adds tenancy.