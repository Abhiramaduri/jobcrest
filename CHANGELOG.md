# Changelog

All notable changes to **JobCrest** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Added
- **Company Verification Badges & Company Reviews**:
  - Added reusable `CompanyVerificationBadge` across `Companies`, `CompanyDetail`, `JobCard`, `JobHeroCard`, `JobSidebar`, and `EmployerCompany`.
  - Added `CompanyReview` model (`companies/0004_companyreview`), rating summary & distribution endpoints (`/api/v1/companies/<slug>/reviews/`), helpful vote deduplication, and full `/companies/:slug` Company Detail & Reviews page.
- **Smart AI Features (Grok / Groq Open-Source LLM + Deterministic Fallbacks)**:
  - Multi-factor **Job Recommendations** (`GET /api/v1/jobs/recommended/`) ranked by skill overlap, location/remote fit, salary fit, and experience fit.
  - **AI Job Description Writer** (`POST /api/v1/jobs/ai/generate-description/`) integrated into `JobPostWizard` (`GROK_API_KEY` configurable in `.env`).
  - **Applicant AI Match Score & Breakdown** (`match_score` on applicant lists, `match_analysis` on detail views, and `POST /api/v1/applications/<pk>/ai-match/` deep evaluation).
  - **Duplicate & Spam Job Detection** (`POST /api/v1/jobs/ai/check-quality/` + automatic enforcement on `POST /api/v1/jobs/`).
- **Job Seeker Productivity Features**:
  - Saved-search **Daily Job Alerts** (`JobAlert`, `manage.py send_job_alerts`, email digests).
  - **1-Click Apply** with saved resume, **Resume Auto-Fill** profile parser, **Cover Letter Templates** CRUD + interpolation, and **Google / Outlook / `.ics` Calendar Sync**.
- **UX Enhancements**:
  - Persistent Light / Dark mode toggle (`ThemeContext` + `html.dark` theme overrides in Tailwind/CSS).
  - Candidate **Application Timeline Modal** with 5-stage pipeline visualization, scheduled interviews, and chronological audit history.
  - In-app **Resume Preview Modal** (inline PDF `<iframe>` with `@xframe_options_sameorigin` on signed download URLs and DOC/DOCX fallback).
  - Interactive **Profile Completeness Meter** with strength tier badges and clickable section jump links.
  - Multi-factor **Similar Openings** scoring on Job Detail pages (matching category, employment type, remote status, and location).
- **Seed & Maintenance Tooling**:
  - Added Django management command `python manage.py seed_data [--dataset indian|extended|all]`.
  - Moved standalone seeding utilities into `backend/scripts/`.
- **Community & Documentation**:
  - Added `LICENSE` (MIT), `CONTRIBUTING.md`, `CHANGELOG.md`, GitHub Issue/PR templates, architecture & ER diagrams, environment variable reference, and application screenshots.

### Changed
- **Frontend Architecture & Performance**:
  - Migrated server state fetching, caching, pagination, and optimistic updates (bookmarks & application status changes) to **TanStack Query**.
  - Refactored `Profile`, `JobPostWizard`, and `JobDetail` into focused section sub-components.
  - Added URL query-param filter synchronization and server-backed pagination on the Jobs explorer.
  - Added global React `ErrorBoundary`, `404 NotFound` fallback route, skeleton loaders, and `React.lazy` route-level code splitting.
  - Implemented `ResetPasswordConfirm` flow backed by `/api/v1/auth/password-reset/validate/` and `/api/v1/auth/password-reset-confirm/`.
- **Authentication Security**:
  - Moved JWT refresh tokens to `httpOnly`, `SameSite` cookies (`/api/v1/auth/refresh/`) and kept short-lived access tokens strictly in memory.
- **Backend Code Quality & API Architecture**:
  - Standardized `/api/v1/` route versioning, custom DRF exception handler, structured JSON logging, and OpenAPI/Swagger UI at `/api/docs/`.
  - Consolidated object-level permissions into `backend/config/permissions.py`, eliminated N+1 queries via `select_related`/`prefetch_related`, and added database indexes on `Job`.
  - Split pinned Python dependencies into `backend/requirements/{base,prod,dev}.txt`.

---

## [1.0.0] - 2026-11-21

### Added
- Full-stack **JobCrest** platform with Django REST Framework backend and React + Vite + Tailwind CSS frontend.
- Dual-role authentication (`jobseeker`, `employer`, `admin`) with OTP email verification, account lockout, and rate limiting.
- Company verification workflow, job posting CRUD wizard, application state machine with audit history (`ApplicationStatusHistory`), and interview scheduling with `.ics` calendar invites.
- Signed expiring resume download links supporting local storage and S3-compatible cloud storage (`django-storages`).
- Admin moderation features: job/company content reporting (`ContentReport`), user ban/unban auditing, and admin analytics dashboard.
- Production containerization (`Dockerfile`, `docker-compose.yml` with Nginx load balancer, Redis, PostgreSQL, Celery worker, and `render.yaml`).
