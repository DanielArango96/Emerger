# Changelog

All notable changes are documented here. The format follows Keep a Changelog and the project uses semantic versioning.

## [0.2.0] - 2026-12-29

### Added
- Roles, permissions, users and refresh tokens tables with seeded roles (administrator, manager, cashier) and 25 permissions.
- First-run setup endpoint that creates the initial administrator and locks itself afterwards.
- Login, refresh token rotation with theft detection, and logout. Access token in memory, refresh token in an httpOnly cookie.
- Argon2id password hashing and a password policy.
- Temporary account lockout after five failed logins.
- Permission-based route protection and the /api/v1/auth/me endpoint.
- User administration endpoints: list, search, create, edit, change role, deactivate and reset password. The last active administrator is protected.
- Uniform error format with request ids, and the /api/v1 router.
- Frontend: session handling with silent refresh, protected routes, setup and login pages, application layout with role-based navigation, and the user administration page.
- Security regression suite that checks the access control of every route.

### Changed
- The test suite runs on its own database (emerger_test).

## [0.1.0] - 2026-12-19

### Added
- Project skeleton: FastAPI backend with a health endpoint, PostgreSQL, Alembic, React and TypeScript frontend, Docker stack, GitHub Actions CI, protected main branch, documentation and ADRs.