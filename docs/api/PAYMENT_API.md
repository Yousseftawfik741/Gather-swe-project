# Payment API

Customers pay for confirmed bookings through Paymob. Gather never receives or stores card details. The amount always comes from the database, not from the website.

Base address: `/api/payments`

| Method | Address | Who |
|---|---|---|
| POST | `/bookings/:bookingId/initiate` | Customer who owns the booking |
| GET | `/bookings/:bookingId/status` | Customer who owns the booking |
| POST | `/paymob/webhook` | Paymob, with a valid signature |

## Start a payment

`POST /api/payments/bookings/:bookingId/initiate`

```json
{ "type": "DEPOSIT", "phoneNumber": "+201000000000" }
```

- `type` is `DEPOSIT` or `FULL`. A deposit is 25% of the total and can be paid once. `FULL` pays everything that is still due, so it is also used for the balance after a deposit.
- `phoneNumber` must be in international format. Paymob needs it for the payment page.

The answer is `201` with `paymentId`, `bookingId`, `type`, `status`, `amount`, `currency` and `checkoutUrl`. Send the customer to `checkoutUrl`.

| Code | Reason |
|---|---|
| 400 | Wrong booking ID, payment type or phone number, or the booking needs a full payment |
| 401, 403 | Not signed in, or not a customer |
| 404 | Booking not found, or it belongs to someone else |
| 409 | The provider has not confirmed the booking, a payment is already waiting, the deposit was already paid, or the booking is fully paid |

If Paymob does not answer clearly, the payment stays `PENDING` and a new one is refused. This prevents charging the customer twice.

## Payment status

`GET /api/payments/bookings/:bookingId/status`

Returns `totalAmount`, `paidAmount`, `pendingAmount`, `remainingAmount`, `depositAmount`, `paymentStatus` (`UNPAID`, `PARTIALLY_PAID` or `PAID`), `paymentInProgress`, `canPayFull`, `canPayDeposit` and the list of `payments`.

For 30 minutes after a payment starts, the same browser also receives `checkoutUrl`, so the customer can return to the payment page.

## Paymob result

`POST /api/payments/paymob/webhook?hmac=...`

Paymob calls this address after a payment. The API checks the signature, the integration ID, the order, the amount and the currency before it changes anything.

| Result | What happens |
|---|---|
| Paid | The payment becomes `SUCCEEDED` |
| Payment failed | The payment stays `PENDING` and the failure reason is saved |
| Same result sent again | `200`, nothing changes |
| Pending, refunded or voided transaction | `200`, nothing changes |
| Missing or wrong signature | `400` or `401`, nothing changes |
| Wrong integration, amount, currency or order | Refused, nothing changes |

An operator can close an old unpaid order with `backend/scripts/reconcile-expired-checkout.cjs`. See [final release verification](../testing/FINAL_RELEASE_VERIFICATION.md#3-payment-recovery-and-duplicate-prevention).

## Settings

Set these on the server. Never save real values in the repository.

| Name | Use |
|---|---|
| `PAYMOB_BASE_URL` | Paymob address, normally `https://accept.paymob.com` |
| `PAYMOB_SECRET_KEY` | Starts payments |
| `PAYMOB_PUBLIC_KEY` | Opens the payment page |
| `PAYMOB_INTEGRATION_ID` | The payment method. Results from any other ID are refused |
| `PAYMOB_HMAC_SECRET` | Checks the signature of each result |
| `PAYMOB_NOTIFICATION_URL` | Public HTTPS address of `/api/payments/paymob/webhook` |
| `PAYMOB_REDIRECTION_URL` | Page the customer returns to |

## Tests

Automated tests cover starting payments, deposits, repeated requests, signatures and results: [payment-initiation](../../backend/src/tests/payment-initiation.integration.test.ts) and [payment-webhook](../../backend/src/tests/payment-webhook.integration.test.ts).

A real payment in the Paymob sandbox and a result delivered by Paymob to the live website are not recorded yet.
