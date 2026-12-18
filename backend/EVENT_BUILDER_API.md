# Gather — Event Builder, Venue Packages, Budget and Expenses API

## Scope

Backend implementation for Issues #38 and #52 on `feature/event-builder-api`. This reference complements EVENTS_API.md, EVENT_DRAFT_API.md, BOOKING_API.md and VENUE_API.md. It describes the newly implemented endpoints and their interaction with existing Events, Event Draft, External Venue, Advanced Availability and Booking flows. Authenticated frontend integration is a separate task.

Base URL: `http://localhost:5000/api` when the backend uses port 5000; use the actual configured backend port.

## Authentication and response conventions

Event/draft selections, review, booking submission, budget and expenses require the existing authenticated session cookie and the owner of the event or draft. Send credentials with frontend fetch requests (`credentials: "include"`). Public venue package listing does not require login; writes require an approved provider who owns the venue. All route IDs are UUIDs. Server-generated identifiers must be used instead of demo local-storage IDs.

Success responses use:

```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {}
}
```

Errors use `success: false` and a `message`. Validation failures may include `errors`; stale selection reviews return a replacement review in `data.review`. Do not rely on message text as a stable error identifier.

| HTTP status | Meaning |
|---|---|
| 200 | Successful read, mutation or supported replay |
| 201 | Newly created selection, package, expense, payment, refund, adjustment or booking submission |
| 400 | Malformed UUID, unsupported field, invalid amount, date or request body |
| 401 | Missing or invalid authentication |
| 403 | Role or provider authorization failure where applicable |
| 404 | Resource missing or not accessible by the authenticated owner |
| 409 | Financial, lifecycle, availability, duplicate or stale-review conflict |
| 500 | Unexpected server error |

Financial and selection routes set `Cache-Control: no-store`. Write bodies are strict; do not send client-controlled owner IDs, financial totals, internal statuses or prices where the endpoint does not explicitly accept them.

### Money and dates

New financial endpoints accept decimal strings with a maximum of 10 integer digits and two fractional digits (maximum 9999999999.99). No exponent notation, commas or leading zeros other than zero itself. Budgets and venue package prices may be zero; expense, payment and refund amounts must be strictly positive. Adjustment deltas must be nonzero and may be signed. Decimal values are returned as strings; financial summaries use two fractional digits. Currency is assigned by the server from the event/draft or venue, and cannot be overridden in these requests. No currency conversion occurs. Existing Events and Event Draft validators retain their documented input types, including numeric draft plannedBudget.

Dates accepted by these new endpoints are ISO 8601 date-times with an explicit UTC offset or Z. Use the event's configured timezone for display. Do not send naive local timestamps.

## Event selections

### Routes

Both parent groups support selection lifecycle endpoints:

| Method | Event path | Draft path |
|---|---|---|
| GET | /events/:id/selections | /event-drafts/:id/selections |
| POST | /events/:id/selections | /event-drafts/:id/selections |
| PATCH | /events/:id/selections/:selectionId | /event-drafts/:id/selections/:selectionId |
| DELETE | /events/:id/selections/:selectionId | /event-drafts/:id/selections/:selectionId |
| GET | /events/:id/review | /event-drafts/:id/review |

Paths in this document are relative to /api.

Create a selection with exactly one of venueId, venuePackageId or servicePackageId. Optional scheduledAt is an ISO timestamp or null:

```json
{
  "servicePackageId": "11111111-1111-4111-8111-111111111111",
  "scheduledAt": "2027-06-15T10:00:00+03:00"
}
```

For an incomplete draft, scheduledAt may be omitted or null. A schedule is required before submission. PATCH accepts at most one resource identifier and/or scheduledAt; send at least one field. DELETE changes a SELECTED selection to REMOVED; it is not a hard deletion. A repeat removal returns the existing removed record. Submitted selections are historical and cannot be removed or edited as ordinary selections.

Selection list returns the historical records with related venue/package/booking data when present. Use status and supersededAt to distinguish current selections from history. Status values: SELECTED, SUBMITTED and REMOVED. Do not reset a SUBMITTED selection to SELECTED.

Prices are retrieved from the marketplace by the server. Event type compatibility, active providers and resources, matching currency, duplicate prevention and availability are enforced by the backend. Draft selection estimates are recalculated. External venues remain separate descriptive fields on the event/draft; an external venue is not a marketplace venue identifier and independent service bookings remain supported.

### Review and atomic submission

GET /events/:id/review or GET /event-drafts/:id/review may omit selectionIds to review active selections or pass one or multiple selectionIds query parameters, e.g. `?selectionIds=UUID1&selectionIds=UUID2` (substitute real UUIDs). The maximum explicit list is 50 unique IDs.

Review data includes:

- kind, parentId, eventType, currency, startDate, endDate and timeZone;
- items with selectionId, resource identifiers, resourceName, scheduledAt, estimatedPrice, currentPrice, priceChanged, directService and includedServices;
- selectionIds, estimatedTotal, currentTotal, hasPriceChanges, warnings, canSubmit and reviewFingerprint.

Use the latest server review for confirmation. A draft review is not a booking submission. First complete the draft using the existing POST /event-drafts/:id/complete endpoint (no additional payload), then use the returned Event ID. Draft completion transfers budget, currency, external venue data and selection history without creating bookings. Repeated completion returns the same event.

POST /events/:id/selections/submit:

```json
{
  "selectionIds": ["11111111-1111-4111-8111-111111111111"],
  "reviewFingerprint": "<64 lowercase hexadecimal characters returned by review>"
}
```

Submit one to 50 distinct IDs matching the review. The server validates live data, availability, price, event schedule and shared booking constraints in one serializable transaction. If any booking fails, all booking, selection and notification changes in that submission roll back. A new submission returns 201 with replayed: false, selectionIds and bookings. A valid replay returns 200 with replayed: true and the existing bookings. The frontend must not recreate bookings on retry.

A stale fingerprint returns 409 with a fresh review in data.review; show updated amounts/warnings and require explicit reconfirmation. The review itself does not reserve availability.

Only one active venue booking is permitted per event. Venue package included services reserve the linked service at the venue event start, respecting package duration and fitting within the venue period. Included services are immutable booking snapshots, not separate charged bookings. Independent service packages continue to follow service-level conflict rules and Advanced Availability.

### Explicit rebooking

POST /events/:id/selections/:selectionId/rebook accepts an optional scheduledAt only; an empty object is valid. The predecessor must be a submitted selection whose booking is CANCELLED. Rebooking creates or retrieves a replacement selection while retaining predecessor history and linkage. A replacement requires review and submission again; nothing is automatically paid or booked by the rebook endpoint.

## Venue packages

| Method | Path | Access |
|---|---|---|
| GET | /venues/:venueId/packages | Public active packages |
| POST | /venues/:venueId/packages | Approved owning provider |
| PATCH | /venues/:venueId/packages/:packageId | Approved owning provider |

Create example:

```json
{
  "name": "Wedding package",
  "description": "Venue and included services",
  "price": "25000.00",
  "servicePackageIds": ["11111111-1111-4111-8111-111111111111"]
}
```

Name: trimmed nonblank, maximum 200 characters. Description: optional nullable, trimmed nonblank when provided, maximum 2000 characters. servicePackageIds is required on creation, accepts an empty array for a venue-only package and allows at most 50 unique UUIDs. Only eligible active service packages owned by the same provider, in the same currency, may be included; duplicate underlying services are rejected. Currency inherits the venue.

PATCH accepts any of name, description, price, servicePackageIds, isActive (boolean); at least one field is required. To deactivate, send {"isActive": false}. No historical package or booking snapshots are deleted. Public listing hides inactive or ineligible packages. Package data includes services with nested servicePackage details, and decimal prices are serialized as strings.

## Event budget

| Method | Path |
|---|---|
| GET | /events/:id/budget |
| PATCH | /events/:id/budget |

PATCH body: `{"plannedBudget":"25000.00"}`. Use null to clear the budget, or "0" for a zero budget. Planned budget cannot be edited for COMPLETED or CANCELLED events; historical budget reads remain available.

Response data:

| Field | Meaning |
|---|---|
| eventId, currency | Event financial identity |
| plannedBudget | Configured budget or null |
| unsubmittedEstimatedCost | Active, unsubmitted selection estimates |
| committedBookingCost | PENDING, CONFIRMED and CANCELLATION_REQUESTED booking costs |
| completedBookingCost | COMPLETED booking costs |
| cancellationFees | Completed cancellation fees for CANCELLED bookings |
| activeManualExpenseCost | All ACTIVE manual expenses |
| incurredManualExpenseCost | Active expenses with incurredAt |
| plannedManualExpenseCost | Active expenses without incurredAt |
| actualRecordedCost | Completed booking cost + cancellation fees + incurred manual expenses |
| forecastCost | Committed + completed booking costs + cancellation fees + active manual expenses + unsubmitted estimated costs |
| remainingBudget | plannedBudget minus forecastCost, or null |
| overBudget | true if remainingBudget is negative, or null if unset |
| manualPaid | Recorded manual payments + adjustments - succeeded refunds |
| pendingManualRefunds | Pending refund reservations |
| onlinePaid | SUCCEEDED online Payment amounts |
| totalPaid | manualPaid + onlinePaid |

REJECTED booking costs and CANCELLED booking base prices are excluded from forecast. A cancelled booking's completed cancellation fees are counted once. Submitted selections are not added to their linked booking costs. Payment totals are separate from cost totals and must not be added to forecastCost. Void expenses are excluded from costs, while retained ledger history remains auditable. Legacy currency inconsistencies result in a reconciliation conflict instead of silent conversion.

## Manual expenses

| Method | Path |
|---|---|
| GET | /events/:id/expenses |
| POST | /events/:id/expenses |
| GET | /events/:id/expenses/:expenseId |
| PATCH | /events/:id/expenses/:expenseId |
| POST | /events/:id/expenses/:expenseId/void |

Create example:

```json
{
  "category": "Transport",
  "description": "Guest transport",
  "amount": "2500.00",
  "incurredAt": "2027-06-15T09:00:00+03:00"
}
```

category: trimmed nonblank up to 100 characters. description: trimmed nonblank up to 1000 characters. amount: positive decimal string. incurredAt: optional nullable date-time; null identifies a planned rather than incurred expense. PATCH accepts any of those four fields, with at least one provided. Currency and creator are server-assigned. Manual expenses are not payments for existing marketplace bookings; do not duplicate marketplace booking costs as expenses.

List returns ACTIVE and VOIDED historical expense records. Each returned expense contains its own metadata, amount, paid, pendingRefunds, outstandingAmount and paymentCount. Editing a VOIDED expense is prohibited. Amount cannot be reduced below effective payments. Financial reconciliation is allowed for finalized events in the current implementation, even though planned budget editing is restricted.

Void example: `{"reason":"Expense no longer required"}` (trimmed nonblank, maximum 1000 characters). Void is allowed only when effective paid balance and pending refunds are both zero. It records voidedById, voidedAt and voidReason and preserves the expense and associated financial history. Repeating the same reason returns the existing voided record; a different reason conflicts. No expense DELETE endpoint exists.

## Manual expense payment ledger

All of these routes require ownership and event/expense/payment scope. This is independent of the existing Paymob online Payment API. No external transfer or gateway refund is initiated: these endpoints record manual financial operations.

| Method | Path |
|---|---|
| GET | /events/:id/expenses/:expenseId/payments |
| POST | /events/:id/expenses/:expenseId/payments |
| POST | /events/:id/expenses/:expenseId/payments/:paymentId/refunds |
| PATCH | /events/:id/expenses/:expenseId/payments/:paymentId/refunds/:refundId |
| POST | /events/:id/expenses/:expenseId/payments/:paymentId/adjustments |

### Record payment

```json
{
  "amount": "1000.00",
  "paidAt": "2027-06-14T12:00:00+03:00",
  "idempotencyKey": "client-generated-unique-operation-key"
}
```

Idempotency keys are trimmed, nonblank strings up to 200 characters. Generate one unique key per intended financial operation and reuse exactly the same key and payload for a network retry. Payment keys are scoped to the expense; refund and adjustment keys are scoped to the payment in their respective records. Same key and same payload returns 200 with the existing record; different payload returns 409. New records return 201. Existing keys can be replayed after an expense is voided, but new operations cannot be made against voided expenses.

Payments cannot exceed the outstanding amount. The original payment amount, timestamp and record are preserved. GET data contains expenseId, currency, expenseAmount, status, paid, pendingRefunds, outstandingAmount and payments. Each payment includes amount, adjustedAmount, paid, succeededRefunds, pendingRefunds, refundableAmount plus nested refunds and adjustments.

### Record and finalize a refund

POST refund body:

```json
{
  "amount": "200.00",
  "reason": "Partial return",
  "idempotencyKey": "client-generated-refund-key"
}
```

Reason is trimmed nonblank, maximum 1000 characters. A refund is created as PENDING. The amount reserves the available refundable payment balance but does not reduce paid totals until it succeeds. The sum of pending reservations and successful refunds cannot exceed the adjusted payment amount.

PATCH refund body for an actual successful refund:

```json
{
  "status": "SUCCEEDED",
  "refundedAt": "2027-06-15T12:00:00+03:00"
}
```

refundedAt must not precede paidAt. Other allowed finalization bodies are {"status":"FAILED"} and {"status":"CANCELLED"}, with no refundedAt. These release the reservation. Once finalized, a refund cannot be changed to another state or given another timestamp. An identical finalization is replayable. Repeating the original creation key retrieves the existing refund, including its current status.

### Record a signed correction

```json
{
  "amountDelta": "-50.00",
  "reason": "Corrected recorded payment amount",
  "idempotencyKey": "client-generated-adjustment-key"
}
```

Use a positive delta to increase and negative delta to decrease the recorded effective amount. Zero is rejected. Reason max 1000, key max 200. A correction cannot make the effective payment negative, invalidate settled or pending refunds, or cause total paid to exceed the expense amount. The adjustment is an immutable separate record. No original Payment or ExpensePayment record is overwritten.

Payment, refund, adjustment, expense update and void operations use serializable transactions and bounded retries. Concurrent payments, refunds and adjustments cannot exceed their available balances. Concurrent duplicate keys resolve to a single record plus a successful replay.

## Lifecycle and preservation

- Event/draft deletion is restricted when historical selections or relevant financial relations exist; existing deletion constraints remain in place.
- Event type/date changes that conflict with active bookings are rejected; booking protections remain intact.
- Draft completion does not submit bookings or initiate payment.
- Included service snapshots survive package membership and price changes.
- External venue support and service-only booking are preserved.
- Historical Booking, Payment, migration files, custom PostgreSQL constraints and indexes are not replaced or removed.

## Verification

As of December 18, 2026, the local development verification reported:

| Check | Result |
|---|---|
| Prisma validation and generation | Passed |
| Fresh migration deployment | 14/14 applied; schema up to date |
| Legacy migration checks | Passed, including mixed-currency rejection and history preservation |
| Event Builder lifecycle and selection targeted tests (Day 1) | 17/17 passed |
| Selection, packages, budget, expenses, ledger targeted tests (Day 2) | 44/44 passed |
| TypeScript typecheck and production build | Passed |
| Full backend regression | 804 reported tests passed; 30 suites; 0 failed, cancelled or skipped; exit code 0 |

The full regression executed 45 test files sequentially against the newly created isolated local gather_event_builder_regression_test database. Database-name guards in 26 temporary copied test files were adapted to that isolated database; the original tests and .env remained unchanged. The retry used a temporary valid JWT secret because the first run cancelled one existing service suite during setup. No project database migration was performed. The reported pg concurrent-client-query deprecation warning remains a future maintenance item; it did not fail this regression run.

Migration: 20261216172746_add_event_builder_budget_expenses. The project database migration requires separate team-lead authorization and coordination. Do not deploy this migration to the project database based solely on isolated test success.

## Frontend integration checklist

- Use the existing authenticated API session rather than shared demo storage for real event and guest information.
- Use server IDs, backend EventType/EventStatus values, timezone-aware dates and the existing draft completion contract.
- Distinguish marketplace resource IDs from external venue text fields.
- Do not submit a stale review or retry a financial write with a different operation key.
- Handle 400/401/404/409 responses and present fresh review data to the customer.
- Keep costs, outstanding balances, pending refunds and paid totals separate.
- Use decimal strings as specified for the new endpoints.
- Do not treat manual payment records as Paymob payments.
