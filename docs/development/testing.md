# Testing

## Backend

```powershell
cd backend
ruff format --check .
ruff check .
mypy app tests
pytest
```

- The suite runs on its own database, `emerger_test`. `tests/conftest.py` selects it before the app is imported, creates it if missing and runs `alembic upgrade head`. The development database is never touched.
- Every test runs inside a transaction that is rolled back, so tests do not leave data behind.
- A guard stops the run if the settings point to any other database.
- PostgreSQL must be running (`docker compose up -d db`).
- `tests/test_access_control.py` checks that every `/api/v1` route answers 401 to an anonymous request, except the explicit public allowlist in that file. A new route must either be protected or be added to that list on purpose.

## Frontend

```powershell
cd frontend
npm run lint
npm run format:check
npm test
npm run build
```

- Vitest with React Testing Library. The network is never real: tests replace `fetch`.
- Test the behavior the user sees (labels, messages, navigation) instead of implementation details.

## Continuous integration

Pull requests run both workflows. `backend` and `frontend` are required checks, so `main` only accepts a pull request when both are green. The backend workflow runs against a PostgreSQL service container.