# Gather — Events API

## Overview

The Events API provides event creation, retrieval, updating and deletion using Express, TypeScript, Prisma and PostgreSQL.

## Implementation Status

- Database service implemented.
- Input validation implemented.
- Five CRUD endpoints implemented.
- Database and isolated HTTP integration tests passed.
- Production authentication middleware integrated.
- Database-backed Events router mounted in the main Express application.
## Base URL

`http://localhost:5000/api/events`

## Authentication

All database-backed event endpoints require authentication.

The event owner ID is obtained from the authenticated user identity, never from the request body.

The Events router uses the existing authenticateToken middleware. The authenticated user ID is obtained from the server-side authenticated request context.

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

### Example Request

```json
{
  "title": "Wedding Celebration",
  "description": "Family wedding event",
  "type": "WEDDING",
  "startDate": "2026-12-20T15:00:00+02:00",
  "endDate": "2026-12-20T22:00:00+02:00",
  "timeZone": "Africa/Cairo",
  "city": "Cairo",
  "address": "New Cairo"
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
    "startDate": "2026-12-20T13:00:00.000Z",
    "endDate": "2026-12-20T20:00:00.000Z",
    "timeZone": "Africa/Cairo",
    "city": "Cairo",
    "address": "New Cairo",
    "status": "DRAFT",
    "createdAt": "2026-11-27T19:00:00.000Z",
    "updatedAt": "2026-11-27T19:00:00.000Z"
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
- PUT replaces editable event information. Omitted optional fields become null.

## Ownership and Security

- Users can retrieve only their own events.
- Users cannot directly modify or delete another user's events.
- Inaccessible events return HTTP 404.
- Authentication must be provided by trusted server-side middleware.

## Deletion Restrictions

The current implementation permits permanent deletion only for draft events without linked bookings, members or change requests.

These restrictions are provisional and subject to team approval.

## Testing

Run TypeScript verification:

```bash
npm run typecheck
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

Database tests must use the isolated local gather_pr16_test database.

HTTP integration tests use simulated authentication, not production authentication.

## Current Limitations


- Collaborator access and approval workflows are not implemented.
- Event status transitions are not implemented.
- Linked-record deletion restrictions require additional testing.
- Shared database migration integration requires team coordination.

The database-backed API is not yet ready for production frontend integration.