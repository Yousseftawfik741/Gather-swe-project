# Test cases: Gather

## 1. Summary

| Member | Area | Cases | Number |
|---|---|---|---|
| Yasmin Abdelaziz | Events, bookings, budget and guests | TC-01 to TC-38, TC-97, TC-98 | 40 |
| Omar Hatem | Accounts, marketplace, approval and payments | TC-39 to TC-60 | 22 |
| Youssef Tawfik | Frontend accounts, discovery, event workspace and checkout | TC-61 to TC-78, TC-101 to TC-105 | 23 |
| Mohamed Mostafa | Venues, services, provider and administrator pages | TC-79 to TC-96, TC-99, TC-100 | 20 |

Of the 105 documented cases, 102 automated cases and 2 pipeline cases passed. TC-38 has partial live acceptance results: verified account access, event/booking workflow, confirmation, notifications, scheduling validation and listing rejection passed. No confirmed new defect was reported. The remaining unverified steps are identified in section 3.

**Evidence for "Pass":** [GitHub Actions run 52331907615](https://github.com/Yousseftawfik741/Gather-swe-project/actions/runs/52331907615) on commit `bf85fe3`, 28 December 2026. The complete backend and frontend test suites passed in that run. TC-99 and TC-100 are merged in PR #114. [Run 52391863997](https://github.com/Yousseftawfik741/Gather-swe-project/actions/runs/52391863997) on `42afd16` passed backend CI, 108 frontend suites / 2,347 frontend regression tests and the additional live-only regression (4 suites / 13 tests). TC-97, TC-98 and TC-101 are now merged in `13a88b8`. Local verification passed all five booking-completion integration tests, 111 targeted frontend tests across eight suites, backend typecheck and frontend production build. [Run 52405294438](https://github.com/Yousseftawfik741/Gather-swe-project/actions/runs/52405294438) passed backend CI and all 109 frontend regression suites / 2,348 tests, the additional 4 suites / 13 live-only regression tests, and frontend production build. The public marketplace verification passed for 20 venues, 110 services and 330 service packages; this does not constitute TC-38.

**Latest release evidence:** [GitHub Actions run 52422211229](https://github.com/Yousseftawfik741/Gather-swe-project/actions/runs/52422211229) on application revision `e6366d0` passed 111 frontend suites / 2,365 tests, the additional 4 suites / 13 tests, 879 primary backend tests and 86 isolated event-builder backend tests, both builds/typecheck, container publication, production update and health verification. See the [final release verification](FINAL_RELEASE_VERIFICATION.md) for browser samples and the remaining manual checks.

The member listed is responsible for the area. These cases are a selection. Automated and live acceptance evidence are recorded separately. The final documentation CI in [run 52571306963](https://github.com/Yousseftawfik741/Gather-swe-project/actions/runs/52571306963) also passed with zero automated failures.

### How to run the tests

Use the two local test databases described in the [README](../../README.md). Never use the production database.

```bash
cd backend
npm test

cd ../frontend
npm test -- --watchAll=false --runInBand
```

## 2. Cases by member

### 2.1 Yasmin Abdelaziz: events, bookings, budget and guests

TC-01 to TC-38 keep the numbers used in the project report.

| ID | Requirement | Scenario | Expected result | Automated test | Result |
|---|---|---|---|---|---|
| TC-01 | FR-22 | Create, list, open, update and delete an event | Each action succeeds for the owner | [event.router](../../backend/src/tests/event.router.test.ts): Update event | Pass |
| TC-02 | FR-22 | Send an empty title, wrong type, bad dates or an owner ID | Request is rejected | [event.validator](../../backend/src/tests/event.validator.test.ts): Reject end date before start date | Pass |
| TC-03 | FR-22 | Delete an event that has bookings | Deletion is refused | [event.deletion](../../backend/src/tests/event.deletion.test.ts): Prevent deletion with linked bookings | Pass |
| TC-04 | FR-24 | Create an event with an external venue, then clear it | Venue details are saved, then removed | [external-venue.integration](../../backend/src/tests/external-venue.integration.test.ts): clears external venue fields using null | Pass |
| TC-05 | FR-23 | Another user completes or deletes a draft | Request is refused | [event-builder-lifecycle.integration](../../backend/src/tests/event-builder-lifecycle.integration.test.ts): rejects unauthorized completion and deletion | Pass |
| TC-06 | FR-23 | Complete the same draft twice | The same event is returned, with no duplicates | [event-builder-lifecycle.integration](../../backend/src/tests/event-builder-lifecycle.integration.test.ts): repeated completion returns the same event and does not duplicate selections | Pass |
| TC-07 | FR-23 | Delete a draft that has selection history | Deletion is refused and history stays | [event-builder-lifecycle.integration](../../backend/src/tests/event-builder-lifecycle.integration.test.ts): rejects deleting an incomplete draft with selection history | Pass |
| TC-08 | FR-26 | Submit a selection without a date | Submission is refused and no booking is made | [event-builder-selection.integration](../../backend/src/tests/event-builder-selection.integration.test.ts): rejects submission of an unscheduled selection | Pass |
| TC-09 | FR-27 | One item in a group booking overlaps another booking | Everything is rolled back | [event-builder-selection.integration](../../backend/src/tests/event-builder-selection.integration.test.ts): rolls back all bookings, selection changes and notifications on overlap | Pass |
| TC-10 | FR-27 | Send the same confirmed submission twice | Only one booking exists | [event-builder-selection.integration](../../backend/src/tests/event-builder-selection.integration.test.ts): creates one booking at the confirmed live price and replays safely | Pass |
| TC-11 | FR-34 | Rebook a cancelled selection | A new booking is made and the old record stays | [event-builder-selection.integration](../../backend/src/tests/event-builder-selection.integration.test.ts): requires explicit rebooking of cancelled selections and preserves predecessor | Pass |
| TC-12 | FR-11 | Change a venue package after it was booked | The old booking keeps its original content | [venue-package-api.integration](../../backend/src/tests/venue-package-api.integration.test.ts): package membership and price changes preserve submitted booking history | Pass |
| TC-13 | FR-20 | A listing is restricted after the customer reviewed it | Submission is blocked | [event-builder-moderation.integration](../../backend/src/tests/event-builder-moderation.integration.test.ts): moderation after review blocks submission without side effects | Pass |
| TC-14 | FR-32 | Change a service duration after it was booked | The original booked time stays protected | [event-builder-moderation.integration](../../backend/src/tests/event-builder-moderation.integration.test.ts): direct service duration snapshots protect direct and package conflicts and provider schedule edits | Pass |
| TC-15 | FR-40 | Event has selections, bookings and expenses | Each cost is counted once | [event-budget.integration](../../backend/src/tests/event-budget.integration.test.ts): counts selection, committed, completed, cancelled and expense costs exactly once | Pass |
| TC-16 | FR-43 | Event has payments, adjustments and refunds | Paid amounts are shown separately from costs | [event-budget.integration](../../backend/src/tests/event-budget.integration.test.ts): accounts for succeeded online payments, adjustments and refunds separately from costs | Pass |
| TC-17 | FR-40 | Enter an invalid budget | Request is rejected | [event-budget.integration](../../backend/src/tests/event-budget.integration.test.ts): rejects invalid amounts and injected financial fields, preserving legacy currency | Pass |
| TC-18 | FR-41 | Reduce an expense below what was already paid | Change is refused | [event-expense.integration](../../backend/src/tests/event-expense.integration.test.ts): preserves paid expenses and prevents reductions below effective payments | Pass |
| TC-19 | FR-41 | Void a fully refunded expense | Payment and refund history stays | [event-expense.integration](../../backend/src/tests/event-expense.integration.test.ts): retains payment and refund history when voiding a fully refunded expense | Pass |
| TC-20 | FR-42 | Two payments are recorded at the same time | The total never exceeds the expense | [expense-payment.integration](../../backend/src/tests/expense-payment.integration.test.ts): prevents concurrent payments from exceeding the expense amount | Pass |
| TC-21 | FR-42 | Two refunds are recorded at the same time | Refunds never exceed the payment | [expense-payment.integration](../../backend/src/tests/expense-payment.integration.test.ts): prevents concurrent refund reservations from exceeding the original payment | Pass |
| TC-22 | FR-44 | Repeat a group name or use another list's guest | Request is rejected | [event-planning.integration](../../backend/src/tests/event-planning.integration.test.ts): group names are unique per planning list and guests are scoped | Pass |
| TC-23 | FR-47 | Import a CSV file with commas and quotes | Guests are read correctly | [guest-csv](../../backend/src/tests/guest-csv.test.ts): imports UTF-8 BOM, CRLF, commas and escaped quotes | Pass |
| TC-24 | FR-47 | Export guests whose names look like formulas | Formulas are made harmless | [event-planning.integration](../../backend/src/tests/event-planning.integration.test.ts): imports validated CSV atomically and exports redacted formula-safe data | Pass |
| TC-25 | FR-48 | Create the default checklist twice | Tasks are not duplicated and progress is kept | [event-planning.integration](../../backend/src/tests/event-planning.integration.test.ts): initializes checklist once, tracks progress and preserves archived templates | Pass |
| TC-26 | FR-23 | Complete a draft that has guests and tasks | They move to the event unchanged | [event-planning.integration](../../backend/src/tests/event-planning.integration.test.ts): transfers guest IDs, group IDs, checklist history and guest count on completion | Pass |
| TC-27 | FR-45 | Issue an invitation | Only a digest of the token is stored | [guest-invitation.integration](../../backend/src/tests/guest-invitation.integration.test.ts): issues a one-time raw invitation token and stores only its digest | Pass |
| TC-28 | FR-45 | Guest answers twice, then changes the answer | Same answer is accepted; a different one is refused | [guest-invitation.integration](../../backend/src/tests/guest-invitation.integration.test.ts): public RSVP is idempotent and conflicting terminal responses are rejected | Pass |
| TC-29 | FR-46 | Use an old pass or one from another event | Check-in is refused | [guest-invitation.integration](../../backend/src/tests/guest-invitation.integration.test.ts): QR credentials rotate and expire and cannot be scanned across events | Pass |
| TC-30 | FR-46 | Check in the same guest twice at the same moment | One attendance record exists | [guest-invitation.integration](../../backend/src/tests/guest-invitation.integration.test.ts): concurrent scans create exactly one attendance record | Pass |
| TC-31 | FR-45 | Use a revoked or expired invitation | Request is refused | [guest-invitation.integration](../../backend/src/tests/guest-invitation.integration.test.ts): revocation, expiry, reissue and archival invalidate pending tokens | Pass |
| TC-32 | FR-45 | Send too many public invitation requests | Further requests are limited | [guest-invitation.integration](../../backend/src/tests/guest-invitation.integration.test.ts): public invitation requests are rate limited | Pass |
| TC-33 | FR-43 | Export the event summary | Totals match and no guest contacts appear | [guest-invitation.integration](../../backend/src/tests/guest-invitation.integration.test.ts): event summary reconciles same budget and stats without contacts or credentials | Pass |
| TC-34 | FR-50 | Open another user's notification | Request is refused | [notification.integration](../../backend/src/tests/notification.integration.test.ts): prevents access to another user | Pass |
| TC-35 | FR-52 | Apply all 24 migrations to an empty database | All migrations succeed | CI pipeline. Step: Prepare isolated databases | Pass |
| TC-36 | NFR-12 | Check types and build the backend | No errors | CI pipeline. Steps: npm run build, npm run typecheck | Pass |
| TC-37 | FR-49 | Send a table over capacity, or one guest at two tables | Seating plan is rejected | [event-seating.validator](../../backend/src/tests/event-seating.validator.test.ts): rejects over-capacity tables | Pass |
| TC-38 | FR-51 | Complete the three journeys in section 3 on the live website | Every step works | Manual, section 3; account access and 12 transactional acceptance checks reported passed | **Partial pass — remaining steps not verified** |
| TC-97 | FR-13 | Provider completes a booking after the event ended | Booking becomes completed once, and the customer can review it | [booking-completion.integration](../../backend/src/tests/booking-completion.integration.test.ts): completes a booking once, then lets the customer review it | Pass (CI) |
| TC-98 | FR-13 | Provider completes a booking before the event ended | Request is refused | [booking-completion.integration](../../backend/src/tests/booking-completion.integration.test.ts): refuses completion before the event has ended | Pass (CI) |

### 2.2 Omar Hatem: accounts, marketplace, approval and payments

| ID | Requirement | Scenario | Expected result | Automated test | Result |
|---|---|---|---|---|---|
| TC-39 | FR-01 | Register a new customer | Account is created and the password is hashed | [auth.integration](../../backend/src/tests/auth.integration.test.ts): registers a new user and securely hashes the password | Pass |
| TC-40 | FR-02 | Sign in with a wrong password | Sign-in is refused | [auth.integration](../../backend/src/tests/auth.integration.test.ts): rejects incorrect passwords | Pass |
| TC-41 | FR-02 | Use an expired session | Request is refused | [auth.middleware](../../backend/src/tests/auth.middleware.test.ts): rejects expired authentication tokens | Pass |
| TC-42 | FR-01 | Register with an email that already exists | Registration is refused | [auth.integration](../../backend/src/tests/auth.integration.test.ts): rejects duplicate email registration | Pass |
| TC-43 | FR-04 | Customer opens the administrator's user list | Access is refused | [admin-users.integration](../../backend/src/tests/admin-users.integration.test.ts): rejects customer access to user listing | Pass |
| TC-44 | FR-04 | Try to register as an administrator | No administrator account is created | [auth.integration](../../backend/src/tests/auth.integration.test.ts): authenticates administrators through the shared login without granting public administrator registration | Pass |
| TC-45 | FR-20 | Use a session after the account was deactivated | Request is refused | [auth.middleware](../../backend/src/tests/auth.middleware.test.ts): rejects previously issued tokens after account deactivation | Pass |
| TC-46 | FR-20 | Submit new listings and packages, then approve or reject them | They stay hidden until approved, and the provider is notified | [admin-moderation.integration](../../backend/src/tests/admin-moderation.integration.test.ts): reviews new listings and both package types, prevents bypass and notifies providers | Pass |
| TC-47 | FR-14 | Provider tries to approve its own account | Request is refused | [provider.integration](../../backend/src/tests/provider.integration.test.ts): prevents providers from changing their own approval status | Pass |
| TC-48 | FR-14 | Provider who is still pending creates a venue | Request is refused | [marketplace.integration](../../backend/src/tests/marketplace.integration.test.ts): prevents pending providers from creating venues | Pass |
| TC-49 | FR-20 | Suspend a provider | The provider and its venues disappear from the marketplace | [provider.integration](../../backend/src/tests/provider.integration.test.ts): hides suspended providers and their venues from public access | Pass |
| TC-50 | FR-07 | Search and filter venues | Only matching venues are returned | [marketplace.integration](../../backend/src/tests/marketplace.integration.test.ts): allows public venue search and filtering | Pass |
| TC-51 | FR-18 | Save two overlapping opening times | Request is rejected | [availability.integration](../../backend/src/tests/availability.integration.test.ts): rejects overlapping weekly availability windows | Pass |
| TC-52 | FR-16 | Provider edits another provider's venue | Request is refused | [marketplace.integration](../../backend/src/tests/marketplace.integration.test.ts): prevents another provider from updating the venue | Pass |
| TC-53 | FR-12 | Save the same favorite twice | One favorite exists | [favorite.integration](../../backend/src/tests/favorite.integration.test.ts): does not create duplicate venue favorites | Pass |
| TC-54 | FR-13 | Review a booking that is not completed | Review is refused | [review.integration](../../backend/src/tests/review.integration.test.ts): rejects reviews for bookings that are not completed | Pass |
| TC-55 | FR-39 | Two payment requests arrive together | One payment is created | [payment-initiation.integration](../../backend/src/tests/payment-initiation.integration.test.ts): Concurrent requests create only one payment intention | Pass |
| TC-56 | FR-37 | Receive a payment callback with a wrong signature | Callback is refused | [payment-webhook.integration](../../backend/src/tests/payment-webhook.integration.test.ts): Reject invalid HMAC | Pass |
| TC-57 | FR-39 | Receive the same callback twice | It is processed once | [payment-webhook.integration](../../backend/src/tests/payment-webhook.integration.test.ts): Prevent duplicate webhook processing | Pass |
| TC-58 | FR-37 | Receive a callback with a wrong amount | Callback is refused | [payment-webhook.integration](../../backend/src/tests/payment-webhook.integration.test.ts): Reject incorrect payment amount | Pass |
| TC-59 | FR-35 | Pay the deposit twice | Deposit is 25% and the second one is refused | [payment-initiation.integration](../../backend/src/tests/payment-initiation.integration.test.ts): Deposit is 25% and cannot be duplicated | Pass |
| TC-60 | FR-36 | Pay the rest after the deposit | The remaining 75% completes the payment | [payment-initiation.integration](../../backend/src/tests/payment-initiation.integration.test.ts): Remaining 75% completes payment without overpayment | Pass |

### 2.3 Youssef Tawfik: frontend accounts, discovery, event workspace and checkout

| ID | Requirement | Scenario | Expected result | Automated test | Result |
|---|---|---|---|---|---|
| TC-61 | FR-02 | Submit the sign-in form empty | An error appears for each required field | [Login](../../frontend/src/pages/Login.test.js): displays errors when required fields are empty | Pass |
| TC-62 | FR-02 | Press Sign in several times | Only one request is sent | [Login](../../frontend/src/pages/Login.test.js): prevents duplicate submissions while signing in | Pass |
| TC-63 | FR-01 | Enter two different passwords | Registration is stopped with an error | [Register](../../frontend/src/pages/Register.test.js): rejects mismatched passwords | Pass |
| TC-64 | FR-01 | Look for an administrator option when registering | Only customer and provider are offered | [AccountTypeSelection](../../frontend/src/pages/AccountTypeSelection.test.js): never offers public administrator registration | Pass |
| TC-65 | FR-04 | Open a private page without signing in | The visitor is sent to sign in | [ProtectedRoute](../../frontend/src/routing/ProtectedRoute.test.js): redirects guests to login | Pass |
| TC-66 | FR-04 | Open a page meant for another role | Access is refused | [ProtectedRoute](../../frontend/src/routing/ProtectedRoute.test.js): denies access to an unauthorized role | Pass |
| TC-67 | FR-02 | Return to the site after the session expired | The user is signed out | [AuthContext](../../frontend/src/context/AuthContext.test.js): detects an expired session when the window regains focus | Pass |
| TC-68 | FR-06 | Open the homepage | All event categories appear | [App](../../frontend/src/App.test.js): renders all event categories | Pass |
| TC-69 | FR-07 | Search for a wedding venue with filters | The filters are kept on the venues page | [WeddingSearch.navigation](../../frontend/src/components/WeddingSearch.navigation.test.js): preserves all selected venue filters | Pass |
| TC-70 | FR-07 | Search with a wedding date in the past | The date is rejected | [weddingSearch](../../frontend/src/utils/weddingSearch.test.js): rejects past wedding dates | Pass |
| TC-71 | FR-28 | Open My Events | Events come from the server | [LiveWorkspace](../../frontend/src/pages/LiveWorkspace.test.js): My Events displays an event returned by the server and not browser fixtures | Pass |
| TC-72 | FR-28 | The server fails while events load | An error appears, not an empty list | [eventWorkspaceApi](../../frontend/src/services/eventWorkspaceApi.test.js): does not turn an API failure into a successful empty event list | Pass |
| TC-73 | FR-25 | Enter a wrong end date or guest count | The value is rejected | [eventWorkspaceApi](../../frontend/src/services/eventWorkspaceApi.test.js): invalid end date and guest counts are rejected | Pass |
| TC-74 | FR-25 | Customer opens the event builder | The full builder opens, not the preview | [PlanningPreview](../../frontend/src/pages/PlanningPreview.test.js): customers still receive the standard event builder | Pass |
| TC-75 | FR-25 | Provider or administrator explores the event builder | All six steps open and nothing is saved | [PlanningPreview](../../frontend/src/pages/PlanningPreview.test.js): can explore all six steps without writing customer data | Pass |
| TC-76 | FR-35 | Customer tries to pay before the provider confirms | Payment is not offered | [CustomerBookings](../../frontend/src/pages/CustomerBookings.test.js): does not allow payment before provider approval | Pass |
| TC-77 | FR-38 | Return from checkout | Success shows only after the server confirms it | [CustomerBookings](../../frontend/src/pages/CustomerBookings.test.js): displays successful payment only after server confirmation | Pass |
| TC-78 | FR-33 | Request a cancellation | It is sent only after the customer confirms | [CustomerBookings](../../frontend/src/pages/CustomerBookings.test.js): submits a cancellation request after explicit confirmation | Pass |
| TC-101 | FR-50 | Customer opens the notifications page and marks one as read | Own notifications appear and the change is confirmed | [CustomerNotifications](../../frontend/src/pages/CustomerNotifications.test.js): shows the customer’s own notifications and marks one as read | Pass (CI) |
| TC-102 | FR-34 | Customer books a cancelled service again | A new selection is added and the button disappears | [LiveEventActions](../../frontend/src/pages/LiveEventActions.test.js): sends the new time and then hides the button | Pass |
| TC-103 | FR-42 | Recording an expense payment fails, then the customer tries again | The same key is sent, so the payment is not recorded twice | [LiveEventActions](../../frontend/src/pages/LiveEventActions.test.js): a retry after a failure uses the same key | Pass |
| TC-104 | FR-47 | Import a guest file with a wrong email | The page shows which line is wrong | [LiveEventActions](../../frontend/src/pages/LiveEventActions.test.js): shows which lines are wrong | Pass |
| TC-105 | FR-49 | Issue an invitation | The designed invitation can be downloaded with the event name | [LiveEventActions](../../frontend/src/pages/LiveEventActions.test.js): offers the designed invitation with the event name | Pass |

### 2.4 Mohamed Mostafa: venues, services, provider and administrator pages

| ID | Requirement | Scenario | Expected result | Automated test | Result |
|---|---|---|---|---|---|
| TC-79 | FR-07 | Open the venues page | Venues from the server appear | [Venues](../../frontend/src/pages/Venues.test.js): displays venue records returned by the backend | Pass |
| TC-80 | FR-07 | Filter venues by location | Only venues in that place remain | [Venues](../../frontend/src/pages/Venues.test.js): filters venues by location | Pass |
| TC-81 | FR-07 | Sort venues by price | Lowest price comes first | [Venues](../../frontend/src/pages/Venues.test.js): sorts venue prices from lowest to highest | Pass |
| TC-82 | FR-07 | No venues are published | An empty message appears | [Venues.integration](../../frontend/src/pages/Venues.integration.test.js): shows an empty state when no database venues are published | Pass |
| TC-83 | FR-08 | Open a venue | Its details are loaded by ID | [VenueDetails.api](../../frontend/src/pages/VenueDetails.api.test.js): fetches a database venue using its UUID | Pass |
| TC-84 | FR-08 | Venue details fail to load | An error appears | [VenueDetails.api](../../frontend/src/pages/VenueDetails.api.test.js): shows an error when the backend request fails | Pass |
| TC-85 | FR-30 | Request a venue for more guests than it holds | The request is blocked | [VenuePlanningActions](../../frontend/src/components/VenuePlanningActions.test.js): blocks guest counts above venue capacity | Pass |
| TC-86 | FR-30 | Request a venue at an unavailable time | No booking request is offered | [VenuePlanningActions](../../frontend/src/components/VenuePlanningActions.test.js): unavailable periods do not offer a booking request | Pass |
| TC-87 | FR-09 | Open the services marketplace | Registered services and real prices appear | [RegisteredServiceMarketplace](../../frontend/src/components/RegisteredServiceMarketplace.test.js): renders registered services and real prices | Pass |
| TC-88 | FR-10 | Open a service | Its active packages appear | [RegisteredServiceDetails](../../frontend/src/components/RegisteredServiceDetails.test.js): displays live details and active packages | Pass |
| TC-89 | FR-12 | Save a venue, then remove it | The favorite changes without leaving the page | [VenueFavoriteControls](../../frontend/src/components/VenueFavoriteControls.test.js): saves and removes a venue without leaving the current page | Pass |
| TC-90 | FR-13 | Open venue reviews | Real ratings and comments appear | [VenueCustomerReviews](../../frontend/src/components/VenueCustomerReviews.test.js): loads real ratings and review comments on explicit request | Pass |
| TC-91 | FR-14 | Pending provider opens the provider area | The page explains that approval is needed | [ProviderPortal](../../frontend/src/pages/ProviderPortal.test.js): explains that pending providers require approval | Pass |
| TC-92 | FR-19 | Customer opens the provider dashboard | Access is blocked | [ProviderDashboard](../../frontend/src/pages/ProviderDashboard.test.js): blocks non-provider accounts | Pass |
| TC-93 | FR-19 | Provider accepts a booking | It is sent only after confirmation | [ProviderOperations](../../frontend/src/components/ProviderOperations.test.js): accepts a pending booking only after confirmation | Pass |
| TC-94 | FR-18 | Provider saves weekly opening times | The times are saved | [ProviderAvailability](../../frontend/src/components/ProviderAvailability.test.js): adds and saves weekly windows | Pass |
| TC-95 | FR-20 | Administrator approves a provider | The change happens only after confirmation | [AdminDashboard](../../frontend/src/pages/AdminDashboard.test.js): approves a provider only after confirmation | Pass |
| TC-96 | FR-20 | Non-administrator opens the admin dashboard | Access is refused and no records are requested | [AdminDashboard](../../frontend/src/pages/AdminDashboard.test.js): denies nonadmin access without requesting administration records | Pass |
| TC-99 | FR-13 | Provider marks a past booking as completed | It is sent only after confirmation | [ProviderOperations](../../frontend/src/components/ProviderOperations.test.js): completes a past confirmed booking only after confirmation | Pass |
| TC-100 | FR-13 | Customer reviews a completed booking | The review is sent and shown | [BookingReview](../../frontend/src/components/BookingReview.test.js): sends a review and shows it | Pass |

## 3. Manual end-to-end test (TC-38)

| | |
|---|---|
| Tested by | Omar Hatem (account access and public marketplace); Youssef Tawfik (reported live acceptance) |
| Date | 29 December 2026 release verification and subsequent acceptance updates |
| Environment | Deployed Azure application; designated demonstration accounts |
| Outcome | Partial live acceptance; 12 transactional checks reported passed with no confirmed new defect. Payment sandbox configuration and several remaining live steps have not yet been verified. |

### Journey A: customer

| Step | Expected | Result | Notes |
|---|---|---|---|
| 1. Register and sign in | Customer pages open | Sign-in pass; registration not verified live | Customer login, session, notifications, bookings, logout and role restrictions passed. |
| 2. Create an event in the six-step builder | Event appears in My Events | Pass (reported event/booking flow) | Designated QA event and booking used; full draft-resume behavior not independently verified. |
| 3. Choose a venue and send a booking request | Booking shows as pending | Pass (reported) | Customer-to-provider booking flow verified. |
| 4. After the provider confirms, pay the deposit in the sandbox | 25% shows as paid | Blocked | Deployed Paymob Test Mode must be confirmed before attempting a payment. |
| 5. Add a budget, an expense, a guest and a seating table | All are still there after refresh | Automated coverage; live not verified | Persistence of the full combined journey was not reported. |
| 6. Issue an invitation and answer it as the guest | RSVP changes to accepted | Automated coverage; live not verified | Live guest RSVP not reported. |
| 7. Issue the guest's pass and check the guest in | Attendance is recorded once | Automated coverage; live not verified | Live QR check-in not reported. |

### Journey B: provider

| Step | Expected | Result | Notes |
|---|---|---|---|
| 1. Register as a provider | Account shows as pending | Automated coverage; live not verified | Existing approved provider sign-in and dashboard access passed. |
| 2. After approval, create a venue and a package | Both show as pending | Automated coverage; live not verified | A designated QA listing was created and rejected, but the full venue/package creation and approval sequence was not reported. |
| 3. Set weekly availability | Times are saved | Automated coverage; live not verified | Booking schedule validation passed in the reported checks; availability persistence was not separately reported. |
| 4. Confirm the customer's booking | Customer sees it as confirmed | Pass (reported) | Provider confirmation and associated notifications verified. |

### Journey C: administrator

| Step | Expected | Result | Notes |
|---|---|---|---|
| 1. Sign in as administrator | Admin dashboard opens | Pass | Authenticated administrator read-only endpoints and role restrictions passed. |
| 2. Approve the provider | Provider can create listings | Automated coverage; live not verified | Approval of a new QA provider not reported. |
| 3. Reject a listing with a reason | Provider sees the reason | Rejection pass (reported); reason display not independently verified | Rejected QA listing remains hidden from the public marketplace. |
| 4. Approve the venue | Venue appears in the marketplace | Automated coverage; live not verified | 20 published venues visible; a new listing approval journey was not reported. |

### Additional reported acceptance results

| Check | Result |
|---|---|
| Customer, provider and administrator authentication and read-only authorization | Pass (26 HTTP checks in Omar's earlier verification; subsequent acceptance also reported passed) |
| Marketplace publish visibility | Pass: 20 venues, 110 approved services, 330 approved service packages; unapproved entries hidden |
| Booking confirmation and notifications | Pass (reported) |
| Scheduling validation | Pass (reported) |
| Administrator rejection and hidden listing | Pass (reported) |
| Booking completion and customer review | Awaiting an eligible ended QA booking |
| Paymob sandbox successful payment, abandoned checkout recovery and duplicate-payment prevention | Automated safeguards passed; live sandbox configuration must be confirmed |
| Mobile and cross-browser acceptance | Not yet reported |

The transactional results above reflect the team's acceptance reports; the detailed screenshots were not supplied here. QA records were retained. No real payments were initiated.

## 4. Not covered

| Gap | Why it matters |
|---|---|
| Saving a seating plan through the API has no integration test | Only the validation rules are tested (TC-37) |
| The live event pages have few interface tests | Most older event page tests cover pages the live app no longer opens |
| Load, cross-browser and full accessibility tests | NFR-08, NFR-11 and NFR-15 are not measured |
