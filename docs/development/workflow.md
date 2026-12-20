# Development workflow

## Branches

GitHub Flow. `main` is protected: changes enter only through pull requests.
Branches are short-lived and named `type/description`, for example `feat/pos-checkout`.

## Commits

Conventional Commits with an optional scope: `feat(sales): add split payments`.

| Type | Use |
|---|---|
| feat | New functionality |
| fix | Bug fix |
| docs | Documentation |
| refactor | Refactoring without behavior change |
| test | Tests |
| chore | Maintenance and tooling |
| ci | Continuous integration |

## Pull requests

- One pull request per issue, closed with `Closes #n`.
- Squash merge, linear history.
- The `backend` and `frontend` checks must pass.

## Definition of done

Reviewed pull request, tests and lint passing, migrations included, documentation updated, issue closed.

## Releases

Semantic versioning, one tag per phase: `v0.1.0` after Phase 1, `v0.2.0` after Phase 2, and so on up to `v1.0.0` at deployment.