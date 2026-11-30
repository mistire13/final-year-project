# Ankelba on EthioDeploy

One Docker container serves the exported Expo website and the Express API. PostgreSQL is a separate managed addon. The repository root is the build context.

## Project settings

- Repository: `mistire13/final-year-project`
- Deployment branch: `main`
- Service: Web Service
- Root directory: empty (repository root)
- Builder: Dockerfile
- Dockerfile path: `Dockerfile`
- Install, build and start command overrides: empty (if your platform enforces `npm start`, `backend/package.json` delegates `NODE_ENV=production` to `scripts/start-production.cjs` automatically)
- Health endpoint: `/healthz`
- Port: use the platform's `PORT` (default 3000)

## Runtime environment

Set secrets in EthioDeploy, never in source files or build arguments:

- `DATABASE_URL`: provided by the PostgreSQL addon; migration account requires permission to create/grant restricted PostgreSQL roles.
- `APP_DB_PASSWORD`, `CONTROL_DB_PASSWORD`: different random values, at least 32 characters each.
- `JWT_SECRET`: a new random value of at least 32 characters.
- `FRONTEND_URL`: exact public HTTPS origin.
- `DAYCARE_AUTH_ENABLED=false`: the alternative authentication implementation is a development-only preview.
- `SUBSCRIPTION_NAME_AMOUNT_TEST_MODE=false`
- `TRUST_PROXY_HOPS=1`: only if the service is behind one trusted reverse proxy; verify against the hosting topology.
- `EMAIL_DELIVERY_ENABLED=true` plus `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` to enable verification and recovery emails. Until SMTP is configured, those flows cannot deliver codes.
- Optional AI/payment provider credentials must be supplied separately for those integrations.
- `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` (12+ chars): optional one-time bootstrap variables; if no active `super_admin` exists in `users`, startup provisions that account automatically using these runtime environment variables (never store passwords in repository files; remove them after first boot if desired).

`DB_SSL=false` is appropriate only for a private addon connection without TLS. TLS URLs enable certificate verification unless `DB_SSL` explicitly overrides it. Existing split `DB_*` configurations remain supported.

Startup applies pending migrations, provisions restricted tenant/control logins, verifies them, removes migration credentials from the HTTP process, and starts the server. To use separately managed migrations, set `RUN_MIGRATIONS=false` after provisioning the roles yourself. A failed migration prevents startup; do not override the start command to bypass it. Development user seeds are never run; the production database has no default administrator password. Provision the production owner deliberately before operating the platform.

## Local verification

```powershell
docker build -t ankelba:ethiodeploy .
docker run --rm -p 3000:3000 --env-file path/to/private-runtime.env ankelba:ethiodeploy
node --test backend/scripts/deployment.test.cjs
node --test backend/scripts/deployment-database.test.cjs
```

The database test uses a new disposable local database and drops only that database. It does not migrate the application's database.

Verify `/`, `/admin/login`, `/healthz` and `/api/saas/packages`. Unknown API paths must return JSON 404s, not the website. Test an authenticated browser session and realtime messaging after an owner/account is provisioned.

The free tier has limited memory. Receipt OCR can need more memory than ordinary web requests; test it before relying on this tier for operational use. Containers have ephemeral storage. Image data currently saved in PostgreSQL survives redeploys but counts toward the database quota. Local APKs are excluded from the image; the download page needs a separately published release URL. Mobile apps need a build configured with the new absolute HTTPS API URL.

The old Render configuration contained embedded secrets. They have been removed from the working configuration; rotate previously published credentials at their original providers. Removing values does not erase Git history.

Reference: https://ethiodeploy.com/docs/deploys and https://ethiodeploy.com/docs/addons

## Single-instance operation and readiness

Configure exactly **one replica**. Production acquires a PostgreSQL session advisory lock before enabling API requests, realtime connections, or background workers. A second container waits up to three minutes, then exits if the first remains active. Loss of the dedicated database connection stops the active process. Keep direct PostgreSQL connections (no transaction-pooling proxy) so the session lock remains attached to the application.

`/healthz` remains the liveness endpoint during rolling deployment. `/readyz` returns 200 only after activation; standby API requests return 503 with Retry-After. Brief API unavailability is possible while the platform replaces the old container. This guard does not provide multi-instance support or durable realtime delivery.

Payments continue through receipt verification; online checkout is intentionally unavailable. Visitors can cancel an unpaid pending payment session after acknowledging they have not paid. Submitted receipts and verified payments require review and cannot be cancelled this way.

New account and password-reset flows require at least 12 characters and no more than 72 UTF-8 bytes. Existing passwords can still be used to sign in. The alternative session/CSRF authentication module remains disabled; no migration to it is included.

Frontend checks: `npm --prefix frontend test` includes payment cancellation eligibility, i18n, image handling, and scanner behavior. These are unit tests, not a complete browser end-to-end suite. The payment-review layout was also checked manually at desktop and phone widths in English and Amharic.
