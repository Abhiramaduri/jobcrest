# Contributing to JobCrest

Thank you for considering contributing to **JobCrest**! Whether you are fixing a bug, improving API performance, adding frontend UI polish, or enhancing documentation, your contributions are welcome.

---

## Table of Contents

- [Development Workflow](#development-workflow)
- [Local Environment Setup](#local-environment-setup)
- [Coding Standards](#coding-standards)
- [Testing & Quality Checks](#testing--quality-checks)
- [Pull Request Process](#pull-request-process)

---

## Development Workflow

1. **Fork** the repository on GitHub and clone your fork locally:
   ```bash
   git clone https://github.com/<your-username>/jobcrest.git
   cd jobcrest
   ```
2. **Create a feature branch** from `main`:
   ```bash
   git checkout -b feat/short-descriptive-name
   ```
   Suggested prefixes: `feat/`, `fix/`, `refactor/`, `docs/`, `test/`, `chore/`.
3. **Keep commits focused** using [Conventional Commits](https://www.conventionalcommits.org/) style messages (e.g., `feat: add application timeline modal`, `fix: handle expired resume token gracefully`).

---

## Local Environment Setup

### Backend (Django 6.1 + DRF)

```bash
cd backend
python -m venv venv

# Activate virtual environment:
# Windows PowerShell: .\venv\Scripts\Activate.ps1
# macOS / Linux:      source venv/bin/activate

pip install -r requirements/dev.txt
cp .env.example .env
python manage.py migrate
python manage.py seed_data
python manage.py runserver
```

### Frontend (React 18 + Vite 6 + Tailwind CSS)

```bash
cd frontend
npm install
npm run dev
```

Vite proxies `/api/*` and `/media/*` requests to `http://127.0.0.1:8000` automatically when `VITE_API_BASE_URL=/api` (default in `.env.development`).

---

## Coding Standards

### Python / Django
- Follow PEP 8 and keep functions focused and modular.
- Place custom permissions in `backend/config/permissions.py` (do not duplicate permission classes inside individual apps).
- Use `select_related` / `prefetch_related` on list querysets to prevent N+1 queries.
- Expose new REST routes under `/api/v1/` (with compatibility alias under `/api/`) and document endpoints with `drf-spectacular` annotations where helpful.
- Run `ruff check .` from `backend/` before committing.

### JavaScript / React
- Use functional components and hooks, keeping page components concise by splitting sections into `frontend/src/components/<domain>/`.
- Use **TanStack Query** (`frontend/src/hooks/`) for server state instead of raw `useEffect` + Axios state management.
- Ensure all UI updates look crisp in both **Light** and **Dark** mode (verify `html.dark` contrast in [`index.css`](frontend/src/index.css)).
- Never store JWT access or refresh tokens in `localStorage`; rely on in-memory access tokens and `httpOnly` refresh cookies via [`axiosInstance.js`](frontend/src/api/axiosInstance.js).

---

## Testing & Quality Checks

Before opening a Pull Request, verify both suites pass locally:

```bash
# Backend Django test suite
cd backend
python manage.py test --verbosity=2

# Backend linter (with requirements/dev.txt installed)
ruff check .

# Frontend production build check
cd frontend
npm run build
```

---

## Pull Request Process

1. Ensure your branch is up to date with `main` and contains no unrelated changes or temporary/debug files.
2. Fill out the [Pull Request Template](.github/PULL_REQUEST_TEMPLATE.md), noting any environment variable or migration changes.
3. Add or update unit/integration tests covering your changes.
4. Update `README.md` or `CHANGELOG.md` if your PR introduces user-facing features or configuration options.
