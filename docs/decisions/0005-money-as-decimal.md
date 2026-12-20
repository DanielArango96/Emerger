# ADR-0005: Money as Decimal

- Status: Accepted
- Date: 2026-12-19

## Context
Floating point numbers produce rounding errors that are unacceptable for money.

## Decision
`NUMERIC(12,2)` in PostgreSQL and `Decimal` in Python, never `float`. A single rounding rule, `ROUND_HALF_UP`, is applied per line. JSON represents money as decimal strings.

## Consequences
Exact totals. The frontend must not use floating point arithmetic for money.