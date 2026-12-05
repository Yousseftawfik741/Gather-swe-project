# Event Draft API

## Implementation Status

- Input validation: Implemented and tested.
- API endpoints: Proposed.
- Database model: Awaiting schema approval.
- Database persistence: Pending.
- Integration tests: Pending.

## Overview

The Event Draft API allows authenticated customers to
save incomplete event information and continue planning
later.

Creating or updating a draft does not reserve a venue,
create a booking, or confirm an event.

## Base URL

/api/event-drafts

## Authentication

All endpoints require authentication through the existing
authentication cookie.

Customers can only access and modify their own drafts.

## Draft Fields

| Field | Type | Required |
|---|---|---|
| title | string | No |
| description | string or null | No |
| type | EventType | No |
| startDate | ISO datetime | No |
| endDate | ISO datetime or null | No |
| timeZone | string | No |
| city | string or null | No |
| address | string or null | No |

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

An empty request object is accepted.

Example request:

```json
{
  "title": "My Wedding",
  "type": "WEDDING"
}
```

Success status: 201 Created.

### 2. List Drafts

GET /api/event-drafts

Returns drafts belonging to the authenticated customer.

Success status: 200 OK.

### 3. Retrieve Draft

GET /api/event-drafts/:id

Returns an individual draft belonging to the customer.

Success status: 200 OK.

### 4. Update Draft

PATCH /api/event-drafts/:id

Updates provided fields without removing omitted fields.

Example request:

```json
{
  "city": "Cairo",
  "startDate": "2027-06-15T18:00:00+02:00",
  "timeZone": "Africa/Cairo"
}
```

Success status: 200 OK.

Empty update requests are rejected.

### 5. Delete Draft

DELETE /api/event-drafts/:id

Deletes a draft belonging to the authenticated customer.

Success status: 204 No Content.

### 6. Complete Draft

POST /api/event-drafts/:id/complete

Validates the saved draft and converts it into a regular
event.

Required fields for completion:

- title
- type
- startDate
- timeZone

Completion must be atomic and prevent duplicate event
creation.

Completing a draft does not create a booking.

Success status: 201 Created.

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

## Error Responses

| Status | Meaning |
|---|---|
| 400 | Invalid input or incomplete event |
| 401 | Authentication required |
| 404 | Draft not found or not owned by customer |
| 409 | Conflicting draft completion |
| 500 | Internal server error |

## Security Requirements

- Enforce authentication.
- Enforce draft ownership.
- Prevent unauthorized access and modification.
- Prevent duplicate completion.
- Prevent incomplete drafts from creating bookings.
- Preserve existing Event and Booking APIs.

## Future Extensions

The following fields and features require further
database and API coordination:

- Guest count.
- Planned budget.
- External venues.
- Venue selections.
- Service and package selections.
- Decoration selections.
- Estimated costs.

## Current Verification

- Draft input validation tests: 20 passed.
- Draft completion validation tests: 8 passed.
- Total draft validation tests: 28 passed.
- Full backend regression tests: 119 passed.
- TypeScript verification: Passed.
- Backend build: Passed.