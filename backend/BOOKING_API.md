
# Booking API

## Overview

The Booking API allows customers to book venues and service packages, manage their bookings, and request cancellations. Approved providers can retrieve bookings, accept or reject requests, and respond to cancellations.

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

## Retrieve Customer Bookings

GET `/api/bookings/my`

Returns bookings associated with events owned by the authenticated customer.

Successful response: 200 OK.

The response contains `data.bookings`.

## Retrieve a Customer Booking

GET `/api/bookings/:bookingId`

Returns an individual booking belonging to the authenticated customer's event.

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

The current API supports booking creation, confirmation, rejection and cancellation. A separate booking completion endpoint is not currently implemented.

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

## Frontend Integration

- Include authentication cookies with API requests.
- Use `credentials: "include"` when using Fetch.
- Use database UUIDs for event, venue, package, booking and cancellation identifiers.
- Send dates in ISO 8601 format with a timezone.
- Display prices and statuses returned by the backend.
- Handle HTTP 409 responses when availability or booking status changes.
- Refresh booking information after successful decisions.

## Testing

Run TypeScript verification:

```bash
npm run typecheck
```

Run booking integration tests:

```bash
npx tsx src/tests/booking.integration.test.ts
```

Run booking validation tests:

```bash
npx tsx --test src/tests/booking.validator.test.ts
```

Run the complete backend test suite:

```bash
npm test
```

Booking integration tests require the dedicated gather_pr16_test database.

Verification results:

- TypeScript typecheck passed.
- Booking integration tests passed.
- Booking validation tests passed.
- Ten consecutive booking integration test runs passed.
- All 60 reported backend test runner tests passed.

A PostgreSQL driver deprecation warning was observed during repeated concurrency testing without causing a test failure.

## Current Limitations

- Online payments and refunds are not implemented.
- Cancellation fee calculations are not implemented.
- Collaborator booking approval workflows are not implemented.
- Persistent notifications are not implemented.
- Availability protection currently operates per venue or service package, rather than across all packages offered by a provider.
- Booking service and validation tests are implemented. Dedicated booking HTTP integration tests remain future work.
- Booking completion and broader availability management require additional implementation.
