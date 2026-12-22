# Gather

## Overview

Gather is an event planning and booking platform, built collaboratively using Agile and GitHub.

**Live app: [gather-swe-project.netlify.app](https://gather-swe-project.netlify.app)**

## Contents

- [Overview](#overview)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Testing](#testing)
- [Project structure](#project-structure)
- [More documentation](#more-documentation)
- [Contributing](#contributing)

## Features

- Browse occasions: weddings, birthdays, celebrations, corporate events and live entertainment
- Discover venues and service providers, with favorites and reviews
- Build events step by step, with saved drafts and external (non-marketplace) venues
- Book venues and service packages, with availability management and Paymob payments
- Manage guests, QR invitations and check-ins, checklists, budgets and expenses
- Notifications and admin moderation

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, React Router 7, Create React App |
| Backend | Node.js, Express 4, TypeScript, Zod |
| Database | PostgreSQL, Prisma 7 |
| Security | JWT, Argon2, Helmet, CORS |

## Getting started

### Requirements

- Node.js 24.x for the backend (frontend CI uses Node 22)
- npm
- PostgreSQL 17

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Create a local database named `gather_dev`, then edit `.env`:

| Variable | Purpose |
|---|---|
| `PORT` | API port (5000) |
| `CLIENT_URL` | Frontend origin allowed by CORS (`http://localhost:3000`) |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Random secret, at least 32 characters |
| `PAYMOB_*` | Paymob credentials, webhook HMAC secret and callback URLs, needed for payments |

Generate the Prisma client, apply migrations to your **own local** database and start the server:

```bash
npx prisma generate --config prisma7.config.ts
npx prisma migrate deploy --config prisma7.config.ts
npm run dev
```

The API runs at `http://localhost:5000`. Health check: `GET /api/health`.

### 2. Frontend

In a second terminal:

```bash
cd frontend
npm install
npm start
```

The app runs at `http://localhost:3000` and calls `http://localhost:5000/api` by default. Set `REACT_APP_API_URL` to override this.

## Testing

```bash
# Backend
cd backend
npm run typecheck
npm test

# Frontend
cd frontend
npm test -- --watchAll=false
```

> **Warning:** database-dependent backend tests must run against the isolated `gather_pr16_test` database. Check `DATABASE_URL` before running `npm test`.

GitHub Actions runs the frontend tests and build on pull requests to `main`.

## Project structure

```text
backend/
  prisma/          Schema and migrations
  src/             Routes, controllers, services, validators, tests
frontend/
  src/             Components, services, routing, utilities
.github/workflows/ CI
Deployed with GitHub Actions
```

## More documentation

- [Backend guide](backend/README.md)
- [Frontend notes](frontend/README.md)

## Contributing

- Coordinate schema changes and migrations with the backend team.
- Don't edit historical migrations or reset shared databases.
- Never commit `.env` files or credentials.
