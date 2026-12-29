# Sprints: Gather

The project was completed in five sprints. The dates and work below follow the GitHub records. All four members attended the sprint meetings (see [meetings.md](meetings.md)).

| Sprint | Dates (2026) | Goal | Issues closed | Pull requests merged |
|---|---|---|---|---|
| 1 | 21 Nov to 4 Dec | Build the base: website, server, database, sign-in, venues, events and bookings | 10 | 13 |
| 2 | 5 Dec to 14 Dec | Add event drafts, provider management, external venues and Paymob payments | 8 | 8 |
| 3 | 15 Dec to 20 Dec | Complete discovery, event builder, budget, guests, seating, reviews and availability | 22 | 25 |
| 4 | 21 Dec to 28 Dec | Connect all pages to the real API, add administration and checkout, then release | 11 | 10 |
| 5 | 29 Dec | Final integration, regression fixes, image refresh, production verification and documentation | 0 additional in tracked backlog | 2 |

## Merged pull requests by member

| Sprint | Omar | Yasmin | Youssef | Mohamed |
|---|---|---|---|---|
| 1 | 6 | 3 | 3 | 1 |
| 2 | 5 | 3 | 0 | 0 |
| 3 | 4 | 1 | 15 | 5 |
| 4 | 0 | 0 | 7 | 3 |
| 5 | 0 | 0 | 2 | 0 |
| **Total** | **15** | **7** | **27** | **9** |

Each pull request is counted once, for the member who opened it. Two contain work by two members: #7 (Youssef and Mohamed) and #23 (Omar and Yasmin). Pull requests differ in size and some work was committed directly, so these numbers do not measure effort.

## Sprint 1: 21 Nov to 4 Dec

**Goal:** Build the base: website, server, database, sign-in, venues, events and bookings.

| Member | Finished work |
|---|---|
| Omar | Set Up Express and TypeScript Server ([#9](https://github.com/Yousseftawfik741/Gather-swe-project/pull/9))<br>Set Up PostgreSQL and Prisma Database Infrastructure ([#11](https://github.com/Yousseftawfik741/Gather-swe-project/pull/11))<br>Implement shared User, Marketplace, Event and Booking Database Models ([#16](https://github.com/Yousseftawfik741/Gather-swe-project/pull/16))<br>Add supported event type filters ([#19](https://github.com/Yousseftawfik741/Gather-swe-project/pull/19))<br>Harden Authentication and Security ([#21](https://github.com/Yousseftawfik741/Gather-swe-project/pull/21))<br>Implement booking and cancellation APIs ([#23](https://github.com/Yousseftawfik741/Gather-swe-project/pull/23), shared by Omar and Yasmin) |
| Yasmin | Implement Event CRUD APIs with validation ([#17](https://github.com/Yousseftawfik741/Gather-swe-project/pull/17))<br>Implement booking and cancellation APIs ([#23](https://github.com/Yousseftawfik741/Gather-swe-project/pull/23), shared by Omar and Yasmin)<br>Add Notifications schema and migration ([#24](https://github.com/Yousseftawfik741/Gather-swe-project/pull/24))<br>Complete Notifications API and Booking Triggers ([#25](https://github.com/Yousseftawfik741/Gather-swe-project/pull/25)) |
| Youssef | Set up React application ([#7](https://github.com/Yousseftawfik741/Gather-swe-project/pull/7), shared by Youssef and Mohamed)<br>Build Homepage and Navigation ([#12](https://github.com/Yousseftawfik741/Gather-swe-project/pull/12))<br>Build login and registration interfaces ([#14](https://github.com/Yousseftawfik741/Gather-swe-project/pull/14)) |
| Mohamed | Set up React application ([#7](https://github.com/Yousseftawfik741/Gather-swe-project/pull/7), shared by Youssef and Mohamed)<br>Implement venue browsing and details ([#22](https://github.com/Yousseftawfik741/Gather-swe-project/pull/22)) |

**Issues closed:** [#1](https://github.com/Yousseftawfik741/Gather-swe-project/issues/1), [#2](https://github.com/Yousseftawfik741/Gather-swe-project/issues/2), [#3](https://github.com/Yousseftawfik741/Gather-swe-project/issues/3), [#4](https://github.com/Yousseftawfik741/Gather-swe-project/issues/4), [#8](https://github.com/Yousseftawfik741/Gather-swe-project/issues/8), [#10](https://github.com/Yousseftawfik741/Gather-swe-project/issues/10), [#13](https://github.com/Yousseftawfik741/Gather-swe-project/issues/13), [#15](https://github.com/Yousseftawfik741/Gather-swe-project/issues/15), [#18](https://github.com/Yousseftawfik741/Gather-swe-project/issues/18), [#20](https://github.com/Yousseftawfik741/Gather-swe-project/issues/20)

**Difficulties visible on GitHub:**

- Venue pages were merged on 1 December, but issues 5 and 6 stayed open until 19 December.

## Sprint 2: 5 Dec to 14 Dec

**Goal:** Add event drafts, provider management, external venues and Paymob payments.

| Member | Finished work |
|---|---|
| Omar | Strengthen backend authentication security ([#30](https://github.com/Yousseftawfik741/Gather-swe-project/pull/30))<br>Improve provider management and dashboard APIs ([#36](https://github.com/Yousseftawfik741/Gather-swe-project/pull/36))<br>Improve venue management and marketplace APIs ([#39](https://github.com/Yousseftawfik741/Gather-swe-project/pull/39))<br>Implement Paymob Payment Integration ([#43](https://github.com/Yousseftawfik741/Gather-swe-project/pull/43))<br>Implement Service Occasion Compatibility ([#54](https://github.com/Yousseftawfik741/Gather-swe-project/pull/54)) |
| Yasmin | Implement partial event drafts API ([#27](https://github.com/Yousseftawfik741/Gather-swe-project/pull/27))<br>Synchronize booking cancellation composite unique index ([#41](https://github.com/Yousseftawfik741/Gather-swe-project/pull/41))<br>Implement external venue support ([#55](https://github.com/Yousseftawfik741/Gather-swe-project/pull/55)) |
| Youssef | No merged pull request in this period |
| Mohamed | No merged pull request in this period |

**Issues closed:** [#26](https://github.com/Yousseftawfik741/Gather-swe-project/issues/26), [#28](https://github.com/Yousseftawfik741/Gather-swe-project/issues/28), [#29](https://github.com/Yousseftawfik741/Gather-swe-project/issues/29), [#31](https://github.com/Yousseftawfik741/Gather-swe-project/issues/31), [#37](https://github.com/Yousseftawfik741/Gather-swe-project/issues/37), [#40](https://github.com/Yousseftawfik741/Gather-swe-project/issues/40), [#42](https://github.com/Yousseftawfik741/Gather-swe-project/issues/42), [#53](https://github.com/Yousseftawfik741/Gather-swe-project/issues/53)

**Difficulties visible on GitHub:**

- A database constraint had to be synchronized (issue 40, PR 41).
- Wedding pages were planned on 10 December but merged on 18 December.

## Sprint 3: 15 Dec to 20 Dec

**Goal:** Complete discovery, event builder, budget, guests, seating, reviews and availability.

| Member | Finished work |
|---|---|
| Omar | Implement advanced venue and service availability ([#57](https://github.com/Yousseftawfik741/Gather-swe-project/pull/57))<br>Implement Marketplace Moderation, Favorites and Reviews ([#66](https://github.com/Yousseftawfik741/Gather-swe-project/pull/66))<br>Complete marketplace management, service management and availability ([#78](https://github.com/Yousseftawfik741/Gather-swe-project/pull/78))<br>Implement booking deposits and balance payments ([#86](https://github.com/Yousseftawfik741/Gather-swe-project/pull/86)) |
| Yasmin | Complete Event Builder, guest management and financial APIs ([#83](https://github.com/Yousseftawfik741/Gather-swe-project/pull/83)) |
| Youssef | Integrate authentication context and protected navigation ([#32](https://github.com/Yousseftawfik741/Gather-swe-project/pull/32))<br>Establish shared design system and optimize homepage ([#58](https://github.com/Yousseftawfik741/Gather-swe-project/pull/58))<br>Implement wedding discovery and service collections ([#59](https://github.com/Yousseftawfik741/Gather-swe-project/pull/59))<br>Implement service marketplace and provider details ([#60](https://github.com/Yousseftawfik741/Gather-swe-project/pull/60))<br>Implement Event Builder and My Events Dashboard ([#61](https://github.com/Yousseftawfik741/Gather-swe-project/pull/61))<br>Implement Birthday Discovery and Marketplace Search ([#65](https://github.com/Yousseftawfik741/Gather-swe-project/pull/65))<br>Configure frontend continuous integration ([#71](https://github.com/Yousseftawfik741/Gather-swe-project/pull/71))<br>Implement parties and celebrations discovery ([#72](https://github.com/Yousseftawfik741/Gather-swe-project/pull/72))<br>Implement corporate events and live entertainment discovery ([#74](https://github.com/Yousseftawfik741/Gather-swe-project/pull/74))<br>Implement guest management, invitations and attendance dashboard ([#80](https://github.com/Yousseftawfik741/Gather-swe-project/pull/80))<br>Implement budget and expense management ([#82](https://github.com/Yousseftawfik741/Gather-swe-project/pull/82))<br>Enhance event builder planning and package selection ([#88](https://github.com/Yousseftawfik741/Gather-swe-project/pull/88))<br>Implement individual event dashboard and planning checklist ([#90](https://github.com/Yousseftawfik741/Gather-swe-project/pull/90))<br>Implement QR invitations and attendance check-in ([#92](https://github.com/Yousseftawfik741/Gather-swe-project/pull/92))<br>Implement seating management and designed invitation exports ([#94](https://github.com/Yousseftawfik741/Gather-swe-project/pull/94)) |
| Mohamed | Integrate wedding venues and marketplace API ([#75](https://github.com/Yousseftawfik741/Gather-swe-project/pull/75))<br>Complete decoration options and wedding discovery integration ([#79](https://github.com/Yousseftawfik741/Gather-swe-project/pull/79))<br>Advanced venue details and booking integration ([#85](https://github.com/Yousseftawfik741/Gather-swe-project/pull/85))<br>Add favorites, customer reviews and rating filters ([#87](https://github.com/Yousseftawfik741/Gather-swe-project/pull/87))<br>Integrate services and provider applications ([#95](https://github.com/Yousseftawfik741/Gather-swe-project/pull/95)) |

**Issues closed:** [#5](https://github.com/Yousseftawfik741/Gather-swe-project/issues/5), [#6](https://github.com/Yousseftawfik741/Gather-swe-project/issues/6), [#33](https://github.com/Yousseftawfik741/Gather-swe-project/issues/33), [#34](https://github.com/Yousseftawfik741/Gather-swe-project/issues/34), [#35](https://github.com/Yousseftawfik741/Gather-swe-project/issues/35), [#38](https://github.com/Yousseftawfik741/Gather-swe-project/issues/38), [#52](https://github.com/Yousseftawfik741/Gather-swe-project/issues/52), [#56](https://github.com/Yousseftawfik741/Gather-swe-project/issues/56), [#62](https://github.com/Yousseftawfik741/Gather-swe-project/issues/62), [#63](https://github.com/Yousseftawfik741/Gather-swe-project/issues/63), [#64](https://github.com/Yousseftawfik741/Gather-swe-project/issues/64), [#67](https://github.com/Yousseftawfik741/Gather-swe-project/issues/67), [#69](https://github.com/Yousseftawfik741/Gather-swe-project/issues/69), [#70](https://github.com/Yousseftawfik741/Gather-swe-project/issues/70), [#73](https://github.com/Yousseftawfik741/Gather-swe-project/issues/73), [#76](https://github.com/Yousseftawfik741/Gather-swe-project/issues/76), [#77](https://github.com/Yousseftawfik741/Gather-swe-project/issues/77), [#81](https://github.com/Yousseftawfik741/Gather-swe-project/issues/81), [#84](https://github.com/Yousseftawfik741/Gather-swe-project/issues/84), [#89](https://github.com/Yousseftawfik741/Gather-swe-project/issues/89), [#91](https://github.com/Yousseftawfik741/Gather-swe-project/issues/91), [#93](https://github.com/Yousseftawfik741/Gather-swe-project/issues/93)

**Difficulties visible on GitHub:**

- Dependency security findings had to be fixed (issue 73).
- Much of the work was merged in only six days.

## Sprint 4: 21 Dec to 28 Dec

**Goal:** Connect all pages to the real API, add administration and checkout, then release.

| Member | Finished work |
|---|---|
| Omar | Integrate live event workflow and marketplace release safeguards ([3884d1b](https://github.com/Yousseftawfik741/Gather-swe-project/commit/3884d1b))<br>Migrate marketplace catalog to backend database ([94cf5b0](https://github.com/Yousseftawfik741/Gather-swe-project/commit/94cf5b0))<br>Remove demo marketplace data and pause CI/CD ([a474915](https://github.com/Yousseftawfik741/Gather-swe-project/commit/a474915))<br>Separate account portals and enable immediate provider publication ([983f28b](https://github.com/Yousseftawfik741/Gather-swe-project/commit/983f28b))<br>Organize project documentation and remove obsolete Netlify configuration ([6a2c92e](https://github.com/Yousseftawfik741/Gather-swe-project/commit/6a2c92e))<br>Fix provider registration validation and integration tests ([403e516](https://github.com/Yousseftawfik741/Gather-swe-project/commit/403e516))<br>Support single-origin frontend and API hosting ([de6577c](https://github.com/Yousseftawfik741/Gather-swe-project/commit/de6577c))<br>Prepare Gather container hosting and CI/CD ([4b626c0](https://github.com/Yousseftawfik741/Gather-swe-project/commit/4b626c0))<br>Implement provider and marketplace admin approval workflow ([30fe915](https://github.com/Yousseftawfik741/Gather-swe-project/commit/30fe915))<br>Update Gather documentation for production release ([e97695f](https://github.com/Yousseftawfik741/Gather-swe-project/commit/e97695f))<br>Finalize Gather authentication, access, marketplace and visual assets ([bf85fe3](https://github.com/Yousseftawfik741/Gather-swe-project/commit/bf85fe3))<br>Fix live marketplace verification and connection retries ([ce14e9c](https://github.com/Yousseftawfik741/Gather-swe-project/commit/ce14e9c)) |
| Yasmin | Strengthen provider authorization and isolated regression safeguards ([d294a73](https://github.com/Yousseftawfik741/Gather-swe-project/commit/d294a73)) |
| Youssef | Implement customer account management ([#101](https://github.com/Yousseftawfik741/Gather-swe-project/pull/101))<br>Implement customer and provider authentication ([#103](https://github.com/Yousseftawfik741/Gather-swe-project/pull/103))<br>Implement customer checkout and payment integration ([#106](https://github.com/Yousseftawfik741/Gather-swe-project/pull/106))<br>Complete Administrator Authentication Integration ([#107](https://github.com/Yousseftawfik741/Gather-swe-project/pull/107))<br>Set up CI/CD ([#110](https://github.com/Yousseftawfik741/Gather-swe-project/pull/110))<br>Correct Netlify publish folder and proxy the API ([#111](https://github.com/Yousseftawfik741/Gather-swe-project/pull/111))<br>Fix wedding and birthday discovery regression tests ([f7c37ee](https://github.com/Yousseftawfik741/Gather-swe-project/commit/f7c37ee))<br>Add project documentation and deployment fallback ([#113](https://github.com/Yousseftawfik741/Gather-swe-project/pull/113)) |
| Mohamed | Implement provider and administration systems ([#104](https://github.com/Yousseftawfik741/Gather-swe-project/pull/104))<br>Complete final venue and authentication regression corrections ([#112](https://github.com/Yousseftawfik741/Gather-swe-project/pull/112))<br>Add booking completion and customer review interfaces ([#114](https://github.com/Yousseftawfik741/Gather-swe-project/pull/114)) |

**Issues closed:** [#44](https://github.com/Yousseftawfik741/Gather-swe-project/issues/44), [#45](https://github.com/Yousseftawfik741/Gather-swe-project/issues/45), [#46](https://github.com/Yousseftawfik741/Gather-swe-project/issues/46), [#47](https://github.com/Yousseftawfik741/Gather-swe-project/issues/47), [#48](https://github.com/Yousseftawfik741/Gather-swe-project/issues/48), [#49](https://github.com/Yousseftawfik741/Gather-swe-project/issues/49), [#50](https://github.com/Yousseftawfik741/Gather-swe-project/issues/50), [#51](https://github.com/Yousseftawfik741/Gather-swe-project/issues/51), [#68](https://github.com/Yousseftawfik741/Gather-swe-project/issues/68), [#102](https://github.com/Yousseftawfik741/Gather-swe-project/issues/102), [#105](https://github.com/Yousseftawfik741/Gather-swe-project/issues/105)

**Difficulties visible on GitHub:**

- The Netlify publish folder had to be corrected (PR 111).
- The first hosting setup was replaced by Azure Container Apps on 27 December.
- The GitHub deploy step failed on 28 December and subsequently passed in [run 13](https://github.com/Yousseftawfik741/Gather-swe-project/actions/runs/52340747440).
- Public marketplace verification passed. The latest main frontend regression passed 108 suites / 2,347 tests, and backend CI passed ([run 16](https://github.com/Yousseftawfik741/Gather-swe-project/actions/runs/52391863997)). Final live integration and acceptance continued in Sprint 5.

## Sprint 5: 29 December 2026

**Goal:** Integrate the remaining contributions, resolve release defects, verify the deployed application and finalize documentation.

| Contributor | Work integrated on main | Evidence |
|---|---|---|
| Youssef | Customer notification page, account navigation, Gather page title and frontend test | [13a88b8](https://github.com/Yousseftawfik741/Gather-swe-project/commit/13a88b8) |
| Yasmin | Provider booking completion, review retrieval, five integration tests and booking API documentation | [13a88b8](https://github.com/Yousseftawfik741/Gather-swe-project/commit/13a88b8) |
| Omar | Integrated both supplied change sets, preserving existing frontend work | [13a88b8](https://github.com/Yousseftawfik741/Gather-swe-project/commit/13a88b8) |
| Mohamed | Booking completion and customer-review interfaces from PR #114 integrated with the final backend | [#114](https://github.com/Yousseftawfik741/Gather-swe-project/pull/114) |
| Omar | Release stability fixes, birthday links, venue and service imagery, session continuity, scheduling and checkout safeguards | [da10641](https://github.com/Yousseftawfik741/Gather-swe-project/commit/da10641), [79172ed](https://github.com/Yousseftawfik741/Gather-swe-project/commit/79172ed), [e6366d0](https://github.com/Yousseftawfik741/Gather-swe-project/commit/e6366d0) |
| Youssef | Final release documentation, reported production acceptance checks, progress records and version-tag release workflow | [f381a22](https://github.com/Yousseftawfik741/Gather-swe-project/commit/f381a22), [#115](https://github.com/Yousseftawfik741/Gather-swe-project/pull/115), [#116](https://github.com/Yousseftawfik741/Gather-swe-project/pull/116) |

Local validation: five booking completion tests, 111 targeted frontend tests, backend typecheck and frontend production build passed. [GitHub CI run 52405294438](https://github.com/Yousseftawfik741/Gather-swe-project/actions/runs/52405294438) passed backend CI, all 109 frontend regression suites / 2,348 tests, 4 additional live-only suites / 13 tests, and frontend production build. Final deployment subsequently passed; see release verification below. Subsequent authenticated acceptance checks passed for account access and reported booking and moderation workflows.

### Sprint 5 release verification (29 December 2026)

- Omar's image variety correction was integrated in [e6366d0](https://github.com/Yousseftawfik741/Gather-swe-project/commit/e6366d00cb8a5093edc4aef0ac53fd3e326db569).
- [GitHub Actions run 52422211229](https://github.com/Yousseftawfik741/Gather-swe-project/actions/runs/52422211229) passed 111 frontend suites / 2,365 tests, 4 additional frontend suites / 13 tests, 965 backend test executions, the builds, image publication, production update and health verification.
- Public browser samples showed varied service photos on all five occasions and the venue hero fade transition. The custom 404 and guest access restriction also worked.
- [GitHub Actions run 52571306963](https://github.com/Yousseftawfik741/Gather-swe-project/actions/runs/52571306963) passed final documentation CI with zero automated failures.
- Authenticated account access, booking confirmation, notifications, scheduling validation and administrator listing rejection passed in reported live acceptance. Payment sandbox and booking completion/review verification remain separate follow-up checks.

**Outcome:** Final integration, automated release checks, production deployment and documentation were completed. See [final release verification](../testing/FINAL_RELEASE_VERIFICATION.md).
