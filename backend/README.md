# Gather Backend

Backend REST API for the Gather project, built with Express, TypeScript, PostgreSQL, and Prisma ORM.

## Requirements

- Node.js 24.x
- npm
- PostgreSQL 17

## Installation

Navigate to the backend directory:

```bash
cd backend
```

Install dependencies:

```bash
npm install
```

## Database Setup

1. Install and start PostgreSQL.
2. Create a local PostgreSQL database named `gather_dev`.
3. Copy `.env.example` to `.env`.
4. Update `DATABASE_URL` with your own PostgreSQL credentials.

Example:

```env
PORT=5000
CLIENT_URL=http://localhost:3000
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/gather_dev?schema=public"
```

**Important:** Never commit `.env` or share database credentials.

## Prisma Setup

Generate Prisma Client:

```bash
npx prisma generate --config prisma7.config.ts
```

The Prisma schema is located at:

```text
prisma/schema.prisma
```

Prisma configuration is located at:

```text
prisma7.config.ts
```

The generated Prisma Client is placed in:

```text
src/generated/prisma/
```

Check database migration status:

```bash
npx prisma migrate status --config prisma7.config.ts
```

Database migrations must be reviewed and coordinated with the backend team before being applied.

## Running the Backend

Start the development server:

```bash
npm run dev
```

The backend runs on:

```text
http://localhost:5000
```

Health check:

```text
GET http://localhost:5000/api/health
```

The server connects to PostgreSQL before starting Express and disconnects Prisma during graceful shutdown.

## API Documentation

| Documentation | Description |
|---|---|
| [Events API](../docs/api/EVENTS_API.md) | Event creation, retrieval, updating, deletion and external venue information |
| [Event Draft API](../docs/api/EVENT_DRAFT_API.md) | Partial event planning, draft persistence and transactional completion |
| [Booking API](../docs/api/BOOKING_API.md) | Venue bookings, independent service bookings, provider decisions and cancellations |

## External Venue Support

External venue support allows customers to organize events at venues that are not registered in the Gather marketplace.

Events and event drafts support the following optional fields:

- externalVenueName
- externalVenueAddress
- externalVenueCity

External venue information is transferred to the Event record during successful draft completion.

Customers can request independent marketplace service package bookings for events with external venues or events without a specified venue.

External venue information does not create a marketplace Venue record, reserve a venue or automatically create a booking.

Existing event ownership, booking validation and scheduling conflict restrictions remain applicable.

The existing Booking API request structure remains unchanged.

For request examples and validation rules, see the API documentation.

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start development server |
| `npm run build` | Compile TypeScript |
| `npm run start` | Start production build |
| `npm run typecheck` | Check TypeScript types |
| `npm test` | Run the backend test suite |
| `npx prisma generate --config prisma7.config.ts` | Generate Prisma Client |
| `npx prisma migrate status --config prisma7.config.ts` | Check database migration status |
| `npm audit` | Check dependency vulnerabilities |

## Testing

TypeScript verification:

```bash
npm run typecheck
```

Production compilation:

```bash
npm run build
```

Complete backend test suite:

```bash
npm test
```

External venue integration tests:

```bash
node --import tsx --test src/tests/external-venue.integration.test.ts
```

Database-dependent tests must use the dedicated local PostgreSQL test database named `gather_pr16_test`.

Before running database-dependent tests, verify that the configured database connection points to the isolated test database.

Never execute database-dependent tests against development databases containing important data or production databases.

Required database migrations must be reviewed and applied to the isolated test database before integration testing.

## External Venue Verification

- External venue schema changes: Implemented.
- Event validation and persistence changes: Implemented.
- External venue transfer during draft completion: Implemented.
- External venue integration tests: 13 passed, 0 failed.
- TypeScript verification: Passed.
- Production compilation: Passed.
- Database migration: Applied to the isolated test database.
- External venue integration test execution: Passed (13/13).
- Full backend regression testing: Passed (646/646, 27 suites).

External venue runtime verification has now passed on the isolated test database.

## Database Schema Coordination

The Prisma schema and migrations are shared across the backend team.

Coordinate model changes and migrations with the relevant developers before applying database changes.

Do not independently introduce conflicting Event or Booking models or migrations.

Database migrations should only be created after the shared schema has been agreed upon.

Keep unrelated database changes separate from feature-specific migrations.

Do not modify historical migrations or reset shared databases to resolve migration inconsistencies.

## Security

- Never commit `.env` files.
- Never commit database passwords or credentials.
- Use `.env.example` as the shared configuration template.
- Keep generated Prisma Client and compiled output out of Git.
- Use an isolated database for integration testing.
- Enforce authentication and resource ownership.
- Validate client input before database operations.
- Review dependency vulnerabilities before production deployment.

## Final External Venue Verification (Issue #29)

- Migration `20261213160821_add_external_venue_to_event`: Applied to local `gather_pr16_test` after review.
- Migration status: 11/11 applied at the time of verification.
- All three new Event columns verified as nullable text columns.
- External Venue integration: 13/13 passed.
- Booking integration and validation: Passed.
- Payment initiation: 7 scenarios passed using simulated responses.
- Payment webhook: 15/15 passed; Paymob HMAC: 7/7 passed.
- Full backend regression: 646/646 test-runner tests passed, 27 suites, zero failures, skips or cancellations.
- TypeScript typecheck and production build: Passed.
- npm audit: 0 reported vulnerabilities.

The successful regression run used a fetch guard allowing local HTTP requests and blocking unexpected external fetch destinations by default. Payment tests used their own mocks. Live Paymob transactions were not verified.

The existing PostgreSQL driver deprecation warning remains. Four pre-existing foreign-key differences were intentionally excluded from this migration; existing constraints were verified as preserved. Production deployment has not been verified by these local tests.
