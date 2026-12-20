# ADR-0004: Immutable inventory ledger with cached stock

- Status: Accepted (implemented in Phase 3)
- Date: 2026-12-19

## Context
Stock must be traceable and consistent under concurrent sales.

## Decision
Every stock change is an immutable row in `inventory_movements`. `products.stock_quantity` is a cached total updated only inside the same transaction. Products are locked with `SELECT ... FOR UPDATE`, ordered by id, to avoid deadlocks.

## Consequences
Full traceability and a verifiable invariant: stock equals the sum of movements. Corrections are new movements, never edits.