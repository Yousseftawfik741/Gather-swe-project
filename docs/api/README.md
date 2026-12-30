# API reference: Gather

All addresses return JSON over HTTPS, except guest list exports, which return CSV. Protected addresses need the session cookie. "Owner" is the customer who owns the event or the provider who owns the listing. The health check is `GET /api/health`.

This page lists the main addresses. They were checked against the route files at commit `e6366d0`.

## Detailed pages

| Page | Content |
|---|---|
| [Venues](VENUE_API.md) | Venue requests and responses |
| [Events](EVENTS_API.md) | Event requests and responses |
| [Event drafts](EVENT_DRAFT_API.md) | Saving and completing drafts |
| [Event builder](EVENT_BUILDER_API.md) | Selections, budget and expenses |
| [Guest planning](GUEST_PLANNING_API.md) | Guests, checklist and invitations |
| [Bookings](BOOKING_API.md) | Bookings, cancellations and completion |
| [Payments](PAYMENT_API.md) | Starting a payment, its status and the Paymob result |

## Accounts

| Address | Method | Who | Purpose |
|---|---|---|---|
| `/api/auth/register` | POST | Visitor | Create a customer account |
| `/api/auth/partner/register` | POST | Visitor | Apply as a provider |
| `/api/auth/login` | POST | Visitor | Sign in on the customer page |
| `/api/auth/partner/login` | POST | Visitor | Sign in as a provider |
| `/api/auth/admin/login` | POST | Visitor | Sign in as an administrator |
| `/api/auth/me` | GET | Signed-in user | Get the current account and renew the session |
| `/api/auth/logout` | POST | Everyone | Sign out |

## Venues

| Address | Method | Who | Purpose |
|---|---|---|---|
| `/api/venues` | GET, POST | Everyone; provider | Search venues; create a venue |
| `/api/venues/:venueId` | GET, PATCH, DELETE | Everyone; owner | Open, edit or deactivate a venue |
| `/api/venues/:venueId/reactivate` | PATCH | Owner | Activate a venue again |
| `/api/venues/:venueId/images` | POST | Owner | Add an image. Edit or delete it with `/:imageId` |
| `/api/venues/:venueId/packages` | GET, POST | Everyone; owner | List or create packages. Edit with `/:packageId` |
| `/api/venues/:venueId/availability` | GET | Everyone | See free times. Owners manage `/schedule` and `/exceptions` |

## Services

| Address | Method | Who | Purpose |
|---|---|---|---|
| `/api/services` | GET, POST | Everyone; provider | Search services; create a service |
| `/api/services/:serviceId` | PATCH | Owner | Edit a service. Also `/event-types` and `/status` |
| `/api/services/:serviceId/packages` | GET, POST | Everyone; owner | List or create packages. Edit with `/:packageId` |
| `/api/services/:serviceId/availability` | GET | Everyone | See free times. Owners manage `/schedule` and `/exceptions` |

## Providers and administration

| Address | Method | Who | Purpose |
|---|---|---|---|
| `/api/providers/me` | GET, PATCH | Provider | Business profile. Also `/dashboard`, `/venues` and `/services` |
| `/api/providers/:providerId` | GET | Everyone | Public provider page |
| `/api/providers/pending` | GET | Administrator | Providers waiting for approval |
| `/api/providers/:providerId/status` | PATCH | Administrator | Approve, reject or suspend a provider |
| `/api/admin/venues`<br>`/api/admin/services`<br>`/api/admin/venue-packages`<br>`/api/admin/service-packages` | GET | Administrator | Listings to review. Decide with PATCH `/:id/status` |
| `/api/admin/users` | GET | Administrator | Accounts. Activate or deactivate with PATCH `/:userId/status` |
| `/api/admin/bookings`<br>`/api/admin/reviews`<br>`/api/admin/reports` | GET | Administrator | Oversight. Reviews and reports have PATCH `/:id/status` |

## Events and drafts

| Address | Method | Who | Purpose |
|---|---|---|---|
| `/api/events` | GET, POST | Customer | List or create events |
| `/api/events/:id` | GET, PUT, DELETE | Owner | Open, edit or delete an event |
| `/api/event-drafts` | GET, POST | Customer | List or create drafts |
| `/api/event-drafts/:id` | GET, PATCH, DELETE | Owner | Open, edit or delete a draft |
| `/api/event-drafts/:id/complete` | POST | Owner | Turn a draft into an event |
| `/api/events/:id/selections` | GET, POST | Owner | Chosen venue and services. Edit with `/:selectionId`. Also for drafts |
| `/api/events/:id/review` | GET | Owner | Check prices and times. Also for drafts |
| `/api/events/:id/selections/submit` | POST | Owner | Send the booking requests |
| `/api/events/:id/selections/:selectionId/rebook` | POST | Owner | Book again after a cancellation |

## Planning

| Address | Method | Who | Purpose |
|---|---|---|---|
| `/api/events/:id/budget` | GET, PATCH | Owner | Event budget |
| `/api/events/:id/expenses` | GET, POST | Owner | Expenses. Edit with `/:expenseId`, cancel with `/:expenseId/void` |
| `/api/events/:id/expenses/:expenseId/payments` | GET, POST | Owner | Expense payments, refunds and adjustments |
| `/api/events/:id/guests` | GET, POST | Owner | Guests. Also `/stats`, `/import`, `/export` and `/:guestId`. Also for drafts |
| `/api/events/:id/guest-groups` | GET, POST | Owner | Guest groups. Also for drafts |
| `/api/events/:id/checklist` | GET, POST | Owner | Tasks. Also `/progress` and `/initialize`. Also for drafts |
| `/api/events/:id/seating` | GET, PUT | Owner | Seating plan |
| `/api/events/:id/guests/:guestId/invitations` | GET, POST | Owner | Invitation links. Cancel with `/:invitationId/revoke` |
| `/api/events/:id/guests/:guestId/qr` | POST | Owner | Issue a guest pass |
| `/api/events/:id/check-ins` | GET, POST | Owner | Attendance |
| `/api/events/:id/export` | GET | Owner | Event summary |
| `/api/guest-invitations/details`<br>`/api/guest-invitations/respond` | POST | Guest with the link | Read and answer an invitation |

## Bookings and payments

| Address | Method | Who | Purpose |
|---|---|---|---|
| `/api/bookings` | POST | Customer | Request a booking |
| `/api/bookings/my` | GET | Customer | Own bookings |
| `/api/bookings/:bookingId` | GET | Customer | One booking with its review |
| `/api/bookings/:bookingId/cancellation` | POST | Customer | Ask to cancel |
| `/api/bookings/provider` | GET | Provider | Received bookings. One booking with `/:bookingId` |
| `/api/bookings/provider/:bookingId/decision` | PATCH | Provider | Accept or reject |
| `/api/bookings/provider/:bookingId/complete` | PATCH | Provider | Mark a past booking as completed |
| `/api/bookings/cancellations/:cancellationId/decision` | PATCH | Provider | Answer a cancellation request |
| `/api/payments/bookings/:bookingId/initiate` | POST | Customer | Start a deposit or full payment |
| `/api/payments/bookings/:bookingId/status` | GET | Customer | Paid and remaining amounts |
| `/api/payments/paymob/webhook` | POST | Paymob | Signed payment result |

## Favorites, reviews and notifications

| Address | Method | Who | Purpose |
|---|---|---|---|
| `/api/favorites` | GET | Customer | Own favorites |
| `/api/favorites/venues/:venueId`<br>`/api/favorites/services/:serviceId` | POST, DELETE | Customer | Save or remove a favorite |
| `/api/reviews/venues/:venueId`<br>`/api/reviews/services/:serviceId` | GET | Everyone | Public reviews |
| `/api/reviews/bookings/:bookingId` | POST | Customer | Review a completed booking |
| `/api/reviews/:reviewId` | PATCH, DELETE | Customer | Edit or delete an own review |
| `/api/reviews/:reviewId/report` | POST | Signed-in user | Report a review |
| `/api/notifications` | GET | Signed-in user | Own notifications. Also `/unread-count` |
| `/api/notifications/:notificationId/read`<br>`/api/notifications/read-all` | PATCH | Signed-in user | Mark as read |
