# Event Draft API

## Implementation Status

- Input validation: Implemented and previously tested.
- API endpoints: Implemented and previously tested.
- Database model: Implemented.
- Database persistence: Implemented and previously tested.
- Transactional draft completion: Implemented and previously tested.
- Authentication and ownership protection: Implemented and previously tested.
- Existing HTTP integration tests: Previously passed.
- Shared external venue validation: Implemented.
- External venue transfer during draft completion: Implemented.
- External venue integration tests: 13 passed, 0 failed.
- TypeScript verification: Passed.
- Production compilation: Passed.
- External venue database migration applied and integration tests passed.

## Overview

The Event Draft API allows authenticated customers to
save incomplete event information and continue planning
later.

Creating or updating a draft does not create an actual
event, reserve a venue, or create a booking.

Customers can complete a valid draft to create an actual
event.

Customers can save external venue information before
completing their event drafts.

External venue information is transferred to the actual
Event record when the draft is successfully completed.

## Base URL

/api/event-drafts

## Authentication

All endpoints require authentication through the existing
HttpOnly accessToken authentication cookie.

Customers can only access and modify their own drafts.

Ownership is determined by the authenticated user and
cannot be supplied by the client.

## Draft Fields

| Field | Type | Required for draft |
|---|---|---|
| title | string | No |
| description | string or null | No |
| type | EventType | No |
| startDate | ISO datetime | No |
| endDate | ISO datetime or null | No |
| timeZone | string | No |
| city | string or null | No |
| address | string or null | No |
| guestCount | integer or null | No |
| plannedBudget | number or null | No |
| externalVenueName | string or null | No |
| externalVenueAddress | string or null | No |
| externalVenueCity | string or null | No |

## External Venue Support

Customers can save information about venues that are not
registered in the Gather marketplace.

The following optional fields describe an external venue:

- externalVenueName: Name of the external venue.
- externalVenueAddress: Address of the external venue.
- externalVenueCity: City of the external venue.

External venue fields use the same validation rules as
the Events API.

Customers can provide these fields independently while
planning an incomplete event.

Omitted external venue fields are stored as null during
draft creation.

During draft updates, omitted external venue fields
preserve their existing values.

Explicit null values clear the corresponding fields.

External venue information does not create a marketplace
Venue record, reserve a venue or create a booking.

The general event city and address remain separate from
the external venue fields.

## Supported Event Types

- WEDDING
- BIRTHDAY
- ENGAGEMENT
- BUSINESS
- CONFERENCE
- GRADUATION
- OTHER

## Endpoints

### 1. Create Draft

POST /api/event-drafts

Creates a draft belonging to the authenticated customer.

An empty request object is accepted.

Example request:

```json
{
  "title": "My Wedding",
  "type": "WEDDING",
  "guestCount": 150,
  "plannedBudget": 25000
}
```

Example request with external venue information:

```json
{
  "title": "My Wedding",
  "type": "WEDDING",
  "guestCount": 150,
  "plannedBudget": 25000,
  "externalVenueName": "Garden Hall",
  "externalVenueAddress": "15 Nile Street",
  "externalVenueCity": "Giza"
}
```

Success status: 201 Created.

### 2. List Drafts

GET /api/event-drafts

Returns active, incomplete drafts belonging to the
authenticated customer.

Completed drafts are excluded from this list.

Success status: 200 OK.

### 3. Retrieve Draft

GET /api/event-drafts/:id

Returns an individual draft belonging to the authenticated
customer.

Completed drafts can still be retrieved by their IDs.

Returns 404 if the draft does not exist or belongs to
another customer.

Success status: 200 OK.

### 4. Update Draft

PATCH /api/event-drafts/:id

Updates provided fields without removing omitted fields.

Example request:

```json
{
  "city": "Cairo",
  "startDate": "2027-06-15T18:00:00+02:00",
  "timeZone": "Africa/Cairo",
  "guestCount": 200,
  "externalVenueName": "Garden Hall",
  "externalVenueAddress": "15 Nile Street",
  "externalVenueCity": "Giza"
}
```

Optional nullable fields can be cleared by supplying null.

Example request to clear external venue information:

```json
{
  "externalVenueName": null,
  "externalVenueAddress": null,
  "externalVenueCity": null
}
```

Empty update requests are rejected.

Completed drafts cannot be updated and return 409 Conflict.

Success status: 200 OK.

### 5. Delete Draft

DELETE /api/event-drafts/:id

Deletes an incomplete draft belonging to the authenticated
customer.

Completed drafts cannot be deleted through this endpoint.

Returns 404 if the draft does not exist, belongs to another
customer, or has already been completed.

Success status: 204 No Content.

### 6. Complete Draft

POST /api/event-drafts/:id/complete

Validates the saved draft and converts it into an actual
event.

Required fields for completion:

- title
- type
- startDate
- timeZone

External venue fields are optional and are not required
for draft completion.

The request must have no body or an empty JSON object.

Example request:

```json
{}
```

Completion is performed within a database transaction.

The created event belongs to the authenticated customer.

The external venue name, address and city are validated
and transferred to the created Event record.

When external venue information has not been provided,
the corresponding Event fields remain null.

The completed draft preserves its completion information,
including completedAt and completedEventId.

Repeated completion requests return the same existing event
without creating duplicate events.

Concurrent completion requests are protected against
duplicate event creation.

If the resulting event is deleted, the draft remains marked
as completed and cannot be converted again.

Completing a draft does not create a booking or reserve
a venue.

Success status: 200 OK.

## External Venue Completion Workflow

1. The authenticated customer creates an incomplete draft.
2. The customer saves external venue information.
3. The customer provides all mandatory event fields.
4. The customer submits a draft completion request.
5. The saved event information and external venue fields
   are validated.
6. An Event record is created within the existing database
   transaction.
7. The external venue information is stored on the Event
   record.
8. The draft is marked as completed.
9. The created Event is returned to the customer.

Example completed event response:

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "ownerId": "65b4c9e7-733a-40b9-b564-e7b6912503b6",
    "title": "My Wedding",
    "description": null,
    "type": "WEDDING",
    "startDate": "2027-12-20T13:00:00.000Z",
    "endDate": null,
    "timeZone": "Africa/Cairo",
    "city": "Cairo",
    "address": null,
    "externalVenueName": "Garden Hall",
    "externalVenueAddress": "15 Nile Street",
    "externalVenueCity": "Giza",
    "status": "DRAFT",
    "createdAt": "2026-12-09T12:00:00.000Z",
    "updatedAt": "2026-12-09T12:00:00.000Z"
  }
}
```

This response is illustrative.

Guest count and planned budget remain stored on the draft.
Transferring those fields to the Event record is outside
the current external venue implementation.

## Independent Service Bookings

After completing an event draft, customers can request
independent marketplace service package bookings for
the created event.

A marketplace venue booking is not required.

Customers can request independent services for events
with external venues or events without a specified venue.

Service bookings remain subject to the existing ownership,
provider approval, validation, availability and scheduling
conflict rules.

Completing an event draft does not automatically create
service bookings.

For additional information, see EVENTS_API.md and
BOOKING_API.md.

## Response Format

Successful requests that return data use the following
response structure:

```json
{
  "success": true,
  "data": {}
}
```

The data field contains a draft, an array of drafts,
or the completed event, depending on the endpoint.

Successful deletion returns HTTP 204 with no response body.

Error responses include success set to false.

## Validation Rules

- Draft IDs must be valid UUIDs.
- Provided titles must not be empty.
- Event types must be supported.
- Dates must use ISO datetime format with a timezone offset
  or UTC indicator.
- Time zones must be valid.
- End dates must be after start dates.
- Combined saved and updated dates must be validated.
- Unknown request fields are rejected.
- Client-supplied ownership fields are rejected.
- Guest counts must be integers between 0 and 2147483647.
- Planned budgets must be between 0 and 9999999999.99.
- Planned budgets must have no more than two decimal places.
- External venue fields are optional and nullable.
- External venue strings are trimmed before storage.
- Empty or whitespace-only external venue strings are rejected.
- Non-string external venue values are rejected unless null.
- External venue validation is shared with the Events API.
- Client-supplied estimated costs are rejected.
- Client-supplied currency is rejected.
- Completion requires all mandatory event fields.

## Error Responses

| Status | Meaning |
|---|---|
| 400 | Invalid input or incomplete event |
| 401 | Authentication required |
| 404 | Draft unavailable or not owned by customer |
| 409 | Completed draft or transaction conflict |
| 500 | Internal server error |

## Security Requirements

- Enforce authentication.
- Enforce draft ownership.
- Prevent unauthorized access and modification.
- Prevent duplicate event creation.
- Protect completed drafts from modification and deletion.
- Prevent incomplete drafts from creating actual events.
- Preserve existing Event and Booking APIs.
- Validate client input before database operations.
- Protect external venue information through existing
  ownership restrictions.
- Transfer external venue information within the existing
  draft completion transaction.

## Future Extensions

The following features are outside the current Event Draft
API implementation:

- Marketplace venue selections.
- Service and package selections.
- Decoration selections.
- Automatically calculated estimated costs.
- External venue availability verification.
- External venue reservation functionality.
- Guest count and planned budget transfer to the Event
  record.

These features require additional database and API
coordination.

## Previous Verification

The following results were recorded before the external
venue transfer implementation:

- Draft validation tests: Passed.
- Draft database service tests: Passed.
- Draft deletion and completion preservation tests: Passed.
- HTTP integration tests: 29 passed, 0 failed.
- Full backend regression tests: 190 passed, 0 failed.
- TypeScript verification: Passed.
- Backend production build: Passed.

Integration tests were executed using the local
gather_pr16_test PostgreSQL database.

## External Venue Verification

Current verification status:

- External venue validation implementation: Completed.
- External venue draft completion implementation: Completed.
- External venue integration tests: 13 passed, 0 failed.
- TypeScript verification: Passed.
- Backend production compilation: Passed.
- Database migration: Applied to the isolated test database.
- External venue integration test execution: Passed (13/13).
- Full backend regression test execution: Passed (646/646, 27 suites).

Run TypeScript verification:

```bash
npm run typecheck
```

Run production compilation:

```bash
npm run build
```

Run Event Draft HTTP integration tests:

```bash
node --import tsx --test src/tests/event-draft.integration.test.ts
```

Run External Venue integration tests:

```bash
node --import tsx --test src/tests/external-venue.integration.test.ts
```

Run the complete backend test suite:

```bash
npm test
```

The external venue integration suite includes 13 test cases
covering event persistence, updates, draft completion,
independent service bookings, validation and ownership.

Database-dependent tests must use the isolated local
gather_pr16_test PostgreSQL database.

Database-dependent tests must not be executed until the
required migration has been reviewed and applied.

External venue runtime verification has now passed on the isolated test database.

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
