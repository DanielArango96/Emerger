# ADR-0009: Separate database for the test suite

- Status: Accepted
- Date: 2026-12 (Phase 2)

## Context
The first tests shared the development database and expected it to have no users. Creating the first administrator from the interface would have broken them.

## Decision
The suite runs on `emerger_test`. `tests/conftest.py` selects it before the app is imported, creates it when missing and migrates it to the latest revision. Each test runs in a transaction that is rolled back. A guard stops the run when the settings point to another database.

## Consequences
The development database is free to use while tests run. CI behaves the same way. The first run creates the database and the database user needs the `CREATE DATABASE` privilege.