# Ankelba Backend

> Parent Communication and Child Activity Reporting Platform for Daycare Centers  
> **HiLCoE — School of Computer Science and Technology, Senior Project 2026**

---

## Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 20 LTS |
| Framework | Express.js |
| Database | PostgreSQL 15+ |
| Migrations | Knex.js |
| Auth | JWT (HttpOnly cookie) |
| Validation | Joi |
| Logging | Winston + Morgan |
| Password Hashing | bcryptjs |

---

## Project Structure

```
backend/
├── src/
│   ├── config/              # db.js (pg pool), logger.js, knexfile.js
│   ├── i18n/                # messages.js (bilingual 'en' / 'am' templates & helpers)
│   ├── middleware/          # auth.js, rbac.js, errorHandler.js, validator.js
│   ├── modules/
│   │   ├── auth/            # login, logout, /me, PATCH /language
│   │   ├── account-recovery/# secure password reset & change workflows
│   │   ├── email/           # transactional email outbox, verification codes & worker
│   │   ├── users/           # admin user & portrait schemas
│   │   ├── children/        # child profiles, guardian links, registration details
│   │   ├── attendance/      # check-in/out & front-desk duty
│   │   ├── reports/         # daily activity reports, sessions & per-meal photos
│   │   ├── health/          # health & incidents
│   │   ├── communication/   # messages, announcements, alerts & oversight
│   │   ├── notifications/   # unread badge counts & push worker
│   │   ├── ai-guide/        # bilingual AI parent guide (en, am)
│   │   ├── biometric/       # guardian slot enrollment & pickup verification
│   │   ├── store/           # products, stock & orders
│   │   ├── payments/        # Chapa + Pay at Daycare
│   │   ├── daycare-payments/# bank receipt OCR/QR & manual review
│   │   ├── billing-automation/# recurring Plus billing & reminders
│   │   ├── saas/            # multi-tenant subscriptions, renewals & super-admin APIs
│   │   ├── events/          # events calendar
│   │   └── audit/           # audit logs
│   └── db/
│       ├── migrations/      # Knex schema migrations (001 - 067)
│       └── seeds/           # test data (NFR-TST-02)
├── .env                  # NEVER commit — see .env.example
├── .env.example          # template with all required variables
└── server.js             # entry point
```

---

## Setup

### Prerequisites
- Node.js 20+
- PostgreSQL 15+

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env with your local PostgreSQL credentials
```

### 3. Create the PostgreSQL database

```sql
-- Run in psql as superuser:
CREATE DATABASE ankelba_dev;
```

Or via psql CLI:
```bash
psql -U postgres -c "CREATE DATABASE ankelba_dev;"
```

### 4. Run migrations

```bash
npx knex migrate:latest --knexfile src/config/knexfile.js
```

This applies the schema migrations in dependency order. Migration
`012a_profile_complete_prerequisite.js` provides the onboarding column required by
013, so fresh databases do not need the old manual `migrate_profile_complete.js`
script. Existing onboarding values are preserved.

Before starting the server, set separate `APP_DB_USER` / `APP_DB_PASSWORD` and
`CONTROL_DB_USER` / `CONTROL_DB_PASSWORD` credentials in `.env` (independent
passwords of at least 24 characters), then run:

```bash
npm run db:runtime:setup
```

`DB_USER` / `DB_PASSWORD` are migration credentials only. Server startup refuses
superuser/RLS-bypass runtime credentials or a login that holds both runtime roles.
Run `npm run test:essentials` for the security and reliability regressions. See
[Phase 1 verification](../docs/PHASE_1_ESSENTIALS_VERIFICATION.md) for changes and
the remaining Phase 2 work.

To verify fresh setup, legacy upgrades and targeted rollback in separate,
automatically removed local test databases:

```bash
npm run test:foundation
```

The test account needs permission to create databases. See the
[setup repair notes](../docs/FOUNDATION_BATCH_2_SETUP.md) for the verification
boundary and the compatibility migration's intentionally non-destructive rollback.

The next backend authentication checkpoint can be verified separately with
`npm run test:daycare-auth`. Its development/test preview is disabled by default;
the current frontend and login stay unchanged until a coordinated update. See
[authentication checkpoint 1](../docs/AUTH_CHECKPOINT_1.md) for its contract,
verification results and activation boundary.

[Authentication checkpoint 2](../docs/AUTH_CHECKPOINT_2.md) extends that preview
with daycare-scoped password recovery through an encrypted local test inbox,
mandatory administrator/owner MFA and separate platform authentication. It also
documents encryption configuration, `npm run auth:inbox`, the explicit first-owner
bootstrap command and `npm run test:auth-security`. This remains default-off;
the current frontend and configured application database have not been activated
or migrated by these checkpoints.

### Daycare receipt screenshots

For parent shop and tuition payments, the backend reads CBE receipt QR codes
and runs local OCR for Telebirr and Bank of Abyssinia. The OCR engine and
language data are installed with `npm ci`; there is no separate Tesseract
installation or image service to configure for these flows. The screenshot is
processed in memory. Veritas receives only the extracted reference or CBE link
and any required suffix. Bank verification and duplicate checks still apply.
Run `npm run test:daycare-payments` to exercise the flow with synthetic receipts.

### 5. Seed test data

```bash
npx knex seed:run --knexfile src/config/knexfile.js
```

Inserts:
- 3 roles (admin, caregiver, parent)
- 3 test user accounts (one per role)

**Test credentials (dev/test only):**

| Email | Password | Role |
|---|---|---|
| admin@ankelba.dev | Admin@123! | admin |
| caregiver@ankelba.dev | Care@123! | caregiver |
| parent@ankelba.dev | Parent@123! | parent |

### 6. Start the development server

```bash
npm run dev
```

Server runs at `http://localhost:5000`

---

## API Routes

| Method | Route | Access |
|---|---|---|
| POST | `/api/auth/login` | Public |
| POST | `/api/auth/logout` | Authenticated |
| GET | `/api/auth/me` | Authenticated |
| PATCH | `/api/auth/language` | Authenticated (`en` \| `am`) |
| POST | `/api/email/request-code` | Public |
| POST | `/api/email/confirm-code` | Public |
| GET | `/api/users` | Admin |
| POST | `/api/users` | Admin |
| GET/PATCH | `/api/users/:id` | Admin |
| GET/POST | `/api/children` | Role-based |
| GET/POST | `/api/attendance` | Admin, Caregiver |
| GET/POST | `/api/reports/daily` | Role-based |
| GET/POST | `/api/health` | Role-based |
| GET/POST | `/api/announcements` | Role-based |
| GET/POST | `/api/messages` | Authenticated |
| GET/POST | `/api/alerts` | Role-based |
| POST | `/api/ai/guide` | Parent |
| POST | `/api/biometric/enroll` | Admin |
| GET/POST | `/api/store/products` | Role-based |
| GET/POST | `/api/store/orders` | Role-based |
| GET/POST | `/api/events` | Role-based |
| GET | `/api/audit` | Admin |
| GET/POST | `/api/saas/*` | Public / Admin / Super Admin |

---

## Migration Reference

| File | Tables |
|---|---|
| 001_lookup_tables | roles, product_categories, groups |
| 002_core_identity | users, children, emergency_contacts, care_instructions, guardian_links |
| 003_attendance | attendance |
| 004_reporting | daily_reports, report_meals, report_activities, health_records |
| 005_communication | announcements, messages, alerts |
| 006_events | events |
| 007_biometric | biometric_references, guardian_verification_events |
| 008_ecommerce | products, orders, order_items, payments |
| 009_audit | audit_logs |
| 010_indexes | 50+ custom indexes (partial, composite, GIN) |
| 012a–062 | SaaS subscriptions, Veritas receipt verification, transactional email outbox, billing automation |
| 063_daily_report_sessions_and_photos | `daily_reports.session` (`midday`/`end_of_day`), `daily_reports.photo_url` |
| 064_family_registration_details | Extended family registration, second guardian, emergency contacts |
| 065–066_user_preferred_language | `users.preferred_language` and `platform_accounts.preferred_language` (`en` \| `am`; `'om'` removed) |
| 067_report_meal_photos | `report_meals.photo_url` for per-meal daily report pictures |

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | Yes | `development` or `production` |
| `PORT` | Yes | Server port (default: 5000) |
| `DB_HOST` | Yes | PostgreSQL host |
| `DB_PORT` | Yes | PostgreSQL port (default: 5432) |
| `DB_NAME` | Yes | Database name |
| `DB_USER` | Yes | Migration/provisioning database user |
| `DB_PASSWORD` | Yes | Migration/provisioning password |
| `APP_DB_USER` / `APP_DB_PASSWORD` | Yes | Restricted tenant runtime login |
| `CONTROL_DB_USER` / `CONTROL_DB_PASSWORD` | Yes | Separate authentication/platform runtime login |
| `JWT_SECRET` | Yes | Strong random secret (64+ chars) |
| `JWT_EXPIRES_IN` | Yes | JWT lifetime (e.g., `24h`) |
| `FRONTEND_URL` | Yes | CORS allowed origin (plus local dev LAN/loopback origins) |
| `EMAIL_DELIVERY_ENABLED` | No | Enables SMTP email worker & auth verification codes |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | No | SMTP relay credentials (see [transactional-email.md](docs/transactional-email.md)) |
| `NVIDIA_API_KEY` | No | LLM provider key for AI Parent Guide (offline prepared guidance fallback if omitted) |
| `CHAPA_SECRET_KEY` | No | Chapa payment key (TBD-02) |
| `CHAPA_WEBHOOK_SECRET` | No | Chapa webhook verification secret |

---

## Implementation Status

| Area | Status | Notes |
|---|---|---|
| Core Daycare & Multi-Tenant SaaS | Implemented ✅ | Auth, children, attendance, duties, health, communication, events, store, SaaS subscriptions |
| Sectioned Daily Reports & Meal Photos | Implemented ✅ | Foods (breakfast/lunch/snack + per-meal photos), activities (+ photo), care notes |
| Bilingual English & Amharic (`en` / `am`) | Implemented ✅ | `PATCH /api/auth/language`, AI guide, push alerts, transactional & billing emails |
| Hardware Biometrics (Arduino/R307S) | Partial / Advisory ⚠️ | Serial flow implemented; hardware end-to-end tests & authenticated bridge tracked in [DELIVERY_PLAN.md](../DELIVERY_PLAN.md) |

---

*SRS v1.0 · Backend Architecture Plan v2.0 · Ankelba Project, HiLCoE 2026*
