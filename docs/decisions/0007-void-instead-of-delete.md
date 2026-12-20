# ADR-0007: Void instead of delete

- Status: Accepted
- Date: 2026-12-19

## Context
Financial and inventory records must stay auditable.

## Decision
Sales, purchases, inventory movements and cash movements are never updated or deleted. They are voided with a counter-movement. Documents keep a snapshot of product name, SKU, price and cost.

## Consequences
A complete audit trail and reliable profitability reports. Reports must account for voided documents.