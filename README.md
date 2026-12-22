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

En desarrollo. **Fase 1 (configuración inicial) completa.** La aplicación muestra el estado de la API y de la base de datos. Los módulos de negocio se construyen por fases:

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Configuración inicial, Docker y CI | ✅ |
| 2 | Autenticación, roles y usuarios | ⏳ |
| 3 | Productos e inventario | |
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

```powershell
# Backend (desde backend/)
ruff check . ; ruff format --check . ; mypy app tests ; pytest

# Frontend (desde frontend/)
npm run lint ; npm run format:check ; npm test ; npm run build
```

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

Work in progress. **Phase 1 (initial setup) is complete.** The app shows the status of the API and the database. Business modules are built in phases, see the table above.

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

### Local development

See the commands in the Spanish section: start the database with Docker, then run the backend with `uvicorn` and the frontend with `npm run dev`.

### Architecture

Modular monolith with three parts: a React app, a FastAPI API and a PostgreSQL database. Every business module follows `router → service → repository → database`. See [`docs/`](docs/README.md) for details, including the [architecture decision records](docs/decisions/).

### License

[MIT](LICENSE)