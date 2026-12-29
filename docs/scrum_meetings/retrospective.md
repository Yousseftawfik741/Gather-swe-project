# Retrospective: Gather

| | |
|---|---|
| Review period | Five sprints, 21 November–29 December 2026 |
| Participants | Omar Hatem, Yasmin Abdelaziz, Youssef Tawfik, Mohamed Mostafa |
| Review focus | Delivery, integration, testing and deployment |

## What went well

| Member | Contribution and outcome |
|---|---|
| Omar | Coordinated integration and release, implemented secure account access, marketplace and payment safeguards, and deployed the real API and frontend on Azure with a verified marketplace. |
| Yasmin | Delivered event, booking, draft, guest and financial APIs, booking completion and review retrieval, with isolated integration tests protecting the booking workflow. |
| Youssef | Delivered discovery, event planning, customer accounts, notifications and checkout interfaces; resolved targeted regression failures and contributed to CI/CD and release documentation. |
| Mohamed | Completed venue discovery and details, real marketplace integration, provider and administrator interfaces, and final regression corrections. PR #112 passed 105 suites and 2,325 tests locally; PR #114 was merged with CI passing. |

The team completed 51 tracked issues. The final application build and Azure publication passed. The final CI recorded 2,365 passing frontend tests across 111 suites and 965 passing backend test executions, with zero automated failures. An additional frontend regression run passed 13 tests. Public marketplace checks and reported authenticated booking and moderation checks passed.

## What was difficult

| Member | Project observations |
|---|---|
| Omar | Coordinating changing API contracts and authorization rules, Azure identity and deployment permissions, and reliable production verification. |
| Yasmin | Synchronizing booking cancellation constraints and maintaining data consistency across event drafts, bookings, guests and budgets during integration. |
| Youssef | Keeping frontend flows aligned with backend route and data changes, resolving regression failures and adjusting hosting and deployment configuration. |
| Mohamed | Aligning venue discovery, authentication, moderation and frontend regression coverage with the evolving backend. The final regression correction addressed 99 remaining failures. |

A substantial portion of the pull requests (25 out of 58) merged during Sprint 3. The frontend CI started on 18 December and backend CI on 22 December. The final hosting setup moved to Azure in the last week, increasing the need for integration and release verification.

## Improvements for the next project

| Action | Suggested owner | Intended result |
|---|---|---|
| Agree API routes, request/response contracts and authorization boundaries before frontend integration. | Omar and Yasmin, with Youssef and Mohamed | Reduce late integration mismatches. |
| Add automated CI at project setup and run the full regression suite before merges. | All members | Catch failures earlier and preserve a working main branch. |
| Merge smaller, reviewed changes throughout each sprint. | All members | Reduce large integration batches and conflicts. |
| Validate the hosting configuration, test data and deployment permissions earlier. | Omar and Youssef | Reduce release-day risk. |
| Schedule cross-role, browser and payment sandbox acceptance as part of each sprint. | All members | Identify remaining end-to-end gaps before the final release. |

These retrospective observations and improvement recommendations are synthesized from the recorded team contributions, supplied responses and release evidence. See [sprint records](sprints.md) and [final release verification](../testing/FINAL_RELEASE_VERIFICATION.md).
