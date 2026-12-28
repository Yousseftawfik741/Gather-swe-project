# Marketplace approval

A business account created through the partner registration endpoint starts in PENDING status. Existing approved providers keep their status. Customers and providers use the same registration page and sign-in page; provider registration still creates a separate provider profile. A pending, rejected or suspended provider can sign in to check their application but cannot create or manage marketplace listings.

All account types sign in at /login and are redirected by their authenticated role. Legacy sign-in URLs remain compatible. Server authorization still enforces the ADMIN role. There is no public administrator registration endpoint.

The admin dashboard includes provider applications, venues, services, venue packages and service packages. Listing queues can be filtered by PENDING, APPROVED and REJECTED. Rejecting a listing in the dashboard requires a reason. A decision writes a provider notification and the reason is displayed to the provider.

Every provider-created listing or package is submitted for approval. Editing listing details, event types, package content or venue images returns that listing or package to PENDING; its public visibility is removed until approved again. Active/inactive toggles never grant moderation approval. Availability schedule operations remain operational settings, not new listing submissions. Pending bundles may be prepared by their owners but are only publicly available once the venue and all included services and packages are approved and active.

The migration preserves existing listing visibility and does not delete bookings, accounts, reviews or packages. Existing restricted venues and services are backfilled as REJECTED. Trusted database-only fixture and import operations retain the previous APPROVED default; provider-facing API creation explicitly overrides that default to PENDING. Any future direct import intended for provider review must explicitly set approvalStatus=PENDING and isModerationActive=false. Do not give providers direct database access.

Existing admin status-only endpoints remain compatible with old clients. The updated dashboard sends explicit approval decisions and rejection reasons. When available, the listing updatedAt value is sent so reviewing an outdated listing version cannot silently approve a newer edit.

## Local verification

Use the existing isolated PostgreSQL test databases, never the shared Neon or production database, when running regression tests.

From backend, generate Prisma Client and apply the migration to each isolated test database using its local connection string. Then run:

```powershell
npm run typecheck
npm run build
npm test
```

From frontend, run:

```powershell
npm test -- --watchAll=false --runInBand --runTestsByPath src/pages/AdminDashboard.test.js src/components/Footer.test.js src/components/ProviderListingAssets.test.js src/pages/ProviderDashboard.test.js src/pages/ProviderPortal.test.js src/services/adminApi.test.js
npm run build
```

The new moderation integration test verifies new listings and both package types, provider denial of admin endpoints, queue filters, rejection reasons, publication, reapproval after editing and provider notifications.

## Deployment handoff

Apply migration 20261227000000_add_marketplace_approval using the authorized direct migration connection before deploying the updated backend. Confirm all migrations are applied; retain the pooled, least-privilege runtime connection for the application. Do not run database reset or development migration commands against production. Rotate any database credentials previously shared in screenshots or chat before publishing, and configure new credentials securely in the deployment environment.

Use the existing administrator provisioning command, npm run admin:create, only against the intended database. It requires GATHER_ADMIN_CONFIRM=CREATE_NEW_ADMIN, GATHER_ADMIN_EMAIL and GATHER_ADMIN_PASSWORD (at least 16 characters); GATHER_ADMIN_FIRST_NAME and GATHER_ADMIN_LAST_NAME are optional. Supply the password through a secure local prompt/environment variable, never commit it. The script refuses to elevate an existing account.

Keep the approved listing history and do not insert or delete demonstration data just to test production. Use isolated test data for moderation and booking scenarios.
