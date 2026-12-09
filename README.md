# ZeMoney — Business Finance Management for Indian MSMEs

![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3.0-000000?logo=flask)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-7-DC382D?logo=redis&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![CI](https://img.shields.io/badge/CI%2FCD-GitHub%20Actions-2088FF?logo=githubactions&logoColor=white)

ZeMoney is a multi-tenant SaaS web application that helps Indian micro, small and medium enterprises manage the full billing cycle: GST-compliant invoicing, customers and vendors, purchase-order approval workflows, payment tracking, and finance reports, with role-based access control.

The project is a full-stack build: a versioned REST API (Flask + SQLAlchemy + PostgreSQL), an asynchronous job layer (Celery + Redis), a React SPA, and a containerised deployment pipeline (Docker, Nginx, GitHub Actions to GHCR).

---

## Table of Contents

1. [Key Features](#key-features)
2. [Architecture](#architecture)
3. [Tech Stack](#tech-stack)
4. [Project Structure](#project-structure)
5. [Data Model](#data-model)
6. [Core Design Decisions](#core-design-decisions)
7. [API Reference](#api-reference)
8. [Security](#security)
9. [Getting Started](#getting-started)
10. [Configuration](#configuration)
11. [Testing](#testing)
12. [CI/CD and Deployment](#cicd-and-deployment)
13. [Known Limitations and Roadmap](#known-limitations-and-roadmap)

---

## Key Features

| Domain | Capabilities |
|---|---|
| **Invoicing** | Create/edit/delete invoices with line items, HSN/SAC codes, per-item discount and GST rate; auto-numbering by Indian financial year (`INV-2026-0001`); PDF generation; email delivery with PDF attachment |
| **GST engine** | Automatic CGST + SGST (intra-state) vs IGST (inter-state) split based on place of supply vs organisation state; `Decimal` arithmetic with `ROUND_HALF_UP` |
| **Payments** | Record partial/full payments (cash, bank transfer, UPI, cheque, card); invoice status transitions `sent → partially_paid → paid`; over-payment rejected |
| **Purchase orders** | Approval workflow: `draft → pending_approval → approved / rejected → ordered → received`; approver and rejection reason tracked |
| **Customers / Vendors** | CRUD with GSTIN/PAN, credit limit and outstanding balance (customers), bank details and payment terms (vendors) |
| **Dashboard** | Monthly revenue, outstanding amount, overdue count, pending POs, invoice status breakdown, top customers, upcoming dues |
| **Reports** | Sales, purchase and GST (grouped by HSN/SAC and rate) reports; Excel (`openpyxl`) and PDF export |
| **RBAC** | Three seeded roles (admin, accountant, employee) with a resource-action permission matrix enforced server-side |
| **Notifications** | In-app notification bell (read / read-all / delete); Celery task for due and overdue invoice reminders |
| **Auth** | JWT access + refresh tokens, password reset by email, rate-limited auth endpoints |
| **Audit trail** | `audit_logs` table records actor, action, resource, old/new JSON, IP and user agent |
| **UX** | Light/dark theme, lazy-loaded routes, MUI data grids, Recharts visualisations |

---

## Architecture

```mermaid
flowchart LR
    U[Browser<br/>React SPA] -->|HTTPS| N[Nginx<br/>TLS, gzip, security headers,<br/>rate limit]
    N -->|/api/*| B[Flask API<br/>Gunicorn + gevent]
    N -->|static / SPA| F[Nginx<br/>React build]
    B --> P[(PostgreSQL 15)]
    B -->|enqueue| R[(Redis 7<br/>broker + rate-limit store)]
    R --> W[Celery worker<br/>email, PDF]
    BT[Celery beat] --> R
    W --> P
    W -->|SMTP| M[Mail server]
```

**Request lifecycle:** Nginx terminates TLS and routes `/api/` to Gunicorn and everything else to the static frontend container. Flask validates the JWT, the RBAC decorator checks the permission claim, and the query is always scoped by `organization_id` taken from the token. Slow work (PDF rendering plus SMTP) is pushed to Celery so the HTTP request returns immediately.

---

## Tech Stack

**Backend**
- Flask 3 application factory, Blueprints under `/api/v1`
- SQLAlchemy 2 + Flask-Migrate (Alembic) on PostgreSQL 15
- Flask-JWT-Extended, Flask-Bcrypt, Flask-Limiter, Flask-CORS, Flask-Mail
- Celery 5 + Redis 7 (task queue and scheduler)
- WeasyPrint + Jinja2 (HTML to PDF), openpyxl (Excel export)
- Gunicorn with gevent workers, structlog

**Frontend**
- React 18 + Vite, React Router 6 (lazy-loaded routes)
- Redux Toolkit (auth and app slices), Axios with refresh-token interceptor
- Material UI 5 (+ DataGrid, DatePickers), Recharts, notistack, date-fns

**Infrastructure**
- Docker multi-stage builds (`development` / `builder` / `production` targets)
- Docker Compose (dev and prod variants), Nginx 1.25
- GitHub Actions: lint, test, build, push to GHCR, deploy over SSH

---

## Project Structure

```
zemoney/
├── backend/
│   ├── app/
│   │   ├── __init__.py          # Application factory, extension wiring, error handlers
│   │   ├── config.py            # Dev / Testing / Production config classes
│   │   ├── commands.py          # CLI: seed-data, create-admin
│   │   ├── api/                 # Blueprints: auth, users, customers, vendors,
│   │   │                        #   invoices, purchase_orders, dashboard, reports, notifications
│   │   ├── middleware/rbac.py   # require_roles / require_permission decorators
│   │   ├── models/              # SQLAlchemy models + mixins
│   │   ├── services/            # invoice_service (PDF, email), report_service, email_service (reminders)
│   │   └── utils/               # audit logging, GSTIN/PAN/email/password validators
│   ├── migrations/              # Alembic environment + versions
│   ├── tests/                   # pytest suite (auth, invoices) + fixtures
│   ├── db/init.sql              # Postgres extensions + timezone (Asia/Kolkata)
│   ├── Dockerfile               # base → development → production
│   └── wsgi.py                  # Gunicorn entry point
├── frontend/
│   ├── src/
│   │   ├── pages/               # Dashboard, Invoices, Customers, Vendors, POs, Reports, Settings, auth pages
│   │   ├── components/          # layout (Sidebar, Topbar, NotificationBell), common, auth guard
│   │   ├── services/api.js      # Axios instance + per-resource API modules
│   │   ├── store/               # Redux Toolkit store
│   │   ├── hooks/               # useAuth, useNotify
│   │   └── theme/               # light / dark MUI themes
│   ├── nginx.frontend.conf
│   └── Dockerfile               # development → builder → nginx production
├── nginx/                       # nginx.dev.conf, nginx.prod.conf (TLS, headers, caching)
├── docker-compose.yml           # Dev stack (hot reload)
├── docker-compose.prod.yml      # Prod stack (images from GHCR)
└── .github/workflows/ci-cd.yml
```

---

## Data Model

```mermaid
erDiagram
    ORGANIZATION ||--o{ USER : has
    ROLE ||--o{ USER : assigned
    ORGANIZATION ||--o{ CUSTOMER : owns
    ORGANIZATION ||--o{ VENDOR : owns
    ORGANIZATION ||--o{ INVOICE : issues
    ORGANIZATION ||--o{ PURCHASE_ORDER : raises
    CUSTOMER ||--o{ INVOICE : billed
    INVOICE ||--|{ INVOICE_ITEM : contains
    INVOICE ||--o{ PAYMENT : receives
    VENDOR ||--o{ PURCHASE_ORDER : supplies
    PURCHASE_ORDER ||--|{ PO_ITEM : contains
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ AUDIT_LOG : performs
```

Modelling notes:

- **UUID primary keys** on every table (no enumerable IDs exposed through the API).
- **`Numeric(14,2)`** for all monetary columns and **`Numeric(10,3)`** for quantities; no floats anywhere in money paths.
- **`TimestampMixin`** (timezone-aware `created_at` / `updated_at`) and **`SoftDeleteMixin`** (`is_deleted`, `deleted_at`) on business entities, so financial records are never physically removed.
- **Composite unique indexes** enforce per-tenant uniqueness: `(organization_id, invoice_number)`, `(organization_id, po_number)`, `(email, organization_id)`.
- **Query-shaped index** `(organization_id, status)` on invoices backs the dashboard and list filters.
- **Native PostgreSQL enums** for invoice status, PO status, payment mode and customer type.
- Role permissions are stored as a **JSON column** (`{"invoices": ["read","write"], ...}`), so the matrix can change without a schema migration.

---

## Core Design Decisions

### 1. Multi-tenancy by row-level scoping
Every tenant-owned row carries `organization_id`. The org ID is embedded in the JWT (`org_id` claim) at login and read via `get_current_org_id()`, so it is never taken from request input. All queries filter on it, and single-resource lookups use `filter_by(id=..., organization_id=...).first_or_404()`, which prevents cross-tenant access (IDOR) by returning 404 for another tenant's resource.

### 2. Stateless RBAC through JWT claims
The login response embeds `role` and the full `permissions` map in the access token. Two decorators in `middleware/rbac.py` enforce it:
- `require_roles("admin")` for coarse checks (user management)
- `require_permission("invoices", "write")` for resource-action checks, with an admin short-circuit

This avoids a database lookup on every request. The trade-off is that permission changes apply when the token is next issued (access tokens last 1 hour by default).

### 3. GST calculation as a pure, decimal-safe routine
`_calc()` in `api/invoices.py` computes totals per line:

```
gross    = qty × unit_price
discount = gross × discount% / 100
taxable  = gross − discount
intra-state → CGST = SGST = taxable × rate / 2 / 100
inter-state → IGST = taxable × rate / 100
```

Interstate is detected by comparing `place_of_supply` to the organisation's state. Every step uses `Decimal` quantised to paise with `ROUND_HALF_UP`, and invoice totals are the sum of the quantised line values, so the printed invoice always reconciles.
Example covered by a test: 10 × ₹1,500 at 18% GST = **₹17,700.00**.

### 4. Financial-year invoice numbering
Numbers follow `INV-<FY>-<seq>`, where the FY starts in April (a date in Feb 2027 belongs to FY 2026), matching Indian accounting practice. Uniqueness is enforced at the database level by the composite unique index.

### 5. Asynchronous side effects with retries
Emailing an invoice renders a PDF with WeasyPrint and sends SMTP mail, both slow and failure-prone. The endpoint enqueues `send_invoice_email.delay(...)` and returns immediately; the task has `max_retries=3` with a 60 s backoff. `ContextTask` wraps Celery tasks in the Flask app context so they can use SQLAlchemy and Flask-Mail.

### 6. Resilient frontend token refresh
The Axios response interceptor handles `401` by calling `/auth/refresh` exactly once, queueing concurrent failed requests behind a single in-flight refresh, then replaying them with the new token. If refresh fails, the session is cleared and the user is redirected to `/login`.

### 7. Auditability
`log_action()` writes who did what, to which resource, with before/after JSON, client IP (honouring `X-Forwarded-For` behind Nginx) and user agent. Audit failures are swallowed deliberately so they can never break a business transaction.

---

## API Reference

Base URL: `/api/v1`. All endpoints except `auth/*` and `health` require `Authorization: Bearer <access_token>`.

| Resource | Endpoints | Permission |
|---|---|---|
| **Health** | `GET /health` | public |
| **Auth** | `POST /auth/register` (10/h), `POST /auth/login` (20/h), `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/forgot-password` (5/h), `POST /auth/reset-password` | public / JWT |
| **Users** | `GET /users/`, `POST /users/`, `PUT /users/:id`, `DELETE /users/:id` | `admin` role |
| **Customers** | `GET/POST /customers/`, `GET/PUT/DELETE /customers/:id`, `GET /customers/:id/invoices` | `customers:read/write/delete` |
| **Vendors** | `GET/POST /vendors/`, `GET/PUT/DELETE /vendors/:id` | `vendors:read/write/delete` |
| **Invoices** | `GET/POST /invoices/`, `GET/PUT/DELETE /invoices/:id`, `GET /invoices/:id/pdf`, `POST /invoices/:id/email`, `POST /invoices/:id/payments` | `invoices:read/write/delete` |
| **Purchase orders** | `GET/POST /purchase-orders/`, `GET /:id`, `POST /:id/submit`, `POST /:id/approve`, `POST /:id/reject`, `DELETE /:id` | `purchase_orders:read/write/approve/delete` |
| **Dashboard** | `GET /dashboard/summary`, `/monthly-revenue`, `/invoice-status-breakdown`, `/top-customers`, `/upcoming-dues` | JWT |
| **Reports** | `GET /reports/sales`, `/purchases`, `/gst`; `GET /reports/sales/export/excel`, `/purchases/export/excel`, `/gst/export/excel`, `/sales/export/pdf` | `reports:read` |
| **Notifications** | `GET /notifications/`, `PUT /:id/read`, `PUT /read-all`, `DELETE /:id` | JWT |

### Permission matrix (seeded by `flask seed-data`)

| Resource | admin | accountant | employee |
|---|---|---|---|
| invoices | read, write, delete | read, write | read |
| customers | read, write, delete | read, write | read |
| vendors | read, write, delete | read, write | read |
| purchase_orders | read, write, delete, approve | read, write, approve | read, write |
| reports | read | read | none |
| users | read, write, delete | none | none |

### Example: create an invoice

```bash
curl -X POST http://localhost:5000/api/v1/invoices/ \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "customer_id": "<uuid>",
    "invoice_date": "2026-12-09",
    "due_date": "2027-01-08",
    "place_of_supply": "Karnataka",
    "items": [{
      "description": "Development work",
      "hsn_sac_code": "998314",
      "quantity": 10,
      "unit_price": 1500,
      "gst_rate": 18
    }]
  }'
```

Errors are JSON with a consistent shape (`{"error": "...", "code": "TOKEN_EXPIRED"}` for expired tokens) and appropriate status codes (400 validation, 401/403 auth, 404, 409 conflict, 422 business-rule violation).

---

## Security

| Concern | Implementation |
|---|---|
| Password storage | bcrypt hashing; policy: 8+ chars with a digit and a special character |
| Authentication | Short-lived JWT access token (1 h) + refresh token (7 d), both configurable |
| Authorization | Server-side RBAC on every protected route; tenant scoping on every query |
| Brute-force / abuse | Flask-Limiter per-route limits on auth endpoints (backed by Redis) and a global default; Nginx `limit_req` on `/api/` |
| Input validation | Email, GSTIN and PAN regex validators; non-positive and excess payment amounts rejected |
| Transport | HTTP→HTTPS redirect, TLS 1.2/1.3, HSTS |
| Headers | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Content-Security-Policy` |
| CORS | Origin allow-list from `CORS_ORIGINS` |
| Containers | Production image runs as a non-root user, healthchecks on every long-running service |
| Secrets | Environment variables only; `.env` is git-ignored; Redis `requirepass` in production |
| Data integrity | Soft deletes, `Decimal` money handling, DB-level unique constraints |

---

## Getting Started

### Prerequisites
- Docker and Docker Compose v2
- (Optional, for running without Docker) Python 3.11, Node 20, PostgreSQL 15, Redis 7

### Run with Docker (recommended)

```bash
git clone https://github.com/<your-username>/zemoney.git
cd zemoney

cp .env.example .env          # then edit secrets (see Configuration)
docker compose up --build
```

On start, the backend container runs `flask db upgrade` and `flask seed-data` automatically, then launches the API.

| Service | URL |
|---|---|
| App (through Nginx) | http://localhost |
| React dev server | http://localhost:3000 |
| Flask API | http://localhost:5000/api/v1 |
| Health check | http://localhost:5000/api/v1/health |

Create the first admin (or just use the Register page, which creates an organisation plus its admin):

```bash
docker compose exec backend flask create-admin
```

### Run without Docker

```bash
# Backend
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt -r requirements-dev.txt
export FLASK_APP=wsgi.py FLASK_ENV=development     # plus the variables from .env
flask db upgrade && flask seed-data
flask run --port 5000

# Celery (separate terminals)
celery -A app.celery worker --loglevel=info
celery -A app.celery beat --loglevel=info

# Frontend
cd frontend
npm install --legacy-peer-deps
npm run dev            # Vite on :3000, proxies /api → localhost:5000
```

> WeasyPrint needs native libraries (Pango, Cairo, GDK-PixBuf). The backend Dockerfile installs them; on bare metal, install them through your OS package manager.

---

## Configuration

Copy `.env.example` to `.env`. Key variables:

| Variable | Purpose |
|---|---|
| `SECRET_KEY`, `JWT_SECRET_KEY` | Flask and JWT signing secrets (use long random values) |
| `JWT_ACCESS_TOKEN_EXPIRES`, `JWT_REFRESH_TOKEN_EXPIRES` | Token lifetimes in seconds (3600 / 604800) |
| `DATABASE_URL`, `POSTGRES_*` | PostgreSQL connection |
| `REDIS_URL`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND` | Redis / Celery |
| `MAIL_SERVER`, `MAIL_PORT`, `MAIL_USE_TLS`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_DEFAULT_SENDER` | SMTP (for a Gmail account, use an App Password) |
| `CORS_ORIGINS` | Comma-separated allowed origins |
| `RATELIMIT_DEFAULT`, `RATELIMIT_STORAGE_URL` | Flask-Limiter policy and backend |
| `AWS_*` | Reserved for S3 file storage |
| `VITE_API_BASE_URL` | API base URL baked into the frontend build |
| `FLASK_ENV` | `development` / `testing` / `production` selects the config class |

Never commit `.env`. Generate secrets with `python -c "import secrets; print(secrets.token_urlsafe(48))"`.

---

## Testing

```bash
cd backend
pytest tests/ -v --cov=app --cov-report=term-missing
```

- Uses an **application-factory test config** (`create_app("testing")`) with an in-memory database, memory rate-limit storage and short token lifetimes.
- `conftest.py` provides session-scoped app setup, role seeding and an `auth_headers` fixture that registers a user and logs in through the real endpoint.
- Current suites cover the **auth flow** and **invoice CRUD**, including the GST total assertion (10 × ₹1,500 + 18% = ₹17,700).
- CI enforces a minimum coverage gate (`--cov-fail-under=60`).

Lint:

```bash
flake8 app/ --max-line-length=120 --ignore=E501,W503 --exclude=migrations/
cd ../frontend && npm run lint
```

---

## CI/CD and Deployment

`.github/workflows/ci-cd.yml` runs four jobs:

1. **backend-test**: Python 3.11, PostgreSQL 15 service container, flake8, pytest with coverage gate.
2. **frontend-build**: Node 20, `npm ci`, ESLint, production Vite build.
3. **docker-build** (main only): Buildx with GitHub Actions layer cache; builds the `production` targets and pushes backend and frontend images to **GHCR**, tagged with the short commit SHA and `latest`.
4. **deploy** (main only, protected `production` environment): SSH to the server, pull the new images, restart services, run `flask db upgrade`, prune old images.

Production stack (`docker-compose.prod.yml`):

```bash
docker compose -f docker-compose.prod.yml up -d
```

- Backend served by **Gunicorn** (4 gevent workers, 120 s timeout) behind Nginx
- Frontend served as static files from an Nginx image
- Postgres and Redis on an internal network with no published ports
- TLS via Let's Encrypt certificates mounted into Nginx (replace `YOUR_DOMAIN` in `nginx/nginx.prod.conf`)

Required GitHub secrets: `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`, and optionally `DEPLOY_PORT`.

---

## Known Limitations and Roadmap

Being explicit about trade-offs and the next engineering steps:

- [ ] **Invoice number generation** uses `COUNT + 1`, which can collide under concurrent writes. The unique index prevents duplicates but a request could fail; plan: a per-organisation sequence table with `SELECT ... FOR UPDATE`.
- [ ] **Scheduled reminders**: the `send_due_reminders` task (marks overdue, creates notifications, emails) exists; a Celery Beat `beat_schedule` entry still needs to be registered.
- [ ] **Token revocation**: logout is client-side; add a Redis-backed JWT blocklist.
- [ ] **Token storage**: tokens live in `localStorage`; moving to httpOnly cookies with CSRF protection would harden against XSS.
- [ ] **PDF persistence**: PDFs are rendered on demand; `pdf_url` and the S3 settings are in place for storing them.
- [ ] **Test depth**: extend coverage to purchase-order workflow, RBAC denial paths, payment edge cases and report totals; add frontend tests (Vitest + React Testing Library).
- [ ] **Observability**: structured logging with request IDs, Sentry, and Prometheus metrics.
- [ ] **Compliance features**: e-invoicing (IRN/QR) integration, GSTR-1 / GSTR-3B export formats, TDS handling.

---

## Author

**Akarsh** — Computer Science and Engineering, RNS Institute of Technology, Bengaluru.
**Chandan** — Data Science, Presidency University, Bengaluru.

[GitHub](https://github.com/<your-username>) · [LinkedIn](https://linkedin.com/in/<your-handle>)
