# Gather — Event Planning & Booking

Gather brings event customers, independent service providers, venue owners, and administrators together. Customers can discover published listings, plan events, request bookings, manage guests and budgets, and pay through Paymob's test integration.

- [GitHub project board](https://github.com/users/Yousseftawfik741/projects/1)
- [Milestones](https://github.com/Yousseftawfik741/Gather-swe-project/milestones)

Deployment is currently paused pending GitHub Student Developer Pack approval, hosting selection and final acceptance testing.

## Team and responsibilities

| Member | Main area |
|---|---|
| Omar Hatem | Team leadership, backend authentication, marketplace, authorization, payments |
| Youssef Tawfik | Customer frontend, event planning, frontend integration |
| Mohamed Mostafa | Provider and administrator frontend, venue/service interfaces |
| Yasmin Abdelaziz | Event, booking, budgeting and guest-management backend |

## Architecture

React (Create React App), React Router, Express, TypeScript, PostgreSQL, Prisma, JWT authentication, Argon2 password hashing and Paymob. The frontend authenticates using HTTP-only cookies. The frontend communicates with the Express REST API, backed by PostgreSQL. Production hosting is pending selection. Marketplace records are supplied by the backend database. No sample catalog is seeded.

## Local installation

Install Node.js 22, npm and PostgreSQL 17. Clone the repository and check out the latest reviewed main branch. On Windows, use PowerShell:

```powershell
cd backend
npm ci
Copy-Item .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Create a local PostgreSQL database named `gather_dev` using pgAdmin or the PostgreSQL command-line tools. Edit `backend/.env`: set `DATABASE_URL` to its connection URL; set `JWT_SECRET` to a newly generated secret; set `CLIENT_URL=http://localhost:3000` and `PORT=5000`. Do not put actual credentials in Git. Only configure Paymob sandbox credentials if testing payments.

```powershell
npx prisma generate --config prisma7.config.ts
npx prisma migrate deploy --config prisma7.config.ts
npm run dev
```

Start the frontend in another terminal:

```powershell
cd frontend
npm ci
npm start
```

Open [localhost:3000](http://localhost:3000). The API default is `http://localhost:5000/api` and health check is `/api/health`. Production and normal development show registered database-backed marketplace results; old fixtures are enabled only during automated tests when `REACT_APP_ENABLE_DEMO_LISTINGS=true`. Development and production builds ignore that flag.

## Accounts and real data

Customers register and sign in through /register and /login. Providers use /partner/register and /partner/login. Provider accounts are approved upon registration and can publish their listings immediately. Administrators sign in through /admin/login and are created exclusively through authorized provisioning. **Customers must never be able to turn themselves into administrators.** Use the authorized bootstrap script on the intended local database:

```powershell
cd backend
$env:GATHER_ADMIN_CONFIRM = "CREATE_NEW_ADMIN"
$env:GATHER_ADMIN_FIRST_NAME = Read-Host "First name"
$env:GATHER_ADMIN_LAST_NAME = Read-Host "Last name"
$env:GATHER_ADMIN_EMAIL = Read-Host "New administrator email"
$env:GATHER_ADMIN_PASSWORD = [System.Net.NetworkCredential]::new("", (Read-Host "New administrator password (16+ characters)" -AsSecureString)).Password
npm run admin:create
Remove-Item Env:GATHER_ADMIN_PASSWORD, Env:GATHER_ADMIN_EMAIL, Env:GATHER_ADMIN_CONFIRM
```

Use a new email and a strong password. If the email exists the script refuses to elevate the existing user. The admin can moderate/suspend providers, moderate listings and reviews, and inspect bookings/reports; providers create listings.

To inspect row counts and user-role counts without changing the configured database: `cd backend; node scripts/inspect-database.cjs`. Confirm which database the command targets. No data is removed.

## Testing

Backend database tests require **two disposable localhost databases**: `gather_pr16_test` and `gather_event_builder_test`. Create both, use the same credentials, and apply every migration to each separately. Never run integration tests against production or any database containing accounts or records that must be preserved. If gather_pr16_test contains application data, do not run the backend test suite until an isolated test environment has been prepared. From the backend directory:

```powershell
$env:TEST_DATABASE_URL = "postgresql://postgres:YOUR_LOCAL_PASSWORD@localhost:5432/gather_pr16_test?schema=public"
$env:BUILDER_TEST_DATABASE_URL = "postgresql://postgres:YOUR_LOCAL_PASSWORD@localhost:5432/gather_event_builder_test?schema=public"
$env:DATABASE_URL = $env:TEST_DATABASE_URL
npx prisma migrate deploy --config prisma7.config.ts
$env:DATABASE_URL = $env:BUILDER_TEST_DATABASE_URL
npx prisma migrate deploy --config prisma7.config.ts
npm run typecheck
npm test
npm run build
Remove-Item Env:DATABASE_URL, Env:TEST_DATABASE_URL, Env:BUILDER_TEST_DATABASE_URL
```

Frontend:
```powershell
cd frontend
$env:CI = "true"
npm test -- --watchAll=false --runInBand
npm test -- --watchAll=false --runInBand --runTestsByPath src/services/eventWorkspaceApi.test.js src/pages/LiveWorkspace.test.js
npm run build
Remove-Item Env:CI
```

Historical tests that assert removed sample listings require revision. Live-only tests use mocked API responses and do not substitute for real database acceptance testing.

## API and development guides

- [Backend API guides](backend/README.md)
- [Frontend guide](frontend/README.md)
- [Dependency audit notes](docs/security/DEPENDENCY_SECURITY.md)
- [Security notes](docs/security/SECURITY-NOTES.md)
- [API documentation](docs/api/)

## Repository and workflow

`frontend/src` holds routes, components and API clients; `backend/src` holds route handlers, services, validators and tests; `backend/prisma` holds the schema and migration history; `.github/paused-workflows` holds paused CI/CD definitions. Create one feature branch per issue, commit individually, open a PR linked to the issue, run CI, and review the finished feature before merging into main. Do not rewrite history, delete existing branches/issues or edit applied migrations.


## Paused CI/CD and empty catalog

CI/CD definitions are archived outside `.github/workflows`. Do not restore them until the team authorizes CI/CD. Disable Actions in repository settings and cancel existing runs separately. External hosting auto-deploy settings are independent.

New listings must be created through the backend provider workflow. To preview database records, run `npm run data:clear` in backend. To permanently remove ALL application records (including accounts, bookings and payments), first back up the intended database, stop application traffic, verify the preview, then run `npm run data:clear -- --execute` and enter the exact confirmation. This does not remove schema or Prisma migration history. Never run against a database you do not intend to erase.
