# Sequence diagrams

## 1. Sign in

```mermaid
sequenceDiagram
  actor U as User
  participant W as Website
  participant A as API
  participant D as Database
  U->>W: Enter email and password
  alt Customer
    W->>A: POST /api/auth/login
  else Provider
    W->>A: POST /api/auth/partner/login
  else Administrator
    W->>A: POST /api/auth/admin/login
  end
  A->>A: Check rate limit and input
  A->>D: Find account
  D-->>A: Account
  alt Correct password and active account
    A-->>W: Session cookie and role
    W-->>U: Open the page for this role
  else Wrong details or wrong sign-in page
    A-->>W: 401
    W-->>U: Show an error
  end
```

## 2. Provider and listing approval

```mermaid
sequenceDiagram
  actor P as Provider
  participant A as API
  participant D as Database
  actor M as Administrator
  P->>A: POST /api/auth/partner/register
  A->>D: Save provider as PENDING
  M->>A: PATCH /api/providers/{id}/status
  A->>D: Set provider to APPROVED
  P->>A: POST /api/venues
  A->>D: Save venue as PENDING
  M->>A: PATCH /api/admin/venues/{id}/status
  alt Approved
    A->>D: Set APPROVED and notify provider
    Note over D: Venue appears in the marketplace
  else Rejected with a reason
    A->>D: Set REJECTED and notify provider
  end
```

## 3. Create an event and send booking requests

```mermaid
sequenceDiagram
  actor C as Customer
  participant W as Website
  participant A as API
  participant D as Database
  C->>W: Fill in the event builder
  W->>A: POST /api/event-drafts
  A->>D: Save draft
  C->>W: Choose venue and services
  W->>A: POST /api/event-drafts/{id}/selections
  A->>D: Save selections with server prices
  C->>W: Finish the draft
  W->>A: POST /api/event-drafts/{id}/complete
  A->>D: Create event and move the selections
  C->>W: Submit bookings
  W->>A: POST /api/events/{id}/selections/submit
  A->>D: Check prices and availability in one transaction
  alt Everything is available
    A->>D: Create bookings and notify providers
    A-->>W: Bookings created
  else Price or time changed
    A->>D: Roll back
    A-->>W: 409, show the updated review
  end
```

## 4. Confirm and pay for a booking

```mermaid
sequenceDiagram
  actor P as Provider
  actor C as Customer
  participant A as API
  participant D as Database
  participant M as Paymob
  P->>A: PATCH /api/bookings/provider/{id}/decision
  A->>D: Set CONFIRMED and notify customer
  C->>A: POST /api/payments/bookings/{id}/initiate
  A->>D: Save one PENDING payment
  A->>M: Create payment intention
  M-->>A: Checkout link
  A-->>C: Open the checkout page
  C->>M: Pay the deposit, the full price or the balance
  M->>A: POST /api/payments/paymob/webhook
  A->>A: Check signature, integration, order, amount and currency
  alt Valid and paid
    A->>D: Set payment to SUCCEEDED
  else Valid, but the payment failed
    A->>D: Keep PENDING and save the failure reason
  else Invalid signature or data
    A-->>M: Rejected, nothing changes
  end
  C->>A: GET /api/payments/bookings/{id}/status
  A-->>C: Paid and remaining amounts
```

## 5. Invite a guest and check in

```mermaid
sequenceDiagram
  actor C as Customer
  actor G as Guest
  participant A as API
  participant D as Database
  C->>A: POST /api/events/{id}/guests/{guestId}/invitations
  A->>D: Save only a digest of the token
  A-->>C: Private link, shown once
  C->>G: Share the link
  G->>A: POST /api/guest-invitations/details
  A-->>G: Event name, date and RSVP status
  G->>A: POST /api/guest-invitations/respond
  A->>D: Save ACCEPTED or DECLINED
  C->>A: POST /api/events/{id}/guests/{guestId}/qr
  alt Guest accepted
    A-->>C: QR pass
  else Not accepted
    A-->>C: 409, no pass
  end
  C->>A: POST /api/events/{id}/check-ins
  alt Valid pass for this event
    A->>D: Save one check-in
  else Expired, replaced, already used or other event
    A-->>C: Rejected
  end
```
