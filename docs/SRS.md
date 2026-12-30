# Software Requirements Specification: Gather

| | |
|---|---|
| Course | CSCI313 Software Engineering, Nile University |
| Team | Omar Hatem (leader), Yasmin Abdelaziz, Youssef Tawfik, Mohamed Mostafa |
| Describes | Application revision `e6366d0`, reviewed 29 December 2026 |
| Live website | https://gather-app-spain.politefield-af240def.spaincentral.azurecontainerapps.io |
| Last verified deployment | `2e67e6c`, [run 35](https://github.com/Yousseftawfik741/Gather-swe-project/actions/runs/52630587403), 30 December 2026. Tests, builds, container publish, deployment and the health check passed. The application code is the same as in `e6366d0`. Authenticated account access and reported booking/moderation checks passed; TC-38 remains partially verified. |

## 1. Introduction

### 1.1 Purpose

This document states what Gather must do, how well it must do it, and which parts are finished. It is written for the course staff, the team and future maintainers.

### 1.2 Scope

Gather is a web platform for planning events and booking venues and services in one place. Customers plan an event, book providers, pay a deposit or the full price, and manage budget, guests and seating. Providers publish venues and services and answer bookings. Administrators approve providers and listings.

Paymob is intended for sandbox demonstration payments. The active deployed Test Mode configuration must be independently confirmed before attempting live sandbox tests; no real payments were initiated.

### 1.3 Definitions

| Term | Meaning |
|---|---|
| Listing | A venue or a service published by a provider |
| Package | A priced offer that belongs to a venue or service |
| Selection | A venue or package chosen for an event before it is booked |
| Draft | An unfinished event that can be saved and resumed |
| Deposit | 25% of the booking price, paid first |
| Moderation | The administrator's decision to approve or reject a listing |

### 1.4 Related documents

- [UML diagrams](UML/README.md)
- [Test cases](testing/TEST_CASES.md)
- [Scrum records](scrum_meetings/README.md)
- [Marketplace approval](marketplace-approval.md)
- [Security notes](security/SECURITY-NOTES.md)

## 2. Overall description

### 2.1 Users

| User | What they do |
|---|---|
| Visitor | Browses occasions, venues, services and prices |
| Customer | Plans events, books, pays, manages guests, budget and seating |
| Provider | Manages a business profile, listings, packages, availability and bookings |
| Administrator | Approves providers and listings, manages accounts, oversees bookings and reviews |
| Guest | Answers an invitation through a private link, without an account |
| Paymob | External service that hosts checkout and reports the payment result |

### 2.2 System structure

| Layer | Technology |
|---|---|
| Frontend | React, JavaScript, React Router |
| Backend | Node.js, Express, TypeScript, Zod |
| Database | PostgreSQL 17 with Prisma: 36 models, 24 migrations |
| Hosting | Docker image on Azure Container Apps, Neon PostgreSQL |
| CI/CD | GitHub Actions |

The website and the API share one address. The website calls the API under `/api`.

### 2.3 Constraints and assumptions

- Prices use Egyptian pounds and are always taken from the server, never from the browser.
- A booking must be confirmed by its provider before it can be paid.
- Administrator accounts cannot be created from the website.
- Tests must use the two local test databases and never the production database.

## 3. Functional requirements

Status is based on the source code and automated tests at application commit `e6366d0`:

- **Done**: implemented in the applicable interfaces and API, with automated evidence; final live acceptance is recorded separately.
- **Partial**: some of the requirement is missing; the missing part is named.
- **API only**: the backend works, but the website has no page for it.
- **Not built**: only planned.

Summary: 44 Done, 4 Partial, 1 Not built, 3 API only.

#### Accounts and access

| ID | Requirement | Actor | Acceptance criteria | Status | Issues / PRs |
|---|---|---|---|---|---|
| FR-01 | Register customer account | Visitor | Unique email, valid fields, secure password; duplicate email rejected. | **Done** | #13, #3, #102; PRs #14, #21, #103 |
| FR-02 | Log in and terminate session | Customer / Provider / Admin | Valid credentials set authenticated cookie; inactive/invalid login fails; logout clears cookie. | **Done** | PRs #21, #30, #32, #103, #107 |
| FR-03 | Retrieve current account | Authenticated user | Return public account information only; unauthorized/inactive request rejected. | **Done** | PRs #30, #101, #103 |
| FR-04 | Role-based access control | System / Admin | Customer, provider and admin operations enforce role and resource ownership on server. | **Done** | PRs #21, #30, #66 |
| FR-05 | Customer account interface | Customer | Show authenticated name/email/role and customer navigation. | **Done** | PRs #101, #103 |

#### Marketplace discovery

| ID | Requirement | Actor | Acceptance criteria | Status | Issues / PRs |
|---|---|---|---|---|---|
| FR-06 | Homepage and occasion discovery | Visitor | Responsive navigation; weddings, birthdays, celebrations, corporate and live entertainment are reachable. | **Done** | #1, #33, #63, #67, #69 |
| FR-07 | Venue search and filters | Visitor / Customer | Filter city, event type, capacity, price and venue type; support pagination. | **Done** | #37, #44; PRs #39, #75 |
| FR-08 | Venue details and media | Visitor / Customer | Show approved active venue, details, gallery, capacity and pricing; unavailable listings hidden. | **Done**. The venue page has three loaded hero slides with observed CSS fade transitions. The unfinished venue-list map button was removed in PR #114; a full map and video preview are not verified | #45; PRs #22, #85 |
| FR-09 | Service category discovery | Visitor / Customer | Browse service categories and event compatibility; details have consistent identifiers. | **Done**. The image catalog maps 89 distinct service photos across 30 occasion/category pairs; browser samples on all five occasions showed variety | #34, #46, #53; PRs #54, #95 |
| FR-10 | Service packages and pricing | Visitor / Customer | Show active service packages with prices and durations; unavailable/inactive targets blocked. | **Done** | #47, #76; PRs #78, #95 |
| FR-11 | Venue packages and included services | Customer / Provider | Package belongs to venue; included service packages reflected in selection and availability. | **Done** | PRs #83, #88 |
| FR-12 | Favorite venue or service | Customer | Add/remove/list only own favorites; no duplicate or dual-target entry. | **Done** | #64; PRs #66, #87, #95 |
| FR-13 | Booking-based reviews and ratings | Customer | Eligible completed booking required; one review per booking; aggregate rating updates. | **Done**. Booking completion and customer review interfaces are merged in PR #114; Yasmin’s backend completion and review retrieval are merged in `13a88b8`. Local integration and frontend tests passed; live journey pending | #64; PRs #66, #87, #95, #114; `13a88b8` |

#### Provider and administration

| ID | Requirement | Actor | Acceptance criteria | Status | Issues / PRs |
|---|---|---|---|---|---|
| FR-14 | Provider application and approval | Provider / Admin | A business applies through partner registration and starts as PENDING; an administrator approves, rejects or suspends it; an unapproved provider cannot publish. | **Done** | #31, #48; PRs #36, #95 |
| FR-15 | Provider business profile | Provider | Retrieve/update own profile; never change another provider’s data. | **Done** | #31, #49; PR #36, #104 |
| FR-16 | Venue management | Approved provider | Create/update/deactivate own venue and manage images; new or edited listings return to PENDING until an administrator approves them. | **Done** | #37, #49; PR #39, #104 |
| FR-17 | Independent service management | Approved provider | Create/update/deactivate own services and packages; new or edited ones need administrator approval. | **Done** | #49, #76; PR #78, #104 |
| FR-18 | Availability and exceptions | Approved provider | Manage weekly windows and dated exceptions in chosen timezone; reject overlaps/invalid intervals. | **Done** | #56, #49; PRs #57, #78, #104 |
| FR-19 | Provider dashboard and bookings | Approved provider | Review own bookings and respond; no access to other providers. | **Done** | #49; PRs #23, #36, #104 |
| FR-20 | Administration and moderation | Admin | List/filter accounts and bookings; approve providers, listings and packages; a rejection needs a reason; handle reported reviews; administrators cannot be deactivated. | **Done** | #50, #64; PR #66, #104 |
| FR-21 | Provider portfolio/media and extra category coverage | Provider | Dedicated media and sound/lighting workflow available and full service support validated. | **Partial**. Sound and lighting category and venue images work; services have no own image gallery | #49; PR #95 |

#### Event planning

| ID | Requirement | Actor | Acceptance criteria | Status | Issues / PRs |
|---|---|---|---|---|---|
| FR-22 | Create, read, update and delete event | Customer | Validated type, dates and time zone; only the event owner has access. | **Done**. Deleting an event is available in the API only | #4, #68; PR #17 |
| FR-23 | Save and resume partial draft | Customer | Persist partial values; owner-only access; completion idempotent; historical linkage retained. | **Done** | #26, #62, #68; PR #27 |
| FR-24 | External venue planning | Customer | Optional external venue fields and independent service booking without marketplace venue. | **Done** | #29; PR #55 |
| FR-25 | Six-step event builder | Customer | Capture details, venue, services, budget, guests and review; navigation/resume and validation. | **Done** | #38, #62, #68; PRs #61, #83, #88 |
| FR-26 | Selections and review | Customer | Compatible venue/service/packages, current prices and validity; selection can be superseded. | **Done** | #38, #68; PR #83 |
| FR-27 | Atomic booking submission | Customer | Create linked bookings from valid selections or roll back on failure; avoid duplicate submission. | **Done** | PR #83 |
| FR-28 | Event dashboard and My Events | Customer | Show only the owner's events and drafts, loaded from the server. | **Done** | #62, #68, #89; PRs #61, #90 |
| FR-29 | Event collaboration and invitations | Event owner / Member | Membership, invitation history and permission checks; accept/decline authorized invitations. | **Not built**. Only the database tables exist (EventMember, EventInvitationHistory); no endpoint uses them | Schema: EventMember, EventInvitationHistory |

#### Bookings

| ID | Requirement | Actor | Acceptance criteria | Status | Issues / PRs |
|---|---|---|---|---|---|
| FR-30 | Request venue or service booking | Customer | Valid date, owner/target, active approved provider, availability and immutable price snapshot. | **Done** | PRs #23, #83, #85, #95 |
| FR-31 | Accept or reject booking | Provider | Only provider of target may respond; valid booking lifecycle transitions. | **Done** | PR #23; #49 |
| FR-32 | Prevent availability conflicts | System | Check applicable windows/exceptions and concurrent conflicts; snapshot service duration. | **Done** | PRs #57, #78, #83 |
| FR-33 | Cancel or request changes | Customer / Provider | Track cancellation/change request, policy snapshot and valid status transitions; preserve record. | **Partial**. Cancellation request and provider decision work; change requests are database tables only | PRs #23, #41, #83 |
| FR-34 | Rebook superseded selection | Customer | Keep previous selection history; validate new availability; link new booking. | **API only**. No rebook button in the website | PR #83 |

#### Payments

| ID | Requirement | Actor | Acceptance criteria | Status | Issues / PRs |
|---|---|---|---|---|---|
| FR-35 | Initiate 25% deposit | Customer | Confirmed owned booking; 25% in exact minor units; cannot pay deposit twice. | **Done** | #42; PRs #43, #86, #106 |
| FR-36 | Pay full price or unpaid balance | Customer | FULL means remaining unpaid amount after deposit; total never exceeds snapshot. | **Done** | PR #86, #106 |
| FR-37 | Hosted checkout and signed callback | Customer / Paymob | Return checkout URL; verify HMAC, integration, amount, currency and order; only trusted callback updates status. | **Done** | PRs #43, #86, #106 |
| FR-38 | Payment history and status | Customer | Return owned booking payments, paid and remaining totals; reject unauthorized view. | **Done** | PR #86, #106 |
| FR-39 | Concurrency and uncertainty handling | System | One pending payment; duplicate callbacks idempotent; uncertain gateway outcome prevents second charge. | **Done** for automated safeguards. Expired checkout recovery is an operator-verified workflow, not automatic; live sandbox recovery remains unverified | PR #86 |

#### Budget and expenses

| ID | Requirement | Actor | Acceptance criteria | Status | Issues / PRs |
|---|---|---|---|---|---|
| FR-40 | Set event budget | Customer | Valid planned decimal budget, currency and owner-only updates. | **Done** | #52, #81; PRs #82, #83 |
| FR-41 | Manage planned/actual expenses | Customer | Create, list, update/void allowed expense values; preserve financial history. | **Done** | PRs #82, #83 |
| FR-42 | Record expense payments, refunds and adjustments | Customer | Idempotent records, validated amounts and audit trail; separate from gateway booking payment. | **API only**. The website records and voids expenses, not their payments, refunds or adjustments | PR #83 |
| FR-43 | Budget summary and event export | Customer | Display financial totals and planning summary; export accurate permitted fields. | **Done** | PRs #82, #83, #90 |

#### Guests, checklist and seating

| ID | Requirement | Actor | Acceptance criteria | Status | Issues / PRs |
|---|---|---|---|---|---|
| FR-44 | Manage guest lists and groups | Event owner / authorized member | Create/edit/archive guest and groups; preserve ownership boundaries and records. | **Done** | #77; PRs #80, #83 |
| FR-45 | Issue invitation and public RSVP | Event owner / Guest | Expiring/revocable token; guest responds without accessing other event data; no raw credential exposure. | **Done** | #91; PRs #83, #92 |
| FR-46 | QR check-in and attendance | Authorized event user | Validate the QR token and its event; prevent duplicate check-ins; early arrivals are allowed. | **Done**. The attendance token is typed or pasted; the live page has no camera scanner | #91; PRs #83, #92 |
| FR-47 | CSV import/export | Event owner / member | Validate structured bounded import; export permitted fields and neutralize spreadsheet formula injection. | **API only**. No CSV import/export button in the live website | PR #83 |
| FR-48 | Checklist and progress | Customer | Create/update/complete/archive ordered tasks; dashboard reflects progress. | **Done** | #89; PRs #83, #90 |
| FR-49 | Seating and invitation design exports | Customer | Create tables, assign guests within capacity and save the plan; export invitation designs. | **Partial**. Seating plan is saved on the server; designed invitation export is not reachable in the live pages | #93; PR #94 |

#### Notifications, integration and release

| ID | Requirement | Actor | Acceptance criteria | Status | Issues / PRs |
|---|---|---|---|---|---|
| FR-50 | Booking and user notifications | Authenticated user | List own notifications, mark them read, and create them on booking and moderation decisions. | **Done**. Providers and administrators have a notification view; Youssef’s customer notifications page is merged in `13a88b8`, with the targeted frontend test passing | PRs #24, #25; `13a88b8` |
| FR-51 | Integrated customer/provider workflows | All | Complete real API-driven browser journeys for discovery, booking, payment, provider and guest actions. | **Partial**. Pages use the real API; TC-38 records successful authenticated access and reported booking, notification, scheduling and listing-rejection checks. Remaining payment and other live acceptance steps are not yet verified | #51, #68, #49, #50 |
| FR-52 | Deployment and health | Operator | Public HTTPS frontend and API; managed PostgreSQL; /api/health reachable; migration and smoke checks green. | **Done**. Azure Container App last updated and checked at `2e67e6c` ([run 35](https://github.com/Yousseftawfik741/Gather-swe-project/actions/runs/52630587403)). | #51 |

## 4. External interfaces

| Interface | Description |
|---|---|
| Website | Responsive pages for visitors, customers, providers and administrators |
| REST API | JSON over HTTPS under `/api`; see [docs/api](api/) |
| Session | `HttpOnly` cookie, valid for 15 minutes |
| Paymob | Hosted checkout page and a signed callback to `/api/payments/paymob/webhook` |
| Health check | `GET /api/health` |

## 5. Non-functional requirements

| ID | Category | Requirement | Acceptance criterion | Status |
|---|---|---|---|---|
| NFR-01 | Security | Authentication and secret handling | Hash passwords using Argon2; signed JWT in HttpOnly cookie; set secure production policy; no credentials in repo or logs. | Done: Argon2id, 15-minute JWT in an HttpOnly cookie, secrets kept in environment variables |
| NFR-02 | Security | Authorization and tenant isolation | Check role and ownership at each protected resource; deny cross-account access. | Done: covered by automated tests |
| NFR-03 | Security | Input validation / transport | Validate request bodies, queries and IDs; CORS allowlist, Helmet, HTTPS; test rate limits and abuse. | Done: Zod validation, CORS allowlist, Helmet, HTTPS, rate limits (10 logins / 15 min, 5 registrations / hour) |
| NFR-04 | Security | Payment authenticity | Require HMAC verification and matching signed data; no raw card data in Gather; replay safe. | Done in automated payment authenticity tests; deployed sandbox acceptance is not yet verified |
| NFR-05 | Privacy | Limit guest and account exposure | Minimize PII, redact credential errors, limit invitation data, restrict exports. | Done: guest contacts and tokens are hidden from public responses and exports |
| NFR-06 | Reliability | Atomicity and financial integrity | Transactions, database constraints, unique payment/review keys, immutable snapshots; no overpayment. | Done: covered by automated tests |
| NFR-07 | Reliability | Recovery and availability | Use managed database backups, restore rehearsal, health monitoring and documented rollback. | Partial: hosted database and health check exist, and the README explains how to undo a deployment; a restore rehearsal is not recorded |
| NFR-08 | Performance | Interactive responsiveness | Proposed target: p95 API reads ≤500 ms and writes ≤1 s under 20 concurrent users, excluding Paymob/network waits. Benchmark before accepting. | Not measured |
| NFR-09 | Performance | Pagination and bounded data | Paginate marketplace, admin and notification lists; limit guest import size; avoid unbounded results. | Done: lists are paginated and guest import is limited to 500 rows; no load test |
| NFR-10 | Usability | Consistent responsive experience | Navigation and forms work at mobile/tablet/desktop widths; clear error, empty and loading states. | Partial: responsive pages exist; a final check on phone, tablet and desktop is not recorded |
| NFR-11 | Accessibility | Keyboard and assistive support | Proposed WCAG 2.2 AA target: accessible labels, focus order, contrast, keyboard controls and error feedback. | Partial: labels and keyboard states are tested; no full accessibility audit |
| NFR-12 | Maintainability | Modular code and shared contracts | React services/components; Express routers/controllers/services; Prisma shared schema; types and lint/test. | Done |
| NFR-13 | Maintainability | Version control and traceability | Issue/PR links, reviewed branch merges, non-destructive history, milestone grouping and test evidence. | Done: issues, pull requests and two milestones |
| NFR-14 | Portability | Reproducible environment | Node and PostgreSQL versions documented; npm ci, Prisma migrate/generate and builds reproduce from lockfiles. | Done: `npm ci`, migrations, tests and builds run on clean GitHub machines |
| NFR-15 | Compatibility | Browser and API interoperability | Support current modern browsers; stable JSON APIs; verify same-origin production cookie behavior. | Not measured: no recorded cross-browser test |
| NFR-16 | Testability | Regression and deployment gates | Unit/integration tests, isolated database, CI checks, smoke and E2E acceptance; preserve evidence. | Done: frontend and backend tests run on every push and pull request |
| NFR-17 | Security | Dependency risk | At release, no unresolved critical/high findings; moderate findings reviewed and approved, no forced breaking upgrade. | Not met: the audit of 30 December 2026 found 0 critical and 6 high findings (2 backend, 4 frontend) in Prisma and frontend build dependencies. No forced upgrade was made; see docs/security/DEPENDENCY_SECURITY.md |
| NFR-18 | Observability | Operational troubleshooting | Health route, redacted logs, transaction identifiers/status, migration logs, failure notifications. | Partial: health route and redacted errors exist; no automatic failure alerts recorded |

## 6. Dependability and security specification

Likelihood and impact are the team's estimates: Low, Medium or High.

| ID | Risk | Likelihood | Impact | Protection in Gather | Tests |
|---|---|---|---|---|---|
| R-01 | Someone guesses a password | Medium | High | Argon2id hashing and login rate limit | TC-39, TC-40. The login limit has no backend test yet |
| R-02 | A user opens another user's data | Medium | High | Role and ownership checks on the server | TC-05, TC-43, TC-52 |
| R-03 | Two customers book the same time | Medium | High | Conflict check inside a database transaction | TC-09, TC-14 |
| R-04 | A payment is charged twice | Medium | High | One pending payment per booking; duplicate callbacks ignored | TC-55, TC-57 |
| R-05 | A fake payment confirmation is sent | Low | High | HMAC signature, amount, currency and order are checked | TC-56, TC-58 |
| R-06 | A false or unsuitable listing appears | Medium | Medium | Administrator approval before publishing and after editing | TC-46, TC-47 |
| R-07 | Guest contacts or invitation links leak | Medium | High | Only a digest of the token is stored; links expire and can be revoked | TC-27, TC-31, TC-33 |
| R-08 | A new version breaks the website | Medium | High | Tests and builds on every push and pull request | CI pipeline |
| R-09 | The database is lost or unavailable | Low | High | Managed database | Restore rehearsal still needed |

## 7. Main use cases

### UC-1: Book and pay for a venue

| | |
|---|---|
| Actor | Customer; Provider; Paymob |
| Before | The customer is signed in and has an event; the venue is approved and active |
| Main steps | 1. The customer selects a venue and time. 2. The system checks availability and price. 3. The provider confirms. 4. The customer pays a 25% deposit or the full price in Paymob. 5. Paymob sends a signed result. 6. The payment is marked as succeeded. |
| Alternatives | Time already taken: no booking is made. Provider rejects: the customer is notified. Payment fails: the booking stays confirmed and unpaid. |
| After | The booking, payment and notifications are saved |

### UC-2: Publish a listing

| | |
|---|---|
| Actor | Provider; Administrator |
| Before | The provider account is approved |
| Main steps | 1. The provider creates a listing. 2. It is saved as pending. 3. The administrator reviews it. 4. After approval it appears in the marketplace. |
| Alternatives | Rejected: the provider sees the reason. Edited later: it returns to pending. |
| After | The provider is notified of the decision |

### UC-3: Invite a guest and record attendance

| | |
|---|---|
| Actor | Customer; Guest |
| Before | The event is no longer a draft and the guest is on the list |
| Main steps | 1. The customer issues an invitation link. 2. The guest accepts or declines. 3. The customer issues a QR pass to an accepted guest. 4. The pass is checked at the event. |
| Alternatives | Expired, revoked or wrong-event pass: rejected. Second check-in: no duplicate record. |
| After | RSVP and attendance statistics are updated |

## 8. Known limits

1. Booking completion and customer reviews are implemented and locally tested; the final live journey still needs verification. (FR-13).
2. Event collaborators and change requests exist only as database tables (FR-29, FR-33).
3. Rebooking, expense payments and guest CSV files have an API but no page (FR-34, FR-42, FR-47).
4. The unfinished venue-list map button was removed; full map/video preview is not verified.
5. There is no password reset or email verification.

## 9. Verification

Requirements are traced to the cases in [TEST_CASES.md](testing/TEST_CASES.md). The automated tests run in GitHub Actions on every push and pull request. See [final release verification](testing/FINAL_RELEASE_VERIFICATION.md) for actual automated, public-browser and authenticated acceptance results, remaining checks and limitations.
