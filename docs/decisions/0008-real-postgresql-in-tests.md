# ADR-0008: Real PostgreSQL in tests

- Status: Accepted
- Date: 2026-12-19

## Context
The system relies on PostgreSQL features: partial unique indexes, row locks and `NUMERIC`. SQLite would not reproduce them.

## Decision
Tests and CI run against a real PostgreSQL 17, as a service container in GitHub Actions and a Docker container locally.

## Consequences
Tests reflect production behavior. CI needs a database service and runs somewhat slower.