# ADR-0002: Synchronous SQLAlchemy

- Status: Accepted
- Date: 2026-12-19

## Context
A neighborhood store has low concurrent load. Transaction boundaries and tests are easier to reason about without async.

## Decision
SQLAlchemy 2.x in synchronous style with psycopg 3. Endpoints that touch the database are plain `def`, which FastAPI runs in a thread pool.

## Consequences
Simpler code and tests. Moving to async later is possible if the load requires it.