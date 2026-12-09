
# Event Draft API

## Implementation Status

- Input validation: Implemented and tested.
- API endpoints: Implemented and tested.
- Database model: Implemented.
- Database persistence: Implemented and tested.
- Transactional draft completion: Implemented and tested.
- Authentication and ownership protection: Implemented and tested.
- HTTP integration tests: Passed.

## Overview

The Event Draft API allows authenticated customers to
save incomplete event information and continue planning
later.

Creating or updating a draft does not create an actual
event, reserve a venue, or create a booking.

Customers can complete a valid draft to create an actual
event.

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
  "externalVenueName": "Garden Hall"
}
```

Optional nullable fields can be cleared by supplying null.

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

The request must have no body or an empty JSON object.

Example request:

```json
{}
```

Completion is performed within a database transaction.

The created event belongs to the authenticated customer.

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
- Dates must use ISO datetime format.
- Time zones must be valid.
- End dates must be after start dates.
- Combined saved and updated dates must be validated.
- Unknown request fields are rejected.
- Client-supplied ownership fields are rejected.
- Guest counts must be integers between 0 and 2147483647.
- Planned budgets must be between 0 and 9999999999.99.
- Planned budgets must have no more than two decimal places.
- External venue details must not contain blank values.
- Client-supplied estimated costs are rejected.
- Client-supplied currency is rejected.
- Completion requires all mandatory event fields.

## Error Responses

| Status | Meaning |
|---|---|
| 400 | Invalid input or incomplete event |
| 401 | Authentication required |
| 404 | Draft unavailable or not owned by customer |
| 409 | Conflict involving an already completed draft |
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

## Future Extensions

The following features are outside the current Event Draft
API implementation:

- Marketplace venue selections.
- Service and package selections.
- Decoration selections.
- Automatically calculated estimated costs.

These features require additional database and API
coordination.

## Current Verification

- Draft validation tests: Passed.
- Draft database service tests: Passed.
- Draft deletion and completion preservation tests: Passed.
- HTTP integration tests: 29 passed, 0 failed.
- Full backend regression tests: 190 passed, 0 failed.
- TypeScript verification: Passed.
- Backend production build: Passed.

Integration tests were executed using the local
gather_pr16_test PostgreSQL database.
