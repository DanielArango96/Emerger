# EMERGER

[![Backend CI](https://github.com/DanielArango96/Emerger/actions/workflows/backend-ci.yml/badge.svg)](https://github.com/DanielArango96/Emerger/actions/workflows/backend-ci.yml)
[![Frontend CI](https://github.com/DanielArango96/Emerger/actions/workflows/frontend-ci.yml/badge.svg)](https://github.com/DanielArango96/Emerger/actions/workflows/frontend-ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

> Renacer, crecer y evolucionar · Rebirth, growth and evolution

[Español](#español) · [English](#english)

---

## Español

**EMERGER** es un sistema de gestión comercial y punto de venta (POS) pensado para tiendas de barrio y pequeños comercios. Es un proyecto de portafolio construido con estándares profesionales: arquitectura modular, API REST, pruebas automatizadas, integración continua y documentación técnica.

### Estado

En desarrollo. **Fases 1 (configuración inicial) y 2 (autenticación y usuarios) completas.** Ya puedes crear el administrador, iniciar sesión, gestionar usuarios y roles, y el menú se adapta al rol. Los módulos de negocio se construyen por fases:

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Configuración inicial, Docker y CI | ✅ |
| 2 | Autenticación, roles y usuarios | ✅ |
| 3 | Productos e inventario | ⏳ |
| 4 | Punto de venta y caja básica | |
| 5 | Clientes, proveedores y compras | |
| 6 | Caja completa y gastos | |
| 7 | Dashboard y reportes | |
| 8 | Pruebas, seguridad y optimización | |
| 9 | Despliegue | |
| 10 | Documentación y portafolio | |

### Tecnologías

- **Frontend:** React, TypeScript estricto, Vite, Tailwind CSS, React Router, TanStack Query.
- **Backend:** Python 3.13, FastAPI, Pydantic, SQLAlchemy 2, Alembic.
- **Base de datos:** PostgreSQL 17.
- **Calidad:** Ruff, mypy, pytest, ESLint, Prettier, Vitest, GitHub Actions.
- **Infraestructura:** Docker y Docker Compose.

### Inicio rápido (Docker)

Requisitos: Git y Docker Desktop.

```powershell
git clone https://github.com/DanielArango96/Emerger.git
cd Emerger
Copy-Item .env.example .env
```

Edita `.env` y cambia `POSTGRES_PASSWORD` por una contraseña de desarrollo. Luego:

```Español: Edita .env: cambia POSTGRES_PASSWORD por una contraseña de desarrollo y JWT_SECRET por un valor aleatorio de al menos 32 caracteres (puedes generarlo con docker run --rm python:3.13-slim python -c "import secrets; print(secrets.token_urlsafe(48))")

Inglés: Edit .env: set POSTGRES_PASSWORD to a development password and JWT_SECRET to a random value of at least 32 characters (generate one with docker run --rm python:3.13-slim python -c "import secrets; print(secrets.token_urlsafe(48))"). Then:
```

- Aplicación: <http://localhost:5173>
- Documentación de la API: <http://localhost:8000/docs>

Para apagar todo: `docker compose down`.

### Primer uso

1. Abre <http://localhost:5173>. Si todavía no hay usuarios, el asistente de configuración inicial te pide crear la cuenta de **administrador** (contraseña de 10 a 128 caracteres).
2. Inicia sesión. Desde **Usuarios**, el administrador crea las cuentas de gerentes y cajeros.
3. El menú muestra solo lo que cada rol puede usar.

| Rol | Puede |
|---|---|
| Administrador | Todo, incluida la gestión de usuarios |
| Gerente | Catálogo, inventario, compras, caja y reportes |
| Cajero | Punto de venta, clientes y su propia caja |

Cómo funcionan las sesiones, el bloqueo de cuentas y los permisos está en [`docs/architecture/authentication.md`](docs/architecture/authentication.md).


### Desarrollo local

Requisitos: Python 3.13, Node.js LTS y Docker.

```powershell
# Base de datos
docker compose up -d db

# Backend
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
alembic upgrade head
uvicorn app.main:app --reload

# Frontend (en otra terminal)
cd frontend
npm install
npm run dev
```

Comprobaciones de calidad:

Las pruebas del backend usan su propia base de datos (`emerger_test`), que se crea sola. La base de desarrollo no se toca.

```powershell
# Backend (desde backend/)
ruff check . ; ruff format --check . ; mypy app tests ; pytest

# Frontend (desde frontend/)
npm run lint ; npm run format:check ; npm test ; npm run build
```

Las pruebas del backend usan su propia base de datos (`emerger_test`), que se crea sola. La base de desarrollo no se toca.

### Arquitectura

Monolito modular con tres piezas: aplicación React, API FastAPI y base de datos PostgreSQL. Cada módulo de negocio sigue el flujo `router → service → repository → base de datos`. Detalles en [`docs/`](docs/README.md), incluidas las [decisiones de arquitectura](docs/decisions/).

### Estructura del repositorio

```text
backend/    API FastAPI, migraciones Alembic y pruebas
frontend/   Aplicación React
docs/       Arquitectura, modelo de datos, flujo de trabajo y ADR
.github/    Workflows de CI y plantillas
```

### Licencia

[MIT](LICENSE)

---

## English

**EMERGER** is a business management and point-of-sale (POS) system for small neighborhood stores. It is a portfolio project built to professional standards: modular architecture, REST API, automated tests, continuous integration and technical documentation.

### Status

Work in progress. **Phases 1 (initial setup) and 2 (authentication and users) are complete.** You can create the administrator, sign in, manage users and roles, and the menu adapts to the role. Business modules are built in phases, see the table above.

### Tech stack

- **Frontend:** React, strict TypeScript, Vite, Tailwind CSS, React Router, TanStack Query.
- **Backend:** Python 3.13, FastAPI, Pydantic, SQLAlchemy 2, Alembic.
- **Database:** PostgreSQL 17.
- **Quality:** Ruff, mypy, pytest, ESLint, Prettier, Vitest, GitHub Actions.
- **Infrastructure:** Docker and Docker Compose.

### Quick start (Docker)

Requirements: Git and Docker Desktop.

```powershell
git clone https://github.com/DanielArango96/Emerger.git
cd Emerger
Copy-Item .env.example .env
```

Edit `.env` and set `POSTGRES_PASSWORD` to a development password. Then:

```powershell
docker compose up -d --build
```

- App: <http://localhost:5173>
- API docs: <http://localhost:8000/docs>

Stop everything with `docker compose down`.

### First use

1. Open <http://localhost:5173>. While there are no users, the first-run wizard asks you to create the **administrator** account (password of 10 to 128 characters).
2. Sign in. From **Users**, the administrator creates manager and cashier accounts.
3. The menu only shows what each role can use.

Sessions, account lockout and permissions are described in [`docs/architecture/authentication.md`](docs/architecture/authentication.md).



Sessions, account lockout and permissions are described in [`docs/architecture/authentication.md`](docs/architecture/authentication.md).

### Local development

See the commands in the Spanish section: start the database with Docker, then run the backend with `uvicorn` and the frontend with `npm run dev`.

### Architecture

Modular monolith with three parts: a React app, a FastAPI API and a PostgreSQL database. Every business module follows `router → service → repository → database`. See [`docs/`](docs/README.md) for details, including the [architecture decision records](docs/decisions/).

### License

[MIT](LICENSE)

