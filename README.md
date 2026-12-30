
# Gather — Event Planning & Booking Platform

Gather is a full-stack event planning and booking platform that connects customers, venue owners, service providers and administrators through a unified marketplace.

## Live Website

[Open Gather](https://gather-app-spain.politefield-af240def.spaincentral.azurecontainerapps.io)

## Project Features

### Customer
- Customer registration and authentication
- Venue and service discovery
- Occasion-based search and filtering
- Event planning and management
- Venue and service bookings
- Budget and expense tracking
- Guest management and invitations
- RSVP management and QR check-in
- Seating plan management
- Favorites, reviews and notifications
- Paymob sandbox payment integration

### Provider
- Independent provider registration
- Administrator approval workflow
- Provider dashboard
- Venue and service management
- Package management
- Availability scheduling
- Booking management
- Notifications and business profiles
- Temporary customer planning preview (no event creation or booking)

### Administrator
- Dedicated administrator authentication
- User management
- Provider approval and moderation
- Marketplace listing and package approval
- Account activation and deactivation
- Review moderation
- Booking and platform oversight
- Temporary customer planning preview (no access to private customer event workspaces)

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, JavaScript, React Router |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL 17 |
| ORM | Prisma |
| Authentication | JWT, HTTP-only cookies |
| Password Hashing | Argon2id |
| Validation | Zod |
| Security | Helmet, CORS, role-based authorization, rate limiting |
| Payments | Paymob Sandbox |
| Testing | Jest, React Testing Library, Supertest, Node.js Test Runner |
| Containerization | Docker |
| Hosting | Azure Container Apps |
| Container Registry | Azure Container Registry |
| Production Database | Neon PostgreSQL |
| CI/CD | GitHub Actions |

## System Architecture

```text
Customer / Provider / Administrator / Guest
                 |
               HTTPS
                 |
         Azure Container Apps
                 |
      React Frontend + Express API ------- Paymob (payments)
                 |
             Prisma ORM
                 |
          Neon PostgreSQL
```

The production frontend and backend are served from the same origin. The frontend communicates with the backend through the `/api` path. Guests open their invitation with a private link and do not need an account. Paymob shows the payment page and reports the result to the API in a signed message.

## Marketplace Approval Workflow

1. A provider registers an independent business account.
2. The provider account remains pending until administrator approval.
3. An approved provider can create venues, services and packages.
4. New listings and packages require administrator approval.
5. Approved and active listings become publicly visible.
6. Relevant listing modifications require renewed approval.

See [Marketplace Approval Documentation](docs/marketplace-approval.md).

## Local Installation

### Prerequisites

- Node.js 24 for backend development
- Node.js 22 or a compatible version for frontend development
- npm
- PostgreSQL 17
- Git

### Clone the Repository

```bash
git clone https://github.com/Yousseftawfik741/Gather-swe-project.git
cd Gather-swe-project
```

### Backend Setup

```bash
cd backend
npm ci
```

Create a local PostgreSQL database named `gather_dev`.

Copy `backend/.env.example` to `backend/.env` and configure the required environment variables.

```env
PORT=5000
CLIENT_URL=http://localhost:3000
JWT_SECRET=YOUR_SECURE_RANDOM_SECRET
DATABASE_URL=YOUR_LOCAL_POSTGRESQL_CONNECTION
```

The JWT secret must contain at least 32 characters.

Generate the Prisma Client and apply migrations:

```bash
npx prisma generate --config prisma7.config.ts
npx prisma migrate deploy --config prisma7.config.ts
npm run dev
```

### Frontend Setup

Open another terminal:

```bash
cd frontend
npm ci
npm start
```

- Frontend: http://localhost:3000
- Backend: http://localhost:5000
- Health check: http://localhost:5000/api/health

## Authentication and Security

Gather separates customer, provider and administrator authentication.

- Passwords are hashed using Argon2id.
- Authentication tokens are stored in HTTP-only cookies.
- Production cookies use secure HTTPS transport.
- Protected backend routes enforce authentication and authorization.
- Administrator accounts are provisioned through authorized backend procedures.
- Public registration cannot create administrator accounts.
- Environment credentials are not committed to the repository.
- Administrative deactivation preserves historical records.

All account types sign in through /login and are routed according to the authenticated account role. Public registration offers Customer and Provider only; providers require administrator approval. Administrator provisioning instructions are available in the backend documentation; administrator registration is never public.

## Testing

### Backend

Backend integration tests require two isolated local PostgreSQL databases:

- `gather_pr16_test`
- `gather_event_builder_test`

Configure `TEST_DATABASE_URL` and `BUILDER_TEST_DATABASE_URL` with the corresponding local database connections and apply all migrations before testing.

```bash
cd backend
npm run typecheck
npm run build
npm test
```

Never run integration tests against the production database.

### Frontend

```bash
cd frontend
npm test -- --watchAll=false --runInBand
npm run build
```

## Deployment and CI/CD

Gather is publicly deployed using Azure Container Apps in Spain Central, with Azure Container Registry and Neon PostgreSQL.

GitHub Actions performs frontend regression testing, backend regression testing and production build verification.

Production publishing and deployment are initiated through the authorized workflow rather than automatically releasing every commit.

Pushing a version tag such as `v1.0.0` runs the same tests and then publishes the built application on the [Releases page](https://github.com/Yousseftawfik741/Gather-swe-project/releases).

[GitHub Actions](https://github.com/Yousseftawfik741/Gather-swe-project/actions)

### Deploy to the Live Website

1. Open **Actions**, choose **Gather CI/CD** and press **Run workflow**.
2. Choose `main`, tick the deploy option and start the run.
3. Wait until `frontend`, `backend` and `publish` are green. The last step checks the live website.

### Database Changes

The deployment updates the production database before the new version starts. This needs a secret named `PRODUCTION_DATABASE_URL` in the `production` environment on GitHub, holding the direct (not pooled) database connection.

Without the secret, a deployment works only when there are no new migrations. If there are, it stops before changing the live website.

### Undo a Deployment

1. Revert the change in a new pull request and merge it.
2. Deploy `main` again with the steps above.

This does not undo a database change. Keep the old migration files and add a new migration instead.

## Project Structure

```text
Gather-swe-project/
├── frontend/
│   ├── public/
│   └── src/
├── backend/
│   ├── prisma/
│   ├── scripts/
│   └── src/
├── docs/
├── .github/
│   └── workflows/
├── Dockerfile
└── README.md
```

## Team Members

| Member | Responsibilities |
|---|---|
| Omar Hatem | Team leadership, backend authentication, marketplace APIs, security, administrator management and final integration |
| Youssef Tawfik | Frontend development, event discovery, service marketplace, deployment and infrastructure |
| Mohamed Mostafa | Frontend development, venue marketplace, venue details and frontend regression testing |
| Yasmin Abdelaziz | Backend event management, bookings, budgeting, guest management and backend regression testing |

## Project Management and Documentation

- [GitHub Project Board](https://github.com/users/Yousseftawfik741/projects/1)
- [Project Milestones](https://github.com/Yousseftawfik741/Gather-swe-project/milestones)
- [Software Requirements Specification](docs/SRS.md)
- [UML Diagrams](docs/UML/README.md)
- [Test Cases](docs/testing/TEST_CASES.md)
- [Final Release Verification](docs/testing/FINAL_RELEASE_VERIFICATION.md)
- [Scrum Records](docs/scrum_meetings/README.md)
- Milestones: [Phase 1](docs/milestones/phase-1.md), [Phase 2](docs/milestones/phase-2.md)
- [Backend Documentation](backend/README.md)
- [Frontend Documentation](frontend/README.md)
- [API Documentation](docs/api/README.md)
- [Security Notes](docs/security/SECURITY-NOTES.md)
- [Dependency Security](docs/security/DEPENDENCY_SECURITY.md)

## Project Status

- Backend implementation: Complete
- Frontend implementation: Complete
- Automated regression testing: Passed
- Production deployment: Complete
- Marketplace data preparation: Complete
- Live acceptance testing: Partly complete. The remaining steps are in [TC-38](docs/testing/TEST_CASES.md#3-manual-end-to-end-test-tc-38)
- Final submission: Not yet confirmed

Gather was developed as a university Software Engineering team project.

## Illustrative marketplace photographs

The twenty fictional venue photos in `frontend/public/images/demo-venues` are AI-generated illustrations for the academic demonstration, not photographs of real businesses. Service cards use category illustrations from the project's existing assets. After deploying the application, an authorized administrator can preview and link the twenty venue photos with `node backend/scripts/link-demo-venue-images.cjs` using the verified production database connection. Set `GATHER_IMAGE_CONFIRM=LINK_20_ILLUSTRATIVE_IMAGES` only after reviewing the preview. Existing venue photos and moderation statuses are preserved. No listing, package, or booking is created by this script.

Run `node backend/scripts/verify-live-marketplace.cjs` after linking the venue photos to verify the live website routes, public marketplace entries and packages, occasion filters, images, and anonymous administrator protection.
