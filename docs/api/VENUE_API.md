
# Gather Venue Management API

## Overview

The Venue Management API provides public venue discovery
and authenticated venue management for approved providers.

Features include:

- Venue creation and partial updates.
- Venue deactivation and reactivation.
- Multi-occasion venue support.
- Marketplace search, filtering, sorting and pagination.
- Venue image creation, updates and removal.
- Transactional primary image management.
- Provider ownership enforcement.
- Preservation of existing bookings and events.

## Base URL

Development:

http://localhost:5000/api/venues

## Authentication and Authorization

Public discovery endpoints do not require authentication.

Management endpoints require:

- A valid accessToken authentication cookie.
- An active user account.
- The PROVIDER role.
- An approved provider profile.
- Ownership of the requested venue, where applicable.

The provider identifier is determined by the authenticated
provider profile and cannot be supplied by the client.

## Endpoints

| Method | Endpoint | Access |
| --- | --- | --- |
| GET | /api/venues | Public |
| GET | /api/venues/:venueId | Public |
| POST | /api/venues | Approved provider |
| PATCH | /api/venues/:venueId | Owner |
| DELETE | /api/venues/:venueId | Owner |
| PATCH | /api/venues/:venueId/reactivate | Owner |
| POST | /api/venues/:venueId/images | Owner |
| PATCH | /api/venues/:venueId/images/:imageId | Owner |
| DELETE | /api/venues/:venueId/images/:imageId | Owner |

All owner operations require approved provider status.

## Public Venue Discovery

### GET /api/venues

Returns active venues belonging to approved providers
with active PROVIDER user accounts.

### Query Parameters

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| page | Integer | 1 | Page number, maximum 100000 |
| limit | Integer | 12 | Results per page, maximum 50 |
| search | String | None | Search name, description or city |
| city | String | None | Case-insensitive city filter |
| type | Enum | None | Venue type |
| supportedEventType | Enum | None | Supported occasion |
| minPrice | Number | None | Minimum stored price |
| maxPrice | Number | None | Maximum stored price |
| minCapacity | Integer | None | Minimum capacity |
| maxCapacity | Integer | None | Maximum capacity |
| sort | Enum | newest | Result ordering |

Search and city filters are case-insensitive.

Multiple filters can be combined.

Invalid, repeated or unknown query parameters are rejected
with HTTP 400.

Minimum values must not exceed their corresponding
maximum values.

### Supported Sorting Options

- newest
- oldest
- price_asc
- price_desc
- capacity_asc
- capacity_desc
- name_asc
- name_desc

Results use the venue identifier as a secondary sorting
field to ensure deterministic ordering when primary
sorting values are equal.

The result list and total count are retrieved within a
repeatable-read transaction.

Pagination is deterministic for unchanged records.
Concurrent marketplace modifications between separate
requests may affect offset-based pagination.

### Example Request

GET /api/venues?city=Cairo&supportedEventType=WEDDING&minCapacity=200&sort=price_asc&page=1&limit=12

### Example Response Structure

```json
{
  "success": true,
  "data": {
    "venues": [],
    "pagination": {
      "page": 1,
      "limit": 12,
      "total": 0,
      "totalPages": 0
    }
  }
}
```

Each returned venue includes its images and basic
provider information.

## Venue Details

### GET /api/venues/:venueId

Returns a publicly visible venue with its images
and provider information.

The venue identifier must be a valid UUID.

Inactive venues and venues belonging to unavailable
providers are not publicly accessible.

Responses:

- 200: Venue retrieved.
- 400: Invalid venue identifier.
- 404: Venue not found or unavailable.

## Venue Creation

### POST /api/venues

Creates a venue belonging to the authenticated
approved provider.

Example request body:

```json
{
  "name": "Gather Grand Hall",
  "description": "Premium venue for multiple occasions",
  "type": "WEDDING_HALL",
  "supportedEventTypes": [
    "WEDDING",
    "BIRTHDAY",
    "ENGAGEMENT"
  ],
  "address": "123 Example Street",
  "city": "Cairo",
  "capacity": 300,
  "price": 25000,
  "currency": "EGP"
}
```

### Supported Venue Types

- HOTEL
- WEDDING_HALL
- GARDEN
- CONFERENCE_HALL
- RESTAURANT
- OTHER

### Supported Event Types

- WEDDING
- BIRTHDAY
- ENGAGEMENT
- BUSINESS
- CONFERENCE
- GRADUATION
- OTHER

A venue can support multiple event types without
creating duplicate venue records.

### Validation Rules

| Field | Validation |
| --- | --- |
| name | 2 to 150 characters |
| description | 1 to 3000 characters |
| type | Supported venue type |
| supportedEventTypes | Unique supported event types |
| address | 3 to 500 characters |
| city | 2 to 100 characters |
| capacity | Integer from 1 to 2147483647 |
| price | Nonnegative, maximum 9999999999.99 |
| currency | Three alphabetic characters |

Prices support at most two decimal places.

Currency values are normalized to uppercase.

Currency validation checks the three-letter format.
It does not verify membership in the ISO currency list.

Default values:

- supportedEventTypes: []
- currency: EGP
- isActive: true

Unknown fields and client-supplied ownership or activation
fields are rejected.

Successful creation returns HTTP 201.

## Venue Updates

### PATCH /api/venues/:venueId

Updates one or more editable venue fields.

Example:

```json
{
  "capacity": 450,
  "price": 30000
}
```

Omitted fields remain unchanged.

Creation defaults are not applied during partial updates.

Empty updates and unknown fields are rejected.

The venue identifier, provider identifier and activation
status cannot be modified through this endpoint.

Successful updates return HTTP 200.

Missing or non-owned venues return HTTP 404.

## Venue Deactivation

### DELETE /api/venues/:venueId

Sets isActive to false without permanently deleting
the venue.

Deactivated venues are excluded from public discovery
and public venue details.

Existing images, events and bookings remain preserved.

The endpoint does not automatically cancel existing
bookings or modify booking statuses.

Successful deactivation returns HTTP 200.

## Venue Reactivation

### PATCH /api/venues/:venueId/reactivate

Sets isActive to true.

No request body is required.

The venue becomes publicly visible again when its
provider remains approved and its user account remains
active with the PROVIDER role.

Repeated reactivation requests are supported.

Successful reactivation returns HTTP 200.

## Venue Image Management

### POST /api/venues/:venueId/images

Adds an image to an active venue owned by the
authenticated approved provider.

Example:

```json
{
  "url": "https://example.com/venue.jpg",
  "altText": "Main venue hall",
  "isPrimary": true,
  "sortOrder": 0
}
```

Validation:

- URL must use HTTP or HTTPS.
- URL must not contain embedded credentials.
- Maximum URL length is 2048 characters.
- Alternative text is optional, maximum 300 characters.
- isPrimary must be a boolean.
- sortOrder must be an integer from 0 to 2147483647.

Default values:

- isPrimary: false
- sortOrder: 0

Successful creation returns HTTP 201.

The API stores image URLs and metadata.
It does not upload or download image files.

### PATCH /api/venues/:venueId/images/:imageId

Updates existing image metadata.

Example:

```json
{
  "altText": "Updated venue image",
  "isPrimary": true,
  "sortOrder": 2
}
```

Editable fields:

- url
- altText
- isPrimary
- sortOrder

Omitted fields remain unchanged.

The image must belong to the specified venue,
and the venue must belong to the authenticated provider.

Image updates are permitted for inactive owned venues.

Successful updates return HTTP 200.

### DELETE /api/venues/:venueId/images/:imageId

Removes an image record from an owned venue.

Image removal is permitted for inactive owned venues.

Removing an image record does not delete files
from an external image hosting service.

Successful removal returns HTTP 200.

## Primary Image Management

When an image is created or updated with isPrimary
set to true, other primary images of the same venue
are demoted within the same transaction.

Image creation, updates and removal use PostgreSQL
row locking on the parent venue.

This serializes image modifications through these
API endpoints.

A venue may have zero primary images.

Removing or demoting a primary image does not
automatically promote another image.

Images are returned in ascending sortOrder,
with their identifiers used as a secondary sort field.

Primary image protection is implemented at the API
transaction level. It is not enforced by a database
unique constraint.

Existing inconsistent primary image records are not
automatically repaired unless a primary image is
explicitly assigned.

## Response Format

Successful responses use:

```json
{
  "success": true,
  "data": {}
}
```

Management responses may also include a message.

Validation errors use:

```json
{
  "success": false,
  "message": "Invalid venue data",
  "errors": {}
}
```

The errors field is included where field-level
validation information is available.

### HTTP Status Codes

| Status | Meaning |
| --- | --- |
| 200 | Successful retrieval or modification |
| 201 | Successful creation |
| 400 | Invalid input or identifier |
| 401 | Missing or invalid authentication |
| 403 | Insufficient role or provider approval |
| 404 | Missing, unavailable or non-owned resource |
| 500 | Unexpected server error |

## Automated Verification

Dedicated test files:

- src/tests/venue.validator.test.ts
- src/tests/venue.integration.test.ts
- src/tests/venue.edge-cases.integration.test.ts

Verified dedicated test results:

| Test Category | Passed | Failed |
| --- | --- | --- |
| Venue validation | 174 | 0 |
| Venue integration | 88 | 0 |
| Venue edge cases | 12 | 0 |
| Total | 274 | 0 |

Integration tests use the isolated PostgreSQL database
gather_pr16_test and uniquely identified fixtures.

Verified scenarios include:

- Authentication and authorization.
- Provider ownership isolation.
- Public marketplace visibility.
- Multi-occasion venue discovery.
- Strict input and identifier validation.
- All eight sorting options.
- Deterministic pagination for equal sorting values.
- Partial update field preservation.
- Non-default currency preservation.
- Image metadata management.
- Concurrent primary image creation.
- Concurrent primary image promotion.
- Concurrent image creation and promotion.
- Venue deactivation and reactivation.
- Preservation of all six booking statuses.
- Preservation of linked events.
- Suspended provider restrictions.
- Inactive account restrictions.

## Compatibility and Limitations

Existing endpoint paths and successful response
structures are preserved.

Invalid pagination values are rejected rather than
silently corrected.

Unknown request fields and query parameters are rejected.

Venue and image identifiers must be valid UUIDs.

Frontend demonstration identifiers such as venue-001
are not valid backend venue identifiers.

Price filters and sorting compare stored numeric
amounts without currency conversion.

Venue deactivation does not replace booking cancellation
or availability management.

No database schema changes, migrations or additional
dependencies are required for these improvements.

Frontend integration, production load testing and
database-level primary image uniqueness are outside
the verified scope of this implementation.
