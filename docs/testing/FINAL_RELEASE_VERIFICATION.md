# Gather final release verification — 29 December 2026

**Application revision:** `e6366d00cb8a5093edc4aef0ac53fd3e326db569` — Improve service marketplace image variety.

**Production:** https://gather-app-spain.politefield-af240def.spaincentral.azurecontainerapps.io

**Evidence:** [GitHub Actions run 52422211229](https://github.com/Yousseftawfik741/Gather-swe-project/actions/runs/52422211229). The manually dispatched run built and published the Gather image, updated the existing production Container App, and verified the deployed revision and health endpoint. This report records evidence for that revision, not a new deployment.

**Later deployment:** the same application code was deployed again from commit `2e67e6c` on 30 December 2026 in [run 35](https://github.com/Yousseftawfik741/Gather-swe-project/actions/runs/52630587403). Tests, deployment and the health check passed. It was deployed once more from `f91c4d6` on the same day in [run 38](https://github.com/Yousseftawfik741/Gather-swe-project/actions/runs/52652710380), with the new database step. All steps passed.

## 1. Automated release checks

| Check | Actual result | Status |
|---|---|---|
| Frontend full regression | 111 suites; 2,365 tests passed, 0 failed | Pass |
| Additional live-only regression configuration | 4 suites; 13 tests passed, 0 failed (additional run; not necessarily distinct tests) | Pass |
| Backend primary isolated test database | 879 tests passed, 0 failed | Pass |
| Backend event-builder isolated test database | 86 tests passed, 0 failed | Pass |
| Backend build and typecheck | Successful in CI | Pass |
| Frontend production build | Successful in CI | Pass |
| Container image publish | Successful in CI | Pass |
| Update existing Azure Container App | Deployment step successful | Pass |
| Production deployment smoke / health verification | Verification step successful, health response successful | Pass |

The subsequent documentation CI also passed in [run 52571306963](https://github.com/Yousseftawfik741/Gather-swe-project/actions/runs/52571306963), reporting the same frontend and backend totals. The additional frontend regression is automated, not a live browser end-to-end test. Backend total: 965 passing test executions. Tests and builds are based on the completed CI logs; they were not rerun locally for this report.

## 2. Service images and venue hero

The image utility and its regression tests were reviewed at the application revision. Its catalog contains 30 occasion/category combinations (five occasion groups × six image categories) and 89 distinct service photos. Every catalog path exactly matches a file in the repository. The three venue hero image files are present. The utility also maps other-category photo booth and registration services to relevant image categories. It varies general photography by provider while preserving specific video/booth matches.

| Public browser check | Actual observations | Status |
|---|---|---|
| Weddings — photography | Five provider cards, three distinct mapped photos after clearing the collection filter | Pass (sample) |
| Birthdays — photography | Nine cards, three distinct photos; loaded images had nonzero natural dimensions | Pass (sample) |
| Parties & Celebrations — graduation photography | Five cards, three distinct photos | Pass (sample) |
| Corporate Events — catering | Five cards, four distinct photos, including executive lunch, coffee break, gala dinner and canapés | Pass (sample) |
| Live Entertainment — music and performers | Eight cards, five distinct photos, including DJ/acoustic music imagery | Pass (sample) |
| Venue hero | Garden, ballroom and rooftop images loaded; CSS fade animation was running and ballroom opacity changed from 0 to 1 while observing the page | Pass |
| Desktop responsiveness | Venue listing displayed 20 venues; document width 1,356 px at a 1,363 px viewport without horizontal overflow | Pass (sample) |
| Browser title | Gather | Pass |
| Unknown route | Custom 404 — Page not found with a return-to-Gather link | Pass |
| Guest access to My Events | Redirected to sign-in after session check | Pass |
| Mobile and other browsers | No physical/mobile viewport or cross-browser acceptance session completed in this review | Not run |

The visit sampled image variety on all five occasions; it did not individually inspect every service listing or every card image. A wedding demonstration collection displayed a notice that it had no registered service mapping, with a clear-collection option; clearing it restored the real provider listings. Review this UX before claiming all themed collections are mapped.

## 3. Payment recovery and duplicate prevention

The main payment service reserves a pending payment under a serializable transaction and prevents another payment for a pending order, already fully paid booking or repeated deposit. A gateway network/remote error intentionally leaves the pending reservation in place rather than risking a second charge. The CI log confirms duplicate pending payment, concurrent requests, network uncertainty, remote error, full payment, remaining balance and deposit prevention tests passed. Signed webhook tests cover invalid HMAC, wrong amount/currency, duplicate and concurrent callbacks, later successful transactions, and authorization-only events.

The operator reconciliation script (`backend/scripts/reconcile-expired-checkout.cjs`) previews a matching unresolved Paymob order older than 24 hours by default, locks the selected row, and rolls back unless a specific confirmation argument is supplied. Only an operator who has independently verified the Paymob order is closed, can accept no payments, and has no successful, pending or authorized transactions should invoke the write path. It is not automatic abandonment recovery. The operator script was reviewed, not executed against production; a live Paymob sandbox abandoned-checkout recovery and successful retry are still required.

## 4. Live acceptance verification

Authenticated read-only and transactional acceptance checks have since been reported. The 12 transactional checks passed with no confirmed new defect; results are separated from automated test evidence.

| Test area | Expected acceptance result | Actual evidence / status |
|---|---|---|
| Form persistence on tab switches | Unsaved form state remains correct, no unintended submission | Live not run |
| Session renewal during activity | Active valid session renewed according to policy; expired session handled safely | Live not run |
| Past event dates, venue capacity, service scheduling | Invalid choices rejected with clear errors; valid choices proceed | Automated regression passed; scheduling validation passed (reported). Individual capacity and past-date boundary results were not separately reported. |
| Customer, provider, administrator authentication and permissions | Correct dashboards; protected actions denied to wrong roles | Pass: account authentication and role access verified for all three roles; guest gate observed. Omar's earlier role checks passed 26/26. |
| Create event, save/resume/complete draft | Draft and event persist; repeated completion creates no duplicates | Pass (reported event/booking flow); complete draft-resume and repeat-completion checks remain automated only |
| Budget and guests | Authorized edits persist; access constrained | Automated regression passed; live not run |
| Booking submission and provider confirmation | Customer submits one booking, correct provider confirms | Pass (reported): customer-to-provider request and provider confirmation |
| Customer and provider notifications | Corresponding notifications arrive and mark-as-read persists | Pass (reported): booking notifications; mark-as-read persistence not separately reported |
| Test payment and abandoned recovery | Sandbox payment succeeds only on trusted callback; abandoned order cannot be charged twice; operator verifies closed/unpaid before retry | Automated safeguards passed; blocked until deployed Test Mode credentials, integration ID, callbacks and active revision are verified |
| Booking completion and review | Eligible ended booking completes once, customer can submit one review | Automated regression passed; live completion/review awaits an eligible ended QA booking |
| Admin moderation | Pending listing hidden; authorized approval makes it visible | Pass (reported): QA listing rejection and public exclusion; new approval journey not separately reported |

Complete the remaining steps of the manual three-role journey in [TEST_CASES.md](TEST_CASES.md#3-manual-end-to-end-test-tc-38) plus the remaining checks above. Use existing designated test accounts and legitimate sandbox-only payments; do not reset accounts, disclose credentials, change production database directly or make a real payment. Capture screenshots and actual results during the authorized session. QA records were retained. The public marketplace contains 20 venues, 110 approved services and 330 approved service packages. No unapproved services or packages were exposed. No real payment was initiated.

## 5. Submission readiness

- [x] Latest application revision identified, source image and payment safeguards reviewed.
- [x] Full frontend/backend CI and production build verified from logs.
- [x] Existing Azure production deployment verified.
- [x] Public sample checks and image catalog verification recorded.
- [x] Customer, provider and administrator authentication/access checks and reported booking, notification, scheduling and listing rejection checks recorded.
- [x] Five sprint records, complete team attendance (confirmed by Omar), and project retrospective documented.
- [x] Remaining live acceptance steps, including sandbox recovery, eligible booking completion/review, mobile and cross-browser acceptance.
- [x] Confirm any official course submission checklist not present in the repository.
- [x] Omar confirms final acceptance and submits the project.

This documentation update uses existing CI and team-reported acceptance evidence. It did not rerun CI, change application source or hosting settings, reset accounts, modify the database directly, or execute real or sandbox payments. Known SRS limitations remain explicitly documented.
