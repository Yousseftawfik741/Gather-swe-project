# Gather — Event Planning & Booking

Gather brings event customers, independent service providers, venue owners, and administrators together. Customers can discover published listings, plan events, request bookings, manage guests and budgets, and pay through Paymob's test integration.

- [Live frontend](https://gather-swe-project.netlify.app)
- [Backend health endpoint](https://gather-backend-seven.vercel.app/api/health)
- [GitHub project board](https://github.com/users/Yousseftawfik741/projects/1)
- [Milestones](https://github.com/Yousseftawfik741/Gather-swe-project/milestones)

These are the team's configured deployment addresses, not confirmation that this revised source has been deployed. The revised source requires a separate acceptance test before release.

## Team and responsibilities

| Member | Main area |
|---|---|
| Omar Hatem | Team leadership, backend authentication, marketplace, authorization, payments |
| Youssef Tawfik | Customer frontend, event planning, frontend integration |
| Mohamed Mostafa | Provider and administrator frontend, venue/service interfaces |
| Yasmin Abdelaziz | Event, booking, budgeting and guest-management backend |

## Architecture

React (Create React App), React Router, Express, TypeScript, PostgreSQL, Prisma, JWT authentication, Argon2 password hashing and Paymob. The frontend authenticates using HTTP-only cookies. Netlify proxies `/api/*` to Express on Vercel; Neon hosts PostgreSQL. Browser-only fixtures cannot be booked. Explicitly imported academic sample records are database-backed and intended only for sandbox demonstrations.

## Local installation

Install Node.js 24, npm and PostgreSQL 17. Clone the repository and check out the reviewed feature branch. On Windows, use PowerShell:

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

Register a customer and a provider through the application. An administrator approves the provider; the provider owns and manages their listings and packages. **Customers must never be able to turn themselves into administrators.** Use the authorized bootstrap script on the intended local database:

```powershell
cd backend
$env:GATHER_ADMIN_CONFIRM = "CREATE_NEW_ADMIN"
$env:GATHER_ADMIN_EMAIL = Read-Host "New administrator email"
$env:GATHER_ADMIN_PASSWORD = [System.Net.NetworkCredential]::new("", (Read-Host "New administrator password (16+ characters)" -AsSecureString)).Password
npm run admin:create
Remove-Item Env:GATHER_ADMIN_PASSWORD, Env:GATHER_ADMIN_EMAIL, Env:GATHER_ADMIN_CONFIRM
```

Use a new email and a strong password. If the email exists the script refuses to elevate the existing user. The admin can approve/suspend providers, moderate listings and reviews, and inspect bookings/reports; providers create listings.

To inspect row counts and user-role counts without changing the configured database: `cd backend; node scripts/inspect-database.cjs`. Confirm which database the command targets. No data is removed.

## Testing

Backend database tests require **two disposable localhost databases**: `gather_pr16_test` and `gather_event_builder_test`. Create both, use the same credentials, and apply every migration to each separately. Never run integration tests against Neon production. From the backend directory:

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
$env:REACT_APP_ENABLE_DEMO_LISTINGS = "true"
npm test -- --watchAll=false --runInBand
$env:REACT_APP_ENABLE_DEMO_LISTINGS = "false"
npm test -- --watchAll=false --runInBand --runTestsByPath src/services/eventWorkspaceApi.test.js src/pages/LiveWorkspace.test.js
npm run build
Remove-Item Env:CI, Env:REACT_APP_ENABLE_DEMO_LISTINGS
```

The first run also includes historical demonstration and legacy component tests; the second checks new live-only screens and backend contracts using mocks. Neither substitutes for real database acceptance testing.

## API and development guides

- [Backend API guides](backend/README.md)
- [Frontend guide](frontend/README.md)
- [Dependency audit notes](frontend/DEPENDENCY_SECURITY.md)

## Repository and workflow

`frontend/src` holds routes, components and API clients; `backend/src` holds route handlers, services, validators and tests; `backend/prisma` holds the schema and migration history; `.github/workflows` holds CI/CD. Create one feature branch per issue, commit individually, open a PR linked to the issue, run CI, and review the finished feature before merging into main. Do not rewrite history, delete existing branches/issues or edit applied migrations.


## Database-backed academic sample catalog

A newly migrated database is intentionally empty. For an authorized academic sandbox demonstration only, the backend command `npm run catalog:seed` imports the ten original illustrative venue records as PostgreSQL rows with real UUIDs, images and a dedicated approved sample provider. It requires a verified database target, `GATHER_SEED_CONFIRM=SEED_SAMPLE_CATALOG`, `GATHER_SEED_TARGET` (hostname plus database pathname), `GATHER_SEED_PROVIDER_EMAIL` (new dedicated provider address), `GATHER_SEED_PROVIDER_PASSWORD` (16+ characters), and `GATHER_CATALOG_IMAGE_ORIGIN` (the frontend HTTPS origin). Provide secrets through the process environment, not Git. Repeat runs preserve existing records and never reset the database or change existing account passwords. No sample data is created automatically on startup or in a public API request. Use actual provider-authored listings for a real production marketplace.
