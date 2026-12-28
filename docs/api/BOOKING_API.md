# Booking API

## Overview

The Booking API allows customers to book venues and service packages, manage their bookings, and request cancellations. Approved providers can retrieve bookings, accept or reject requests, and respond to cancellations.

Customers can request independent marketplace service bookings for events organized at marketplace venues, external venues or events without a specified venue.

Base URL: `/api/bookings`

## Authentication

All booking endpoints require a valid authentication cookie.

Provider endpoints additionally require an approved provider account.

Customers can only access bookings belonging to their own events. Providers can only access bookings associated with their own venues or services.

## Endpoints

| Method | Endpoint | Access |
|---|---|---|
| POST | /api/bookings | Customer |
| GET | /api/bookings/my | Customer |
| GET | /api/bookings/:bookingId | Customer |
| GET | /api/bookings/provider | Approved provider |
| GET | /api/bookings/provider/:bookingId | Approved provider |
| PATCH | /api/bookings/provider/:bookingId/decision | Approved provider |
| PATCH | /api/bookings/provider/:bookingId/complete | Approved provider |
| POST | /api/bookings/:bookingId/cancellation | Customer |
| PATCH | /api/bookings/cancellations/:cancellationId/decision | Approved provider |

## Create a Booking

POST `/api/bookings`

Venue booking request:

```json
{
  "eventId": "<event-uuid>",
  "venueId": "<venue-uuid>",
  "scheduledAt": "2027-02-10T10:00:00.000Z"
}
```

Service package booking request:

```json
{
  "eventId": "<event-uuid>",
  "servicePackageId": "<package-uuid>",
  "scheduledAt": "2027-02-10T10:00:00.000Z"
}
```

Exactly one resource must be selected.

The booking price and currency are retrieved from the database. Client-supplied prices and booking statuses are rejected.

New bookings have the PENDING status.

Successful response: 201 Created.

The response contains the booking under `data.booking`.

## Independent Service Bookings

Customers can request marketplace service packages independently of marketplace venue bookings.

A service package booking requires an existing Event record belonging to the authenticated customer.

A marketplace venue booking is not a prerequisite for requesting an independent service package booking.

Independent service bookings support the following event scenarios:

- Events with a marketplace venue booking.
- Events organized at an external venue.
- Events without a specified venue.

Each independent service booking references the selected service package and the customer's event.

The venueId field is null for independent service package bookings.

The service package and its associated service and provider must satisfy the existing booking eligibility requirements.

Booking prices, currencies and initial statuses are determined by the backend.

## External Venue Events

External venue information is stored on the Event record using the following optional fields:

- externalVenueName
- externalVenueAddress
- externalVenueCity

An external venue is not a registered marketplace Venue record.

Providing external venue information does not create a venue booking or reserve an external venue.

Customers can request independent marketplace services, such as photography, catering or entertainment, for events organized at external venues.

External venue information is supplied through the Events API or Event Draft API, not through the Booking API.

The existing Booking API request structure remains unchanged.

### External Venue Booking Workflow

1. The customer creates an event with external venue information.
2. The customer selects an available marketplace service package.
3. The customer submits a booking request using the event ID and service package ID.
4. The backend verifies event ownership and service package eligibility.
5. The backend checks scheduling conflicts.
6. The backend creates a pending service package booking.
7. The associated provider can accept or reject the booking.

Example independent service booking request:

```json
{
  "eventId": "<external-event-uuid>",
  "servicePackageId": "<package-uuid>",
  "scheduledAt": "2027-02-10T10:00:00.000Z"
}
```

The request must not include a venueId when a servicePackageId is provided.

The booking is associated with the selected event and service package.

The event retains its external venue information.

### Services Without a Venue

Customers can also create events without marketplace venue bookings or external venue information.

Independent service package bookings use the same request structure and validation rules for these events.

A venue is not required for an independent service package booking.

### Event Draft Integration

Customers can save external venue information in an incomplete event draft.

An incomplete EventDraft record cannot be used as the eventId of a booking request.

The customer must first complete the draft to create an actual Event record.

After successful draft completion, the customer can use the created Event ID to request independent service bookings.

Completing a draft does not automatically create a booking.

For additional information, see EVENTS_API.md and EVENT_DRAFT_API.md.

## Retrieve Customer Bookings

GET `/api/bookings/my`

Returns bookings associated with events owned by the authenticated customer.

Successful response: 200 OK.

The response contains `data.bookings`.

## Retrieve a Customer Booking

GET `/api/bookings/:bookingId`

Returns an individual booking belonging to the authenticated customer's event. It includes the customer's review when one exists.

Successful response: 200 OK.

The response contains `data.booking`.

## Retrieve Provider Bookings

GET `/api/bookings/provider`

Returns bookings associated with the authenticated provider's venues and service packages.

Successful response: 200 OK.

The response contains `data.bookings`.

## Retrieve a Provider Booking

GET `/api/bookings/provider/:bookingId`

Returns an individual booking associated with the authenticated provider.

Successful response: 200 OK.

The response contains `data.booking`.

## Provider Booking Decision

PATCH `/api/bookings/provider/:bookingId/decision`

Request body:

```json
{
  "status": "CONFIRMED"
}
```

Supported decisions:

- CONFIRMED
- REJECTED

Only pending bookings can be accepted or rejected.

Successful response: 200 OK.

The response contains `data.booking`.

## Complete a Booking

PATCH `/api/bookings/provider/:bookingId/complete`

No request body is needed.

Rules:

- The booking must belong to the authenticated provider. Otherwise the response is 404.
- The booking must be CONFIRMED. Otherwise the response is 409.
- The booking must have ended. Otherwise the response is 409. A venue booking ends with its event, or four hours after the start when the event has no end date. A service booking ends after its saved duration.

The booking status becomes COMPLETED. The customer can then review it, but can no longer pay for it online.

Successful response: 200 OK.

The response contains `data.booking`.

## Request Booking Cancellation

POST `/api/bookings/:bookingId/cancellation`

Request body:

```json
{
  "reason": "Change of plans"
}
```

The reason is optional. When provided, it must contain between 1 and 1000 characters after trimming.

Only pending or confirmed bookings can be submitted for cancellation.

The booking status becomes CANCELLATION_REQUESTED.

Duplicate pending cancellation requests are prevented.

Successful response: 201 Created.

The response contains `data.cancellation`.

## Provider Cancellation Decision

PATCH `/api/bookings/cancellations/:cancellationId/decision`

Request body:

```json
{
  "status": "COMPLETED",
  "providerResponse": "Cancellation approved"
}
```

Supported decisions:

- COMPLETED
- PROVIDER_REJECTED

The provider response is optional. When provided, it must contain between 1 and 1000 characters after trimming.

Completing the cancellation changes the booking status to CANCELLED.

Rejecting the cancellation restores the previous booking status.

Successful response: 200 OK.

The response contains `data.cancellation`.

## Booking Statuses

- PENDING
- CONFIRMED
- REJECTED
- CANCELLATION_REQUESTED
- CANCELLED
- COMPLETED

The API supports booking creation, confirmation, rejection, completion and cancellation.

## Cancellation Statuses

- REQUESTED
- PROVIDER_REJECTED
- COMPLETED

## Availability and Conflict Prevention

- Overlapping active bookings for the same venue are prevented.
- Venue availability uses the event start and end dates.
- Overlapping active bookings for the same service package are prevented.
- Service package availability uses the scheduled time and package duration.
- Pending, confirmed and cancellation-requested bookings reserve availability.
- Serializable database transactions protect concurrent booking operations.
- Transaction write conflicts are retried.
- Conditional status updates prevent repeated booking and cancellation decisions.
- Independent service bookings for external venue events follow the existing service package conflict prevention rules.
- Events without a venue follow the same independent service booking restrictions.
- External venue information does not bypass marketplace service availability checks.
- The Booking API does not verify or reserve the availability of external venues.

## Validation and Error Responses

| Status | Description |
|---|---|
| 400 | Invalid request data or identifier |
| 401 | Missing or invalid authentication |
| 403 | Insufficient provider permissions |
| 404 | Resource not found or inaccessible |
| 409 | Booking conflict or invalid state transition |
| 500 | Unexpected internal server error |

Error response example:

```json
{
  "success": false,
  "message": "Booking not found"
}
```

## External Venue Booking Validation

The existing booking validation and ownership requirements remain unchanged.

- The eventId must reference an existing Event record.
- The event must belong to the authenticated customer.
- Exactly one booking resource must be provided.
- Independent service bookings must provide servicePackageId.
- Independent service bookings must not provide venueId.
- External venue fields are not accepted as booking request fields.
- The selected service package must satisfy the existing eligibility requirements.
- The associated service and provider must satisfy the existing eligibility requirements.
- Client-supplied booking prices and statuses are rejected.
- Existing service package scheduling conflicts are prevented.
- Unauthorized access to another customer's event is rejected.

## Frontend Integration

- Include authentication cookies with API requests.
- Use `credentials: "include"` when using Fetch.
- Use database UUIDs for event, venue, package, booking and cancellation identifiers.
- Send dates in ISO 8601 format with a timezone.
- Display prices and statuses returned by the backend.
- Handle HTTP 409 responses when availability or booking status changes.
- Refresh booking information after successful decisions.
- Store external venue information through the Events API or Event Draft API.
- Do not require a marketplace venue booking before requesting independent services.
- Complete an event draft before submitting booking requests.
- Use the completed Event ID rather than the EventDraft ID.
- Send only servicePackageId as the selected resource for independent service bookings.
- Do not send external venue details in the booking request.

## Testing

Run TypeScript verification:

```bash
npm run typecheck
```

Run production compilation:

```bash
npm run build
```

Run booking integration tests:

```bash
npx tsx src/tests/booking.integration.test.ts
```

Run booking completion tests:

```bash
node --import tsx --test src/tests/booking-completion.integration.test.ts
```

Run booking validation tests:

```bash
npx tsx --test src/tests/booking.validator.test.ts
```

Run external venue integration tests:

```bash
node --import tsx --test src/tests/external-venue.integration.test.ts
```

Run the complete backend test suite:

```bash
npm test
```

Database-dependent integration tests require the dedicated local gather_pr16_test database.

Database-dependent tests must not be executed until the required external venue migration has been reviewed and applied.

## Previous Verification

The following results were recorded before the external venue implementation:

- TypeScript typecheck passed.
- Booking integration tests passed.
- Booking validation tests passed.
- Ten consecutive booking integration test runs passed.
- All 60 reported backend test runner tests passed during the original booking verification.

A later backend regression run completed with 190 passed tests and zero failures before the external venue implementation.

A PostgreSQL driver deprecation warning was observed during repeated concurrency testing without causing a test failure.

## External Venue Verification

The external venue integration suite contains 13 test cases covering event creation, persistence, retrieval, updates, draft completion, independent service bookings, validation and ownership.

Booking-specific scenarios include:

- Independent service booking for an event with external venue information.
- Independent service booking for an event without a venue.
- Rejection of an independent service booking for another customer's event.
- Verification that independent service bookings reference the selected event and service package.
- Verification that independent service bookings do not reference a marketplace venue.
- Verification that booking prices, currencies and initial statuses are determined by the backend.

Current verification status:

- External venue implementation: Completed and tested.
- External venue integration tests: 13 passed, 0 failed.
- TypeScript typecheck: Passed.
- Production compilation: Passed.
- External venue database migration: Applied to the isolated test database.
- External venue integration test execution: Passed (13/13).
- Full backend regression testing: Passed (646/646, 27 suites).

The existing Booking API implementation has been preserved.

External venue booking scenarios have now passed runtime verification.

## Current Limitations

- Online payment initiation and webhook handling are implemented and tested with simulated Paymob responses. Live Paymob verification and refund processing remain outside this feature scope.
- Cancellation fee calculations are not implemented.
- Collaborator booking approval workflows are not implemented.
- Availability protection currently operates per venue or service package, rather than across all packages offered by a provider.
- Booking service and validation tests are implemented. Dedicated booking HTTP integration tests remain future work.
- Bookings are completed by the provider. They are not completed automatically when the event ends.
- External venue availability verification is not implemented.
- External venue reservation functionality is not implemented.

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
