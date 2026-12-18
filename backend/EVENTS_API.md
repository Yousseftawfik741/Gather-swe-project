# Gather — Events API

## Overview

The Events API provides event creation, retrieval, updating and deletion using Express, TypeScript, Prisma and PostgreSQL.

Customers can organize events using marketplace venues, external venues or independent services without selecting a venue.

## Implementation Status

- Database service implemented.
- Input validation implemented.
- Five CRUD endpoints implemented.
- Existing database and isolated HTTP integration tests previously passed.
- Production authentication middleware integrated.
- Database-backed Events router mounted in the main Express application.
- External venue fields implemented in the Prisma schema.
- External venue creation, retrieval and updating implemented.
- External venue transfer during event draft completion implemented.
- External venue integration tests: 13 passed, 0 failed.
- TypeScript verification and production compilation passed.
- External venue database migration applied and integration tests passed.

## Base URL

`http://localhost:5000/api/events`

## Authentication

All database-backed event endpoints require authentication.

The Events router uses the existing authenticateToken middleware.

The authenticated user ID is obtained from the server-side authenticated request context.

The event owner ID is never accepted from the request body.

## Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/events | Retrieve the owner's events |
| POST | /api/events | Create an event |
| GET | /api/events/:id | Retrieve a specific event |
| PUT | /api/events/:id | Update an event |
| DELETE | /api/events/:id | Delete an eligible draft event |

## Event Request Body

POST and PUT accept the following fields:

| Field | Type | Required |
|---|---|---|
| title | String | Yes |
| description | String or null | No |
| type | EventType | Yes |
| startDate | ISO 8601 datetime | Yes |
| endDate | ISO 8601 datetime or null | No |
| timeZone | String | Yes |
| city | String or null | No |
| address | String or null | No |
| externalVenueName | String or null | No |
| externalVenueAddress | String or null | No |
| externalVenueCity | String or null | No |

## External Venue Support

External venue support allows customers to organize events at venues that are not registered in the Gather marketplace.

The following optional fields describe an external venue:

- externalVenueName: Name of the external venue.
- externalVenueAddress: Address of the external venue.
- externalVenueCity: City of the external venue.

These fields are stored directly on the Event record.

External venue information does not create a marketplace Venue record, reserve a venue or create a booking.

The general event city and address remain separate from the external venue fields.

Customers can request independent marketplace service bookings for events using external venues.

Customers can also create events without selecting or specifying any venue.

### Example Request

```json
{
  "title": "Wedding Celebration",
  "description": "Family wedding event",
  "type": "WEDDING",
  "startDate": "2027-12-20T15:00:00+02:00",
  "endDate": "2027-12-20T22:00:00+02:00",
  "timeZone": "Africa/Cairo",
  "city": "Cairo",
  "address": "New Cairo",
  "externalVenueName": "Garden Hall",
  "externalVenueAddress": "15 Nile Street",
  "externalVenueCity": "Giza"
}
```

### Event Creation Without an External Venue

External venue fields are optional.

When these fields are omitted during event creation, their stored values are null.

```json
{
  "title": "Birthday Celebration",
  "type": "BIRTHDAY",
  "startDate": "2027-12-21T18:00:00+02:00",
  "timeZone": "Africa/Cairo"
}
```

### Updating External Venue Information

The PUT endpoint accepts updated external venue information together with the required event fields.

When an external venue field is omitted, its existing value is preserved.

When an external venue field is explicitly set to null, its stored value is cleared.

Example request:

```json
{
  "title": "Updated Wedding Celebration",
  "type": "WEDDING",
  "startDate": "2027-12-20T15:00:00+02:00",
  "endDate": "2027-12-20T22:00:00+02:00",
  "timeZone": "Africa/Cairo",
  "externalVenueName": "Grand Palace",
  "externalVenueAddress": "20 Garden Street",
  "externalVenueCity": "Cairo"
}
```

### Clearing External Venue Information

```json
{
  "title": "Wedding Celebration",
  "type": "WEDDING",
  "startDate": "2027-12-20T15:00:00+02:00",
  "endDate": "2027-12-20T22:00:00+02:00",
  "timeZone": "Africa/Cairo",
  "externalVenueName": null,
  "externalVenueAddress": null,
  "externalVenueCity": null
}
```

## Supported Event Types

- WEDDING
- BIRTHDAY
- ENGAGEMENT
- BUSINESS
- CONFERENCE
- GRADUATION
- OTHER

## Event Statuses

- DRAFT
- PLANNING
- CONFIRMED
- COMPLETED
- CANCELLED

New events are created with DRAFT status.

## Example Success Response

```json
{
  "success": true,
  "message": "Event created successfully!",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "ownerId": "65b4c9e7-733a-40b9-b564-e7b6912503b6",
    "title": "Wedding Celebration",
    "description": "Family wedding event",
    "type": "WEDDING",
    "startDate": "2027-12-20T13:00:00.000Z",
    "endDate": "2027-12-20T20:00:00.000Z",
    "timeZone": "Africa/Cairo",
    "city": "Cairo",
    "address": "New Cairo",
    "externalVenueName": "Garden Hall",
    "externalVenueAddress": "15 Nile Street",
    "externalVenueCity": "Giza",
    "status": "DRAFT",
    "createdAt": "2026-12-09T12:00:00.000Z",
    "updatedAt": "2026-12-09T12:00:00.000Z"
  }
}
```

## HTTP Status Codes

| Code | Meaning |
|---|---|
| 200 | Successful retrieval, update or deletion |
| 201 | Event created successfully |
| 400 | Invalid request data or event ID |
| 401 | Authentication required |
| 404 | Event not found or inaccessible |
| 409 | Event cannot be safely deleted |
| 500 | Internal server error |

## Example Error Response

```json
{
  "success": false,
  "message": "Event not found"
}
```

## Validation Rules

- Event IDs must be valid UUIDs.
- Event titles must not be empty.
- Event types must match the supported enum.
- Dates must use valid ISO 8601 datetime formats with a timezone offset or UTC indicator.
- The end date must be after the start date.
- The timezone must be recognized.
- Unknown request fields are rejected.
- Clients cannot directly provide ownership, status or generated identifiers.
- External venue fields are optional and nullable.
- External venue strings are trimmed before storage.
- Empty or whitespace-only external venue strings are rejected.
- Non-string external venue values are rejected unless the value is null.
- PUT requires the mandatory event fields.
- Omitted optional description, endDate, city and address fields become null during PUT.
- Omitted external venue fields preserve their existing values during PUT.
- Explicit null values clear external venue fields.

## Ownership and Security

- Users can retrieve only their own events.
- Users cannot directly modify or delete another user's events.
- Inaccessible events return HTTP 404.
- Authentication must be provided by trusted server-side middleware.
- External venue information follows the same event ownership restrictions.
- Customers cannot create service bookings for events belonging to another customer.

## Event Draft Integration

Event drafts can contain external venue information before all required event details are available.

When a valid draft is completed, the external venue name, address and city are transferred to the created Event record.

Draft completion uses the existing transactional completion mechanism.

Repeated completion returns the existing completed event when it remains available instead of creating a duplicate event.

Saving a draft does not create a marketplace venue or booking.

For additional information, see EVENT_DRAFT_API.md.

## Independent Service Bookings

Customers can request marketplace service packages for events organized at external venues.

A marketplace venue booking is not required before requesting an independent service booking.

Independent service bookings remain subject to the existing booking validation, ownership, provider approval, availability and scheduling conflict rules.

External venue information does not bypass booking restrictions.

For additional information, see BOOKING_API.md.

## Deletion Restrictions

The current implementation permits permanent deletion only for draft events without linked bookings, members or change requests.

These restrictions are provisional and subject to team approval.

External venue events follow the same deletion restrictions.

## Testing

Run TypeScript verification:

```bash
npm run typecheck
```

Run production compilation:

```bash
npm run build
```

Run validation tests:

```bash
npx tsx src/tests/event.validator.test.ts
```

Run database integration tests:

```bash
npx tsx src/tests/event.service.test.ts
```

Run isolated HTTP integration tests:

```bash
npx tsx src/tests/event.router.test.ts
```

Run deletion restriction tests:

```bash
npx tsx src/tests/event.deletion.test.ts
```

Run external venue integration tests:

```bash
node --import tsx --test src/tests/external-venue.integration.test.ts
```

Run the complete backend test suite:

```bash
npm test
```

Database tests must use the isolated local gather_pr16_test database.

The external venue integration suite verifies:

1. Event creation with external venue information.
2. External venue retrieval.
3. External venue updates.
4. Preservation of omitted external venue fields.
5. Clearing external venue fields using null.
6. Event creation without an external venue.
7. External venue transfer during draft completion.
8. Idempotent draft completion.
9. Independent service bookings for external venue events.
10. Independent service bookings without a venue.
11. Rejection of unauthorized service bookings.
12. Rejection of invalid external venue information.
13. Protection against unauthorized event access.

Existing isolated HTTP router tests use simulated authentication.

External venue integration tests use the main Express application, authenticated requests and database-backed services.

External venue integration tests must not be executed until the required database migration has been reviewed and applied to the isolated test database.

## Current Limitations

- Collaborator access and approval workflows are not implemented.
- Event status transitions are not implemented.
- Linked-record deletion restrictions require additional testing.
- External venue information does not provide external venue availability verification or reservation functionality.
- Shared database migration integration requires team coordination.

Local migration and integration verification is complete. Production deployment and frontend integration require separate verification.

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
