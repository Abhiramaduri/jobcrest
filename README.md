<div align="center">

<img src="https://img.shields.io/badge/JobCrest-Executive%20Job%20Portal-8B1A2E?style=for-the-badge&logoColor=white" alt="JobCrest" />

# 🏔️ JobCrest

### *Where Top Talent Meets Elite Opportunity*

A full-stack **executive job portal & hiring marketplace** connecting engineers, designers, and product leaders with high-growth tech companies. Built with **Django 6.1 + DRF**, **React 18 + Vite**, **TanStack Query**, **Tailwind CSS**, **PostgreSQL**, **Redis**, and **Celery**.

<br/>

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=flat-square)](LICENSE)
[![Django](https://img.shields.io/badge/Django-6.1-092E20?style=flat-square&logo=django&logoColor=white)](https://www.djangoproject.com/)
[![DRF](https://img.shields.io/badge/Django_REST_Framework-3.18-ff1709?style=flat-square&logo=django&logoColor=white)](https://www.django-rest-framework.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-336791?style=flat-square&logo=postgresql&logoColor=white)](https://supabase.com/)
[![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)

<br/>

[🚀 Live Demo](#-live-demo) · [📸 Screenshots](#-screenshots) · [🏗️ Architecture](#️-system-architecture) · [🗄️ ER Diagram](#️-entity-relationship-diagram) · [⚙️ Env Vars](#️-environment-variables) · [📖 API Docs](#-api-endpoints) · [🤝 Contributing](#-contributing)

---

</div>

## 🚀 Live Demo

- **Web Application:** [https://jobcrest-rjbx.onrender.com](https://jobcrest-rjbx.onrender.com)
- **Interactive Swagger API Docs:** [https://jobcrest-rjbx.onrender.com/api/docs/](https://jobcrest-rjbx.onrender.com/api/docs/)
- **ReDoc API Reference:** [https://jobcrest-rjbx.onrender.com/api/redoc/](https://jobcrest-rjbx.onrender.com/api/redoc/)
- **Health Check:** [https://jobcrest-rjbx.onrender.com/api/health/](https://jobcrest-rjbx.onrender.com/api/health/)

> **Note:** The live backend runs on Render's free tier; the first request after inactivity may take 30–50 seconds while the container wakes up.

### 🔑 Quick Demo Credentials

Use any seeded account below (password for **all** demo accounts: **`TestPass@123`**):

| Role | Username | Highlights |
|:---|:---|:---|
| **Job Seeker** | `rohan_dev` | Active applications, scheduled interview, saved jobs & full profile |
| **Job Seeker** | `ananya_design` | Product Designer portfolio & active interview stage |
| **Employer / Recruiter** | `razorpay_recruiter` | Posted requisitions, applicant reviews & interview agenda |
| **Employer / Recruiter** | `cred_hiring` | Company workspace & candidate pipeline management |

*(See [Test Accounts](#-test-accounts) for the complete list of seeded profiles.)*

---

## 📸 Screenshots

> *JobCrest UI — featuring Dark/Light mode, interactive application tracking, and recruiter command center*

| Job Seeker Applications & Timeline | Employer Command Center | Job Listings Explorer |
|:---:|:---:|:---:|
| ![Job Seeker Dashboard](docs/screenshots/jobseeker-dashboard.png) | ![Employer Dashboard](docs/screenshots/employer-dashboard.png) | ![Job Listings](docs/screenshots/job-listings.png) |
| Track application stages, timeline history & interview links | Manage requisitions, review candidate resumes & schedule interviews | Filter by category, salary, job type, remote status & search keywords |

---

## ✨ Features

<details>
<summary><b>👤 Authentication, Security & Moderation</b></summary>

- **Dual role system** — Job Seekers, Employers, and Admins with role-based permissions (`backend/config/permissions.py`)
- **Hardened JWT lifecycle** — short-lived access tokens stored in memory (`axiosInstance.js`) paired with `httpOnly`, `SameSite` refresh cookies and rotation/blacklisting
- **OTP & Link Flows** — email OTP verification on signup plus signed `uid`/`token` password-reset confirmation (`/reset-password`)
- **Account protection & throttling** — per-IP and per-account lockout checks (`AuthRateLimitingAndLockoutTests`) and endpoint rate limits
- **Admin moderation** — job/company content reporting (`ContentReport`), user ban/unban auditing, company verification, and analytics dashboard

</details>

<details>
<summary><b>🧑‍💼 Job Seeker Experience</b></summary>

- **Interactive Profile & Completeness Meter** — weighted checklist with strength tier badges and one-click section jumps
- **Resume Upload & In-App Preview** — PDF/DOC/DOCX validation with magic-byte checks, signed expiring download links (`@xframe_options_sameorigin`), and inline PDF preview modal
- **Skills, Education & Experience** — proficiency-tagged skill matrix (`Beginner` / `Intermediate` / `Expert`) and structured timelines
- **Job Search, URL-Synced Filters & Bookmarks** — paginated search with shareable query parameters, optimistic save/unsave mutations via TanStack Query, and curated **Similar Openings** scoring
- **Application Timeline & Interviews** — 5-step pipeline stepper (`Applied → Under Review → Shortlisted → Interview → Offer / Hired`), full audit log, `.ics` calendar invites, and real-time notifications bell

</details>

<details>
<summary><b>🏢 Employer Workspace</b></summary>

- **Company Profile & Verification** — logo upload, industry metadata, size, location, and admin verification status
- **Multi-Step Job Post Wizard** — modular creation flow for compensation, skills, requirements, deadlines, and draft/publish states
- **Applicant Pipeline & Resume Viewer** — inspect candidate profiles, preview resumes in-app, update stages atomically with audit notes
- **Interview Scheduler** — schedule virtual, phone, or in-person interviews with automatic email notifications and `.ics` calendar attachments

</details>

---

## 🏗️ System Architecture

```mermaid
flowchart TB
    subgraph Client["Client Layer (Browser)"]
        SPA["React 18 + Vite 6 SPA\n(React Router · Lazy Routes · ThemeContext)"]
        TQ["TanStack Query Cache\n+ In-Memory JWT + Cookie Credentials"]
        SPA <--> TQ
    end

    subgraph Edge["Edge / Reverse Proxy"]
        LB["Nginx Load Balancer\n(least_conn · Rate Limiting · X-Forwarded-* Headers)"]
    end

    subgraph App["Application Tier (Django 6.1 + DRF 3.18 / Gunicorn)"]
        API["Versioned REST API (/api/v1/)\nAccounts · Companies · Jobs · Applications · Notifications"]
        Docs["OpenAPI 3 Schema & Docs\n(/api/docs/ · /api/redoc/)"]
        Admin["Django Admin + Moderation + Analytics\n(/admin/ · /admin/analytics/)"]
    end

    subgraph Async["Cache & Background Workers"]
        Redis[("Redis\nCache · Throttling · Celery Broker")]
        Celery["Celery Workers\nTransactional Emails (.ics) · Resume Parsing · Expiry Tasks"]
    end

    subgraph Data["Persistence & External Services"]
        PG[("PostgreSQL (Supabase / Local)\nIndexed Models · Migrations")]
        Storage[("Object Storage\nS3 / Supabase Storage or Local Media")]
        Mail["Email Delivery\nSMTP / SendGrid / Resend / Console"]
    end

    TQ -->|"HTTPS JSON + httpOnly Cookie"| LB
    LB -->|"Proxy Pass"| API
    LB -->|"Proxy Pass"| Docs
    LB -->|"Proxy Pass"| Admin

    API --> PG
    Admin --> PG
    API <-->|"Rate Limits & Cache"| Redis
    API -->|"Enqueue Tasks"| Redis
    Redis -->|"Consume Tasks"| Celery
    Celery --> PG
    API -->|"Signed Expiring Tokens"| Storage
    Celery -->|"Send Mail"| Mail
```

---

## 🗄️ Entity Relationship Diagram

```mermaid
erDiagram
    USER ||--o| JOB_SEEKER_PROFILE : "has seeker profile"
    USER ||--o| EMPLOYER_PROFILE : "has employer profile"
    USER ||--o{ NOTIFICATION : "receives"
    USER ||--o{ CONTENT_REPORT : "submits / reviews"
    USER ||--o{ APPLICATION_STATUS_HISTORY : "audits"

    COMPANY ||--o{ EMPLOYER_PROFILE : "employs"
    COMPANY ||--o{ JOB : "publishes"
    COMPANY ||--o{ CONTENT_REPORT : "reported via"

    EMPLOYER_PROFILE ||--o{ JOB : "posts"
    JOB_CATEGORY ||--o{ JOB : "categorizes"

    JOB_SEEKER_PROFILE ||--o{ JOB_SEEKER_SKILL : "lists"
    SKILL ||--o{ JOB_SEEKER_SKILL : "referenced by"
    JOB }o--o{ SKILL : "requires"

    JOB_SEEKER_PROFILE ||--o{ EDUCATION : "completed"
    JOB_SEEKER_PROFILE ||--o{ EXPERIENCE : "worked"

    JOB_SEEKER_PROFILE ||--o{ SAVED_JOB : "bookmarks"
    JOB ||--o{ SAVED_JOB : "bookmarked in"

    JOB ||--o{ APPLICATION : "receives"
    JOB_SEEKER_PROFILE ||--o{ APPLICATION : "submits"
    JOB ||--o{ CONTENT_REPORT : "reported via"

    APPLICATION ||--o{ APPLICATION_STATUS_HISTORY : "tracks"
    APPLICATION ||--o{ INTERVIEW : "schedules"
```

---

## 🛠️ Tech Stack

### Backend
| Technology | Purpose |
|:---|:---|
| **Django 6.1** | Web framework, ORM, Admin & Management Commands |
| **Django REST Framework 3.18** | Versioned REST API (`/api/v1/`), custom exception handler |
| **Simple JWT** | Short-lived access tokens + `httpOnly` cookie refresh rotation & blacklisting |
| **drf-spectacular** | OpenAPI 3 schema generation, Swagger UI & ReDoc |
| **django-filter / corsheaders** | Declarative queryset filtering & cross-origin credential support |
| **Celery + Redis** | Async email dispatch (`.ics` invites), resume parsing, caching & throttling |
| **PostgreSQL / django-storages** | Relational persistence (`psycopg2-binary`) & S3/Supabase media storage |
| **Gunicorn + WhiteNoise** | Production WSGI application server & static asset compression |

### Frontend
| Technology | Purpose |
|:---|:---|
| **React 18 + Vite 6** | Component UI with `React.lazy` route-level code splitting |
| **TanStack Query v5** | Server-state caching, pagination & optimistic updates |
| **Tailwind CSS 3.4** | Design system with `class`-based Dark Mode & skeleton loaders |
| **React Router DOM v6** | URL-synced job filters, protected routes & 404 fallback |
| **Axios + React Hook Form** | In-memory bearer injection, silent cookie refresh & validated forms |
| **Lucide React + React Hot Toast** | Crisp SVG iconography & non-blocking feedback |

---

## 📁 Project Structure

```
jobcrest/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug_report.md              # Structured bug report template
│   │   └── feature_request.md         # Structured enhancement template
│   └── PULL_REQUEST_TEMPLATE.md       # PR checklist & verification guide
├── backend/                           # Django REST API
│   ├── accounts/                      # Auth, JWT cookies, profiles, skills, education, experience
│   ├── applications/                  # Applications, status machine history, interviews
│   ├── companies/                     # Company profiles, verification & recruiters
│   ├── jobs/                          # Job listings, categories, saved jobs, reports
│   │   └── management/commands/
│   │       ├── close_expired_jobs.py  # Close jobs past application_deadline
│   │       └── seed_data.py           # Unified `manage.py seed_data` command
│   ├── notifications/                 # In-app notifications & async transactional emails
│   ├── config/                        # Settings, URLs (/api/v1/), permissions, analytics, logging
│   ├── requirements/                  # Split pinned dependencies (base.txt, prod.txt, dev.txt)
│   ├── scripts/
│   │   ├── seed_indian_data.py        # Initial Indian company, job & candidate seed script
│   │   └── seed_more_dummy_data.py    # Extended seed script (companies, jobs, apps, interviews)
│   ├── .env.example                   # Sample environment file
│   ├── manage.py                      # Django CLI
│   └── requirements.txt               # Default production requirements entry point
├── docs/
│   └── screenshots/                   # Real application screenshots referenced by README
├── frontend/                          # React + Vite SPA
│   ├── src/
│   │   ├── api/                       # Axios instance & domain API clients
│   │   ├── components/                # Modular UI components (applications, common, jobs, profile)
│   │   ├── context/                   # AuthContext & ThemeContext (Dark Mode)
│   │   ├── hooks/                     # TanStack Query hooks & debounce utilities
│   │   ├── layouts/                   # MainLayout, DashboardLayout, AuthLayout
│   │   ├── pages/                     # Route views (code-split via React.lazy)
│   │   └── routes/                    # AppRoutes, ProtectedRoute
│   └── vite.config.js                 # Vite dev proxy configuration (/api & /media)
├── nginx/nginx.conf                   # Load balancer & edge rate-limiting config
├── CHANGELOG.md                       # Version history
├── CONTRIBUTING.md                    # Contributor guidelines & setup
├── Dockerfile                         # Container image definition
├── docker-compose.yml                 # Multi-container stack (Nginx, 2x Backend, Celery, Redis, Postgres)
├── entrypoint.sh                      # Production startup: migrate, collectstatic, gunicorn
├── LICENSE                            # MIT License
├── render.yaml                        # Render Blueprint configuration
└── README.md
```

---

## ⚙️ Environment Variables

Copy `backend/.env.example` to `backend/.env` before running locally. Defaults match [`backend/config/settings.py`](backend/config/settings.py).

### Backend (`backend/.env`)

| Variable | Required | Default | Description |
|:---|:---:|:---|:---|
| `SECRET_KEY` | **Yes** | — | Django cryptographic signing key |
| `DEBUG` | No | `False` | Enable debug mode (`True` locally, `False` in production) |
| `ALLOWED_HOSTS` | No | `localhost,127.0.0.1` | Comma-separated allowed hostnames |
| `DB_ENGINE` | No | `django.db.backends.postgresql` | Database backend (`django.db.backends.sqlite3` or `postgresql`) |
| `DB_NAME` | No | `postgres` | Database name (or SQLite file name) |
| `DB_USER` | No | `postgres` | PostgreSQL username |
| `DB_PASSWORD` | No | `""` | PostgreSQL password |
| `DB_HOST` | No | `localhost` | PostgreSQL host (e.g., Supabase pooler or Docker `db`) |
| `DB_PORT` | No | `5432` | PostgreSQL port |
| `DB_SSLMODE` | No | `""` | PostgreSQL SSL mode (e.g., `require` for Supabase/cloud DBs) |
| `JWT_ACCESS_MINUTES` | No | `15` | Access token lifetime in minutes |
| `JWT_REFRESH_DAYS` | No | `7` | Refresh token cookie lifetime in days |
| `JWT_REFRESH_COOKIE_NAME` | No | `jobcrest_refresh_token` | `httpOnly` refresh cookie name |
| `JWT_COOKIE_SECURE` | No | `not DEBUG` | Require HTTPS when sending refresh cookie |
| `JWT_COOKIE_SAMESITE` | No | `Lax` | `SameSite` cookie policy (`Lax`, `Strict`, or `None`) |
| `CORS_ALLOW_ALL_ORIGINS` | No | `True` | Allow all CORS origins (`False` recommended in strict prod) |
| `CORS_ALLOW_CREDENTIALS` | No | `True` | Allow credentialed requests (`withCredentials: true`) |
| `CORS_ALLOWED_ORIGINS` | No | `""` | Comma-separated allowed frontend origins |
| `CSRF_TRUSTED_ORIGINS` | No | `""` | Comma-separated trusted HTTPS origins for CSRF |
| `REDIS_URL` | No | `None` | Redis URL for distributed caching/throttling (falls back to `LocMemCache`) |
| `CELERY_BROKER_URL` | No | `redis://localhost:6379/0` | Celery message broker URL |
| `CELERY_TASK_ALWAYS_EAGER` | No | `True` | Run Celery tasks synchronously inline (`False` when running a worker) |
| `USE_S3` | No | `False` | Enable S3 / Supabase S3-compatible media storage via `django-storages` |
| `AWS_STORAGE_BUCKET_NAME` | No | `""` | S3 / Supabase storage bucket name (also reads `SUPABASE_STORAGE_BUCKET_NAME`) |
| `AWS_ACCESS_KEY_ID` | No | `""` | S3 / Supabase access key ID |
| `AWS_SECRET_ACCESS_KEY` | No | `""` | S3 / Supabase secret access key |
| `AWS_S3_REGION_NAME` | No | `us-east-1` | Bucket AWS region |
| `AWS_S3_ENDPOINT_URL` | No | `None` | Custom S3 endpoint URL (e.g., Supabase S3 endpoint) |
| `AWS_S3_CUSTOM_DOMAIN` | No | `None` | Optional CDN / public custom domain for uploaded media |
| `FRONTEND_URL` | No | `http://localhost:5173` | Base frontend URL used in verification & password reset emails |
| `EMAIL_PROVIDER` | No | `smtp` | Email transport: `smtp`, `sendgrid`, `resend`, or `console` |
| `EMAIL_HOST` / `EMAIL_PORT` | No | `smtp.gmail.com` / `587` | Outbound SMTP host & port |
| `EMAIL_HOST_USER` / `EMAIL_HOST_PASSWORD` | No | `""` | SMTP credentials (or use `SENDGRID_API_KEY` / `RESEND_API_KEY`) |
| `DEFAULT_FROM_EMAIL` | No | `JobCrest <noreply@jobcrest.com>` | Default sender address |
| `GROK_API_KEY` | No | `""` | Groq (free open-source models) or xAI Grok API token (falls back cleanly if blank) |
| `AI_PROVIDER` | No | `auto` | `auto` (detects `gsk_` vs `xai-`), `groq`, or `xai` |
| `AI_MODEL` | No | `openai/gpt-oss-120b` | Open-source model on Groq or `grok-3-mini` on xAI |
| `AI_BASE_URL` | No | `""` | Optional custom OpenAI-compatible `/chat/completions` endpoint override |
| `LOG_LEVEL` | No | `INFO` | Application logging level (`INFO` uses JSON logs when `DEBUG=False`) |
| `NUM_PROXIES` | No | `1` | Trusted proxy hops for DRF IP-based rate limiting |

### Frontend (`frontend/.env*`)

| Variable | Default | Description |
|:---|:---|:---|
| `VITE_API_BASE_URL` | `/api/v1` (code fallback) / `/api` (`.env.development`) | Base URL for Axios API requests |
| `VITE_BACKEND_TARGET` | `http://127.0.0.1:8000` | Proxy target used by Vite dev server (`vite.config.js`) |

---

## 🚀 Getting Started

### Prerequisites

- **Python 3.12+**
- **Node.js 18+** and **npm**
- **PostgreSQL** (or local **SQLite** for quick development)
- **Git**

### ⚙️ Backend Setup (Django)

1. **Clone the repository**
   ```bash
   git clone https://github.com/Abhiramaduri/jobcrest.git
   cd jobcrest
   ```

2. **Create and activate a virtual environment**
   ```bash
   cd backend
   python -m venv venv

   # Windows (PowerShell):
   .\venv\Scripts\Activate.ps1

   # macOS / Linux:
   source venv/bin/activate
   ```

3. **Install dependencies**
   ```bash
   # Production + core runtime:
   pip install -r requirements.txt

   # Or install development & test tools (pytest, ruff, pip-tools):
   pip install -r requirements/dev.txt
   ```

4. **Configure `.env` and run migrations**
   ```bash
   cp .env.example .env
   python manage.py migrate
   ```

5. **Seed sample companies, jobs, applications & test accounts**
   ```bash
   # Recommended (runs both Indian & extended datasets):
   python manage.py seed_data

   # Or run a specific dataset / standalone script:
   python manage.py seed_data --dataset indian
   python scripts/seed_indian_data.py
   python scripts/seed_more_dummy_data.py
   ```

6. **Start the development server**
   ```bash
   python manage.py runserver
   ```
   Backend API: `http://127.0.0.1:8000/` · Swagger Docs: `http://127.0.0.1:8000/api/docs/`

### 💻 Frontend Setup (React + Vite)

Open a second terminal from the project root:

```bash
cd frontend
npm install
npm run dev
```
Frontend App: `http://localhost:5173/` *(Vite automatically proxies `/api/*` and `/media/*` to `http://127.0.0.1:8000`).*

---

## 📖 API Endpoints

All endpoints are served under `/api/v1/` (with `/api/` maintained as a backward-compatible alias). Interactive schemas are available at `/api/docs/` (Swagger) and `/api/redoc/`.

<details>
<summary><b>🔐 Authentication & Account Recovery</b></summary>

| Method | Endpoint | Description |
|:---:|:---|:---|
| `POST` | `/api/v1/auth/register/send-otp/` | Send 6-digit registration OTP email |
| `POST` | `/api/v1/auth/register/` | Register a new job seeker or employer |
| `POST` | `/api/v1/auth/login/` | Login (returns access token + sets `httpOnly` refresh cookie) |
| `POST` | `/api/v1/auth/refresh/` | Rotate refresh cookie and issue a new access token |
| `POST` | `/api/v1/auth/logout/` | Blacklist refresh token and clear refresh cookie |
| `GET` | `/api/v1/auth/me` | Retrieve authenticated user details |
| `POST` | `/api/v1/auth/password-reset/` | Request password reset email (`uid` + `token` / OTP) |
| `GET` | `/api/v1/auth/password-reset/validate/` | Validate `uid` + `token` reset link |
| `POST` | `/api/v1/auth/password-reset-confirm/` | Confirm password reset |

</details>

<details>
<summary><b>👤 Profiles, Skills, Education & Resumes</b></summary>

| Method | Endpoint | Description |
|:---:|:---|:---|
| `GET/PUT/PATCH` | `/api/v1/jobseeker/profile/` | View or update own job seeker profile |
| `POST` | `/api/v1/jobseeker/profile/resume/` | Upload PDF/DOC/DOCX resume |
| `GET` | `/api/v1/jobseeker/resume/download/` | Serve signed expiring resume URL (`SAMEORIGIN` framed for inline preview) |
| `GET` | `/api/v1/jobseeker/profile/<identifier>/` | View authorized candidate profile |
| `GET/POST` | `/api/v1/jobseeker/skills/` | List or add job seeker skills |
| `DELETE` | `/api/v1/jobseeker/skills/<pk>/` | Remove skill |
| `GET/POST` | `/api/v1/jobseeker/education/` | List or add education records |
| `GET/POST` | `/api/v1/jobseeker/experience/` | List or add work experience records |
| `GET/PUT/PATCH` | `/api/v1/employer/profile/` | View or update employer profile |

</details>

<details>
<summary><b>💼 Jobs, Bookmarks & Moderation</b></summary>

| Method | Endpoint | Description |
|:---:|:---|:---|
| `GET/POST` | `/api/v1/jobs/` | List/filter published jobs or create posting (Employer) |
| `GET/PUT/PATCH/DELETE` | `/api/v1/jobs/<slug>/` | Retrieve, update, or delete job posting |
| `PATCH` | `/api/v1/jobs/<slug>/status/` | Transition job status (`draft` / `published` / `closed`) |
| `GET` | `/api/v1/jobs/categories/` | List all job categories |
| `GET` | `/api/v1/jobs/recommended/` | Personalized job recommendations |
| `GET` | `/api/v1/jobs/saved/` | List saved/bookmarked jobs |
| `POST` / `DELETE` | `/api/v1/jobs/<slug>/save/` · `/unsave/` | Bookmark or unbookmark a job |
| `POST` | `/api/v1/reports/` | Submit content moderation report on a job or company |

</details>

<details>
<summary><b>📄 Applications & Interviews</b></summary>

| Method | Endpoint | Description |
|:---:|:---|:---|
| `POST` | `/api/v1/applications/` | Submit job application |
| `GET` | `/api/v1/applications/my-applications/` | List job seeker's applications (includes `job_slug`) |
| `GET` | `/api/v1/applications/job/<job_id>/` | List applicants for an employer's job |
| `GET/DELETE` | `/api/v1/applications/<pk>/` | Inspect application or withdraw (`status='withdrawn'`) |
| `PATCH` | `/api/v1/applications/<pk>/status/` | Transition hiring pipeline stage with audit notes |
| `GET` | `/api/v1/applications/<pk>/history/` | Retrieve chronological `ApplicationStatusHistory` entries |
| `POST` | `/api/v1/interviews/` | Schedule interview & send `.ics` email invite |
| `GET` | `/api/v1/interviews/my-interviews/` | Candidate upcoming interviews |
| `GET` | `/api/v1/interviews/employer/` | Employer scheduled interviews |

</details>

<details>
<summary><b>🏢 Companies & 🔔 Notifications & 🛡️ Admin</b></summary>

| Method | Endpoint | Description |
|:---:|:---|:---|
| `GET/POST` | `/api/v1/companies/` | List verified companies or register company |
| `GET/PUT/PATCH` | `/api/v1/companies/<slug>/` | Company profile and open positions |
| `GET` | `/api/v1/notifications/` | List authenticated user's notifications |
| `GET` | `/api/v1/notifications/unread-count/` | Unread notification counter |
| `PATCH` | `/api/v1/notifications/<pk>/read/` · `mark-all-read/` | Mark notification(s) as read |
| `GET` | `/api/v1/admin/analytics/` | Platform moderation & funnel analytics (Admin) |
| `GET/PATCH` | `/api/v1/admin/reports/` · `/api/v1/admin/users/<pk>/ban/` | Moderation queue & user ban actions (Admin) |

</details>

---

## 🧪 Test Accounts

All seeded accounts share the password **`TestPass@123`**.

### 👨‍💻 Job Seekers
| Username | Profile | Background |
|:---|:---|:---|
| `rohan_dev` | Senior Full Stack Engineer | BITS Pilani |
| `ananya_design` | Product Designer | NID Ahmedabad |
| `vikram_cloud` | DevOps / SRE | IIT Madras |
| `priya_fullstack` | Lead Full Stack, Ex-Swiggy | NIT Trichy |
| `karthik_ai` | ML Engineer / GenAI | IIT Hyderabad |
| `tanvi_product` | Senior Product Manager | IIM Ahmedabad |

### 🏢 Employers / Recruiters
| Username | Company |
|:---|:---|
| `razorpay_recruiter` | Razorpay Software |
| `zerodha_talent` | Zerodha Broking |
| `cred_hiring` | CRED (Dreamplug Tech) |
| `swiggy_hiring` | Swiggy Technologies |
| `flipkart_recruiter` | Flipkart Internet |
| `phonepe_recruiter` | PhonePe Technologies |
| `postman_recruiter` | Postman Software |
| `groww_recruiter` | Groww (Nextbillion Tech) |
| `zomato_recruiter` | Zomato Ltd |
| `hasura_recruiter` | Hasura India |

---

## 🐳 Docker & Cloud Deployment

### Local Full-Stack Cluster (`docker-compose.yml`)

Run Nginx load balancer, 2 Gunicorn backend instances, Celery worker, Redis, and PostgreSQL locally:

```bash
docker compose up --build
```

### Single Container Build (`Dockerfile`)

```bash
docker build -t jobcrest-backend .
docker run -p 8000:8000 \
  -e SECRET_KEY=your-secret-key \
  -e DB_HOST=your-postgres-host \
  -e DB_PASSWORD=your-password \
  jobcrest-backend
```

On Render, deployment is declarative via [`render.yaml`](render.yaml) (using `entrypoint.sh` to automatically apply migrations, collect static assets, and launch Gunicorn).

---

## 🤝 Contributing

Contributions are welcome! Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening an issue or pull request, and track notable changes in [`CHANGELOG.md`](CHANGELOG.md).

---

## 📜 License

This project is open source and licensed under the [MIT License](LICENSE).

---

<div align="center">

Built with ❤️ by **[Abhiram Aduri](https://github.com/Abhiramaduri)**

⭐ Star this repository if you find it useful!

</div>
